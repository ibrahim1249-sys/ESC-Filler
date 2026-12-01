import sys, os
sh=open('shell.html').read()
for tag,f in [('/*JSZIP*/','jszip.js'),('/*PACKS*/','packs.js'),('/*REPORT*/','report.js'),('/*JSPDF*/','jspdf.js'),('/*SUPABASE*/','supabase.js'),('/*CLOUD*/','cloud.js'),('/*APP*/','app.js')]:
    src=open(f).read()
    if f=='cloud.js' and os.path.exists('cloud-config.json'):
        import json; c=json.load(open('cloud-config.json')); src=src.replace("const CLOUD_CONFIG = { url: '', anonKey: '' };", 'const CLOUD_CONFIG = '+json.dumps(c)+';',1)
    assert '</script' not in src.replace('<\\/script',''), f
    sh=sh.replace(tag,src,1)
import os; os.makedirs('dist/v2',exist_ok=True)
open('dist/v2/index.html','w').write(sh)
print(len(sh))

import shutil,re
ver=re.search(r'APP_VERSION = "([^"]+)"',open('app.js').read()).group(1)
for fn in os.listdir('static'):
    src=os.path.join('static',fn); dst=os.path.join('dist/v2',fn)
    if fn=='sw.js': open(dst,'w').write(open(src).read().replace('__VERSION__',ver))
    else: shutil.copy(src,dst)
print('version',ver)
