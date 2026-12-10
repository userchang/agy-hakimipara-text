/**
 * 控制台模块分类与权限声明规范 (src/extension-modules.js)
 *
 * 供扩展加载器 (extensions-loader.js)、插件市场 (extension-market.js)、
 * PR 静态检查器 (scripts/market-check.mjs) 与前端商店面板共用。
 *
 * 规则：
 * - 每个扩展通过 `module` 声明它所属的控制台功能页（如 overview / persona / live 等）；
 * - 若未填写、或填写了当前面板不存在的模块分类，则统一归类并挂载到 `operations`（调试与运维）。
 */

export const FALLBACK_MODULE_ID = 'operations';

export const CONSOLE_MODULES = Object.freeze([
  {
    id: 'overview',
    label: '运行总览',
    group: '日常工作台',
    description: '总览卡片、快捷工具与状态监控扩展',
    featuredInStore: true,
  },
  {
    id: 'live',
    label: '实时围观',
    group: '日常工作台',
    description: '消息围观、关键词提醒与实时互动扩展（日常围观）',
    featuredInStore: true,
  },
  {
    id: 'persona',
    label: '猫猫形象',
    group: '日常工作台',
    description: '人设互动、趣味签文、表情与形象扩展',
    featuredInStore: true,
  },
  {
    id: 'memory',
    label: '长期记忆',
    group: '日常工作台',
    description: '记忆检索、画像整理与笔记扩展',
  },
  {
    id: 'social-v2',
    label: '发言模式',
    group: '聊天行为',
    description: '群聊触发、节奏策略与互动命令扩展',
  },
  {
    id: 'slang',
    label: '黑话词库',
    group: '聊天行为',
    description: '词库采集、热梗解释与审查扩展',
  },
  {
    id: 'onboarding',
    label: '机器人接入',
    group: '接入与频道',
    description: '协议端辅助与接入诊断扩展',
  },
  {
    id: 'sessions',
    label: '群聊与白名单',
    group: '接入与频道',
    description: '群聊管理、会话工具与权限辅助扩展',
  },
  {
    id: 'bilibili',
    label: 'B站接入',
    group: '接入与频道',
    description: 'B站视频、动态与互动扩展',
  },
  {
    id: 'douyin',
    label: '刷抖音',
    group: '接入与频道',
    description: '抖音浏览、兴趣与日报扩展',
  },
  {
    id: 'ncm',
    label: '网易云接入',
    group: '接入与频道',
    description: '网易云一起听、歌词与音乐互动扩展',
  },
  {
    id: 'usage',
    label: '令牌与花费',
    group: '管理与运维',
    description: '用量分析、账单提醒与成本优化扩展',
  },
  {
    id: 'access',
    label: '访问与安全',
    group: '管理与运维',
    description: '访问策略、安全审计与防护扩展',
  },
  {
    id: 'operations',
    label: '调试与运维',
    group: '管理与运维',
    description: '通用工具、诊断命令及其他未归类扩展（默认兜底模块）',
    featuredInStore: true,
  },
]);

export const CONSOLE_MODULE_MAP = Object.freeze(
  Object.fromEntries(CONSOLE_MODULES.map((m) => [m.id, m])),
);

export const MODULE_ALIASES = Object.freeze({
  'daily-watch': 'live',
  watch: 'live',
  observer: 'live',
  'live-watch': 'live',
  roles: 'persona',
  role: 'persona',
  avatar: 'persona',
  mem: 'memory',
  v2: 'social-v2',
  chat: 'social-v2',
  whitelist: 'sessions',
  groups: 'sessions',
  bili: 'bilibili',
  dy: 'douyin',
  music: 'ncm',
  netease: 'ncm',
  ops: 'operations',
  debug: 'operations',
  maintenance: 'operations',
  misc: 'operations',
  other: 'operations',
  general: 'operations',
  tool: 'operations',
});

export const EXTENSION_CAPABILITIES = Object.freeze({
  network: {
    id: 'network',
    label: '联网请求',
    risk: 'medium',
    description: '使用 fetch / HTTP(S) 访问外部网络接口或下载数据',
  },
  filesystem: {
    id: 'filesystem',
    label: '读写本地文件',
    risk: 'high',
    description: '使用 node:fs 读写本地磁盘目录与文件',
  },
  process: {
    id: 'process',
    label: '启动外部进程',
    risk: 'high',
    description: '使用 child_process 调用本机命令行或子进程',
  },
  'dynamic-code': {
    id: 'dynamic-code',
    label: '动态执行代码',
    risk: 'high',
    description: '使用 eval / Function / vm 等动态代码执行能力',
  },
  'plugin-config': {
    id: 'plugin-config',
    label: '读取或修改宿主配置',
    risk: 'medium',
    description: '读取或变更插件主配置状态',
  },
  onebot: {
    id: 'onebot',
    label: '调用 OneBot 扩展接口',
    risk: 'medium',
    description: '向 OneBot 协议端发送消息、文件或查询群成员信息',
  },
  'external-mcp': {
    id: 'external-mcp',
    label: '接入本机外部 MCP 服务',
    risk: 'high',
    description: '申请在受控白名单中放行指定本机 MCP 服务',
  },
});

/**
 * 判断字符串是否为规范的控制台模块 ID（严格匹配，不含别名或兜底）。
 * @param {string} raw
 * @returns {boolean}
 */
export function isKnownConsoleModule(raw) {
  const key = String(raw || '').trim().toLowerCase();
  return Boolean(key && Object.hasOwn(CONSOLE_MODULE_MAP, key));
}

/**
 * 将扩展声明的模块名归一化为控制台模块 ID；
 * 未填写或不在当前分类中的值一律归入 `operations`（调试与运维）。
 * @param {string} raw
 * @returns {{ module: string, moduleLabel: string, fellBack: boolean, rawModule: string }}
 */
export function normalizeExtensionModule(raw) {
  const rawStr = String(raw || '').trim();
  const key = rawStr.toLowerCase();
  if (key && Object.hasOwn(CONSOLE_MODULE_MAP, key)) {
    const info = CONSOLE_MODULE_MAP[key];
    return { module: info.id, moduleLabel: info.label, fellBack: false, rawModule: rawStr };
  }
  if (key && Object.hasOwn(MODULE_ALIASES, key)) {
    const mapped = MODULE_ALIASES[key];
    const info = CONSOLE_MODULE_MAP[mapped];
    return { module: info.id, moduleLabel: info.label, fellBack: false, rawModule: rawStr };
  }
  const fallback = CONSOLE_MODULE_MAP[FALLBACK_MODULE_ID];
  return { module: fallback.id, moduleLabel: fallback.label, fellBack: true, rawModule: rawStr };
}

/**
 * 获取模块中文名。
 * @param {string} moduleId
 * @returns {string}
 */
export function getModuleLabel(moduleId) {
  return normalizeExtensionModule(moduleId).moduleLabel;
}

/**
 * 归一化并过滤能力声明清单。
 * @param {unknown} rawList
 * @returns {string[]}
 */
export function normalizeCapabilities(rawList) {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set();
  const out = [];
  for (const item of rawList) {
    const k = String(item || '').trim().toLowerCase();
    if (!k || !Object.hasOwn(EXTENSION_CAPABILITIES, k) || seen.has(k)) continue;
    seen.add(k);
    out.push(k);
  }
  return out;
}
