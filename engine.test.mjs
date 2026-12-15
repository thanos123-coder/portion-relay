import { test } from "node:test";
import assert from "node:assert/strict";
import { example, analyze } from "./engine.mjs";
test("Two batches meet both meals and three portions carry forward", () => {
  const data = structuredClone(example);
  const r = analyze(data);
  assert.equal(r.totals[0].batches, 2);
  assert.equal(r.transfers[0].portions, 3);
  assert.equal(r.totals[0].missing, 0);
  assert.equal(r.totals[0].unused, 0);
});
test("Adding a guest creates one shortfall until local production is enabled", () => {
  const data = structuredClone(example);
  data.meals[0].guests++;
  assert.equal(analyze(data).totals[0].missing, 1);
  data.meals[1].limit = 1;
  const t = analyze(data).totals[0];
  assert.equal(t.missing, 0);
  assert.equal(t.batches, 3);
  assert.equal(t.unused, 1);
});
test("Incoming portions cannot be passed to another meal", () => {
  const data = structuredClone(example);
  data.meals[1].guests = 0;
  data.meals.push({ meal: "Next dinner", order: 3, guests: 3, yield: 1, limit: 0 });
  data.links.push({ from: "Lunch", to: "Next dinner", cap: 3 });
  const r = analyze(data);
  assert.equal(r.plan[2].missing, 3);
  assert.equal(r.transfers.length, 0);
});
test("Removing links leaves later guests uncovered and backward links are invalid", () => {
  const data = structuredClone(example);
  data.links = [];
  assert.equal(analyze(data).plan[1].missing, 3);
  data.links.push({ from: "Lunch", to: "Dinner", cap: 2 });
  assert.throws(() => analyze(data), /later meal/);
});
test("A flexible donor yields to a constrained donor through a residual path", () => {
  const data = structuredClone(example);
  data.meals = [
    { meal: "A", order: 1, guests: 0, yield: 1, limit: 1 },
    { meal: "B", order: 2, guests: 0, yield: 1, limit: 1 },
    { meal: "C", order: 3, guests: 1, yield: 1, limit: 0 },
    { meal: "D", order: 4, guests: 1, yield: 1, limit: 0 },
  ];
  data.links = [
    { from: "A", to: "C", cap: 1 },
    { from: "A", to: "D", cap: 1 },
    { from: "B", to: "C", cap: 1 },
  ];
  const r = analyze(data);
  assert.equal(r.totals[0].missing, 0);
  assert.equal(r.transfers.find((t) => t.from === "A").to, "D");
});

test("Capacity details include unused links and saturated links", () => {
  const x = structuredClone(example);
  x.links[0].cap = 1;
  assert.equal(analyze(x).linkUsage[0].remaining, 0);
  x.meals[1].guests = 0;
  const r = analyze(x);
  assert.deepEqual(r.linkUsage, [{ from: "Dinner", to: "Lunch", cap: 1, used: 0, remaining: 1 }]);
  assert.equal(r.transfers.length, 0);
});

test("One additional lunch guest requires a local batch when the dinner link is full", () => {
  const d = structuredClone(example);
  const lunch = () => analyze(d).guestTrials.find((r) => r.meal === "Lunch");
  assert.equal(lunch().action, "No one-batch recovery");
  d.meals[0].limit++;
  assert.equal(lunch().totalMissingAfter, 1);
  d.meals[1].limit = 1;
  const r = lunch();
  assert.deepEqual([r.extraBatchAt, r.extraProduced, r.unusedAfter, r.totalMissingAfter], ["Lunch", 2, 1, 0]);
});
test("A single unused portion can be shared only along an approved link", () => {
  const d = structuredClone(example);
  d.meals[0].guests--;
  d.links[0].cap = 4;
  const r = analyze(d).guestTrials;
  assert.ok(r.every((t) => t.action === "Keep batches" && !t.unusedAfter));
  d.links[0].cap = 3;
  assert.equal(analyze(d).guestTrials[1].additionalMissingWithFixedBatches, 1);
});
test("The smallest available yield wins and ties use meal order", () => {
  const d = structuredClone(example);
  d.meals = [
    { meal: "B", order: 2, guests: 0, yield: 3, limit: 1 },
    { meal: "A", order: 1, guests: 0, yield: 2, limit: 1 },
    { meal: "C", order: 3, guests: 0, yield: 1, limit: 0 },
  ];
  d.links = ["A", "B"].map((from) => ({ from, to: "C", cap: 1 }));
  const plan = () => analyze(d).guestTrials[2];
  assert.equal(plan().extraBatchAt, "A");
  d.meals[0].yield = 2;
  assert.equal(plan().extraBatchAt, "A");
  d.meals[0].yield = 1;
  assert.equal(plan().extraBatchAt, "B");
});
test("A pre-existing shortfall stays visible even when another meal has room", () => {
  const d = structuredClone(example);
  d.links = [];
  const rows = analyze(d).guestTrials;
  assert.deepEqual(
    rows.map((r) => [r.originalMissing, r.totalMissingAfter]),
    [
      [3, 3],
      [3, 4],
    ],
  );
});

test("An extra guest can require cancelling a transfer and using a second donor without another batch", () => {
  const meals = ["A", "B", "C", "D"].map((meal, i) => ({
    meal,
    order: i + 1,
    guests: i < 3 ? 1 : 0,
    yield: 2,
    limit: i < 2 ? 1 : 0,
  }));
  const links = [
    { from: "A", to: "C", cap: 1 },
    { from: "A", to: "D", cap: 1 },
    { from: "B", to: "C", cap: 1 },
  ];
  const x = { meals, links };
  const r = analyze(x);
  assert.deepEqual(r.transfers, [{ from: "A", to: "C", portions: 1 }]);
  assert.equal(r.guestTrials[3].action, "Keep batches");
  assert.deepEqual(
    r.guestTransfers.filter((t) => t.extraGuestAt === "D").map((t) => [t.from, t.to, t.portions, t.change]),
    [
      ["A", "C", 0, -1],
      ["A", "D", 1, 1],
      ["B", "C", 1, 1],
    ],
  );
  links[2].cap = 0;
  const failed = analyze(x).guestTransfers.filter((t) => t.extraGuestAt === "D");
  assert.deepEqual(
    failed.map((t) => [t.covered, t.from, t.to, t.portions, t.change]),
    [[false, "A", "C", 1, 0]],
  );
});
test("A successful extra batch records its outgoing portion and remaining capacity", () => {
  const x = structuredClone(example);
  x.meals[0].limit = 3;
  x.links[0].cap = 5;
  const row = analyze(x).guestTransfers.find((t) => t.extraGuestAt === "Lunch");
  assert.deepEqual([row.covered, row.original, row.portions, row.remaining], [true, 3, 4, 1]);
});
