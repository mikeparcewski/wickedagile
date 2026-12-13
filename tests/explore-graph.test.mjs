import test from 'node:test';
import assert from 'node:assert/strict';
import { nodes, edges, journeys } from '../src/data/explore.mjs';
import { connectionPaths } from '../src/lib/connection-paths.mjs';

test('every selectable pair has a short route whose hops have an explanation', () => {
  for (const a of nodes) for (const b of nodes) {
    if (a.id === b.id) continue;
    const paths = connectionPaths(nodes, edges, a.id, b.id);
    assert.ok(paths.length > 0, `${a.id} to ${b.id}`);
    assert.equal(new Set(paths.map(p => p.join(','))).size, paths.length);
    for (const path of paths) {
      assert.equal(path[0], a.id); assert.equal(path.at(-1), b.id);
      assert.equal(new Set(path).size, path.length);
      assert.ok(path.length <= 6);
      for (let i=1; i<path.length; i++) assert.ok(edges.find(e => ((e.a===path[i-1]&&e.b===path[i])||(e.b===path[i-1]&&e.a===path[i]))&&e.note.length>20));
    }
  }
});
test('guided journeys offer an alternative and invalid endpoints fail safely', () => {
  for (const j of journeys) assert.ok(connectionPaths(nodes,edges,j.from,j.to).length>1);
  const firstJourney=connectionPaths(nodes,edges,'confidence','factory')[0];
  assert.deepEqual(new Set(firstJourney.map(id=>nodes.find(n=>n.id===id).kind)),new Set(['essay','idea','tool','bit']));
  assert.deepEqual(connectionPaths(nodes,edges,'not-here','factory'),[]);
  assert.deepEqual(connectionPaths(nodes,edges,'factory','factory'),[]);
});
