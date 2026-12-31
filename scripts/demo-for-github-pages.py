#!/usr/bin/env python3
"""Make the UG Apps Demo folder work on GitHub Pages (and any sub-folder address).

GitHub Pages serves a project at https://<user>.github.io/<repo>/, so links that start with "/"
(like /assets/ug-shell.js) would point outside the demo. This turns them into relative links.
Safe to run again: it only changes links that still start with "/".

Run from the UG Apps Demo folder after copying in updated apps:
    python3 scripts/demo-for-github-pages.py
"""
import os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP_DIRS = {'demos', 'scripts', 'netlify', 'supabase', 'redirect-old-sites', 'tests', 'preview', 'node_modules', '.git', 'content'}
EXTS = ('.html', '.js', '.css', '.webmanifest')
APPS = r'(?:assets|config\.js|manifest\.webmanifest|setting/|juggerknot-cr|juggerknot-den|camp-cr|camp-den|crag-chat-cr|crag-chat-den|league-cr|league-den|tasks|climbcoach|mile-high)'

changed = []
for dirpath, dirnames, filenames in os.walk(ROOT):
    dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS and not d.startswith('.')]
    for name in filenames:
        if not name.endswith(EXTS):
            continue
        path = os.path.join(dirpath, name)
        rel_path = os.path.relpath(path, ROOT).replace(os.sep, '/')
        depth = rel_path.count('/')
        up = '../' * depth
        with open(path, encoding='utf-8') as f:
            s = f.read()
        o = s

        if rel_path == 'assets/demo/seed.js':
            # app addresses are opened from the dashboard (the top folder): '/tasks/' -> 'tasks/'
            s = re.sub(r"'/(" + APPS + r"[^']*)'", r"'\1'", s)
        elif rel_path == 'assets/demo/demo-bar.js':
            s = s.replace('<a href="/">', '<a href="\' + HOME + \'">')
            if 'var HOME' not in s:
                s = s.replace("(function () {", "(function () {\n  // the demo's top folder, worked out from where this script lives (assets/demo/)\n  var HOME = document.currentScript ? new URL('../../', document.currentScript.src).href : '/';", 1)
        elif rel_path == 'assets/ug-shell.js':
            s = s.replace("var home = (me && me.dataset.home) || '/';", "var home = (me && me.dataset.home) || (me ? new URL('../', me.src).href : '/');  // My Apps = the folder above assets/")
        elif rel_path == 'sw.js':
            s = s.replace("c.add('/')", "c.add('./')").replace("caches.match('/')", "caches.match('./')")
        elif rel_path == 'setting/sw.js':
            s = s.replace("'/setting/'", "'./'").replace(", self.location.origin)", ", self.registration.scope)")
        elif rel_path == 'manifest.webmanifest':
            s = s.replace('"/setting/', '"setting/').replace('"start_url": "/"', '"start_url": "./"').replace('"scope": "/"', '"scope": "./"')

        # src="/assets/..", href="/assets/..", import '/assets/..', '/config.js', ...
        s = re.sub(r"""(["'`(])/(""" + APPS + r")", lambda m: m.group(1) + up + m.group(2), s)
        # links back to My Apps
        s = s.replace('href="/"', 'href="' + (up or './') + '"')
        s = s.replace("dashboardUrl: '/'", "dashboardUrl: '" + (up or './') + "'").replace("dashboardUrl||'/'", "dashboardUrl||'" + (up or './') + "'")
        if rel_path == 'index.html':
            s = s.replace("register('/sw.js", "register('sw.js").replace("location.origin+'/'", "new URL('./',location.href).href")

        if s != o:
            with open(path, 'w', encoding='utf-8') as f:
                f.write(s)
            changed.append(rel_path)

# GitHub Pages: serve every file as-is (no Jekyll processing)
open(os.path.join(ROOT, '.nojekyll'), 'a').close()
print('Updated %d files:' % len(changed))
for c in changed:
    print('  ' + c)
