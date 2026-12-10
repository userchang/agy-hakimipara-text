#!/usr/bin/env node
/**
 * 命令行一键在线检查更新与升级插件 (scripts/update-plugin.mjs)
 *
 * 用法：
 *   npm run update:check    仅检查 GitHub 远端是否有新版本/新提交
 *   npm run update          拉取最新 GitHub 代码并无损更新已安装插件
 */

import { checkPluginUpdate, getInstalledPluginDir, performOnlineUpdate } from '../src/self-updater.js';
import { discoverClientLanguageServer, callClientLsRpc } from '../src/client-ls-runner.js';

const checkOnly = process.argv.includes('--check');
const targetPluginDir = getInstalledPluginDir();

try {
  const status = await checkPluginUpdate({ codeRoot: targetPluginDir });
  const remoteSuffix = status.remote.commitMessage ? ` - ${status.remote.commitMessage}` : '';
  console.log(`[update] 当前本地版本: v${status.local.version} (${status.local.shortSha || '未记录 SHA'})`);
  console.log(`[update] 远端最新版本: v${status.remote.version} (${status.remote.shortSha})${remoteSuffix}`);

  if (checkOnly) {
    console.log(status.hasUpdate ? '[update] 🔔 发现新版本可用！运行 `npm run update` 即可一键升级。' : '[update] ✅ 当前已是最新版本。');
    process.exit(0);
  }

  console.log('[update] 正在从 GitHub 拉取最新代码并无损更新插件目录...');
  const res = await performOnlineUpdate({ codeRoot: targetPluginDir, targetPluginDir });
  console.log(`[update] ✅ 插件已更新至 v${res.current.version} (${res.current.shortSha}) [方式: ${res.method}]`);

  try {
    const ep = await discoverClientLanguageServer({ force: true });
    if (ep) {
      for (const name of [
        'agy-hakimipara_console',
        'agy-hakimipara_onebot',
        'agy-hakimipara_onebot-host',
        'agy-hakimipara_web-search-safe',
      ]) {
        await callClientLsRpc(ep, 'exa.language_server_pb.LanguageServerService/RefreshMcpServers', { serverName: name });
      }
      console.log('[update] ✅ 已通知正在运行的 Antigravity 客户端热刷新 MCP 服务');
    }
  } catch {}
} catch (err) {
  console.error(`[update] ❌ 更新失败: ${err?.message || err}`);
  process.exit(1);
}
