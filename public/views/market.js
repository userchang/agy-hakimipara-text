// ── 顶部上下文插件商店面板 (public/views/market.js) ──────────────────────────
let marketState = null;
let marketTab = 'current';
let marketFilterMod = '';
let marketQuery = '';
let marketDrawerOpen = false;
let marketBusy = false;
let marketPollTimer = null;

let marketHighlightPluginId = '';

const MARKET_FALLBACK_MODULES = [
  { id: 'daily', label: '日常工作台', description: '运行总览、实时围观、猫猫形象、长期记忆及日常效率类插件胶囊' },
  { id: 'behavior', label: '聊天行为', description: '发言模式、黑话词库、接梗互动与聊天节奏类插件胶囊' },
  { id: 'channels', label: '接入与频道', description: '机器人接入、群聊白名单、多平台频道与外部订阅桥接类插件胶囊' },
  { id: 'ops', label: '管理与运维', description: '令牌与花费、访问与安全、巡检备份、诊断工具及未归类插件胶囊' },
];

function marketCurrentPageId() {
  return typeof currentConsolePage === 'string' && currentConsolePage ? currentConsolePage : 'overview';
}

function marketCurrentModuleId() {
  const page = marketCurrentPageId();
  if (typeof window !== 'undefined' && window.SidebarNavLogic && typeof window.SidebarNavLogic.resolveDrawerModuleForView === 'function') {
    return window.SidebarNavLogic.resolveDrawerModuleForView(page);
  }
  const fallbackMap = {
    overview: 'daily', live: 'daily', persona: 'daily', memory: 'daily',
    'social-v2': 'behavior', 'social-v1': 'behavior', slang: 'behavior',
    onboarding: 'channels', sessions: 'channels', bilibili: 'channels', douyin: 'channels', ncm: 'channels',
    usage: 'ops', access: 'ops', operations: 'ops', reference: 'ops',
  };
  return fallbackMap[page] || 'ops';
}

function marketFindModuleMeta(modId) {
  const mods = Array.isArray(marketState?.modulesMeta) && marketState.modulesMeta.length
    ? marketState.modulesMeta
    : MARKET_FALLBACK_MODULES;
  return mods.find((m) => m.id === modId)
    || MARKET_FALLBACK_MODULES.find((m) => m.id === modId)
    || MARKET_FALLBACK_MODULES[3];
}

function marketSourceText(info) {
  if (!info) return '加载中';
  if (info.fallbackUsed || info.origin === 'local' || info.sourceMode === 'local') {
    return info.fallbackUsed ? '本地示例源 (自动兜底)' : '本地示例源';
  }
  if (info.sourceMode === 'gitee') return 'Gitee 镜像源';
  if (info.sourceMode === 'custom') return '自定义索引源';
  return 'GitHub 社区源';
}

function updateTopbarMarketBadge() {
  const btn = document.getElementById('openMarketBtn');
  const badge = document.getElementById('marketBadgeCount');
  const tabBtn = document.getElementById('marketCurrentTabBtn');
  const modId = marketCurrentModuleId();
  const modMeta = marketFindModuleMeta(modId);

  if (btn) {
    btn.title = `插件商店 · 查看「${modMeta.label}」模块插件`;
  }
  if (tabBtn) {
    tabBtn.textContent = `当前模块 · ${modMeta.label}`;
  }
  if (!badge) return;

  if (!marketState) {
    badge.hidden = true;
    return;
  }
  const counts = marketState.byModuleCounts?.[modMeta.id] || { available: 0, updatable: 0 };
  const updatesTotal = Number(marketState.updatesCount) || 0;
  if (updatesTotal > 0) {
    badge.textContent = `⬆${updatesTotal}`;
    badge.classList.add('is-update');
    badge.hidden = false;
    btn?.classList.add('has-updates');
  } else if (counts.available > 0) {
    badge.textContent = `+${counts.available}`;
    badge.classList.remove('is-update');
    badge.hidden = false;
    btn?.classList.remove('has-updates');
  } else {
    badge.hidden = true;
    btn?.classList.remove('has-updates');
  }

  const updateAllBtn = document.getElementById('marketUpdateAllBtn');
  if (updateAllBtn) {
    updateAllBtn.hidden = updatesTotal === 0;
    updateAllBtn.textContent = `⬆ 一键更新 (${updatesTotal})`;
  }
}

function renderMarketCard(item, { showModulePill = true } = {}) {
  const id = esc(item.id);
  const caps = Array.isArray(item.capabilityDetails) ? item.capabilityDetails : [];
  const capHtml = caps.length > 0
    ? caps.map((c) => `<span class="market-cap-chip is-${esc(c.risk || 'medium')}" title="${esc(c.description || '')}">${esc(c.label || c.id)}</span>`).join('')
    : '<span class="market-cap-chip is-safe">安全 · 无敏感权限</span>';
  const tagsHtml = (Array.isArray(item.tags) ? item.tags : []).slice(0, 4)
    .map((t) => `<span class="pill">${esc(t)}</span>`).join('');
  const modPill = showModulePill
    ? `<span class="pill b">${esc(item.moduleLabel || '管理与运维')}</span>`
    : '';
  const capsuleId = String(item.capsuleId || '').trim();
  const capsuleLabel = String(item.capsuleLabel || item.name || '').trim();
  const capsulePill = capsuleLabel
    ? `<span class="pill market-capsule-pill" title="1 插件对应 1 个左侧功能胶囊">胶囊：${esc(capsuleLabel)}</span>`
    : '';

  let statusPill = '';
  if (item.placeholder) {
    statusPill = '<span class="pill y">占位插件</span>';
  } else if (item.revokedReason) {
    statusPill = `<span class="pill r" title="${esc(item.revokedReason)}">已撤回</span>`;
  } else if (item.foreign) {
    statusPill = '<span class="pill y">本地自写同名</span>';
  } else if (item.installed) {
    statusPill = item.installedLoadFailed
      ? '<span class="pill r">加载异常</span>'
      : (item.installedEnabled ? `<span class="pill g">已启用 v${esc(item.installed)}</span>` : `<span class="pill y">已停用 v${esc(item.installed)}</span>`);
  }

  const actions = [];
  if (item.placeholder) {
    if (capsuleId) {
      actions.push(`<button type="button" class="small primary" data-mkt-open-capsule="${esc(capsuleId)}">前往对应胶囊 →</button>`);
    }
    actions.push('<span class="meta">界面测试占位项</span>');
  } else if (item.foreign) {
    actions.push('<span class="meta">存在手写扩展，不可覆盖</span>');
  } else if (item.blocked) {
    actions.push(`<span class="meta err">${esc(item.blocked)}</span>`);
  } else if (!item.installed) {
    actions.push(`<button type="button" class="small primary" data-mkt-install="${id}"${marketBusy ? ' disabled' : ''}>⬇ 安装</button>`);
    if (item.placeholder && capsuleId) {
      actions.push(`<button type="button" class="small" data-mkt-open-capsule="${esc(capsuleId)}">打开胶囊</button>`);
    }
  } else {
    if (item.update) {
      actions.push(`<button type="button" class="small primary" data-mkt-install="${id}"${marketBusy ? ' disabled' : ''}>⬆ 升级 v${esc(item.version)}</button>`);
    }
    actions.push(`<button type="button" class="small" data-mkt-open-capsule="ext:${id}">打开胶囊</button>`);
    actions.push(`<button type="button" class="small" data-mkt-cfg="${id}">⚙️ 配置</button>`);
    actions.push(`<button type="button" class="small" data-mkt-toggle="${id}" data-next="${item.installedEnabled ? '0' : '1'}"${marketBusy ? ' disabled' : ''}>${item.installedEnabled ? '停用' : '启用'}</button>`);
    actions.push(`<button type="button" class="small danger" data-mkt-remove="${id}"${marketBusy ? ' disabled' : ''}>卸载</button>`);
  }

  const isHighlighted = Boolean(marketHighlightPluginId && marketHighlightPluginId === item.id);
  return `<article class="market-card${item.installed ? ' is-installed' : ''}${item.placeholder ? ' is-placeholder' : ''}${isHighlighted ? ' is-highlighted' : ''}" data-mkt-card-id="${id}">
    <div class="market-card-head">
      <div style="min-width:0;flex:1">
        <div class="row" style="gap:6px;align-items:center;margin:0 0 3px;flex-wrap:wrap">
          <strong class="market-card-title">${esc(item.name)}</strong>
          <code style="font-size:11px">${id}</code>
          <span class="meta">v${esc(item.version)}</span>
          ${modPill}
          ${capsulePill}
          ${statusPill}
        </div>
        <div class="meta">${esc(item.description || '')}</div>
      </div>
    </div>
    <div class="market-card-meta">
      ${capHtml}
      ${tagsHtml}
      ${item.author ? `<span class="meta">作者：${esc(item.author)}</span>` : ''}
    </div>
    <div class="market-card-foot">${actions.join('')}</div>
  </article>`;
}

function renderLocalExtCard(ext) {
  const id = esc(ext.id);
  const stateBadge = ext.loadFailed
    ? '<span class="pill r">加载失败</span>'
    : (ext.enabled ? '<span class="pill g">已启用</span>' : '<span class="pill y">已停用</span>');
  return `<article class="market-card is-installed">
    <div class="market-card-head">
      <div style="min-width:0;flex:1">
        <div class="row" style="gap:6px;align-items:center;margin:0 0 3px;flex-wrap:wrap">
          <strong class="market-card-title">${esc(ext.name)}</strong>
          <code style="font-size:11px">${id}</code>
          <span class="pill">本地手写</span>
          <span class="pill b">${esc(ext.moduleLabel || '管理与运维')}</span>
          ${stateBadge}
        </div>
        <div class="meta">${esc(ext.description || ext.fileName || '')}</div>
      </div>
    </div>
    <div class="market-card-foot">
      <button type="button" class="small" data-mkt-cfg="${id}">⚙️ 设置/调试</button>
      <button type="button" class="small" data-mkt-toggle="${id}" data-next="${ext.enabled ? '0' : '1'}"${marketBusy ? ' disabled' : ''}>${ext.enabled ? '停用' : '启用'}</button>
    </div>
  </article>`;
}

function renderMarketBody() {
  const body = document.getElementById('marketBody');
  const sub = document.getElementById('marketDrawerSub');
  const pill = document.getElementById('marketSourcePill');
  const revokedEl = document.getElementById('marketRevokedBanner');
  if (!body) return;

  const modId = marketCurrentModuleId();
  const modMeta = marketFindModuleMeta(modId);
  if (sub) {
    sub.textContent = marketTab === 'current'
      ? `按模块归类 · 当前「${modMeta.label}」模块下插件（每个插件对应一个左侧胶囊）`
      : '按四大模块分类浏览插件，每个插件对应所属模块中的一个胶囊';
  }
  if (pill && marketState?.sourceInfo) {
    pill.textContent = marketSourceText(marketState.sourceInfo);
  }
  if (revokedEl) {
    const rev = Array.isArray(marketState?.revoked) ? marketState.revoked : [];
    if (rev.length > 0) {
      revokedEl.hidden = false;
      revokedEl.innerHTML = `⚠️ <b>检测到已安装插件存在安全撤回公告：</b>${rev.map((r) => `${esc(r.name || r.id)} v${esc(r.version)}（${esc(r.reason)}）`).join('；')}，建议立即卸载。`;
    } else {
      revokedEl.hidden = true;
      revokedEl.textContent = '';
    }
  }

  document.querySelectorAll('#marketMainTabs [data-market-tab]').forEach((btn) => {
    const active = btn.dataset.marketTab === marketTab;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  if (!marketState) {
    body.innerHTML = '<div class="meta">正在拉取插件商店索引…</div>';
    return;
  }

  const allItems = Array.isArray(marketState.list) ? marketState.list : [];
  const mods = Array.isArray(marketState.modulesMeta) && marketState.modulesMeta.length
    ? marketState.modulesMeta
    : MARKET_FALLBACK_MODULES;

  if (marketTab === 'current') {
    const modItems = allItems.filter((item) => item.module === modId);
    const otherAvail = allItems.filter((item) => item.module !== modId && !item.installed).length;
    const modHint = modId === 'ops'
      ? '每个插件对应左侧「管理与运维」中的一个功能胶囊；未归类插件也会自动汇总于此。'
      : `当前展示归属「${modMeta.label}」模块的全部插件，每个插件 1:1 对应左侧同模块中的一个胶囊。`;

    const cards = modItems.length > 0
      ? modItems.map((it) => renderMarketCard(it, { showModulePill: false })).join('')
      : `<div class="sess-drawer-card">
          <div class="meta">「${esc(modMeta.label)}」模块暂时还没有可安装的商店插件。</div>
          <div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap">
            ${otherAvail > 0 ? `<button type="button" class="small primary" id="mktJumpAllBtn">浏览全部 ${allItems.length} 个插件</button>` : ''}
            <button type="button" class="small" id="mktJumpDevBtn">🧩 新建本模块扩展模板</button>
          </div>
        </div>`;

    const placeholderCnt = modItems.filter((x) => x.placeholder).length;
    const placeholderHint = placeholderCnt > 0 ? `含 ${placeholderCnt} 个占位插件 · ` : '';
    body.innerHTML = `<div class="market-hint-box">
        <div><b>${esc(modMeta.label)}</b> · 共 ${modItems.length} 个插件（${placeholderHint}已装 ${modItems.filter((x) => x.installed).length}）</div>
        <div class="meta">${esc(modHint)}</div>
      </div>
      <div class="market-card-list">${cards}</div>`;
  } else if (marketTab === 'all') {
    const q = marketQuery.trim().toLowerCase();
    const filtered = allItems.filter((it) => {
      if (marketFilterMod && it.module !== marketFilterMod) return false;
      if (!q) return true;
      const hay = `${it.id} ${it.name} ${it.description} ${(it.tags || []).join(' ')} ${it.moduleLabel} ${it.capsuleLabel || ''}`.toLowerCase();
      return hay.includes(q);
    });
    const chips = [
      `<button type="button" class="tag${!marketFilterMod ? ' active' : ''}" data-mkt-mod="">全部 (${allItems.length})</button>`,
      ...mods.map((m) => {
        const cnt = marketState.byModuleCounts?.[m.id]?.total || 0;
        return `<button type="button" class="tag${marketFilterMod === m.id ? ' active' : ''}" data-mkt-mod="${esc(m.id)}">${esc(m.label)} (${cnt})</button>`;
      }),
    ].join('');

    body.innerHTML = `<div class="market-toolbar">
        <input type="search" id="mktSearchInput" value="${esc(marketQuery)}" placeholder="搜索插件名称、胶囊名、ID、标签或模块…">
        <div class="market-module-chips">${chips}</div>
      </div>
      <div class="market-card-list">
        ${filtered.length ? filtered.map((it) => renderMarketCard(it)).join('') : '<div class="meta">没有匹配的插件。</div>'}
      </div>`;
  } else if (marketTab === 'installed') {
    const mktInstalled = allItems.filter((it) => Boolean(it.installed));
    const localExts = Array.isArray(marketState.localExtensions) ? marketState.localExtensions : [];
    const htmlParts = [];
    htmlParts.push(`<div class="meta">通过商店安装：<b>${mktInstalled.length}</b> 个 · 本地自写扩展：<b>${localExts.length}</b> 个</div>`);
    if (mktInstalled.length) {
      htmlParts.push(`<div class="market-card-list">${mktInstalled.map((it) => renderMarketCard(it)).join('')}</div>`);
    }
    if (localExts.length) {
      htmlParts.push(`<div class="market-card-list">${localExts.map((ext) => renderLocalExtCard(ext)).join('')}</div>`);
    }
    if (!mktInstalled.length && !localExts.length) {
      htmlParts.push('<div class="sess-drawer-card"><div class="meta">尚未安装任何扩展插件，去「当前模块」或「全部插件」逛逛吧。</div></div>');
    }
    body.innerHTML = htmlParts.join('');
  } else {
    const cfg = marketState.sourceInfo || {};
    const modOpts = mods.map((m) => `<option value="${esc(m.id)}"${m.id === modId ? ' selected' : ''}>${esc(m.label)} (${esc(m.id)})</option>`).join('');
    body.innerHTML = `<div class="sess-drawer-card">
        <h4>🌐 插件市场索引源设置</h4>
        <div class="meta u-mb-8">默认「自动」会优先读取远端社区索引，网络不可达或尚未发布远端仓库时自动回退随插件附带的本地示例商店。</div>
        <label for="mktSourceMode">索引模式</label>
        <select id="mktSourceMode">
          <option value="auto"${cfg.sourceMode === 'auto' ? ' selected' : ''}>自动（远端优先，失败自动兜底本地源）</option>
          <option value="local"${cfg.sourceMode === 'local' ? ' selected' : ''}>仅本地示例源 (market-catalog)</option>
          <option value="github"${cfg.sourceMode === 'github' ? ' selected' : ''}>GitHub 官方社区仓库</option>
          <option value="gitee"${cfg.sourceMode === 'gitee' ? ' selected' : ''}>Gitee 国内同步镜像</option>
          <option value="custom"${cfg.sourceMode === 'custom' ? ' selected' : ''}>自定义索引 URL</option>
        </select>
        <label for="mktRegistryUrl" class="u-mt-8">自定义索引 URL（仅自定义模式或覆盖自动源时生效）</label>
        <input type="url" id="mktRegistryUrl" value="${esc(cfg.registryUrl || '')}" placeholder="https://raw.githubusercontent.com/.../registry/index.json">
        ${cfg.fallbackUsed ? `<div class="meta u-mt-6">当前已自动回退到本地示例源（原因：${esc(cfg.fallbackReason || '远端不可达')}）</div>` : ''}
        <div class="row u-mt-8" style="gap:8px">
          <button type="button" class="small primary" id="mktSaveSourceBtn">💾 保存并刷新索引</button>
        </div>
      </div>

      <div class="sess-drawer-card">
        <h4>🧩 新建本地插件模板（支持直接提交 PR）</h4>
        <div class="meta u-mb-8">在数据目录生成包含 <code>extension.json</code>、<code>index.mjs</code>、<code>README.md</code>、<code>LICENSE</code> 的标准插件骨架。每个插件归属左侧四大模块之一，并对应一个功能胶囊。</div>
        <label for="mktNewId">插件 ID *（小写字母开头，小写字母/数字/-）</label>
        <input type="text" id="mktNewId" placeholder="例如 my-cool-helper">
        <label for="mktNewName" class="u-mt-6">插件显示名称（即胶囊名）*</label>
        <input type="text" id="mktNewName" placeholder="例如 群聊实用小助手">
        <label for="mktNewModule" class="u-mt-6">所属侧边栏模块 *</label>
        <select id="mktNewModule">${modOpts}</select>
        <label for="mktNewDesc" class="u-mt-6">功能简介</label>
        <input type="text" id="mktNewDesc" placeholder="一句话描述插件用途">
        <div class="row u-mt-8" style="gap:8px;align-items:center">
          <button type="button" class="small primary" id="mktCreateScaffoldBtn">✨ 一键生成并热加载</button>
          <span class="meta" id="mktScaffoldMsg"></span>
        </div>
      </div>

      <div class="sess-drawer-card">
        <h4>📦 提交 PR 上架规范摘要</h4>
        <div class="meta">1. 必须包含 <code>extension.json</code>、<code>index.mjs</code>、<code>README.md</code>、<code>LICENSE</code>。</div>
        <div class="meta">2. <code>module</code> 必填：取值为 <code>daily</code> / <code>behavior</code> / <code>channels</code> / <code>ops</code>（其他功能统一填 <code>ops</code>）。</div>
        <div class="meta">3. <code>capabilities</code> 如实声明敏感权限（<code>network</code> / <code>filesystem</code> / <code>process</code> / <code>onebot</code> / <code>external-mcp</code>）。</div>
        <div class="meta">4. 提交前运行 <code>npm run market:check</code> 验证可读性与试加载通过。</div>
      </div>`;
  }

  bindMarketBodyEvents();

  if (marketHighlightPluginId) {
    const targetCard = body.querySelector(`[data-mkt-card-id="${CSS.escape(marketHighlightPluginId)}"]`);
    if (targetCard && targetCard.scrollIntoView) {
      targetCard.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }
}

function bindMarketBodyEvents() {
  const body = document.getElementById('marketBody');
  if (!body) return;

  document.getElementById('mktJumpAllBtn')?.addEventListener('click', () => {
    marketTab = 'all';
    renderMarketBody();
  });
  document.getElementById('mktJumpDevBtn')?.addEventListener('click', () => {
    marketTab = 'source';
    renderMarketBody();
  });
  document.getElementById('mktSearchInput')?.addEventListener('input', (ev) => {
    marketQuery = ev.target.value || '';
    const pos = ev.target.selectionStart;
    renderMarketBody();
    const nextInp = document.getElementById('mktSearchInput');
    if (nextInp) {
      nextInp.focus();
      if (typeof pos === 'number') nextInp.setSelectionRange(pos, pos);
    }
  });
  body.querySelectorAll('[data-mkt-mod]').forEach((btn) => btn.addEventListener('click', () => {
    marketFilterMod = btn.dataset.mktMod || '';
    renderMarketBody();
  }));
  body.querySelectorAll('[data-mkt-open-capsule]').forEach((btn) => btn.addEventListener('click', () => {
    const cid = btn.dataset.mktOpenCapsule;
    if (!cid) return;
    closeExtensionMarket();
    if (typeof setConsolePage === 'function') {
      setConsolePage(cid);
    }
  }));
  body.querySelectorAll('[data-mkt-install]').forEach((btn) => btn.addEventListener('click', () => {
    void installMarketExtension(btn.dataset.mktInstall);
  }));
  body.querySelectorAll('[data-mkt-remove]').forEach((btn) => btn.addEventListener('click', () => {
    void uninstallMarketExtension(btn.dataset.mktRemove);
  }));
  body.querySelectorAll('[data-mkt-cfg]').forEach((btn) => btn.addEventListener('click', () => {
    const id = btn.dataset.mktCfg;
    closeExtensionMarket();
    if (typeof window.openExtensionSettingsInOps === 'function') {
      window.openExtensionSettingsInOps(id);
    }
  }));
  body.querySelectorAll('[data-mkt-toggle]').forEach((btn) => btn.addEventListener('click', async () => {
    const id = btn.dataset.mktToggle;
    const enabled = btn.dataset.next === '1';
    btn.disabled = true;
    try {
      const r = await api('/api/extensions/toggle', 'POST', { id, enabled });
      if (r?.ok) {
        if (typeof renderExtensionsTable === 'function') renderExtensionsTable(r);
        await refreshExtensionMarket({ force: false });
        showConsoleToast(`扩展 ${id} 已${enabled ? '启用' : '停用'}`);
      } else {
        await uiAlert('❌ ' + (r?.error || '操作失败'));
      }
    } finally {
      btn.disabled = false;
    }
  }));

  document.getElementById('mktSaveSourceBtn')?.addEventListener('click', async () => {
    const sourceMode = document.getElementById('mktSourceMode')?.value || 'auto';
    const registryUrl = document.getElementById('mktRegistryUrl')?.value || '';
    const r = await api('/api/extensions/market/config', 'POST', { sourceMode, registryUrl });
    if (!r?.ok) {
      await uiAlert('❌ ' + (r?.error || '保存失败'));
      return;
    }
    await refreshExtensionMarket({ force: true });
    showConsoleToast('✅ 已切换插件市场索引源');
  });

  document.getElementById('mktCreateScaffoldBtn')?.addEventListener('click', async () => {
    const id = document.getElementById('mktNewId')?.value?.trim() || '';
    const name = document.getElementById('mktNewName')?.value?.trim() || '';
    const module = document.getElementById('mktNewModule')?.value || 'ops';
    const description = document.getElementById('mktNewDesc')?.value?.trim() || '';
    const msgEl = document.getElementById('mktScaffoldMsg');
    const r = await api('/api/extensions/scaffold', 'POST', { id, name, module, description });
    if (!r?.ok) {
      if (msgEl) {
        msgEl.textContent = '❌ ' + (r?.error || '生成失败');
        msgEl.className = 'meta err';
      }
      return;
    }
    if (typeof renderExtensionsTable === 'function') renderExtensionsTable(r);
    await refreshExtensionMarket({ force: false });
    showConsoleToast(`✨ 已创建并加载扩展 ${r.id}`);
    marketTab = 'installed';
    renderMarketBody();
  });
}

function startMarketProgressPoll() {
  stopMarketProgressPoll();
  const wrap = document.getElementById('marketProgressWrap');
  const textEl = document.getElementById('marketProgressText');
  const pctEl = document.getElementById('marketProgressPct');
  const fillEl = document.getElementById('marketProgressFill');
  if (wrap) wrap.hidden = false;

  const tick = async () => {
    try {
      const r = await api('/api/extensions/market/progress');
      const p = r?.progress;
      if (!p) return;
      const stageMap = { index: '校验索引', download: '下载安装包', install: '校验并解压', start: '热加载插件' };
      const batchTxt = p.batch ? `(${p.batch.index}/${p.batch.total}) ` : '';
      let pct = p.stage === 'index' ? 15 : (p.stage === 'install' ? 75 : (p.stage === 'start' ? 92 : 40));
      if (p.stage === 'download' && p.total > 0) {
        pct = Math.max(20, Math.min(70, Math.round((p.received / p.total) * 50) + 20));
      }
      if (textEl) textEl.textContent = `${batchTxt}${p.name || p.id} · ${stageMap[p.stage] || '处理中'}…`;
      if (pctEl) pctEl.textContent = `${pct}%`;
      if (fillEl) fillEl.style.width = `${pct}%`;
    } catch {}
  };
  void tick();
  marketPollTimer = setInterval(tick, 350);
}

function stopMarketProgressPoll() {
  if (marketPollTimer) {
    clearInterval(marketPollTimer);
    marketPollTimer = null;
  }
  const wrap = document.getElementById('marketProgressWrap');
  if (wrap) wrap.hidden = true;
}

async function installMarketExtension(id, confirmCapabilities = false) {
  if (!id || marketBusy) return;
  marketBusy = true;
  renderMarketBody();
  startMarketProgressPoll();
  try {
    const r = await api('/api/extensions/market/install', 'POST', { id, confirmCapabilities });
    if (r?.needConfirm) {
      stopMarketProgressPoll();
      const caps = (r.capabilityDetails || []).map((c) => `• ${c.label}：${c.description}`).join('\n');
      const ok = await uiConfirm(`插件「${r.name || id}」v${r.version} 声明了以下运行权限：\n\n${caps}\n\n确认信任并安装该插件吗？`);
      if (ok) {
        marketBusy = false;
        await installMarketExtension(id, true);
        return;
      }
      return;
    }
    if (!r?.ok) {
      await uiAlert('❌ ' + (r?.error || r?.message || '安装失败'));
      return;
    }
    if (typeof renderExtensionsTable === 'function') renderExtensionsTable(r);
    await refreshExtensionMarket({ force: false });
    showConsoleToast(`✅ ${r.message || `已安装 ${id}`}`);
  } finally {
    stopMarketProgressPoll();
    marketBusy = false;
    if (marketDrawerOpen) renderMarketBody();
  }
}

async function uninstallMarketExtension(id) {
  if (!id || marketBusy) return;
  const ok = await uiConfirm(`确认卸载商店插件「${id}」？\n\n插件源码将安全归档到 extensions/.trash/，可在需要时找回。`);
  if (!ok) return;
  const purge = await uiConfirm('是否同时清除该插件保存的配置与启停记录？\n\n点「确定」彻底清除配置；点「取消」仅卸载源码并保留设置。');
  marketBusy = true;
  if (marketDrawerOpen) renderMarketBody();
  try {
    const r = await api('/api/extensions/market/remove', 'POST', { id, purge });
    if (!r?.ok) {
      await uiAlert('❌ ' + (r?.error || r?.message || '卸载失败'));
      return;
    }
    if (typeof renderExtensionsTable === 'function') renderExtensionsTable(r);
    await refreshExtensionMarket({ force: false });
    showConsoleToast(`🗑️ ${r.message || `已卸载 ${id}`}`);
  } finally {
    marketBusy = false;
    if (marketDrawerOpen) renderMarketBody();
  }
}

async function refreshExtensionMarket({ force = false } = {}) {
  try {
    const url = force ? '/api/extensions/market/list?force=1' : '/api/extensions/market/list';
    const r = await api(url);
    if (r?.ok) {
      marketState = r;
      if (Array.isArray(r.extensions) && typeof window.syncInstalledExtensionsData === 'function') {
        window.syncInstalledExtensionsData(r);
      }
      updateTopbarMarketBadge();
      if (marketDrawerOpen) renderMarketBody();
    } else if (marketDrawerOpen) {
      const body = document.getElementById('marketBody');
      if (body) body.innerHTML = `<div class="meta err">❌ ${esc(r?.error || '读取插件商店失败')}</div>`;
    }
  } catch (err) {
    if (marketDrawerOpen) {
      const body = document.getElementById('marketBody');
      if (body) body.innerHTML = `<div class="meta err">❌ ${esc(err?.message || String(err))}</div>`;
    }
  }
}

async function openExtensionMarket({ tab = 'current', module = '', highlightId = '' } = {}) {
  marketDrawerOpen = true;
  if (tab) marketTab = tab;
  if (module !== undefined && module !== '') marketFilterMod = module;
  marketHighlightPluginId = highlightId || '';
  const drawer = document.getElementById('marketDrawer');
  const backdrop = document.getElementById('marketDrawerBackdrop');
  if (drawer) {
    drawer.hidden = false;
    requestAnimationFrame(() => {
      drawer.classList.add('is-open');
      backdrop?.classList.add('is-open');
    });
  }
  renderMarketBody();
  await refreshExtensionMarket({ force: false });
}

function openMarketDrawerForPlugin(moduleId, pluginId) {
  const curMod = marketCurrentModuleId();
  if (moduleId && moduleId === curMod) {
    void openExtensionMarket({ tab: 'current', highlightId: pluginId || '' });
  } else {
    void openExtensionMarket({ tab: 'all', module: moduleId || '', highlightId: pluginId || '' });
  }
}

function closeExtensionMarket() {
  marketDrawerOpen = false;
  marketHighlightPluginId = '';
  stopMarketProgressPoll();
  const drawer = document.getElementById('marketDrawer');
  const backdrop = document.getElementById('marketDrawerBackdrop');
  backdrop?.classList.remove('is-open');
  if (drawer) {
    drawer.classList.remove('is-open');
    setTimeout(() => {
      if (!marketDrawerOpen) drawer.hidden = true;
    }, 220);
  }
}

window.openExtensionMarket = openExtensionMarket;
window.openMarketDrawerForPlugin = openMarketDrawerForPlugin;
window.closeExtensionMarket = closeExtensionMarket;
window.refreshExtensionMarket = refreshExtensionMarket;
window.uninstallMarketExtension = uninstallMarketExtension;
window.onConsolePageChangedForMarket = () => {
  updateTopbarMarketBadge();
  if (marketDrawerOpen && marketTab === 'current') {
    renderMarketBody();
  }
};

document.getElementById('openMarketBtn')?.addEventListener('click', () => {
  void openExtensionMarket({ tab: 'current' });
});
document.getElementById('marketCloseBtn')?.addEventListener('click', closeExtensionMarket);
document.getElementById('marketDrawerBackdrop')?.addEventListener('click', closeExtensionMarket);
document.getElementById('marketRefreshBtn')?.addEventListener('click', () => {
  void refreshExtensionMarket({ force: true });
});
document.getElementById('marketUpdateAllBtn')?.addEventListener('click', async () => {
  if (marketBusy) return;
  marketBusy = true;
  renderMarketBody();
  startMarketProgressPoll();
  try {
    const r = await api('/api/extensions/market/update-all', 'POST', {});
    if (typeof renderExtensionsTable === 'function') renderExtensionsTable(r);
    await refreshExtensionMarket({ force: false });
    showConsoleToast(r?.ok ? `✅ ${r.message}` : `⚠️ ${r?.message || r?.error || '更新部分失败'}`);
  } finally {
    stopMarketProgressPoll();
    marketBusy = false;
    if (marketDrawerOpen) renderMarketBody();
  }
});
document.getElementById('marketMainTabs')?.addEventListener('click', (ev) => {
  const btn = ev.target?.closest?.('[data-market-tab]');
  if (!btn) return;
  marketHighlightPluginId = '';
  marketTab = btn.dataset.marketTab || 'current';
  renderMarketBody();
});
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && marketDrawerOpen) closeExtensionMarket();
});

// 控制台就绪后后台轻量同步一次商店角标，不阻塞首屏渲染
setTimeout(() => {
  updateTopbarMarketBadge();
  void refreshExtensionMarket({ force: false });
}, 700);
