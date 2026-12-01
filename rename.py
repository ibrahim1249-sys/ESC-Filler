"""Rename the app everywhere it shows, in one step.

    python3 rename.py "SediCheck" ca.sedicheck.app

- First argument: the display name.
- Second argument: the permanent app ID (bundle ID) to register with Apple and Google.
  Lowercase, reverse-domain style, no spaces.

Leaves the phone storage keys alone, so existing users keep their data.
Then rebuild: cd src && python3 build.py && cp -r dist/v2/* ../v2/
"""
import sys, re, pathlib, json

if len(sys.argv) != 3:
    sys.exit(__doc__)
NEW, NEW_ID = sys.argv[1].strip(), sys.argv[2].strip()
if not re.fullmatch(r'[a-z][a-z0-9]*(\.[a-z][a-z0-9]*){2,}', NEW_ID):
    sys.exit('App ID should look like ca.sedicheck.app (lowercase letters and dots).')
ROOT = pathlib.Path(__file__).parent
cfg = json.loads((ROOT / 'native/capacitor.config.json').read_text())
OLD, OLD_ID = cfg['appName'], cfg['appId']
OLD_FILE, NEW_FILE = OLD.replace(' ', '_'), NEW.replace(' ', '_')

TEXT_FILES = [
    'src/shell.html', 'src/app.js', 'src/cloud.js', 'src/report.js', 'src/packs.js',
    'src/static/manifest.webmanifest', 'src/static/email-script-v2.gs',
    'src/site/index.html', 'src/site/privacy.html', 'src/site/terms.html',
    'site/index.html', 'site/privacy.html', 'site/terms.html',
    'SETUP.md', 'store/listing.md', 'cloud/schema.sql',
    'native/capacitor.config.json', 'native/ios/App/App/Info.plist',
    'native/android/app/src/main/res/values/strings.xml',
]
ID_FILES = [
    'native/capacitor.config.json', 'native/ios/App/App.xcodeproj/project.pbxproj',
    'native/android/app/build.gradle', 'native/android/app/src/main/res/values/strings.xml',
    'codemagic.yaml',
]
changed = []
for rel in sorted(set(TEXT_FILES + ID_FILES)):
    p = ROOT / rel
    if not p.exists():
        continue
    s = o = p.read_text()
    if rel in TEXT_FILES:
        s = s.replace(OLD, NEW).replace(OLD_FILE, NEW_FILE)
    if rel in ID_FILES:
        if rel.endswith('build.gradle'):   # keep the Java namespace, change only the store ID
            s = s.replace(f'applicationId "{OLD_ID}"', f'applicationId "{NEW_ID}"')
        elif rel.endswith('strings.xml'):
            s = s.replace(f'<string name="package_name">{OLD_ID}</string>', f'<string name="package_name">{NEW_ID}</string>')
            s = s.replace(f'<string name="custom_url_scheme">{OLD_ID}</string>', f'<string name="custom_url_scheme">{NEW_ID}</string>')
        else:
            s = s.replace(OLD_ID, NEW_ID)
    if s != o:
        p.write_text(s); changed.append(rel)
# iOS home-screen name
plist = ROOT / 'native/ios/App/App/Info.plist'
s = plist.read_text()
s2 = re.sub(r'(<key>CFBundleDisplayName</key>\s*<string>)[^<]*(</string>)', rf'\g<1>{NEW}\g<2>', s)
if s2 != s:
    plist.write_text(s2); changed.append('Info.plist display name')
print(f'Renamed "{OLD}" -> "{NEW}", app ID {OLD_ID} -> {NEW_ID}')
print('Changed:', *changed, sep='\n  ')
