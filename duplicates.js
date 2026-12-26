/* Same player twice in the list. Three grades:
   certain   the game itself takes the two rows for one person (Bosman real_players_rule.c, real_same_person):
             same birth year, day at most 1 apart (or 1 January, which stands for an unknown day), and the same Common Name or
             the same First + Second Name, without case and accents
   likely    birth dates up to 2 days apart and names that say the same person, or the same full name and nation within 400 days
   possible  same birth date, a nation in common and one name word that is (nearly) the same: twins end up here too */
(function (g) {
  'use strict';
  const START = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];   // the game's table of days (no 29 February)
  const LEVELS = ['certain', 'likely', 'possible'];
  const SPECIAL = { ł: 'l', đ: 'd', ð: 'd', ø: 'o', ı: 'i', ß: 'ss', æ: 'ae', œ: 'oe', þ: 'th', ħ: 'h', ŋ: 'n', ə: 'e' };
  const PARTICLES = new Set(['de', 'da', 'do', 'dos', 'das', 'del', 'della', 'di', 'la', 'le', 'van', 'von', 'der', 'den', 'ten', 'ter', 'el', 'al', 'bin', 'ben', 'junior', 'jr', 'silva', 'santos']);

  /* letters and digits only, no accents: "Müller-Wohlfahrt" -> "muller wohlfahrt" */
  function plain(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[łđðøıßæœþħŋə]/g, c => SPECIAL[c])
      .replace(/['’`´]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }
  function bornOf(iso) {
    const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || ''); if (!m) return null;
    return { year: +m[1], day: START[m[2] - 1] + +m[3] - 1, abs: Math.round(Date.UTC(+m[1], m[2] - 1, +m[3]) / 86400000) };
  }
  const words = s => s.split(' ').filter(Boolean);
  /* everything the comparisons need, made once per player */
  function info(p) {
    const f = g.CM.foldName, first = plain(p.first), second = plain(p.second), common = plain(p.common);
    return { p, born: bornOf(p.born), gFirst: f(p.first || ''), gSecond: f(p.second || ''), gCommon: f(p.common || ''),
      first, second, common, full: `${first} ${second}`.trim(), nations: [p.nation, p.nation2].filter(Boolean).map(f),
      words: new Set(words(`${first} ${second} ${common}`).filter(w => w.length > 2 && !PARTICLES.has(w))) };
  }
  function samePerson(a, b) {
    if (!a.born || !b.born || a.born.year !== b.born.year) return false;
    if (Math.abs(a.born.day - b.born.day) > 1 && a.born.day !== 0 && b.born.day !== 0) return false;
    if (a.gCommon && a.gCommon === b.gCommon) return true;
    return !!a.gSecond && a.gSecond === b.gSecond && a.gFirst === b.gFirst;
  }
  const sameNation = (a, b) => a.nations.some(n => b.nations.includes(n));
  const subset = (a, b) => a.length > 0 && a.every(w => b.includes(w));
  function namesAgree(a, b) {
    const na = [a.full, a.common].filter(Boolean), nb = [b.full, b.common].filter(Boolean);
    if (na.some(x => nb.includes(x))) return true;
    if (a.second && a.second === b.second && a.first && b.first) {      // "J. Smith" / "John Smith", "Jose Luis" / "Jose"
      const x = words(a.first), y = words(b.first);
      if (x[0].length === 1 || y[0].length === 1 ? x[0][0] === y[0][0] : x[0] === y[0]) return true;
    }
    // all the words of one name inside the other, at least two of them: "Kevin De Bruyne" / "Kevin Bruyne"
    return na.some(x => nb.some(y => { const p = words(x), q = words(y); return (p.length > 1 && subset(p, q)) || (q.length > 1 && subset(q, p)); }));
  }
  /* nearly the same word: how much of the two words is left when the longest run of letters in the same order is kept */
  function alike(x, y) {
    if (x === y) return true;
    if (x.length < 4 || y.length < 4) return false;
    let prev = new Array(y.length + 1).fill(0);
    for (let i = 1; i <= x.length; i++) {
      const cur = [0];
      for (let j = 1; j <= y.length; j++) cur[j] = x[i - 1] === y[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
      prev = cur;
    }
    return 2 * prev[y.length] / (x.length + y.length) >= 0.8;
  }
  function grade(a, b) {
    if (samePerson(a, b)) return 'certain';
    if (!a.born || !b.born) return null;
    const days = Math.abs(a.born.abs - b.born.abs), nation = sameNation(a, b);
    if (days <= 2 && nation && namesAgree(a, b)) return 'likely';
    if (days <= 400 && nation && a.full && a.full === b.full && a.first && a.second) return 'likely';
    if (days === 0 && nation) for (const x of a.words) for (const y of b.words) if (alike(x, y)) return 'possible';
    return null;
  }

  /* finds the players that could be the same as one: by birth year (the game's rule), by day and by full name */
  class Index {
    constructor() { this.year = new Map(); this.full = new Map(); this.day = new Map(); }
    static put(m, k, v) { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]); }
    add(i) {
      if (!i.born) return;
      if (i.gCommon) Index.put(this.year, `${i.born.year}|c|${i.gCommon}`, i);
      if (i.gSecond) Index.put(this.year, `${i.born.year}|n|${i.gFirst}|${i.gSecond}`, i);
      Index.put(this.day, i.born.abs, i);
      if (i.first && i.second) Index.put(this.full, i.full, i);
    }
    near(i) {
      const out = new Set(); if (!i.born) return out;
      const take = a => { if (a) for (const x of a) if (x !== i) out.add(x); };
      take(this.year.get(`${i.born.year}|c|${i.gCommon}`)); take(this.year.get(`${i.born.year}|n|${i.gFirst}|${i.gSecond}`));
      for (let d = -2; d <= 2; d++) take(this.day.get(i.born.abs + d));
      if (i.first && i.second) take(this.full.get(i.full));
      return out;
    }
  }
  /* names one pair for the "Not The Same Person" list: does not depend on IDs, which change with every save */
  function pairKey(a, b) {
    const k = p => [p.first, p.second, p.common, p.born].join('|');
    return [k(a), k(b)].sort().join('\n');
  }
  /* how much a row says: the fuller one is offered to stay */
  function fullness(p) {
    return p.attr.filter(v => v > 0).length + p.men.filter(v => v > 0).length +
      3 * ['first', 'second', 'common', 'nation2', 'club', 'club_nation'].filter(k => String(p[k] || '').trim()).length;
  }
  /* -> [{ level, players: [...], keep: index }], the surest first. notSame: Set of pairKey */
  function findDuplicates(list, notSame) {
    const infos = list.map(info), index = new Index(), at = new Map(infos.map((x, i) => [x, i]));
    infos.forEach(i => index.add(i));
    const pairs = [];
    infos.forEach((a, i) => { for (const b of index.near(a)) { const j = at.get(b); if (j <= i) continue; const lv = grade(a, b); if (lv && !(notSame && notSame.has(pairKey(a.p, b.p)))) pairs.push([LEVELS.indexOf(lv), i, j]); } });
    // rows that hang together make one group. A weaker link never pulls a third player into a surer group: it stays a pair of its own
    const groups = [];
    for (let lv = 0; lv < LEVELS.length; lv++) {
      const up = new Map(), root = x => { while (up.get(x) !== x) x = up.get(x); return x; };
      const mine = pairs.filter(p => p[0] === lv);
      for (const [, i, j] of mine) { for (const x of [i, j]) if (!up.has(x)) up.set(x, x); up.set(root(j), root(i)); }
      const sets = new Map();
      if (lv === 2) mine.forEach(([, i, j]) => sets.set(`${i}|${j}`, [i, j]));
      else for (const x of up.keys()) { const r = root(x); if (sets.has(r)) sets.get(r).push(x); else sets.set(r, [x]); }
      for (const s of sets.values()) {
        const players = s.sort((x, y) => x - y).map(x => list[x]);
        let keep = 0; players.forEach((p, i) => { if (fullness(p) > fullness(players[keep])) keep = i; });
        groups.push({ level: LEVELS[lv], players, keep });
      }
    }
    return groups;
  }
  g.CMDup = { LEVELS, plain, info, samePerson, grade, Index, pairKey, fullness, findDuplicates };
})(typeof window === 'undefined' ? globalThis : window);
