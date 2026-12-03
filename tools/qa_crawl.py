import sys, json
from playwright.sync_api import sync_playwright
base, tag = sys.argv[1], sys.argv[2]
result = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for mode in ['desktop','mobile']:
        ctx = b.new_context(**(p.devices['iPhone 13'] if mode=='mobile' else {'viewport':{'width':1440,'height':900}}))
        pg = ctx.new_page(); reqs={}; errs=[]
        ctx.on('response', lambda r: reqs.__setitem__(r.url, r.status))
        ctx.on('requestfailed', lambda r: reqs.__setitem__(r.url, 'FAILED'))
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.goto(base+'/index.html'); pg.wait_for_timeout(3000)
        for i,label in enumerate(['01','02','03','04','05']):
            loc = pg.locator(f'nav button:has-text("{label}"), nav a:has-text("{label}"), button:has-text("{label} ")').filter(visible=True).first
            try:
                loc.click(timeout=5000)
            except Exception as e:
                errs.append(f'click {label} failed: {str(e)[:100]}')
            pg.wait_for_timeout(5000 if label=='05' else 1500)
            for _ in range(15):
                pg.mouse.wheel(0, 1500); pg.wait_for_timeout(120)
            # scroll inside iframes too
            for fr in pg.frames[1:]:
                try: fr.evaluate('window.scrollTo(0,document.body.scrollHeight)')
                except: pass
            pg.wait_for_timeout(800)
            pg.screenshot(path=f'/home/claude/qa/{tag}_{mode}_{label}.png')
            pg.evaluate('window.scrollTo(0,0)')
        result[mode]={'requests':reqs,'errors':errs,'frames':[f.url for f in pg.frames]}
        ctx.close()
    b.close()
json.dump(result, open(f'/home/claude/qa/{tag}.json','w'), indent=1)
for m,r in result.items():
    loc={u:s for u,s in r['requests'].items() if u.startswith(base)}
    bad={u:s for u,s in loc.items() if s!=200 and s!=304}
    print(m,'local requests:',len(loc),'bad:',bad,'| external:',[u[:90] for u in r['requests'] if not u.startswith(base) and not u.startswith('data:') and not u.startswith('blob:')][:5])
    print('  errors:',r['errors'][:6]); print('  frames:',r['frames'])
