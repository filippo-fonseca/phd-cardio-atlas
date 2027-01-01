import test from "node:test";
import assert from "node:assert/strict";
import { seed } from "../scripts/seed.js";
import { apply, schemas, tables, type Change } from "../lib/model.js";
import { pack, unpack } from "../lib/store.js";
import { authorized } from "../lib/auth.js";
import api from "../api/atlas.js";
import mcp, { createServer } from "../api/mcp.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";

const data = seed();
const revision = 5;
const edit = (changes: Change[]) =>
  apply({ data, revision }, { changes, revision });
test("both verified Google identities can enter one workspace and other providers fail closed", () => {
  const accounts = "personal@example.com,school@example.edu";
  const user = {
    email: "school@example.edu",
    sub: "uid",
    email_verified: true,
    firebase: { sign_in_provider: "google.com" },
  };
  assert(authorized(user, accounts));
  assert(authorized({ ...user, email: "PERSONAL@example.com" }, accounts));
  for (const patch of [
    { email: "user@example.com" },
    { email: "school+tag@example.edu" },
    { sub: "" },
    { email_verified: false },
    { firebase: { sign_in_provider: "password" } },
  ])
    assert(!authorized({ ...user, ...patch }, accounts));
  assert(!authorized(user, ""));
});
test("reject anonymous, malformed and cross-origin requests before hitting storage", async () => {
  for (const server of [api, mcp]) {
    const url = "https://example.com/api";
    assert.equal((await server.fetch(new Request(url))).status, 401);
    assert.equal(
      (
        await server.fetch(
          new Request(url, { headers: { Authorization: "Bearer invalid" } }),
        )
      ).status,
      401,
    );
    assert.equal(
      (
        await server.fetch(
          new Request(url, { headers: { Origin: "https://other.example" } }),
        )
      ).status,
      403,
    );
  }
});
test("the initial dataset and embedded media round-trip through the Firestore format", () => {
  const stored = unpack(pack(data));
  assert.deepEqual(stored, JSON.parse(JSON.stringify(data)));
  assert.equal(stored.programs.MIT.extraLabs?.length, 3);
  assert.equal(Object.keys(stored.labs).length, 108);
  assert.throws(() =>
    pack({ ...data, records: { HST: { notes: "x".repeat(3600001) } } }),
  );
});
test("reject stale, dangling, duplicated or unsafe writes", () => {
  const change: Change = {
    op: "update",
    table: "tiers",
    id: "1",
    value: { label: "Top picks" },
  };
  assert.throws(
    () => apply({ data, revision }, { revision: 2, changes: [change] }),
    /changed/,
  );
  assert.throws(() => edit([{ ...change, op: "create" }]), /exists/);
  assert.throws(() => edit([{ ...change, op: "delete" }]), /missing tiers/);
  assert.throws(() => edit([{ ...change, id: "__proto__" }]));
  assert.throws(() =>
    edit([{ ...change, value: { color: 'red" onclick="foo' } }]),
  );
  assert.throws(() =>
    edit([
      {
        op: "update",
        table: "sources",
        id: "rog",
        value: { url: "javascript:alert(1)" },
      },
    ]),
  );
  assert.throws(
    () => edit([{ op: "delete", table: "schools", id: "mit" }]),
    /missing schools/,
  );
  assert.throws(
    () => edit([{ op: "delete", table: "labs", id: "EllenRocheHST" }]),
    /missing labs/,
  );
});
test("linked comments, papers and private progress are atomic", () => {
  const lab = "EllenRocheHST";
  const after = edit([
    {
      op: "create",
      table: "resources",
      id: "paper",
      value: { lab, title: "Title", url: "https://example.org", kind: "paper" },
    },
    {
      op: "create",
      table: "comments",
      id: "note",
      value: {
        lab,
        resource: "paper",
        author: "Me",
        created: new Date().toISOString(),
        body: "My notes",
      },
    },
    {
      op: "create",
      table: "records",
      id: lab,
      value: { status: "s2", saved: true },
    },
    { op: "update", table: "records", id: lab, value: { notes: "Draft" } },
    {
      op: "replace",
      table: "tiers",
      id: "2",
      value: { label: "Backups", color: "#123abc" },
    },
  ]);
  assert(after.records[lab].saved);
  assert.equal(after.records[lab].notes, "Draft");
  assert.equal(after.tiers["2"].label, "Backups");
  assert(!data.resources.paper);
  const remove = { op: "delete", table: "resources", id: "paper" };
  assert.throws(
    () => apply({ data: after, revision }, { revision, changes: [remove] }),
    /resource/,
  );
  const cleaned = apply(
    { data: after, revision },
    {
      revision,
      changes: [remove, { op: "delete", table: "comments", id: "note" }],
    },
  );
  assert(!cleaned.resources.paper && !cleaned.comments.note);
});
test("MCP clients can discover all schemas, and only writers have mutation tools", async () => {
  for (const write of [true, false]) {
    const client = new Client({ name: "test", version: "1" });
    const server = createServer(write, "QA");
    const [a, b] = InMemoryTransport.createLinkedPair();
    await server.connect(a);
    await client.connect(b);
    try {
      const tools = (await client.listTools()).tools.map((t) => t.name);
      assert.equal(tools.length, write ? 8 : 3);
      assert.equal(tools.includes("atlas_batch"), write);
      for (const table of tables) {
        const response = await client.callTool({
          name: "atlas_schema",
          arguments: { table },
        });
        assert(!response.isError, table);
        const out = JSON.parse(
          (response.content as { text: string }[])[0].text,
        );
        assert.deepEqual(
          Object.keys(out.schema.properties),
          Object.keys(schemas[table].shape),
        );
      }
    } finally {
      await client.close();
      await server.close();
    }
  }
});

test("outreach is private workspace data linked to a valid lab and pathway", () => {
  const plan = {
    contact: "Researcher",
    email: "",
    source: "https://example.edu",
    program: "HST",
    lab: "EllenRocheHST",
    date: "2028-01-12",
    follow: "2028-01-26",
    stage: "Hold",
    subject: "Rotation",
    draft: "Initial",
    followDraft: "Follow up",
    guidance: "Verify first",
  };
  const create = (patch = {}) =>
    edit([
      {
        op: "create",
        table: "outreach",
        id: "test",
        value: { ...plan, ...patch },
      },
    ]);
  const next = create();
  assert.deepEqual(unpack(pack(next)).outreach.test, plan);
  assert.equal(Object.keys(data.outreach).length, 0);
  for (const patch of [
    { program: "missing" },
    { program: "HVD" },
    { date: "2028-01-26" },
    { source: "file:///tmp" },
    { email: "invalid" },
    { stage: "Send" },
  ])
    assert.throws(() => create(patch));
  assert.equal(create({ lab: undefined }).outreach.test.lab, undefined);
});
