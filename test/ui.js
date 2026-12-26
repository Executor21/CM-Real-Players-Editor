/* Runs the real program and clicks through it: npm run test:ui (on Linux: xvfb-run -a npm run test:ui).
   RPE_SHOTS=<folder> keeps pictures of the windows, RPE_LIST=<real_players.tsv> works on a copy of the real list. */
'use strict';
const { app, dialog, BrowserWindow, Menu } = require('electron');
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rpe-ui-')), shots = process.env.RPE_SHOTS, file = path.join(tmp, 'real_players.tsv');
app.setPath('appData', tmp);
let pick = null, save = null;
dialog.showOpenDialog = async () => ({ canceled: !pick, filePaths: [pick] });
dialog.showSaveDialog = async () => ({ canceled: !save, filePath: save });
const wait = ms => new Promise(r => setTimeout(r, ms));
const tables = require('../tables.js');
require('../main.js');

(async () => {
  await app.whenReady(); while (!BrowserWindow.getAllWindows().length) await wait(50);
  const win = BrowserWindow.getAllWindows()[0], errors = [];
  app.on('web-contents-created', (_e, w) => w.on('console-message', (_e2, level, msg) => { if (level >= 3) errors.push(msg); }));
  win.webContents.on('console-message', (_e, level, msg) => { if (level >= 3) errors.push(msg); });
  if (win.webContents.isLoading()) await new Promise(r => win.webContents.once('did-finish-load', r));
  const js = (code, w = win) => w.webContents.executeJavaScript(`(async () => { ${code} })()`, true).catch(e => { throw new Error(`${e.message} in: ${code.slice(0, 120)}`); });
  const until = async (code, w = win) => { for (let i = 0; i < 100; i++) { if (await js(`return !!(${code})`, w)) return; await wait(50); } throw new Error('never came: ' + code + ' | errors: ' + errors.join(' ; ') + ' | status: ' + await js(`return $('statusText').textContent`)); };
  const shot = async (name, w = win) => { if (!shots) return; await wait(250); fs.writeFileSync(path.join(shots, name + '.png'), (await w.webContents.capturePage()).toPNG()); };
  const click = id => js(`$('${id}').click()`), open = id => `$('${id}').classList.contains('show')`;
  const count = () => js('return list.length');

  // a list, with the two files of the game next to it
  if (process.env.RPE_LIST) { const d = path.dirname(process.env.RPE_LIST); for (const f of ['real_players.tsv', 'real_player_clubs.tsv', 'real_player_nations.tsv']) fs.copyFileSync(path.join(d, f), path.join(tmp, f)); }
  else {
    const bytes = await js(`const names = ['Adams', 'Brown', 'Clark', 'Davis', 'Evans'];
      return CM.buildTsv(Array.from({ length: 300 }, (_, i) => { const g = CMModel.generate({ role: i % 8, sides: { C: true }, fr: false, ca: 100, pa: 150, seed: i });
        return { id: i, entry: 2004 + Math.floor(i / 20), first: 'First' + i, second: names[i % 5] + i, common: '', born: '1985-0' + (1 + i % 9) + '-15', nation: 'England', nation2: '', club: 'Arsenal', club_nation: 'England', entry_ca: 100, pa: 150, attr_ca: 100, max_ca: 150, ...g }; }).sort((a, b) => a.entry - b.entry || a.born.localeCompare(b.born)).map((p, i) => ({ ...p, id: i })))`);
    fs.writeFileSync(file, Buffer.from(bytes));
    fs.writeFileSync(path.join(tmp, 'real_player_clubs.tsv'), '#bosman-real-player-clubs\t1\t1\nclub\tclub_nation\tother_names\nArsenal\tEngland\tArsenal FC\n');
    fs.writeFileSync(path.join(tmp, 'real_player_nations.tsv'), '#bosman-real-player-nations\t1\t1\nnation\tother_name\nChina\tChina PR\n');
  }
  const original = fs.readFileSync(file);
  pick = file; await click('bOpen'); await until('list.length > 0 && extraClubs.length > 0'); const n = await count(); await shot('1 main');

  // export everything, change the sheet, bring it back
  save = path.join(tmp, 'out.xlsx'); await click('bExport'); await until(open('expBg')); await shot('2 export'); await click('exYes'); await until(`/^Exported/.test($('statusText').textContent)`);
  const back = await tables.readTable(save); assert.equal(back.rows.length, n + 1);
  const at = t => back.rows[0].cells.indexOf(t), cell = (r, t, v) => { back.rows[r].cells[at(t)] = v; };
  cell(1, 'PA', '199'); cell(2, 'Pace', '25'); cell(3, 'Crossing', '20'); cell(3, 'Club', 'Arsenal FC'); cell(3, 'Club Nation', 'England');
  const twin = [...back.rows[5].cells]; twin[at('ID')] = ''; twin[at('First Name')] = twin[at('First Name')][0] + '.'; back.rows.push({ cells: twin });
  const blank = back.rows[0].cells.map(() => ''), add = o => back.rows.push({ cells: back.rows[0].cells.map((h, i) => o[h] ?? blank[i]) });
  add({ 'First Name': 'Łukasz', 'Second Name': 'Nowy', 'Date Of Birth': '05/06/1999', Nation: 'poland', 'Entry Year': '2016', 'Entry CA': '120', PA: '160', Striker: '', Attacker: '20', Central: '20' });
  const csvOf = rows => '\ufeff' + rows.map(r => r.cells.map(v => `"${v}"`).join(';')).join('\r\n');
  pick = path.join(tmp, 'changed.csv'); fs.writeFileSync(pick, csvOf(back.rows));
  await click('bImport'); await until(open('impBg'));
  assert.deepEqual(await js(`const c = {}; IM.plan.items.forEach(i => { const k = i.kind + (i.like.length ? '+like' : ''); c[k] = (c[k] || 0) + 1; }); return c`), { update: 2, error: 1, same: n - 3, 'new+like': 1, new: 1 });
  assert.equal(await js(`return $('imYes').textContent`), 'Import 3 Players'); await shot('3 import');
  await js(`document.querySelector('#imBody .rv-sec.like input[data-i]').click()`); assert.equal(await js(`return $('imYes').textContent`), 'Import 4 Players');
  await click('imYes'); await until(`!${open('impBg')} && list.length === ${n + 2}`); assert.equal(await js('return sel.size'), 4); assert.equal(await js('return dirty'), true); await shot('4 after import');
  assert.deepEqual(fs.readFileSync(file), original, 'nothing is written before the save');

  // duplicates: the twin is found; keeping one row, undo, redo
  await click('bDups'); await until(open('dupBg')); assert.equal(await js(`return DU.filter(g => g.level === 'likely').length`), 1); await shot('5 duplicates'); await until(`document.querySelector('.dupgrp')`);
  await js(`document.querySelector('.dupgrp [data-a=keep]').click()`); await until(`list.length === ${n + 1}`); assert.equal(await js(`return DU.filter(g => g.level === 'likely').length`), 0); await click('duClose');
  await click('bUndo'); await until(`list.length === ${n + 2}`); await click('bUndo'); await until(`list.length === ${n}`); assert.equal(await js('return dirty'), false, 'everything undone = as saved');
  await click('bRedo'); await until(`list.length === ${n + 2}`); await click('bRedo'); await until(`list.length === ${n + 1}`);
  // "Not The Same" is remembered
  await click('bUndo'); await until(`list.length === ${n + 2}`); await click('bDups'); await until(open('dupBg')); const g0 = await js('return DU.length'); await js(`document.querySelector('.dupgrp [data-a=not]').click()`); await until(`DU.length === ${g0 - 1}`); await click('duForget'); await until(`DU.length === ${g0}`);
  await js(`document.querySelector('.dupgrp [data-a=show]').click()`); await until('view.length === 2'); await click('bReset'); await until(`view.length === ${n + 2}`);

  // delete + undo from the list
  await js(`selectIdx(0, {}); deleteSelected()`); await until(open('modalBg')); await click('mYes'); await until(`list.length === ${n + 1}`); await click('bUndo'); await until(`list.length === ${n + 2}`);

  // save, and the file is one the game takes
  await click('bSave'); await until(open('reviewBg')); await shot('6 review'); await click('rvYes'); await until('!dirty');
  const saved = await js(`const r = CM.parseTsv(new Uint8Array(${JSON.stringify([...fs.readFileSync(file)])})); return { n: r.players.length, bad: r.skipped + r.badBytes + r.badDates, ids: r.players.every((p, i) => p.id === i), pa: r.players.filter(p => p.pa === 199).length }`);
  assert.equal(saved.n, n + 2); assert.equal(saved.bad, 0); assert.ok(saved.ids); assert.ok(saved.pa >= 1); assert.deepEqual(fs.readFileSync(file + '.bak'), original);

  // Greek and back; the player window
  await click('bDups'); await until(open('dupBg')); await js(`setLang('el')`); await until(`/Διπλών/.test(document.querySelector('#dupBg h3').textContent)`); await shot('7 greek duplicates'); await click('duClose'); await shot('8 greek main');
  assert.equal(Menu.getApplicationMenu().items[0].label, '&Αρχείο'); assert.ok(Menu.getApplicationMenu().getMenuItemById('undo').enabled);
  pick = path.join(tmp, 'changed.csv'); await click('bImport'); await until(open('impBg')); await shot('9 greek import'); await click('imNo'); await click('bExport'); await until(open('expBg')); await shot('10 greek export'); await click('exNo');
  await js(`selectIdx(0, {}); editSelected()`); while (BrowserWindow.getAllWindows().length < 2) await wait(50);
  const ed = BrowserWindow.getAllWindows().find(w => w !== win); await wait(700); await shot('11 greek player', ed);
  assert.equal(await js(`return document.querySelector('.ptab').textContent.trim()`, ed), 'Στοιχεία');
  await js(`$('f_pa').value = 188; $('f_pa').dispatchEvent(new Event('input', { bubbles: true })); await save()`, ed); await until('list.some(p => p.pa === 188)');
  await js(`setLang('en')`); await until(`document.querySelector('#bImport').textContent.includes('Import Players')`); await wait(200);
  assert.deepEqual(await js(`const out = []; const w = document.createTreeWalker(document.body, 4); while (w.nextNode()) { const t = w.currentNode; if (/[α-ω]/.test(t.nodeValue) && !t.parentElement.closest('script,style')) out.push(t.nodeValue); } return out`), []);
  await click('bAbout'); await shot('12 about');

  assert.deepEqual(errors.filter(e => !/^ResizeObserver loop/.test(e)), []);     // the browser's note that a list was measured again
  console.log(`UI TEST OK (${n} players, Electron ${process.versions.electron})`);
  fs.rmSync(tmp, { recursive: true, force: true }); app.exit(0);
})().catch(e => { console.error('UI TEST FAILED', e); app.exit(1); });
