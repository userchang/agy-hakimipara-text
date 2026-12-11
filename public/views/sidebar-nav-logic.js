// Pure logic for sidebar module grouping, max-5 capsule folding, drag reordering, and drawer mode.
// Designed to run both in browser classic <script defer> (attaching to globalThis.SidebarNavLogic)
// and in Node.js unit tests via vm / import.
(function (rootScope) {
  'use strict';

  var MAX_VISIBLE_CAPSULES = 5;

  var SIDEBAR_MODULES = [
    { id: 'daily', label: '日常工作台' },
    { id: 'behavior', label: '聊天行为' },
    { id: 'channels', label: '接入与频道' },
    { id: 'ops', label: '管理与运维' },
  ];

  var DEFAULT_VIEW_TO_MODULE = {
    overview: 'daily',
    live: 'daily',
    persona: 'daily',
    memory: 'daily',
    'plg-daily-brief': 'daily',
    'plg-daily-mood': 'daily',
    'plg-daily-diary': 'daily',
    'plg-daily-schedule': 'daily',
    'plg-daily-notes': 'daily',
    'social-v2': 'behavior',
    'social-v1': 'behavior',
    slang: 'behavior',
    'plg-behavior-rhythm': 'behavior',
    'plg-behavior-meme': 'behavior',
    'plg-behavior-topic': 'behavior',
    'plg-behavior-emotion': 'behavior',
    'plg-behavior-guard': 'behavior',
    onboarding: 'channels',
    sessions: 'channels',
    bilibili: 'channels',
    douyin: 'channels',
    ncm: 'channels',
    'plg-channels-wechat': 'channels',
    'plg-channels-telegram': 'channels',
    'plg-channels-discord': 'channels',
    'plg-channels-rss': 'channels',
    'plg-channels-webhook': 'channels',
    usage: 'ops',
    access: 'ops',
    operations: 'ops',
    reference: 'ops',
    'plg-ops-health': 'ops',
    'plg-ops-backup': 'ops',
    'plg-ops-audit': 'ops',
    'plg-ops-quota': 'ops',
    'plg-ops-sandbox': 'ops',
  };

  function normalizeSidebarMode(mode) {
    return mode === 'drawer' ? 'drawer' : 'list';
  }

  function normalizeModuleId(moduleId) {
    for (var i = 0; i < SIDEBAR_MODULES.length; i++) {
      if (SIDEBAR_MODULES[i].id === moduleId) return moduleId;
    }
    return SIDEBAR_MODULES[0].id;
  }

  /**
   * Merge a saved capsule order with currently existing capsule IDs in a module.
   * Preserves saved ordering for known IDs, drops removed IDs, and appends newly added (plugin) IDs.
   */
  function applyModuleOrder(currentIds, savedIds) {
    var list = Array.isArray(currentIds) ? currentIds.filter(Boolean) : [];
    var seen = new Set();
    var uniqueCurrent = [];
    for (var i = 0; i < list.length; i++) {
      var id = String(list[i]);
      if (!seen.has(id)) {
        seen.add(id);
        uniqueCurrent.push(id);
      }
    }
    if (!Array.isArray(savedIds) || savedIds.length === 0) {
      return uniqueCurrent;
    }
    var currentSet = new Set(uniqueCurrent);
    var ordered = [];
    var placed = new Set();
    for (var j = 0; j < savedIds.length; j++) {
      var sid = String(savedIds[j] || '');
      if (currentSet.has(sid) && !placed.has(sid)) {
        ordered.push(sid);
        placed.add(sid);
      }
    }
    for (var k = 0; k < uniqueCurrent.length; k++) {
      var cid = uniqueCurrent[k];
      if (!placed.has(cid)) {
        ordered.push(cid);
        placed.add(cid);
      }
    }
    return ordered;
  }

  /**
   * Reorder a single item within a list from its current position to targetIndex.
   */
  function reorderItemInList(ids, movedId, targetIndex) {
    var list = Array.isArray(ids) ? ids.slice() : [];
    var fromIndex = list.indexOf(movedId);
    if (fromIndex < 0) return list;
    var clamped = Math.max(0, Math.min(list.length - 1, Math.trunc(Number(targetIndex) || 0)));
    if (fromIndex === clamped) return list;
    list.splice(fromIndex, 1);
    list.splice(clamped, 0, movedId);
    return list;
  }

  /**
   * Determine visible and collapsed capsules for a module.
   * - In 'drawer' mode, all enabled capsules are shown (no 5-item cap).
   * - In 'list' mode, up to maxVisible (default 5) capsules are shown unless expanded.
   *   If activeId is beyond the fold while collapsed, we either expand or include it cleanly.
   */
  function computeModuleVisibility(visibleIds, options) {
    var opts = options || {};
    var ids = Array.isArray(visibleIds) ? visibleIds.slice() : [];
    var mode = normalizeSidebarMode(opts.mode);
    var maxVisible = Number.isFinite(Number(opts.maxVisible)) && Number(opts.maxVisible) > 0
      ? Math.trunc(Number(opts.maxVisible))
      : MAX_VISIBLE_CAPSULES;
    var expanded = Boolean(opts.expanded);
    var activeId = opts.activeId ? String(opts.activeId) : '';

    if (mode === 'drawer' || ids.length <= maxVisible) {
      return {
        shownIds: ids,
        hiddenIds: [],
        hasOverflow: false,
        hiddenCount: 0,
        isExpanded: expanded,
        autoExpandedForActive: false,
      };
    }

    var activeIndex = activeId ? ids.indexOf(activeId) : -1;
    var effectiveExpanded = expanded || activeIndex >= maxVisible;

    if (effectiveExpanded) {
      return {
        shownIds: ids,
        hiddenIds: [],
        hasOverflow: true,
        hiddenCount: 0,
        isExpanded: true,
        autoExpandedForActive: !expanded && activeIndex >= maxVisible,
      };
    }

    return {
      shownIds: ids.slice(0, maxVisible),
      hiddenIds: ids.slice(maxVisible),
      hasOverflow: true,
      hiddenCount: ids.length - maxVisible,
      isExpanded: false,
      autoExpandedForActive: false,
    };
  }

  /**
   * Resolve which module owns a view ID (supports custom dynamic mappings for plugin capsules).
   */
  function resolveDrawerModuleForView(viewId, dynamicViewMap) {
    var key = String(viewId || '').trim();
    if (!key) return SIDEBAR_MODULES[0].id;
    if (dynamicViewMap && typeof dynamicViewMap === 'object' && dynamicViewMap[key]) {
      return normalizeModuleId(dynamicViewMap[key]);
    }
    if (DEFAULT_VIEW_TO_MODULE[key]) {
      return DEFAULT_VIEW_TO_MODULE[key];
    }
    if (key.indexOf('plg-daily-') === 0) return 'daily';
    if (key.indexOf('plg-behavior-') === 0) return 'behavior';
    if (key.indexOf('plg-channels-') === 0) return 'channels';
    if (key.indexOf('plg-ops-') === 0) return 'ops';
    return SIDEBAR_MODULES[0].id;
  }

  /**
   * Integrate a 1D damped harmonic spring toward target using semi-implicit Euler
   * with sub-stepping so animation remains smooth and unconditionally stable.
   */
  function stepSpring1D(value, velocity, target, dt, stiffness, damping) {
    var safeDt = Math.min(0.032, Math.max(0.001, Number(dt) || 0.016));
    var k = Number.isFinite(stiffness) ? stiffness : 520;
    var c = Number.isFinite(damping) ? damping : 38;
    var v = Number(value) || 0;
    var vel = Number(velocity) || 0;
    var tgt = Number(target) || 0;
    var subDt = safeDt * 0.5;
    for (var s = 0; s < 2; s++) {
      var force = -k * (v - tgt) - c * vel;
      vel += force * subDt;
      v += vel * subDt;
    }
    return { value: v, velocity: vel };
  }

  /**
   * Softly rubber-band horizontal pointer excursion within [-maxOffset, +maxOffset].
   */
  function computeRubberBandOffset(deltaX, maxOffset) {
    var limit = Number.isFinite(maxOffset) && maxOffset > 0 ? maxOffset : 7;
    var dx = Number(deltaX) || 0;
    if (Math.abs(dx) < 0.01) return 0;
    return Math.tanh(dx / (limit * 3.2)) * limit;
  }

  /**
   * Compute subtle tactile tilt angle (degrees) from vertical drag velocity (px/s).
   */
  function computeDragTiltDeg(velocityY, maxDeg) {
    var limit = Number.isFinite(maxDeg) && maxDeg > 0 ? maxDeg : 1.75;
    var vy = Number(velocityY) || 0;
    if (Math.abs(vy) < 8) return 0;
    return Math.tanh(vy / 720) * limit;
  }

  var api = {
    MAX_VISIBLE_CAPSULES: MAX_VISIBLE_CAPSULES,
    SIDEBAR_MODULES: SIDEBAR_MODULES,
    DEFAULT_VIEW_TO_MODULE: DEFAULT_VIEW_TO_MODULE,
    normalizeSidebarMode: normalizeSidebarMode,
    normalizeModuleId: normalizeModuleId,
    applyModuleOrder: applyModuleOrder,
    reorderItemInList: reorderItemInList,
    computeModuleVisibility: computeModuleVisibility,
    resolveDrawerModuleForView: resolveDrawerModuleForView,
    stepSpring1D: stepSpring1D,
    computeRubberBandOffset: computeRubberBandOffset,
    computeDragTiltDeg: computeDragTiltDeg,
  };

  rootScope.SidebarNavLogic = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
