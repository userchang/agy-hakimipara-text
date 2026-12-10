# AGY哈基米控制台 · 插件市场规范与 PR 上架指南

本文档定义 `agy-hakimipara` 扩展插件的目录结构、模块归属规则、能力权限声明以及通过 GitHub PR 提交到社区插件市场的完整流程。

---

## 一、目录结构（提交 PR 的最小单位）

每个插件必须是一个独立的目录（目录名与 `extension.json` 中的 `id` 完全一致）：

```text
extensions/<id>/
├── extension.json   # 必填：插件清单、所属控制台模块、权限声明
├── index.mjs        # 必填：ES 模块入口（export default { ... }）
├── README.md        # 必填：功能说明、用法及访问的外部网址
└── LICENSE          # 必填：开源许可证（如 MIT）
```

---

## 二、所属模块声明规则（`module` 必填）

为了适配控制台的「简洁模式」与顶部上下文商店入口，**每个插件必须在 `extension.json` 中显式声明它属于控制台哪个功能模块**：

| `module` 值 | 控制台页面 | 适用扩展方向 |
|---|---|---|
| `overview` | 运行总览 | 总览卡片、快捷工具、状态监控 |
| `live` | 实时围观（日常围观） | 消息围观、关键词哨兵、实时互动 |
| `persona` | 猫猫形象 | 人设互动、趣味签文、表情与形象 |
| `memory` | 长期记忆 | 记忆检索、画像整理、笔记 |
| `social-v2` | 发言模式 | 群聊触发、节奏策略、互动命令 |
| `slang` | 黑话词库 | 词库采集、热梗解释、审查 |
| `onboarding` | 机器人接入 | 协议端辅助、接入诊断 |
| `sessions` | 群聊与白名单 | 群聊管理、会话工具、权限辅助 |
| `bilibili` | B站接入 | B站视频、动态与互动 |
| `douyin` | 刷抖音 | 抖音浏览、兴趣与日报 |
| `usage` | 令牌与花费 | 用量分析、账单提醒、成本优化 |
| `access` | 访问与安全 | 访问策略、安全审计、防护 |
| `operations` | **调试与运维（默认兜底）** | 通用工具、诊断命令及**一切不属于上述分类的新功能** |

> **兜底规则**：如果某个插件不属于当前已知的任何控制台功能模块，或未在规范分类内，提交与运行时一律统一归类挂载到 **`operations`（调试与运维）**。

---

## 三、`extension.json` 字段规范

```json
{
  "id": "persona-fortune",
  "name": "猫猫形象 · 今日运势签",
  "version": "1.0.0",
  "description": "群友发送 /fortune 即可抽今日运势签。",
  "module": "persona",
  "tags": ["猫猫形象", "运势"],
  "author": "YourName",
  "license": "MIT",
  "api": 1,
  "minPluginVersion": "3.1.5",
  "requires": [],
  "capabilities": []
}
```

- `id`：小写字母开头，仅含小写字母、数字和 `-`（2~40 字符），与文件夹名一致。
- `version`：遵循 `x.y.z` 语义化版本；已发布版本不可原地修改，更新必须升版本号。
- `capabilities`：必须如实声明插件源码用到的敏感能力（空数组 `[]` 表示无额外敏感能力）：
  - `network`：调用 `fetch`、`node:http`、`node:https`、`node:net`
  - `filesystem`：调用 `node:fs` / `fs/promises`
  - `process`：调用 `node:child_process`
  - `dynamic-code`：调用 `eval`、`new Function`、`node:vm`
  - `plugin-config`：读取或修改宿主配置
  - `onebot`：调用 OneBot 扩展接口
  - `external-mcp`：申请在受控白名单中接入本机外部 MCP 服务

---

## 四、本地开发与提交 PR 流程

1. 在控制台点击顶部 **「商店」→「源与开发」**，使用「新建当前模块插件模板」一键在数据目录 `extensions/<id>/` 生成标准骨架并实时热加载调试。
2. 调试完成后，将 `extensions/<id>/`（注意不要包含 `.hakimi-cache/` 或 `.hakimi-source.json`）提交到社区市场仓库（如 `agy-hakimipara-mods`）对应的 PR 中（一个 PR 仅提交一个插件）。
3. 提交前在仓库根目录运行校验与打包命令：

```bash
npm run market:check
npm run market:catalog
```

4. PR 触发 GitHub Actions (`pr-check.yml`) 自动校验源码可读性、模块分类归属、能力声明一致性与试加载，并在 PR 下自动生成审核摘要；合并后由 `publish.yml` 自动打包发布 GitHub Release 并更新 `registry` 分支的 `index.json`。
