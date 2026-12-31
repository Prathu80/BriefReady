"""End-to-end browser tests against the production build, with a local stand-in for Gemini.
Run: npm run build && npm run e2e   (needs: pip install playwright pypdf && playwright install chromium)"""
import json, os, signal, subprocess, sys, threading, time, urllib.request, urllib.error, tempfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright, expect

APP, NOKEY, MOCK = 'http://localhost:3100', 'http://localhost:3101', 4010
passed, failed = [], []

def check(name, ok, detail=''):
    (passed if ok else failed).append(name)
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else f'  {detail}'))

class Mock(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def handle(self):
        try: super().handle()
        except (BrokenPipeError, ConnectionResetError): pass  # expected after the timeout test
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers['content-length'])))
        text = body['contents'][0]['parts'][0]['text']
        def send(status, data):
            raw = json.dumps(data).encode()
            self.send_response(status); self.send_header('content-type', 'application/json'); self.end_headers(); self.wfile.write(raw)
        if 'MOCKRATE' in text: return send(429, {'error': {'message': 'quota'}})
        if 'MOCKAUTH' in text: return send(403, {'error': {'message': 'denied'}})
        if 'MOCKDOWN' in text: return send(500, {'error': {'message': 'boom'}})
        if 'MOCKSLOW' in text: time.sleep(5)
        def req(cat, quote, cls='confirmed'):
            return dict(category=cat, description=quote, quote=quote, classification=cls, confidence=0.9, explanation='Stated.', question='')
        out = 'not json' if 'MOCKBAD' in text else json.dumps({'requirements': [
            req('features', 'login system'), req('features', 'online payment'), req('features', 'an invented feature')]})
        send(200, {'candidates': [{'finishReason': 'STOP', 'content': {'parts': [{'text': out}]}}]})

def start(port, key):
    env = {**os.environ, 'GEMINI_API_KEY': key, 'GEMINI_API_BASE': f'http://localhost:{MOCK}', 'GEMINI_TIMEOUT_MS': '3000', 'TRUSTED_PROXY_HOPS': '1'}
    return subprocess.Popen(['npx', 'next', 'start', '-p', str(port)], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)

def wait(url):
    for _ in range(60):
        try: return urllib.request.urlopen(url + '/api/health').read()
        except Exception: time.sleep(0.5)
    raise SystemExit(f'{url} did not start. Run "npm run build" first.')

def post(url, data, ip):
    r = urllib.request.Request(url + '/api/analyze', data=data, headers={'content-type': 'application/json', 'x-forwarded-for': ip})
    try:
        with urllib.request.urlopen(r) as res: return res.status, json.load(res)
    except urllib.error.HTTPError as e: return e.code, json.load(e)

def payload(request, mode='live', title='T'):
    return json.dumps(dict(title=title, projectType='website', request=request, mode=mode)).encode()

def api_tests():
    cases = [('empty request', payload(''), 400, 'INVALID'), ('spaces only', payload('          '), 400, 'INVALID'),
             ('empty title', payload('A valid request here', title=''), 400, 'INVALID'), ('not JSON', b'{oops', 400, 'INVALID'),
             ('over length', payload('x' * 5001), 400, 'INVALID'), ('huge body', payload('x' * 40000), 413, 'TOO_LONG'),
             ('rate limited upstream', payload('MOCKRATE please'), 429, 'RATE_LIMITED'), ('bad key', payload('MOCKAUTH please'), 502, 'AUTH'),
             ('server error upstream', payload('MOCKDOWN please'), 502, 'UPSTREAM'), ('timeout', payload('MOCKSLOW please'), 504, 'TIMEOUT'),
             ('malformed AI answer', payload('MOCKBAD please'), 502, 'BAD_RESPONSE')]
    for n, (name, data, status, code) in enumerate(cases):
        s, body = post(APP, data, f'10.0.0.{n}')
        check(f'API: {name}', s == status and body['error']['code'] == code, (s, body))
    codes = [post(APP, payload('We need a login system'), '10.9.9.9')[0] for _ in range(11)]
    check('API: 11th live call in a minute is limited', codes == [200] * 10 + [429], codes)
    s, body = post(NOKEY, payload('We need a login system'), '10.1.1.1')
    check('API: missing key', s == 503 and body['error']['code'] == 'MISSING_KEY', (s, body))
    head = urllib.request.urlopen(APP + '/').headers
    check('security headers', "frame-ancestors 'none'" in head['content-security-policy'] and head['x-content-type-options'] == 'nosniff')

def browser_tests(b):
    errors = []
    def new_page(**kw):
        ctx = b.new_context(**kw); page = ctx.new_page(); page.set_default_timeout(10000)
        page.on('console', lambda m: m.type == 'error' and 'Failed to load resource' not in m.text and errors.append(m.text))
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('dialog', lambda d: d.accept())
        return page
    main = lambda pg: pg.locator('#content').inner_text()
    stored = lambda pg: json.loads(pg.evaluate("localStorage.getItem('briefready.projects.v1')") or '[]')

    pg = new_page(viewport={'width': 1280, 'height': 900})
    pg.goto(APP); pg.get_by_role('button', name='Open sample project').click(); pg.wait_for_url('**/projects/demo-sample')
    pg.get_by_role('heading', name='Conflicting information (4)').wait_for()
    t = main(pg)
    check('sample: labelled as not AI', 'keyword rules, not AI' in t)
    check('sample: commitment warnings shown', 'Commitment Check:' in t and 'Maybe online payment later' in t)
    pg.get_by_role('button', name='Edit and add note').first.click()
    pg.get_by_label('Note').fill('Checked on call'); pg.get_by_role('button', name='Save changes').click()
    check('edit: note saved', 'Note: Checked on call' in main(pg))
    base = APP + '/projects/demo-sample'
    pg.goto(base + '/questions'); pg.get_by_role('heading', name='Client clarification report').wait_for()
    pg.get_by_label('Add your own question').fill('<img src=x onerror=alert(1)> Who pays for hosting?'); pg.get_by_role('button', name='Add question').click()
    check('questions: custom question saved', any('Who pays' in json.dumps(p) for p in stored(pg)))
    check('safety: markup is shown as text, not rendered', pg.locator('#content img').count() == 0)
    pg.goto(base + '/reply'); pg.get_by_role('button', name='Use sample reply').click()
    pg.get_by_role('button', name='Analyse in demo mode').click()
    pg.get_by_role('button', name='Save reply and apply').click()
    pg.get_by_text('Reply saved with').wait_for()
    check('reply: saved with change history', 'Client reply 1' in main(pg))
    pg.goto(base); pg.get_by_role('heading', name='Conflicting information (0)').wait_for()
    check('reply: conflicts resolved', True)
    pg.goto(base + '/trace'); pg.locator('section[aria-label="Original request"] button').first.click()
    check('trace: requirement highlights its sentence', pg.locator('[data-hit="true"]').count() > 0)
    pg.goto(base + '/brief'); pg.locator('#content a[href*="trace?item="]').first.click(); pg.locator('[data-hit="true"]').first.wait_for()
    check('trace: brief links back to the source', True)
    pg.goto(base + '/brief'); pg.get_by_label('Section title').fill('Payment terms'); pg.get_by_label('Section text').fill('Half in advance.')
    pg.get_by_role('button', name='Add section').click()
    pg.get_by_label('Approved by').fill('Principal'); pg.get_by_role('button', name='Record approval').click()
    check('brief: custom section and approval', 'You recorded client approval' in main(pg))
    pg.goto(base + '/scope'); pg.get_by_role('button', name='Set original scope baseline').click()
    pg.get_by_label('Updated client instructions').fill('Add a student login. Remove the contact form.')
    pg.get_by_role('button', name='Compare in demo mode').click(); pg.get_by_role('list', name='Scope changes').wait_for()
    check('scope: changes detected', 'Major scope expansion' in main(pg) and 'Requirement removal' in main(pg))
    pg.get_by_role('button', name='Accept', exact=True).first.click(); pg.reload(); pg.get_by_role('list', name='Scope changes').wait_for()
    s = stored(pg)[0]['scope']
    check('scope: decision persists, baseline unchanged', len(s['baselines']) == 1 and any(c['status'] == 'accepted' for c in s['changes']))
    pg.goto(base + '/brief')
    pg.reload(); pg.get_by_text('You recorded client approval').wait_for()
    check('storage: survives reload', 'Payment terms' in main(pg))
    pg.evaluate('window.print = () => {}'); pg.get_by_role('button', name='Export as PDF').click()
    path = os.path.join(tempfile.gettempdir(), 'brief.pdf'); pg.pdf(path=path, format='A4')
    from pypdf import PdfReader
    pdf = ' '.join(p.extract_text() for p in PdfReader(path).pages)
    check('PDF: has brief content, custom section and no app chrome',
          all(s in pdf for s in ['Project brief', 'Definition of Done', 'Payment terms', 'DEMO MODE']) and 'Export as PDF' not in pdf and 'My projects' not in pdf, pdf[:300])

    # Own request through the live path (mock Gemini)
    pg.goto(APP + '/new'); pg.get_by_role('button', name='Analyse request').click()
    check('form: empty input is explained', 'Enter a project title' in main(pg))
    pg.get_by_label('Project title').fill('Shop portal')
    pg.get_by_label('Client request').fill('MOCKBAD we need a login system.'); pg.get_by_role('button', name='Analyse request').click()
    pg.get_by_role('button', name='Use demo mode instead').wait_for()
    check('form: bad AI answer offers demo mode, saves nothing', all(p['name'] != 'Shop portal' for p in stored(pg)))
    pg.reload(); expect(pg.get_by_label('Client request')).to_have_value('MOCKBAD we need a login system.')
    check('form: draft survives refresh', True)
    pg.get_by_label('Client request').fill('The website must have a login system. Maybe we can add online payment later.')
    pg.get_by_role('button', name='Analyse request').click(); pg.wait_for_url('**/projects/*-*-*')
    pg.get_by_role('heading', name='Confirmed requirements (1)').wait_for()
    t = main(pg)
    check('live path: login confirmed, payment unclear, invented item removed',
          'Unclear requirements (1)' in t and '1 unsupported point(s) were removed' in t and 'Live AI analysis' in t, t[:500])
    pg.goto(APP + '/projects'); pg.get_by_role('button', name='Rename').first.click()
    pg.get_by_label('New name').fill('Renamed portal'); pg.get_by_role('button', name='Save name').click()
    check('projects: rename', stored(pg)[0]['name'] == 'Renamed portal')
    pg.get_by_role('button', name='Delete').first.click()
    check('projects: delete', len(stored(pg)) == 1)
    pg.goto(APP + '/projects/nope'); pg.get_by_role('heading', name='Project not found').wait_for()
    check('unknown project page', True)
    pg.goto(APP + '/new'); pg.get_by_label('Client request').fill('private draft text'); pg.goto(APP + '/settings')
    pg.get_by_role('button', name='Delete all projects').click()
    left = pg.evaluate('Object.keys(localStorage).filter(k => k.startsWith("briefready"))')
    check('delete everything removes projects and draft', left == [], left)

    pg.evaluate("localStorage.setItem('briefready.projects.v1', '{broken')"); pg.goto(APP)
    pg.get_by_text('could not be read').wait_for()
    check('damaged storage: warned and backed up', pg.evaluate("localStorage.getItem('briefready.projects.v1.backup')") == '{broken')

    m = new_page(viewport={'width': 360, 'height': 740}, is_mobile=True, has_touch=True)
    m.goto(APP); m.get_by_role('button', name='Open sample project').click(); m.wait_for_url('**/demo-sample')
    wide = []
    for path in ['/', '/new', '/projects', '/checklist', '/briefs', '/settings', '/help', *[f'/projects/demo-sample{s}' for s in ['', '/questions', '/reply', '/trace', '/brief']]]:
        m.goto(APP + path); m.locator('#content h1').first.wait_for(); m.wait_for_timeout(200)
        w = m.evaluate('document.documentElement.scrollWidth')
        if w > 360: wide.append((path, w))
    check('mobile 360px: no sideways scrolling on 12 pages', not wide, wide)
    m.get_by_role('button', name='Menu').click(); ok = m.locator('#menu').is_visible(); m.keyboard.press('Escape')
    check('mobile: menu opens and Escape closes it', ok and not m.locator('#menu').is_visible())

    n = new_page(); n.goto(NOKEY + '/new'); n.get_by_text('Live AI is not configured').wait_for()
    check('missing key is explained on the form', True)
    check('no console errors (includes CSP violations)', not errors, errors[:3])

def main():
    mock = ThreadingHTTPServer(('localhost', MOCK), Mock)
    threading.Thread(target=mock.serve_forever, daemon=True).start()
    servers = [start(3100, 'test-key'), start(3101, '')]
    try:
        wait(APP); wait(NOKEY); api_tests()
        with sync_playwright() as p:
            b = p.chromium.launch()
            try: browser_tests(b)
            except Exception as e: check('browser run completed', False, e)
            b.close()
    finally:
        for s in servers: os.killpg(s.pid, signal.SIGTERM)
        mock.shutdown()
    print(f'\n{len(passed)} passed, {len(failed)} failed')
    sys.exit(1 if failed else 0)

main()
