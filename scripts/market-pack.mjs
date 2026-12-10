#!/usr/bin/env node
/**
 * 插件市场 ZIP 打包脚本 (scripts/market-pack.mjs)
 *
 * 先调用 market-check 校验，再使用零依赖纯 Node zip 构建器打包到 packages/<id>-v<version>.zip
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createZipBuffer } from '../src/extension-market.js';
import { checkAllExtensionPackages } from './market-check.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SKIP_NAMES = new Set(['node_modules', '.git', '.hakimi-cache', '.trash', '.hakimi-source.json']);

function collectPackFiles(rootDir, curDir = rootDir, entries = []) {
  for (const ent of fs.readdirSync(curDir, { withFileTypes: true })) {
    if (SKIP_NAMES.has(ent.name)) continue;
    if (ent.name.startsWith('.')) continue;
    const full = path.join(curDir, ent.name);
    if (ent.isDirectory()) {
      collectPackFiles(rootDir, full, entries);
    } else if (ent.isFile()) {
      const rel = path.relative(rootDir, full).replace(/\\/g, '/');
      entries.push([rel, fs.readFileSync(full)]);
    }
  }
  return entries;
}

export async function packMarketExtensions({
  srcDir = path.join(ROOT, 'market-catalog', 'src'),
  outDir = path.join(ROOT, 'market-catalog', 'packages'),
} = {}) {
  const checked = await checkAllExtensionPackages(srcDir);
  const failed = checked.filter((r) => !r.ok);
  if (failed.length > 0) {
    const msg = failed.map((f) => `${f.id}: ${f.errors.join('; ')}`).join('\n');
    throw new Error(`打包中止，校验未通过：\n${msg}`);
  }

  fs.mkdirSync(outDir, { recursive: true });
  const packed = [];
  for (const item of checked) {
    const files = collectPackFiles(item.dir);
    const zipBuf = createZipBuffer(files);
    const zipName = `${item.id}-v${item.version}.zip`;
    const zipPath = path.join(outDir, zipName);
    fs.writeFileSync(zipPath, zipBuf);
    const sha256 = crypto.createHash('sha256').update(zipBuf).digest('hex');
    packed.push({
      id: item.id,
      name: item.name,
      version: item.version,
      zipName,
      zipPath,
      sha256,
      sizeBytes: zipBuf.length,
    });
  }
  return packed;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const args = process.argv.slice(2);
  let srcDir = path.join(ROOT, 'market-catalog', 'src');
  let outDir = path.join(ROOT, 'market-catalog', 'packages');
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--src' && args[i + 1]) srcDir = path.resolve(args[++i]);
    else if (args[i] === '--out' && args[i + 1]) outDir = path.resolve(args[++i]);
  }
  const packed = await packMarketExtensions({ srcDir, outDir });
  for (const p of packed) {
    console.log(`✓ 打包完成: ${p.zipName} (${p.sizeBytes} bytes, sha256=${p.sha256.slice(0, 12)}...)`);
  }
}
