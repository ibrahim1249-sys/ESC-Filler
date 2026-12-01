"""Two phones, one fake cloud: sign in, create company, invite, join, sync sites/log/photos, edits flow both ways."""
import asyncio, json, sys
sys.path.insert(0, '/home/claude/v2test')
from playwright.async_api import async_playwright
from fakecloud import Server, FAKE_JS, install
P = '/home/claude/v2test/'
URL = 'http://localhost:8765/v2/'
fails = []
def check(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg)
    if not cond: fails.append(msg)

async def phone(b, server, sess):
    ctx = await b.new_context(viewport={'width': 390, 'height': 844})
    await ctx.expose_binding('fakeServer', install(ctx, server, sess))
    await ctx.add_init_script(FAKE_JS.replace('%SESS%', sess))
    pg = await ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e)))
    pg.on('console', lambda m: m.type == 'error' and '429' not in m.text and 'Failed to load resource' not in m.text and errs.append('CONSOLE ' + m.text))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(URL); await pg.wait_for_timeout(700)
    await pg.evaluate("window.sendInviteEmail = e => { window.__lastInvite = e; }")
    return pg, errs

async def sign_in(pg, email):
    await pg.click('#cloudOpen'); await pg.wait_for_timeout(200)
    await pg.fill('#acctEmail', email); await pg.click('#acctSend'); await pg.wait_for_timeout(300)
    await pg.fill('#acctCode', '123456'); await pg.click('#acctVerify'); await pg.wait_for_timeout(600)

async def main():
    server = Server()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        A, errA = await phone(b, server, 'A')
        # --- phone A: normal setup, then sign in and create the company
        await A.fill('#sName', 'Pat Test'); await A.fill('#sCo', 'Sample Co'); await A.fill('#sCoAddr', '1 Main St'); await A.fill('#sTo', 'me@example.com')
        await A.click('#loadV1'); await A.wait_for_timeout(200)
        check(await A.is_visible('#cloudCard'), 'cloud card shows on setup')
        await sign_in(A, 'owner@example.com')
        check(await A.is_visible('#acctNoCompany'), 'A signed in, offered to create company')
        check((await A.input_value('#acctCoName')) == 'Sample Co', 'company name prefilled')
        await A.click('#acctCreate'); await A.wait_for_timeout(1200)
        check(await A.is_visible('#acctCompany'), 'A sees company screen')
        sites = [k for k in server.records if k[1] == 'site']
        check(len(sites) == 8, f'12 sites uploaded (got {len(sites)})')
        cid = next(iter(server.companies))
        check(server.companies[cid]['profile'].get('address') == '1 Main St', 'company address uploaded')
        await A.fill('#acctInvEmail', 'inspector@example.com'); await A.click('#acctInvite'); await A.wait_for_timeout(500)
        check(len(server.invites) == 1, 'invite created')
        check(await A.evaluate('window.__lastInvite') == 'inspector@example.com', 'invite email prepared')
        await A.screenshot(path=P + 'c1_team.png', full_page=True)
        # A: back to setup, save, run a trip with a deficiency + photo, close it
        await A.click('#acctBack'); await A.wait_for_timeout(200)
        await A.click('#setupSave'); await A.wait_for_timeout(400)
        await A.click('#startGo'); await A.wait_for_timeout(500)
        await A.click('#takePhoto'); await A.set_input_files('#camInput', P + 'p1.jpg'); await A.wait_for_timeout(1500)
        await A.click('#pickerSites .site:has-text("4001")'); await A.wait_for_timeout(400)
        await A.click('#iControl .chip:has-text("Silt fence")'); await A.fill('#iLoc', 'Lot 14 rear swale'); await A.dispatch_event('#iLoc', 'input')
        await A.click('#iCond .chip:has-text("Needs maintenance")'); await A.click('#iIssues .chip:has-text("Sediment build-up")')
        await A.click('#itemSave'); await A.wait_for_timeout(400)
        await A.click('#vReason .chip:has-text("Routine")'); await A.click('#vCkAllYes'); await A.wait_for_timeout(200)
        await A.click('#visitDone'); await A.wait_for_timeout(300)
        # private trip: synced for A only
        await A.evaluate('Cloud.sync()'); await A.wait_for_timeout(600)
        check(any(k[1] == 'trip' for k in server.records), 'in-progress trip backed up to cloud')
        await A.click('#homeFinish'); await A.wait_for_timeout(2500)
        await A.click('#closeTrip'); await A.wait_for_timeout(800)
        await A.evaluate('Cloud.sync()'); await A.wait_for_timeout(800)
        logs = [r for k, r in server.records.items() if k[1] == 'log' and not r['deleted']]
        check(len(logs) == 1, f'deficiency log entry uploaded (got {len(logs)})')
        check(len(server.photos) >= 1, f'photo uploaded (got {len(server.photos)})')
        trips = [r for k, r in server.records.items() if k[1] == 'trip']
        check(trips and trips[0]['deleted'], 'closed trip marked deleted in cloud')

        # --- phone B: brand new, joins and gets everything
        B, errB = await phone(b, server, 'B')
        await B.fill('#sName', 'Sam Test')
        await sign_in(B, 'inspector@example.com')
        check(await B.locator('#acctInvites .card').count() == 1, 'B sees the invite')
        await B.click('#acctInvites .btn >> nth=0'); await B.wait_for_timeout(1500)
        check(await B.is_visible('#acctCompany'), 'B joined company')
        await B.screenshot(path=P + 'c2_joined.png', full_page=True)
        await B.click('#acctBack'); await B.wait_for_timeout(300)
        n = await B.locator('#setupSites .site').count()
        check(n == 8, f'B received 8 sites (got {n})')
        check((await B.input_value('#sCo')) == 'Sample Co' and await B.is_disabled('#sCo'), 'B got company details, locked for inspector')
        await B.click('#setupSave'); await B.wait_for_timeout(400)
        await B.click('#startGo'); await B.wait_for_timeout(500)
        await B.click('#homeSites .site:has-text("4001")'); await B.wait_for_timeout(1500)
        prev = await B.locator('#vPrev .entry, #vPrev button').count()
        check(prev >= 1, f'B sees A\'s open deficiency at 4001 (got {prev})')
        img_ok = await B.evaluate("(() => { const i = document.querySelector('#vPrev img'); return !!(i && i.src && i.src.startsWith('blob:')); })()")
        check(img_ok, 'B downloaded A\'s photo')
        await B.screenshot(path=P + 'c3_B_visit.png', full_page=True)
        check(not any(k[1] == 'trip' and r['owner'] != r['updated_by'] for k, r in server.records.items()), 'trips only written by their owner')

        # --- edit on B flows to A; A's edit of the same site later wins
        await B.evaluate("(async () => { settings.sites.find(s => s.jobNo === '1001').name = 'Sample Meadows (renamed by Sam)'; await saveSettings(); await Cloud.sync(); })()")
        await B.wait_for_timeout(800)
        await A.evaluate('Cloud.sync()'); await A.wait_for_timeout(800)
        nm = await A.evaluate("settings.sites.find(s => s.jobNo === '1001').name")
        check(nm == 'Sample Meadows (renamed by Sam)', f'A received B\'s rename (got {nm})')
        await A.evaluate("(async () => { settings.sites = settings.sites.filter(s => s.jobNo !== '7001'); await saveSettings(); await Cloud.sync(); })()")
        await A.wait_for_timeout(800)
        await B.evaluate('Cloud.sync()'); await B.wait_for_timeout(800)
        has = await B.evaluate("settings.sites.some(s => s.jobNo === '7001')")
        check(not has, 'site deleted on A disappears on B')

        # --- offline edits on both, newest wins
        await A.evaluate("(async () => { settings.sites.find(s => s.jobNo === '1002').name = 'A edit (older)'; await saveSettings(); })()")
        await A.wait_for_timeout(600)
        await B.evaluate("(async () => { settings.sites.find(s => s.jobNo === '1002').name = 'B edit (newer)'; await saveSettings(); })()")
        await B.wait_for_timeout(600)
        await A.evaluate('Cloud.sync()'); await A.wait_for_timeout(600)
        await B.evaluate('Cloud.sync()'); await B.wait_for_timeout(600)
        await A.evaluate('Cloud.sync()'); await A.wait_for_timeout(600)
        na = await A.evaluate("settings.sites.find(s => s.jobNo === '1002').name"); nb = await B.evaluate("settings.sites.find(s => s.jobNo === '1002').name")
        check(na == nb == 'B edit (newer)', f'conflict: newest edit wins on both phones (A={na}, B={nb})')

        # --- delete account on B (inspector), then A can delete (sole member)
        await B.evaluate("openAccount('setup')"); await B.wait_for_timeout(500)
        await B.click('#acctDanger summary'); await B.fill('#acctDelConfirm', 'DELETE'); await B.click('#acctDelete'); await B.wait_for_timeout(800)
        check(await B.is_visible('#acctSignedOut'), 'B deleted account and is signed out')
        check(not any(u for (c, u) in server.members if u not in server.users.values()), 'B removed from company')
        await A.evaluate("openAccount('setup')"); await A.wait_for_timeout(500)
        await A.click('#acctDanger summary'); await A.fill('#acctDelConfirm', 'DELETE'); await A.click('#acctDelete'); await A.wait_for_timeout(800)
        check(not server.companies and not server.records and not server.photos, 'A deleted account: company, records, photos gone')
        # reviewer password sign-in
        await B.evaluate("openAccount('setup')"); await B.wait_for_timeout(300)
        await B.fill('#acctEmail', 'review@test.ca'); await B.click('#acctSignedOut details summary'); await B.fill('#acctPw', 'review-pass'); await B.click('#acctPwGo'); await B.wait_for_timeout(600)
        check(await B.is_visible('#acctNoCompany'), 'password sign-in works (for App Store reviewer)')
        check(not errA and not errB, f'no page errors {errA + errB}')
        await b.close()
    print('FAILS', fails)
asyncio.run(main())
