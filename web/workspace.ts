import type { Client } from "./client.js";
import type { Data, Table, Change } from "../lib/model.js";
let api: Client;
const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>("#drawer " + selector)!;
const btn = (cmd: string, label: string, style = "btn") =>
  `<button type="button" class="${style}" data-do="${esc(cmd)}">${esc(label)}</button>`;
const primary = (cmd: string, label: string) => btn(cmd, label, "btn primary");
const uid = () => crypto.randomUUID();
const headings: Record<Table, string> = {
  researchTags: "Research tags",
  rankings: "Rankings",
  outreach: "Reach Out",
  schools: "Universities",
  programs: "Pathways",
  labs: "Labs",
  profiles: "Faculty & metrics",
  sources: "Sources",
  tiers: "University tiers",
  priorities: "Lab priorities",
  areas: "Research areas",
  statuses: "Outreach statuses",
  checklist: "Checklist",
  guide: "Guide",
  records: "Notes & progress",
  resources: "Papers & resources",
  comments: "Comments",
};
const names = (t: Table) =>
  Object.fromEntries(
    Object.entries(api.data()[t]).map(([id, v]) => [id, describe(id, v)]),
  );
const describe = (id: string, v: any) =>
  v.contact ||
  v.pi ||
  v.name ||
  v.program ||
  v.label ||
  v.title ||
  v.people?.[0]?.name ||
  v.body?.slice(0, 65) ||
  v.notes?.slice(0, 65) ||
  id;
const actions = (...buttons: string[]) =>
  '<div class="actions wrap">' + buttons.join("") + "</div>";
const field = (name: string, control: string) =>
  '<label class="field">' + esc(name) + control + "</label>";
const select = (id: string, options: Record<string, string>, value?: string) =>
  `<select id="${id}">${op(options, value)}</select>`;
const input = (id: string, value = "", type = "text", hint = "") =>
  `<input type="${type}" id="${id}" value="${esc(value)}" placeholder="${esc(hint)}">`;
const area = (id: string, value = "", rows = 3) =>
  `<textarea id="${id}" rows="${rows}">${esc(value)}</textarea>`;
const value = (id: string) => $<HTMLInputElement>("#" + id).value.trim();
function bind(cmd: string, fn: () => unknown) {
  $('[data-do="' + cmd + '"]').onclick = () => run(fn);
}
async function run(fn: () => unknown) {
  try {
    await fn();
  } catch (e) {
    alert((e as Error).message);
  }
}
let legacy: any;
export function setup(client: Client) {
  api = client;
  try {
    legacy = JSON.parse(localStorage.getItem("cardio-atlas-2028-v1") || "null");
  } catch {}
  document.addEventListener("click", (e) => {
    const el = (e.target as Element).closest<HTMLButtonElement>("[data-do]");
    if (!el || el.onclick) return;
    const [cmd, t, id] = el.dataset.do!.split("|");
    run(async () => {
      if (cmd === "account") account();
      if (cmd === "editor") editor(t as Table, id);
      if (cmd === "manage") manager((t || "labs") as Table);
      if (cmd === "agents") await agents();
      if (cmd === "logout") await api.logout();
      if (cmd === "json") {
        try {
          await api.flush();
        } finally {
          api.backup();
        }
      }
      if (cmd === "csv") {
        await api.flush();
        csv(t as Table);
      }
      if (cmd === "migrate") await migrate(legacy);
      if (cmd === "resource" || cmd === "comment")
        entry(cmd === "resource" ? "resources" : "comments", t, id);
    });
  });
  if (
    legacy &&
    Object.keys(legacy).length &&
    !localStorage.getItem("atlas-migrated")
  )
    account();
}
export function account() {
  const d = api.data();
  panel(
    "Workspace",
    `<small>PRIVATE WORKSPACE</small><h2>cardiomatskoOS</h2><p>${esc(api.email)}</p>
 <div class="box"><b>${Object.keys(d.schools).length} universities · ${Object.keys(d.programs).length} pathways · ${Object.keys(d.labs).length} labs</b>
 <p>Edits sync to the same workspace across your devices.</p></div>
 ${actions(primary("manage", "Manage data"), btn("agents", "Agent access"))}
 ${legacy && Object.keys(legacy).length ? "<h3>On this browser</h3><p>Merge earlier bookmarks, drafts, tiers and notes. Existing cloud fields take priority.</p>" + btn("migrate", "Import browser data") : ""}
 <h3>Backups & exports</h3><p>JSON includes the complete workspace, including images. Agent keys stay private. Export any table as CSV from Manage data.</p>
 ${actions(btn("json", "Download JSON"), btn("csv|resources", "Reading list CSV"))}
 ${field("Restore JSON", input("import", "", "file"))}
 <hr>${btn("logout", "Sign out", "text")}`,
  );
  $<HTMLInputElement>("#import").onchange = (e) =>
    run(async () => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const parsed = JSON.parse(await file.text());
      if (parsed.app === "cardio-atlas" && parsed.records)
        return migrate(parsed.records);
      if (
        parsed.app !== "cardiomatskoOS" ||
        parsed.version !== 1 ||
        !parsed.data
      )
        throw Error("Choose a workspace backup.");
      if (
        confirm(
          "Replace all current workspace data with this backup? A copy of the current workspace will download first.",
        )
      ) {
        await api.flush();
        api.backup();
        await api.commit([], parsed.data);
        location.reload();
      }
    });
}
async function migrate(rows: Record<string, any>) {
  await api.flush();
  const d = api.data();
  const changes: Change[] = [];
  let skipped = 0;
  for (const [id, row] of Object.entries(rows)) {
    if (
      !Object.hasOwn(d.labs, id) &&
      !Object.hasOwn(d.programs, id) &&
      !(id.startsWith("uni-") && Object.hasOwn(d.schools, id.slice(4)))
    ) {
      skipped++;
      continue;
    }
    const current = d.records[id],
      patch: Record<string, unknown> = {},
      tasks = { ...current?.tasks };
    for (const [k, v] of Object.entries(row)) {
      if (k in (current || {})) {
        if (current?.[k as keyof typeof current] !== v) skipped++;
        continue;
      }
      if (k === "status") {
        const key = Object.keys(d.statuses).find(
          (s) => d.statuses[s].label === v,
        );
        if (key) patch.status = key;
        else skipped++;
      } else if (/^task\d+$/.test(k) && d.checklist[k]) tasks[k] ??= Boolean(v);
      else if (
        [
          "notes",
          "deadline",
          "draft",
          "follow",
          "universityTier",
          "saved",
        ].includes(k)
      )
        patch[k] = v;
      else skipped++;
    }
    if (Object.keys(tasks).length) patch.tasks = tasks;
    if (Object.keys(patch).length)
      changes.push({
        op: current ? "update" : "create",
        table: "records",
        id,
        value: patch,
      });
  }
  if (!changes.length) {
    alert(
      "No new data to import. Skipped " +
        skipped +
        " conflicting or unavailable entries.",
    );
    return;
  }
  if (
    !confirm(
      "Merge " +
        changes.length +
        " records? " +
        skipped +
        " conflicting or unavailable entries will be skipped.",
    )
  )
    return;
  await api.commit(changes);
  localStorage.setItem("atlas-migrated", "1");
  toast("Browser data imported");
}
function csv(t: Table) {
  const rows = Object.entries(api.data()[t]).map(([key, v]) => {
    const relation =
      t === "resources" || t === "comments"
        ? (v as Data["resources"][string]).lab
        : "";
    const lab = api.data().labs[relation];
    const labels = lab
      ? {
          pi: lab.pi,
          group: lab.lab,
          university:
            api.data().schools[api.data().programs[lab.id].schoolId].school,
        }
      : {};
    const related =
      t === "resources"
        ? {
            comments: Object.values(api.data().comments)
              .filter((c) => c.resource === key)
              .map((c) => c.author + " — " + c.body)
              .join("\n"),
          }
        : {};
    return { key, ...labels, ...v, ...related } as Record<string, unknown>;
  });
  const fields = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const cell = (v: unknown) =>
    '"' +
    (typeof v === "object" ? JSON.stringify(v) : String(v ?? ""))
      .replace(/^[\s]*[=+\-@]/, "'$&")
      .replaceAll('"', '""') +
    '"';
  download(
    "cardiomatskoOS-" + t + ".csv",
    "\uFEFF" +
      [fields, ...rows.map((r) => fields.map((f) => r[f]))]
        .map((r) => r.map(cell).join(","))
        .join("\r\n"),
    "text/csv",
  );
}
async function agents() {
  const keys = await api.request(undefined, "?agents");
  panel(
    "Agent access",
    `${btn("account", "← Workspace", "text")}<h2>Connect via MCP</h2>
 <p>Use Streamable HTTP with an Authorization header. Each key can access the entire workspace, including notes and drafts.</p>
 ${field("Endpoint", '<input readonly value="https://cardiomatsko-os.vercel.app/api/mcp">')}
 <a href="https://github.com/filippo-fonseca/phd-cardio-atlas/blob/main/AGENTS.md" target="_blank" rel="noopener">Connection guide ↗</a>
 ${field("Agent name", input("agent", "", "text", "e.g. Research assistant"))}
 ${field("Permissions", select("scope", { read: "Read only", write: "Read, create, edit and delete" }))}
 ${field("Expires in", select("days", { "7": "7 days", "30": "30 days", "90": "90 days", "365": "1 year" }, "30"))}
 ${primary("issue", "Create key")}
 <h3>Issued keys</h3>${keys.map((k: any) => `<div class="paper"><b>${esc(k.name)}</b><p>${esc(k.scope)} · ${Date.now() > k.expires ? "Expired" : "Expires"} ${new Date(k.expires).toLocaleDateString()}</p>${btn("revoke" + k.id, "Revoke", "text danger")}</div>`).join("") || "<p>No keys issued.</p>"}`,
  );
  bind("issue", async () => {
    const key = await api.request({
      action: "issue",
      name: value("agent"),
      scope: value("scope"),
      days: +value("days"),
    });
    panel(
      "New agent key",
      `<h2>Save this key now</h2><p>You’ll only see it once. Store it in your client’s secret settings.</p>${field("Authorization header", area("secret", "Bearer " + key.secret))}${actions(primary("copyKey", "Copy header value"), btn("agents", "Done"))}`,
    );
    bind("copyKey", async () => {
      await navigator.clipboard.writeText(value("secret"));
      $('[data-do="copyKey"]').textContent = "Copied";
    });
  });
  for (const k of keys)
    bind("revoke" + k.id, async () => {
      if (confirm("Revoke access for " + k.name + "?")) {
        await api.request({ action: "revoke", id: k.id });
        await agents();
      }
    });
}
export const editButton = (t: Table, id: string) =>
  btn(
    "editor|" + t + "|" + id,
    "Edit " +
      (
        {
          schools: "university",
          labs: "lab",
          programs: "pathway",
          guide: "section",
        } as Partial<Record<Table, string>>
      )[t],
    "text editLink",
  );
function manager(t: Table) {
  panel(
    "Manage data",
    `${btn("account", "← Workspace", "text")}${field("Collection", select("table", headings, t))}
 ${actions(primary("editor|" + t, "+ New record"), btn("csv|" + t, "Export CSV"))}
 ${field("Find a record", input("lookupRow", "", "search", "Search by name or ID"))}<div id="entries"></div>`,
  );
  const list = Object.entries(names(t));
  const show = () => {
    const query = value("lookupRow").toLowerCase();
    $("#entries").innerHTML =
      list
        .filter(([id, label]) =>
          (id + " " + label).toLowerCase().includes(query),
        )
        .map(
          ([id, label]) =>
            `<button class="entryRow" data-do="editor|${t}|${esc(id)}"><b>${esc(label)}</b><small>${esc(id)}</small></button>`,
        )
        .join("") || "<p>No matching records.</p>";
  };
  $("#table").onchange = () => manager(value("table") as Table);
  $("#lookupRow").oninput = show;
  show();
}
function templates(): Record<Table, Record<string, unknown>> {
  const d = api.data(),
    first = (t: Table) => Object.keys(d[t])[0] || "";
  return {
    researchTags: { label: "" },
    outreach: {
      program: first("programs"),
      lab: "",
      contact: "",
      email: "",
      source: "",
      date: "",
      follow: "",
      stage: "Planned",
      subject: "",
      draft: "",
      followDraft: "",
      guidance: "",
      notes: "",
    },
    rankings: { order: [], rationale: "" },
    schools: {
      school: "",
      name: "",
      city: "",
      universityTier: first("tiers"),
      photo: "",
      logos: [{ src: "", url: "" }],
      point: [487, 310],
    },
    programs: {
      schoolId: first("schools"),
      program: "",
      short: "",
      degree: "PhD",
      date: "",
      style: "",
      process: "",
      notice: "",
      applicationLimit: "",
      limitSource: "",
      hold: "",
      sources: "",
      extraLabs: [],
    },
    labs: {
      tags: [],
      pi: "",
      lab: "",
      id: first("programs"),
      tier: first("priorities"),
      field: first("areas"),
      flag: "",
      focus: "",
      aim: "",
      agentRankReason: "",
      ask: "",
      mail: "",
      mailref: "",
      sources: "",
      cardio: { type: "potential", note: "", source: "" },
    },
    profiles: {
      retrieved: new Date().toISOString().slice(0, 10),
      people: [
        {
          name: "",
          author: "",
          h: 0,
          i10: 0,
          works: 0,
          citations: 0,
          source: "",
        },
      ],
    },
    sources: { title: "", url: "" },
    tiers: { label: "", color: "#5679ec" },
    priorities: { label: "" },
    areas: { label: "" },
    statuses: { label: "" },
    checklist: { label: "" },
    guide: { title: "", body: "", programs: [] },
    records: {
      saved: false,
      notes: "",
      deadline: "",
      draft: "",
      follow: "",
      tasks: {},
      status: "",
      universityTier: "",
    },
    resources: {
      lab: first("labs"),
      title: "",
      kind: "paper",
      url: "",
      important: false,
      notes: "",
      year: "",
    },
    comments: {
      lab: first("labs"),
      resource: "",
      body: "",
      author: "Me",
      created: new Date().toISOString(),
    },
  };
}
function editor(t: Table, id?: string) {
  const original = id ? api.data()[t][id] : undefined;
  const model = { ...templates()[t], ...original };
  const refs: Record<string, Table> = {
    schoolId: "schools",
    id: "programs",
    tier: "priorities",
    field: "areas",
    universityTier: "tiers",
    status: "statuses",
    resource: "resources",
    ...(t === "outreach" ? { program: "programs" as const } : {}),
    ...(["comments", "resources", "outreach"].includes(t)
      ? { lab: "labs" as const }
      : {}),
  };
  const help: Record<string, string> = {
    agentRankReason: "Agent ranking explanation",
    id: "Primary pathway",
    point: "Map point [x, y] within 975 × 620",
    sources: "Source IDs separated by spaces",
    school: "Short university name",
    extraLabs: "Shared lab IDs",
    mailref: "Email source ID",
    applicationLimit: "Application warning",
    limitSource: "Policy source ID",
    hold: "Outreach restriction",
    logos: "Logos · src and credit URL",
    cardio: "Cardio evidence · direct, prior or potential",
  };
  const control = (k: string, v: any) => {
    const f = "edit-" + k;
    if (k === "stage")
      return select(
        f,
        Object.fromEntries(
          ["Planned", "Hold", "Sent", "Replied", "Closed", "Skipped"].map(
            (s) => [s, s],
          ),
        ),
        v,
      );
    if (k === "tags")
      return (
        '<span class="tagPicker">' +
        Object.entries(api.data().researchTags)
          .map(
            ([id, o]) =>
              '<label><input type="checkbox" name="labTag" value="' +
              esc(id) +
              '" ' +
              (v.includes(id) ? "checked" : "") +
              ">" +
              esc(o.label) +
              "</label>",
          )
          .join("") +
        "</span>"
      );
    if (refs[k]) return select(f, { "": "Choose…", ...names(refs[k]) }, v);
    if (typeof v === "boolean")
      return select(f, { true: "Yes", false: "No" }, String(v));
    if (typeof v === "object") return area(f, JSON.stringify(v, null, 2), 6);
    if (k === "kind")
      return select(f, { paper: "Paper", resource: "Resource" }, v);
    if (k === "color") return input(f, v, "color");
    if (
      [
        "body",
        "draft",
        "followDraft",
        "guidance",
        "notes",
        "ask",
        "aim",
        "agentRankReason",
        "process",
        "hold",
        "notice",
      ].includes(k)
    )
      return area(f, v);
    return input(f, v);
  };
  const keyLabel =
    t === "profiles"
      ? "Lab ID"
      : t === "records"
        ? "Tracking ID · lab, pathway or uni-<school ID>"
        : "Record ID";
  panel(
    headings[t],
    btn("manage|" + t, "← All records", "text") +
      "<h2>" +
      (id ? "Edit record" : "New record") +
      "</h2>" +
      (id ? "<p>" + esc(id) + "</p>" : field(keyLabel, input("rowId"))) +
      Object.entries(model)
        .map(([k, v]) =>
          k === "tags"
            ? '<div class="field">Research tags' + control(k, v) + "</div>"
            : field(help[k] || k, control(k, v)),
        )
        .join("") +
      actions(
        primary("saveRow", "Save record"),
        id ? btn("deleteRow", "Delete", "btn danger") : "",
      ),
  );
  bind("saveRow", async () => {
    const row: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(model)) {
      if (k === "tags") {
        row[k] = Array.from(
          document.querySelectorAll<HTMLInputElement>(
            "#drawer [name=labTag]:checked",
          ),
          (el) => el.value,
        );
        continue;
      }
      const x = value("edit-" + k);
      if (t === "outreach" && k === "lab" && !x) continue;
      if (
        !x &&
        [
          "year",
          "short",
          "mail",
          "applicationLimit",
          "limitSource",
          "mailref",
          "resource",
          "status",
          "universityTier",
          "degree",
        ].includes(k)
      )
        continue;
      if (typeof v === "object") {
        try {
          row[k] = JSON.parse(x);
        } catch {
          throw Error("Check JSON in " + k);
        }
      } else
        row[k] =
          typeof v === "boolean" ? x === "true" : k === "year" ? Number(x) : x;
    }
    await api.commit([
      {
        table: t,
        id: id || value("rowId"),
        op: id ? "replace" : "create",
        value: row,
      },
    ]);
    manager(t);
  });
  if (id)
    bind("deleteRow", async () => {
      if (confirm("Delete " + id + "?")) {
        await api.commit([{ table: t, id, op: "delete" }]);
        manager(t);
      }
    });
}

let currentLab = "",
  currentPath = "";
export function library(key: string, path: string) {
  currentLab = key;
  currentPath = path;
  const { resources, comments } = api.data();
  const links = Object.entries(resources)
    .filter(([, v]) => v.lab === key)
    .sort(([, a], [, b]) => Number(!!b.important) - Number(!!a.important));
  function thread(resource = "") {
    return Object.entries(comments)
      .filter(([, v]) => v.lab === key && (v.resource || "") === resource)
      .sort(([, a], [, b]) => a.created.localeCompare(b.created))
      .map(
        ([id, v]) =>
          `<article class="annotation"><small>${esc(v.author)} · ${new Date(v.created).toLocaleDateString()}</small><p>${esc(v.body)}</p>${btn("comment|" + id, "Edit comment", "text")}</article>`,
      )
      .join("");
  }
  return `<div class="libraryHead"><b>Reading list · ${links.length}</b>${primary("resource", "+ Add link")}</div>
 ${
   links
     .map(
       ([
         id,
         v,
       ]) => `<article class="paper"><small>${v.important ? "★ Important · " : ""}${v.kind === "paper" ? "Paper" : "Resource"}${v.year ? " · " + v.year : ""}</small>
 <a href="${esc(v.url)}" target="_blank" rel="noopener noreferrer">${esc(v.title)} ↗</a>
 <small>${esc(new URL(v.url).hostname)}</small><p>${esc(v.notes)}</p>${actions(btn("resource|" + id, "Edit link", "text"), btn("comment||" + id, "Comment", "text"))}
 ${thread(id)}</article>`,
     )
     .join("") ||
   '<p class="notice">Save papers, datasets and other useful links here. Star the ones you want to revisit first.</p>'
 }
 <div class="libraryHead"><b>Lab comments</b>${btn("comment", "+ Comment")}</div>${thread() || "<p>Keep questions and observations together with this lab.</p>"}`;
}
function entry(t: "resources" | "comments", id?: string, resource?: string) {
  const d = api.data(),
    r = id ? d.resources[id] : undefined,
    c = id ? d.comments[id] : undefined;
  const back = "lab:" + currentLab + ":" + currentPath + ":3";
  const related = resource || c?.resource;
  panel(
    (id ? "Edit " : "New ") + (t === "resources" ? "link" : "comment"),
    "<h2>" +
      esc(d.labs[currentLab].pi) +
      "</h2>" +
      (t === "resources"
        ? field(
            "Type",
            select("kind", { paper: "Paper", resource: "Resource" }, r?.kind),
          ) +
          field("Title", input("title", r?.title)) +
          field(
            "Link or DOI",
            input("url", r?.url, "text", "https://… or 10.…"),
          ) +
          field(
            "Year (optional)",
            input("year", String(r?.year || ""), "number"),
          ) +
          field("Why it matters", area("notes", r?.notes)) +
          `<label class="task"><input type="checkbox" id="important" ${r?.important ? "checked" : ""}>★ Important</label>`
        : (related ? "<p>" + esc(d.resources[related].title) + "</p>" : "") +
          field("Comment", area("body", c?.body, 6))) +
      actions(
        primary("saveEntry", "Save"),
        id ? btn("deleteEntry", "Delete", "btn danger") : "",
      ),
    back,
  );
  bind("saveEntry", async () => {
    const row =
      t === "resources"
        ? {
            lab: currentLab,
            kind: value("kind"),
            title: value("title"),
            url: value("url").replace(/^10\./, "https://doi.org/10."),
            year: value("year") ? Number(value("year")) : undefined,
            notes: value("notes"),
            important: $<HTMLInputElement>("#important").checked,
          }
        : {
            lab: currentLab,
            resource: related,
            body: value("body"),
            created: c?.created || new Date().toISOString(),
            author: c?.author || "Me",
          };
    await api.commit([
      { op: id ? "replace" : "create", table: t, id: id || uid(), value: row },
    ]);
    lab(currentLab, currentPath, 3);
  });
  if (id)
    bind("deleteEntry", async () => {
      if (
        !confirm(
          "Delete this " + (t === "resources" ? "link" : "comment") + "?",
        )
      )
        return;
      await api.commit([{ table: t, id, op: "delete" }]);
      lab(currentLab, currentPath, 3);
    });
}
