#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function collectJsFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name === 'vendor' || ent.name === 'node_modules' || ent.name === 'fixtures') continue;
      collectJsFiles(full, out);
    } else if (ent.isFile() && /\.(?:js|mjs)$/.test(ent.name)) {
      out.push(full);
    }
  }
  return out;
}

const files = [
  ...collectJsFiles(path.join(ROOT, 'src')),
  ...collectJsFiles(path.join(ROOT, 'public', 'views')),
];

for (const file of files) {
  execFileSync(process.execPath, ['--check', file], { cwd: ROOT, stdio: 'inherit' });
}

console.log(`[syntax-check] OK (${files.length} files verified)`);
