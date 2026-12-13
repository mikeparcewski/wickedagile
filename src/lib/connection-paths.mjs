/** A few short, distinct editorial paths. Every hop must be an explicit connection. */
export function connectionPaths(nodes, edges, from, to, limit = 6) {
  const ids = new Set(nodes.map(n => n.id));
  if (!ids.has(from) || !ids.has(to) || from === to) return [];
  const neighbors = new Map([...ids].map(id => [id, []]));
  for (const {a,b} of edges) {
    if (!ids.has(a) || !ids.has(b)) continue;
    neighbors.get(a).push(b); neighbors.get(b).push(a);
  }
  const queue = [[from]], found = [];
  for (let i = 0; i < queue.length && i < 12000 && found.length < limit; i++) {
    const path = queue[i];
    for (const next of neighbors.get(path.at(-1))) {
      if (path.includes(next)) continue;
      const extended = [...path, next];
      if (next === to) found.push(extended);
      else if (extended.length < 6) queue.push(extended);
      if (found.length === limit) break;
    }
  }
  // When routes are equally short, start with the one showing more forms of the thought.
  const kind = new Map(nodes.map(n => [n.id, n.kind]));
  const variety = path => new Set(path.map(id => kind.get(id))).size;
  return found.sort((a,b) => a.length-b.length || variety(b)-variety(a));
}
