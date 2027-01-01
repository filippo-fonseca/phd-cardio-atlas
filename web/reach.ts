import type { Client } from "./client.js";
import type { Data } from "../lib/model.js";

type Plan = Data["outreach"][string];
const stages = Object.fromEntries(
  ["Planned", "Hold", "Sent", "Replied", "Closed", "Skipped"].map((s) => [
    s,
    s,
  ]),
);
const filters = {
  q: "",
  month: "",
  type: "",
  stage: "",
  school: "",
  saved: false,
};
const day = (
  iso: string,
  options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" },
) => new Date(iso + "T12:00:00").toLocaleDateString("en-US", options);
const at = (r: Plan) => (r.stage === "Sent" && r.follow ? r.follow : r.date);
const get = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const pathway = (d: Data, r: Plan) => d.programs[r.program];
function edit(api: Client, id: string) {
  const d = api.data(),
    r = d.outreach[id],
    p = pathway(d, r),
    s = d.schools[p.schoolId],
    l = r.lab ? d.labs[r.lab] : undefined;
  const linked = r.lab ? d.records[r.lab] : d.records[r.program];
  const hold = p.hold || (l && d.programs[l.id].hold);
  const field = (k: keyof Plan, label: string, type = "text", rows = 0) =>
    `<label class="field">${label}${rows ? `<textarea id="out-${k}" rows="${rows}">${esc(r[k])}</textarea>` : `<input type="${type}" id="out-${k}" value="${esc(r[k])}" ${k === "date" || k === "subject" ? "required" : ""}>`}</label>`;
  panel(
    "Reach Out",
    `<div class="outEditor">
  <div class="titleline">${logos({ ...s, id: p.schoolId })}${esc(s.school)} · ${esc(p.short || p.program)}</div>
  <h2>${esc(r.contact)}</h2>
  ${hold ? `<p class="outAlert">${esc(hold)}</p>` : ""}
  ${p.applicationLimit ? `<p class="outAlert">${esc(p.applicationLimit)}</p>` : ""}
  <p>${esc(r.guidance)}</p>
  <div class="actions wrap"><a href="${esc(r.source)}" target="_blank" rel="noopener noreferrer">Check contact ↗</a>
  <button class="text" data-a="program:${r.program}:0">Pathway</button>
  ${r.lab ? `<button class="text" data-a="lab:${r.lab}:${r.program}:3">Lab papers</button>` : ""}</div>
  ${linked?.draft || linked?.notes || linked?.status ? `<details><summary>Tracker · ${esc(d.statuses[linked.status || ""]?.label || "Notes")}</summary><p>${esc(linked.notes)}</p><p>${esc(linked.draft)}</p></details>` : ""}
  <form id="outForm">
  <div class="outDates">${field("date", "Review date", "date")}${field("follow", "Follow-up", "date")}</div>
  <label class="field">Message status<select id="out-stage">${op(stages, r.stage)}</select></label>
  ${field("email", r.email ? "To" : "Email · verify before use", "email")}
  ${field("subject", "Subject")}
  ${field("draft", "First email", "text", 11)}
  <button type="button" class="text" id="copyFirst">Copy first email</button>
  ${field("followDraft", "Follow up once if appropriate", "text", 6)}
  <button type="button" class="text" id="copyNext">Copy follow-up</button>
  ${field("notes", "Conversation notes", "text", 3)}
  <div class="outBottom"><span>Drafts only · no sending</span><button class="btn primary" id="outSave">Save changes</button></div>
  </form></div>`,
  );
  const val = (k: string) => get<HTMLInputElement>("out-" + k).value;
  for (const [btn, key] of [
    ["copyFirst", "draft"],
    ["copyNext", "followDraft"],
  ])
    get(btn).onclick = async () => {
      try {
        await navigator.clipboard.writeText(val(key));
        get(btn).textContent = "Copied";
      } catch {
        get<HTMLTextAreaElement>("out-" + key).select();
        toast("Copy the selected text");
      }
    };
  const form = get<HTMLFormElement>("outForm");
  const drawer = get<HTMLDialogElement>("drawer");
  const guard = new AbortController();
  const opts = { signal: guard.signal, capture: true };
  let dirty = false;
  form.oninput = () => {
    dirty = true;
  };
  const discard = (e: Event) => {
    if (!dirty || !form.isConnected) return;
    if (!confirm("Discard your unsaved draft changes?")) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };
  drawer.addEventListener("cancel", discard, opts);
  drawer.addEventListener(
    "click",
    (e) => {
      const target = e.target as HTMLElement;
      if (target === drawer || target.closest("[data-a]")) discard(e);
    },
    opts,
  );
  window.addEventListener(
    "beforeunload",
    (e) => {
      if (dirty && form.isConnected) e.preventDefault();
    },
    opts,
  );
  drawer.addEventListener("close", () => guard.abort(), { once: true });
  form.onsubmit = async (e) => {
    e.preventDefault();
    const value = Object.fromEntries(
      [
        "date",
        "follow",
        "stage",
        "email",
        "subject",
        "draft",
        "followDraft",
        "notes",
      ].map((k) => [k, val(k)]),
    );
    if (value.follow && value.follow <= value.date) {
      toast("Choose a later follow-up date");
      return;
    }
    const y = get("app").scrollTop,
      save = get<HTMLButtonElement>("outSave");
    save.disabled = true;
    try {
      await api.commit([{ op: "update", table: "outreach", id, value }]);
      get("app").scrollTop = y;
      toast("Outreach plan saved");
    } catch (e) {
      save.disabled = false;
      alert((e as Error).message);
    }
  };
}
export function reach(api: Client) {
  const d = api.data(),
    plans = Object.entries(d.outreach).sort(
      ([, a], [, b]) =>
        at(a).localeCompare(at(b)) || a.contact.localeCompare(b.contact),
    );
  const months = Object.fromEntries(
    plans.map(([, r]) => [
      at(r).slice(0, 7),
      day(at(r), { month: "long", year: "numeric" }),
    ]),
  );
  const schools = Object.fromEntries(
    Object.entries(d.schools)
      .sort(([, a], [, b]) => a.school.localeCompare(b.school))
      .map(([k, s]) => [k, s.school]),
  );
  const picker = (
    key: "month" | "school" | "stage" | "type",
    label: string,
    choices: Record<string, string>,
  ) =>
    `<select id="by-${key}" aria-label="${label}">${op({ "": label, ...choices }, filters[key])}</select>`;
  get("app").innerHTML = `<section class="outPlan">
  <div class="outTitle"><div><b>SPRING 2028</b><h1>Reach Out</h1></div><button class="btn" id="outCSV">Export CSV</button></div>
  <div class="outIntro">${icon("reach", 23)}<div><strong>Review the shortlist before writing</strong>
  <p>For fall 2028 entry, check application deadlines in 2027. Use these spring dates for invited conversations, rotation questions and decisions. Verify each contact, skip duplicate approaches and follow up once at most. Nothing sends automatically.</p></div></div>
  <div class="outTools"><input type="search" id="outQuery" aria-label="Search contacts" placeholder="Find a person, school or topic" value="${esc(filters.q)}">
  ${picker("type", "All contacts", { faculty: "Faculty & labs", program: "Programs" })}
  ${picker("school", "All schools", schools)}${picker("month", "All months", months)}${picker("stage", "All statuses", stages)}
  <label><input type="checkbox" id="outStar" ${filters.saved ? "checked" : ""}> Saved</label></div>
  <div id="outList"></div></section>`;
  function list() {
    const rows = plans.filter(([, r]) => {
      const p = pathway(d, r),
        l = d.labs[r.lab || ""];
      return (
        (!filters.month || at(r).startsWith(filters.month)) &&
        (!filters.school || p.schoolId === filters.school) &&
        (!filters.stage || filters.stage === r.stage) &&
        (!filters.type || filters.type === (r.lab ? "faculty" : "program")) &&
        (!filters.saved ||
          [r.program, r.lab || "", "uni-" + p.schoolId].some(
            (k) => d.records[k]?.saved,
          )) &&
        match(
          filters.q,
          r.contact,
          r.email,
          r.program,
          r.subject,
          r.draft,
          p.program,
          schools[p.schoolId],
          l?.lab || "",
          r.notes || "",
        )
      );
    });
    let month = "";
    get("outList").innerHTML =
      `<div class="outCount">${rows.length} of ${plans.length} contacts · ${rows.filter(([, r]) => r.lab).length} faculty &amp; labs · ${rows.filter(([, r]) => !r.lab).length} program${rows.filter(([, r]) => !r.lab).length === 1 ? "" : "s"} <button class="text" id="resetOut">Reset</button></div>` +
      rows
        .map(([id, r]) => {
          const p = pathway(d, r),
            s = d.schools[p.schoolId],
            m = at(r).slice(0, 7),
            title = month === m ? "" : `<h3>${esc(months[m])}</h3>`;
          month = m;
          return (
            title +
            `<button class="outRow" data-plan="${id}"><time datetime="${at(r)}">${day(at(r), { weekday: "short" })}<b>${at(r).slice(-2)}</b></time>
  ${logos({ ...s, id: p.schoolId })}
  <span class="outPerson"><strong>${esc(r.contact)}</strong><small>${esc(s.school)} · ${esc(p.short || p.program)}</small></span>
  <span class="outTopic">${esc(r.subject)}<small>${r.email ? esc(r.email) : "Check contact link"}</small></span>
  <span class="outStage ${r.stage}">${r.stage === "Sent" && r.follow ? "Follow up" : r.stage}</span>${icon("more", 16)}</button>`
          );
        })
        .join("");
    get("resetOut").onclick = () => {
      Object.assign(filters, {
        q: "",
        stage: "",
        month: "",
        type: "",
        school: "",
        saved: false,
      });
      reach(api);
    };
    get("outCSV").onclick = () => {
      const keys = [
        "contact",
        "email",
        "source",
        "date",
        "follow",
        "stage",
        "subject",
        "draft",
        "followDraft",
        "guidance",
        "notes",
      ] as const;
      const data = [
        [
          "id",
          "school",
          "program",
          "lab",
          ...keys,
          "restriction",
          "applicationLimit",
        ],
        ...rows.map(([id, r]) => {
          const p = pathway(d, r);
          return [
            id,
            schools[p.schoolId],
            p.program,
            r.lab,
            ...keys.map((k) => r[k]),
            p.hold,
            p.applicationLimit,
          ];
        }),
      ];
      download(
        "reach-out.csv",
        "\uFEFF" +
          data
            .map((row) =>
              row
                .map(
                  (v) =>
                    '"' +
                    String(v ?? "")
                      .replace(/^(\s*[=+@-])/, "'$1")
                      .replaceAll('"', '""') +
                    '"',
                )
                .join(","),
            )
            .join("\r\n"),
        "text/csv",
      );
    };
  }
  get("outList").onclick = (e) => {
    const id = (e.target as HTMLElement).closest<HTMLElement>("[data-plan]")
      ?.dataset.plan;
    if (id) edit(api, id);
  };
  get<HTMLInputElement>("outQuery").oninput = (e) => {
    filters.q = (e.target as HTMLInputElement).value;
    list();
  };
  get<HTMLInputElement>("outStar").onchange = (e) => {
    filters.saved = (e.target as HTMLInputElement).checked;
    list();
  };
  for (const k of ["month", "school", "stage", "type"] as const)
    get("by-" + k).onchange = (e) => {
      filters[k] = (e.target as HTMLSelectElement).value;
      list();
    };
  list();
}
