/* packapi.electron 兼容的打包入口：调用 electron-packager 生成本地目录。 */
'use strict';

const path = require('path');
const fs = require('fs');
const packager = require('electron-packager');

function arg(name, fallback) {
  const prefix = '--' + name + '=';
  const found = process.argv.slice(2).find(function (a) { return a.startsWith(prefix); });
  return found ? found.slice(prefix.length) : fallback;
}

async function main() {
  const appDir = path.resolve(__dirname, '..');
  const out = path.resolve(arg('out', path.join(appDir, 'build')));
  const name = arg('name', 'AnniversaryMate-Electron');
  const zipdir = arg('zipdir', null);
  const icon = arg('icon', null);
  const asar = arg('asar', 'true') !== 'false';

  const options = {
    dir: appDir,
    name: name,
    platform: 'win32',
    arch: 'x64',
    out: out,
    overwrite: true,
    asar: asar,
    prune: true,
    ignore: [
      /\/build($|\/)/,
      /\/node_modules\/.*\/.*\.md$/,
      /\/tests?($|\/)/,
      /package-lock\.json$/
    ]
  };
  if (zipdir) { options.electronZipDir = path.resolve(zipdir); }
  if (icon) { options.icon = path.resolve(icon); }

  fs.mkdirSync(out, { recursive: true });
  const paths = await packager(options);
  console.log('PACKED=' + paths.join(';'));
}

main().catch(function (err) {
  console.error('PACK_ERROR=' + String(err && err.stack ? err.stack : err));
  process.exit(1);
});
