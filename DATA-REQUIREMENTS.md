# Data requirements — AI Alert Formatter

What the extension needs from the data in order to render. Written for whoever
owns the narrative-generation pipeline and whoever maintains the dashboard.

Everything here is a contract the extension depends on. Break any of it and the
panel degrades quietly — usually to a blank area or unformatted text, not an
error message.

---

## 1. The source column

| | |
|---|---|
| Table | `BI.REPORTING.CLIENT_HEALTH_SCORE_WIDE` |
| Column | `narrative` (aliased `"Narrative"` in the workbook's custom SQL) |
| Type | string |
| Grain | one row per account per week |

The extension never queries Snowflake. It reads whatever Tableau has already
materialised into the extract, through the worksheet described in §3.

### Nullability

Null is fine and expected — most accounts have no alert. The `Alert Label`
calculation converts those to `"-"`, which the extension treats as "no alert"
and renders as a neutral message rather than an empty panel.

---

## 2. The Tableau calculation

The extension reads the field captioned **`Alert Label`**
(`[Calculation_0115452461453313]`). It must:

1. Return `"-"` when there is no narrative, or when more than one account is in
   scope.
2. Otherwise return the narrative **with its markdown markers intact**.

```
IF ISNULL(STR(MAX([Narrative]))) OR COUNTD([Account Name]) > 1 THEN '-'
ELSE 'Alert Created: ' + [Renewal Date  (copy)_1914459972984832] + CHAR(10) + CHAR(10)
   + LTRIM(MAX([Narrative]))
END
```

> **Do not strip `**` from this field.** An earlier version of the workbook ran
> `REGEXP_REPLACE(..., '[*][*]', '')` to stop the asterisks rendering literally
> in a Tableau text mark. The extension needs those markers — they are the only
> signal for what should be bold. If the panel renders but nothing is bold,
> this is the first thing to check.

The `COUNTD([Account Name]) > 1` guard matters. Without it, multiple accounts in
scope produce an arbitrary narrative with no indication which account it belongs
to.

---

## 3. The worksheet

| | |
|---|---|
| Sheet name | `Alert (2)` — must match `SHEET` in `index.html` |
| Required field | `Alert Label`, on Text or Detail |
| Dashboard | must be present on `Client Health Detail` |

Two name-level dependencies:

- **The worksheet name is pinned** in `index.html` for performance. Renaming the
  sheet makes the extension fall back to scanning every worksheet on the
  dashboard — it still works, but switching accounts gets markedly slower, and a
  warning appears in the browser console.
- **The field caption must match** `/narrative|alert label|alert/i`. Renaming
  `Alert Label` to something without "alert" or "narrative" in it breaks
  discovery entirely and the panel shows "No alert for the current selection."

### How the value is selected

The extension calls `getSummaryDataAsync({ maxRows: 200 })` and takes **the
longest string** in the matching column. This works because the calculation
returns `"-"` for empty rows, making the real narrative unmistakably longest.

Two consequences:

- Exactly one narrative is displayed. If the dashboard ever shows several
  accounts at once, one is picked arbitrarily.
- If `"-"` is replaced with something long, selection becomes unreliable.

---

## 4. The markdown contract

The renderer handles the subset these narratives actually use. It is **not** a
general markdown parser — no links, images, code blocks, or `#` headings.

| Input | Renders as |
|---|---|
| `**Section name**` alone on a line | heading (`<h3>`) |
| `**phrase**` mid-sentence | bold, inline, anywhere |
| line starting `- `, `* `, `• `, `▸ ` | bullet |
| line starting `\|` | table row |
| `\|---\|---\|` | separator, dropped |
| blank line | paragraph break |
| anything else | paragraph |

### Tables

The first non-separator `|` row becomes the header. Column count should be
consistent — a row with more cells than the header renders extra cells that
overflow the header width.

```
| Metric | Now | Healthy range | Median | Position |
|---|---|---|---|---|
| Engagement rate | 18.40% | 3.05% to 19.12% | 10.29% | Above range |
```

### Headings

A heading line must be **only** `**Text**`, optionally followed by a colon. A
line like `**Summary** of the account` is treated as a paragraph with a bold
opening, not a heading.

Stable section names make the output predictable but are not required — any
`**Text**` line becomes a heading.

---

## 5. Color vocabulary

Specific words are colored wherever they appear. These are deliberately narrow:

| Color | Matches (case-insensitive, whole words) |
|---|---|
| Red | `red`, `below range`, `at risk`, `behind` |
| Amber | `yellow`, `amber`, `watch` |
| Green | `green`, `above range`, `in range`, `on track` |

Two rules these encode, both of which the pipeline should be aware of:

- **Above range is treated as good, below range as bad.** True for engagement
  and recognition metrics. If a metric is ever added where high is bad — churn
  rate, support tickets, time-to-resolution — the color will assert the
  opposite of the meaning. Flag it rather than relying on the default.
- **Generic words are deliberately excluded.** `healthy` was removed after it
  painted green inside "below the healthy range". Any word added to these rules
  must be checked against the sentences it can appear in, not just its meaning
  in isolation.

Table headers are never colored — only body cells and prose.

Rules live at the top of `render.js`.

---

## 6. Length

No hard limit, but the panel does not scroll independently of the dashboard
zone. Narratives much longer than the current ones will overflow.

The current format is roughly 2,500 characters across 7 sections, which fits
the zone as sized. If typical length grows substantially, the zone needs
resizing or the narrative needs trimming.

---

## 7. Checklist when the panel is wrong

| Symptom | Likely cause |
|---|---|
| "No alert for the current selection." | Field caption no longer matches `/narrative\|alert label\|alert/i`, or the calc returned `"-"` |
| Renders, but nothing is bold | `**` markers stripped upstream or in the calc |
| Table shows as raw pipes | Rows do not start with `\|`, or the separator row is malformed |
| Wrong account's narrative | `COUNTD([Account Name]) > 1` guard missing or not filtering to one account |
| Slow when switching accounts | Worksheet renamed, so the pinned lookup failed — check the browser console |
| Blank zone entirely | Not a data problem — check the Tableau Cloud extension allowlist and that full data access is granted |

---

## 8. Example

A fictional narrative exercising every supported feature is in
[`test.html`](test.html). Open it in a browser to see the rendered output
without Tableau. It runs the same `render.js` the extension does, so it is a
faithful preview.

Real narratives contain named clients, contract values, and churn history —
keep them out of this repository.
