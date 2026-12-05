'use strict';
const assert = require('node:assert/strict');
const model = require('../core/model');
const example = require('../examples/shipping.flow.json');

assert.deepEqual(model.problems(example), []);
for (const [amount, fee] of [[25000, 3000], [30000, 0], [35000, 0]]) {
  const chart = model.clone(example);
  chart.nodes.find(n => n.id === 'cart').expression = 'cart = ' + amount;
  const sim = model.simulator(chart);
  for (let step = 0; step < 10 && !sim.getState().done; step++) sim.step();
  const result = sim.getState();
  assert.equal(result.done, true);
  assert.equal(result.vars.fee, fee);
  assert.equal(result.vars.total, amount + fee);
}
