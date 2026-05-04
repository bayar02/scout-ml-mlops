"""
ScoutVision — Week S13 Monitoring Simulation
=============================================
Simulates 3 production incidents so every Grafana panel shows real data.

USAGE
-----
  cd C:\Users\LENOVO\Desktop\integrated_flow
  python monitoring/simulate_traffic.py --scenario high_traffic
  python monitoring/simulate_traffic.py --scenario errors
  python monitoring/simulate_traffic.py --scenario drift
  python monitoring/simulate_traffic.py --scenario retrain
  python monitoring/simulate_traffic.py --scenario all        ← recommended

WHAT TO WATCH IN GRAFANA  (http://localhost:3001)
--------------------------------------------------
  high_traffic → "Flask Request Rate" spikes  +  "Prediction Latency" increases
  errors       → "Error Rate" panel goes from 0% to >5%  →  red zone
  drift        → "Drift Detections" panel shows coloured spikes  +  "Active Alerts" counter rises
  retrain      → "Retrain Events" panel shows a step up
"""

import sys, os
sys.stdout.reconfigure(encoding='utf-8', errors='replace')

import requests, time, random, argparse, threading

FLASK  = 'http://localhost:5001'
ML_API = 'http://localhost:8000'
SCRAPE = 12   # seconds — slightly more than Prometheus scrape interval (10s)


# ─── helpers ──────────────────────────────────────────────────────────────────
def get_token():
    try:
        r = requests.post(f'{FLASK}/api/auth/login',
                          json={'email': 'admin@scout.tn', 'password': 'Admin@123'},
                          timeout=5)
        tok = r.json().get('access_token')
        if tok:
            return tok
        print(f'  [!] Login response: {r.json()}')
    except Exception as e:
        print(f'  [!] Login failed: {e}')
    return None

def hdr(token):
    return {'Authorization': f'Bearer {token}', 'Content-Type': 'application/json'}

def wait_scrape(label=''):
    """Sleep long enough for Prometheus to scrape the new metric values."""
    print(f'  ... waiting {SCRAPE}s for Prometheus to scrape {label}...', flush=True)
    time.sleep(SCRAPE)

def banner(title):
    print(f'\n{"="*60}')
    print(f'  {title}')
    print(f'{"="*60}')

def grafana_hint(panel, what):
    print(f'\n  [GRAFANA] Watch panel: "{panel}"')
    print(f'           Expected    : {what}')


# ─── Scenario 1 : HIGH TRAFFIC ────────────────────────────────────────────────
def scenario_high_traffic(token, n=150):
    banner('SCENARIO 1 — HIGH TRAFFIC')
    grafana_hint('Flask — Request Rate', 'Request rate spikes to ~20 req/s')
    grafana_hint('ML API — Prediction Latency', 'P95 latency increases under load')

    payload = {'Nb_Chefs_Dispo': 4.0, 'Budget_par_Chef': 450.0, 'Budget_Alloue': 1800.0}
    success = errors = 0
    print(f'  Sending {n} rapid requests to /api/predict/adherents ...')
    for i in range(n):
        try:
            r = requests.post(f'{FLASK}/api/predict/adherents',
                              json=payload, headers=hdr(token), timeout=6)
            if r.status_code == 200:
                success += 1
            else:
                errors += 1
        except Exception:
            errors += 1
        if i % 30 == 0 and i > 0:
            print(f'  [{i}/{n}] success={success}  errors={errors}', flush=True)
        time.sleep(0.05)   # ~20 req/s

    # Also hit other endpoints to show variety on chart
    for ep, body in [
        ('camp-cost',   {'nb_adherents': 30, 'nb_leaders': 4, 'duration_days': 5,
                         'region_type': 'foret', 'has_kitchen': True,
                         'has_infirmary': False, 'has_sports_field': False, 'season': 'ete'}),
        ('co2',         {'transport_type': 'Bus', 'distance_km': 80, 'passengers': 25}),
        ('performance', {'activities_count': 18, 'adherents': 28,
                         'budget': 4500, 'experience_years': 5}),
    ]:
        for _ in range(10):
            try:
                requests.post(f'{FLASK}/api/predict/{ep}',
                              json=body, headers=hdr(token), timeout=6)
            except Exception:
                pass
            time.sleep(0.05)

    print(f'  Done: {success} OK  {errors} errors')
    wait_scrape('request rate + latency')
    print('  [OK] High-traffic simulation complete.')


# ─── Scenario 2 : API ERRORS ──────────────────────────────────────────────────
def scenario_errors(token, n=60):
    banner('SCENARIO 2 — API ERRORS')
    grafana_hint('Error Rate — % of all requests', 'Rate climbs above 5% red line')
    grafana_hint('Flask — Request Rate', 'Status 4xx/5xx requests appear as red series')

    bad_payloads = [
        {},                                               # missing all fields
        {'wrong_field': 'totally_wrong'},                 # wrong schema
        {'Nb_Chefs_Dispo': 'not_a_number'},               # bad type
        {'Nb_Chefs_Dispo': -999, 'Budget_par_Chef': -1},  # negative values
    ]
    print(f'  Sending {n} malformed requests ...')
    for i in range(n):
        payload = random.choice(bad_payloads)
        try:
            requests.post(f'{FLASK}/api/predict/adherents',
                          json=payload, headers=hdr(token), timeout=5)
        except Exception:
            pass
        if i % 15 == 0 and i > 0:
            print(f'  [{i}/{n}] bad requests sent', flush=True)
        time.sleep(0.12)

    wait_scrape('error rate counter')
    print('  [OK] Error simulation complete.')


# ─── Scenario 3 : MODEL DRIFT ─────────────────────────────────────────────────
def scenario_drift(token):
    banner('SCENARIO 3 — MODEL DRIFT')
    grafana_hint('Drift Detections — Spikes per 2min', 'Coloured spikes appear for each type')
    grafana_hint('Active Alerts (top row stat)', 'Counter rises as alerts are created')
    grafana_hint('Model R² Score vs Baseline', 'R² line drops, crosses baseline threshold')

    # 3 rounds of progressively worse model stats
    drift_rounds = [
        {'r2': 0.64, 'avg_latency_ms': 310, 'confidence': 0.74, 'error_rate': 0.06},
        {'r2': 0.59, 'avg_latency_ms': 520, 'confidence': 0.65, 'error_rate': 0.09},
        {'r2': 0.50, 'avg_latency_ms': 780, 'confidence': 0.54, 'error_rate': 0.13},
    ]
    for idx, payload in enumerate(drift_rounds, 1):
        print(f'  Round {idx}/3 — r2={payload["r2"]}  confidence={payload["confidence"]}')
        r = requests.post(f'{FLASK}/api/monitoring/drift-check',
                          json=payload, headers=hdr(token), timeout=10)
        result = r.json()
        print(f'    alerts_fired: {result.get("alerts_fired", [])}')
        time.sleep(3)

    wait_scrape('drift counter + alert gauge')
    print('  [OK] Drift simulation complete.')


# ─── Scenario 4 : RETRAIN ─────────────────────────────────────────────────────
def scenario_retrain(token):
    banner('SCENARIO 4 — MANUAL RETRAIN')
    grafana_hint('Retrain Events — Manual & Auto', 'Step up in the "ML API — SARIMA" line')
    grafana_hint('Model R² Score vs Baseline', 'R² recovers slightly after retrain')

    print('  Triggering manual retrain via /api/retrain ...')
    try:
        r = requests.post(f'{FLASK}/api/retrain',
                          json={}, headers=hdr(token), timeout=15)
        print(f'  Flask response: {r.status_code} — {r.json()}')
    except Exception as e:
        print(f'  [!] Flask retrain error: {e}')

    # Also call ML API /retrain directly
    print('  Triggering ML API /retrain directly ...')
    try:
        r2 = requests.post(f'{ML_API}/retrain', json={}, timeout=60)
        data = r2.json()
        print(f'  ML API: {data.get("status","?")} — took {data.get("training_time_s","?")}s')
    except Exception as e:
        print(f'  [!] ML API retrain error: {e}')

    wait_scrape('retrain counter')
    print('  [OK] Retrain simulation complete.')


# ─── ALL scenarios in sequence ────────────────────────────────────────────────
def run_all(token):
    banner('RUNNING ALL 4 SCENARIOS IN SEQUENCE')
    print('  Open Grafana at http://localhost:3001 and set time range to "Last 30 minutes"')
    print('  Watch each panel as each scenario runs.\n')

    # Run traffic + errors in parallel (they both use the request pipeline)
    print('  [Phase 1] High traffic + Errors in parallel...')
    t1 = threading.Thread(target=scenario_high_traffic, args=(token, 100))
    t2 = threading.Thread(target=scenario_errors,       args=(token, 40))
    t1.start(); t2.start()
    t1.join();  t2.join()

    print('\n  [Phase 2] Drift detection...')
    scenario_drift(token)

    print('\n  [Phase 3] Retrain trigger...')
    scenario_retrain(token)

    banner('ALL DONE')
    print('  Summary of what you should see in Grafana:')
    print('  ✅ "Flask Request Rate"       → spike to ~20 req/s')
    print('  ✅ "Error Rate"               → above 5% red line')
    print('  ✅ "Drift Detections"         → coloured spikes for each type')
    print('  ✅ "Active Alerts"            → counter > 0')
    print('  ✅ "Retrain Events"           → step up in cumulative line')
    print('  ✅ "Total Predictions"        → rising lines per model')
    print('\n  Open Grafana: http://localhost:3001')
    print('  Prometheus alerts: http://localhost:9090/alerts\n')


# ─── entry point ──────────────────────────────────────────────────────────────
if __name__ == '__main__':
    parser = argparse.ArgumentParser(
        description='ScoutVision S13 monitoring simulation',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__
    )
    parser.add_argument('--scenario',
        choices=['high_traffic', 'errors', 'drift', 'retrain', 'all'],
        default='all',
        help='Which scenario to run (default: all)')
    args = parser.parse_args()

    print('  Checking services...')
    try:
        requests.get(f'{FLASK}/api/health', timeout=3)
        print(f'  Flask  OK — {FLASK}')
    except Exception:
        print(f'  [ERR] Flask not responding on {FLASK}. Start it first.')
        sys.exit(1)
    try:
        requests.get(f'{ML_API}/health', timeout=3)
        print(f'  ML API OK — {ML_API}')
    except Exception:
        print(f'  [WARN] ML API not responding on {ML_API} — some scenarios may skip ML calls.')

    print('  Authenticating...')
    token = get_token()
    if not token:
        print('  [ERR] Could not get JWT token. Check credentials.')
        sys.exit(1)
    print('  Authenticated OK\n')

    dispatch = {
        'high_traffic': lambda: scenario_high_traffic(token),
        'errors':       lambda: scenario_errors(token),
        'drift':        lambda: scenario_drift(token),
        'retrain':      lambda: scenario_retrain(token),
        'all':          lambda: run_all(token),
    }
    dispatch[args.scenario]()
