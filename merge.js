// Joins two people's changes to the same trip. `base` is the version both started from.
const { isDeepStrictEqual: equal } = require('util');

const isObject = (x) => x && typeof x === 'object' && !Array.isArray(x);
// Stops, plans and ideas are lists of things with a name of their own.
const isNamed = (l) => Array.isArray(l) && l.every((x) => isObject(x) && typeof x.name === 'string') && new Set(l.map((x) => x.name)).size === l.length;

function merge(base, mine, theirs) {
  if (equal(mine, base)) return theirs;
  if (equal(theirs, base) || equal(mine, theirs)) return mine;
  if (mine === undefined) return theirs;   // removed by one, changed by the other: keep it
  if (theirs === undefined) return mine;
  if ([base, mine, theirs].every(isObject)) {
    const keys = [...new Set([...Object.keys(mine), ...Object.keys(theirs)])];
    const at = (o, k) => Object.hasOwn(o, k) ? o[k] : undefined;
    return Object.fromEntries(keys.map((k) => [k, merge(at(base, k), at(mine, k), at(theirs, k))]).filter(([, v]) => v !== undefined));
  }
  if ([base, mine, theirs].every(isNamed)) return mergeList(base, mine, theirs);
  return mine;
}

function mergeList(base, mine, theirs) {
  const [b, m, t] = [base, mine, theirs].map((l) => new Map(l.map((x) => [x.name, x])));
  const joined = new Map([...new Set([...m.keys(), ...t.keys()])].map((n) => [n, merge(b.get(n), m.get(n), t.get(n))]).filter(([, x]) => x));
  // Follow whoever changed the order, then fit in what only the other one has.
  const order = (l) => [...l.keys()].filter((n) => b.has(n) && m.has(n) && t.has(n));
  const [lead, other] = equal(order(m), order(b)) ? [t, m] : [m, t];
  const names = [...lead.keys()].filter((n) => joined.has(n));
  const rest = [...other.keys()];
  rest.forEach((n, i) => {
    if (!joined.has(n) || names.includes(n)) return;
    const before = rest.slice(0, i).reverse().find((x) => names.includes(x));
    names.splice(before === undefined ? 0 : names.indexOf(before) + 1, 0, n);
  });
  return names.map((n) => joined.get(n));
}

module.exports = { merge };
