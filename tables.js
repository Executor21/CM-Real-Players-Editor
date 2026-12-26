/* Reading and writing table files (main process). XLSX goes through the reader and writer of cm0102-core, the same as CM Database Tool. */
'use strict';
const fs = require('fs');
const path = require('path');
const { fastReadXlsx } = require('./lib/cm0102-core/fastxlsx.js');
const { writeFastXlsx } = require('./lib/cm0102-core/fastxlsxwrite.js');

const COLORS = { main: 'FF1F3A5F', pos: 'FF8A3B3B', attr: 'FF2F6F6F', men: 'FF6F5A2F' };
const MAX_BYTES = 200 * 1024 * 1024;

/* -> { kind: 'xlsx', rows: [{ line, cells }] } or { kind: 'text', data } (CSV and TSV are read by the window) */
async function readTable(file) {
  if (fs.statSync(file).size > MAX_BYTES) throw new Error('The file is larger than 200 MB.');
  const head = Buffer.alloc(4), fd = fs.openSync(file, 'r'); try { fs.readSync(fd, head, 0, 4, 0); } finally { fs.closeSync(fd); }
  if (head.readUInt32BE(0) === 0xd0cf11e0) throw new Error('This is an old Excel file (.xls) or one with a password. Save it as .xlsx without a password.');
  if (head.readUInt32LE(0) !== 0x04034b50) return { kind: 'text', data: new Uint8Array(fs.readFileSync(file)) };
  const rows = []; let line = 0;
  const ok = await fastReadXlsx(file, (cells, at) => { line = at || line + 1; rows.push({ line, cells: Array.from(cells, c => c ?? '') }); });
  if (!ok || !rows.length) throw new Error('No table found in the first sheet of this workbook. Open it in Excel and save it again as .xlsx.');
  return { kind: 'xlsx', rows };
}

/* table: { cols: [{ t, type, w, group }], rows: [[…]] }, help: [[column, what goes in, other names]] */
async function writeXlsx(file, table, help) {
  const cols = table.cols.map(c => c.t), dates = new Set(table.cols.filter(c => c.type === 'date').map(c => c.t));
  function* rows() {
    for (const r of table.rows) {
      const o = {};
      table.cols.forEach((c, i) => { const v = r[i], m = c.type === 'date' && /^(\d{4})-(\d\d)-(\d\d)$/.exec(v); o[c.t] = m && +m[1] > 1900 ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3])) : v; });
      yield o;
    }
  }
  const HELP = ['Column', 'What Goes In', 'Other Names That Work'];
  const tmp = file + '.tmp';
  try {
    await writeFastXlsx(tmp, [
      { name: 'Players', cols, headerColors: table.cols.map(c => COLORS[c.group]), widths: table.cols.map(c => Math.max(c.w, c.t.length + 3)), dateCols: dates, freezeX: 5, filter: true, rows: rows() },
      { name: 'Help', cols: HELP, widths: [24, 90, 50], boldHeader: true, rows: help.map(r => Object.fromEntries(HELP.map((h, i) => [h, r[i]]))) }
    ]);
    fs.renameSync(tmp, file);
  } catch (e) { try { fs.unlinkSync(tmp); } catch {} throw e; }
}
function writeText(file, text) {
  const tmp = file + '.tmp';
  try { fs.writeFileSync(tmp, text, 'utf8'); fs.renameSync(tmp, file); } catch (e) { try { fs.unlinkSync(tmp); } catch {} throw e; }
}
const nameOf = file => path.basename(file);
module.exports = { readTable, writeXlsx, writeText, nameOf };
