'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs');
const { CM, CMDup, make } = require('./load.js');
const grade = (a, b) => { const x = CMDup.info(make({ club: '', ...a })), y = CMDup.info(make({ club: '', ...b })), g = CMDup.grade(x, y); assert.equal(g, CMDup.grade(y, x), 'the same both ways'); return g; };
const messi = { first: 'Lionel', second: 'Messi', born: '1987-06-24', nation: 'Argentina' };

test('certain: the rule of the game', () => {
  assert.equal(grade(messi, { ...messi, first: 'LIONEL' }), 'certain');
  assert.equal(grade(messi, { ...messi, born: '1987-06-25' }), 'certain');          // one day apart
  assert.equal(grade(messi, { ...messi, born: '1987-01-01' }), 'certain');          // 1 January = day not known
  assert.equal(grade({ first: 'A', second: 'B', common: 'Pelé', born: '1990-03-03' }, { first: 'C', second: 'D', common: 'Pele', born: '1990-03-03' }), 'certain');
  assert.equal(grade({ first: '', second: '', common: 'Neymar', born: '1992-02-05' }, { first: '', second: '', common: 'Kaka', born: '1992-02-05' }), null);
});
test('likely and possible', () => {
  assert.equal(grade(messi, { ...messi, first: 'L.' }), 'likely');
  assert.equal(grade(messi, { ...messi, first: 'Lionel Andres' }), 'likely');
  assert.equal(grade(messi, { ...messi, first: '', second: '', common: 'Lionel Messi' }), 'likely');
  assert.equal(grade(messi, { ...messi, born: '1988-06-24' }), 'likely');           // a wrong year
  assert.equal(grade({ first: 'Kevin', second: 'De Bruyne', born: '1991-06-28', nation: 'Belgium' }, { first: 'Kevin', second: 'Bruyne', born: '1991-06-28', nation: 'Belgium' }), 'likely');
  assert.equal(grade({ first: 'Lars', second: 'Bender', born: '1989-04-27', nation: 'Germany' }, { first: 'Sven', second: 'Bender', born: '1989-04-27', nation: 'Germany' }), 'possible');   // twins
  assert.equal(grade({ first: 'Andriy', second: 'Pyatov', born: '1984-06-28', nation: 'Ukraine' }, { first: 'Andrii', second: 'Piatov', born: '1984-06-28', nation: 'Ukraine' }), 'possible');
});
test('different people', () => {
  assert.equal(grade(messi, { ...messi, first: 'Pedro', second: 'Lopez' }), null);
  assert.equal(grade(messi, { ...messi, born: '1995-06-24' }), null);
  assert.equal(grade({ first: 'Lars', second: 'Bender', born: '1989-04-27', nation: 'Germany' }, { first: 'Sven', second: 'Bender', born: '1989-04-27', nation: 'Austria' }), null);
  assert.equal(grade({ ...messi, born: '' }, { ...messi, born: '' }), null);
});
test('groups: the fuller row is offered, answers are remembered without IDs', () => {
  const a = make({ ...messi, attr: new Array(42).fill(0) }), b = make({ ...messi }), c = make({ ...messi, born: '1987-06-25' }), x = make({});
  const g = CMDup.findDuplicates([a, x, b, c]);
  assert.equal(g.length, 1); assert.equal(g[0].level, 'certain'); assert.deepEqual(g[0].players, [a, b, c]); assert.equal(g[0].keep, 1);
  const not = new Set([[a, b], [a, c], [b, c]].map(([p, q]) => CMDup.pairKey(p, q)));
  assert.equal(CMDup.pairKey({ ...a, id: 99 }, b), CMDup.pairKey(b, a)); assert.deepEqual(CMDup.findDuplicates([a, x, b, c], not), []);
});
test('the real list has no certain and no likely duplicates', { skip: !process.env.RPE_LIST }, t => {
  const { players } = CM.parseTsv(new Uint8Array(fs.readFileSync(process.env.RPE_LIST))), t0 = Date.now(), g = CMDup.findDuplicates(players);
  t.diagnostic(`${Date.now() - t0} ms; possible: ${g.filter(x => x.level === 'possible').map(x => x.players.map(CM.dispName).join(' / ')).join('; ')}`);
  assert.deepEqual(g.filter(x => x.level !== 'possible').map(x => x.players.map(CM.dispName)), []);
});
