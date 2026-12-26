'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { CM, CMTransfer: T, make } = require('./load.js');
const tables = require('../tables.js');
const sheet = (...rows) => ({ rows: rows.map((cells, i) => ({ line: i + 1, cells: cells.map(String) })) });
const csv = s => ({ rows: T.parseCsv(s) });
const ctx = { clubs: [{ club: 'F.C. Barcelona', nation: 'Spain', others: ['Barcelona'] }, { club: 'Arsenal', nation: 'England', others: [] }, { club: 'Arsenal', nation: 'Argentina', others: [] }], nations: [{ nation: 'China', other: 'China PR' }] };
const plan = (list, table, opts) => T.planImport(list, table, opts || {}, ctx).items;
const HEAD = ['First Name', 'Second Name', 'Date Of Birth', 'Nation', 'Entry Year', 'Position', 'CA', 'PA'];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rpe-')); test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const tricky = () => [make({ first: 'José; "Pepe"'.replace(/"/g, "'"), second: 'Müller, Jr', nation2: 'Germany' }), make({ common: "N'Golo", club: 'Wolverhampton & Co <A>' }), make({ first: '', second: '', common: '007', born: '1999-12-31' })];

test('CSV: export and import of the same list changes nothing, with ; and with ,', () => {
  const list = tricky();
  for (const sep of [';', ',']) {
    const items = plan(list, csv(T.toCsv(T.exportTable(list), sep)));
    assert.deepEqual(items.map(i => i.kind), ['same', 'same', 'same'], JSON.stringify(items.map(i => [i.errors, i.diffs])));
  }
});
test('XLSX: export and import of the same list changes nothing; a change in the sheet is the only change', async () => {
  const list = tricky(), f = path.join(tmp, 'a.xlsx'); await tables.writeXlsx(f, T.exportTable(list), T.helpTable());
  assert.deepEqual(fs.readdirSync(tmp), ['a.xlsx']);
  const r = await tables.readTable(f); assert.equal(r.kind, 'xlsx'); assert.deepEqual(plan(list, r).map(i => i.kind), ['same', 'same', 'same']);
  const at = r.rows[0].cells.indexOf('PA'); r.rows[2].cells[at] = '180';
  const p = plan(list, r); assert.deepEqual(p.map(i => i.kind), ['same', 'update', 'same']); assert.deepEqual(p[1].diffs, [['PA', 150, 180]]); assert.equal(p[1].line, 3);
});
test('the template is a table without players, and imports as nothing', async () => {
  const f = path.join(tmp, 't.xlsx'); await tables.writeXlsx(f, T.exportTable([]), T.helpTable());
  assert.deepEqual(plan([], await tables.readTable(f)), []);
});
test('files that are not tables are refused with a reason', async () => {
  const f = path.join(tmp, 'old.xls'); fs.writeFileSync(f, Buffer.from('d0cf11e0a1b11ae1', 'hex')); await assert.rejects(tables.readTable(f), /old Excel file/);
  const z = path.join(tmp, 'cut.xlsx'); await tables.writeXlsx(z, T.exportTable(tricky()), []); fs.writeFileSync(z, fs.readFileSync(z).subarray(0, 3000)); await assert.rejects(tables.readTable(z), /damaged/); fs.unlinkSync(z);
  assert.throws(() => plan([], sheet(['x', 'y'], ['1', '2'])), /no column with names/); assert.throws(() => plan([], sheet()), /empty/);
  assert.throws(() => plan([], sheet(['Surname', 'Second Name'], ['a', 'b'])), /Two columns/); assert.throws(() => T.parseCsv('a;"b\nc'), /quote/);
});
test('CSV text: quotes, line breaks inside a cell, line numbers, Excel sep=, Windows-1252', () => {
  assert.deepEqual(T.parseCsv('sep=,\r\na,"b;""c"""\r\n"x\ny",2\r\n\r\nz,3'), [{ line: 1, cells: ['a', 'b;"c"'] }, { line: 2, cells: ['x\ny', '2'] }, { line: 4, cells: [''] }, { line: 5, cells: ['z', '3'] }]);
  assert.equal(T.decodeText(CM.ansiToBytes('Muñoz')), 'Muñoz'); assert.equal(T.decodeText(new TextEncoder().encode('Muñoz')), 'Muñoz');
});
test('new player from a short table: position text, CA, PA and made attributes', () => {
  const [i] = plan([], sheet([...HEAD, 'Club'], ['Lamine', 'Yamal', '13/07/2007', 'spain', 2022, 'AM (R)', 130, 190, 'Barcelona']));
  assert.equal(i.kind, 'new', i.errors.join()); const p = i.player;
  assert.deepEqual([p.born, p.nation, p.club, p.club_nation, p.attr_ca, p.max_ca], ['2007-07-13', 'Spain', 'F.C. Barcelona', 'Spain', 130, 190]);
  assert.deepEqual(p.pos.map(v => v >= 15), [0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0].map(Boolean)); assert.ok(p.attr.every(v => v >= 1 && v <= 20)); assert.equal(i.notes.length, 4);
  assert.deepEqual(plan([], sheet(HEAD, ['A', 'B', '1/1/1990', 'Spain', 2005, 'GK', 100, 150]), { attrs: false })[0].player.attr, new Array(42).fill(0));
  assert.deepEqual(plan([], sheet(HEAD, ['A', 'B', '1/1/1990', 'Spain', 2005, 'GK', 100, 150]))[0].player.attr, plan([], sheet(HEAD, ['A', 'B', '1/1/1990', 'Spain', 2005, 'GK', 100, 150]))[0].player.attr);
});
test('a club name of two nations is not guessed', () => {
  const [i] = plan([], sheet([...HEAD, 'Club'], ['A', 'B', '2/2/1990', 'Spain', 2005, 'GK', 100, 150, 'Arsenal'])); assert.equal(i.player.club_nation, ''); assert.equal(i.warnings.length, 1);
});
test('wrong values are errors with the place, never bent into shape', () => {
  const bad = (h, v) => { const [i] = plan([], sheet([...HEAD, ...(h ? [h] : [])], ['A', 'B', '1/1/1990', 'Spain', 2005, 'GK', 100, 150, v])); assert.equal(i.kind, 'error', h); return i.errors.join(' '); };
  assert.match(bad('Pace', '21'), /Pace: "21"/); assert.match(bad('Pace', '-1'), /Pace/); assert.match(bad('Pace', '10.5'), /Pace/); assert.match(bad('Attr CA', 'abc'), /Attr CA/); assert.match(bad('Attr CA', '201'), /1 to 200/);
  const row = o => plan([], sheet(HEAD, Object.assign(['A', 'B', '1/1/1990', 'Spain', 2005, 'GK', 100, 150], o)))[0];
  assert.match(row({ 2: '05/13/1990' }).errors.join(), /not a date/); assert.match(row({ 5: 'XYZ' }).errors.join(), /not understood/); assert.match(row({ 7: -2 }).errors.join(), /PA/); assert.equal(row({ 7: '150.0' }).kind, 'new');
  assert.match(row({ 4: '' }).errors.join(), /Entry Year/); assert.equal(plan([], sheet(HEAD, ['A', 'B', '1/1/1990', 'Spain', '', 'GK', 100, 150]), { entry: 2010 })[0].player.entry, 2010);
});
test('letters the game does not have', () => {
  const t = sheet(HEAD, ['Łukasz', 'Fabiański', '18/04/1985', 'Poland', 2005, 'GK', 100, 150]);
  const [i] = plan([], t); assert.equal(i.player.first, 'Lukasz'); assert.equal(i.player.second, 'Fabianski'); assert.ok(i.notes.some(n => n.includes('Łukasz')));
  assert.equal(plan([], t, { letters: false })[0].kind, 'error'); assert.equal(T.plainLetters('Özil Žižek Đurić Čech'), 'Özil Žižek Duric Cech');
});
test('who is who: game rule, ID, name alone; two lines or two players for one', () => {
  const a = make({ id: 5, first: 'Harry', second: 'Kane', born: '1993-07-28' }), b = make({ id: 6 }), list = [a, b];
  const one = (h, ...r) => plan(list, sheet(h, ...r));
  assert.equal(one(['First Name', 'Second Name', 'Date Of Birth', 'PA'], ['HARRY', 'Kane', '28/07/1993', 170])[0].uid, a._uid);
  const byId = one(['ID', 'First Name', 'Second Name', 'Date Of Birth'], [5, 'Harry', 'Kane', '28/07/1994'])[0]; assert.equal(byId.uid, a._uid); assert.equal(byId.kind, 'update');
  assert.equal(one(['ID', 'First Name', 'Second Name', 'Date Of Birth'], [6, 'Harry', 'Kane', '28/07/1993'])[0].uid, a._uid, 'an old ID does not win over the person');
  assert.equal(one(['ID', 'First Name', 'Second Name', 'Date Of Birth'], [5, 'Some', 'Body', '01/02/1999'])[0].old, null);
  assert.equal(one(['Name', 'PA'], ['Harry Kane', 170])[0].uid, a._uid);
  const two = one(['Name', 'PA'], ['Harry Kane', 170], ['Harry Kane', 171]); assert.match(two[1].errors.join(), /line 2/);
  assert.match(plan([a, { ...a, _uid: 'z', id: 9 }], sheet(['First Name', 'Second Name', 'Date Of Birth'], ['Harry', 'Kane', '28/07/1993']))[0].errors.join(), /Find Duplicates/);
  const twice = plan([], sheet(HEAD, ['A', 'B', '1/1/1990', 'Spain', 2005, 'GK', 100, 150], ['A', 'B', '1/1/1990', 'Spain', 2005, 'GK', 100, 150])); assert.deepEqual(twice.map(i => i.kind), ['new', 'error']);
});
test('a new player like one of the list is marked', () => {
  const a = make({ first: 'Harry', second: 'Kane', born: '1993-07-28', nation: 'England' });
  const [i] = plan([a], sheet(HEAD, ['H.', 'Kane', '28/07/1993', 'England', 2005, 'GK', 100, 150])); assert.equal(i.kind, 'new'); assert.equal(i.like[0].player, a);
});
test('empty cells leave the field, or empty it', () => {
  const a = make({ nation2: 'France', common: 'Zed' }), t = sheet(['ID', 'Common Name', 'Second Nation', 'PA'], [a.id, 'Zed', '', '']);
  assert.equal(plan([a], t)[0].kind, 'same'); assert.deepEqual(plan([a], t, { clear: true })[0].diffs, [['Second Nation', 'France', '']]);
});
test('spelling of the list is never rewritten by an import of the same list', () => {
  const a = make({ club: 'barcelona', nation: 'SPAIN' }); assert.equal(plan([a], csv(T.toCsv(T.exportTable([a]), ';')))[0].kind, 'same');
});
test('the space at the end of some club names stays', () => {
  const a = make({ club: 'CSDC Deportivo Pereira ', club_nation: 'Colombia' }); assert.equal(plan([a], csv(T.toCsv(T.exportTable([a]), ';')))[0].kind, 'same');
  const [i] = plan([a], sheet([...HEAD, 'Club', 'Club Nation'], ['A', 'B', '2/2/1990', 'Spain', 2005, 'GK', 100, 150, 'CSDC Deportivo Pereira', 'Colombia'])); assert.equal(i.player.club, 'CSDC Deportivo Pereira ');
});
test('columns of real_players.tsv and of CM Database Tool are understood', () => {
  const a = make({}), t = T.tableOfList(CM.buildTsv([a])); assert.equal(plan([a], t, { clear: true })[0].kind, 'same');
  const cols = 'id entry first second common born nation nation2 club club_nation entry_ca pa attr_ca max_ca positions attributes mental'.split(' ');
  const raw = sheet(cols, cols.slice(0, 14).map(k => a[k]).concat([a.pos, a.attr, a.men].map(CM.arrToHex))); assert.equal(plan([a], raw)[0].kind, 'same');
  const r = T.planImport([], sheet(['first_name', 'second_name', 'dob', 'nation', 'ca', 'pa', 'gk', 'freekicks', 'oneonones', 'wage'], ['A', 'B', '1990-02-03', 'Spain', 90, 120, 20, 7, 8, 1]), { entry: 2004 }, ctx);
  assert.deepEqual(r.unused, ['wage']); assert.equal(r.items[0].kind, 'new', r.items[0].errors.join()); assert.equal(r.items[0].player.attr[CM.ATT_IDX['Free kicks']], 7); assert.equal(r.items[0].player.attr[CM.ATT_IDX['One on ones']], 8);
});
test('every column has a name of its own', () => { const t = T.COLUMNS.map(c => c.t.toLowerCase()); assert.equal(new Set(t).size, t.length); assert.equal(t.length, 14 + 12 + 42 + 8); });
test('positions in short, as the list writes them', () => {
  const on = s => T.parsePosition(s)?.flatMap((v, i) => v >= 15 ? [CM.POS_S[i]] : []).join(' ') ?? null;
  assert.equal(on('GK'), 'GK'); assert.equal(on('D/DM (RC)'), 'D DM R C'); assert.equal(on('AM L (FR)'), 'AM L F'); assert.equal(on('S C'), 'A C'); assert.equal(on('M'), 'M C'); assert.equal(on('RC'), null); assert.equal(on('abc'), null);
  for (const s of ['GK', 'D/DM (RC)', 'WB (L)', 'A (C)']) assert.equal(CM.posSummary({ pos: T.parsePosition(s) }), s);
});
test('applyImport leaves the old list alone', () => {
  const a = make({ id: 0 }), b = make({ id: 1 }), before = JSON.stringify([a, b]);
  const items = plan([a, b], sheet(['ID', 'First Name', 'Second Name', 'Date Of Birth', 'Nation', 'Entry Year', 'Position', 'CA', 'PA'], [0, a.first, a.second, a.born, '', '', '', '', 160], ['', 'N', 'M', '2/3/1991', 'Spain', 2006, 'GK', 100, 140]));
  const r = T.applyImport([a, b], items, () => 'new'); assert.equal(JSON.stringify([a, b]), before);
  assert.deepEqual(r.list.map(p => [p._uid, p.id, p.pa]), [[a._uid, 0, 160], [b._uid, 1, 150], ['new', 2, 140]]); assert.equal(r.list[1], b); assert.deepEqual(r.touched, [a._uid, 'new']);
});
test('the real list goes out and comes back the same', { skip: !process.env.RPE_LIST }, async t => {
  const { players } = CM.parseTsv(new Uint8Array(fs.readFileSync(process.env.RPE_LIST))); players.forEach((p, i) => { p._uid = 'u' + i; });
  const f = path.join(tmp, 'all.xlsx'), t0 = Date.now(); await tables.writeXlsx(f, T.exportTable(players), T.helpTable()); const t1 = Date.now(), r = await tables.readTable(f), t2 = Date.now();
  const p = T.planImport(players, r, {}, {}); t.diagnostic(`write ${t1 - t0} ms, read ${t2 - t1} ms, plan ${Date.now() - t2} ms`);
  assert.deepEqual(p.items.filter(i => i.kind !== 'same').map(i => [i.line, i.errors, i.diffs]), []);
  assert.equal(p.items.length, players.length);
  assert.ok(plan(players, csv(T.toCsv(T.exportTable(players), ';'))).every(i => i.kind === 'same'));
});
