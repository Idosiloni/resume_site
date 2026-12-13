import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const out = '../../vendor/three.custom.js';
const pkg = JSON.parse(readFileSync('node_modules/three/package.json', 'utf8'));
await build({
  entryPoints: ['entry.js'], bundle: true, format: 'esm', minify: true, target: 'es2020',
  outfile: out, legalComments: 'none',
  banner: { js: `/* three.js ${pkg.version} (MIT License, see vendor/three.LICENSE). Tree-shaken build from tools/three-build. */` }
});
writeFileSync('../../vendor/three.LICENSE', readFileSync('node_modules/three/LICENSE', 'utf8'));
const buf = readFileSync(out);
console.log(`${out}: ${(buf.length / 1024).toFixed(1)} KB raw, ${(gzipSync(buf).length / 1024).toFixed(1)} KB gzip (three ${pkg.version})`);
