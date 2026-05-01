from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import generate_password_hash, check_password_hash
from datetime import datetime

db = SQLAlchemy()

class Delegation(db.Model):
    __tablename__ = 'delegations'
    id         = db.Column(db.Integer, primary_key=True)
    name       = db.Column(db.String(100), nullable=False)
    region     = db.Column(db.String(100))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    units      = db.relationship('Unit', backref='delegation', lazy=True)
    users      = db.relationship('User', backref='delegation', lazy=True,
                                 foreign_keys='User.delegation_id')

    def to_dict(self):
        return {'id': self.id, 'name': self.name, 'region': self.region}


class Unit(db.Model):
    __tablename__ = 'units'
    id            = db.Column(db.Integer, primary_key=True)
    name          = db.Column(db.String(150), nullable=False)
    name_ar       = db.Column(db.String(150))
    # Eclaireurs | Routiers | Louveteaux | Guides | Chefs
    unit_type     = db.Column(db.String(80))
    delegation_id = db.Column(db.Integer, db.ForeignKey('delegations.id'))
    created_at    = db.Column(db.DateTime, default=datetime.utcnow)

    activities    = db.relationship('Activity',    backref='unit', lazy=True)
    accommodations= db.relationship('Accommodation', backref='unit', lazy=True)
    users         = db.relationship('User', backref='unit', lazy=True,
                                    foreign_keys='User.unit_id')

    def to_dict(self):
        return {
            'id': self.id, 'name': self.name, 'name_ar': self.name_ar,
            'unit_type': self.unit_type,
            'delegation': self.delegation.name if self.delegation else None,
            'delegation_id': self.delegation_id
        }


class User(db.Model):
    __tablename__ = 'users'
    id            = db.Column(db.Integer, primary_key=True)
    email         = db.Column(db.String(200), unique=True, nullable=False)
    password_hash = db.Column(db.String(256), nullable=False)
    first_name    = db.Column(db.String(80))
    last_name     = db.Column(db.String(80))
    # roles: admin | chief | treasurer | unit_leader
    role          = db.Column(db.String(30), nullable=False, default='unit_leader')
    delegation_id = db.Column(db.Integer, db.ForeignKey('delegations.id'), nullable=True)
    unit_id       = db.Column(db.Integer, db.ForeignKey('units.id'),       nullable=True)
    is_active     = db.Column(db.Boolean, default=True)
    created_at    = db.Column(db.DateTime, default=datetime.utcnow)
    created_by    = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)

    predictions   = db.relationship('Prediction', backref='user', lazy=True)

    def set_password(self, raw):
        self.password_hash = generate_password_hash(raw)

    def check_password(self, raw):
        return check_password_hash(self.password_hash, raw)

    def to_dict(self):
        return {
            'id':           self.id,
            'email':        self.email,
            'first_name':   self.first_name,
            'last_name':    self.last_name,
            'full_name':    f"{self.first_name or ''} {self.last_name or ''}".strip(),
            'role':         self.role,
            'role_label':   {
                'admin':       'Administrator',
                'chief':       'Chief Scout Group Leader',
                'treasurer':   'Treasurer',
                'unit_leader': 'Units Leader'
            }.get(self.role, self.role),
            'is_active':    self.is_active,
            'delegation_id':self.delegation_id,
            'delegation':   self.delegation.name if self.delegation else None,
            'unit_id':      self.unit_id,
            'unit':         self.unit.name    if self.unit       else None,
            'created_at':   self.created_at.isoformat()
        }


class Activity(db.Model):
    __tablename__   = 'activities'
    id              = db.Column(db.Integer, primary_key=True)
    unit_id         = db.Column(db.Integer, db.ForeignKey('units.id'))
    activity_type   = db.Column(db.String(100))   # Camp | Formation | Sortie | Échange ...
    date            = db.Column(db.Date)
    season          = db.Column(db.String(20))
    year            = db.Column(db.Integer)
    month           = db.Column(db.Integer)
    nb_inscrits     = db.Column(db.Integer)
    nb_presents     = db.Column(db.Integer)
    taux_presence   = db.Column(db.Float)
    nb_activities   = db.Column(db.Integer)
    co2_kg          = db.Column(db.Float)
    performance_class = db.Column(db.String(20))  # Élevé | Moyen | Faible
    created_at      = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id, 'unit_id': self.unit_id,
            'unit_name': self.unit.name if self.unit else None,
            'activity_type': self.activity_type,
            'date':   self.date.isoformat() if self.date else None,
            'season': self.season, 'year': self.year, 'month': self.month,
            'nb_inscrits': self.nb_inscrits, 'nb_presents': self.nb_presents,
            'taux_presence': self.taux_presence,
            'nb_activities': self.nb_activities,
            'co2_kg': self.co2_kg,
            'performance_class': self.performance_class
        }


class Accommodation(db.Model):
    __tablename__       = 'accommodations'
    id                  = db.Column(db.Integer, primary_key=True)
    unit_id             = db.Column(db.Integer, db.ForeignKey('units.id'))
    activity_type       = db.Column(db.String(100))
    accommodation_type  = db.Column(db.String(100))
    location            = db.Column(db.String(200))
    region_type         = db.Column(db.String(80))
    season              = db.Column(db.String(20))
    year                = db.Column(db.Integer)
    month               = db.Column(db.Integer)
    duration_days       = db.Column(db.Integer)
    capacity            = db.Column(db.Integer)
    participants        = db.Column(db.Integer)
    leaders_count       = db.Column(db.Integer)
    distance_km         = db.Column(db.Float)
    comfort_level       = db.Column(db.Integer)
    base_cost_per_day   = db.Column(db.Float)
    total_cost          = db.Column(db.Float)
    cost_per_participant= db.Column(db.Float)
    meals_included      = db.Column(db.Boolean, default=False)
    transport_included  = db.Column(db.Boolean, default=False)
    created_at          = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id, 'unit_id': self.unit_id,
            'unit_name': self.unit.name if self.unit else None,
            'activity_type': self.activity_type,
            'accommodation_type': self.accommodation_type,
            'location': self.location, 'season': self.season,
            'year': self.year, 'month': self.month,
            'duration_days': self.duration_days,
            'participants': self.participants,
            'total_cost': self.total_cost,
            'cost_per_participant': self.cost_per_participant,
            'meals_included': self.meals_included,
            'transport_included': self.transport_included
        }


class Prediction(db.Model):
    __tablename__    = 'predictions'
    id               = db.Column(db.Integer, primary_key=True)
    user_id          = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    model_name       = db.Column(db.String(80))
    input_data       = db.Column(db.Text)
    prediction_value = db.Column(db.Float, nullable=True)
    prediction_label = db.Column(db.String(50), nullable=True)
    confidence       = db.Column(db.Float, nullable=True)
    latency_ms       = db.Column(db.Integer)
    status           = db.Column(db.String(20), default='success')
    created_at       = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id, 'model_name': self.model_name,
            'prediction_value': self.prediction_value,
            'prediction_label': self.prediction_label,
            'confidence': self.confidence,
            'latency_ms': self.latency_ms,
            'status': self.status,
            'created_at': self.created_at.isoformat()
        }


class Alert(db.Model):
    __tablename__ = 'alerts'
    id          = db.Column(db.Integer, primary_key=True)
    # drift | accuracy_drop | high_latency | error_rate | budget_overrun
    alert_type  = db.Column(db.String(80))
    # low | medium | high | critical
    severity    = db.Column(db.String(20))
    message     = db.Column(db.Text)
    resolved    = db.Column(db.Boolean, default=False)
    created_at  = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id, 'alert_type': self.alert_type,
            'severity': self.severity, 'message': self.message,
            'resolved': self.resolved,
            'created_at': self.created_at.isoformat()
        }
