import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const tsconfig = new URL('tsconfig.json', import.meta.url);
const outputDirectory = process.argv[2]
  ? resolve(process.argv[2])
  : fileURLToPath(new URL('dist/', import.meta.url));
const compiledEntry = new URL('dist/index.js', import.meta.url);
if (!existsSync(tsconfig) && existsSync(compiledEntry)) process.exit(0);
const require = createRequire(resolve('package.json'));
let compiler;
try {
  compiler = require.resolve('typescript/bin/tsc');
} catch (error) {
  if (error.code === 'MODULE_NOT_FOUND' && existsSync(compiledEntry)) process.exit(0);
  throw error;
}
// Build from the checkout into the app's resolved package, which npm can
// install as a copy that outlives the source revision in a build cache.
const result = spawnSync(process.execPath, [
  compiler, '-p', fileURLToPath(tsconfig), '--outDir', outputDirectory,
], { stdio: 'inherit' });
if (result.error) throw result.error;
if (result.status === 0) {
  copyFileSync(new URL('src/taxonomy/v1.json', import.meta.url), resolve(outputDirectory, 'taxonomy/v1.json'));
}
process.exitCode = result.status ?? 1;
