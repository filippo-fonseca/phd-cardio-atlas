import { reach } from "./reach.js";
import { rankings, chooseTags, isDragging } from "./rankings.js";
import { initializeApp } from "firebase/app";
import {
  getAuth,
  signInWithPopup,
  onAuthStateChanged,
  GoogleAuthProvider,
  signOut,
} from "firebase/auth";
import type { Snapshot, Change, Data, Table } from "../lib/model.js";
import { setup, account, editButton, library } from "./workspace.js";

const auth = getAuth(
  initializeApp({
    apiKey: FIREBASE_WEB_KEY,
    authDomain: "cardiomatsko-os.firebaseapp.com",
    projectId: "cardiomatsko-os",
    appId: "1:1063662809826:web:3791e263cef01d6a62e4bb",
  }),
);
const login = document.querySelector<HTMLButtonElement>("#login")!,
  notice = document.querySelector("#notice")!,
  sync = document.querySelector<HTMLButtonElement>("#sync")!;
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: "select_account" });
let snapshot: Snapshot,
  states: unknown,
  blocked = "",
  refreshing = false,
  editing = false;
class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
async function request(body?: unknown, query = "") {
  const token = await auth.currentUser!.getIdToken();
  const res = await fetch("/api/atlas" + query, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  if (res.status === 204) return;
  if (!res.ok)
    throw new ApiError(
      (await res.json().catch(() => null))?.error ||
        "Could not sync. Try again.",
      res.status,
    );
  return res.json();
}
type Track = Data["records"][string];
let pending: Record<string, Track> = {},
  running: Promise<void> | undefined,
  timer: number,
  lastError = "";
function state(message = "Synced", failed = false) {
  sync.textContent = message;
  sync.classList.toggle("failed", failed);
}
function track(id: string, patch: Track) {
  pending[id] = { ...pending[id], ...patch };
  state("Saving…");
  clearTimeout(timer);
  timer = window.setTimeout(() => flush().catch(() => {}), 450);
}
async function send() {
  while (Object.keys(pending).length) {
    const patch = pending;
    pending = {};
    const changes = Object.entries(patch).map(([id, value]) => ({
      table: "records",
      id,
      op: snapshot.data.records[id] ? "update" : "create",
      value,
    }));
    try {
      const { revision } = await request({
        revision: snapshot.revision,
        changes,
      });
      for (const [id, value] of Object.entries(patch))
        snapshot.data.records[id] = { ...snapshot.data.records[id], ...value };
      snapshot.revision = revision;
      lastError = "";
    } catch (e) {
      for (const [id, value] of Object.entries(patch))
        pending[id] = { ...value, ...pending[id] };
      lastError = (e as Error).message;
      state("Unsynced", true);
      throw e;
    }
  }
  state();
}
async function flush(): Promise<void> {
  if (!running)
    running = send().finally(() => {
      running = undefined;
    });
  await running;
  if (Object.keys(pending).length) return flush();
}
async function commit(changes: Change[], restore?: Data) {
  if (editing) throw Error("Already saving. Please wait.");
  editing = true;
  try {
    await flush();
    state("Saving…");
    const { revision } = await request(
      restore
        ? { action: "restore", revision: snapshot.revision, data: restore }
        : { revision: snapshot.revision, changes },
    );
    if (restore) {
      snapshot = await request();
      mount(snapshot.data, states);
      return;
    } else
      for (const { table, id, value, op } of changes) {
        const rows = snapshot.data[table] as Record<string, unknown>;
        if (op === "delete") {
          delete rows[id];
          for (const [key, list] of Object.entries(snapshot.data.rankings))
            if (key.split("-")[1] === table)
              list.order = list.order.filter((v) => v !== id);
        } else
          rows[id] =
            op === "update" ? { ...(rows[id] as object), ...value } : value;
      }
    snapshot.revision = revision;
    if (restore || changes.some((c) => c.table !== "rankings"))
      mount(snapshot.data, states);
  } finally {
    editing = false;
    if (!lastError) state();
  }
}
const idle = () =>
  snapshot &&
  !running &&
  !editing &&
  !isDragging() &&
  !Object.keys(pending).length &&
  !document.querySelector(
    "dialog[open],input:focus,textarea:focus,select:focus",
  ) &&
  !document.hidden;
async function refresh() {
  if (refreshing || !idle()) return;
  refreshing = true;
  const before = snapshot.revision;
  try {
    const next = await request(undefined, "?since=" + before);
    if (idle() && snapshot.revision === before) {
      if (next) {
        snapshot = next;
        mount(next.data, states);
        toast("Workspace updated");
      }
      state();
    }
  } catch (e) {
    state("Retry sync", true);
  } finally {
    refreshing = false;
  }
}
function backup() {
  const { data, revision } = structuredClone(snapshot);
  for (const [id, patch] of Object.entries(pending))
    data.records[id] = { ...data.records[id], ...patch };
  download(
    "cardiomatskoOS-" + new Date().toISOString().slice(0, 10) + ".json",
    JSON.stringify(
      { app: "cardiomatskoOS", version: 1, revision, data },
      null,
      2,
    ),
    "application/json",
  );
}
sync.onclick = async () => {
  if (!lastError) {
    await refresh();
    return;
  }
  try {
    await flush();
  } catch {
    if (
      confirm(
        lastError +
          "\nDownload a copy with your unsynced edits and reload the cloud version? Cancel keeps editing here.",
      )
    ) {
      backup();
      pending = {};
      location.reload();
    }
  }
};
window.addEventListener("beforeunload", (e) => {
  if (running || editing || Object.keys(pending).length) {
    e.preventDefault();
    e.returnValue = true;
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && Object.keys(pending).length) flush().catch(() => {});
  else refresh();
});
window.addEventListener("focus", refresh);
window.addEventListener("online", () => {
  if (lastError) flush().catch(() => {});
  else refresh();
});
setInterval(refresh, 20000);
login.onclick = async () => {
  notice.textContent = "Opening Google…";
  login.disabled = true;
  blocked = "";
  try {
    await signInWithPopup(auth, provider);
  } catch (e) {
    notice.textContent =
      "Sign-in could not finish. Allow pop-ups and try again. " +
      (e as { code: string }).code;
    login.disabled = false;
  }
};
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    if (snapshot) {
      location.reload();
      return;
    }
    login.disabled = false;
    notice.textContent = blocked || "Access restricted to the owner.";
    return;
  }
  if (snapshot) {
    location.reload();
    return;
  }
  login.disabled = true;
  notice.textContent = "Opening your workspace…";
  try {
    const [data, paths] = await Promise.all([
      request(),
      fetch("/states.json").then((r) => r.json()),
    ]);
    snapshot = data;
    states = paths;
    const api = {
      data: () => snapshot.data,
      request,
      commit,
      backup,
      flush,
      email: user.email!,
      logout: async () => {
        await flush();
        await signOut(auth);
      },
    };
    Object.assign(window, {
      atlas: {
        account,
        editButton,
        library,
        track,
        chooseTags,
        rankings: () => rankings(api),
        reach: () => reach(api),
      },
    });
    document.body.classList.remove("locked");
    state();
    mount(snapshot.data, states);
    setup(api);
  } catch (e) {
    blocked = (e as Error).message;
    if (snapshot) {
      document.body.classList.add("locked");
      notice.textContent =
        "Unable to display the workspace. Reload and try again.";
      console.error(e);
      return;
    }
    await signOut(auth);
  }
});
export interface Client {
  data: () => Data;
  commit: typeof commit;
  request: typeof request;
  flush: typeof flush;
  backup: typeof backup;
  email: string;
  logout: () => Promise<void>;
}
