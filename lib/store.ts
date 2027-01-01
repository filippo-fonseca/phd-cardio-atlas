import { getVercelOidcToken } from "@vercel/oidc";
import { gzipSync, gunzipSync } from "node:zlib";
import { Problem, type Data, type Snapshot } from "./model.js";

const root = "projects/cardiomatsko-os/databases/(default)/documents";
let cached: { value: string; until: number } | undefined;
async function access() {
  if (cached && cached.until > Date.now()) return cached.value;
  const r = await fetch("https://sts.googleapis.com/v1/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grantType: "urn:ietf:params:oauth:grant-type:token-exchange",
      audience:
        "//iam.googleapis.com/projects/1063662809826/locations/global/workloadIdentityPools/atlas-vercel/providers/production",
      scope: "https://www.googleapis.com/auth/datastore",
      requestedTokenType: "urn:ietf:params:oauth:token-type:access_token",
      subjectTokenType: "urn:ietf:params:oauth:token-type:jwt",
      subjectToken: await getVercelOidcToken(),
    }),
  });
  const result = await r.json();
  if (!r.ok || !result.access_token) {
    console.error("STS", r.status, result.error);
    throw Error("Identity exchange failed");
  }
  cached = {
    value: result.access_token,
    until: Date.now() + 1000 * (result.expires_in - 120),
  };
  return cached.value;
}
export async function db(
  path: string,
  method = "GET",
  payload?: unknown,
  token?: string,
) {
  const r = await fetch("https://firestore.googleapis.com/v1/" + root + path, {
    method,
    headers: {
      Authorization: "Bearer " + (token ?? (await access())),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  if (r.status === 404) return null;
  const body = await r.json();
  if (!r.ok) {
    const code = body.error?.status;
    if (["FAILED_PRECONDITION", "ALREADY_EXISTS", "ABORTED"].includes(code))
      throw new Problem("Workspace changed. Refresh first.", 409);
    console.error("Firestore", r.status, code);
    throw Error("Store error");
  }
  return body;
}
// A fixed batch makes each read a consistent snapshot. Head is always written
// with an update-time precondition, even when only portraits were changed.
const names = ["main", "content", "people", "photos"].map(
  (n) => root + "/workspace/" + n,
);
const partSize = 900000;
export function pack(data: Data) {
  const { profiles, ...others } = data;
  if (Buffer.byteLength(JSON.stringify(data)) > 3600000)
    throw new Problem(
      "Workspace exceeds 3.6 MB. Use links for larger images.",
      413,
    );
  return [others, profiles].flatMap((group) => {
    const bytes = gzipSync(JSON.stringify(group), { level: 2 });
    if (bytes.length > 2 * partSize)
      throw new Problem(
        "Data too large. Use smaller images or external links.",
        413,
      );
    return [bytes.subarray(0, partSize), bytes.subarray(partSize)].map((b) =>
      b.toString("base64"),
    );
  });
}
export function unpack(parts: string[]): Data {
  const read = (n: number) =>
    JSON.parse(
      gunzipSync(
        Buffer.concat(
          parts.slice(n, n + 2).map((s) => Buffer.from(s, "base64")),
        ),
      ).toString(),
    );
  return { outreach: {}, researchTags: {}, rankings: {}, ...read(0), profiles: read(2) };
}
type Loaded = Snapshot & { stamp: string; parts: string[] };
export async function load(): Promise<Loaded> {
  const rows = await db(":batchGet", "POST", { documents: names });
  const docs = names.map(
    (name) => rows.find((r: any) => r.found?.name === name)?.found,
  );
  if (docs.some((d) => !d)) throw Error("Workspace incomplete");
  const parts = docs.map((d) => d.fields.payload.bytesValue ?? "");
  return {
    revision: Number(docs[0].fields.revision.integerValue),
    data: unpack(parts),
    stamp: docs[0].updateTime,
    parts,
  };
}
export async function save(prev: Loaded | null, data: Data, token?: string) {
  const revision = (prev?.revision ?? 0) + 1;
  const writes = pack(data).flatMap((part, i) =>
    i && prev?.parts[i] === part
      ? []
      : [
          {
            update: {
              name: names[i],
              fields: {
                payload: { bytesValue: part },
                revision: { integerValue: String(revision) },
              },
            },
            currentDocument: prev
              ? i
                ? { exists: true }
                : { updateTime: prev.stamp }
              : { exists: false },
          },
        ],
  );
  if (!(await db(":commit", "POST", { writes }, token)))
    throw Error("Commit failed");
  return { revision };
}
export async function unchanged(since: string) {
  const head = await db("/workspace/main?mask.fieldPaths=revision");
  return head?.fields.revision.integerValue === since;
}
