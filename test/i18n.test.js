/* every message the program makes has its Greek text, and no Greek text is left with a hole in it */
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const EL = require('../lang_el.js');
const low = new Map(Object.entries(EL.text).map(([k, v]) => [k.toLowerCase(), v]));
function tr(s) {
  const t = low.get(s.toLowerCase()); if (t !== undefined) return t;
  for (const [re, to] of EL.patterns) { const m = re.exec(s); if (m) return typeof to === 'function' ? to(...m.slice(1).map(x => x === undefined ? '' : x), tr) : to.replace(/\$(\d)/g, (_, n) => m[n] ?? ''); }
  return null;
}
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const SAME = /^(OK|ID:?|PA:?|CA|EN|ΕΛ|Ελληνικά|English|CM Real Players Editor|Bosman Edition|Championship Manager.*|github\.com.*|© .*|Excel \(\.xlsx\)|CSV \(\.csv\)|CA ≥|PA ≥|real_players\.tsv|[RLC]|FR|[^a-z]*)$/i;

test('labels, tips and boxes of the two windows', () => {
  const missing = [];
  for (const f of ['index.html', 'player.html']) {
    const html = read(f).replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
    const all = [...html.matchAll(/>([^<>]+)</g)].map(m => m[1]).concat([...html.matchAll(/ (?:title|placeholder|data-tip)="([^"]+)"/g)].map(m => m[1].replace(/\\n/g, '\n')));
    for (const s of all.map(x => x.trim())) if (s && !SAME.test(s) && !/^(Ctrl\+|Delete$|F1$|1$)/.test(s) && tr(s) === null) missing.push(`${f}: ${s}`);
  }
  assert.deepEqual([...new Set(missing)], []);
});
test('menu bar', () => {
  const main = read('main.js'), labels = [...main.matchAll(/it\('\w+', '([^']+)'|T\('(&\w+|E&xit)'\)/g)].map(m => m[1] || m[2]);
  assert.ok(labels.length > 25); assert.deepEqual(labels.filter(l => !/^(English|Ελληνικά)$/.test(l) && EL.text[l] === undefined), []);
});
test('messages with numbers and names in them', () => {
  const { CM, CMTransfer: T, make } = require('./load.js');
  const said = new Set(), sheet = (...rows) => ({ rows: rows.map((cells, i) => ({ line: i + 1, cells: cells.map(String) })) });
  for (const o of [{ second: '' }, { entry: 1 }, { pa: 0 }, { nation: '' }, { nation: 'Xland' }, { second: 'ć' }, { first: 'a"b' }, { first: 'x'.repeat(60) }, { pos: new Array(12).fill(0) }, { born: 'x' }, { entry_ca: 180 }, { club_nation: '' }]) { const r = CM.playerProblems(make(o)); assert.ok(r.errors.length + r.warnings.length); [...r.errors, ...r.warnings].forEach(e => said.add(e[1])); }
  const a = make({ first: 'Harry', second: 'Kane', born: '1993-07-28' }), H = ['First Name', 'Second Name', 'Date Of Birth', 'Nation', 'Entry Year', 'Position', 'CA', 'PA', 'Pace', 'Club'];
  const p = T.planImport([a, { ...a, _uid: 'q', id: 77 }], sheet(H, ['Harry', 'Kane', '28/07/1993'], ['Łuk', 'B', '1/1/1990', 'SPAIN', '', 'GK', 100, 150, '', 'barcelona'], ['Łuk', 'B', '1/1/1990', 'SPAIN', '', 'GK', 100, 150], ['C', 'D', '40/1/1990', 'Spain', 'x', 'QQ', 100, 150, 21]), { entry: 2009 }, { clubs: [{ club: 'F.C. Barcelona', nation: 'Spain', others: ['Barcelona'] }] });
  p.items.forEach(i => [...i.errors, ...i.notes, ...i.warnings].forEach(x => said.add(x)));
  for (const t of [[['x']], [['Surname', 'Second Name'], ['a', 'b']], []]) try { T.planImport([], sheet(...t), {}, {}); } catch (e) { said.add(e.message); }
  assert.ok(said.size > 25); assert.deepEqual([...said].filter(s => tr(s) === null), []);
  for (const s of said) assert.ok(!/undefined|\$\d/.test(tr(s)), tr(s));
});
test('every status line, question and window text of the code', () => {
  const some = ['Loaded 3734 players from real_players.tsv.', 'Loaded 1 players from a.tsv – ⚠ 1 malformed line skipped · 2 players have problems the game would reject (Type → ⚠ With Problems)', 'Saved 3 players to C:\\a.tsv (ANSI / Unix LF).', 'Could not save: X', 'Undone: Import Players.', 'Redone: Delete.', 'Imported: 1 new, 2 updated. They are selected in the list.',
    'Exported 1 player to C:\\x.xlsx.', 'Template saved to C:\\x.xlsx. The second sheet says what goes in each column.', 'a.xlsx: 5 lines. Choose what comes into the list.', 'Import 1 player', 'Import 2 Players', '＋ 3 new', '✎ 3 Updated', '👥 1 possibly in the list already', '⚠ 2 with problems', '= 2 unchanged', '3 changes · line 7', 'line 9',
    'Columns that are not used: a, b · 2 lines could not be read', 'The same player: X, 01-01-1990, ID 4', 'Very like: X, 01-01-1990, line 4 of this table', 'All (5)', 'Shown By The Filters (5)', 'Selected (0)', '8 groups among 3734 players. Choose the row that stays in each group.', 'No duplicates among 2 players.',
    '2 players will be removed. In each group the chosen row stays: the fuller one, unless you chose another. Undo (Ctrl+Z) brings them back.', '"X" will be removed from the list. Undo (Ctrl+Z) brings the player back.', '3 selected players will be removed from the list. Undo (Ctrl+Z) brings them back.', 'Deleted 1 duplicate.', 'Deleted 2 players.', 'Added player: X', 'Updated player: X (hidden by current filters)',
    'The following changes will be written to a.tsv. 1 malformed line of the opened file could not be read and will not be in it.', 'Born 01-01-1990 (Age 15 in 2005/06). Spain.  CA 1 / PA 2', 'Joins in 2004/05.  CA 1 / PA 2', 'Defender/Midfielder Right/Centre (Free Role)', 'Position · Wing back', 'Cannot Save – 2 Players With Problems', 'Version 1.6', 'Creativity:'];
  assert.deepEqual(some.filter(s => tr(s) === null), []); for (const s of some) assert.ok(!/undefined|\$\d/.test(tr(s)), tr(s));
});
