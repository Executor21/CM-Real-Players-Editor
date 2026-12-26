'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs');
const { CM, make } = require('./load.js');
const bytes = s => CM.ansiToBytes(s);

test('real_players.tsv: written and read back, byte for byte', () => {
  const list = [make({ id: 0, first: 'Moisés', second: 'Muñoz', club: 'F.C. Köln' }), make({ id: 1, common: "N'Golo", nation2: 'France' })];
  const u8 = CM.buildTsv(list), back = CM.parseTsv(u8);
  assert.equal(back.players.length, 2); assert.equal(back.skipped + back.badBytes + back.badDates, 0); assert.equal(back.version, 1);
  assert.deepEqual(back.players, list.map(CM.cleanPlayer));
  assert.deepEqual(CM.buildTsv(back.players), u8);
  assert.match(CM.bytesToAnsi(u8), /^#bosman-real-players\t1\t2\nid\tentry\tfirst\t/); assert.ok(!CM.bytesToAnsi(u8).includes('\r'));
});
test('lines and bytes the editor cannot keep are counted, not dropped in silence', () => {
  const good = CM.bytesToAnsi(CM.buildTsv([make({})]));
  assert.equal(CM.parseTsv(bytes(good + 'only\tthree\tcells\n')).skipped, 1);
  assert.equal(CM.parseTsv(bytes(good.replace(/[0-9a-f]{84}/, 'ff' + '05'.repeat(41)))).badBytes, 1);
  assert.equal(CM.parseTsv(bytes(good)).badBytes, 0);
  assert.ok(CM.hexIsClean('000a1014', 4)); for (const h of ['15', '1f', '20', 'ff', '0A', '1', '0g']) assert.ok(!CM.hexIsClean(h, 1), h);
});
test('dates', () => {
  assert.equal(CM.toIsoDate('21/07/2000'), '2000-07-21'); assert.equal(CM.toIsoDate('1-2-1999'), '1999-02-01'); assert.equal(CM.toIsoDate('2000-02-29'), '2000-02-29');
  for (const d of ['29/02/2001', '13/13/2000', '21/07/00', 'x', '']) assert.equal(CM.toIsoDate(d), null, d);
});
test('the rules of the game', () => {
  const errs = o => CM.playerProblems(make(o)).errors.map(e => e[0]);
  assert.deepEqual(errs({}), []);
  assert.deepEqual(errs({ second: '' }), ['second']); assert.deepEqual(errs({ entry: 2001 }), ['entry']); assert.deepEqual(errs({ pa: 201 }), ['pa']); assert.deepEqual(errs({ pa: -1 }), ['pa']);
  assert.deepEqual(errs({ nation: '' }), ['nation']); assert.deepEqual(errs({ second: 'Modrić' }), ['second']); assert.deepEqual(errs({ first: 'x'.repeat(51) }), ['first']); assert.deepEqual(errs({ pos: new Array(12).fill(5) }), ['pos']);
});
test('real_player_clubs.tsv and real_player_nations.tsv', () => {
  assert.deepEqual(CM.parseClubs(bytes('#bosman-real-player-clubs\t1\t2\nclub\tclub_nation\tother_names\n1.FC Köln\tGermany\t\nF.C. Barcelona\tSpain\tBarcelona|Barça\n')),
    [{ club: '1.FC Köln', nation: 'Germany', others: [] }, { club: 'F.C. Barcelona', nation: 'Spain', others: ['Barcelona', 'Barça'] }]);
  assert.equal(CM.parseClubs(bytes('something else')), null);
  assert.deepEqual(CM.parseNations(bytes('#bosman-real-player-nations\t1\t1\nnation\tother_name\nChina\tChina PR\n')), [{ nation: 'China', other: 'China PR' }]);
});
test('diffPlayers names every field that changed', () => {
  const a = make({}), b = { ...a, pa: 170, born: '1990-01-02', attr: a.attr.map((v, i) => i === 8 ? 20 : v) }; a.attr = a.attr.map((v, i) => i === 8 ? 3 : v); a.born = '1990-01-01';
  assert.deepEqual(CM.diffPlayers(a, b), [['Date of Birth', '01-01-1990', '02-01-1990'], ['PA', 150, 170], ['Attribute · Crossing', 3, 20]]);
});
/* the list of the Bosman Edition is not in this repository: set RPE_LIST to its real_players.tsv */
test('the real list round-trips byte for byte', { skip: !process.env.RPE_LIST }, () => {
  const u8 = new Uint8Array(fs.readFileSync(process.env.RPE_LIST)), r = CM.parseTsv(u8);
  assert.equal(r.skipped + r.badDates + r.badBytes, 0); assert.deepEqual(Buffer.from(CM.buildTsv(r.players)), Buffer.from(u8));
});
