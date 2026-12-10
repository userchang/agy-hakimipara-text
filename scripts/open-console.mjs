#!/usr/bin/env node
/**
 * 一键免密在默认浏览器打开 AGY哈基米控制台 (scripts/open-console.mjs)
 *
 * 自动确保后台本地桥接已启动，优先委托运行中的桥接进程以权威内存令牌唤起系统浏览器，
 * 回退读取 ~/.gemini/agy-hakimipara/（或重定向目录）下的 consoleToken / state/console-token。
 */

import fs from 'node:fs';
import path from 'node:path';
import { ensureRuntimeInitialized, resolveDataDir } from '../src/runtime-paths.js';
import { ensureBridgeRunning, launchSystemBrowserUrl } from '../src/mcp-console-app.js';

const noBrowser = process.argv.includes('--no-browser');
const dataDir = resolveDataDir();
try {
  ensureRuntimeInitialized(dataDir);
} catch {}

const port = await ensureBridgeRunning();
let token = '';

try {
  const cfg = JSON.parse(fs.readFileSync(path.join(dataDir, 'config.json'), 'utf8').replace(/^\uFEFF/, ''));
  const explicit = String(cfg?.consoleToken || '').trim();
  if (/^[A-Za-z0-9_-]{16,128}$/.test(explicit)) {
    token = explicit;
  }
} catch {}

if (!token) {
  try {
    token = fs.readFileSync(path.join(dataDir, 'state', 'console-token'), 'utf8').trim();
  } catch {}
}

if (noBrowser) {
  console.log(`[console] ✅ AGY哈基米桥接服务已在后台就绪 (端口 ${port}，数据目录: ${dataDir})`);
  process.exit(0);
}

// 优先调用运行中桥接的 /api/open-browser，确保与内存中的实时令牌 100% 一致
if (token) {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/open-browser`, {
      method: 'POST',
      headers: { 'x-console-token': token, 'content-type': 'application/json' },
      body: '{}',
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) {
      console.log(`[console] ✅ 已在系统默认浏览器免密打开 AGY哈基米控制台 (端口 ${port})`);
      process.exit(0);
    }
  } catch {}
}

const url = token
  ? `http://127.0.0.1:${port}/?token=${encodeURIComponent(token)}`
  : `http://127.0.0.1:${port}/`;

launchSystemBrowserUrl(url);
console.log(`[console] ✅ 已在系统默认浏览器免密打开 AGY哈基米控制台 (端口 ${port})`);
