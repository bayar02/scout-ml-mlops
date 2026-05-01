"""
Week S13 — Simulation Script
Simulates 3 production scenarios to demonstrate monitoring:
  1. High traffic  → latency increases
  2. API errors    → error rate spikes
  3. Model drift   → accuracy/confidence degrades

Usage:
  python simulate_traffic.py --scenario high_traffic
  python simulate_traffic.py --scenario errors
  python simulate_traffic.py --scenario drift
  python simulate_traffic.py --scenario all
"""
import requests, time, random, argparse, json, threading

FLASK  = 'http://localhost:5001'
ML_API = 'http://localhost:8000'

def get_token():
    r = requests.post(f'{FLASK}/api/auth/login',
                      json={'email':'admin@scout.tn','password':'Admin@123'})
    return r.json().get('access_token')

def headers(token):
    return {'Authorization': f'Bearer {token}'}

# ── Scenario 1: High traffic ──────────────────────────────────────────────────
def scenario_high_traffic(token, n=200):
    print(f'\n🚦 Simulating HIGH TRAFFIC ({n} requests)...')
    payload = {'Nb_Chefs_Dispo': 4, 'Budget_par_Chef': 450, 'Budget_Alloue': 1800}
    success = errors = 0
    for i in range(n):
        try:
            r = requests.post(f'{FLASK}/api/predict/adherents',
                              json=payload, headers=headers(token), timeout=5)
            if r.status_code == 200:
                success += 1
            else:
                errors += 1
        except Exception:
            errors += 1
        if i % 20 == 0:
            print(f'  [{i}/{n}] success={success} errors={errors}')
        time.sleep(0.05)  # 20 req/sec
    print(f'  ✅ Done: {success} success, {errors} errors')

# ── Scenario 2: Trigger errors ────────────────────────────────────────────────
def scenario_errors(token, n=50):
    print(f'\n❌ Simulating ERRORS ({n} bad requests)...')
    bad_payloads = [
        {},
        {'wrong_field': 'bad_value'},
        {'Nb_Chefs_Dispo': 'not_a_number'},
    ]
    for i in range(n):
        payload = random.choice(bad_payloads)
        try:
            requests.post(f'{FLASK}/api/predict/adherents',
                          json=payload, headers=headers(token), timeout=5)
        except Exception:
            pass
        if i % 10 == 0:
            print(f'  [{i}/{n}] errors sent')
        time.sleep(0.1)
    print('  ✅ Error simulation done')

# ── Scenario 3: Drift simulation ──────────────────────────────────────────────
def scenario_drift(token):
    print('\n📉 Simulating MODEL DRIFT...')
    # Report low accuracy + low confidence to drift detection endpoint
    drift_payloads = [
        {'r2': 0.55,  'avg_latency_ms': 450, 'confidence': 0.62, 'error_rate': 0.08},
        {'r2': 0.50,  'avg_latency_ms': 600, 'confidence': 0.58, 'error_rate': 0.12},
        {'r2': 0.48,  'avg_latency_ms': 800, 'confidence': 0.52, 'error_rate': 0.15},
    ]
    for p in drift_payloads:
        r = requests.post(f'{FLASK}/api/monitoring/drift-check',
                          json=p, headers=headers(token))
        print(f'  Drift check: {r.json()}')
        time.sleep(2)
    print('  ✅ Drift simulation done — check Grafana alerts!')

# ── Run all ───────────────────────────────────────────────────────────────────
def run_all(token):
    t1 = threading.Thread(target=scenario_high_traffic, args=(token, 100))
    t2 = threading.Thread(target=scenario_errors, args=(token, 30))
    t1.start(); t2.start()
    t1.join();  t2.join()
    time.sleep(2)
    scenario_drift(token)

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--scenario',
        choices=['high_traffic','errors','drift','all'], default='all')
    args = parser.parse_args()

    print('🔐 Getting auth token...')
    token = get_token()
    if not token:
        print('❌ Could not get token — is Flask running on port 5001?')
        exit(1)
    print('✅ Authenticated')

    if   args.scenario == 'high_traffic': scenario_high_traffic(token)
    elif args.scenario == 'errors':       scenario_errors(token)
    elif args.scenario == 'drift':        scenario_drift(token)
    else:                                 run_all(token)

    print('\n🎯 Simulation complete! Open Grafana at http://localhost:3000')
