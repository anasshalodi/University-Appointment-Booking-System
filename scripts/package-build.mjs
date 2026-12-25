import { cp, mkdir } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = process.argv[2];
if (!output) throw new Error('Provide a new directory for the build bundle.');
const destination = resolve(output);
await mkdir(destination);

const paths = [
  'backend/dist',
  'backend/package.json',
  'backend/package-lock.json',
  'backend/.env.example',
  'frontend/.next',
  'frontend/next.config.mjs',
  'frontend/package.json',
  'frontend/package-lock.json',
];

const excluded = new Set(['frontend/.next/cache', 'frontend/.next/trace']);
for (const path of paths) {
  await cp(join(root, path), join(destination, path), {
    recursive: true,
    filter: source => !excluded.has(relative(root, source).replaceAll('\\', '/')),
  });
}
await cp(join(root, 'docs/local-build.md'), join(destination, 'README.md'));
