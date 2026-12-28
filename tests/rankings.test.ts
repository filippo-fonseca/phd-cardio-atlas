import test from "node:test";
import assert from "node:assert/strict";
import { seed } from "../scripts/seed.js";
import { apply, validate } from "../lib/model.js";
import { moved, orderFor } from "../web/rankings.js";
const original = seed();
test("personal drag order is independent of MCP agent order", () => {
  const ids = Object.keys(original.labs);
  const agent = ids.slice(0, 4),
    personal = moved(agent, 0, 3);
  const data = apply(
    { data: original, revision: 1 },
    {
      revision: 1,
      changes: [
        {
          table: "rankings",
          id: "agent-labs",
          op: "create",
          value: { order: agent },
        },
        {
          table: "rankings",
          id: "mine-labs",
          op: "create",
          value: { order: personal },
        },
      ],
    },
  );
  assert.deepEqual(orderFor(data, "labs", false), ids);
  assert.deepEqual(orderFor(data, "labs", true).slice(0, 4), [
    ids[1],
    ids[2],
    ids[3],
    ids[0],
  ]);
  const next = apply(
    { data, revision: 2 },
    {
      revision: 2,
      changes: [
        {
          op: "update",
          id: "agent-labs",
          table: "rankings",
          value: { order: agent.slice().reverse() },
        },
      ],
    },
  );
  assert.deepEqual(next.rankings["mine-labs"].order, personal);
  assert.equal(orderFor(next, "labs", true).length, 108);
  for (const bad of [[ids[0], ids[0]], ["mit"]])
    assert.throws(() =>
      validate({ ...data, rankings: { "mine-labs": { order: bad } } }),
    );
});
test("multi-tag edits are validated and missing tags are rejected", () => {
  const id = Object.keys(original.labs)[0];
  const data = apply(
    { data: original, revision: 1 },
    {
      revision: 1,
      changes: [
        {
          table: "researchTags",
          id: "robotics",
          op: "create",
          value: { label: "Robotics" },
        },
        {
          table: "researchTags",
          id: "heart",
          op: "create",
          value: { label: "Heart" },
        },
        {
          table: "labs",
          id,
          op: "update",
          value: { tags: ["heart", "robotics"] },
        },
      ],
    },
  );
  assert.deepEqual(data.labs[id].tags, ["heart", "robotics"]);
  assert.throws(
    () => validate({ ...data, researchTags: {} }),
    /missing researchTags/,
  );
  assert.throws(
    () =>
      apply(
        { data, revision: 2 },
        {
          revision: 2,
          changes: [
            {
              op: "update",
              table: "labs",
              id,
              value: { tags: ["heart", "heart"] },
            },
          ],
        },
      ),
    /Duplicate research tag/,
  );
  const { rankings, researchTags, ...legacy } = original;
  assert.deepEqual(validate(legacy).rankings, {});
});
test("deleting an unreferenced school removes its ranking positions", () => {
  const data = apply(
    { data: original, revision: 1 },
    {
      revision: 1,
      changes: [
        {
          op: "create",
          table: "schools",
          id: "test",
          value: original.schools.mit,
        },
        {
          op: "create",
          table: "rankings",
          id: "mine-schools",
          value: { order: ["mit", "test"] },
        },
        { op: "delete", table: "schools", id: "test" },
      ],
    },
  );
  assert.deepEqual(data.rankings["mine-schools"].order, ["mit"]);
});
