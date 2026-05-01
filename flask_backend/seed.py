"""
Run once to populate the database with initial data.
Usage: python seed.py
"""
from app import app
from models import db, User, Delegation, Unit, Activity, Accommodation
from datetime import date
import random, math

def seed():
    with app.app_context():
        db.create_all()

        # ── Delegations ───────────────────────────────────────────────────────
        delegations_data = [
            ('Tunis',   'Grand Tunis'),
            ('Sfax',    'Centre'),
            ('Sousse',  'Sahel'),
            ('Bizerte', 'Nord'),
            ('Gabès',   'Sud'),
        ]
        delegations = []
        for name, region in delegations_data:
            if not Delegation.query.filter_by(name=name).first():
                d = Delegation(name=name, region=region)
                db.session.add(d)
                delegations.append(d)
        db.session.commit()
        delegations = Delegation.query.all()

        # ── Units ─────────────────────────────────────────────────────────────
        unit_types = [
            ('Eclaireurs',  'كشافة'),
            ('Routiers',    'جوالة'),
            ('Louveteaux',  'أشبال'),
            ('Guides',      'مرشدات'),
            ('Chefs',       'قادة'),
        ]
        units = []
        for d in delegations:
            for utype, utype_ar in unit_types:
                name = f"{utype} — {d.name}"
                if not Unit.query.filter_by(name=name).first():
                    u = Unit(name=name, name_ar=f"{utype_ar} {d.name}",
                             unit_type=utype, delegation_id=d.id)
                    db.session.add(u)
                    units.append(u)
        db.session.commit()
        units = Unit.query.all()

        # ── Users ─────────────────────────────────────────────────────────────
        users_data = [
            # email, password, first, last, role, delegation_idx, unit_idx
            ('admin@scout.tn',       'Admin@123',   'System', 'Admin',         'admin',       None, None),
            ('chief@scout.tn',       'Chief@123',   'Ahmed',  'Ben Ali',        'chief',       None, None),
            ('treasurer@scout.tn',   'Treas@123',   'Fatma',  'Trabelsi',       'treasurer',   None, None),
            ('leader1@scout.tn',     'Leader@123',  'Mariem', 'Chaabane',       'unit_leader', 1,    1),
            ('leader2@scout.tn',     'Leader@123',  'Sami',   'Mansouri',       'unit_leader', 2,    6),
            ('leader3@scout.tn',     'Leader@123',  'Rania',  'Khelifi',        'unit_leader', 3,    11),
        ]
        for email, pwd, fn, ln, role, del_id, unit_id in users_data:
            if not User.query.filter_by(email=email).first():
                u = User(email=email, first_name=fn, last_name=ln,
                         role=role, delegation_id=del_id, unit_id=unit_id)
                u.set_password(pwd)
                db.session.add(u)
        db.session.commit()

        # ── Activities ────────────────────────────────────────────────────────
        act_types   = ['Camp', 'Formation', 'Sortie', 'Échange', 'Action sociale', 'Réunion']
        perf_classes= ['Élevé', 'Moyen', 'Faible']
        seasons     = ['2022-2023', '2023-2024', '2024-2025']

        for unit in units:
            for season in seasons:
                year = int(season.split('-')[0])
                for month in range(1, 13):
                    nb_inscrits  = random.randint(20, 80)
                    taux         = round(random.uniform(0.5, 0.99), 2)
                    nb_presents  = int(nb_inscrits * taux)
                    co2          = round(random.uniform(20, 300), 2)
                    perf         = random.choices(perf_classes, weights=[0.4, 0.4, 0.2])[0]
                    a = Activity(
                        unit_id       = unit.id,
                        activity_type = random.choice(act_types),
                        date          = date(year, month, random.randint(1, 28)),
                        season        = season,
                        year          = year,
                        month         = month,
                        nb_inscrits   = nb_inscrits,
                        nb_presents   = nb_presents,
                        taux_presence = taux,
                        nb_activities = random.randint(1, 8),
                        co2_kg        = co2,
                        performance_class = perf
                    )
                    db.session.add(a)

        db.session.commit()

        # ── Accommodations ────────────────────────────────────────────────────
        acc_types   = ['Tente', 'Maison de scout', 'Centre de formation', 'Hôtel']
        locations   = ['Ain Draham', 'Tabarka', 'Hammamet', 'Nabeul', 'Beja']
        for unit in units[:15]:   # subset to keep seed fast
            for _ in range(random.randint(2, 6)):
                parts  = random.randint(15, 60)
                dur    = random.randint(3, 10)
                base   = round(random.uniform(30, 120), 2)
                total  = round(base * dur * parts * random.uniform(0.8, 1.2), 2)
                a = Accommodation(
                    unit_id            = unit.id,
                    activity_type      = random.choice(['Camp', 'Échange']),
                    accommodation_type = random.choice(acc_types),
                    location           = random.choice(locations),
                    region_type        = random.choice(['Rural', 'Urbain', 'Côtier']),
                    season             = random.choice(seasons),
                    year               = random.randint(2022, 2024),
                    month              = random.randint(1, 12),
                    duration_days      = dur,
                    capacity           = parts + random.randint(0, 20),
                    participants       = parts,
                    leaders_count      = random.randint(2, 6),
                    distance_km        = round(random.uniform(10, 300), 1),
                    comfort_level      = random.randint(1, 5),
                    base_cost_per_day  = base,
                    total_cost         = total,
                    cost_per_participant = round(total / parts, 2),
                    meals_included     = random.choice([True, False]),
                    transport_included = random.choice([True, False])
                )
                db.session.add(a)
        db.session.commit()

        print('✅ Database seeded successfully!')
        print(f'   Delegations : {Delegation.query.count()}')
        print(f'   Units       : {Unit.query.count()}')
        print(f'   Users       : {User.query.count()}')
        print(f'   Activities  : {Activity.query.count()}')
        print(f'   Accommodations: {Accommodation.query.count()}')
        print()
        print('Default login credentials:')
        print('  admin@scout.tn       / Admin@123   (Administrator)')
        print('  chief@scout.tn       / Chief@123   (Chief Scout Group Leader)')
        print('  treasurer@scout.tn   / Treas@123   (Treasurer)')
        print('  leader1@scout.tn     / Leader@123  (Units Leader)')

if __name__ == '__main__':
    seed()
