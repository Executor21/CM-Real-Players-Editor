/* The files of the window, without a window: they share one global object, as in the page */
'use strict';
const w = { document: { documentElement: { dataset: {} } }, localStorage: { getItem: () => null, setItem() {} }, addEventListener() {} };
global.window = w; global.document = w.document; global.localStorage = w.localStorage;
for (const f of ['model', 'common', 'duplicates', 'transfer']) require(`../${f}.js`);
/* a player that breaks no rule; what a test needs different goes in o */
let n = 0;
w.make = o => {
  const g = w.CMModel.generate({ role: 4, sides: { R: false, L: false, C: true }, fr: false, ca: 110, pa: 150, seed: 7 }), id = n++;
  return { _uid: 'p' + id, id, entry: 2005, first: 'First' + id, second: 'Second' + id, common: '', born: `198${id % 10}-05-1${id % 9}`, nation: 'Spain', nation2: '', club: 'Real Betis', club_nation: 'Spain',
    entry_ca: 110, pa: 150, attr_ca: 110, max_ca: 150, pos: g.pos, attr: g.attr, men: g.men, ...o };
};
module.exports = w;
