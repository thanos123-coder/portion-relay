function cmp(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
function label(value, field) {
  ensure(
    typeof value === "string" && value.trim().length > 0 && value === value.trim() && value.length <= 150,
    field + " must be a nonblank code up to 150 characters without surrounding spaces",
  );
  return value;
}
function unique(seen, code, field) {
  ensure(!seen.has(code), "Duplicate " + field + " " + code);
  seen.add(code);
}
function key(...fields) {
  return JSON.stringify(fields);
}
function compareList(a, b) {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const delta = cmp(a[i], b[i]);
    if (delta) return delta;
  }
  return a.length - b.length;
}
function whole(value, field, low = 0, high = 1000000) {
  ensure(
    Number.isSafeInteger(value) && value >= low && value <= high,
    field + " must be a whole number from " + low + " to " + high,
  );
  return value;
}
function indexBy(table, field, maximum = 500, minimum = 1) {
  rows(table, field, maximum, minimum);
  const map = new Map();
  for (const row of table) {
    const code = label(row[field], field);
    ensure(!map.has(code), "Duplicate " + field + " " + code);
    map.set(code, row);
  }
  return map;
}
function rows(table, name, maximum = 500, minimum = 1) {
  ensure(
    Array.isArray(table) && table.length >= minimum && table.length <= maximum,
    name + " needs " + minimum + " to " + maximum + " rows",
  );
}
function ensure(condition, message) {
  if (!condition) throw new Error(message);
}
export const example = {
  meals: [
    { meal: "Dinner", order: 1, guests: 5, yield: 4, limit: 2 },
    { meal: "Lunch", order: 2, guests: 3, yield: 2, limit: 0 },
  ],
  links: [{ from: "Dinner", to: "Lunch", cap: 3 }],
};
// Separate producer and diner nodes prevent an incoming portion from becoming fresh supply.
function serve(meals, links, batches) {
  const n = meals.length,
    source = 2 * n,
    sink = source + 1;
  const graph = Array.from({ length: sink + 1 }, () => []);
  function connect(u, v, capacity) {
    const lead = { to: v, capacity, flow: 0 },
      reverse = { to: u, capacity: 0, flow: 0 };
    lead.reverse = reverse;
    reverse.reverse = lead;
    graph[u].push(lead);
    graph[v].push(reverse);
    return lead;
  }
  const production = meals.map((meal, i) => connect(source, i, batches[i] * meal.yield));
  const local = meals.map((m, i) => connect(i, i + n, m.guests));
  const transfers = links.map((l) => connect(l.a, n + l.b, l.cap));
  const dining = meals.map((m, i) => connect(i + n, sink, m.guests));
  let served = 0;
  while (true) {
    const parent = new Array(sink + 1),
      queue = [source];
    parent[source] = true;
    for (let j = 0; j < queue.length && !parent[sink]; j++) {
      const at = queue[j];
      for (const e of graph[at])
        if (!parent[e.to] && e.flow < e.capacity) {
          parent[e.to] = e;
          queue.push(e.to);
        }
    }
    if (!parent[sink]) break;
    let delta = Infinity;
    for (let v = sink; v !== source; v = parent[v].reverse.to)
      delta = Math.min(delta, parent[v].capacity - parent[v].flow);
    for (let v = sink; v !== source; v = parent[v].reverse.to) {
      const e = parent[v];
      e.flow += delta;
      e.reverse.flow -= delta;
    }
    served += delta;
  }
  return { served, production, dining, local, transfers };
}
export function analyze({ meals, links }) {
  const known = indexBy(meals, "meal", 12),
    orders = new Set(),
    pairs = new Set();
  rows(links, "links", 66, 0);
  let demand = 0,
    combinations = 1;
  for (const m of meals) {
    unique(orders, whole(m.order, "order", 1), "meal order");
    demand += whole(m.guests, "guests");
    whole(m.yield, "yield", 1);
    combinations *= whole(m.limit, "limit") + 1;
  }
  ensure(combinations <= 10000, "Reduce the batch limits to 10,000 combinations");
  const linksByIndex = links.map((l) => {
    ensure(known.has(l.from) && known.has(l.to), "Unknown meal in link");
    ensure(known.get(l.from).order < known.get(l.to).order, "Link must point to a later meal");
    unique(pairs, key(l.from, l.to), "transfer");
    return {
      ...l,
      a: meals.indexOf(known.get(l.from)),
      b: meals.indexOf(known.get(l.to)),
      cap: whole(l.cap, "cap"),
    };
  });
  let best;
  const counts = [];
  function search(i, batches, produced) {
    if (i === meals.length) {
      const flow = serve(meals, linksByIndex, counts);
      const score = [demand - flow.served, batches, produced - flow.served];
      if (!best || compareList(score, best.score) < 0) best = { score, counts: [...counts], flow, produced };
      return;
    }
    // Visit larger counts on earlier rows first to settle otherwise equal plans in input order.
    for (let count = meals[i].limit; count >= 0; count--) {
      counts.push(count);
      search(i + 1, batches + count, produced + count * meals[i].yield);
      counts.pop();
    }
  }
  search(0, 0, 0);
  const { flow, score, produced } = best;
  const plan = meals
    .map((m, i) => {
      const own = flow.local[i].flow,
        served = flow.dining[i].flow,
        used = flow.production[i].flow,
        made = best.counts[i] * m.yield;
      return {
        meal: m.meal,
        order: m.order,
        guests: m.guests,
        batches: best.counts[i],
        made,
        own,
        incoming: served - own,
        outgoing: used - own,
        served,
        missing: m.guests - served,
        unused: made - used,
      };
    })
    .sort((a, b) => a.order - b.order);
  const transfers = links.flatMap((l, i) =>
    flow.transfers[i].flow ? [{ from: l.from, to: l.to, portions: flow.transfers[i].flow }] : [],
  );
  // Protect every previously served guest. Existing shortfalls cannot silently shift to another meal.
  const guestTrials = [],
    guestTransfers = [];
  const committed = meals.map((m, i) => ({ ...m, guests: flow.dining[i].flow }));
  const producers = meals
    .map((m, i) => ({ m, i }))
    .filter(({ m, i }) => best.counts[i] < m.limit)
    .sort((a, b) => a.m.yield - b.m.yield || a.m.order - b.m.order);
  for (const [index, meal] of meals.entries()) {
    const request = committed.map((m, i) => ({ ...m, guests: m.guests + Number(i === index) }));
    // Keep the actual successful assignment. A failed trial must never
    // shift a shortage to a guest who was served in the original plan.
    let revised = flow;
    function fits(counts) {
      const candidate = serve(request, linksByIndex, counts);
      if (candidate.served !== flow.served + 1) return false;
      revised = candidate;
      return true;
    }
    const available = fits(best.counts);
    let extra;
    if (!available) {
      for (const { m, i } of producers) {
        const counts = [...best.counts];
        counts[i]++;
        if (fits(counts)) {
          extra = m;
          break;
        }
      }
    }
    const covered = available || !!extra;
    for (const [i, { from, to, cap }] of links.entries()) {
      const original = flow.transfers[i].flow,
        portions = revised.transfers[i].flow;
      if (original || portions)
        guestTransfers.push({
          extraGuestAt: meal.meal,
          covered,
          from,
          to,
          original,
          portions,
          change: portions - original,
          remaining: cap - portions,
        });
    }
    guestTrials.push({
      meal: meal.meal,
      order: meal.order,
      revisedGuests: meal.guests + 1,
      originalMissing: score[0],
      additionalMissingWithFixedBatches: Number(!available),
      action: available ? "Keep batches" : extra ? "Add one batch" : "No one-batch recovery",
      extraBatchAt: extra?.meal ?? "",
      extraProduced: extra?.yield ?? 0,
      totalMissingAfter: score[0] + Number(!covered),
      unusedAfter: produced + (extra?.yield ?? 0) - flow.served - Number(covered),
    });
  }
  guestTrials.sort((a, b) => a.order - b.order);
  return {
    plan,
    transfers,
    linkUsage: links.map(({ from, to, cap }, i) => ({
      from,
      to,
      cap,
      used: flow.transfers[i].flow,
      remaining: cap - flow.transfers[i].flow,
    })),
    totals: [
      {
        guests: demand,
        produced,
        served: flow.served,
        missing: score[0],
        batches: score[1],
        unused: score[2],
      },
    ],
    guestTrials,
    guestTransfers,
  };
}
