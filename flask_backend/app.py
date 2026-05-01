from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_jwt_extended import (
    JWTManager, create_access_token, jwt_required, get_jwt_identity
)
from prometheus_client import Counter, Histogram, Gauge, generate_latest, CONTENT_TYPE_LATEST
from datetime import timedelta, datetime
from functools import wraps
import requests, json, time, logging, os
from models import db, User, Unit, Delegation, Activity, Accommodation, Prediction, Alert

# ── App setup ─────────────────────────────────────────────────────────────────
app = Flask(__name__)
CORS(app, origins='*')

app.config['SQLALCHEMY_DATABASE_URI']        = 'sqlite:///scout_db.sqlite3'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['JWT_SECRET_KEY']                 = 'scout-secret-2024-xK9p'
app.config['JWT_ACCESS_TOKEN_EXPIRES']       = timedelta(hours=8)

db.init_app(app)
jwt = JWTManager(app)

ML_API = os.getenv('ML_API_URL', 'http://localhost:8000')

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s | %(levelname)s | %(message)s',
    handlers=[logging.StreamHandler(), logging.FileHandler('flask_api.log')]
)
log = logging.getLogger(__name__)

# ── Prometheus metrics ────────────────────────────────────────────────────────
REQ_COUNT    = Counter('scout_flask_requests_total',  'Total HTTP requests', ['method','endpoint','status'])
REQ_LATENCY  = Histogram('scout_flask_latency_seconds','Request latency',    ['endpoint'])
ACTIVE_USERS = Gauge('scout_active_users_total',      'Currently active users')
PRED_COUNT   = Counter('scout_predictions_total',     'ML predictions',      ['model','status'])
ALERT_GAUGE  = Gauge('scout_active_alerts_total',     'Unresolved alerts')
DRIFT_COUNT  = Counter('scout_drift_detections_total','Drift events',        ['type'])
ERR_COUNT    = Counter('scout_errors_total',          'Errors',              ['endpoint'])

# ── Role helpers ──────────────────────────────────────────────────────────────
def get_current_user():
    return User.query.get(get_jwt_identity())

def require_role(*roles):
    def decorator(fn):
        @wraps(fn)
        @jwt_required()
        def wrapper(*args, **kwargs):
            u = get_current_user()
            if not u or u.role not in roles:
                return jsonify({'error': 'Forbidden — insufficient role'}), 403
            return fn(*args, **kwargs)
        return wrapper
    return decorator

# ── Auth ──────────────────────────────────────────────────────────────────────
@app.route('/api/auth/login', methods=['POST'])
def login():
    data  = request.get_json() or {}
    email = data.get('email', '').strip().lower()
    pwd   = data.get('password', '')

    user = User.query.filter_by(email=email, is_active=True).first()
    if not user or not user.check_password(pwd):
        ERR_COUNT.labels(endpoint='login').inc()
        log.warning(f'Failed login: {email}')
        return jsonify({'error': 'Invalid email or password'}), 401

    token = create_access_token(identity=user.id)
    ACTIVE_USERS.inc()
    log.info(f'Login OK: {email} | role={user.role}')
    return jsonify({'access_token': token, 'user': user.to_dict()})

@app.route('/api/auth/me', methods=['GET'])
@jwt_required()
def me():
    return jsonify(get_current_user().to_dict())

@app.route('/api/auth/logout', methods=['POST'])
@jwt_required()
def logout():
    ACTIVE_USERS.dec()
    return jsonify({'message': 'Logged out successfully'})

# ── Admin — User management ───────────────────────────────────────────────────
@app.route('/api/admin/users', methods=['GET'])
@require_role('admin')
def list_users():
    users = User.query.all()
    return jsonify([u.to_dict() for u in users])

@app.route('/api/admin/users', methods=['POST'])
@require_role('admin')
def create_user():
    data = request.get_json() or {}
    if not data.get('email') or not data.get('password'):
        return jsonify({'error': 'Email and password required'}), 400
    if User.query.filter_by(email=data['email'].lower()).first():
        return jsonify({'error': 'Email already exists'}), 409

    u = User(
        email         = data['email'].strip().lower(),
        first_name    = data.get('first_name', ''),
        last_name     = data.get('last_name', ''),
        role          = data.get('role', 'unit_leader'),
        delegation_id = data.get('delegation_id'),
        unit_id       = data.get('unit_id'),
        created_by    = get_jwt_identity()
    )
    u.set_password(data['password'])
    db.session.add(u)
    db.session.commit()
    log.info(f'Admin created user: {u.email} role={u.role}')
    return jsonify(u.to_dict()), 201

@app.route('/api/admin/users/<int:uid>', methods=['PUT'])
@require_role('admin')
def update_user(uid):
    u    = User.query.get_or_404(uid)
    data = request.get_json() or {}
    for field in ('first_name','last_name','role','delegation_id','unit_id','is_active'):
        if field in data:
            setattr(u, field, data[field])
    if data.get('password'):
        u.set_password(data['password'])
    db.session.commit()
    return jsonify(u.to_dict())

@app.route('/api/admin/users/<int:uid>', methods=['DELETE'])
@require_role('admin')
def deactivate_user(uid):
    u = User.query.get_or_404(uid)
    u.is_active = False
    db.session.commit()
    log.info(f'Admin deactivated user: {u.email}')
    return jsonify({'message': 'User deactivated'})

# ── Reference data ────────────────────────────────────────────────────────────
@app.route('/api/delegations', methods=['GET'])
@jwt_required()
def get_delegations():
    return jsonify([d.to_dict() for d in Delegation.query.all()])

@app.route('/api/units', methods=['GET'])
@jwt_required()
def get_units():
    u = get_current_user()
    if u.role == 'unit_leader':
        units = Unit.query.filter_by(id=u.unit_id).all()
    else:
        units = Unit.query.all()
    return jsonify([un.to_dict() for un in units])

# ── Dashboard helpers ─────────────────────────────────────────────────────────
def build_kpis(activities, accommodations=None):
    n = len(activities)
    if n == 0:
        return {
            'total_activities': 0, 'total_participants': 0,
            'avg_attendance': 0, 'total_co2': 0,
            'performance_dist': {'Élevé': 0, 'Moyen': 0, 'Faible': 0},
            'total_cost': 0, 'avg_cost_per_participant': 0
        }
    parts  = sum(a.nb_inscrits    or 0 for a in activities)
    att    = sum(a.taux_presence  or 0 for a in activities) / n
    co2    = sum(a.co2_kg         or 0 for a in activities)
    perf   = {'Élevé': 0, 'Moyen': 0, 'Faible': 0}
    for a in activities:
        if a.performance_class in perf:
            perf[a.performance_class] += 1

    total_cost = avg_cpp = 0
    if accommodations:
        total_cost = sum(ac.total_cost or 0 for ac in accommodations)
        total_parts = sum(ac.participants or 1 for ac in accommodations)
        avg_cpp = total_cost / total_parts if total_parts else 0

    return {
        'total_activities':       n,
        'total_participants':     parts,
        'avg_attendance':         round(att, 2),
        'total_co2':              round(co2, 2),
        'performance_dist':       perf,
        'total_cost':             round(total_cost, 2),
        'avg_cost_per_participant': round(avg_cpp, 2)
    }

def monthly_trend(activities, months=12):
    from collections import defaultdict
    trend = defaultdict(lambda: {'count': 0, 'participants': 0, 'co2': 0})
    for a in activities:
        if a.year and a.month:
            k = f"{a.year}-{str(a.month).zfill(2)}"
            trend[k]['count']        += 1
            trend[k]['participants'] += (a.nb_inscrits or 0)
            trend[k]['co2']          += (a.co2_kg     or 0)
    return [{'month': k, **v} for k, v in sorted(trend.items())[-months:]]

# ── Dashboard: Chief Scout Group Leader ──────────────────────────────────────
@app.route('/api/dashboard/chief', methods=['GET'])
@require_role('admin', 'chief')
def dashboard_chief():
    activities  = Activity.query.all()
    units       = Unit.query.all()
    delegations = Delegation.query.all()
    kpis = build_kpis(activities)
    kpis['total_units']       = len(units)
    kpis['total_delegations'] = len(delegations)

    # Performance per unit type
    from collections import defaultdict
    by_type = defaultdict(list)
    for a in activities:
        if a.unit:
            by_type[a.unit.unit_type].append(a)
    type_stats = [
        {'unit_type': t, **build_kpis(acts)}
        for t, acts in by_type.items()
    ]

    # Top performing units
    unit_perf = []
    for u in units:
        u_acts = [a for a in activities if a.unit_id == u.id]
        if u_acts:
            high = sum(1 for a in u_acts if a.performance_class == 'Élevé')
            unit_perf.append({
                'unit': u.name,
                'unit_type': u.unit_type,
                'total': len(u_acts),
                'high_perf': high,
                'rate': round(high / len(u_acts), 2)
            })
    unit_perf.sort(key=lambda x: x['rate'], reverse=True)

    return jsonify({
        'kpis':           kpis,
        'trend':          monthly_trend(activities),
        'by_unit_type':   type_stats,
        'top_units':      unit_perf[:10]
    })

# ── Dashboard: Treasurer ──────────────────────────────────────────────────────
@app.route('/api/dashboard/treasurer', methods=['GET'])
@require_role('admin', 'treasurer')
def dashboard_treasurer():
    accommodations = Accommodation.query.all()
    activities     = Activity.query.all()
    total_cost     = sum(a.total_cost or 0 for a in accommodations)
    total_parts    = sum(a.participants or 1 for a in accommodations)
    avg_cpp        = total_cost / total_parts if total_parts else 0
    total_co2      = sum(a.co2_kg or 0 for a in activities)

    # Cost by activity type
    from collections import defaultdict
    by_type = defaultdict(lambda: {'total_cost': 0, 'count': 0, 'participants': 0})
    for ac in accommodations:
        t = ac.activity_type or 'Unknown'
        by_type[t]['total_cost']   += (ac.total_cost   or 0)
        by_type[t]['count']        += 1
        by_type[t]['participants'] += (ac.participants  or 0)
    cost_by_type = [{'type': k, **v} for k, v in by_type.items()]

    # Monthly cost trend
    cost_trend = defaultdict(lambda: {'total_cost': 0, 'count': 0})
    for ac in accommodations:
        if ac.year and ac.month:
            k = f"{ac.year}-{str(ac.month).zfill(2)}"
            cost_trend[k]['total_cost'] += (ac.total_cost or 0)
            cost_trend[k]['count']      += 1
    cost_trend_list = [{'month': k, **v} for k, v in sorted(cost_trend.items())[-12:]]

    # CO2 by unit
    co2_by_unit = defaultdict(float)
    for a in activities:
        if a.unit:
            co2_by_unit[a.unit.name] += (a.co2_kg or 0)
    co2_list = [{'unit': k, 'co2_kg': round(v, 2)}
                for k, v in sorted(co2_by_unit.items(), key=lambda x: x[1], reverse=True)[:10]]

    return jsonify({
        'kpis': {
            'total_cost':             round(total_cost, 2),
            'avg_cost_per_participant': round(avg_cpp, 2),
            'total_accommodations':   len(accommodations),
            'total_co2_kg':           round(total_co2, 2),
            'budget_utilization':     round(total_cost / max(total_cost * 1.1, 1), 2)
        },
        'cost_by_type':  cost_by_type,
        'cost_trend':    cost_trend_list,
        'co2_by_unit':   co2_list,
        'recent':        [a.to_dict() for a in accommodations[-10:]]
    })

# ── Dashboard: Units Leader ───────────────────────────────────────────────────
@app.route('/api/dashboard/unit', methods=['GET'])
@require_role('admin', 'chief', 'unit_leader')
def dashboard_unit():
    u       = get_current_user()
    unit_id = request.args.get('unit_id', u.unit_id)
    unit    = Unit.query.get(unit_id)
    if not unit:
        return jsonify({'error': 'Unit not found'}), 404

    acts  = Activity.query.filter_by(unit_id=unit_id).order_by(Activity.date.desc()).all()
    accs  = Accommodation.query.filter_by(unit_id=unit_id).all()
    kpis  = build_kpis(acts, accs)
    preds = Prediction.query.filter_by(user_id=u.id).order_by(
            Prediction.created_at.desc()).limit(10).all()

    return jsonify({
        'unit':                 unit.to_dict(),
        'kpis':                 kpis,
        'trend':                monthly_trend(acts),
        'recent_activities':    [a.to_dict() for a in acts[:10]],
        'recent_predictions':   [p.to_dict() for p in preds]
    })

# ── Activities ────────────────────────────────────────────────────────────────
@app.route('/api/activities', methods=['GET'])
@jwt_required()
def get_activities():
    u = get_current_user()
    q = Activity.query
    if u.role == 'unit_leader':
        q = q.filter_by(unit_id=u.unit_id)
    acts = q.order_by(Activity.date.desc()).limit(200).all()
    return jsonify([a.to_dict() for a in acts])

@app.route('/api/activities', methods=['POST'])
@require_role('admin', 'chief', 'unit_leader')
def add_activity():
    data = request.get_json() or {}
    allowed = {c.name for c in Activity.__table__.columns} - {'id','created_at'}
    a = Activity(**{k: v for k, v in data.items() if k in allowed})
    db.session.add(a)
    db.session.commit()
    return jsonify(a.to_dict()), 201

# ── Accommodations ────────────────────────────────────────────────────────────
@app.route('/api/accommodations', methods=['GET'])
@jwt_required()
def get_accommodations():
    u = get_current_user()
    q = Accommodation.query
    if u.role == 'unit_leader':
        q = q.filter_by(unit_id=u.unit_id)
    return jsonify([a.to_dict() for a in q.order_by(Accommodation.year.desc()).limit(200)])

@app.route('/api/accommodations', methods=['POST'])
@require_role('admin', 'treasurer')
def add_accommodation():
    data = request.get_json() or {}
    allowed = {c.name for c in Accommodation.__table__.columns} - {'id','created_at'}
    a = Accommodation(**{k: v for k, v in data.items() if k in allowed})
    db.session.add(a)
    db.session.commit()
    return jsonify(a.to_dict()), 201

# ── ML Prediction proxy ───────────────────────────────────────────────────────
def proxy_ml(endpoint, payload, model_name):
    uid   = get_jwt_identity()
    start = time.time()
    try:
        r   = requests.post(f"{ML_API}/{endpoint}", json=payload, timeout=15)
        lat = int((time.time() - start) * 1000)
        r.raise_for_status()
        res = r.json()

        p = Prediction(
            user_id         = uid,
            model_name      = model_name,
            input_data      = json.dumps(payload),
            prediction_value= res.get('prediction') or res.get('co2_kg'),
            prediction_label= res.get('predicted_performance') or res.get('niveau_co2'),
            confidence      = res.get('confidence'),
            latency_ms      = lat,
            status          = 'success'
        )
        db.session.add(p)
        db.session.commit()
        PRED_COUNT.labels(model=model_name, status='success').inc()
        return jsonify(res)

    except Exception as e:
        lat = int((time.time() - start) * 1000)
        db.session.add(Prediction(
            user_id=uid, model_name=model_name,
            input_data=json.dumps(payload), latency_ms=lat, status='error'
        ))
        db.session.commit()
        PRED_COUNT.labels(model=model_name, status='error').inc()
        ERR_COUNT.labels(endpoint=endpoint).inc()
        log.error(f'ML proxy error [{model_name}]: {e}')
        return jsonify({'error': str(e)}), 502

@app.route('/api/predict/camp-cost',   methods=['POST'])
@jwt_required()
def pred_camp_cost():
    return proxy_ml('predict-camp-cost', request.get_json(), 'SVR_CampCost')

@app.route('/api/predict/adherents',   methods=['POST'])
@jwt_required()
def pred_adherents():
    return proxy_ml('predict-adherents', request.get_json(), 'LR_Adherents')

@app.route('/api/predict/co2',         methods=['POST'])
@jwt_required()
def pred_co2():
    return proxy_ml('predict-co2', request.get_json(), 'RF_CO2')

@app.route('/api/predict/performance', methods=['POST'])
@jwt_required()
def pred_performance():
    return proxy_ml('predict', request.get_json(), 'Performance')

@app.route('/api/predict/forecast',    methods=['POST'])
@jwt_required()
def pred_forecast():
    return proxy_ml('forecast', request.get_json(), 'SARIMA')

# ── Alerts ────────────────────────────────────────────────────────────────────
@app.route('/api/alerts', methods=['GET'])
@jwt_required()
def get_alerts():
    resolved = request.args.get('resolved', 'false') == 'true'
    alerts   = Alert.query.filter_by(resolved=resolved).order_by(Alert.created_at.desc()).all()
    ALERT_GAUGE.set(Alert.query.filter_by(resolved=False).count())
    return jsonify([a.to_dict() for a in alerts])

@app.route('/api/alerts/<int:aid>/resolve', methods=['PUT'])
@require_role('admin')
def resolve_alert(aid):
    a = Alert.query.get_or_404(aid)
    a.resolved = True
    db.session.commit()
    return jsonify(a.to_dict())

def fire_alert(alert_type, severity, message):
    db.session.add(Alert(alert_type=alert_type, severity=severity, message=message))
    db.session.commit()
    ALERT_GAUGE.inc()
    log.warning(f'ALERT [{severity.upper()}] {alert_type}: {message}')

# ── Drift & monitoring ────────────────────────────────────────────────────────
BASELINE = {'avg_latency_ms': 200, 'error_rate': 0.05, 'r2': 0.71, 'confidence': 0.85}

@app.route('/api/monitoring/stats', methods=['GET'])
@require_role('admin')
def monitoring_stats():
    preds = Prediction.query.all()
    n     = len(preds)
    errs  = sum(1 for p in preds if p.status == 'error')
    lat   = sum(p.latency_ms or 0 for p in preds) / n if n else 0
    return jsonify({
        'total_predictions': n,
        'error_count':       errs,
        'error_rate':        round(errs / n, 4) if n else 0,
        'avg_latency_ms':    round(lat, 1),
        'active_alerts':     Alert.query.filter_by(resolved=False).count(),
        'baseline':          BASELINE
    })

@app.route('/api/monitoring/drift-check', methods=['POST'])
@require_role('admin')
def drift_check():
    data  = request.get_json() or {}
    fired = []
    if data.get('avg_latency_ms', 0) > BASELINE['avg_latency_ms'] * 1.5:
        fire_alert('high_latency', 'high',
            f"Latency {data['avg_latency_ms']}ms > baseline {BASELINE['avg_latency_ms']}ms")
        DRIFT_COUNT.labels(type='latency').inc()
        fired.append('high_latency')
    if data.get('r2') and abs(data['r2'] - BASELINE['r2']) > 0.05:
        fire_alert('accuracy_drop', 'critical',
            f"R² dropped to {data['r2']} (baseline={BASELINE['r2']})")
        DRIFT_COUNT.labels(type='accuracy').inc()
        fired.append('accuracy_drop')
    if data.get('confidence') and data['confidence'] < BASELINE['confidence'] - 0.10:
        fire_alert('confidence_drop', 'medium',
            f"Confidence {data['confidence']} below baseline {BASELINE['confidence']}")
        DRIFT_COUNT.labels(type='confidence').inc()
        fired.append('confidence_drop')
    if data.get('error_rate', 0) > BASELINE['error_rate']:
        fire_alert('high_error_rate', 'high',
            f"Error rate {data['error_rate']} > baseline {BASELINE['error_rate']}")
        DRIFT_COUNT.labels(type='error_rate').inc()
        fired.append('high_error_rate')
    return jsonify({'alerts_fired': fired, 'baseline': BASELINE})

# ── Prometheus metrics endpoint ───────────────────────────────────────────────
@app.route('/metrics')
def metrics():
    return generate_latest(), 200, {'Content-Type': CONTENT_TYPE_LATEST}

@app.route('/api/health')
def health():
    return jsonify({'status': 'ok', 'service': 'scout-flask-backend', 'version': '1.0'})

# ── Bootstrap ─────────────────────────────────────────────────────────────────
if __name__ == '__main__':
    with app.app_context():
        db.create_all()
    app.run(host='0.0.0.0', port=5001, debug=True)
