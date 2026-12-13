# Screenshots /admin with mocked API data. Needs vite on port 5488.
import json, sys
from datetime import datetime, timedelta, timezone
from playwright.sync_api import sync_playwright

now = datetime.now(timezone.utc)
iso = lambda s: (now - timedelta(seconds=s)).isoformat()
brain = {
  'online': True, 'started_at': iso(11520), 'uptime_s': 11520,
  'model': {'name': 'cc/claude-sonnet-5-5', 'ok': True, 'latency_ms': 212},
  'stt': {'ok': True, 'latency_ms': 38},
  'counters': {'chat_turns': 128, 'call_turns': 41, 'stt_requests': 77, 'evidence_lookups': 19,
               'agent_actions': {'comms': 14, 'portal': 6, 'trail': 11}, 'errors': {'/chat': 2, '/stt': 1}},
  'latency': {'/chat': {'count': 130, 'avg_ms': 1840, 'p95_ms': 4200}, '/call': {'count': 41, 'avg_ms': 2210, 'p95_ms': 5100},
              '/stt': {'count': 78, 'avg_ms': 640, 'p95_ms': 1300}, '/evidence': {'count': 19, 'avg_ms': 3900, 'p95_ms': 7800}, '/agent': {'count': 31, 'avg_ms': 120, 'p95_ms': 410}},
  'events': [
    {'kind': 'email', 'status': 'ok', 'at': iso(40), 'summary': 'Bank letter email queued (demo outbox)'},
    {'kind': 'ivr_call', 'status': 'pending', 'at': iso(95), 'summary': 'IVR call to SBI simulator: on hold 42 s'},
    {'kind': 'portal', 'status': 'pending', 'at': iso(310), 'summary': 'Portal rehearsal stopped at preview'},
    {'kind': 'portal', 'status': 'error', 'at': iso(900), 'summary': 'Portal rehearsal needs a manual step'},
    {'kind': 'ivr_call', 'status': 'error', 'at': iso(1500), 'summary': 'IVR call to HDFC simulator: stopped'},
  ]}
snap = {
  'accounts': {'total': 214, 'signups_today': 9, 'signups_7d_by_day': [{'day': (now - timedelta(days=6 - i)).strftime('%Y-%m-%d'), 'count': c} for i, c in enumerate([4, 7, 3, 12, 8, 15, 9])],
               'active_sessions': 57, 'signins_24h': 63,
               'recent_accounts': [{'email': e, 'initial': n, 'created_at': iso(600 * (i + 1))} for i, (e, n) in enumerate([('a***@g***.com', 'A'), ('r***@y***.in', 'R'), ('s***@o***.com', 'S'), ('m***@g***.com', 'M')])]},
  'rate_limit_hits_1h': 3, 'brain': brain, 'generated_at': iso(0), 'db_ms': 14}
offline = {**snap, 'brain': {'online': False, 'error': 'Brain did not answer within 4 seconds.'}}
quiet = {**snap, 'brain': {**brain, 'counters': {**brain['counters'], 'agent_actions': {}, 'errors': {}}, 'events': []}}
profile = {'id': 'x', 'email': 'boss@turant.test', 'name': 'Boss', 'phone': '', 'city': '', 'state': '', 'bank': '', 'speech_lang': 'en-IN', 'voice_on': True, 'created_at': iso(9), 'updated_at': iso(9)}

def run(page, data, status=200):
    page.route('**/api/auth/refresh', lambda r: r.fulfill(status=200, json={'access': 'a', 'profile': profile}))
    body = data if status == 200 else {'error': 'This console is for the Turant team.'}
    page.route('**/api/admin', lambda r: r.fulfill(status=status, json=body))

with sync_playwright() as p:
    b = p.chromium.launch()
    for name, w, h in [('desktop', 1440, 900), ('phone', 390, 844)]:
        for tag, data, status, view in [('overview', snap, 200, 'overview'), ('overview-brain-offline', offline, 200, 'overview'), ('agents', snap, 200, 'agents'),
                                        ('accounts', snap, 200, 'accounts'), ('system', snap, 200, 'system'), ('overview-empty', quiet, 200, 'overview'), ('denied', snap, 403, 'overview')]:
            if name == 'phone' and tag in ('overview-empty',): continue
            ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1)
            page = ctx.new_page()
            run(page, data, status)
            page.goto(f'http://localhost:5488/admin?view={view}')
            page.wait_for_selector('.adm-body, .adm-box', timeout=15000)
            page.wait_for_timeout(700)
            page.screenshot(path=f'harness/admin-shots/{name}-{tag}.png', full_page=(name == 'phone'))
            ctx.close()
    b.close()
print('ok')
