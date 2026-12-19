import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(import.meta.url);
const result = spawnSync(process.execPath, [require.resolve('typescript/bin/tsc'),
  '--outDir', '.test-build', '--rootDir', 'src', '--module', 'commonjs',
  '--resolveJsonModule', '--jsx', 'react-jsx', '--esModuleInterop', '--target', 'es2022',
  '--moduleResolution', 'node', '--skipLibCheck', '--strict', 'src/entry-server.tsx', 'src/App.tsx',
], { cwd: root, stdio: 'inherit' });
if (result.status !== 0) process.exit(result.status ?? 1);
await mkdir(new URL('../.test-build/', import.meta.url), { recursive: true });
await writeFile(new URL('../.test-build/package.json', import.meta.url), '{"type":"commonjs"}\n');
const tests = (await readdir(new URL('.', import.meta.url)))
  .filter(name => name.endsWith('.test.mjs')).map(name => `scripts/${name}`);
const junit = process.env.DATABUILDS_WEB_JUNIT;
const reporters = junit ? [
  '--test-reporter=spec', '--test-reporter-destination=stdout',
  '--test-reporter=junit', '--test-reporter-destination=' + junit,
] : [];
const tested = spawnSync(process.execPath, ['--test', ...reporters, ...tests], { cwd: root, stdio: 'inherit' });
process.exit(tested.status ?? 1);
