# Tableau extensions

Custom dashboard extensions for Awardco BI dashboards. One repo, one hosted
site, one folder per extension.

```
tableau-extensions/
├── serve.py                  local dev server for the whole tree
├── shared/                   vendored once, used by every extension
│   └── tableau.extensions.1.latest.js
└── alert-formatter/          renders AI alert narratives as formatted HTML
```

## Why one repo instead of one per extension

Tableau Cloud blocks network-enabled extensions unless a site admin adds the
URL to an allowlist, and that allowlist accepts a `.*` wildcard. With every
extension under one Pages site, the admin adds a single entry:

```
https://<username>.github.io/tableau-extensions/.*
```

Every extension added later is covered automatically — no new admin request.
Separate repos would mean a separate approval each time. The 2 MB Tableau API
library also gets vendored once here rather than per extension.

## Extensions

| Folder | What it does |
|---|---|
| [`alert-formatter/`](alert-formatter/) | Renders the `Narrative` markdown (bold, headings, bullets, pipe tables) as HTML inside a dashboard zone — formatting a Tableau text mark can't produce. |

## Local development

```bash
python3 serve.py          # http://localhost:8765/
```

It prints a URL per extension on startup. Each extension's `.trex` points at
its own subfolder, so they coexist on one port.

To load one in Tableau Desktop: open a **dashboard** (not a worksheet), drag
**Extension** from the Objects pane, choose **Access Local Extensions**, and
pick that extension's `.trex`. Dashboard extensions come from the Objects
pane; the Marks card is for viz extensions, which are a different manifest
type and will be rejected.

## Hosting

GitHub Pages serves this tree as-is, so folder structure maps straight to URLs:

```
https://<username>.github.io/tableau-extensions/alert-formatter/index.html
```

For Tableau Cloud:

1. Enable Pages — Settings → Pages → deploy from `main`, folder `/ (root)`.
2. Update the `<url>` in the extension's `.trex` to the HTTPS address.
3. Have an admin allowlist it — Settings → Extensions → Enable Specific
   Extensions — with **full data access** granted.
4. In Desktop, **remove and re-add** the extension object using the updated
   `.trex`. The manifest is embedded into the workbook when added, so editing
   the file alone does not update an already-published workbook.
5. Publish.

HTTPS is mandatory on Cloud; `http://localhost` is the only exception and it
only applies to Desktop.

### Gotcha: framing headers

Tableau loads the page in an iframe. A host sending `X-Frame-Options: DENY` or
a restrictive `frame-ancestors` CSP produces a blank zone with no useful
error. GitHub Pages defaults are fine. Verify with:

```bash
curl -sI https://<username>.github.io/tableau-extensions/alert-formatter/index.html \
  | grep -i "x-frame\|content-security"
```

Empty output is what you want.

## Adding a new extension

1. `mkdir my-extension` with its own `index.html`, `styles.css`, `.trex`.
2. Load the shared library with `../shared/tableau.extensions.1.latest.js`.
3. Point the `.trex` at `http://localhost:8765/my-extension/index.html` for
   local work, and the Pages equivalent for Cloud.
4. No allowlist change needed — the wildcard already covers it.

## No customer data in this repo

Test fixtures use fabricated accounts. Real narratives contain named clients,
contract values, and churn history; keep them out of version control. The
extension only ever receives data client-side from Tableau at runtime — none
is stored or transmitted by the host.
