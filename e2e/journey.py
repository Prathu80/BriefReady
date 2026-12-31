"""Sample-project journey. Start the app with SHARING_ENABLED=true on port 3111 first."""
from playwright.sync_api import sync_playwright
UPDATE = 'Please also add online payment. We no longer need the photo gallery.'
with sync_playwright() as p:
    b = p.chromium.launch(); d = b.new_page(viewport={'width': 390, 'height': 800}); errs = []
    d.on('pageerror', lambda e: errs.append(str(e)))
    step = lambda s: print('PASS', s)
    tab = lambda n: d.get_by_role('link', name=n, exact=True).first.click()
    d.goto('http://localhost:3111/'); d.get_by_role('button', name='Open sample project').click(); d.wait_for_url('**/demo-sample'); step('sample opened')
    tab('Brief'); d.get_by_label('Approved by').fill('Demo judge'); d.get_by_role('button', name='Record approval').click(); step('simulated brief approval')
    tab('ScopeGuard'); d.get_by_role('button', name='Set original scope baseline').click(); d.get_by_label('Updated client instructions').fill(UPDATE)
    d.get_by_role('button', name='Compare in demo mode (not AI)').click(); d.get_by_text('Approved baselines').wait_for(); step('baseline and demo scope comparison')
    tab('Estimator'); d.get_by_role('heading', name='Timeline:').wait_for(); step('estimate')
    tab('Graph'); d.get_by_role('button', name='Fit').wait_for(); step('graph')
    tab('Collaborate'); d.get_by_label('I want to share').check(); d.get_by_role('button', name='Create client link').click(); d.get_by_role('button', name='Revoke access').wait_for()
    token = d.evaluate("JSON.parse(localStorage.getItem('briefready.projects.v1')).find(x=>x.share).share.token")
    c = b.new_page(); c.goto('http://localhost:3111/client#' + token); c.locator('textarea').first.fill('Two weeks'); c.get_by_role('button', name='Send', exact=True).first.click()
    c.get_by_role('listitem').filter(has_text='Two weeks').wait_for(); d.get_by_role('button', name='Refresh').click(); d.get_by_role('button', name='Accept').first.click(); step('client answer accepted')
    tab('Health'); d.get_by_text('/100 health').wait_for()
    with d.expect_download() as f: d.get_by_role('button', name='Download final report').click()
    assert 'DEMO DATA' in open(f.value.path(), encoding='utf-8').read(); step('health and final report')
    assert d.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'sideways scroll'
    d.screenshot(path='/tmp/h.png'); assert not errs, errs; step('no page errors'); b.close()
