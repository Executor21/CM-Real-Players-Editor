// Embeds our own icon + version info into the packaged .exe (replaces Electron's default icon)
const fs = require('fs');
const path = require('path');
const ResEdit = require('resedit');

exports.default = async function (context) {
  if (context.electronPlatformName !== 'win32') return;
  const exePath = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.exe`);
  const icoPath = path.join(__dirname, 'icon.ico');
  const exe = ResEdit.NtExecutable.from(fs.readFileSync(exePath));
  const res = ResEdit.NtExecutableResource.from(exe);

  const iconFile = ResEdit.Data.IconFile.from(fs.readFileSync(icoPath));
  const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
  const gid = groups.length ? groups[0].id : 1;
  const lang = groups.length ? groups[0].lang : 1033;
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, gid, lang, iconFile.icons.map(i => i.data));

  const vis = ResEdit.Resource.VersionInfo.fromEntries(res.entries);
  if (vis.length) {
    const vi = vis[0];
    const [a, b, c] = context.packager.appInfo.version.split('.').map(Number);
    vi.setFileVersion(a, b, c, 0, 1033); vi.setProductVersion(a, b, c, 0, 1033);
    vi.setStringValues({ lang: 1033, codepage: 1200 }, {
      ProductName: 'CM Real Players Editor (Bosman Edition)', FileDescription: 'CM Real Players Editor (Bosman Edition) for CM 01/02 Bosman Edition 0.8.0+',
      CompanyName: 'Executor21', LegalCopyright: '© 2026 Executor21', FileVersion: `${a}.${b}.${c}.0`, ProductVersion: `${a}.${b}.${c}.0`, OriginalFilename: 'CM Real Players Editor.exe', InternalName: 'CM Real Players Editor'
    });
    vi.outputToResourceEntries(res.entries);
  }
  res.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));
  console.log('  • custom icon embedded into', path.basename(exePath));
};
