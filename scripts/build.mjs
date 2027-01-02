import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { build } from 'esbuild';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const entries = Object.keys(pkg.exports).filter((k) => k !== './legacy' && k !== './package.json').map((k) => (k === '.' ? 'index' : k.slice(2)));
const entryPoints = Object.fromEntries(entries.map((e) => [e, `src/${e}.ts`]));
const common = { bundle: true, target: 'es2022', platform: 'neutral', mainFields: ['module', 'main'], external: ['node:*'], logLevel: 'warning', define: { __VERSION__: JSON.stringify(pkg.version) } };

rmSync('dist', { recursive: true, force: true });
execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '-p', 'tsconfig.json'], { stdio: 'inherit' });
await build({ ...common, entryPoints, outdir: 'dist', format: 'esm', splitting: true, chunkNames: 'chunks/[name]-[hash]' });
await build({ ...common, entryPoints, outdir: 'dist', format: 'cjs', outExtension: { '.js': '.cjs' } });
await build({ ...common, entryPoints: ['src/cli.ts'], outfile: 'dist/spotify-node-wrapper.js', format: 'esm', platform: 'node', banner: { js: '#!/usr/bin/env node' } });

for (const f of readdirSync('dist', { recursive: true })) {
  if (f.endsWith('.d.ts')) writeFileSync(`dist/${f.replace(/\.d\.ts$/, '.d.cts')}`, readFileSync(`dist/${f}`, 'utf8').replace(/(from\s+|import\()(['"])(\.[^'"]+)\.js\2/g, '$1$2$3.cjs$2'));
}
rmSync('dist/cli.d.ts');
rmSync('dist/cli.d.cts');

mkdirSync('dist/legacy');
await build({ ...common, entryPoints: ['legacy/index.js'], outfile: 'dist/legacy/index.js', format: 'esm', platform: 'node' });
await build({ ...common, entryPoints: ['legacy/index.js'], outfile: 'dist/legacy/index.cjs', format: 'cjs', platform: 'node' });
cpSync('legacy/index.d.ts', 'dist/legacy/index.d.ts');
cpSync('legacy/index.d.ts', 'dist/legacy/index.d.cts');
