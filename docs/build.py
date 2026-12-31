#!/usr/bin/env python3
"""Puts the app's real screens and its source code into the website. Run it again after changing the app:  python3 build.py"""
import hashlib, json, re, shutil, sys
from pathlib import Path

site = Path(__file__).resolve().parent
root = site.parent
app, android = root / 'brc-app', root / 'brc-android'

def once(text, find, put):
    assert text.count(find) == 1, f'expected once: {find}'
    return text.replace(find, put)

# 0. the drawing of the avatar, for "What's coming". It only shows a preview, so it may also be taken from a beta:  python3 build.py avatar
draw = (android / 'avatar.js').read_text().split('\n// where the avatar is seen', 1)
assert len(draw) == 2
(site / 'avatar.js').write_text('// made by build.py from brc-android/avatar.js\n' + draw[0])
if 'avatar' in sys.argv[1:]: raise SystemExit('avatar.js written, nothing else touched')

# a beta stays on this Mac: nothing on the website may change while the app says it is one
assert '-' not in re.search(r'versionName = .*\?: "([^"]+)"', (android / 'app/build.gradle.kts').read_text())[1], 'BRC is a beta now, so the website is not built. Give it a normal version number first'

# 1. the app itself: the same steps as the Android build, plus the website's stand-in for the phone
out = site / 'app'
shutil.rmtree(out, ignore_errors=True)
(out / 'fonts').mkdir(parents=True)
real = once(once((android / 'real.js').read_text(), '//PLACE\n', '\n'.join((android / f).read_text() for f in ('place.js', 'far.js', 'way.js', 'ready.js', 'card.js'))), '//COMS\n', (android / 'coms.js').read_text() + '\n' + (android / 'avatar.js').read_text())
js = once((app / 'app.js').read_text(), '//REAL\n', real + (site / 'embed/hooks.js').read_text())
(out / 'app.js').write_text(once(js, 'const hot = window.claude?.hot;', 'const hot = null; // these phones start in a ride, never from saved state\n'))
for name in ('art.js', 'map.js'):
    shutil.copy(app / name, out / name)
shutil.copy(site / 'embed/native.js', out / 'native.js')
for f in (android / 'fonts').glob('*.woff2'):
    shutil.copy(f, out / 'fonts' / f.name)
html = '\n'.join(l for l in (app / 'index.html').read_text().split('\n') if not re.search('fonts.googleapis.com|cdnjs.cloudflare.com|claude:search', l))
css = '\n'.join(p.read_text() for p in (android / 'fonts/fonts.css', android / 'real.css', site / 'embed/embed.css'))
html = once(html, '</head>', f'<style>\n{css}</style>\n</head>')
html = once(html, '<script src="art.js">', '<script src="native.js"></script>\n<script src="art.js">')
assert 'https://' not in html
(out / 'index.html').write_text(html)

# the list of signs, taken from the app so the website can never disagree with it
signs = re.search(r'const MSG = (\[\n.*?\]\]);', (app / 'app.js').read_text(), re.S)[1]
(out / 'signs.js').write_text('// made by build.py from app.js\nconst SIGNS = ' + signs + ';\n')

# 2. the source code people can read on the site. Only files named here are copied: never the signing key
kt = 'app/src/main/java/com/brc/buddy/'
code = [
    ('Ride.kt', android / kt / 'Ride.kt', 'Voice and messages between phones'),
    ('Link.kt', android / kt / 'Link.kt', 'How phones find each other'),
    ('Crash.kt', android / kt / 'Crash.kt', 'Notices a fall and asks if you’re OK'),
    ('Ear.kt', android / kt / 'Ear.kt', 'Listens for “Hey buddy”'),
    ('words.py', android / 'voice/words.py', 'Every phrase BRC understands'),
    ('Cams.kt', android / kt / 'Cams.kt', 'Remembers speed cameras and warns in time'),
    ('CarLine.kt', android / kt / 'CarLine.kt', 'Makes the ride a phone call for a car'),
    ('Where.kt', android / kt / 'Where.kt', 'Finds your location, only in a ride'),
    ('Tiles.kt', android / kt / 'Tiles.kt', 'Fetches the free map'),
    ('RideService.kt', android / kt / 'RideService.kt', 'Keeps the ride going with the screen off'),
    ('MainActivity.kt', android / kt / 'MainActivity.kt', 'The app window'),
    ('app.js', app / 'app.js', 'Every screen, sign and button'),
    ('real.js', android / 'real.js', 'Connects the screens to real riders'),
    ('place.js', android / 'place.js', 'The live map and distances'),
    ('far.js', android / 'far.js', 'Notices when somebody lost the group'),
    ('way.js', android / 'way.js', 'Which way did they go?'),
    ('ready.js', android / 'ready.js', 'The head count before riding off'),
    ('card.js', android / 'card.js', 'The ride card, and what BRC never does'),
    ('Trip.kt', android / kt / 'Trip.kt', 'What the ride card needs, only in memory'),
    ('Again.kt', android / kt / 'Again.kt', 'Hear again: the last words, only in memory'),
    ('coms.js', android / 'coms.js', 'What the buttons of each intercom do'),
    ('avatar.js', android / 'avatar.js', 'The avatar and its maker'),
    ('art.js', app / 'art.js', 'The bikes and the moving road'),
    ('build.gradle.kts', android / 'app/build.gradle.kts', 'How the app is put together'),
    ('README.md', android / 'README.md', 'How to build your own version'),
    ('LICENSE', root / 'LICENSE', 'What you may do with it'),
]
src = site / 'source'
shutil.rmtree(src, ignore_errors=True)
src.mkdir()
listing = []
for name, path, about in code:
    text = path.read_text()
    assert not re.search(r'storePassword\s*=\s*"|keyPassword\s*=\s*"|BEGIN [A-Z ]*PRIVATE|@gmail|/Users/', text), f'{name} holds something private'
    (src / f'{name}.txt').write_text(text)
    listing.append({'name': name, 'about': about, 'lines': text.count('\n')})
(src / 'files.json').write_text(json.dumps(listing, indent=1))
print('app and source copied:', ', '.join(f"{f['name']} {f['lines']}" for f in listing))

# 3. the whole project as one file, for people who want to build it. The signing key is left out on purpose
import zipfile
skip = {'build', '.gradle', '.kotlin', 'brc.keystore', 'keystore.properties', 'local.properties', 'my-brc.js', '.DS_Store', 'sherpa-onnx-2.0.4.aar'}  # the last one is 42 MB; voice/README.txt says where to get it
with zipfile.ZipFile(site / 'brc-source.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    z.write(root / 'LICENSE', 'brc/LICENSE')
    for folder in (app, android):
        for f in sorted(folder.rglob('*')):
            if f.is_file() and not skip & set(f.relative_to(root).parts):
                to = Path('brc') / f.relative_to(root)
                # whoever builds their own BRC uses their own online service, not ours
                if f.name == 'gradle.properties': z.writestr(str(to), re.sub(r'(?m)^brc\.(online|updates)=.*$', r'brc.\1=', f.read_text()))
                else: z.write(f, to)
    names = z.namelist()
assert not [n for n in names if 'keystore' in n], 'the signing key must stay private'
assert b'firebasedatabase.app' not in zipfile.ZipFile(site / 'brc-source.zip').read('brc/brc-android/gradle.properties'), 'our online address must stay out'
apk = root / 'BRC-0.9.9.apk'
# links in emails that were already sent: they give the newest app
# shown in the popup on phones that have an older version
NEWS = ['A new logo: the leaning B', 'Which way did they go? BRC tells you when you missed the turning your group took', 'Ready to go? A head count before you leave a stop, and a warning if somebody is left behind', 'BRC says it when a rider falls far behind, measured by road', 'Hear again: the last words of your group once more, by tap or by voice', 'Your own avatar, a choice of voices for BRC, and a private ride card']
SENT = ['BRC-0.9.1.apk', 'BRC-0.9.2.apk', 'BRC-0.9.3.apk']
for old in site.glob('BRC-*.apk'):
    if old.name != apk.name and old.name not in SENT: old.unlink()
if apk.exists():
    for name in [apk.name, *SENT]: shutil.copy(apk, site / name)
    # what installed copies of BRC read to see whether there is a newer one (Update.kt). The number must be the one inside the app
    gradle = (root / 'brc-android/app/build.gradle.kts').read_text(); code = int(re.search(r'toInt\(\) \?: (\d+)', gradle)[1]); name = re.search(r'versionName = .*\?: "([\d.]+)"', gradle)[1]
    assert apk.name == f'BRC-{name}.apk', 'the app and build.gradle.kts must be the same version'
    (site / 'version.json').write_text(json.dumps({'code': code, 'name': name, 'apk': apk.name, 'size': apk.stat().st_size, 'sha256': hashlib.sha256(apk.read_bytes()).hexdigest(), 'news': NEWS}, indent=1, ensure_ascii=False) + '\n')
print('project file:', len(names), 'files')
