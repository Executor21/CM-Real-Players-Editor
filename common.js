/* Shared data model, constants and TSV codec (used by both windows) */
(function (g) {
  const POS_L = ["Goalkeeper","Sweeper","Defender","Def Midfielder","Midfielder","Att Midfielder","Attacker","Wing back","Right side","Left side","Central","Free role"];
  const POS_S = ["GK","SW","D","DM","M","AM","A","WB","R","L","C","F"];
  const MEN_L = ["Adaptability","Ambition","Determination","Loyalty","Pressure","Professionalism","Sportsmanship","Temperament"];
  const ATT_L = [
    "Acceleration","Aggression","Agility","Anticipation","Balance","Bravery","Consistency","Corners","Crossing","Decisions","Dirtiness","Dribbling","Finishing","Flair",
    "Free kicks","Handling","Heading","Important matches","Injury proneness","Jumping","Leadership","Left foot","Long shots","Marking","Movement","Natural fitness","One on ones","Pace",
    "Passing","Penalties","Positioning","Reflexes","Right foot","Stamina","Strength","Tackling","Teamwork","Technique","Throw ins","Versatility","Vision","Work rate"
  ];
  // Visual grouping only – the index order stored in the file is untouched.
  const ATT_GROUPS = [
    ["Technical", ["Corners","Crossing","Dribbling","Finishing","Flair","Free kicks","Heading","Long shots","Marking","Passing","Penalties","Tackling","Technique","Throw ins"]],
    ["Mental", ["Aggression","Anticipation","Bravery","Consistency","Decisions","Dirtiness","Important matches","Leadership","Movement","Positioning","Teamwork","Vision","Work rate"]],
    ["Physical", ["Acceleration","Agility","Balance","Injury proneness","Jumping","Natural fitness","Pace","Stamina","Strength"]],
    ["Goalkeeping", ["Handling","One on ones","Reflexes"]],
    ["Other", ["Left foot","Right foot","Versatility"]]
  ];
  const ATT_IDX = Object.fromEntries(ATT_L.map((n, i) => [n, i]));
  const FIELDS = ['id','entry','first','second','common','born','nation','nation2','club','club_nation','entry_ca','pa','attr_ca','max_ca'];

  /* ---- ANSI (Windows-1252) codec ---- */
  const EXT = {0x80:0x20AC,0x82:0x201A,0x83:0x0192,0x84:0x201E,0x85:0x2026,0x86:0x2020,0x87:0x2021,0x88:0x02C6,0x89:0x2030,0x8A:0x0160,0x8B:0x2039,0x8C:0x0152,0x8E:0x017D,
    0x91:0x2018,0x92:0x2019,0x93:0x201C,0x94:0x201D,0x95:0x2022,0x96:0x2013,0x97:0x2014,0x98:0x02DC,0x99:0x2122,0x9A:0x0161,0x9B:0x203A,0x9C:0x0153,0x9E:0x017E,0x9F:0x0178};
  const REV = {};
  for (let b = 0; b < 256; b++) REV[(b >= 0x80 && b <= 0x9F) ? (EXT[b] || b) : b] = b;
  function bytesToAnsi(u8) {
    let s = '';
    for (let i = 0; i < u8.length; i++) { const b = u8[i]; s += String.fromCharCode((b >= 0x80 && b <= 0x9F) ? (EXT[b] || b) : b); }
    return s;
  }
  function ansiToBytes(str) {
    const out = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) { const v = REV[str.charCodeAt(i)]; out[i] = v !== undefined ? v : 0x3f; }
    return out;
  }

  function hexToArr(hex, len) {
    const c = (hex || '').trim(), r = [];
    for (let i = 0; i < len; i++) { const v = parseInt(c.substr(i * 2, 2), 16); r.push(isNaN(v) ? 0 : Math.max(0, Math.min(20, v))); }
    return r;
  }
  /* the same bytes the game reads: 0-20, lower case hex, exact length. false = the editor has to change them */
  function hexIsClean(hex, len) { return hex.length === len * 2 && /^[0-9a-f]*$/.test(hex) && !/[2-9a-f][0-9a-f]|1[5-9a-f]/.test(hex.replace(/(..)/g, '$1 ')); }
  const arrToHex = a => a.map(v => Math.max(0, Math.min(20, parseInt(v, 10) || 0)).toString(16).padStart(2, '0')).join('');

  /* ---- numbers: only fall back to the default when the value is missing / not a number (0 stays 0) ---- */
  function intOr(v, d) { const n = parseInt(String(v ?? '').trim(), 10); return Number.isNaN(n) ? d : n; }

  /* ---- dates: file keeps YYYY-MM-DD (what the game reads), the UI shows DD-MM-YYYY ---- */
  function validYMD(y, m, d) {
    if (!(y >= 1900 && y <= 2100 && m >= 1 && m <= 12 && d >= 1)) return false;
    return d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
  }
  const pad2 = n => String(n).padStart(2, '0');
  // Accepts DD-MM-YYYY, DD/MM/YYYY, DD.MM.YYYY and YYYY-MM-DD. Returns 'YYYY-MM-DD' or null if not a real date.
  function toIsoDate(s) {
    const t = String(s ?? '').trim(); let m, y, mo, d;
    if ((m = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else if ((m = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/))) { d = +m[1]; mo = +m[2]; y = +m[3]; }
    else return null;
    return validYMD(y, mo, d) ? `${y}-${pad2(mo)}-${pad2(d)}` : null;
  }
  // 'YYYY-MM-DD' -> 'DD-MM-YYYY' (anything unrecognised is shown as-is)
  function dispDate(s) {
    const iso = toIsoDate(s); if (!iso) return String(s ?? '');
    const [y, mo, d] = iso.split('-'); return `${d}-${mo}-${y}`;
  }

  const FILE_VERSION = 1;
  function parseTsv(u8) {
    const lines = bytesToAnsi(u8).replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter(x => x.length > 0);
    const players = []; let skipped = 0, badDates = 0, badBytes = 0, version = null;
    for (const line of lines) {
      if (line.startsWith('#bosman-real-players')) { version = intOr(line.split('\t')[1], null); continue; }
      if (line.startsWith('id\tentry\t')) continue;
      const c = line.split('\t');
      if (c.length !== 17) { skipped++; continue; }
      const iso = toIsoDate(c[5]); if (!iso) badDates++;
      if (!hexIsClean(c[14], 12) || !hexIsClean(c[15], 42) || !hexIsClean(c[16], 8)) badBytes++;
      players.push({
        id: intOr(c[0], 0), entry: intOr(c[1], 0),
        first: c[2], second: c[3], common: c[4], born: iso || c[5], nation: c[6], nation2: c[7], club: c[8], club_nation: c[9],
        entry_ca: intOr(c[10], 0), pa: intOr(c[11], 0), attr_ca: intOr(c[12], 0), max_ca: intOr(c[13], 0),
        pos: hexToArr(c[14], 12), attr: hexToArr(c[15], 42), men: hexToArr(c[16], 8)
      });
    }
    return { players, skipped, badDates, badBytes, version };
  }
  function buildTsv(list) {
    const h1 = `#bosman-real-players\t${FILE_VERSION}\t${list.length}`;
    const h2 = 'id\tentry\tfirst\tsecond\tcommon\tborn\tnation\tnation2\tclub\tclub_nation\tentry_ca\tpa\tattr_ca\tmax_ca\tpositions\tattributes\tmental';
    const body = list.map(p => [p.id, p.entry, p.first, p.second, p.common, p.born, p.nation, p.nation2, p.club, p.club_nation,
      p.entry_ca, p.pa, p.attr_ca, p.max_ca, arrToHex(p.pos), arrToHex(p.attr), arrToHex(p.men)].join('\t'));
    return ansiToBytes([h1, h2, ...body].join('\n') + '\n');
  }

  /* ---- the rules of the game's loader (Bosman Edition real_players_rule.c, real_players_parse) ----
     One row that breaks them makes the game reject the WHOLE file, so the editor never writes such a row. */
  const LABELS = { id: 'ID', entry: 'Entry Year', first: 'First Name', second: 'Second Name', common: 'Common Name', born: 'Date of Birth',
    nation: 'Nation', nation2: 'Second Nation', club: 'Club', club_nation: 'Club Nation', entry_ca: 'Entry CA', pa: 'PA', attr_ca: 'Attr CA', max_ca: 'Max CA' };
  const NAME_MAX = 50;
  /* The game compares names as Bosman real_players_rule.c fold() does: no case, no accents (code page 1252) */
  const FOLD_HIGH = 'aaaaaaaceeeeiiiidnooooo*ouuuuypsaaaaaaaceeeeiiiidnooooo*ouuuuypy';
  function foldName(v) {
    let o = '';
    for (const ch of String(v)) {
      const b = REV[ch.charCodeAt(0)];
      if (b === undefined) { o += ch.toLowerCase(); continue; }
      o += b >= 0xc0 ? FOLD_HIGH[b - 0xc0] : (b === 0x8a || b === 0x9a) ? 's' : (b === 0x8e || b === 0x9e) ? 'z' : b === 0x9f ? 'y'
         : String.fromCharCode(b >= 65 && b <= 90 ? b + 32 : b);
    }
    return o;
  }
  /* real_player_nations.tsv: "#bosman-real-player-nations\t1\t<count>", "nation\tother_name", then the rows. null if not that file */
  function parseNations(u8) {
    const lines = bytesToAnsi(u8).replace(/\r/g, '').split('\n');
    if (!/^#bosman-real-player-nations\t/.test(lines[0] || '') || lines[1] !== 'nation\tother_name') return null;
    const n = parseInt(lines[0].split('\t')[2], 10), out = [];
    for (let i = 2; i < lines.length && out.length < n; i++) {
      const c = lines[i].split('\t'); if (c.length !== 2) return null;
      out.push({ nation: c[0], other: c[1] });
    }
    return out.length === n ? out : null;
  }
  /* real_player_clubs.tsv: "#bosman-real-player-clubs\t1\t<count>", "club\tclub_nation\tother_names" ("|" between them). null if not that file */
  function parseClubs(u8) {
    const lines = bytesToAnsi(u8).replace(/\r/g, '').split('\n');
    if (!/^#bosman-real-player-clubs\t/.test(lines[0] || '') || lines[1] !== 'club\tclub_nation\tother_names') return null;
    const n = parseInt(lines[0].split('\t')[2], 10), out = [];
    for (let i = 2; i < lines.length && out.length < n; i++) {
      const c = lines[i].split('\t'); if (c.length !== 3) return null;
      out.push({ club: c[0], nation: c[1], others: c[2].split('|').filter(Boolean) });
    }
    return out.length === n ? out : null;
  }
  let extraNations = [];            // rows of the real_player_nations.tsv next to the opened file
  function setExtraNations(rows) { extraNations = Array.isArray(rows) ? rows : []; }
  function knownNation(v) {
    const f = foldName(v), known = (g.CMModel && g.CMModel.KNOWN_NATIONS) || [];
    return known.some(x => foldName(x) === f) || extraNations.some(r => foldName(r.nation) === f || foldName(r.other) === f);
  }

  const okInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  function playerProblems(p) {
    const errors = [], warnings = [];
    if (!String(p.second || '').trim() && !String(p.common || '').trim())
      errors.push(['second', 'Needs a Second Name or a Common Name (a First Name alone is rejected by the game).']);
    for (const k of ['first', 'second', 'common', 'nation', 'nation2', 'club', 'club_nation']) {
      const v = String(p[k] || '');
      if (v.length > NAME_MAX) errors.push([k, `${LABELS[k]} is longer than ${NAME_MAX} characters.`]);
      // the file is Windows-1252: a letter it does not have would be saved as "?" and the game would not find the name
      const bad = [...new Set(Array.from(v).filter(ch => REV[ch.charCodeAt(0)] === undefined || ch.length > 1))];
      if (bad.length) errors.push([k, `${LABELS[k]} has letters the game does not have (${bad.join(' ')}) - write them without the accent (e.g. L for Ł, c for ć).`]);
      if (/[\t\r\n"]/.test(v)) errors.push([k, `${LABELS[k]} cannot hold a tab, a line break or a quote.`]);
    }
    if (!okInt(p.entry, 2002, 3000)) errors.push(['entry', 'Entry Year must be between 2002 and 3000.']);
    if (!toIsoDate(p.born)) errors.push(['born', 'Date of Birth must be a real date (DD-MM-YYYY), year 1900–2100.']);
    for (const k of ['entry_ca', 'pa', 'attr_ca', 'max_ca'])
      if (!okInt(p[k], 1, 200)) errors.push([k, `${LABELS[k]} must be a whole number from 1 to 200.`]);
    // Not rejected by the parser, but the game skips or breaks such a player – so they block him too
    if (!String(p.nation || '').trim()) errors.push(['nation', 'Needs a Nation – the game skips a player whose nation it cannot find (he never joins).']);
    if (!(p.pos || []).slice(0, 8).some(v => v > 5)) errors.push(['pos', 'Needs a position (GK…WB) above 5 – otherwise he joins with no position.']);
    if (okInt(p.entry_ca, 1, 200) && okInt(p.pa, 1, 200) && p.entry_ca > p.pa)
      warnings.push(['entry_ca', `Entry CA is above PA – the game starts him at ${p.pa} (his PA).`]);
    const known = g.CMModel && g.CMModel.KNOWN_NATIONS;
    if (known) for (const k of ['nation', 'nation2', 'club_nation']) {
      const v = String(p[k] || '').trim();
      if (!v) continue;
      if (!knownNation(v)) warnings.push([k, `${LABELS[k]} "${v}" is not used by any player of the 0.8.0 list` +
        (extraNations.length ? ' nor named in real_player_nations.tsv' : '') + ' – check the spelling (the game must know it).']);
    }
    if (String(p.club || '').trim() && !String(p.club_nation || '').trim())
      warnings.push(['club_nation', 'Club has no Club Nation – the game matches the club by both, so he will go to a club of his nation.']);
    return { errors, warnings };
  }

  /* ---- what differs between two versions of a player: [[label, old, new], …] (the ID is left out) ---- */
  function cleanPlayer(p) {
    const o = {}; FIELDS.forEach(k => o[k] = p[k]);
    o.pos = [...p.pos]; o.attr = [...p.attr]; o.men = [...p.men]; return o;
  }
  function diffPlayers(old, cur) {
    const diffs = [];
    FIELDS.forEach(k => { if (k !== 'id' && String(old[k]) !== String(cur[k])) diffs.push(k === 'born' ? [LABELS[k], dispDate(old[k]), dispDate(cur[k])] : [LABELS[k], old[k], cur[k]]); });
    [['pos', 'Position', POS_L], ['attr', 'Attribute', ATT_L], ['men', 'Mental', MEN_L]].forEach(([key, lbl, names]) =>
      old[key].forEach((v, i) => { if (v !== cur[key][i]) diffs.push([`${lbl} · ${names[i]}`, v, cur[key][i]]); }));
    return diffs;
  }

  /* ---- theme: shared by all windows (localStorage is shared, the 'storage' event updates the other windows) ---- */
  const THEMES = ['dark', 'light'];   // the colours of CM Database Tool
  function getTheme() { try { const t = localStorage.getItem('rpe-theme'); return THEMES.includes(t) ? t : 'dark'; } catch { return 'dark'; } }
  function applyTheme(t) { document.documentElement.dataset.theme = t; }
  function setTheme(t) { t = THEMES.includes(t) ? t : 'dark'; try { localStorage.setItem('rpe-theme', t); } catch {} applyTheme(t); if (g.api && g.api.setTheme) g.api.setTheme(t); }
  applyTheme(getTheme());
  g.addEventListener('storage', e => { if (e.key === 'rpe-theme') applyTheme(getTheme()); });

  /* ---- helpers ---- */
  const isGK = p => p.pos[0] >= 15;
  function dispName(p) {
    const full = `${p.first || ''} ${p.second || ''}`.trim();
    return p.common || full || '(unnamed)';
  }
  function fullName(p) { return `${p.first || ''} ${p.second || ''}`.trim(); }
  function initials(p) {
    const n = (p.common || `${p.first} ${p.second}`).trim().split(/\s+/);
    return ((n[0] || '?')[0] + (n.length > 1 ? n[n.length - 1][0] : '')).toUpperCase();
  }
  function posSummary(p) {
    if (isGK(p)) return 'GK';
    let roles = [];
    for (let i = 1; i <= 7; i++) if (p.pos[i] >= 15) roles.push(POS_S[i]);
    if (!roles.length) {
      let best = 1; for (let i = 2; i <= 7; i++) if (p.pos[i] > p.pos[best]) best = i;
      if (p.pos[best] > 0) roles.push(POS_S[best]);
    }
    let s = roles.join('/');
    const sides = [8, 9, 10].filter(i => p.pos[i] >= 15).map(i => POS_S[i]).join('');
    if (sides) s += ` (${sides})`;
    return s || '-';
  }
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  g.CM = { POS_L, POS_S, MEN_L, ATT_L, ATT_GROUPS, ATT_IDX, FIELDS, FILE_VERSION, bytesToAnsi, ansiToBytes, hexToArr, arrToHex,
           parseTsv, buildTsv, LABELS, foldName, parseNations, parseClubs, setExtraNations, cleanPlayer, diffPlayers, hexIsClean, isCp1252: ch => ch.length === 1 && REV[ch.charCodeAt(0)] !== undefined, getTheme, setTheme, NAME_MAX, playerProblems, isGK, dispName, fullName, initials, posSummary, esc, intOr, toIsoDate, dispDate };
})(window);
