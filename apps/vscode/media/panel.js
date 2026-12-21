const vscode = acquireVsCodeApi();
const byId = (id) => document.getElementById(id);
const send = (action, id) => vscode.postMessage({ action, id });
const create = (tag, text, cls) => {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (cls) el.className = cls;
  return el;
};
const labels = {
  "unused-import": "Unused imports",
  "unused-declaration": "Unused declarations",
  "orphan-file": "Orphan files",
};
const statusLine = byId("status");
const results = byId("results");
let busy = false;
byId("scan").onclick = () => send(busy ? "cancel" : "scan");
byId("file").onclick = () => send("currentFile");
byId("copy").onclick = () => send("copyMcp");

function findingRow(item) {
  const row = create("article");
  const button = create("button", undefined, "location");
  const name = create("strong", item.subject);
  name.title = item.title;
  const { line, column } = item.range.start;
  const path = create("small", `${item.path}:${line}:${column}`);
  button.append(name, path);
  button.title = "Go to source";
  button.onclick = () => send("open", item.id);
  const more = create("details");
  const label = create("summary", `${item.confidence} confidence`);
  label.title = "Show evidence and limitations";
  more.append(label, create("p", item.explanation), create("b", "Evidence"));
  const list = create("ul");
  for (const evidence of item.evidence) list.append(create("li", evidence));
  more.append(
    list,
    create("b", "Limitations"),
    create("p", item.limitations.join(" ")),
    create("p", item.suggestedAction, "check"),
  );
  row.append(button, more);
  return row;
}

function render(report) {
  results.replaceChildren();
  if (!report) {
    if (!busy) {
      const blank = create("section", undefined, "empty");
      blank.append(
        create("h2", "Find code left behind"),
        create(
          "p",
          "Check saved JavaScript and TypeScript files for unused imports, declarations and unreachable files.",
        ),
      );
      results.append(blank);
    }
    return;
  }
  const overview = create("div", undefined, "overview");
  const count = report.findings.length;
  const clear = create("button", "Clear", "link");
  clear.onclick = () => send("clear");
  overview.append(create("strong", `${count} ${count === 1 ? "candidate" : "candidates"}`), clear);
  const coverage = create(
    "div",
    `${report.filesScanned} files scanned · ${report.coverage} coverage`,
    "coverage",
  );
  results.append(overview, coverage);
  if (report.diagnostics.length) {
    const notes = create("details", undefined, "notes");
    notes.append(create("summary", `Orphan check paused · ${report.diagnostics.length} notices`));
    for (const d of report.diagnostics.slice(0, 25))
      notes.append(create("p", `${d.path} — ${d.message}`));
    if (report.diagnostics.length > 25) notes.append(create("p", "Showing the first 25 notices."));
    results.append(notes);
  }
  if (!count) {
    results.append(
      create(
        "p",
        report.coverage === "partial"
          ? "No candidates in the analyzed scope. Review the notices above."
          : "No candidates found in this scope.",
        "empty",
      ),
    );
    return;
  }

  const search = create("input");
  search.type = "search";
  search.placeholder = "Filter by name, rule or path";
  search.setAttribute("aria-label", search.placeholder);
  const groups = create("div");
  results.append(search, groups);
  function filter() {
    const term = search.value.trim().toLowerCase();
    groups.replaceChildren();
    for (const [rule, label] of Object.entries(labels)) {
      const items = report.findings.filter(
        (f) =>
          f.ruleId === rule &&
          [f.subject, f.path, f.ruleId, label].some((v) => v.toLowerCase().includes(term)),
      );
      if (!items.length) continue;
      const section = create("details", undefined, "group");
      section.open = true;
      const heading = create("summary", label);
      heading.append(create("span", String(items.length)));
      section.append(heading);
      let i = 0;
      const next = create("button", "Show more", "link");
      function page() {
        next.remove();
        const end = Math.min(items.length, i + 30);
        while (i < end) section.append(findingRow(items[i++]));
        if (i < items.length) section.append(next);
      }
      next.onclick = page;
      page();
      groups.append(section);
    }
    if (!groups.childElementCount)
      groups.append(create("p", "No matches. Try a different filter."));
  }
  search.oninput = filter;
  filter();
}
window.addEventListener("message", ({ data }) => {
  busy = data.busy;
  const folder = byId("folder");
  folder.textContent = data.workspace || "No folder open";
  folder.title = folder.textContent;
  byId("scan").textContent = busy ? "Cancel scan" : "Scan workspace";
  byId("scan").disabled = !data.workspace;
  byId("file").disabled = busy || !data.workspace;
  byId("copy").disabled = !data.workspace;
  statusLine.textContent = data.notice;
  statusLine.classList.toggle("busy", busy);
  render(data.report);
});
send("ready");
