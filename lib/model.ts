import { z } from "zod";
export class Problem extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export const id = z
  .string()
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/)
  .refine((k) => !(k in Object.prototype));
const sourceId = z
  .string()
  .regex(/^[\w:-]{1,120}$/)
  .refine((k) => !(k in Object.prototype));
const text = z.string().max(40000),
  label = z.string().trim().min(1).max(300);
const url = z
  .string()
  .max(4096)
  .regex(/^https:\/\//i)
  .url();
const image = z.union([
  url,
  z
    .string()
    .max(250000)
    .regex(/^data:image\/(?:svg\+xml|webp|jpeg|png);base64,[a-zA-Z0-9+/=]+$/),
]);
const count = z.number().int().nonnegative();
const date = z.union([z.iso.date(), z.literal("")]);
const item = z.strictObject({ label });
const person = z.strictObject({
  name: label,
  author: z.string().regex(/^A\d+$/),
  source: url,
  h: count,
  i10: count,
  works: count,
  citations: count,
  photo: image.optional(),
});
export const schemas = {
  outreach: z.strictObject({
    program: id,
    lab: id.optional(),
    contact: label,
    email: z.union([z.email(), z.literal("")]),
    source: url,
    date: z.iso.date(),
    follow: date,
    stage: z.enum(["Planned", "Hold", "Sent", "Replied", "Closed", "Skipped"]),
    subject: label,
    draft: text,
    followDraft: text,
    guidance: text,
    notes: text.optional(),
  }),
  researchTags: item,
  rankings: z.strictObject({ order: z.array(id), rationale: text.optional() }),
  schools: z.strictObject({
    school: label,
    name: label,
    city: label,
    photo: url,
    logos: z
      .array(z.strictObject({ src: image, url }))
      .min(1)
      .max(5),
    point: z.tuple([z.number().min(0).max(975), z.number().min(0).max(620)]),
    universityTier: id,
  }),
  programs: z.strictObject({
    schoolId: id,
    program: label,
    short: label.optional(),
    date: text,
    style: text,
    process: text,
    sources: text,
    extraLabs: z.array(id).optional(),
    notice: text.optional(),
    applicationLimit: label.optional(),
    limitSource: sourceId.optional(),
    degree: label.optional(),
    hold: text.optional(),
  }),
  labs: z.strictObject({
    id: id,
    tier: id,
    field: id,
    pi: label,
    agentRankReason: z.string().trim().max(600).optional(),
    tags: z.array(id).optional(),
    lab: label,
    flag: text,
    aim: text,
    ask: text,
    focus: text.optional(),
    sources: text,
    mail: z.email().optional(),
    mailref: sourceId.optional(),
    cardio: z.strictObject({
      type: z.enum(["direct", "prior", "potential"]),
      note: text,
      source: url,
    }),
  }),
  profiles: z.strictObject({
    people: z.array(person).min(1),
    retrieved: z.iso.date(),
  }),
  sources: z.strictObject({ title: text, url }),
  tiers: z.strictObject({ label, color: z.string().regex(/^#[\da-fA-F]{6}$/) }),
  priorities: item,
  areas: item,
  statuses: item,
  checklist: item,
  guide: z.strictObject({
    title: label,
    body: text,
    programs: z.array(id).optional(),
  }),
  records: z.strictObject({
    saved: z.boolean().optional(),
    universityTier: id.optional(),
    notes: text.optional(),
    status: id.optional(),
    follow: date.optional(),
    draft: text.optional(),
    deadline: date.optional(),
    tasks: z.record(id, z.boolean()).optional(),
  }),
  resources: z.strictObject({
    lab: id,
    kind: z.enum(["paper", "resource"]),
    title: label,
    url,
    notes: text.optional(),
    important: z.boolean().optional(),
    year: z.number().int().min(1800).max(2200).optional(),
  }),
  comments: z.strictObject({
    lab: id,
    resource: id.optional(),
    body: text.trim().min(1),
    created: z.iso.datetime(),
    author: label,
  }),
};
export type Table = keyof typeof schemas;
export type Data = {
  [K in Table]: Record<string, z.infer<(typeof schemas)[K]>>;
};
export const tables = Object.keys(schemas) as Table[];
export const table = z.enum(tables);
export const change = z.strictObject({
  op: z.enum(["create", "update", "replace", "delete"]),
  table,
  id: sourceId,
  value: z.record(z.string(), z.unknown()).optional(),
});
export const batch = z.strictObject({
  revision: count,
  changes: z.array(change).min(1).max(500),
});
export type Change = z.infer<typeof change>;
export type Snapshot = { revision: number; data: Data };
export function validate(raw: unknown): Data {
  if (raw && typeof raw === "object" && !Array.isArray(raw))
    raw = { outreach: {}, researchTags: {}, rankings: {}, ...raw };
  const data = z
    .strictObject(
      Object.fromEntries(
        tables.map((k) => [
          k,
          z.record(k === "sources" ? sourceId : id, schemas[k]),
        ]),
      ),
    )
    .parse(raw) as Data;
  function ref(t: Table, key: string, from: string) {
    if (!Object.hasOwn(data[t], key))
      throw new Problem(from + " references missing " + t + "/" + key);
  }
  const sources = (s: string, k: string) =>
    s
      .split(/\s+/)
      .filter(Boolean)
      .forEach((v) => ref("sources", v, k));
  const targets = new Set<string>();
  function target(key: string) {
    if (targets.has(key)) throw new Problem("Duplicate tracking ID " + key);
    targets.add(key);
  }
  for (const [k, s] of Object.entries(data.schools)) {
    target("uni-" + k);
    ref("tiers", s.universityTier, k);
  }
  for (const [k, p] of Object.entries(data.programs)) {
    target(k);
    ref("schools", p.schoolId, k);
    sources(p.sources, k);
    if (p.limitSource) ref("sources", p.limitSource, k);
    for (const lab of p.extraLabs ?? []) ref("labs", lab, k);
  }
  for (const [k, l] of Object.entries(data.labs)) {
    target(k);
    ref("programs", l.id, k);
    ref("priorities", l.tier, k);
    if (new Set(l.tags).size !== (l.tags?.length ?? 0))
      throw new Problem("Duplicate research tag on " + k);
    for (const tag of l.tags ?? []) ref("researchTags", tag, k);
    ref("areas", l.field, k);
    sources(l.sources, k);
    if (l.mailref) ref("sources", l.mailref, k);
  }
  for (const [k, plan] of Object.entries(data.outreach)) {
    ref("programs", plan.program, k);
    if (plan.lab) {
      ref("labs", plan.lab, k);
      if (
        data.labs[plan.lab].id !== plan.program &&
        !data.programs[plan.program].extraLabs?.includes(plan.lab)
      )
        throw new Problem(k + " needs a lab on this pathway");
    }
    if (plan.follow && plan.follow <= plan.date)
      throw new Problem("Follow-up must be after the initial date");
  }
  for (const [key, list] of Object.entries(data.rankings)) {
    if (!/^(agent|mine)-(labs|programs|schools)$/.test(key))
      throw new Problem(
        "Use agent- or mine- followed by labs, programs or schools",
      );
    const scope = key.split("-")[1] as Table;
    if (new Set(list.order).size !== list.order.length)
      throw new Problem("Repeated ID in " + key);
    for (const id of list.order) ref(scope, id, key);
  }
  for (const k of Object.keys(data.profiles)) ref("labs", k, k);
  for (const [k, g] of Object.entries(data.guide))
    for (const p of g.programs ?? []) ref("programs", p, k);
  for (const [k, r] of Object.entries(data.records)) {
    if (!targets.has(k)) throw new Problem("Unknown tracking target " + k);
    if (r.universityTier) {
      ref("schools", k.slice(4), k);
      ref("tiers", r.universityTier, k);
    }
    if (r.status) ref("statuses", r.status, k);
    for (const task of Object.keys(r.tasks ?? {})) ref("checklist", task, k);
  }
  for (const [k, r] of Object.entries(data.resources)) ref("labs", r.lab, k);
  for (const [k, c] of Object.entries(data.comments)) {
    ref("labs", c.lab, k);
    if (c.resource && data.resources[c.resource]?.lab !== c.lab)
      throw new Problem(k + " requires a resource from this lab");
  }
  return data;
}
export function apply(snapshot: Snapshot, input: unknown): Data {
  const { revision, changes } = batch.parse(input);
  if (revision !== snapshot.revision)
    throw new Problem("Workspace changed. Refresh and review your edit.", 409);
  const copy = structuredClone(snapshot.data);
  for (const { table: t, id: k, op, value } of changes) {
    if (t !== "sources") id.parse(k);
    const rows = copy[t] as Record<string, unknown>;
    if (Object.hasOwn(rows, k) === (op === "create"))
      throw new Problem(
        t + "/" + k + (op === "create" ? " already exists" : " missing"),
        409,
      );
    if (op === "delete") {
      delete rows[k];
      for (const [key, list] of Object.entries(copy.rankings)) {
        if (key.split("-")[1] === t)
          list.order = list.order.filter((v) => v !== k);
      }
      continue;
    }
    if (!value) throw new Problem("Supply a value");
    rows[k] = op === "update" ? { ...(rows[k] as object), ...value } : value;
  }
  return validate(copy);
}
export function failure(e: unknown) {
  if (e instanceof Problem) return e;
  if (e instanceof z.ZodError)
    return new Problem(
      e.issues
        .slice(0, 3)
        .map((i) => i.path.join(".") + " — " + i.message)
        .join("\n"),
    );
  if (e instanceof SyntaxError) return new Problem("Invalid JSON");
  console.error(
    "Atlas request failed",
    e instanceof Error ? e.name : "unknown",
  );
  return new Problem("Workspace unavailable. Please retry.", 503);
}
