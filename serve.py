#!/usr/bin/env python3
"""Static server for local Tableau extension development.

Serves the whole repo tree, so every extension is reachable under its own
folder — http://localhost:8765/alert-formatter/index.html and so on. That
mirrors how GitHub Pages serves the same tree, which means a .trex only
differs between local and hosted by its scheme and host.

Tableau Desktop permits http://localhost for locally-developed extensions,
so this is all the hosting a prototype needs.

    python3 serve.py
"""
import functools
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

DIRECTORY = os.path.dirname(os.path.abspath(__file__))
PORT = 8765

# Workbooks embed a .trex at add-time, so one published before the monorepo
# restructure still requests the old flat paths. Redirect rather than 404:
# a broken iframe is awkward to remove in Tableau. Once no workbook points
# here anymore, this can go.
LEGACY_REDIRECTS = {
    "/": "/alert-formatter/index.html",
    "/index.html": "/alert-formatter/index.html",
    "/render.js": "/alert-formatter/render.js",
    "/styles.css": "/alert-formatter/styles.css",
    "/tableau.extensions.1.latest.js": "/shared/tableau.extensions.1.latest.js",
}


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        target = LEGACY_REDIRECTS.get(self.path)
        if target:
            self.send_response(302)
            self.send_header("Location", target)
            self.end_headers()
            return
        SimpleHTTPRequestHandler.do_GET(self)


os.chdir(DIRECTORY)
handler = functools.partial(Handler, directory=DIRECTORY)
print("serving %s at http://localhost:%d/" % (DIRECTORY, PORT), flush=True)
for name in sorted(os.listdir(DIRECTORY)):
    if os.path.isdir(os.path.join(DIRECTORY, name)) and name not in (".git", "shared"):
        print("  http://localhost:%d/%s/index.html" % (PORT, name), flush=True)
ThreadingHTTPServer(("127.0.0.1", PORT), handler).serve_forever()
