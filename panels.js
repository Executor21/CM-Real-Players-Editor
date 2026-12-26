/* The three windows of the main window that work on many players: Import Players, Export Players, Find Duplicates */
'use strict';
const { planImport, applyImport, exportTable, helpTable, toCsv, decodeText, parseCsv, tableOfList } = CMTransfer;
const nodeOf = h => { const t = document.createElement('template'); t.innerHTML = h; return t.content.firstElementChild; };
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const lineHtml = p => `<span class="nm notr">${esc(CM.dispName(p))}</span><span class="sub notr">${esc([CM.dispDate(p.born), p.nation, p.club].filter(Boolean).join(' · '))} · ${p.entry} · CA ${p.entry_ca} / PA ${p.pa}</span>`;

/* ---------- import ---------- */
let IM = null;      // { table, name, plan, opened, off/on in item.on }
async function importPlayers(path) {
  if (document.querySelector('.modal-bg.show')) return;
  const r = path ? await api.readTable(path) : await api.openTable(); if (!r) return;
  if (r.error) { setStatus(`Could not read ${r.name}: ${r.error}`, true); return; }
  try {
    let table = r;
    if (r.kind === 'text') table = /^\ufeff?#bosman-real-players\t/.test(decodeText(r.data.subarray(0, 64))) ? tableOfList(r.data) : { rows: parseCsv(decodeText(r.data)) };
    IM = { table, name: r.name, opened: new Set() };
    if (table.whole) $('imClear').checked = true;      // a whole list: an empty field there is really empty
    else $('imClear').checked = false;
    $('impBg').classList.add('show');      // shown first: a long list measures its rows
    makePlan();
  } catch (e) { IM = null; $('impBg').classList.remove('show'); setStatus(`Could not read ${r.name}: ${e.message}`, true); confirmBox('This Table Cannot Be Imported', e.message, 'OK', true); return; }
  $('imBody').scrollTop = 0; $('imYes').focus();
}
function makePlan() {
  const y = parseInt($('imEntry').value, 10);
  IM.plan = planImport(list, IM.table, { attrs: $('imAttrs').checked, letters: $('imLetters').checked, clear: $('imClear').checked, entry: y >= 2002 && y <= 3000 ? y : null }, { clubs: extraClubs, nations: extraNations });
  IM.plan.items.forEach(i => { i.on = i.kind === 'update' || (i.kind === 'new' && !i.like.length); });
  IM.opened.clear(); drawPlan();
}
function drawPlan() {
  const items = IM.plan.items, of = k => items.filter(i => i.kind === k), body = $('imBody'); body.replaceChildren();
  const fresh = of('new').filter(i => !i.like.length), like = of('new').filter(i => i.like.length), up = of('update'), bad = of('error'), same = of('same');
  $('imSub').textContent = `${IM.name}: ${plural(items.length, 'line', 'lines')}. Choose what comes into the list.`;
  $('imChips').innerHTML = (fresh.length ? `<span class="chip add">＋ ${fresh.length} new</span>` : '') + (up.length ? `<span class="chip info">✎ ${up.length} updated</span>` : '') +
    (like.length ? `<span class="chip mod">👥 ${like.length} possibly in the list already</span>` : '') + (bad.length ? `<span class="chip err">⚠ ${bad.length} with problems</span>` : '') +
    (same.length ? `<span class="chip" style="border-color:var(--line)">= ${same.length} unchanged</span>` : '');
  const lost = IM.table.skipped || 0;
  $('imUnused').hidden = !IM.plan.unused.length && !lost;
  $('imUnused').textContent = [IM.plan.unused.length ? `Columns that are not used: ${IM.plan.unused.join(', ')}` : '', lost ? `${plural(lost, 'line', 'lines')} could not be read` : ''].filter(Boolean).join(' · ');
  const why = (cls, list) => list.map(t => `<div class="why ${cls}">${cls === 'e' || cls === 'w' ? '⚠ ' : ''}<span>${esc(t)}</span></div>`).join('');
  const show = x => (x === '' || x == null) ? '<i>(empty)</i>' : esc(x);
  const row = i => {
    const it = items[i], tick = it.kind === 'new' || it.kind === 'update' ? `<input type="checkbox" data-i="${i}"${it.on ? ' checked' : ''}>` : '';
    const head = `${tick}${it.player ? lineHtml(it.player) : ''}<span class="cnt">Line ${it.line}</span>`;
    const more = why('e', it.errors) + why('w', it.warnings) + why('w', it.like.map(l => `${l.level === 'certain' ? 'The same player' : 'Very like'}: ${CM.dispName(l.player)}, ${CM.dispDate(l.player.born)}, ${l.line ? 'line ' + l.line + ' of this table' : 'ID ' + l.player.id}`)) + why('', it.notes);
    if (it.kind !== 'update') return nodeOf(`<div class="rv-item"><div class="sum">${head}</div>${more}</div>`);
    return nodeOf(`<details class="rv-item" data-i="${i}"${IM.opened.has(i) ? ' open' : ''}><summary>${head.replace('<span class="cnt">', `<span class="cnt">${plural(it.diffs.length, 'Change', 'Changes')} · `)}</summary>` +
      `<div class="rv-diffs">${it.diffs.map(([k, o, n]) => `<span class="k">${esc(k)}</span><span class="notr"><span class="o">${show(o)}</span><span class="arrow">→</span><span class="n">${show(n)}</span></span>`).join('')}</div>${more}</details>`);
  };
  const section = (cls, title, group, pick) => {
    if (!group.length) return;
    const idx = group.map(x => place.get(x)), sec = nodeOf(`<div class="rv-sec ${cls}"><h4><span>${title}</span> (${group.length})${pick ? '<span class="pick"><button data-all="1">All</button><button data-all="">None</button></span>' : ''}</h4><div></div></div>`);
    body.append(sec);
    const ll = longList(sec.lastElementChild, { total: idx.length, scroller: body, row: n => row(idx[n]) });
    sec.querySelectorAll('[data-all]').forEach(b => { b.onclick = () => { group.forEach(x => { x.on = !!b.dataset.all; }); sec.querySelectorAll('input[data-i]').forEach(c => { c.checked = !!b.dataset.all; }); countOn(); }; });
    return ll;
  };
  const place = new Map(items.map((x, i) => [x, i]));       // of every item, once

  section('err', '⚠ With Problems, Not Imported', bad);
  section('like', '👥 Possibly In The List Already', like, true);
  section('add', '＋ New Players', fresh, true);
  section('mod imp', '✎ Updated Players', up, true);
  if (!body.children.length) body.innerHTML = '<div class="rv-more">Every player of this table is already in the list, with the same values.</div>';
  longListDraw(); countOn();
}
function countOn() { const n = IM.plan.items.filter(i => i.on).length; $('imYes').disabled = !n; $('imYes').textContent = `Import ${plural(n, 'player', 'players')}`; }
$('imBody').addEventListener('change', e => { if (e.target.matches('input[data-i]')) { IM.plan.items[+e.target.dataset.i].on = e.target.checked; countOn(); } });
$('imBody').addEventListener('click', e => {
  if (e.target.matches('input')) return;
  const d = e.target.closest('summary')?.parentElement; if (d) { const i = +d.dataset.i; if (d.open) IM.opened.delete(i); else IM.opened.add(i); }
});
for (const id of ['imAttrs', 'imLetters', 'imClear', 'imEntry']) $(id).addEventListener('change', () => { if (IM) makePlan(); });
const closeImport = () => { $('impBg').classList.remove('show'); $('imBody').replaceChildren(); IM = null; };
$('imNo').onclick = closeImport;
$('imYes').onclick = async () => {
  const chosen = IM.plan.items.filter(i => i.on); if (!chosen.length || !await closeEditorsFirst()) return;
  const r = applyImport(list, chosen, () => 'p' + (++uidN)), added = chosen.filter(i => i.kind === 'new').length;
  closeImport(); $('bReset').click();
  replaceList(r.list, 'Import Players', r.touched);
  const at = view.findIndex(p => sel.has(p._uid)); if (at >= 0) { anchor = cursor = at; ensureVisible(at); renderRows(); }
  setStatus(`Imported: ${added} new, ${chosen.length - added} updated. They are selected in the list.`);
};

/* ---------- export ---------- */
function exportPlayers() {
  if (!list.length || document.querySelector('.modal-bg.show')) return;
  $('exAll').textContent = `All (${list.length})`; $('exShown').textContent = `Shown By The Filters (${view.length})`; $('exSel').textContent = `Selected (${sel.size})`;
  const pick = (v, on) => { const i = document.querySelector(`input[name=exw][value=${v}]`); i.disabled = !on; return i; };
  pick('shown', view.length); pick('sel', sel.size);
  pick(sel.size > 1 ? 'sel' : view.length < list.length && view.length ? 'shown' : 'all', true).checked = true;
  $('expBg').classList.add('show'); $('exYes').focus();
}
$('exNo').onclick = () => $('expBg').classList.remove('show');
$('exYes').onclick = async () => {
  const what = document.querySelector('input[name=exw]:checked').value, format = document.querySelector('input[name=exf]:checked').value;
  const players = what === 'all' ? list : what === 'shown' ? view : selectedPlayers();
  $('expBg').classList.remove('show');
  await saveTable(players.map(cleanPlayer), format, 'Export Players', 'Real Players', n => `Exported ${plural(players.length, 'player', 'players')} to ${n}.`);
};
$('exSep').onchange = () => { document.querySelector('input[name=exf][value=csv]').checked = true; };
async function saveTable(players, format, title, name, done) {
  const table = exportTable(players);
  const r = await api.saveTable({ name, title, format, table: format === 'xlsx' ? table : null, help: helpTable(), text: format === 'csv' ? toCsv(table, $('exSep').value) : null });
  if (!r) return; if (r.error) return setStatus('Could not save: ' + r.error, true);
  setStatus(done(r.path));
}
const saveTemplate = () => saveTable([], 'xlsx', 'Save Import Template', 'Real Players Template', n => `Template saved to ${n}. The second sheet says what goes in each column.`);

/* ---------- duplicates ---------- */
const NOT_SAME = 'rpe-not-same';
function readNotSame() { try { const a = JSON.parse(localStorage.getItem(NOT_SAME)); return new Set(Array.isArray(a) ? a : []); } catch { return new Set(); } }
function writeNotSame(s) { try { localStorage.setItem(NOT_SAME, JSON.stringify([...s])); } catch {} }
const LEVEL_TEXT = { certain: ['Certain', 'rem'], likely: ['Likely', 'mod'], possible: ['Possible', 'info'] };
const LEVEL_WHY = { certain: 'The game takes them for one person: same names and birth date.', likely: 'Names and birth dates that nearly agree.', possible: 'Same birth date and a similar name. Twins are found here too.' };
let DU = null;
function findDups() {
  if (!list.length || document.querySelector('.modal-bg.show')) return;
  $('dupBg').classList.add('show'); drawDups(); $('duBody').scrollTop = 0; $('duClose').focus();     // shown first: a long list measures its rows
}
function drawDups() {
  const groups = DU = CMDup.findDuplicates(list, readNotSame()), body = $('duBody'), top = body.scrollTop; body.replaceChildren();
  const n = lv => groups.filter(g => g.level === lv).length;
  $('duSub').textContent = groups.length ? `${plural(groups.length, 'group', 'groups')} among ${list.length} players. Choose the row that stays in each group.` : `No duplicates among ${list.length} players.`;
  $('duChips').innerHTML = CMDup.LEVELS.filter(n).map(lv => `<span class="chip ${LEVEL_TEXT[lv][1]}" title="${esc(LEVEL_WHY[lv])}"><span>${LEVEL_TEXT[lv][0]}</span> ${n(lv)}</span>`).join('');
  $('duAll').disabled = !n('certain'); $('duForget').disabled = !readNotSame().size;
  if (!groups.length) { body.innerHTML = '<div class="rv-more">Nothing to do here.</div>'; return; }
  const box = document.createElement('div'); body.append(box);
  const COL = [['First Name', p => p.first], ['Second Name', p => p.second], ['Common Name', p => p.common], ['Born', p => CM.dispDate(p.born)], ['Nation', p => p.nation], ['Club', p => p.club], ['Entry', p => p.entry], ['Position', p => CM.posSummary(p)], ['CA', p => p.entry_ca], ['PA', p => p.pa], ['Attributes', p => `${p.attr.filter(v => v > 0).length} / 42`]];
  longList(box, { total: groups.length, scroller: body, row: i => {
    const g = groups[i], differs = COL.map(([, f]) => new Set(g.players.map(p => String(f(p)))).size > 1);
    return nodeOf(`<div class="dupgrp" data-g="${i}"><div class="top"><span class="chip ${LEVEL_TEXT[g.level][1]}">${LEVEL_TEXT[g.level][0]}</span><span class="sp">${esc(LEVEL_WHY[g.level])}</span>` +
      `<button class="sm" data-a="show">Show In List</button><button class="sm" data-a="not">Not The Same</button><button class="sm red" data-a="keep">Keep Only The Chosen</button></div>` +
      `<table><thead><tr><th>Stays</th><th>ID</th>${COL.map(c => `<th>${c[0]}</th>`).join('')}</tr></thead><tbody>${g.players.map((p, k) =>
        `<tr class="notr${k === g.keep ? ' kept' : ''}" data-k="${k}"><td><input type="radio" name="dg${i}"${k === g.keep ? ' checked' : ''}></td><td>${p.id}</td>${COL.map((c, x) => `<td class="${differs[x] ? 'df' : ''}">${esc(c[1](p))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
  } });
  longListDraw(); body.scrollTop = top;
}
async function dropPlayers(gone, label) {
  if (!gone.size || !await closeEditorsFirst()) return false;
  replaceList(list.filter(p => !gone.has(p._uid)), label);
  setStatus(`Deleted ${plural(gone.size, 'duplicate', 'duplicates')}.`); return true;
}
$('duBody').addEventListener('click', async e => {
  const el = e.target.closest('.dupgrp'); if (!el) return;
  const g = DU[+el.dataset.g], tr = e.target.closest('tr[data-k]'), a = e.target.closest('[data-a]')?.dataset.a;
  if (tr) { g.keep = +tr.dataset.k; el.querySelectorAll('tr[data-k]').forEach(t => { const on = +t.dataset.k === g.keep; t.classList.toggle('kept', on); t.querySelector('input').checked = on; }); return; }
  if (a === 'keep') { if (await dropPlayers(new Set(g.players.filter((_, k) => k !== g.keep).map(p => p._uid)), 'Delete Duplicates')) drawDups(); }
  else if (a === 'not') {
    const s = readNotSame(); g.players.forEach((p, i) => g.players.slice(i + 1).forEach(q => s.add(CMDup.pairKey(p, q)))); writeNotSame(s); drawDups();
  } else if (a === 'show') {
    $('dupBg').classList.remove('show'); $('bReset').click(); F.uids = new Set(g.players.map(p => p._uid)); refresh(); $('grid').focus();
    setStatus('Showing the players of one group. Reset Filters shows everybody again.');
  }
});
$('duAll').onclick = async () => {
  const gone = new Set(); DU.filter(g => g.level === 'certain').forEach(g => g.players.forEach((p, k) => { if (k !== g.keep) gone.add(p._uid); }));
  const ok = await confirmBox('Delete All Certain Duplicates?', `${plural(gone.size, 'player', 'players')} will be removed. In each group the chosen row stays: the fuller one, unless you chose another. Undo (Ctrl+Z) brings them back.`, 'Delete');
  if (ok && await dropPlayers(gone, 'Delete Duplicates')) drawDups();
};
$('duForget').onclick = () => { writeNotSame(new Set()); drawDups(); };
$('duClose').onclick = () => { $('dupBg').classList.remove('show'); DU = null; };
