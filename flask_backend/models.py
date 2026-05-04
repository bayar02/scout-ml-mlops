from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import generate_password_hash, check_password_hash
from datetime import datetime

db = SQLAlchemy()

# ─────────────────────────────────────────────────────────────────────────────
class Delegation(db.Model):
    __tablename__ = 'delegations'
    id          = db.Column(db.Integer, primary_key=True)
    name        = db.Column(db.String(100), nullable=False)
    region      = db.Column(db.String(100))
    gouvernorat = db.Column(db.String(100))          # e.g. "Grand Tunis"
    phone       = db.Column(db.String(30))
    address     = db.Column(db.String(300))
    president   = db.Column(db.String(150))           # delegation president name
    created_at  = db.Column(db.DateTime, default=datetime.utcnow)

    units = db.relationship('Unit', backref='delegation', lazy=True)
    users = db.relationship('User', backref='delegation', lazy=True,
                            foreign_keys='User.delegation_id')

    def to_dict(self):
        return {
            'id': self.id, 'name': self.name, 'region': self.region,
            'gouvernorat': self.gouvernorat, 'phone': self.phone,
            'address': self.address, 'president': self.president
        }


# ─────────────────────────────────────────────────────────────────────────────
class Unit(db.Model):
    __tablename__ = 'units'
    id            = db.Column(db.Integer, primary_key=True)
    name          = db.Column(db.String(150), nullable=False)
    name_ar       = db.Column(db.String(150))
    unit_type     = db.Column(db.String(80))   # الأشبال | الجوالة | الكشافة …
    delegation_id = db.Column(db.Integer, db.ForeignKey('delegations.id'))
    founding_year = db.Column(db.Integer)
    description   = db.Column(db.Text)
    total_members = db.Column(db.Integer, default=0)
    created_at    = db.Column(db.DateTime, default=datetime.utcnow)

    activities     = db.relationship('Activity',      backref='unit', lazy=True)
    accommodations = db.relationship('Accommodation', backref='unit', lazy=True)
    users          = db.relationship('User',          backref='unit', lazy=True,
                                    foreign_keys='User.unit_id')
    projects       = db.relationship('Project',       backref='unit', lazy=True)
    budgets        = db.relationship('Budget',        backref='unit', lazy=True)

    def to_dict(self):
        return {
            'id': self.id, 'name': self.name, 'name_ar': self.name_ar,
            'unit_type': self.unit_type,
            'delegation': self.delegation.name if self.delegation else None,
            'delegation_id': self.delegation_id,
            'founding_year': self.founding_year,
            'total_members': self.total_members,
            'description': self.description
        }


# ─────────────────────────────────────────────────────────────────────────────
class User(db.Model):
    __tablename__ = 'users'
    id            = db.Column(db.Integer, primary_key=True)
    email         = db.Column(db.String(200), unique=True, nullable=False)
    password_hash = db.Column(db.String(256), nullable=False)
    first_name    = db.Column(db.String(80))
    last_name     = db.Column(db.String(80))
    role          = db.Column(db.String(30), nullable=False, default='unit_leader')
    delegation_id = db.Column(db.Integer, db.ForeignKey('delegations.id'), nullable=True)
    unit_id       = db.Column(db.Integer, db.ForeignKey('units.id'),       nullable=True)
    phone         = db.Column(db.String(20))
    cin           = db.Column(db.String(20))           # national ID
    birth_date    = db.Column(db.Date)
    address       = db.Column(db.String(300))
    badge_level   = db.Column(db.String(50))           # Scout | Chef | Instructeur
    years_exp     = db.Column(db.Integer, default=0)
    is_active     = db.Column(db.Boolean, default=True)
    created_at    = db.Column(db.DateTime, default=datetime.utcnow)
    created_by    = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)

    predictions = db.relationship('Prediction', backref='user', lazy=True)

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
                'admin':       'Administrateur',
                'chief':       'Chef de Groupe',
                'treasurer':   'Trésorier',
                'unit_leader': 'Chef d\'Unité'
            }.get(self.role, self.role),
            'phone':        self.phone,
            'cin':          self.cin,
            'address':      self.address,
            'badge_level':  self.badge_level,
            'years_exp':    self.years_exp,
            'is_active':    self.is_active,
            'delegation_id':self.delegation_id,
            'delegation':   self.delegation.name if self.delegation else None,
            'unit_id':      self.unit_id,
            'unit':         self.unit.name if self.unit else None,
            'created_at':   self.created_at.isoformat()
        }


# ─────────────────────────────────────────────────────────────────────────────
class Activity(db.Model):
    __tablename__ = 'activities'
    id                = db.Column(db.Integer, primary_key=True)
    unit_id           = db.Column(db.Integer, db.ForeignKey('units.id'))
    project_id        = db.Column(db.Integer, db.ForeignKey('projects.id'), nullable=True)
    activity_type     = db.Column(db.String(100))   # Camp | Formation | Sortie | Échange …
    title             = db.Column(db.String(200))
    description       = db.Column(db.Text)
    location          = db.Column(db.String(200))
    date              = db.Column(db.Date)
    season            = db.Column(db.String(20))
    year              = db.Column(db.Integer)
    month             = db.Column(db.Integer)
    nb_inscrits       = db.Column(db.Integer)
    nb_presents       = db.Column(db.Integer)
    nb_leaders        = db.Column(db.Integer, default=2)
    taux_presence     = db.Column(db.Float)
    nb_activities     = db.Column(db.Integer)
    co2_kg            = db.Column(db.Float)
    transport_type    = db.Column(db.String(50))    # Bus | Train | Louage | Minibus | Marche
    transport_km      = db.Column(db.Float)
    budget_depense    = db.Column(db.Float)          # actual budget spent
    performance_class = db.Column(db.String(20))    # Élevé | Moyen | Faible
    created_at        = db.Column(db.DateTime, default=datetime.utcnow)

    co2_records = db.relationship('CO2Record', backref='activity', lazy=True)

    def to_dict(self):
        return {
            'id': self.id, 'unit_id': self.unit_id,
            'unit_name': self.unit.name if self.unit else None,
            'unit_type': self.unit.unit_type if self.unit else None,
            'delegation': self.unit.delegation.name if self.unit and self.unit.delegation else None,
            'project_id': self.project_id,
            'activity_type': self.activity_type,
            'title': self.title,
            'description': self.description,
            'location': self.location,
            'date':   self.date.isoformat() if self.date else None,
            'season': self.season, 'year': self.year, 'month': self.month,
            'nb_inscrits': self.nb_inscrits, 'nb_presents': self.nb_presents,
            'nb_leaders': self.nb_leaders,
            'taux_presence': self.taux_presence,
            'nb_activities': self.nb_activities,
            'co2_kg': self.co2_kg,
            'transport_type': self.transport_type,
            'transport_km': self.transport_km,
            'budget_depense': self.budget_depense,
            'performance_class': self.performance_class
        }


# ─────────────────────────────────────────────────────────────────────────────
class AccommodationSite(db.Model):
    """Master list of known scout accommodation sites in Tunisia."""
    __tablename__ = 'accommodation_sites'
    id            = db.Column(db.Integer, primary_key=True)
    name          = db.Column(db.String(200), nullable=False)
    site_type     = db.Column(db.String(100))    # Maison de scout | Centre | Auberge …
    location      = db.Column(db.String(200))    # city/village
    gouvernorat   = db.Column(db.String(100))
    region_type   = db.Column(db.String(50))     # Rural | Urbain | Côtier | Montagne | Désert
    capacity      = db.Column(db.Integer)
    latitude      = db.Column(db.Float)
    longitude     = db.Column(db.Float)
    address       = db.Column(db.String(300))
    phone         = db.Column(db.String(30))
    base_cost_per_day = db.Column(db.Float)
    has_kitchen   = db.Column(db.Boolean, default=True)
    has_infirmary = db.Column(db.Boolean, default=False)
    has_sports_field = db.Column(db.Boolean, default=False)
    created_at    = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id, 'name': self.name, 'site_type': self.site_type,
            'location': self.location, 'gouvernorat': self.gouvernorat,
            'region_type': self.region_type, 'capacity': self.capacity,
            'latitude': self.latitude, 'longitude': self.longitude,
            'base_cost_per_day': self.base_cost_per_day,
            'has_kitchen': self.has_kitchen, 'has_infirmary': self.has_infirmary,
            'has_sports_field': self.has_sports_field
        }


# ─────────────────────────────────────────────────────────────────────────────
class Accommodation(db.Model):
    __tablename__        = 'accommodations'
    id                   = db.Column(db.Integer, primary_key=True)
    unit_id              = db.Column(db.Integer, db.ForeignKey('units.id'))
    site_id              = db.Column(db.Integer, db.ForeignKey('accommodation_sites.id'), nullable=True)
    activity_type        = db.Column(db.String(100))
    accommodation_type   = db.Column(db.String(100))
    location             = db.Column(db.String(200))
    gouvernorat          = db.Column(db.String(100))
    region_type          = db.Column(db.String(80))
    season               = db.Column(db.String(20))
    year                 = db.Column(db.Integer)
    month                = db.Column(db.Integer)
    duration_days        = db.Column(db.Integer)
    capacity             = db.Column(db.Integer)
    participants         = db.Column(db.Integer)
    leaders_count        = db.Column(db.Integer)
    distance_km          = db.Column(db.Float)
    transport_type       = db.Column(db.String(50))
    comfort_level        = db.Column(db.Integer)     # 1–5
    base_cost_per_day    = db.Column(db.Float)
    total_cost           = db.Column(db.Float)
    cost_per_participant = db.Column(db.Float)
    meals_included       = db.Column(db.Boolean, default=False)
    transport_included   = db.Column(db.Boolean, default=False)
    created_at           = db.Column(db.DateTime, default=datetime.utcnow)

    site = db.relationship('AccommodationSite', backref='stays', lazy=True,
                           foreign_keys=[site_id])

    def to_dict(self):
        return {
            'id': self.id, 'unit_id': self.unit_id,
            'unit_name': self.unit.name if self.unit else None,
            'site_id': self.site_id,
            'site_name': self.site.name if self.site else None,
            'activity_type': self.activity_type,
            'accommodation_type': self.accommodation_type,
            'location': self.location, 'gouvernorat': self.gouvernorat,
            'region_type': self.region_type,
            'season': self.season, 'year': self.year, 'month': self.month,
            'duration_days': self.duration_days,
            'participants': self.participants, 'leaders_count': self.leaders_count,
            'distance_km': self.distance_km, 'transport_type': self.transport_type,
            'comfort_level': self.comfort_level,
            'total_cost': self.total_cost,
            'cost_per_participant': self.cost_per_participant,
            'meals_included': self.meals_included,
            'transport_included': self.transport_included
        }


# ─────────────────────────────────────────────────────────────────────────────
class Project(db.Model):
    __tablename__ = 'projects'
    id            = db.Column(db.Integer, primary_key=True)
    unit_id       = db.Column(db.Integer, db.ForeignKey('units.id'))
    title         = db.Column(db.String(200), nullable=False)
    description   = db.Column(db.Text)
    project_type  = db.Column(db.String(100))   # Camp | Formation | Action sociale | Échange | Environnement
    status        = db.Column(db.String(30), default='En cours')  # Planifié | En cours | Terminé | Annulé
    season        = db.Column(db.String(20))
    year          = db.Column(db.Integer)
    start_date    = db.Column(db.Date)
    end_date      = db.Column(db.Date)
    budget_alloue = db.Column(db.Float)          # allocated budget
    budget_depense= db.Column(db.Float)          # spent budget
    participants  = db.Column(db.Integer)
    leaders_count = db.Column(db.Integer)
    co2_kg        = db.Column(db.Float)
    location      = db.Column(db.String(200))
    created_at    = db.Column(db.DateTime, default=datetime.utcnow)

    activities = db.relationship('Activity', backref='project', lazy=True)

    def to_dict(self):
        return {
            'id': self.id, 'unit_id': self.unit_id,
            'unit_name': self.unit.name if self.unit else None,
            'unit_type': self.unit.unit_type if self.unit else None,
            'title': self.title, 'description': self.description,
            'project_type': self.project_type, 'status': self.status,
            'season': self.season, 'year': self.year,
            'start_date': self.start_date.isoformat() if self.start_date else None,
            'end_date':   self.end_date.isoformat()   if self.end_date   else None,
            'budget_alloue': self.budget_alloue,
            'budget_depense': self.budget_depense,
            'participants': self.participants,
            'leaders_count': self.leaders_count,
            'co2_kg': self.co2_kg,
            'location': self.location
        }


# ─────────────────────────────────────────────────────────────────────────────
class CO2Record(db.Model):
    """Detailed CO2 record per activity/transport leg."""
    __tablename__  = 'co2_records'
    id             = db.Column(db.Integer, primary_key=True)
    activity_id    = db.Column(db.Integer, db.ForeignKey('activities.id'), nullable=True)
    unit_id        = db.Column(db.Integer, db.ForeignKey('units.id'))
    year           = db.Column(db.Integer)
    month          = db.Column(db.Integer)
    season         = db.Column(db.String(20))
    transport_type = db.Column(db.String(50))    # Bus | Train | Louage | Minibus | Marche | Vélo
    distance_km    = db.Column(db.Float)
    passengers     = db.Column(db.Integer)
    co2_kg         = db.Column(db.Float)         # calculated emission
    emission_factor = db.Column(db.Float)        # kgCO2/km/passenger
    created_at     = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id, 'activity_id': self.activity_id,
            'unit_id': self.unit_id,
            'year': self.year, 'month': self.month, 'season': self.season,
            'transport_type': self.transport_type,
            'distance_km': self.distance_km,
            'passengers': self.passengers,
            'co2_kg': self.co2_kg,
            'emission_factor': self.emission_factor
        }


# ─────────────────────────────────────────────────────────────────────────────
class Budget(db.Model):
    """Annual budget allocation and spending per unit."""
    __tablename__     = 'budgets'
    id                = db.Column(db.Integer, primary_key=True)
    unit_id           = db.Column(db.Integer, db.ForeignKey('units.id'))
    year              = db.Column(db.Integer)
    season            = db.Column(db.String(20))
    budget_alloue     = db.Column(db.Float)        # total allocated
    budget_depense    = db.Column(db.Float)        # total spent
    budget_camps      = db.Column(db.Float)        # for camps
    budget_formation  = db.Column(db.Float)        # for training
    budget_materiel   = db.Column(db.Float)        # for equipment
    budget_admin      = db.Column(db.Float)        # administrative
    cotisations       = db.Column(db.Float)        # membership fees collected
    subventions       = db.Column(db.Float)        # grants received
    dons              = db.Column(db.Float)        # donations received
    created_at        = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        utilization = round(self.budget_depense / self.budget_alloue, 3) \
                      if self.budget_alloue else 0
        return {
            'id': self.id, 'unit_id': self.unit_id,
            'unit_name': self.unit.name if self.unit else None,
            'year': self.year, 'season': self.season,
            'budget_alloue': self.budget_alloue,
            'budget_depense': self.budget_depense,
            'budget_camps': self.budget_camps,
            'budget_formation': self.budget_formation,
            'budget_materiel': self.budget_materiel,
            'budget_admin': self.budget_admin,
            'cotisations': self.cotisations,
            'subventions': self.subventions,
            'dons': self.dons,
            'utilization': utilization
        }


# ─────────────────────────────────────────────────────────────────────────────
class TrainingLog(db.Model):
    """Records every ML model retrain event with before/after metrics."""
    __tablename__  = 'training_logs'
    id             = db.Column(db.Integer, primary_key=True)
    model_name     = db.Column(db.String(80))   # SVR | LR_Adherents | RF_CO2 | Performance | SARIMA
    trigger        = db.Column(db.String(50))   # manual | auto_new_data | scheduled
    n_samples      = db.Column(db.Integer)       # training set size
    r2_before      = db.Column(db.Float)
    r2_after       = db.Column(db.Float)
    rmse_before    = db.Column(db.Float)
    rmse_after     = db.Column(db.Float)
    mae_after      = db.Column(db.Float)
    training_time_s= db.Column(db.Float)
    status         = db.Column(db.String(20), default='success')
    notes          = db.Column(db.Text)
    created_at     = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        improvement = round((self.r2_after - self.r2_before), 4) \
                      if self.r2_before and self.r2_after else 0
        return {
            'id': self.id, 'model_name': self.model_name,
            'trigger': self.trigger, 'n_samples': self.n_samples,
            'r2_before': self.r2_before, 'r2_after': self.r2_after,
            'rmse_before': self.rmse_before, 'rmse_after': self.rmse_after,
            'mae_after': self.mae_after,
            'training_time_s': self.training_time_s,
            'improvement': improvement,
            'status': self.status, 'notes': self.notes,
            'created_at': self.created_at.isoformat()
        }


# ─────────────────────────────────────────────────────────────────────────────
class Prediction(db.Model):
    __tablename__    = 'predictions'
    id               = db.Column(db.Integer, primary_key=True)
    user_id          = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    model_name       = db.Column(db.String(80))
    input_data       = db.Column(db.Text)
    prediction_value = db.Column(db.Float,  nullable=True)
    prediction_label = db.Column(db.String(50), nullable=True)
    confidence       = db.Column(db.Float,  nullable=True)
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


# ─────────────────────────────────────────────────────────────────────────────
class Alert(db.Model):
    __tablename__ = 'alerts'
    id          = db.Column(db.Integer, primary_key=True)
    alert_type  = db.Column(db.String(80))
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
