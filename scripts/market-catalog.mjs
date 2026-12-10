#!/usr/bin/env node
/**
 * 生成插件市场索引 index.json (scripts/market-catalog.mjs)
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeCapabilities, normalizeExtensionModule } from '../src/extension-modules.js';
import { packMarketExtensions } from './market-pack.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

export async function generateMarketCatalog({
  srcDir = path.join(ROOT, 'market-catalog', 'src'),
  packagesDir = path.join(ROOT, 'market-catalog', 'packages'),
  indexFile = path.join(ROOT, 'market-catalog', 'index.json'),
  assetsBase = '',
  pathPrefix = 'packages/',
} = {}) {
  const packed = await packMarketExtensions({ srcDir, outDir: packagesDir });
  const packedById = new Map(packed.map((p) => [p.id, p]));

  let prevRevoked = [];
  if (fs.existsSync(indexFile)) {
    try {
      const prev = JSON.parse(fs.readFileSync(indexFile, 'utf8').replace(/^\uFEFF/, ''));
      if (Array.isArray(prev?.revoked)) prevRevoked = prev.revoked;
    } catch {}
  }

  const modules = [];
  for (const ent of fs.readdirSync(srcDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!ent.isDirectory() || ent.name.startsWith('.') || ent.name.startsWith('_')) continue;
    const extDir = path.join(srcDir, ent.name);
    const manifestPath = path.join(extDir, 'extension.json');
    if (!fs.existsSync(manifestPath)) continue;
    const m = JSON.parse(fs.readFileSync(manifestPath, 'utf8').replace(/^\uFEFF/, ''));
    const pkgInfo = packedById.get(m.id);
    if (!pkgInfo) continue;

    const actualSha = crypto.createHash('sha256').update(fs.readFileSync(pkgInfo.zipPath)).digest('hex');
    const modNorm = normalizeExtensionModule(m.module);

    modules.push({
      id: m.id,
      name: m.name,
      version: m.version,
      description: m.description,
      module: modNorm.module,
      tags: Array.isArray(m.tags) ? m.tags.slice(0, 10) : [],
      author: m.author,
      license: m.license || 'MIT',
      homepage: String(m.homepage || ''),
      api: Number(m.api ?? 1) || 1,
      minPluginVersion: String(m.minPluginVersion || '3.1.5'),
      requires: Array.isArray(m.requires) ? m.requires : [],
      capabilities: normalizeCapabilities(m.capabilities),
      path: `${pathPrefix}${pkgInfo.zipName}`,
      sha256: actualSha,
      sizeBytes: pkgInfo.sizeBytes,
      publishedAt: new Date().toISOString().slice(0, 10),
    });
  }

  const catalog = {
    schema: 1,
    generatedAt: new Date().toISOString(),
    assetsBase,
    modules,
    revoked: prevRevoked,
  };
  fs.mkdirSync(path.dirname(indexFile), { recursive: true });
  fs.writeFileSync(indexFile, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');
  return catalog;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const args = process.argv.slice(2);
  let assetsBase = '';
  let pathPrefix = 'packages/';
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--assets-base' && args[i + 1]) assetsBase = args[++i];
    else if (args[i] === '--path-prefix' && args[i + 1]) pathPrefix = args[++i];
  }
  const catalog = await generateMarketCatalog({ assetsBase, pathPrefix });
  console.log(`✓ 已生成市场索引 (${catalog.modules.length} 个插件) -> market-catalog/index.json`);
}
