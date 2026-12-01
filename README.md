# 标题编号

> [!NOTE] 中文说明
> **标题编号**：为 Markdown 标题生成多级数字编号（1.1.1），层级区间连贯可选（默认 H2-H6），阅读视图与实时预览均生效，frontmatter 按文档覆盖全局设置，可自动重新编号。

为 Markdown 标题生成多级数字编号（如 `1.1.1`），起始层级与结束层级双滑条联动（区间内连贯不断开，默认 H2-H6 跳过文档大标题），可自定义起始值与分隔符。编辑或打开文档后自动重新编号（延迟可配置），阅读视图同样生效；单篇文档可在 frontmatter 写 `off` 豁免，或用一行紧凑配置覆盖全局设置。

> English description below for review purposes. / 以下为英文说明，用于过审。

Generate hierarchical numbers for Markdown headings (e.g. `1.1.1`) with a contiguous, slider-configurable heading level range (H1-H6, default H2-H6), custom start value and separator. Documents renumber automatically on edit or open with a configurable delay, including in Reading view; a per-document `off` in frontmatter opts out, and one compact frontmatter line can override global settings.

## 功能特性

- **连贯层级区间**：起始 / 结束层级双滑条联动（H1-H6，默认 H2-H6），区间内层级连贯不断开，跳过文档大标题
- **阅读视图可用**：阅读模式下走磁盘原子写回并刷新预览，打开、滚动、切标签、切回阅读、手动命令都会稳定显示编号（不再依赖隐藏编辑器缓冲）
- **数字多级编号**：编号栈算法生成 `1.1.1` 式编号，同级递增、升级压层、降级弹层；跨级跳层自动压缩层级，不制造空号（如 H2→H4 输出 `2.1`，后续 H3 为 `2.2`）
- **保守剥离旧编号**：支持 `1.`、`1、`、`1）`、`（一）`、`一、`、`1.1.` 等中英文手写编号；年份 `2024.`、版本号 `1.0` / `3.5` 不会被误删，宁可保留正文
- **frontmatter 覆盖**：文档 frontmatter 一行 `number headings: 1.1` 即可按文档覆盖全局设置，优先级最高，`off` 一键停用
- **自动编号**：编辑或打开文档后按可配置延迟（0.5-3 秒）自动重新编号，默认全文档生效（事件驱动无轮询，frontmatter 写 off 可对单篇豁免）
- **单事务提交**：源码 / 实时预览模式下所有修改一次事务写入，文本无变化不产生变更（不污染撤销栈），重跑先剥离旧编号
- **编号移除**：一键清除所有编号前缀，保留标题原文

### Features

- Contiguous level range: start / end level dual sliders linked (H1-H6, default H2-H6, skipping the document title)
- Works in Reading view: numbering is written to disk and the preview is refreshed, so it stays visible on open, scroll, tab switch and manual commands
- Multi-level numeric numbering via a numbering stack; skipped levels are compressed so no empty numbers appear (H2→H4 yields `2.1`, the next H3 becomes `2.2`)
- Conservative old-prefix stripping: supports `1.`, `1、`, `1）`, `（一）`, `一、`, `1.1.` and similar; years like `2024.` and versions like `1.0` / `3.5` are preserved
- Frontmatter override: one line like `number headings: 1.1` overrides global settings per document; `off` disables
- Auto renumbering: documents renumber after a configurable delay (0.5-3s) on edit or open, enabled for all documents by default (event-driven, no polling; a per-file `off` in frontmatter opts out)
- Single transaction commit in source / live preview; unchanged text produces no changes (undo-stack friendly); re-running strips old numbers first
- Remove all numbering with one command

## 安装

### 方式一：从 Obsidian 社区目录安装（推荐）

1. 打开 Obsidian 设置 → 社区插件
2. 点击「浏览」，搜索 "XU Number Headings"
3. 点击「安装」，然后「启用」

### 方式二：手动安装

1. 从 [最新 Release](https://github.com/xcloud-ai/xu-number-headings/releases) 下载 `main.js`、`manifest.json`、`styles.css` 三个文件
2. 在 vault 中创建目录 `.obsidian/plugins/xu-number-headings/`
3. 将三个文件放入该目录
4. 打开 Obsidian 设置 → 社区插件，找到 XU Number Headings 并开启

### Installation

**From Obsidian Community Directory:**
1. Open Obsidian Settings → Community Plugins
2. Click "Browse" and search for "XU Number Headings"
3. Click "Install", then "Enable"

**Manual Installation:**
1. Download `main.js`, `manifest.json`, `styles.css` from the [latest release](https://github.com/xcloud-ai/xu-number-headings/releases)
2. Put them in `<vault>/.obsidian/plugins/xu-number-headings/`
3. Enable in Settings → Community Plugins

## 使用方法

### 编号

1. 打开目标文档（源码 / 实时预览 / 阅读视图均可），`Ctrl+P` 打开命令面板，搜索「编号所有标题」
2. 执行后按当前设置（或文档 frontmatter 覆盖）为层级区间内的标题生成编号；重复执行会先剥离旧编号再生成新编号
3. 需要时可先在设置中调整层级区间，或绑定快捷键

### 移除编号

1. `Ctrl+P` 搜索「移除所有编号」并执行
2. 所有可识别编号前缀被清除，标题文字保留；手动命令会取消排队中的自动编号，避免 2 秒后又被加回来

### 保存设置到 frontmatter

1. 调整好全局设置后，`Ctrl+P` 搜索「保存设置到 frontmatter」
2. 当前设置以紧凑格式写入本文档 frontmatter，此后本文档使用自己的配置：

```yaml
---
number headings: "first-level 2, max 4, 1.1)"
---
```

### 自动编号

默认对**所有文档**生效：编辑或打开文档后，按设置的延迟自动重新编号（事件驱动，无轮询）。不想自动编号的文档在 frontmatter 写 `off` 豁免：

```yaml
---
number headings: off
---
```

### frontmatter 配置格式

逗号分隔的紧凑串，兼容社区插件 Number Headings 的写法：

| 片段 | 含义 | 示例 |
|------|------|------|
| 样式串 | 编号样式，`_` 开头表示跳过一级，末尾符号为分隔符 | `1.1`、`A.a)`、`_1.I:` |
| `first-level N` | 从第 N 级标题开始编号 | `first-level 2` |
| `start-at N` | 首个编号层级起始值 | `start-at 3` |
| `max N` | 编号到第 N 级为止（1-6） | `max 4` |
| `auto` | （兼容写法）开启自动编号——当前版本默认全文档生效 | `auto` |
| `off` | 本文档停用（含豁免自动编号） | `off` |

### Usage

1. Open the target document (source, live preview or reading view), press `Ctrl+P` and run "Number all headings"; headings within the configured level range are numbered, re-running strips old numbers first
2. "Remove numbering" clears all recognizable number prefixes; a manual command also cancels pending auto-numbering so it does not come back two seconds later
3. "Save settings to frontmatter" writes the current settings as one compact frontmatter line for this document
4. All documents renumber automatically after the configured delay on edit or open; add `number headings: off` to a document's frontmatter to opt out

## 设置说明

| 设置项 | 说明 |
|--------|------|
| 界面语言 | 中文 / English 切换 |
| 起始层级 | 从该级标题开始编号（默认 H2，跳过文档大标题） |
| 结束层级 | 编号到该级为止，区间内连贯不断开（双滑条联动保证起始 ≤ 结束） |
| 分隔符 | `.` `:` `-` `—` `)` 五种 |
| 起始编号 | 首个编号层级的起始值 |
| 自动编号延迟 | 编辑 / 外部修改后自动编号的防抖延迟（0.5 / 1 / 2 / 3 秒） |
| 打开文档延迟 | 打开文档后首次编号扫描的延迟（1 / 2 / 3 / 5 秒） |
| 使用文档 | GitHub 仓库链接 |

## 命令列表

| 命令 | 作用 |
|------|------|
| 编号所有标题 | 按当前设置（或文档 frontmatter 覆盖）为层级区间内标题生成编号，重复执行先剥离旧编号再生成；阅读视图同样生效 |
| 移除所有编号 | 清除所有可识别的编号前缀，标题文字保留 |
| 保存设置到 frontmatter | 当前全局设置以紧凑格式写入本文档 frontmatter，此后本文档使用自己的配置 |

## 与社区插件 Number Headings 的差异

本插件参考 [number-headings-obsidian](https://github.com/onlyafly/number-headings-obsidian) 的核心算法重写，主要差异：

| | Number Headings | 本插件 |
|---|---|---|
| 自动编号 | 全局开关 + 10 秒轮询全文 | 编辑 / 打开事件驱动 + 可配置防抖延迟，默认全文档生效，单篇 off 豁免 |
| 阅读视图 | 依赖编辑器缓冲 | 磁盘原子写回 + 预览刷新，打开 / 滚动 / 切标签稳定生效 |
| 层级范围 | first-level + max 分开配置 | 起始 / 结束双滑条联动，区间连贯默认 H2-H6 |
| 跨级跳层 | 可能产生空号 | 自动压缩层级，不制造空号 |
| 旧编号剥离 | 宽松匹配 | 保守匹配，年份 / 版本号不误删 |
| 单条解析失败 | 中断整批 | 跳过该条继续，不中断 |
| 提交方式 | 逐个替换 | 单事务批量提交，经济替换 |
| 界面 | 英文 | 中英双语可切换 |
| 兼容性 | — | frontmatter 紧凑配置格式与其兼容，可直接迁移 |

## 技术说明

- `main.js` 为发布产物（esbuild 打包，CJS，external obsidian）
- `main.ts` 为唯一构建源；仓库只保留源码，构建需本地安装 `obsidian`、`esbuild`、`typescript`
- 构建示例：`npx esbuild main.ts --bundle --external:obsidian --format=cjs --target=es2018 --minify --outfile=main.js`
- 编号核心纯函数实现，无第三方运行时依赖，可独立单元测试
- 兼容移动端（`isDesktopOnly: false`）

## 已知限制

- **Setext 标题不编号**：`标题` + `===` / `---` 形式的标题不会编号。若在其行首插入 `1. `，Markdown 会把它解析成有序列表，破坏原标题语义，因此明确不支持；请改用 ATX 标题（`## 标题`）。
- **裸多级旧编号**：不带尾分隔符的旧编号（如 `1.1 标题`）仅在它与当前位置应生成的编号一致时才会被剥离；移动标题后留下的旧编号可能保留，以避免把 `1.0`、`3.5` 这类版本号误当编号删除。
- **空标题不编号**：`## ` 这类没有标题文字的标题会被跳过，不占用编号。
- **1-3 空格缩进的 ATX 标题**会正常编号并保留缩进；4 空格及以上按缩进代码块处理。

### Known Limitations

- **Setext headings are not numbered**: headings written as `Title` + `===` / `---` are skipped, because prefixing them with `1. ` would turn the line into an ordered list and change its meaning. Use ATX headings (`## Title`).
- **Bare multi-level legacy prefixes**: a legacy prefix without a trailing separator (e.g. `1.1 Title`) is stripped only when it equals the number computed for that position. Stale prefixes are kept to avoid deleting versions such as `1.0` or `3.5`.
- **Empty headings are skipped**: headings like `## ` without text are not numbered.
- ATX headings indented by 1-3 spaces are numbered with their indentation preserved; 4+ spaces are treated as an indented code block.

## 许可证

MIT License - Copyright (c) 2026 旭说
