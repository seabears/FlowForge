'use strict';
const assert = require('node:assert/strict');
const model = require('../core/model');
const pkg = require('../package.json');

// Keep VS Code's settings namespace while dropping the optional CLI.
assert.equal(pkg.name, 'flowforge-rust');
assert.equal(pkg.contributes.configuration?.properties?.['flowforge.rustBinary'], undefined);

const doc = model.empty();
const start = model.addNode(doc, 'start', 2, 2);
const end = model.addNode(doc, 'end', 2, 12);
doc.edges.push({
  id: 'edge', kind: 'flow',
  source: {nodeId: start.id, portId: 'next'},
  target: {nodeId: end.id, portId: 'in'}
});
assert.deepEqual(model.problems(doc), []);

function check(mutate, pattern) {
  const copy = model.clone(doc);
  mutate(copy);
  const errors = model.problems(copy).filter(i => i.severity === 'error');
  assert.match(errors.map(i => i.message).join(' '), pattern);
}
check(d => delete d.nodes, /nodes 배열/);
check(d => delete d.edges, /edges 배열/);
check(d => d.nodes.push(null), /항목/);
check(d => d.nodes[0].id = 42, /ID/);
check(d => d.nodes[1].id = start.id, /중복/);
check(d => d.nodes[0].ports.push(d.nodes[0].ports[0]), /포트 ID 중복/);
check(d => delete d.layout.nodes[start.id], /레이아웃/);
check(d => d.layout.nodes[start.id].x = 1.2, /정수/);
check(d => d.edges[0].target.nodeId = 'missing', /노드가 없음/);
check(d => d.edges[0].target.portId = 'missing', /포트가 없음/);
check(d => d.nodes[0].ports[0].direction = 'input', /방향/);
check(d => {
  d.edges[0].kind = 'data';
  d.nodes.forEach((n,i) => Object.assign(n.ports[0], {kind:'data', dataType:i ? 'bool' : 'i32'}));
}, /자료형 불일치/);
