/* Import and export of players as a table (CSV / XLSX): the columns, reading CSV text, and the plan of an import.
   Nothing here touches the list: planImport() only says what would happen, the window shows it, applyImport() makes the new list. */
(function (g) {
  'use strict';
  const CM = g.CM, Dup = g.CMDup;

  /* ---- columns ---- */
  // the names of the player window (CM's own names), then the names the table also understands
  const ATT_T = { Vision: 'Creativity', Leadership: 'Influence', Movement: 'Off The Ball', 'Free kicks': 'Set Pieces' };
  const title = s => s.replace(/(^|\s)([a-z])/g, (m, a, b) => a + b.toUpperCase());
  const POS_T = ['Goalkeeper', 'Sweeper', 'Defender', 'Defensive Midfielder', 'Midfielder', 'Attacking Midfielder', 'Attacker', 'Wing Back', 'Right Side', 'Left Side', 'Central', 'Free Role'];
  const POS_A = [['gk'], ['sw'], ['d'], ['dm', 'def midfielder'], ['m'], ['am', 'att midfielder'], ['a', 'st', 'sc', 's', 'striker', 'forward'], ['wb'], ['r', 'right'], ['l', 'left'], ['c', 'centre', 'center', 'central side'], ['f', 'fr']];
  const COLUMNS = [
    { k: 'id', t: 'ID', type: 'num', w: 7, help: 'Row number of the player. Used only to find him again; the program gives new IDs when it saves.' },
    { k: 'entry', t: 'Entry Year', a: ['entry', 'season', 'year'], type: 'num', w: 11, help: 'Start year of the season in which he joins, 2002 to 3000.' },
    { k: 'first', t: 'First Name', a: ['first'], type: 'text', w: 18, help: 'Up to 50 letters.' },
    { k: 'second', t: 'Second Name', a: ['second', 'last name', 'surname'], type: 'text', w: 20, help: 'Up to 50 letters. Second Name or Common Name is needed.' },
    { k: 'common', t: 'Common Name', a: ['common', 'nickname', 'known as'], type: 'text', w: 16, help: 'The name the game shows when it is set.' },
    { k: 'born', t: 'Date Of Birth', a: ['born', 'birth date', 'birthdate', 'dob', 'birthday'], type: 'date', w: 13, help: 'Day / month / year with four digits (21/07/2000), or 2000-07-21.' },
    { k: 'nation', t: 'Nation', a: ['nationality', 'country'], type: 'text', w: 16, help: 'The name of the nation in the game.' },
    { k: 'nation2', t: 'Second Nation', a: ['second nationality', 'nation 2'], type: 'text', w: 16, help: 'Empty for none.' },
    { k: 'club', t: 'Club', a: ['team', 'first club'], type: 'text', w: 26, help: 'Long name of his first club. Empty: a club of his nation.' },
    { k: 'club_nation', t: 'Club Nation', a: ['club country'], type: 'text', w: 16, help: 'The nation of that club.' },
    { k: 'entry_ca', t: 'Entry CA', a: ['ca', 'current ability'], type: 'num', w: 10, help: '1 to 200: his ability on the day he joins.' },
    { k: 'pa', t: 'PA', a: ['potential ability', 'potential'], type: 'num', w: 7, help: '1 to 200.' },
    { k: 'attr_ca', t: 'Attr CA', a: ['attribute ca'], type: 'num', w: 9, help: '1 to 200: the CA the attributes belong to. Without it: Entry CA.' },
    { k: 'max_ca', t: 'Max CA', type: 'num', w: 9, help: '1 to 200, not used by the game. Without it: PA.' },
    ...POS_T.map((t, i) => ({ k: 'pos', i, t, a: POS_A[i], type: 'byte', w: 11, help: i < 8 ? '0 to 20. 15 or more is a natural position, one of the eight has to be above 5.' : i < 11 ? '0 to 20. 15 or more is a natural side.' : '0 to 20.' })),
    ...CM.ATT_L.map((n, i) => ({ k: 'attr', i, t: ATT_T[n] || title(n), a: [n], type: 'byte', w: 11, help: '0 to 20. 0 = unknown, the game fills it in from Attr CA.' })),
    ...CM.MEN_L.map((n, i) => ({ k: 'men', i, t: n, type: 'byte', w: 11, help: '0 to 20. 0 = unknown, the game makes one.' }))
  ];
  // columns that a table may have and an export never writes
  const EXTRA = [
    { k: '_name', t: 'Name', a: ['player', 'player name', 'full name'], type: 'text', help: 'First and Second Name in one cell.' },
    { k: '_postext', t: 'Position', a: ['positions text'], type: 'text', help: 'In short, as the list shows it: GK, D (RC), DM/M (C), AM (L), S (C).' },
    { k: '_pos', t: 'positions', hex: 12 }, { k: '_attr', t: 'attributes', hex: 42 }, { k: '_men', t: 'mental', hex: 8 }
  ];
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, '');
  const BY_NAME = new Map();
  for (const c of [...COLUMNS, ...EXTRA]) for (const n of [c.t, ...(c.a || [])]) if (!BY_NAME.has(norm(n))) BY_NAME.set(norm(n), c);
  // the column names inside real_players.tsv ("entry_ca", "max_ca") come out right through norm()

  /* ---- export ---- */
  const cellOf = (p, c) => c.i === undefined ? p[c.k] : p[c.k][c.i];
  function exportTable(players) {
    return { cols: COLUMNS.map(c => ({ t: c.t, type: c.type, w: c.w, group: c.k === 'pos' ? 'pos' : c.k === 'attr' ? 'attr' : c.k === 'men' ? 'men' : 'main' })),
      rows: players.map(p => COLUMNS.map(c => cellOf(p, c))) };
  }
  const helpTable = () => [...COLUMNS, ...EXTRA.filter(c => c.help)].map(c => [c.t, c.help, [...new Set((c.a || []).map(title))].join(', ')]);
  const dmy = v => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v); return m ? `${m[3]}/${m[2]}/${m[1]}` : v; };
  function toCsv(table, sep) {
    const q = v => { const s = String(v ?? ''); return /["\r\n]/.test(s) || s.includes(sep) ? `"${s.replace(/"/g, '""')}"` : s; };
    return '\ufeff' + [table.cols.map(c => c.t), ...table.rows.map(r => r.map((v, i) => table.cols[i].type === 'date' ? dmy(String(v)) : v))].map(r => r.map(q).join(sep)).join('\r\n') + '\r\n';
  }

  /* ---- reading CSV ---- */
  function decodeText(u8) {          // UTF-8 when it is valid, else what Excel writes as plain "CSV" in Western Windows
    try { return new TextDecoder('utf-8', { fatal: true }).decode(u8); } catch { return CM.bytesToAnsi(u8); }
  }
  function parseCsv(text) {
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
    let sep = null; const sm = /^sep=(.)\r?\n/i.exec(text); if (sm) { sep = sm[1]; text = text.slice(sm[0].length); }
    if (!sep) {
      const first = (/^[^\r\n]*/.exec(text.replace(/"(?:[^"]|"")*"/g, '')) || [''])[0];
      sep = [';', ',', '\t'].map(d => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
    }
    const rows = []; let row = [], cur = '', quoted = false, line = 1, at = 1;
    const end = () => { row.push(cur); rows.push({ line: at, cells: row }); row = []; cur = ''; };
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quoted) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else quoted = false; } else { if (ch === '\n') line++; cur += ch; } continue; }
      if (ch === '"' && cur === '') quoted = true;
      else if (ch === sep) { row.push(cur); cur = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; end(); at = ++line; }
      else cur += ch;
    }
    if (quoted) throw new Error('The CSV file has a quote that never closes.');
    if (cur !== '' || row.length) end();
    return rows;
  }
  /* real_players.tsv itself, as a table: so another list can be brought in with the same preview */
  function tableOfList(u8) {
    const { players, skipped, badBytes } = CM.parseTsv(u8), t = exportTable(players);
    return { rows: [{ line: 2, cells: t.cols.map(c => c.t) }, ...t.rows.map((r, i) => ({ line: i + 3, cells: r.map(String) }))], skipped, badBytes, whole: true };
  }

  /* ---- positions written in short: "D/DM (RC)", "AM RL", "GK", "S C" ---- */
  const ROLE = { GK: 0, G: 0, SW: 1, D: 2, DM: 3, M: 4, AM: 5, A: 6, S: 6, SC: 6, ST: 6, F: 6, FC: 6, WB: 7 };
  function parsePosition(text) {
    const pos = new Array(12).fill(1); let role = false, side = false;
    let s = String(text || '').toUpperCase().trim(); if (!s) return null;
    if (/\(?\bFR\b\)?/.test(s)) { pos[11] = 20; s = s.replace(/\(?\bFR\b\)?/g, ' '); }
    for (const w of s.replace(/[(),/\\\-+]/g, ' ').split(/\s+/).filter(Boolean)) {
      if (w in ROLE) { pos[ROLE[w]] = 20; role = true; if (/^(SC|FC)$/.test(w)) { pos[10] = 20; side = true; } }
      else if (/^[RLC]+$/.test(w)) { for (const c of w) pos[c === 'R' ? 8 : c === 'L' ? 9 : 10] = 20; side = true; }
      else return null;
    }
    if (!role) return null;
    if (pos[0] === 20) return pos.map((_, i) => i === 0 ? 20 : 1);
    if (!side) pos[10] = 20;
    return pos;
  }

  /* ---- letters Windows-1252 does not have: Ł -> L, ć -> c ---- */
  const LETTERS = { Ł: 'L', ł: 'l', Đ: 'D', đ: 'd', ı: 'i', ĸ: 'k', Ŋ: 'N', ŋ: 'n', Ħ: 'H', ħ: 'h', Ŧ: 'T', ŧ: 't', Ə: 'E', ə: 'e', 'ʻ': "'", 'ʼ': "'", '′': "'", '\u00a0': ' ', '\u202f': ' ', '\u2009': ' ', '\u200b': '', '\u200e': '', '\u200f': '' };
  function plainLetters(s) {
    let o = '';
    for (const ch of s.normalize('NFC')) {
      if (CM.isCp1252(ch) && ch !== '\u00a0') { o += ch; continue; }
      if (ch in LETTERS) { o += LETTERS[ch]; continue; }
      const base = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); o += base || ch;
    }
    return o;
  }

  /* ---- the plan of an import ---- */
  class Lookup {      // one name for every way of writing it, as the game compares names (no case, no accents)
    constructor(ctx, list) {
      this.nations = new Map(); this.clubs = new Map(); this.byClub = new Map();
      const add = v => { const f = CM.foldName(v); if (v && !this.nations.has(f)) this.nations.set(f, v); };
      ((g.CMModel && g.CMModel.KNOWN_NATIONS) || []).forEach(add); (ctx.nations || []).forEach(r => { add(r.nation); });
      list.forEach(p => { add(p.nation); add(p.nation2); add(p.club_nation); });
      const club = (name, nation, main) => {
        const k = CM.foldName(name.trim()), kn = `${k}|${CM.foldName(nation)}`; if (!name) return;
        if (!this.clubs.has(kn)) this.clubs.set(kn, main);
        if (!this.byClub.has(k)) this.byClub.set(k, new Map()); this.byClub.get(k).set(CM.foldName(nation), nation);
      };
      (ctx.clubs || []).forEach(c => club(c.club, c.nation, c.club));
      list.forEach(p => club(p.club, p.club_nation, p.club));
      (ctx.clubs || []).forEach(c => c.others.forEach(o => club(o, c.nation, c.club)));
    }
    nation(v) { return this.nations.get(CM.foldName(v)) || v; }
    club(v, nation) { return this.clubs.get(`${CM.foldName(v)}|${CM.foldName(nation)}`) || v; }
    nationOf(club) { const m = this.byClub.get(CM.foldName(club)); return m && m.size === 1 ? [...m.values()][0] : ''; }
  }
  function readHeader(cells) {
    const cols = [], unused = [], seen = new Map();
    cells.forEach((h, i) => {
      const name = String(h || '').trim(); if (!name) return;
      const c = BY_NAME.get(norm(name)); if (!c) { unused.push(name); return; }
      const key = `${c.k}|${c.i ?? ''}`; if (seen.has(key)) throw new Error(`Two columns mean the same: "${seen.get(key)}" and "${name}". Keep one of them.`);
      seen.set(key, name); cols.push({ i, c, name });
    });
    const has = k => cols.some(x => x.c.k === k);
    if (!cols.length || !(has('second') || has('common') || has('_name') || has('id')))
      throw new Error('This table has no column with names of players. The first row must hold the names of the columns, e.g. First Name, Second Name, Date Of Birth, Nation, Entry CA, PA. File > Save Import Template makes a sheet with all of them.');
    return { cols, unused };
  }
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

  /* list: the players of the window. table: { rows: [{ line, cells }] }, the first row that is not empty holds the names of the columns.
     opts: { clear: empty text cells empty the field, attrs: make missing attributes, letters: write letters the game does not have without accent,
             entry: Entry Year for new players without one }, ctx: { clubs, nations } of the files next to real_players.tsv
     -> { items: [{ line, kind: 'new' | 'update' | 'same' | 'error', player, old, diffs, notes, errors, warnings, like }], unused } */
  function planImport(list, table, opts, ctx) {
    opts = { clear: false, attrs: true, letters: true, entry: null, ...opts };
    const rows = table.rows.filter(r => r.cells.some(c => String(c ?? '').trim() !== ''));
    if (!rows.length) throw new Error('The table is empty.');
    const { cols, unused } = readHeader(rows[0].cells), look = new Lookup(ctx || {}, list);
    const index = new Dup.Index(), infos = list.map(Dup.info), byId = new Map(), byName = new Map(), taken = new Map();
    const nameKeys = i => [i.common, i.full].filter(Boolean);
    infos.forEach(i => { index.add(i); byId.set(i.p.id, byId.has(i.p.id) ? null : i); for (const n of nameKeys(i)) byName.set(n, byName.has(n) && byName.get(n) !== i ? null : i); });
    const lineOf = new Map();       // info of a new player -> its line in the table
    const items = [];

    for (const r of rows.slice(1)) {
      const it = { line: r.line, kind: 'error', player: null, old: null, diffs: [], notes: [], errors: [], warnings: [], like: [] };
      items.push(it);
      const v = {}, bytes = { pos: {}, attr: {}, men: {} };
      for (const { i, c } of cols) {
        const raw = String(r.cells[i] ?? '').replace(/[\t\r\n]+/g, ' ').trim();
        if (c.hex) { if (raw) { const len = c.hex; if (raw.length !== len * 2 || !/^[0-9a-f]*$/i.test(raw)) it.errors.push(`${c.t}: ${len * 2} hex digits are needed.`); else CM.hexToArr(raw, len).forEach((x, n) => { bytes[c.k.slice(1)][n] = x; }); } continue; }
        if (raw === '') { if (c.type === 'text' && c.k[0] !== '_') v[c.k] = ''; continue; }
        if (c.type === 'num' || c.type === 'byte') {
          const m = /^(\d{1,6})(?:[.,]0+)?$/.exec(raw);
          if (!m || (c.type === 'byte' && +m[1] > 20)) { it.errors.push(c.type === 'byte' ? `${c.t}: "${raw}" is not a whole number from 0 to 20.` : `${c.t}: "${raw}" is not a whole number.`); continue; }
          if (c.type === 'byte') bytes[c.k][c.i] = +m[1]; else v[c.k] = +m[1];
        } else if (c.type === 'date') {
          const iso = CM.toIsoDate(raw.replace(/[ T]\d{1,2}:\d\d(:\d\d)?.*$/, ''));
          if (!iso) it.errors.push(`${c.t}: "${raw}" is not a date (day / month / year with four digits).`); else v.born = iso;
        } else {
          let s = raw;
          if (opts.letters) { s = plainLetters(raw); if (s !== raw) it.notes.push(`"${raw}" is written "${s}": the game does not have these letters.`); }
          v[c.k] = s;
        }
      }
      if (v._postext) { const p = parsePosition(v._postext); if (!p) it.errors.push(`Position: "${v._postext}" is not understood (write it like GK, D (RC), DM/M (C), AM (L), S (C)).`); else if (!Object.keys(bytes.pos).length) p.forEach((x, n) => { bytes.pos[n] = x; }); }
      if (v._name && !v.second && !v.common) {     // "First Second" in one cell
        const w = v._name.split(' ');
        if (w.length === 1) v.common = w[0]; else { v.first = v.first || w[0]; v.second = w.slice(1).join(' '); }
      }

      /* who is he? 1. the game's own rule (names + birth date), 2. the ID with the same name or birth date, 3. a name that only one player has */
      const me = Dup.info({ first: '', second: '', common: '', nation: '', nation2: '', born: '', ...v, attr: [], men: [] });
      let hit = null;
      const same = [...index.near(me)].filter(x => Dup.samePerson(x, me)), idHit = v.id !== undefined ? byId.get(v.id) : null;
      const named = me.full || me.common;
      if (same.length) hit = same.includes(idHit) ? idHit : same.length === 1 ? same[0] : null;
      if (same.length > 1 && !hit) { it.errors.push(`${same.length} players of the list are this person (${same.map(x => `#${x.p.id}`).join(', ')}). Use Find Duplicates first.`); it.player = sketch(v); continue; }
      if (!hit && idHit && !lineOf.has(idHit) && ((named && nameKeys(me).some(n => nameKeys(idHit).includes(n))) || (me.born && idHit.born && me.born.abs === idHit.born.abs) || (!named && !me.born))) hit = idHit;
      if (!hit && !me.born && named && !it.errors.length) { const n = byName.get(v._name ? Dup.plain(v._name) : me.common || me.full); if (n && !lineOf.has(n)) hit = n; }
      if (hit && taken.has(hit)) { it.errors.push(`The same player as in line ${taken.get(hit)} of this table.`); it.player = sketch(v); continue; }

      const old = hit && !lineOf.has(hit) ? CM.cleanPlayer(hit.p) : null;
      const p = old ? CM.cleanPlayer(old) : { id: 0, entry: 0, first: '', second: '', common: '', born: '', nation: '', nation2: '', club: '', club_nation: '', entry_ca: 0, pa: 0, attr_ca: 0, max_ca: 0,
        pos: new Array(12).fill(0), attr: new Array(42).fill(0), men: new Array(8).fill(0) };
      const texts = ['first', 'second', 'common', 'nation', 'nation2', 'club', 'club_nation'];
      const tidy = {}; for (const k of texts) if (v[k] !== undefined && (v[k] !== '' || !old || opts.clear)) tidy[k] = v[k];
      const swap = (k, to) => { if (to !== tidy[k]) { if (to.trim() !== tidy[k]) it.notes.push(`${CM.LABELS[k]} "${tidy[k]}" is written "${to}".`); tidy[k] = to; } };
      // some clubs of the game end in a space ('CSDC Deportivo Pereira '), and it counts when the game looks for the name
      if (old) for (const k in tidy) if (tidy[k] === String(old[k]).trim()) tidy[k] = old[k];
      const changed = k => !!tidy[k] && (!old || tidy[k] !== old[k]);       // what the list already holds is never rewritten
      for (const k of ['nation', 'nation2', 'club_nation']) if (changed(k)) swap(k, look.nation(tidy[k]));
      if (changed('club')) {
        if (!tidy.club_nation) {
          const n = look.nationOf(tidy.club) || p.club_nation;
          if (n && n !== p.club_nation) { tidy.club_nation = n; it.notes.push(`Club Nation ${n}, from the name of the club.`); }
        }
        swap('club', look.club(tidy.club, tidy.club_nation || p.club_nation));
      }
      Object.assign(p, tidy);
      for (const k of ['entry', 'born', 'entry_ca', 'pa', 'attr_ca', 'max_ca']) if (v[k] !== undefined) p[k] = v[k];
      for (const k of ['pos', 'attr', 'men']) for (const n in bytes[k]) p[k][n] = bytes[k][n];
      if (!old) {
        if (!p.entry && opts.entry) { p.entry = opts.entry; it.notes.push(`Entry Year ${opts.entry}, from the box above.`); }
        if (!p.attr_ca) p.attr_ca = p.entry_ca;
        if (!p.max_ca) p.max_ca = Math.max(p.pa, p.entry_ca);
        if (opts.attrs && !it.errors.length && !Object.keys(bytes.attr).length && !Object.keys(bytes.men).length && p.entry_ca >= 1 && p.entry_ca <= 200 && p.pa >= 1 && p.pa <= 200) {
          const pr = g.CMModel.profileOf(p.pos);
          if (pr.role >= 0) { const made = g.CMModel.generate({ ...pr, ca: p.attr_ca, pa: p.pa, seed: hash(`${p.first}|${p.second}|${p.common}|${p.born}`) }); p.attr = made.attr; p.men = made.men; it.notes.push('Attributes made from his position, CA and PA.'); }
        }
      }
      const chk = CM.playerProblems(p);
      it.errors.push(...chk.errors.map(e => e[1])); it.warnings = chk.warnings.map(w => w[1]);
      it.player = p; it.old = old; it.uid = hit && old ? hit.p._uid : null;
      if (old) { it.diffs = CM.diffPlayers(old, p); taken.set(hit, r.line); }
      it.kind = it.errors.length ? 'error' : !old ? 'new' : it.diffs.length ? 'update' : 'same';
      if (it.kind === 'new') {
        const full = Dup.info(p);
        for (const x of index.near(full)) { const lv = Dup.grade(x, full); if (lv === 'certain' || lv === 'likely') it.like.push({ level: lv, player: x.p, line: lineOf.get(x) }); }
        index.add(full); lineOf.set(full, r.line); taken.set(full, r.line);
      }
    }
    return { items, unused };
    function sketch(v) { return { id: v.id ?? 0, entry: v.entry ?? '?', first: v.first || '', second: v.second || '', common: v.common || '', born: v.born || '', nation: v.nation || '', club: v.club || '', entry_ca: v.entry_ca ?? '?', pa: v.pa ?? '?' }; }
  }
  /* the new list: the chosen updates in the place of the old rows, the chosen new players at the end. The old player objects stay as they are */
  function applyImport(list, items, newUid) {
    const up = new Map(items.filter(i => i.kind === 'update').map(i => [i.uid, i])), out = [], touched = [];
    for (const p of list) { const it = up.get(p._uid); if (!it) { out.push(p); continue; } const n = { ...CM.cleanPlayer(it.player), id: p.id, _uid: p._uid }; out.push(n); touched.push(n._uid); }
    let id = list.reduce((m, p) => Math.max(m, p.id), -1);
    for (const it of items) if (it.kind === 'new') { const n = { ...CM.cleanPlayer(it.player), id: ++id, _uid: newUid() }; out.push(n); touched.push(n._uid); }
    return { list: out, touched };
  }
  g.CMTransfer = { COLUMNS, EXTRA, exportTable, helpTable, toCsv, decodeText, parseCsv, tableOfList, parsePosition, plainLetters, planImport, applyImport };
})(typeof window === 'undefined' ? globalThis : window);
