"""
Comprehensive seed — Scout Tunisia
Populates the full database with realistic Tunisian data:
  - 12 delegations (real Tunisian gouvernorats)
  - 72 units (6 Arabic types × 12 delegations)
  - 75 users (72 unit leaders + admin + chief + treasurer)
  - 40 accommodation sites (real Tunisian locations)
  - 2592 activity records (72 units × 3 seasons × 12 months)
  - 500+ CO2 records
  - 300+ accommodation records
  - 216 budget records (72 units × 3 years)
  - 80 projects
  - 30 training log entries (model history)

Usage:  python seed.py
"""
from app import app
from models import (db, User, Delegation, Unit, Activity, Accommodation,
                    AccommodationSite, Project, CO2Record, Budget, TrainingLog)
from datetime import date, timedelta, datetime
import random, math

random.seed(42)   # reproducible

# ══════════════════════════════════════════════════════════════════════════════
# REFERENCE DATA
# ══════════════════════════════════════════════════════════════════════════════

DELEGATIONS = [
    # (name, region, gouvernorat, president, phone, address)
    ('Tunis',      'Grand Tunis',   'Tunis',      'Kamel Mansouri',   '71 123 456', 'Avenue Habib Bourguiba, Tunis 1000'),
    ('Ariana',     'Grand Tunis',   'Ariana',     'Sami Trabelsi',    '71 234 567', 'Rue de la République, Ariana 2080'),
    ('Bizerte',    'Nord',          'Bizerte',    'Hichem Dridi',     '72 345 678', 'Avenue 20 Mars, Bizerte 7000'),
    ('Béja',       'Nord-Ouest',    'Béja',       'Lotfi Riahi',      '78 456 789', 'Rue 18 Janvier, Béja 9000'),
    ('Nabeul',     'Cap Bon',       'Nabeul',     'Rania Sellami',    '72 567 890', 'Avenue Farhat Hached, Nabeul 8000'),
    ('Sousse',     'Sahel',         'Sousse',     'Amine Gharbi',     '73 678 901', 'Boulevard du 14 Janvier, Sousse 4000'),
    ('Monastir',   'Sahel',         'Monastir',   'Mariem Azizi',     '73 789 012', 'Avenue Habib Bourguiba, Monastir 5000'),
    ('Sfax',       'Centre-Sud',    'Sfax',       'Tarek Ferchichi',  '74 890 123', 'Avenue Hedi Chaker, Sfax 3000'),
    ('Kairouan',   'Centre',        'Kairouan',   'Wael Hajji',       '77 901 234', 'Avenue de la République, Kairouan 3100'),
    ('Gabès',      'Sud',           'Gabès',      'Majdi Guesmi',     '75 012 345', 'Avenue Farhat Hached, Gabès 6000'),
    ('Gafsa',      'Sud-Ouest',     'Gafsa',      'Hakim Nasri',      '76 123 456', 'Avenue Habib Bourguiba, Gafsa 2100'),
    ('Medenine',   'Sud',           'Medenine',   'Slim Dali',        '75 234 567', 'Avenue Ali Belhouane, Medenine 4100'),
]

UNIT_TYPES = [
    'الأشبال',    # Cubs (age 8-11)
    'الجوالة',    # Rovers (17+)
    'الكشافة',    # Scouts (11-14)
    'الزهرات',    # Flowers - girls (8-11)
    'المرشدات',   # Girl Guides (11-14)
    'الدليلات',   # Rangers - girls (14-17)
]

TUNISIAN_FIRST_NAMES_M = [
    'Ahmed','Mohamed','Ali','Omar','Youssef','Hamza','Amine','Sami','Bilel',
    'Tarek','Hakim','Karim','Slim','Wael','Majdi','Maher','Jamel','Rafik',
    'Hichem','Lotfi','Fares','Sabri','Aymen','Nidhal','Ghassen','Bassem',
    'Chokri','Foued','Adel','Taoufik','Ridha','Mounir','Nabil','Sofien',
    'Walid','Zied','Ramzi','Imed','Farouk','Brahim',
]
TUNISIAN_FIRST_NAMES_F = [
    'Rania','Mariem','Fatma','Nour','Asma','Ines','Sana','Khaoula','Sirine',
    'Houda','Hana','Najla','Samar','Emna','Olfa','Lobna','Rim','Wiem',
    'Sarra','Nesrine','Amira','Yosra','Sonia','Leila','Naima','Radhia',
    'Latifa','Moufida','Hajer','Salma','Dorra','Hela','Jihen','Nadia','Raja',
]
TUNISIAN_LAST_NAMES = [
    'Ben Ali','Trabelsi','Chaabane','Mansouri','Khelifi','Bouzid','Saadi',
    'Hamdi','Gharbi','Arbi','Jebali','Touati','Dridi','Riahi','Sellami',
    'Maamri','Haddad','Boukthir','Sboui','Baccar','Chebbi','Mejri',
    'Ferchichi','Azizi','Mrad','Hajji','Guesmi','Nasri','Dali','Oueslati',
    'Ayari','Chihi','Tlili','Mabrouk','Ben Amor','Jelassi','Romdhani',
    'Agrebi','Karkouch','Ben Salah',
]

ACCOMMODATION_SITES = [
    # (name, type, location, gouvernorat, region_type, capacity, lat, lon, cost/day)
    ('Centre Scout Ain Draham',       'Centre de scout',       'Ain Draham',   'Jendouba',  'Montagne', 120, 36.777, 8.694,   35),
    ('Maison de Scout Tabarka',       'Maison de scout',       'Tabarka',      'Jendouba',  'Côtier',   80,  36.954, 8.758,   40),
    ('Centre National Hammamet',      'Centre de formation',   'Hammamet',     'Nabeul',    'Côtier',   200, 36.399, 10.614,  55),
    ('Auberge Nabeul',                'Auberge de jeunesse',   'Nabeul',       'Nabeul',    'Côtier',   60,  36.452, 10.735,  30),
    ('Centre Scout Béja',             'Centre de scout',       'Béja',         'Béja',      'Rural',    70,  36.726, 9.182,   28),
    ('Maison de Scout Siliana',       'Maison de scout',       'Siliana',      'Siliana',   'Rural',    50,  36.085, 9.374,   22),
    ('Centre Zaghouan',               'Centre de formation',   'Zaghouan',     'Zaghouan',  'Montagne', 90,  36.402, 10.142,  32),
    ('Gîte Kairouan',                 'Gîte rural',            'Kairouan',     'Kairouan',  'Rural',    45,  35.678, 10.096,  25),
    ('Centre Scout Sbeitla',          'Centre de scout',       'Sbeitla',      'Kasserine', 'Rural',    60,  35.231, 9.123,   20),
    ('Auberge Kasserine',             'Auberge de jeunesse',   'Kasserine',    'Kasserine', 'Rural',    55,  35.167, 8.836,   18),
    ('Centre Scout Gabès',            'Centre de scout',       'Gabès',        'Gabès',     'Côtier',   80,  33.884, 9.758,   30),
    ('Maison de Scout Matmata',       'Maison de scout',       'Matmata',      'Gabès',     'Rural',    40,  33.543, 9.971,   22),
    ('Camp Douz',                     'Camp tente',            'Douz',         'Kebili',    'Désert',   150, 33.455, 9.020,   15),
    ('Centre Tozeur',                 'Centre de formation',   'Tozeur',       'Tozeur',    'Désert',   100, 33.919, 8.135,   28),
    ('Hôtel Scout Djerba',            'Hôtel',                 'Djerba',       'Medenine',  'Côtier',   180, 33.812, 10.851,  75),
    ('Auberge Monastir',              'Auberge de jeunesse',   'Monastir',     'Monastir',  'Côtier',   70,  35.778, 10.826,  35),
    ('Centre Sousse',                 'Centre de formation',   'Sousse',       'Sousse',    'Côtier',   160, 35.828, 10.638,  45),
    ('Maison de Scout Mahdia',        'Maison de scout',       'Mahdia',       'Mahdia',    'Côtier',   55,  35.503, 11.062,  32),
    ('Centre Sfax',                   'Centre de scout',       'Sfax',         'Sfax',      'Urbain',   100, 34.739, 10.760,  38),
    ('Gîte Gafsa',                    'Gîte rural',            'Gafsa',        'Gafsa',     'Rural',    45,  34.425, 8.784,   18),
    ('Centre Scout Bizerte',          'Centre de scout',       'Bizerte',      'Bizerte',   'Côtier',   90,  37.275, 9.874,   35),
    ('Maison de Scout La Marsa',      'Maison de scout',       'La Marsa',     'Tunis',     'Côtier',   65,  36.877, 10.321,  50),
    ('Auberge Sidi Bou Said',         'Auberge de jeunesse',   'Sidi Bou Said','Tunis',     'Côtier',   45,  36.869, 10.347,  55),
    ('Centre Mégrine',                'Centre de formation',   'Mégrine',      'Ben Arous', 'Urbain',   120, 36.771, 10.225,  42),
    ('Maison de Scout Ariana',        'Maison de scout',       'Ariana',       'Ariana',    'Urbain',   70,  36.862, 10.194,  38),
    ('Camp Aïn Bou Saadia',          'Camp tente',            'Kef',          'Kef',       'Montagne', 80,  36.182, 8.714,   20),
    ('Centre Scout Jendouba',         'Centre de scout',       'Jendouba',     'Jendouba',  'Rural',    60,  36.501, 8.778,   22),
    ('Gîte Sidi Bouzid',             'Gîte rural',            'Sidi Bouzid',  'Sidi Bouzid','Rural',   35,  35.037, 9.485,   15),
    ('Centre Tataouine',              'Centre de formation',   'Tataouine',    'Tataouine', 'Désert',   55,  32.930, 10.452,  20),
    ('Auberge El Kef',                'Auberge de jeunesse',   'El Kef',       'Kef',       'Rural',    50,  36.182, 8.714,   20),
    ('Centre Scout Zarzis',           'Centre de scout',       'Zarzis',       'Medenine',  'Côtier',   70,  33.505, 11.113,  28),
    ('Maison de Scout Nefta',         'Maison de scout',       'Nefta',        'Tozeur',    'Désert',   40,  33.874, 7.878,   18),
    ('Centre Chèbba',                 'Centre de formation',   'Chèbba',       'Mahdia',    'Côtier',   65,  35.237, 11.117,  30),
    ('Camp Bou Kornine',              'Camp tente',            'Ben Arous',    'Ben Arous', 'Montagne', 100, 36.740, 10.238,  25),
    ('Maison de Scout Korba',         'Maison de scout',       'Korba',        'Nabeul',    'Côtier',   60,  36.567, 10.863,  32),
    ('Centre Scout Mateur',           'Centre de scout',       'Mateur',       'Bizerte',   'Rural',    55,  37.041, 9.663,   22),
    ('Auberge Dougga',                'Auberge de jeunesse',   'Dougga',       'Béja',      'Rural',    40,  36.423, 9.220,   18),
    ('Camp Chott Jerid',              'Camp tente',            'Kébili',       'Kebili',    'Désert',   120, 33.708, 8.967,   12),
    ('Centre Borj Cedria',            'Centre de formation',   'Borj Cedria',  'Ben Arous', 'Côtier',   90,  36.720, 10.372,  38),
    ('Maison de Scout Hammam-Lif',    'Maison de scout',       'Hammam-Lif',   'Ben Arous', 'Côtier',   50,  36.730, 10.335,  35),
]

ACTIVITY_TYPES     = ['Camp', 'Formation', 'Sortie', 'Échange', 'Action sociale', 'Réunion', 'Atelier', 'Tournoi']
TRANSPORT_TYPES    = ['Bus', 'Louage', 'Train', 'Minibus', 'Marche', 'Vélo']
PERF_CLASSES       = ['Élevé', 'Moyen', 'Faible']
SEASONS            = ['2022-2023', '2023-2024', '2024-2025']
TRANSPORT_EMIT     = {'Bus': 0.089, 'Louage': 0.12, 'Train': 0.041,
                      'Minibus': 0.14, 'Marche': 0.0, 'Vélo': 0.0}

PROJECT_TEMPLATES = [
    ('Camp national annuel',        'Camp',            'Terminé'),
    ('Camp régional printemps',     'Camp',            'Terminé'),
    ('Camp de formation leadership','Formation',        'Terminé'),
    ('Formation premiers secours',  'Formation',        'Terminé'),
    ('Formation chefs d\'unité',    'Formation',        'En cours'),
    ('Journée de l\'environnement', 'Environnement',   'Terminé'),
    ('Plantation d\'arbres',        'Environnement',   'Terminé'),
    ('Nettoyage plage Hammamet',    'Environnement',   'Terminé'),
    ('Collecte sélective déchets',  'Environnement',   'En cours'),
    ('Action sociale Ramadan',      'Action sociale',  'Terminé'),
    ('Aide aux sinistrés',          'Action sociale',  'Terminé'),
    ('Visite aux orphelins',        'Action sociale',  'Terminé'),
    ('Distribution fournitures',    'Action sociale',  'En cours'),
    ('Échange international France','Échange',          'Terminé'),
    ('Échange inter-unités',        'Échange',          'Terminé'),
    ('Tournoi inter-délégations',   'Tournoi',         'Terminé'),
    ('Journée sportive annuelle',   'Tournoi',         'Planifié'),
    ('Atelier artisanat',           'Atelier',         'Terminé'),
    ('Atelier photo/vidéo',         'Atelier',         'En cours'),
    ('Projet CO2 zéro',             'Environnement',   'En cours'),
]

LOCATIONS = [s[2] for s in ACCOMMODATION_SITES]   # city names from sites

BADGE_LEVELS = ['Scout', 'Scout Senior', 'Chef d\'Unité', 'Instructeur', 'Formateur National']


# ══════════════════════════════════════════════════════════════════════════════
def co2_for_transport(transport, km, passengers):
    ef = TRANSPORT_EMIT.get(transport, 0.1)
    return round(ef * km * passengers / 1000, 3)   # tonnes → kg ×1000 cancelled

def season_for_year(year):
    return f"{year-1}-{year}" if random.random() < 0.5 else f"{year}-{year+1}"

def rand_date(year, month):
    import calendar
    _, days = calendar.monthrange(year, month)
    return date(year, month, random.randint(1, days))

def rnd(lo, hi, decimals=2):
    return round(random.uniform(lo, hi), decimals)


# ══════════════════════════════════════════════════════════════════════════════
def seed():
    with app.app_context():
        print('🗑  Dropping all tables …')
        db.drop_all()
        print('🏗  Creating schema …')
        db.create_all()

        # ── 1. DELEGATIONS ────────────────────────────────────────────────────
        print('🏛  Seeding delegations …')
        delegations = []
        for name, region, gouv, pres, phone, addr in DELEGATIONS:
            d = Delegation(name=name, region=region, gouvernorat=gouv,
                           president=pres, phone=phone, address=addr)
            db.session.add(d)
            delegations.append(d)
        db.session.commit()
        delegations = Delegation.query.order_by(Delegation.id).all()

        # ── 2. UNITS ──────────────────────────────────────────────────────────
        print('🏕  Seeding units …')
        units = []
        for d in delegations:
            for utype in UNIT_TYPES:
                founding = random.randint(1985, 2010)
                members  = random.randint(18, 65)
                u = Unit(
                    name          = f"{utype} — {d.name}",
                    name_ar       = f"{utype} {d.name}",
                    unit_type     = utype,
                    delegation_id = d.id,
                    founding_year = founding,
                    total_members = members,
                    description   = f"Unité {utype} de la délégation {d.name}, fondée en {founding}."
                )
                db.session.add(u)
                units.append(u)
        db.session.commit()
        units = Unit.query.order_by(Unit.id).all()

        # ── 3. ACCOMMODATION SITES ────────────────────────────────────────────
        print('🏠  Seeding accommodation sites …')
        sites = []
        for (sname, stype, loc, gouv, rtype, cap, lat, lon, cost) in ACCOMMODATION_SITES:
            s = AccommodationSite(
                name            = sname,
                site_type       = stype,
                location        = loc,
                gouvernorat     = gouv,
                region_type     = rtype,
                capacity        = cap,
                latitude        = lat + rnd(-0.01, 0.01),
                longitude       = lon + rnd(-0.01, 0.01),
                base_cost_per_day = cost,
                has_kitchen     = random.random() > 0.2,
                has_infirmary   = random.random() > 0.6,
                has_sports_field= random.random() > 0.4,
            )
            db.session.add(s)
            sites.append(s)
        db.session.commit()
        sites = AccommodationSite.query.order_by(AccommodationSite.id).all()

        # ── 4. USERS ──────────────────────────────────────────────────────────
        print('👤  Seeding users …')

        def make_user(email, pwd, fn, ln, role, del_id=None, unit_id=None,
                      phone=None, cin=None, badge=None, exp=0):
            if User.query.filter_by(email=email).first():
                return
            u = User(email=email, first_name=fn, last_name=ln, role=role,
                     delegation_id=del_id, unit_id=unit_id,
                     phone=phone or f"2{random.randint(1000000,9999999)}",
                     cin=cin or f"{random.randint(10000000,19999999)}",
                     badge_level=badge or 'Scout',
                     years_exp=exp)
            u.set_password(pwd)
            db.session.add(u)

        # System accounts
        make_user('admin@scout.tn',     'Admin@123',  'System',  'Admin',     'admin',     badge='Formateur National', exp=15)
        make_user('chief@scout.tn',     'Chief@123',  'Ahmed',   'Ben Ali',   'chief',     badge='Formateur National', exp=20)
        make_user('treasurer@scout.tn', 'Treas@123',  'Fatma',   'Trabelsi',  'treasurer', badge='Instructeur',        exp=12)
        db.session.commit()

        # One unit_leader per unit with realistic Tunisian names
        first_m = TUNISIAN_FIRST_NAMES_M.copy()
        first_f = TUNISIAN_FIRST_NAMES_F.copy()
        random.shuffle(first_m); random.shuffle(first_f)

        for i, unit in enumerate(units):
            # Female units get female leaders
            is_female_unit = unit.unit_type in ('الزهرات', 'المرشدات', 'الدليلات')
            if is_female_unit:
                fn = first_f[i % len(first_f)]
            else:
                fn = first_m[i % len(first_m)]
            ln    = random.choice(TUNISIAN_LAST_NAMES)
            idx   = i + 1
            email = f"leader{idx:03d}@scout.tn"
            make_user(
                email, 'Leader@123', fn, ln, 'unit_leader',
                del_id=unit.delegation_id, unit_id=unit.id,
                badge=random.choice(BADGE_LEVELS[1:4]),
                exp=random.randint(2, 18)
            )
        db.session.commit()

        # ── 5. ACTIVITIES ─────────────────────────────────────────────────────
        print('📅  Seeding activities (this may take a moment) …')
        all_activities = []
        for unit in units:
            for season in SEASONS:
                year = int(season.split('-')[0])
                for month in range(1, 13):
                    nb_inscrits = random.randint(15, 70)
                    taux        = rnd(0.45, 0.99)
                    nb_presents = int(nb_inscrits * taux)
                    transport   = random.choice(TRANSPORT_TYPES)
                    km          = rnd(5, 250)
                    co2         = co2_for_transport(transport, km, nb_presents)
                    leaders     = random.randint(2, 6)
                    budget_dep  = rnd(200, 3500)
                    perf        = random.choices(PERF_CLASSES, weights=[0.40, 0.40, 0.20])[0]
                    atype       = random.choice(ACTIVITY_TYPES)
                    a = Activity(
                        unit_id        = unit.id,
                        activity_type  = atype,
                        title          = f"{atype} {unit.unit_type} — {date(year,month,1).strftime('%B %Y')}",
                        location       = random.choice(LOCATIONS),
                        date           = rand_date(year, month),
                        season         = season,
                        year           = year,
                        month          = month,
                        nb_inscrits    = nb_inscrits,
                        nb_presents    = nb_presents,
                        nb_leaders     = leaders,
                        taux_presence  = round(taux, 3),
                        nb_activities  = random.randint(1, 10),
                        co2_kg         = round(co2 * 1000, 2),   # kg
                        transport_type = transport,
                        transport_km   = round(km, 1),
                        budget_depense = round(budget_dep, 2),
                        performance_class = perf,
                    )
                    db.session.add(a)
                    all_activities.append(a)

        db.session.commit()
        all_activities = Activity.query.order_by(Activity.id).all()

        # ── 6. PROJECTS ───────────────────────────────────────────────────────
        print('📋  Seeding projects …')
        for unit in random.sample(units, min(40, len(units))):
            tmpl = random.choice(PROJECT_TEMPLATES)
            title, ptype, status = tmpl
            season = random.choice(SEASONS)
            year   = int(season.split('-')[0])
            start  = rand_date(year, random.randint(1, 6))
            end    = start + timedelta(days=random.randint(3, 30))
            alloc  = rnd(500, 8000)
            spent  = rnd(alloc * 0.6, alloc * 1.05)
            p = Project(
                unit_id       = unit.id,
                title         = f"{title} — {unit.delegation.name}",
                description   = f"Projet {ptype.lower()} organisé par l'unité {unit.name}.",
                project_type  = ptype,
                status        = status,
                season        = season,
                year          = year,
                start_date    = start,
                end_date      = end,
                budget_alloue = round(alloc, 2),
                budget_depense= round(spent, 2),
                participants  = random.randint(15, 80),
                leaders_count = random.randint(2, 8),
                co2_kg        = rnd(10, 500),
                location      = random.choice(LOCATIONS),
            )
            db.session.add(p)

        # Extra projects for variety
        for _ in range(40):
            unit   = random.choice(units)
            tmpl   = random.choice(PROJECT_TEMPLATES)
            title, ptype, status = tmpl
            season = random.choice(SEASONS)
            year   = int(season.split('-')[0])
            start  = rand_date(year, random.randint(7, 12))
            end    = start + timedelta(days=random.randint(1, 15))
            alloc  = rnd(300, 5000)
            spent  = rnd(alloc * 0.5, alloc)
            p = Project(
                unit_id       = unit.id,
                title         = f"{title} [{unit.unit_type}]",
                project_type  = ptype,
                status        = status,
                season        = season,
                year          = year,
                start_date    = start,
                end_date      = end,
                budget_alloue = round(alloc, 2),
                budget_depense= round(spent, 2),
                participants  = random.randint(10, 60),
                leaders_count = random.randint(2, 6),
                co2_kg        = rnd(5, 300),
                location      = random.choice(LOCATIONS),
            )
            db.session.add(p)
        db.session.commit()

        # ── 7. BUDGETS ────────────────────────────────────────────────────────
        print('💰  Seeding budgets …')
        for unit in units:
            for season in SEASONS:
                year  = int(season.split('-')[0])
                alloc = rnd(2000, 12000)
                camps = rnd(alloc * 0.3, alloc * 0.5)
                form  = rnd(alloc * 0.1, alloc * 0.2)
                mat   = rnd(alloc * 0.1, alloc * 0.15)
                adm   = alloc - camps - form - mat
                spent = rnd(alloc * 0.55, alloc * 0.98)
                cotis = rnd(300, 1500)
                subv  = rnd(0, 3000)
                dons  = rnd(0, 1000)
                b = Budget(
                    unit_id        = unit.id,
                    year           = year,
                    season         = season,
                    budget_alloue  = round(alloc, 2),
                    budget_depense = round(spent, 2),
                    budget_camps   = round(camps, 2),
                    budget_formation=round(form, 2),
                    budget_materiel= round(mat,  2),
                    budget_admin   = round(max(adm, 100), 2),
                    cotisations    = round(cotis, 2),
                    subventions    = round(subv,  2),
                    dons           = round(dons,  2),
                )
                db.session.add(b)
        db.session.commit()

        # ── 8. ACCOMMODATIONS ─────────────────────────────────────────────────
        print('🏕  Seeding accommodations …')
        for unit in units:
            # 3–7 stays per unit over 3 seasons
            for _ in range(random.randint(3, 7)):
                site      = random.choice(sites)
                season    = random.choice(SEASONS)
                year      = int(season.split('-')[0])
                month     = random.randint(1, 12)
                parts     = random.randint(15, min(60, site.capacity))
                dur       = random.randint(3, 10)
                leaders   = random.randint(2, 6)
                transport = random.choice(['Bus', 'Louage', 'Minibus'])
                km        = rnd(20, 350)
                cost_d    = site.base_cost_per_day * rnd(0.85, 1.20)
                total     = round(cost_d * dur * (parts + leaders) * rnd(0.9, 1.1), 2)
                cpp       = round(total / parts, 2)
                ac = Accommodation(
                    unit_id             = unit.id,
                    site_id             = site.id,
                    activity_type       = random.choice(['Camp', 'Échange', 'Formation']),
                    accommodation_type  = site.site_type,
                    location            = site.location,
                    gouvernorat         = site.gouvernorat,
                    region_type         = site.region_type,
                    season              = season,
                    year                = year,
                    month               = month,
                    duration_days       = dur,
                    capacity            = site.capacity,
                    participants        = parts,
                    leaders_count       = leaders,
                    distance_km         = round(km, 1),
                    transport_type      = transport,
                    comfort_level       = random.randint(2, 5),
                    base_cost_per_day   = round(cost_d, 2),
                    total_cost          = total,
                    cost_per_participant= cpp,
                    meals_included      = random.choice([True, True, False]),
                    transport_included  = random.choice([True, False]),
                )
                db.session.add(ac)
        db.session.commit()

        # ── 9. CO2 RECORDS ────────────────────────────────────────────────────
        print('🌿  Seeding CO2 records …')
        # One CO2 record per activity (subset: 600 records)
        sampled_acts = random.sample(all_activities, min(600, len(all_activities)))
        for a in sampled_acts:
            transport = a.transport_type or 'Bus'
            km        = a.transport_km   or rnd(10, 200)
            pax       = a.nb_presents    or 30
            ef        = TRANSPORT_EMIT.get(transport, 0.1)
            co2       = round(ef * km * pax, 3)
            cr = CO2Record(
                activity_id    = a.id,
                unit_id        = a.unit_id,
                year           = a.year,
                month          = a.month,
                season         = a.season,
                transport_type = transport,
                distance_km    = round(km, 1),
                passengers     = pax,
                co2_kg         = co2,
                emission_factor= ef,
            )
            db.session.add(cr)

        # Extra random CO2 records (non-activity-linked)
        for _ in range(200):
            unit      = random.choice(units)
            season    = random.choice(SEASONS)
            year      = int(season.split('-')[0])
            transport = random.choice(TRANSPORT_TYPES)
            km        = rnd(5, 300)
            pax       = random.randint(10, 60)
            ef        = TRANSPORT_EMIT.get(transport, 0.1)
            co2       = round(ef * km * pax, 3)
            cr = CO2Record(
                unit_id        = unit.id,
                year           = year,
                month          = random.randint(1, 12),
                season         = season,
                transport_type = transport,
                distance_km    = round(km, 1),
                passengers     = pax,
                co2_kg         = co2,
                emission_factor= ef,
            )
            db.session.add(cr)
        db.session.commit()

        # ── 10. TRAINING LOGS (historical model scores) ───────────────────────
        print('🤖  Seeding training logs …')
        models_history = {
            'SVR_CampCost':   {'r2': 0.61, 'rmse': 320},
            'LR_Adherents':   {'r2': 0.58, 'rmse': 8.5},
            'RF_CO2':         {'r2': 0.67, 'rmse': 45},
            'Performance':    {'r2': 0.72, 'rmse': 0.18},
            'SARIMA_Forecast':{'r2': 0.54, 'rmse': 12},
        }
        triggers = ['manual', 'auto_new_data', 'scheduled']
        base_date = date(2023, 1, 1)

        for model, scores in models_history.items():
            r2   = scores['r2']
            rmse = scores['rmse']
            # 6 training sessions per model across 2 years
            for i in range(6):
                improvement_r2   = rnd(0.005, 0.025)
                improvement_rmse = rnd(0.01,  0.04) * rmse
                r2_after         = min(r2 + improvement_r2, 0.98)
                rmse_after       = max(rmse - improvement_rmse, rmse * 0.5)
                n_samples        = 1800 + i * random.randint(100, 400)
                tl = TrainingLog(
                    model_name      = model,
                    trigger         = random.choice(triggers),
                    n_samples       = n_samples,
                    r2_before       = round(r2,       4),
                    r2_after        = round(r2_after, 4),
                    rmse_before     = round(rmse,      3),
                    rmse_after      = round(rmse_after,3),
                    mae_after       = round(rmse_after * rnd(0.6, 0.85), 3),
                    training_time_s = round(rnd(2, 45), 2),
                    status          = 'success',
                    notes           = f"Retrain #{i+1} — {n_samples} samples — improvement Δr²={round(improvement_r2,4)}",
                    created_at      = datetime.combine(
                        base_date + timedelta(days=i*90 + random.randint(0,30)),
                        datetime.min.time()
                    )
                )
                db.session.add(tl)
                r2   = r2_after
                rmse = rmse_after

        db.session.commit()

        # ── SUMMARY ───────────────────────────────────────────────────────────
        print()
        print('✅  Database seeded successfully!')
        print(f'   Delegations        : {Delegation.query.count():>6}')
        print(f'   Units              : {Unit.query.count():>6}')
        print(f'   Accommodation Sites: {AccommodationSite.query.count():>6}')
        print(f'   Users              : {User.query.count():>6}')
        print(f'   Activities         : {Activity.query.count():>6}')
        print(f'   Accommodations     : {Accommodation.query.count():>6}')
        print(f'   Projects           : {Project.query.count():>6}')
        print(f'   Budgets            : {Budget.query.count():>6}')
        print(f'   CO2 Records        : {CO2Record.query.count():>6}')
        print(f'   Training Logs      : {TrainingLog.query.count():>6}')
        print()
        print('Default credentials:')
        print('  admin@scout.tn       / Admin@123')
        print('  chief@scout.tn       / Chief@123')
        print('  treasurer@scout.tn   / Treas@123')
        print('  leader001@scout.tn   / Leader@123  (unit_leader)')

if __name__ == '__main__':
    seed()
