/* The little of a zip reader that fastxlsx.js needs (it is called like the package "unzipper"): the list of files from the
   directory at the end, each one unpacked whole. No packages, so nothing can be missing from the built program. */
'use strict';
const fs = require('fs'), zlib = require('zlib');
const { Readable } = require('stream');
const BAD = 'This .xlsx file is damaged. Open it in Excel and save it again.';
function read(zip) {
  let end = zip.length - 22; while (end >= 0 && zip.length - end < 65600 && zip.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0 || zip.readUInt32LE(end) !== 0x06054b50) throw new Error(BAD);
  const files = []; let at = zip.readUInt32LE(end + 16);
  for (let n = zip.readUInt16LE(end + 10); n > 0; n--) {
    if (at + 46 > zip.length || zip.readUInt32LE(at) !== 0x02014b50) throw new Error(BAD);
    const method = zip.readUInt16LE(at + 10), packed = zip.readUInt32LE(at + 20), size = zip.readUInt32LE(at + 24), nameLen = zip.readUInt16LE(at + 28), head = zip.readUInt32LE(at + 42);
    const path = zip.toString('utf8', at + 46, at + 46 + nameLen).replace(/\\/g, '/');
    const buffer = async () => {
      if (head + 30 > zip.length || zip.readUInt32LE(head) !== 0x04034b50 || (method !== 0 && method !== 8)) throw new Error(BAD);
      const from = head + 30 + zip.readUInt16LE(head + 26) + zip.readUInt16LE(head + 28), data = zip.subarray(from, from + packed);
      let out; try { out = method === 0 ? data : zlib.inflateRawSync(data, { maxOutputLength: Math.max(size, 1) }); } catch { throw new Error(BAD); }
      if (out.length !== size) throw new Error(BAD);
      return out;
    };
    files.push({ path, buffer, stream: () => Readable.from((async function* () { const b = await buffer(); for (let i = 0; i < b.length; i += 1 << 18) yield b.subarray(i, i + (1 << 18)); })()) });
    at += 46 + nameLen + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return { files };
}
module.exports = { Open: { file: async path => read(fs.readFileSync(path)) } };
