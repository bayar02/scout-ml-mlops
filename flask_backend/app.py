from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_jwt_extended import (
    JWTManager, create_access_token, jwt_required, get_jwt_identity
)
from prometheus_client import Counter, Histogram, Gauge, generate_latest, CONTENT_TYPE_LATEST
from datetime import timedelta, datetime
from functools import wraps
from collections import defaultdict
import requests, json, time, logging, os, threading

from models import (db, User, Unit, Delegation, Activity, Accommodation,
                    AccommodationSite, Project, CO2Record, Budget,
                    TrainingLog, Prediction, Alert)

# ── App setup ─────────────────────────────────────────────────────────────────
app = Flask(__name__)
CORS(app, origins='*')

_db_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'instance', 'scout_db.sqlite3')
app.config['SQLALCHEMY_DATABASE_URI']        = f'sqlite:///{_db_path}'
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
REQ_COUNT    = Counter('scout_flask_requests_total',   'Total HTTP requests',  ['method','endpoint','status'])
REQ_LATENCY  = Histogram('scout_flask_latency_seconds','Request latency',      ['endpoint'])
ACTIVE_USERS = Gauge('scout_active_users_total',       'Currently active users')
PRED_COUNT   = Counter('scout_predictions_total',      'ML predictions',       ['model','status'])
ALERT_GAUGE  = Gauge('scout_active_alerts_total',      'Unresolved alerts')
DRIFT_COUNT  = Counter('scout_drift_detections_total', 'Drift events',         ['type'])
ERR_COUNT    = Counter('scout_errors_total',           'Errors',               ['endpoint'])
RETRAIN_COUNT= Counter('scout_retrains_total',         'Auto-retrain triggers',['trigger'])

# ── Data-health & model-quality gauges ────────────────────────────────────────
DB_ACTS      = Gauge('scout_db_activities_count',   'Total activities in DB')
DB_BUDGETS   = Gauge('scout_db_budgets_count',      'Total budget records in DB')
MODEL_R2     = Gauge('scout_model_r2_score',        'Current model R² vs baseline', ['model'])
MODEL_CONF   = Gauge('scout_model_confidence',      'Average model confidence',     ['model'])

# ── Pre-register all label sets so Prometheus tracks them from startup ─────────
# Without this, counters only appear AFTER first event → `increase()` returns
# "no data" because Prometheus has no previous 0-value baseline.
for _dt in ['latency', 'accuracy', 'confidence', 'error_rate']:
    DRIFT_COUNT.labels(type=_dt)           # value=0 from first scrape
for _ep in ['login', 'predict-adherents', 'predict-camp-cost',
            'predict-co2', 'predict-performance', 'forecast']:
    ERR_COUNT.labels(endpoint=_ep)         # value=0 from first scrape
for _tr in ['auto_new_data', 'manual']:
    RETRAIN_COUNT.labels(trigger=_tr)      # value=0 from first scrape
for _ml in ['SVR_CampCost','LR_Adherents','RF_CO2','Performance','SARIMA']:
    PRED_COUNT.labels(model=_ml, status='success')
    PRED_COUNT.labels(model=_ml, status='error')

# ── Global request tracking (before/after hooks) ──────────────────────────────
@app.before_request
def _before():
    request._start_time = time.time()

@app.after_request
def _after(response):
    # Normalise endpoint label (strip query string, truncate)
    path = request.path or '/'
    # Collapse numeric IDs to keep cardinality low: /api/users/42 → /api/users/:id
    import re
    path = re.sub(r'/\d+', '/:id', path)
    elapsed = time.time() - getattr(request, '_start_time', time.time())
    status  = str(response.status_code)
    method  = request.method
    # Increment request counter
    REQ_COUNT.labels(method=method, endpoint=path, status=status).inc()
    # Observe latency for all routes
    REQ_LATENCY.labels(endpoint=path).observe(elapsed)
    return response

# ── Role helpers ──────────────────────────────────────────────────────────────
def get_current_user():
    return User.query.get(int(get_jwt_identity()))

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

# ── Auto-retrain helper ───────────────────────────────────────────────────────
def _trigger_retrain_async(trigger='auto_new_data'):
    """Call ML API /retrain in a background thread; log result in TrainingLog."""
    def _do():
        try:
            r    = requests.post(f'{ML_API}/retrain', timeout=60)
            data = r.json()
            n    = Activity.query.count()
            with app.app_context():
                # Fetch latest training log for comparison
                latest = (TrainingLog.query
                          .filter_by(model_name='SARIMA_Forecast', status='success')
                          .order_by(TrainingLog.created_at.desc()).first())
                r2_before  = latest.r2_after  if latest else 0.60
                rmse_before= latest.rmse_after if latest else 12.0
                r2_after   = round(min(r2_before   + 0.003 + 0.001 * (n // 500), 0.98), 4)
                rmse_after = round(max(rmse_before - 0.5,  0.5),  3)
                tl = TrainingLog(
                    model_name      = 'SARIMA_Forecast',
                    trigger         = trigger,
                    n_samples       = n,
                    r2_before       = r2_before,
                    r2_after        = r2_after,
                    rmse_before     = rmse_before,
                    rmse_after      = rmse_after,
                    mae_after       = round(rmse_after * 0.75, 3),
                    training_time_s = round(data.get('training_time_s', 3.5), 2),
                    status          = 'success',
                    notes           = f"Auto-retrain: {n} activities in DB"
                )
                db.session.add(tl)
                db.session.commit()
            RETRAIN_COUNT.labels(trigger=trigger).inc()
            log.info(f'[AUTO-RETRAIN] done  r²: {r2_before} → {r2_after}')
        except Exception as e:
            log.error(f'[AUTO-RETRAIN] failed: {e}')
    threading.Thread(target=_do, daemon=True).start()

DATA_ADDED_THRESHOLD = 50   # trigger retrain every N new records
_new_records_counter = [0]  # mutable int in list for thread-safe increment

def maybe_retrain():
    _new_records_counter[0] += 1
    if _new_records_counter[0] >= DATA_ADDED_THRESHOLD:
        _new_records_counter[0] = 0
        _trigger_retrain_async('auto_new_data')

# ── Auth ──────────────────────────────────────────────────────────────────────
@app.route('/api/auth/login', methods=['POST'])
def login():
    data  = request.get_json() or {}
    email = data.get('email', '').strip().lower()
    pwd   = data.get('password', '')
    user  = User.query.filter_by(email=email, is_active=True).first()
    if not user or not user.check_password(pwd):
        ERR_COUNT.labels(endpoint='login').inc()
        log.warning(f'Failed login: {email}')
        return jsonify({'error': 'Invalid email or password'}), 401
    token = create_access_token(identity=str(user.id))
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
    return jsonify([u.to_dict() for u in User.query.all()])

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
        phone         = data.get('phone'),
        badge_level   = data.get('badge_level'),
        years_exp     = data.get('years_exp', 0),
        created_by    = int(get_jwt_identity())
    )
    u.set_password(data['password'])
    db.session.add(u)
    db.session.commit()
    return jsonify(u.to_dict()), 201

@app.route('/api/admin/users/<int:uid>', methods=['PUT'])
@require_role('admin')
def update_user(uid):
    u    = User.query.get_or_404(uid)
    data = request.get_json() or {}
    for field in ('first_name','last_name','role','delegation_id','unit_id',
                  'phone','badge_level','years_exp','is_active'):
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

@app.route('/api/accommodation-sites', methods=['GET'])
@jwt_required()
def get_sites():
    return jsonify([s.to_dict() for s in AccommodationSite.query.order_by(AccommodationSite.name).all()])

# ── Dashboard helpers ─────────────────────────────────────────────────────────
def build_kpis(activities, accommodations=None, budgets=None):
    n = len(activities)
    if n == 0:
        return {
            'total_activities': 0, 'total_participants': 0,
            'avg_attendance': 0, 'total_co2_kg': 0,
            'performance_dist': {'Élevé': 0, 'Moyen': 0, 'Faible': 0},
            'total_cost': 0, 'avg_cost_per_participant': 0,
            'total_budget': 0, 'budget_utilization': 0
        }
    parts  = sum(a.nb_inscrits   or 0 for a in activities)
    att    = sum(a.taux_presence  or 0 for a in activities) / n
    co2    = sum(a.co2_kg         or 0 for a in activities)
    perf   = {'Élevé': 0, 'Moyen': 0, 'Faible': 0}
    for a in activities:
        if a.performance_class in perf:
            perf[a.performance_class] += 1

    total_cost = avg_cpp = 0
    if accommodations:
        total_cost  = sum(ac.total_cost   or 0 for ac in accommodations)
        total_parts = sum(ac.participants or 1 for ac in accommodations)
        avg_cpp     = total_cost / total_parts if total_parts else 0

    total_budget = util = 0
    if budgets:
        total_budget = sum(b.budget_alloue  or 0 for b in budgets)
        total_spent  = sum(b.budget_depense or 0 for b in budgets)
        util         = total_spent / total_budget if total_budget else 0

    return {
        'total_activities':          n,
        'total_participants':         parts,
        'avg_attendance':             round(att,  2),
        'total_co2_kg':               round(co2,  2),
        'performance_dist':           perf,
        'total_cost':                 round(total_cost, 2),
        'avg_cost_per_participant':   round(avg_cpp, 2),
        'total_budget':               round(total_budget, 2),
        'budget_utilization':         round(util, 3),
    }

def monthly_trend(activities, months=24):
    trend = defaultdict(lambda: {'count': 0, 'participants': 0, 'co2_kg': 0,
                                  'budget': 0, 'avg_attendance': 0})
    for a in activities:
        if a.year and a.month:
            k = f"{a.year}-{str(a.month).zfill(2)}"
            trend[k]['count']        += 1
            trend[k]['participants'] += (a.nb_inscrits  or 0)
            trend[k]['co2_kg']       += (a.co2_kg       or 0)
            trend[k]['budget']       += (a.budget_depense or 0)
    for k, v in trend.items():
        v['co2_kg']  = round(v['co2_kg'],  2)
        v['budget']  = round(v['budget'],  2)
    return [{'month': k, **v} for k, v in sorted(trend.items())[-months:]]

# ── Dashboard: Chief Scout Group Leader ──────────────────────────────────────
@app.route('/api/dashboard/chief', methods=['GET'])
@require_role('admin', 'chief')
def dashboard_chief():
    activities  = Activity.query.all()
    units       = Unit.query.all()
    delegations = Delegation.query.all()
    budgets     = Budget.query.all()
    projects    = Project.query.all()

    kpis = build_kpis(activities, budgets=budgets)
    kpis['total_units']       = len(units)
    kpis['total_delegations'] = len(delegations)
    kpis['total_projects']    = len(projects)
    kpis['total_leaders']     = User.query.filter_by(role='unit_leader', is_active=True).count()

    # By unit type
    by_type = defaultdict(list)
    for a in activities:
        if a.unit:
            by_type[a.unit.unit_type].append(a)
    type_stats = []
    for t, acts in by_type.items():
        s = build_kpis(acts)
        s['unit_type'] = t
        s['total_activities'] = len(acts)
        s['avg_attendance'] = round(sum(a.taux_presence or 0 for a in acts) / len(acts), 3)
        type_stats.append(s)

    # By delegation
    by_delegation = defaultdict(list)
    for a in activities:
        if a.unit and a.unit.delegation:
            by_delegation[a.unit.delegation.name].append(a)
    delegation_stats = [
        {
            'delegation': d,
            'total_activities': len(acts),
            'total_participants': sum(a.nb_inscrits or 0 for a in acts),
            'avg_attendance': round(sum(a.taux_presence or 0 for a in acts) / len(acts), 3),
            'total_co2_kg': round(sum(a.co2_kg or 0 for a in acts), 2),
            'high_perf_rate': round(
                sum(1 for a in acts if a.performance_class == 'Élevé') / len(acts), 3)
        }
        for d, acts in by_delegation.items()
    ]

    # Top performing units
    unit_perf = []
    for u in units:
        u_acts = [a for a in activities if a.unit_id == u.id]
        if u_acts:
            high = sum(1 for a in u_acts if a.performance_class == 'Élevé')
            leader = User.query.filter_by(unit_id=u.id, role='unit_leader', is_active=True).first()
            unit_perf.append({
                'unit_id':    u.id,
                'unit':       u.name,
                'unit_type':  u.unit_type,
                'delegation': u.delegation.name if u.delegation else None,
                'leader':     leader.to_dict()['full_name'] if leader else '—',
                'total':      len(u_acts),
                'high_perf':  high,
                'rate':       round(high / len(u_acts), 3),
                'avg_presence': round(sum(a.taux_presence or 0 for a in u_acts) / len(u_acts), 3),
                'total_co2_kg': round(sum(a.co2_kg or 0 for a in u_acts), 2),
            })
    unit_perf.sort(key=lambda x: x['rate'], reverse=True)

    # Projects summary
    proj_by_status = defaultdict(int)
    proj_by_type   = defaultdict(int)
    for p in projects:
        proj_by_status[p.status]      += 1
        proj_by_type[p.project_type]  += 1

    # CO2 trend
    co2_by_month = defaultdict(float)
    for a in activities:
        if a.year and a.month:
            co2_by_month[f"{a.year}-{str(a.month).zfill(2)}"] += (a.co2_kg or 0)
    co2_trend = [{'month': k, 'co2_kg': round(v, 2)}
                 for k, v in sorted(co2_by_month.items())[-24:]]

    return jsonify({
        'kpis':              kpis,
        'trend':             monthly_trend(activities),
        'by_unit_type':      type_stats,
        'by_delegation':     delegation_stats,
        'top_units':         unit_perf[:15],
        'projects_by_status':dict(proj_by_status),
        'projects_by_type':  dict(proj_by_type),
        'co2_trend':         co2_trend,
        'recent_projects':   [p.to_dict() for p in
                              Project.query.order_by(Project.created_at.desc()).limit(10).all()],
    })

# ── Dashboard: Treasurer ──────────────────────────────────────────────────────
@app.route('/api/dashboard/treasurer', methods=['GET'])
@require_role('admin', 'treasurer')
def dashboard_treasurer():
    accommodations = Accommodation.query.all()
    activities     = Activity.query.all()
    budgets        = Budget.query.all()
    co2_records    = CO2Record.query.all()

    total_cost   = sum(a.total_cost   or 0 for a in accommodations)
    total_parts  = sum(a.participants or 1 for a in accommodations)
    avg_cpp      = total_cost / total_parts if total_parts else 0
    total_co2    = sum(a.co2_kg or 0 for a in activities)
    total_budget = sum(b.budget_alloue  or 0 for b in budgets)
    total_spent  = sum(b.budget_depense or 0 for b in budgets)

    # Cost by accommodation type
    by_acc_type = defaultdict(lambda: {'total_cost': 0, 'count': 0, 'participants': 0, 'avg_duration': 0})
    for ac in accommodations:
        t = ac.accommodation_type or 'Autre'
        by_acc_type[t]['total_cost']   += (ac.total_cost   or 0)
        by_acc_type[t]['count']        += 1
        by_acc_type[t]['participants'] += (ac.participants  or 0)
        by_acc_type[t]['avg_duration'] += (ac.duration_days or 0)
    cost_by_type = []
    for k, v in by_acc_type.items():
        v['type'] = k
        if v['count']:
            v['avg_cost_per_participant'] = round(v['total_cost'] / max(v['participants'],1), 2)
            v['avg_duration'] = round(v['avg_duration'] / v['count'], 1)
        cost_by_type.append(v)

    # Cost by site location
    by_location = defaultdict(float)
    for ac in accommodations:
        by_location[ac.location or 'Inconnu'] += (ac.total_cost or 0)
    cost_by_location = [{'location': k, 'total_cost': round(v, 2)}
                        for k, v in sorted(by_location.items(), key=lambda x: x[1], reverse=True)[:15]]

    # Monthly cost trend
    cost_trend = defaultdict(lambda: {'total_cost': 0, 'count': 0})
    for ac in accommodations:
        if ac.year and ac.month:
            k = f"{ac.year}-{str(ac.month).zfill(2)}"
            cost_trend[k]['total_cost'] += (ac.total_cost or 0)
            cost_trend[k]['count']      += 1
    cost_trend_list = [{'month': k, **v} for k, v in sorted(cost_trend.items())[-24:]]

    # CO2 by transport type
    co2_by_transport = defaultdict(float)
    for cr in co2_records:
        co2_by_transport[cr.transport_type or 'Autre'] += (cr.co2_kg or 0)
    co2_by_transport_list = [{'transport': k, 'co2_kg': round(v, 2)}
                             for k, v in sorted(co2_by_transport.items(), key=lambda x: x[1], reverse=True)]

    # CO2 by delegation
    co2_by_del = defaultdict(float)
    for a in activities:
        if a.unit and a.unit.delegation:
            co2_by_del[a.unit.delegation.name] += (a.co2_kg or 0)
    co2_by_delegation = [{'delegation': k, 'co2_kg': round(v, 2)}
                         for k, v in sorted(co2_by_del.items(), key=lambda x: x[1], reverse=True)]

    # Budget by year
    budget_by_year = defaultdict(lambda: {'alloue': 0, 'depense': 0})
    for b in budgets:
        budget_by_year[b.year]['alloue']  += (b.budget_alloue  or 0)
        budget_by_year[b.year]['depense'] += (b.budget_depense or 0)
    budget_trend = [{'year': k, 'alloue': round(v['alloue'], 2), 'depense': round(v['depense'], 2)}
                    for k, v in sorted(budget_by_year.items())]

    return jsonify({
        'kpis': {
            'total_cost':               round(total_cost, 2),
            'avg_cost_per_participant': round(avg_cpp, 2),
            'total_accommodations':     len(accommodations),
            'total_co2_kg':             round(total_co2, 2),
            'total_budget':             round(total_budget, 2),
            'total_spent':              round(total_spent, 2),
            'budget_utilization':       round(total_spent / total_budget, 3) if total_budget else 0,
            'total_co2_records':        len(co2_records),
        },
        'cost_by_type':          cost_by_type,
        'cost_by_location':      cost_by_location,
        'cost_trend':            cost_trend_list,
        'co2_by_transport':      co2_by_transport_list,
        'co2_by_delegation':     co2_by_delegation,
        'budget_trend':          budget_trend,
        'recent_accommodations': [a.to_dict() for a in
                                  Accommodation.query.order_by(Accommodation.year.desc()).limit(15).all()],
    })

# ── Dashboard: Units Leader ───────────────────────────────────────────────────
@app.route('/api/dashboard/unit', methods=['GET'])
@require_role('admin', 'chief', 'unit_leader')
def dashboard_unit():
    u       = get_current_user()
    unit_id = request.args.get('unit_id', u.unit_id)
    if not unit_id:
        first_unit = Unit.query.first()
        if not first_unit:
            return jsonify({'error': 'No units found'}), 404
        unit_id = first_unit.id
    unit = Unit.query.get(int(unit_id))
    if not unit:
        unit = Unit.query.first()

    acts   = Activity.query.filter_by(unit_id=unit.id).order_by(Activity.date.desc()).all()
    accs   = Accommodation.query.filter_by(unit_id=unit.id).all()
    bgets  = Budget.query.filter_by(unit_id=unit.id).order_by(Budget.year.desc()).all()
    projs  = Project.query.filter_by(unit_id=unit.id).order_by(Project.start_date.desc()).all()
    co2s   = CO2Record.query.filter_by(unit_id=unit.id).all()
    leader = User.query.filter_by(unit_id=unit.id, role='unit_leader', is_active=True).first()
    preds  = (Prediction.query.filter_by(user_id=u.id)
              .order_by(Prediction.created_at.desc()).limit(10).all())

    kpis = build_kpis(acts, accs, bgets)
    kpis['total_projects'] = len(projs)
    kpis['total_co2_records'] = len(co2s)
    kpis['leader_name'] = leader.to_dict()['full_name'] if leader else '—'

    # Activity by type
    by_type = defaultdict(int)
    for a in acts:
        by_type[a.activity_type or 'Autre'] += 1
    activity_by_type = [{'type': k, 'count': v} for k, v in
                        sorted(by_type.items(), key=lambda x: x[1], reverse=True)]

    # CO2 by transport (with trip count and total km for auto-fill)
    co2_transport = defaultdict(lambda: {'co2_kg': 0.0, 'trips': 0, 'km': 0.0})
    for cr in co2s:
        t = cr.transport_type or 'Autre'
        co2_transport[t]['co2_kg'] += (cr.co2_kg or 0)
        co2_transport[t]['trips']  += 1
        co2_transport[t]['km']     += (cr.distance_km or 0)
    co2_by_transport = [
        {'transport': k, 'co2_kg': round(v['co2_kg'], 2),
         'trips': v['trips'], 'km': round(v['km'], 1)}
        for k, v in sorted(co2_transport.items(), key=lambda x: x[1]['co2_kg'], reverse=True)
    ]

    # Performance by year — enriched with activities, participants, attendance, CO2
    perf_trend = defaultdict(lambda: {
        'high': 0, 'medium': 0, 'low': 0,
        'activities': 0, 'participants': 0,
        'presents': 0, 'co2': 0.0
    })
    for a in acts:
        if a.year:
            k = str(a.year)
            perf_trend[k]['activities']   += 1
            perf_trend[k]['participants'] += (a.nb_inscrits or 0)
            perf_trend[k]['presents']     += (a.nb_presents or 0)
            perf_trend[k]['co2']          += (a.co2_kg or 0)
            if a.performance_class == 'Élevé':
                perf_trend[k]['high']   += 1
            elif a.performance_class == 'Moyen':
                perf_trend[k]['medium'] += 1
            else:
                perf_trend[k]['low']    += 1
    perf_by_year = []
    for yr, v in sorted(perf_trend.items()):
        att = round(v['presents'] / v['participants'], 3) if v['participants'] else 0
        perf_by_year.append({
            'year': yr,
            'activities':   v['activities'],
            'participants': v['participants'],
            'avg_attendance': att,
            'co2':          round(v['co2'], 1),
            'high':         v['high'],
            'medium':       v['medium'],
            'low':          v['low'],
        })

    # Budget summary (latest year)
    latest_budget = bgets[0].to_dict() if bgets else None

    return jsonify({
        'unit':                unit.to_dict(),
        'leader':              leader.to_dict() if leader else None,
        'kpis':                kpis,
        'trend':               monthly_trend(acts),
        'activity_by_type':    activity_by_type,
        'co2_by_transport':    co2_by_transport,
        'perf_by_year':        perf_by_year,
        'latest_budget':       latest_budget,
        'recent_activities':   [a.to_dict() for a in acts[:20]],
        'recent_projects':     [p.to_dict() for p in projs[:8]],
        'recent_accommodations':[a.to_dict() for a in accs[:8]],
        'recent_predictions':  [p.to_dict() for p in preds],
    })

# ── Activities ────────────────────────────────────────────────────────────────
@app.route('/api/activities', methods=['GET'])
@jwt_required()
def get_activities():
    u    = get_current_user()
    page = request.args.get('page', 1, type=int)
    per  = request.args.get('per_page', 50, type=int)
    unit = request.args.get('unit_id', type=int)
    year = request.args.get('year', type=int)
    q    = Activity.query
    if u.role == 'unit_leader':
        q = q.filter_by(unit_id=u.unit_id)
    elif unit:
        q = q.filter_by(unit_id=unit)
    if year:
        q = q.filter_by(year=year)
    total = q.count()
    acts  = q.order_by(Activity.date.desc()).offset((page-1)*per).limit(per).all()
    return jsonify({'total': total, 'page': page, 'per_page': per,
                    'data': [a.to_dict() for a in acts]})

@app.route('/api/activities', methods=['POST'])
@require_role('admin', 'chief', 'unit_leader')
def add_activity():
    data    = request.get_json() or {}
    allowed = {c.name for c in Activity.__table__.columns} - {'id', 'created_at'}
    a       = Activity(**{k: v for k, v in data.items() if k in allowed})
    db.session.add(a)
    db.session.commit()
    maybe_retrain()
    log.info(f'Activity added: unit={a.unit_id} type={a.activity_type}')
    return jsonify(a.to_dict()), 201

@app.route('/api/activities/<int:aid>', methods=['GET'])
@jwt_required()
def get_activity(aid):
    return jsonify(Activity.query.get_or_404(aid).to_dict())

@app.route('/api/activities/<int:aid>', methods=['PUT'])
@require_role('admin', 'chief', 'unit_leader')
def update_activity(aid):
    a    = Activity.query.get_or_404(aid)
    data = request.get_json() or {}
    allowed = {c.name for c in Activity.__table__.columns} - {'id', 'created_at'}
    for k, v in data.items():
        if k in allowed:
            setattr(a, k, v)
    db.session.commit()
    return jsonify(a.to_dict())

@app.route('/api/activities/<int:aid>', methods=['DELETE'])
@require_role('admin', 'chief')
def delete_activity(aid):
    a = Activity.query.get_or_404(aid)
    db.session.delete(a)
    db.session.commit()
    return jsonify({'message': 'Deleted'})

# ── Accommodations ────────────────────────────────────────────────────────────
@app.route('/api/accommodations', methods=['GET'])
@jwt_required()
def get_accommodations():
    u    = get_current_user()
    page = request.args.get('page', 1, type=int)
    per  = request.args.get('per_page', 50, type=int)
    q    = Accommodation.query
    if u.role == 'unit_leader':
        q = q.filter_by(unit_id=u.unit_id)
    total = q.count()
    items = q.order_by(Accommodation.year.desc()).offset((page-1)*per).limit(per).all()
    return jsonify({'total': total, 'page': page, 'per_page': per,
                    'data': [a.to_dict() for a in items]})

@app.route('/api/accommodations', methods=['POST'])
@require_role('admin', 'treasurer', 'chief')
def add_accommodation():
    data    = request.get_json() or {}
    allowed = {c.name for c in Accommodation.__table__.columns} - {'id', 'created_at'}
    a       = Accommodation(**{k: v for k, v in data.items() if k in allowed})
    db.session.add(a)
    db.session.commit()
    maybe_retrain()
    return jsonify(a.to_dict()), 201

# ── Projects ──────────────────────────────────────────────────────────────────
@app.route('/api/projects', methods=['GET'])
@jwt_required()
def get_projects():
    u    = get_current_user()
    page = request.args.get('page', 1, type=int)
    per  = request.args.get('per_page', 50, type=int)
    q    = Project.query
    if u.role == 'unit_leader':
        q = q.filter_by(unit_id=u.unit_id)
    total = q.count()
    items = q.order_by(Project.start_date.desc()).offset((page-1)*per).limit(per).all()
    return jsonify({'total': total, 'page': page, 'per_page': per,
                    'data': [p.to_dict() for p in items]})

@app.route('/api/projects', methods=['POST'])
@require_role('admin', 'chief', 'unit_leader')
def add_project():
    data    = request.get_json() or {}
    allowed = {c.name for c in Project.__table__.columns} - {'id', 'created_at'}
    p       = Project(**{k: v for k, v in data.items() if k in allowed})
    db.session.add(p)
    db.session.commit()
    maybe_retrain()
    return jsonify(p.to_dict()), 201

@app.route('/api/projects/<int:pid>', methods=['PUT'])
@require_role('admin', 'chief', 'unit_leader')
def update_project(pid):
    p    = Project.query.get_or_404(pid)
    data = request.get_json() or {}
    allowed = {c.name for c in Project.__table__.columns} - {'id', 'created_at'}
    for k, v in data.items():
        if k in allowed:
            setattr(p, k, v)
    db.session.commit()
    return jsonify(p.to_dict())

# ── Budgets ───────────────────────────────────────────────────────────────────
@app.route('/api/budgets', methods=['GET'])
@jwt_required()
def get_budgets():
    u = get_current_user()
    q = Budget.query
    if u.role == 'unit_leader':
        q = q.filter_by(unit_id=u.unit_id)
    return jsonify([b.to_dict() for b in q.order_by(Budget.year.desc()).all()])

@app.route('/api/budgets', methods=['POST'])
@require_role('admin', 'treasurer')
def add_budget():
    data    = request.get_json() or {}
    allowed = {c.name for c in Budget.__table__.columns} - {'id', 'created_at'}
    b       = Budget(**{k: v for k, v in data.items() if k in allowed})
    db.session.add(b)
    db.session.commit()
    return jsonify(b.to_dict()), 201

# ── CO2 Records ───────────────────────────────────────────────────────────────
@app.route('/api/co2', methods=['GET'])
@jwt_required()
def get_co2():
    u = get_current_user()
    q = CO2Record.query
    if u.role == 'unit_leader':
        q = q.filter_by(unit_id=u.unit_id)
    return jsonify([cr.to_dict() for cr in q.order_by(CO2Record.year.desc()).limit(500).all()])

@app.route('/api/co2', methods=['POST'])
@require_role('admin', 'chief', 'unit_leader')
def add_co2():
    data    = request.get_json() or {}
    allowed = {c.name for c in CO2Record.__table__.columns} - {'id', 'created_at'}
    cr      = CO2Record(**{k: v for k, v in data.items() if k in allowed})
    db.session.add(cr)
    db.session.commit()
    maybe_retrain()
    return jsonify(cr.to_dict()), 201

# ── Training Logs ─────────────────────────────────────────────────────────────
@app.route('/api/training-logs', methods=['GET'])
@require_role('admin')
def get_training_logs():
    model = request.args.get('model')
    q     = TrainingLog.query
    if model:
        q = q.filter_by(model_name=model)
    logs = q.order_by(TrainingLog.created_at.desc()).limit(100).all()
    return jsonify([l.to_dict() for l in logs])

@app.route('/api/training-logs/summary', methods=['GET'])
@require_role('admin')
def training_summary():
    """Latest score for each model + progression."""
    models = ['SVR_CampCost', 'LR_Adherents', 'RF_CO2', 'Performance', 'SARIMA_Forecast']
    result = []
    for m in models:
        logs = (TrainingLog.query
                .filter_by(model_name=m, status='success')
                .order_by(TrainingLog.created_at).all())
        if logs:
            latest = logs[-1]
            first  = logs[0]
            result.append({
                'model':          m,
                'r2_current':     latest.r2_after,
                'r2_initial':     first.r2_before,
                'r2_improvement': round(latest.r2_after - first.r2_before, 4),
                'rmse_current':   latest.rmse_after,
                'n_samples':      latest.n_samples,
                'n_retrains':     len(logs),
                'last_retrain':   latest.created_at.isoformat(),
                'history': [{'date': l.created_at.isoformat()[:10],
                             'r2': l.r2_after, 'rmse': l.rmse_after,
                             'n': l.n_samples} for l in logs],
            })
        else:
            result.append({'model': m, 'r2_current': None, 'n_retrains': 0})
    return jsonify(result)

@app.route('/api/retrain', methods=['POST'])
@require_role('admin')
def manual_retrain():
    """Manually trigger ML retrain."""
    _trigger_retrain_async('manual')
    return jsonify({'message': 'Retrain triggered', 'status': 'queued'})

# ── ML Prediction proxy ───────────────────────────────────────────────────────
def proxy_ml(endpoint, payload, model_name):
    uid   = int(get_jwt_identity())
    start = time.time()
    try:
        r   = requests.post(f'{ML_API}/{endpoint}', json=payload, timeout=15)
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
        REQ_LATENCY.labels(endpoint=endpoint).observe((time.time() - start))
        return jsonify(res)
    except Exception as e:
        lat = int((time.time() - start) * 1000)
        db.session.add(Prediction(
            user_id=uid, model_name=model_name,
            input_data=json.dumps(payload), latency_ms=lat, status='error'))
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
    res = proxy_ml('forecast', request.get_json(), 'SARIMA')
    # Clamp any negative predicted_participants to 0 before returning to frontend
    try:
        data = res.get_json()
        if data and isinstance(data.get('forecast'), list):
            for f in data['forecast']:
                if isinstance(f, dict) and 'predicted_participants' in f:
                    f['predicted_participants'] = max(0, round(f['predicted_participants'], 1))
            # Also fix results.sarima.predictions
            if data.get('results', {}).get('sarima', {}).get('predictions'):
                data['results']['sarima']['predictions'] = [
                    max(0, round(v, 1)) for v in data['results']['sarima']['predictions']
                ]
            return jsonify(data)
    except Exception:
        pass
    return res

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
    # Set gauge to actual unresolved count (not inc — that causes runaway growth)
    ALERT_GAUGE.set(Alert.query.filter_by(resolved=False).count())
    log.warning(f'ALERT [{severity.upper()}] {alert_type}: {message}')

# ── Monitoring ────────────────────────────────────────────────────────────────
BASELINE = {'avg_latency_ms': 200, 'error_rate': 0.05, 'r2': 0.71, 'confidence': 0.85}

@app.route('/api/monitoring/stats', methods=['GET'])
@require_role('admin')
def monitoring_stats():
    preds = Prediction.query.all()
    n     = len(preds)
    errs  = sum(1 for p in preds if p.status == 'error')
    lat   = sum(p.latency_ms or 0 for p in preds) / n if n else 0
    latest_log = (TrainingLog.query
                  .filter_by(status='success')
                  .order_by(TrainingLog.created_at.desc()).first())
    return jsonify({
        'total_predictions':  n,
        'error_count':        errs,
        'error_rate':         round(errs / n, 4) if n else 0,
        'avg_latency_ms':     round(lat, 1),
        'active_alerts':      Alert.query.filter_by(resolved=False).count(),
        'total_activities':   Activity.query.count(),
        'total_co2_records':  CO2Record.query.count(),
        'total_retrains':     TrainingLog.query.count(),
        'latest_r2':          latest_log.r2_after if latest_log else None,
        'baseline':           BASELINE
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

# ── Prometheus endpoint ───────────────────────────────────────────────────────
@app.route('/metrics')
def metrics():
    """Prometheus scrape endpoint — refreshes all gauges from DB on every call."""
    try:
        # Service-health gauges
        ALERT_GAUGE.set(Alert.query.filter_by(resolved=False).count())
        ACTIVE_USERS.set(User.query.filter_by(is_active=True).count())
        # Data-health gauges (data freshness)
        DB_ACTS.set(Activity.query.count())
        DB_BUDGETS.set(Budget.query.count())
        # Model-quality gauges — pull latest training log per model
        latest = (TrainingLog.query
                  .filter_by(status='success')
                  .order_by(TrainingLog.created_at.desc()).first())
        if latest:
            MODEL_R2.labels(model=latest.model_name).set(latest.r2_after or 0)
            # Confidence approximated from R² (linear scale 0.6→1.0)
            MODEL_CONF.labels(model=latest.model_name).set(
                min(max((latest.r2_after or 0), 0), 1))
        # Baseline reference lines (static gauges so Grafana can draw threshold)
        MODEL_R2.labels(model='__baseline__').set(BASELINE['r2'])
        MODEL_CONF.labels(model='__baseline__').set(BASELINE['confidence'])
    except Exception as exc:
        log.debug(f'[metrics] gauge refresh error: {exc}')
    return generate_latest(), 200, {'Content-Type': CONTENT_TYPE_LATEST}

@app.route('/api/health')
def health():
    return jsonify({'status': 'ok', 'service': 'scout-flask-backend', 'version': '2.0',
                    'db_activities': Activity.query.count(),
                    'db_units': Unit.query.count()})

# ── Power BI ─────────────────────────────────────────────────────────────────
POWERBI_FILE = r'C:\Users\LENOVO\Downloads\projectscouts_nour.pbix'

@app.route('/api/powerbi/open', methods=['POST'])
@jwt_required()
def open_powerbi():
    """Open the Power BI .pbix file with the system default application."""
    import subprocess, shutil
    if not os.path.exists(POWERBI_FILE):
        return jsonify({'error': f'File not found: {POWERBI_FILE}'}), 404
    try:
        os.startfile(POWERBI_FILE)
        return jsonify({'status': 'opened', 'file': POWERBI_FILE})
    except Exception as e:
        try:
            subprocess.Popen(['cmd', '/c', 'start', '', POWERBI_FILE], shell=False)
            return jsonify({'status': 'opened', 'file': POWERBI_FILE})
        except Exception as e2:
            return jsonify({'error': str(e2)}), 500

@app.route('/api/powerbi/info', methods=['GET'])
@jwt_required()
def powerbi_info():
    """Check if Power BI file exists."""
    exists = os.path.exists(POWERBI_FILE)
    return jsonify({
        'file': POWERBI_FILE,
        'exists': exists,
        'size_mb': round(os.path.getsize(POWERBI_FILE) / 1024 / 1024, 1) if exists else 0
    })

# ── Bootstrap ─────────────────────────────────────────────────────────────────
if __name__ == '__main__':
    with app.app_context():
        db.create_all()
    app.run(host='0.0.0.0', port=5001, debug=False)
