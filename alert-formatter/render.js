/* Markdown renderer for AI alert narratives.
   Shared by index.html (the live extension) and test.html (offline preview),
   so what you see in the test harness is the same code Tableau runs. */
(function (root) {
  "use strict";

  // Deliberately narrow. Generic business words like "healthy" are NOT colored:
  // "below the healthy range" would paint green inside a sentence that means the
  // opposite. Only unambiguous status tokens and the table's Position values.
  var COLOR_RULES = [
    { re: /\b(red|below range|at risk|behind)\b/gi,       cls: "c-red"   },
    { re: /\b(yellow|amber|watch)\b/gi,                   cls: "c-amber" },
    { re: /\b(green|above range|in range|on track)\b/gi,  cls: "c-green" }
  ];

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function colorize(html) {
    COLOR_RULES.forEach(function (r) {
      html = html.replace(r.re, function (m) {
        return '<span class="' + r.cls + '">' + m + "</span>";
      });
    });
    return html;
  }

  function bold(text) {
    return esc(text).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  }

  function inline(text) {
    return colorize(bold(text));
  }

  function isDivider(row) {
    return /^\s*\|?[\s:|-]+\|?\s*$/.test(row) && row.indexOf("-") !== -1;
  }

  function cells(row) {
    return row.replace(/^\s*\|/, "").replace(/\|\s*$/, "").split("|")
              .map(function (c) { return c.trim(); });
  }

  function renderTable(rows) {
    var body = rows.filter(function (r) { return !isDivider(r); });
    if (!body.length) return "";
    // Headers are labels, not values — bold only, never colored.
    var html = "<table><thead><tr>";
    cells(body[0]).forEach(function (c) { html += "<th>" + bold(c) + "</th>"; });
    html += "</tr></thead><tbody>";
    body.slice(1).forEach(function (r) {
      html += "<tr>";
      cells(r).forEach(function (c) { html += "<td>" + inline(c) + "</td>"; });
      html += "</tr>";
    });
    return html + "</tbody></table>";
  }

  function render(md) {
    var lines = String(md).replace(/\r\n/g, "\n").split("\n");
    var html = "", tbl = [], list = false;

    function closeList() { if (list) { html += "</ul>"; list = false; } }
    function flushTable() { if (tbl.length) { closeList(); html += renderTable(tbl); tbl = []; } }

    lines.forEach(function (raw) {
      var line = raw.replace(/\s+$/, "");

      if (/^\s*\|/.test(line)) { tbl.push(line); return; }
      flushTable();
      if (!line.trim()) { closeList(); return; }

      var h = line.match(/^\s*\*\*(.+?)\*\*:?\s*$/);
      if (h) { closeList(); html += "<h3>" + esc(h[1]) + "</h3>"; return; }

      var b = line.match(/^\s*[-*•▸]\s+(.*)$/);
      if (b) {
        if (!list) { html += "<ul>"; list = true; }
        html += "<li>" + inline(b[1]) + "</li>";
        return;
      }

      closeList();
      html += "<p>" + inline(line) + "</p>";
    });

    flushTable();
    closeList();
    return html;
  }

  root.AlertFormat = { render: render, esc: esc };
})(window);
