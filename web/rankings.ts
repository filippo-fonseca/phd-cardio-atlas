import type { Data } from "../lib/model.js";
import type { Client } from "./client.js";

type Scope = "labs" | "schools" | "programs";
const scopes: Record<Scope, string> = {
  labs: "Labs",
  schools: "Universities",
  programs: "Pathways",
};
let scope: Scope = "labs",
  personal = false,
  query = "",
  filters: string[] = [],
  busy = false,
  dragging = false,
  showReasons = true;
export const isDragging = () => dragging;
const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
export function chooseTags(
  data: Data,
  selection: string[],
  done: (ids: string[]) => void,
) {
  const tags = Object.entries(data.researchTags);
  const labs = Object.values(data.labs);
  panel(
    "Research tags",
    `<h2>Find overlapping interests</h2><p>Labs must match every tag you select. Non-heart highlights work outside cardiology, including labs that also have cardiac projects.</p>
 <div class="tagPicker">${tags.map(([key, t]) => `<label><input type="checkbox" name="interest" value="${esc(key)}" ${selection.includes(key) ? "checked" : ""}>${esc(t.label)} <small>${labs.filter((l) => l.tags?.includes(key)).length}</small></label>`).join("")}</div>
 <div class="tagActions"><button class="btn primary" id="acceptTags">Apply</button><button class="btn" id="resetTags">Clear</button></div>`,
  );
  const boxes = Array.from(
    document.querySelectorAll<HTMLInputElement>("#drawer input[name=interest]"),
  );
  const picked = () => boxes.filter((b) => b.checked).map((b) => b.value);
  function count() {
    const ids = picked();
    const n = labs.filter((l) => ids.every((k) => l.tags?.includes(k))).length;
    el("acceptTags").textContent =
      "Apply · " + n + " matching " + (n === 1 ? "lab" : "labs");
  }
  boxes.forEach((b) => (b.onchange = count));
  el("resetTags").onclick = () => {
    boxes.forEach((b) => (b.checked = false));
    count();
  };
  el("acceptTags").onclick = () => {
    el<HTMLDialogElement>("drawer").close();
    done(picked());
  };
  count();
}
export function orderFor(data: Data, scope: Scope, mine: boolean) {
  const order = data.rankings[(mine ? "mine-" : "agent-") + scope]?.order ?? [];
  return [
    ...new Set([
      ...order.filter((k) => Object.hasOwn(data[scope], k)),
      ...Object.keys(data[scope]),
    ]),
  ];
}
export function moved(order: string[], from: number, to: number) {
  const out = order.slice();
  out.splice(to, 0, ...out.splice(from, 1));
  return out;
}
const grip =
  '<svg width="18" height="24" viewBox="0 0 18 24" fill="currentColor">' +
  [6, 12, 18]
    .map((y) =>
      [6, 12].map((x) => `<circle cx="${x}" cy="${y}" r="1.6"/>`).join(""),
    )
    .join("") +
  "</svg>";
export function rankings(api: Client) {
  const data = api.data(),
    page = el("app"),
    key = (personal ? "mine-" : "agent-") + scope;
  const reference = orderFor(data, scope, false);
  let order = orderFor(data, scope, personal);
  filters = filters.filter((k) => data.researchTags[k]);
  const showFit =
    !personal &&
    scope === "labs" &&
    Object.values(data.labs).some((l) => l.agentRankReason);
  const explanation = data.rankings[key]?.rationale;
  page.innerHTML = `<section class="rankPage">
 <div class="rankTitle"><h1>Rankings</h1><select aria-label="Ranked collection" id="rankScope">${op(scopes, scope)}</select></div>
 <div class="rankSwitch"><button id="agentOrder" aria-pressed="${!personal}">Agent Rankings</button><button id="myOrder" aria-pressed="${personal}">My Rankings</button></div>
 <p class="rankNote">${personal ? "Drag the handle or enter a rank to move an item. Your order saves independently of Agent Rankings." : esc(explanation || "A stable starting order. Agents with write access can update this list.") + " <span>Ranked for research fit.</span>"}</p>
 <div class="rankTools"><label class="finder">${icon("search", 18)}<input id="rankQuery" placeholder="Search rankings" aria-label="Search rankings" type="search" value="${esc(query)}"></label>
 ${scope === "labs" ? `<button class="btn" id="rankTags">${filters.length ? filters.map((k) => esc(data.researchTags[k].label)).join(" + ") : "Research tags"} ${icon("down", 14)}</button>` : ""}
 ${showFit ? `<button class="btn" id="toggleReasons" aria-pressed="${showReasons}">${showReasons ? "Hide reasons" : "Show reasons"}</button>` : ""}
 <button class="btn" id="rankCSV">Export CSV</button></div>
 <div class="rankHead"><span id="rankCount"></span><span>${personal ? "Agent rank" : "My rank"}</span></div>
 <div id="rankRows"></div><div aria-live="polite" class="rankMessage" id="rankMessage"></div></section>`;
  const root = el("rankRows"),
    control = el<HTMLSelectElement>("rankScope");
  const other = personal ? reference : orderFor(data, scope, true);
  const details = (id: string) => {
    const l = scope === "labs" ? data.labs[id] : undefined;
    const p =
      scope === "programs"
        ? data.programs[id]
        : l
          ? data.programs[l.id]
          : undefined;
    const s = data.schools[p?.schoolId ?? id];
    const tags = l?.tags ?? [];
    const name =
      l?.pi ?? (p ? s.school + " · " + (p.short || p.program) : s.name);
    const description = l
      ? s.school + " · " + l.lab
      : p
        ? p.program + " · " + p.style
        : s.city + " · " + s.school;
    const action = l
      ? "lab:" + id + ":" + l.id
      : p
        ? "route:" + id
        : "uni:" + id;
    return { id, l, s, p, name, description, action, tags };
  };
  const papers: Record<string, number> = {};
  for (const r of Object.values(data.resources))
    if (r.kind === "paper") papers[r.lab] = (papers[r.lab] ?? 0) + 1;
  const records = new Map(order.map((id) => [id, details(id)]));
  const visible = () =>
    order
      .map((id) => records.get(id)!)
      .filter(
        (r) =>
          (!r.l || filters.every((k) => r.tags.includes(k))) &&
          match(
            query,
            r.name,
            r.description,
            r.s.name,
            showFit ? (r.l?.agentRankReason ?? "") : "",
            r.tags.map((k) => data.researchTags[k].label).join(" "),
          ),
      );
  function render() {
    const shown = visible();
    el("rankCount").textContent =
      shown.length + " of " + order.length + " " + scopes[scope].toLowerCase();
    root.innerHTML =
      shown
        .map(({ id, l, s, name, description, action, tags }) => {
          const idx = order.indexOf(id),
            rank = idx + 1,
            ref = other.indexOf(id) + 1;
          const photo = l && data.profiles[id]?.people[0]?.photo;
          const avatar = photo
            ? `<img src="${esc(photo)}" class="portrait" alt="">`
            : logos({
                ...s,
                id: l
                  ? data.programs[l.id].schoolId
                  : scope === "schools"
                    ? id
                    : data.programs[id].schoolId,
              });
          return `<div class="rankRow" data-index="${idx}">
 ${personal ? `<button class="handle" aria-label="Move ${esc(name)} using drag or arrow keys" title="Drag to move or use ↑ and ↓">${grip}</button><input class="rankInput" type="number" min="1" max="${order.length}" aria-label="Rank for ${esc(name)}" value="${rank}">` : `<b class="rankNumber place${rank}">${rank}</b>`}
 <button class="rankLink" data-a="${esc(action)}">${avatar}<span class="rankName"><strong>${esc(name)}</strong><small>${esc(description)}</small>
 ${l ? `<span class="rankBadges">${tags.map((k) => `<span>${esc(data.researchTags[k].label)}</span>`).join("")}</span>` : ""}</span></button>
 ${l && papers[id] ? `<button class="rankPapers" data-a="${esc(action)}:3" aria-label="Open ${papers[id]} papers for ${esc(name)}" title="Open lab library">${icon("guide", 17)} ${papers[id]}</button>` : ""}
 <span class="rankOther">${ref}${rank === ref ? "" : `<small class="${ref > rank ? "up" : "down"}">${ref > rank ? "↑" : "↓"}${Math.abs(ref - rank)}</small>`}</span>
 ${showFit && showReasons && l?.agentRankReason ? `<p class="rankReason">${esc(l.agentRankReason)}</p>` : ""}</div>`;
        })
        .join("") ||
      '<div class="empty">No matches. Try clearing your search or tags.</div>';
  }
  function redraw() {
    if (!busy) rankings(api);
  }
  el("agentOrder").onclick = () => {
    if (!busy) {
      personal = false;
      redraw();
    }
  };
  el("myOrder").onclick = () => {
    if (!busy) {
      personal = true;
      redraw();
    }
  };
  control.onchange = () => {
    if (busy) {
      control.value = scope;
      return;
    }
    scope = control.value as Scope;
    query = "";
    redraw();
  };
  el<HTMLInputElement>("rankQuery").oninput = (e) => {
    query = (e.target as HTMLInputElement).value;
    render();
  };
  if (scope === "labs")
    el("rankTags").onclick = () => {
      if (!busy)
        chooseTags(data, filters, (ids) => {
          filters = ids;
          redraw();
        });
    };
  if (showFit)
    el("toggleReasons").onclick = () => {
      showReasons = !showReasons;
      el("toggleReasons").setAttribute("aria-pressed", String(showReasons));
      el("toggleReasons").textContent = showReasons
        ? "Hide reasons"
        : "Show reasons";
      render();
    };
  el("rankCSV").onclick = () => {
    const fields = [
      [
        "Rank",
        "ID",
        "Name",
        "Details",
        "Research tags",
        personal ? "Agent rank" : "My rank",
        ...(showFit ? ["Why this rank"] : []),
      ],
      ...visible().map((r) => [
        order.indexOf(r.id) + 1,
        r.id,
        r.name,
        r.description,
        r.tags.map((k) => data.researchTags[k].label).join(" | "),
        other.indexOf(r.id) + 1,
        ...(showFit ? [r.l?.agentRankReason ?? ""] : []),
      ]),
    ];
    download(
      "cardiomatskoOS-" + key + ".csv",
      "\uFEFF" +
        fields
          .map((row) =>
            row
              .map(
                (v) =>
                  '"' +
                  String(v)
                    .replace(/^\s*[=+@-]/, "'$&")
                    .replaceAll('"', '""') +
                  '"',
              )
              .join(","),
          )
          .join("\r\n"),
      "text/csv",
    );
  };
  render();
  if (!personal) return;
  async function move(from: number, to: number, focus = false) {
    if (
      busy ||
      !Number.isInteger(to) ||
      from === to ||
      to < 0 ||
      to >= order.length
    ) {
      render();
      return;
    }
    busy = true;
    const previous = order;
    order = moved(order, from, to);
    render();
    root.classList.add("saving");
    const target = root.querySelector<HTMLElement>('[data-index="' + to + '"]');
    target?.classList.add("moved");
    if (focus) target?.querySelector<HTMLButtonElement>(".handle")?.focus();
    try {
      await api.commit([
        {
          table: "rankings",
          id: key,
          op: data.rankings[key] ? "update" : "create",
          value: { order },
        },
      ]);
      if (root.isConnected)
        el("rankMessage").textContent =
          records.get(order[to])!.name + " moved to " + (to + 1);
    } catch (e) {
      order = previous;
      if (root.isConnected) render();
      alert((e as Error).message);
    } finally {
      busy = false;
      root.classList.remove("saving");
    }
  }
  const index = (e: HTMLElement) =>
    Number(e.closest<HTMLElement>(".rankRow")!.dataset.index);
  root.onchange = (e) => {
    const t = e.target as HTMLInputElement;
    if (t.matches(".rankInput")) move(index(t), Number(t.value) - 1, true);
  };
  root.onkeydown = (e) => {
    const t = e.target as HTMLElement;
    if (t.matches(".rankInput") && e.key === "Enter") {
      t.blur();
      return;
    }
    if (!t.matches(".handle") || !["ArrowUp", "ArrowDown"].includes(e.key))
      return;
    e.preventDefault();
    const n = index(t);
    move(n, n + (e.key === "ArrowDown" ? 1 : -1), true);
  };
  root.onpointerdown = (e) => {
    const grip = (e.target as HTMLElement).closest<HTMLElement>(".handle")!;
    if (!grip || busy || dragging || e.button !== 0) return;
    e.preventDefault();
    dragging = true;
    const row = grip.closest<HTMLElement>(".rankRow")!,
      from = index(row);
    const rect = row.getBoundingClientRect(),
      y0 = e.clientY;
    let y = y0,
      target = from,
      frame = 0;
    const ghost = row.cloneNode(true) as HTMLElement;
    ghost.classList.add("rankGhost");
    ghost.style.cssText = `width:${rect.width}px;left:${rect.left}px;top:${rect.top}px`;
    ghost.setAttribute("inert", "");
    document.body.append(ghost);
    row.classList.add("dragSource");
    grip.setPointerCapture(e.pointerId);
    const all = Array.from(root.querySelectorAll<HTMLElement>(".rankRow"));
    function paint() {
      if (!root.isConnected) {
        finish(true);
        return;
      }
      const bounds = page.getBoundingClientRect();
      if (y < bounds.top + 55) page.scrollTop -= 12;
      else if (y > bounds.bottom - 55) page.scrollTop += 12;
      ghost.style.transform = `translateY(${y - y0}px)`;
      let distance = Infinity;
      for (const other of all) {
        const r = other.getBoundingClientRect(),
          d = Math.abs(y - (r.top + r.bottom) / 2);
        if (d < distance) {
          distance = d;
          target = index(other);
        }
      }
      for (const item of all) {
        item.classList.toggle(
          "dropAbove",
          index(item) === target && target < from,
        );
        item.classList.toggle(
          "dropBelow",
          index(item) === target && target > from,
        );
      }
      frame = requestAnimationFrame(paint);
    }
    function finish(cancel: boolean) {
      cancelAnimationFrame(frame);
      dragging = false;
      ghost.remove();
      grip.onlostpointercapture =
        grip.onpointercancel =
        grip.onpointermove =
        grip.onpointerup =
          null;
      if (root.isConnected) {
        if (cancel) render();
        else move(from, target);
      }
    }
    grip.onpointermove = (ev) => {
      y = ev.clientY;
    };
    grip.onpointerup = (ev) => {
      y = ev.clientY;
      cancelAnimationFrame(frame);
      paint();
      finish(false);
    };
    grip.onpointercancel = grip.onlostpointercapture = () => finish(true);
    paint();
  };
}
