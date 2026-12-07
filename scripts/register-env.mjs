import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

// Inherited deployment variables win. App-local files override root defaults.
const root = fileURLToPath(new URL('../', import.meta.url));
const inherited = new Set(Object.keys(process.env));
const local = path.join(process.cwd(), '.env');
const files = path
  .relative(root, process.cwd())
  .split(path.sep)
  .includes('front-end')
  ? [local]
  : [path.join(root, '.env'), local];
for (const filename of new Set(files)) {
  if (!existsSync(filename)) {
    continue;
  }
  for (const [key, value] of Object.entries(
    parseEnv(readFileSync(filename, 'utf8')),
  )) {
    if (!inherited.has(key)) {
      process.env[key] = value;
    }
  }
}
