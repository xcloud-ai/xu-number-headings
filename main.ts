/*
 * XU Number Headings - main.ts (唯一构建源)
 *
 * 标题编号：标题多级自动编号（数字样式），层级区间连贯可选，frontmatter 配置覆盖。
 *
 * 本文件是插件唯一构建源（1.2.0）：
 *   1. 「编号所有标题」：按编号栈算法为层级区间内的标题生成多级数字编号
 *   2. 「移除所有编号」：清除编号前缀，保留标题文本
 *   3. 「保存设置到 frontmatter」：将当前设置以紧凑格式写入本文档，按文档覆盖全局设置
 *   4. 自动编号：编辑 / 打开文档后按可配置延迟自动编号（事件驱动无轮询），
 *      frontmatter 写 off 可对单篇豁免，frontmatter 紧凑配置可按文档覆盖全局设置
 *   5. 阅读视图：编辑器事务只改隐藏缓冲、不更新预览也不落盘，
 *      因此阅读模式一律走磁盘路径 renumberText + vault.process 原子写回，
 *      写后刷新预览；打开 / 切换视图 / 手动命令均生效
 *   6. 旧编号剥离采用保守策略：宁可保留正文，也不把年份 / 版本号误当编号删除
 *
 * 构建：npm run build（esbuild，CJS，external obsidian，target es2018，minify）
 */
import type {
  App,
  Editor,
  MarkdownView as MdView,
  TFile as TFileInstance,
} from "obsidian";

/* obsidian 运行时 API 显式 require（Obsidian 不注入全局），类型取自 obsidian 包 */
/* CJS 桥接声明：避免为两个全局标识符引入 @types/node */
declare const require: (id: string) => any;
declare const module: { exports: any };
const { Plugin, Notice, PluginSettingTab, Setting, MarkdownView, TFile } =
  require("obsidian") as typeof import("obsidian");

const PLUGIN_ID = "xu-number-headings";
const GITHUB_URL = "https://github.com/xcloud-ai/xu-number-headings";
const FM_KEY = "number headings";

// ================================================================
//  i18n (Bilingual support)  中英双语
// ================================================================

const I18N: Record<string, Record<string, string>> = {
  zh: {
    // Commands
    cmd_number: "编号所有标题",
    cmd_remove: "移除所有编号",
    cmd_save_fm: "保存设置到 frontmatter",
    // Settings - standard header
    setting_title: "XU Number Headings（标题编号）",
    setting_header_desc: "为标题生成多级数字编号（1.1.1），层级区间可选，支持 frontmatter 按文档覆盖与自动重新编号。",
    // Settings - language switcher
    setting_language: "界面语言",
    setting_language_desc: "选择设置面板的显示语言",
    lang_zh: "中文",
    lang_en: "English",
    // Settings - style
    sec_style: "编号样式",
    style_desc: "为层级区间内的标题生成连贯的多级数字编号（1.1.1）。编辑或打开文档后会按下方延迟自动编号；不想自动编号的文档可在 frontmatter 写 number headings: off 豁免。",
    setting_min_level: "起始层级",
    setting_min_level_desc: "从该级标题开始编号（默认从 H2 开始，跳过文档大标题）",
    setting_max_level: "结束层级",
    setting_max_level_desc: "编号到该级标题为止，区间内层级连贯不断开",
    level_h: "H{n}",
    setting_separator: "分隔符",
    setting_separator_desc: "编号与标题文字之间的分隔符",
    setting_start_at: "起始编号",
    setting_start_at_desc: "首个编号层级的起始值",
    setting_auto_delay: "自动编号延迟",
    setting_auto_delay_desc: "编辑或外部修改文档后，延迟该时长再执行自动编号（平衡流畅度与实时性）",
    setting_open_delay: "打开文档延迟",
    setting_open_delay_desc: "打开文档后延迟该时长再执行首次编号扫描（拉开与打开瞬间多插件初始化的间隔，避免卡顿）",
    delay_ms: "{n} 秒",
    // Settings - github
    setting_docs: "使用文档",
    setting_docs_desc: "在 GitHub 查看完整使用说明",
    btn_github: "GitHub",
    // Settings - reset
    setting_reset: "恢复默认设置",
    setting_reset_desc: "将所有设置恢复为默认值（界面语言选择会被保留）",
    btn_reset: "重置",
    notice_reset: "设置已恢复为默认值",
    // Notices
    notice_numbered: "已为 {count} 个标题编号",
    notice_removed: "已移除 {count} 个标题的编号",
    notice_no_headings: "本文档没有可处理的标题",
    notice_saved: "设置已保存到 frontmatter",
    notice_save_failed: "保存失败：{msg}",
  },
  en: {
    // Commands
    cmd_number: "Number all headings",
    cmd_remove: "Remove numbering",
    cmd_save_fm: "Save settings to frontmatter",
    // Settings - title
    setting_title: "XU Number Headings",
    setting_header_desc: "Generate multi-level numbers (1.1.1) for headings, with a configurable level range, per-document frontmatter overrides and automatic renumbering.",
    // Settings - language switcher
    setting_language: "UI Language",
    setting_language_desc: "Select the display language for settings panel",
    lang_zh: "中文",
    lang_en: "English",
    // Settings - style
    sec_style: "Numbering Style",
    style_desc: "Generate contiguous multi-level numbers (1.1.1) for headings within the level range. Documents renumber automatically on edit / open after the delay below; add number headings: off to a document's frontmatter to opt out.",
    setting_min_level: "Start level",
    setting_min_level_desc: "Start numbering from this heading level (default H2, skipping the document title)",
    setting_max_level: "End level",
    setting_max_level_desc: "Number up to this level; the range is contiguous with no gaps",
    level_h: "H{n}",
    setting_separator: "Separator",
    setting_separator_desc: "Separator between the number and the heading text",
    setting_start_at: "Start at",
    setting_start_at_desc: "Starting value of the first numbered level",
    setting_auto_delay: "Auto-number delay",
    setting_auto_delay_desc: "After editing or external changes, wait this long before renumbering (balances smoothness and freshness)",
    setting_open_delay: "Open-document delay",
    setting_open_delay_desc: "After opening a document, wait this long before the first numbering scan (avoids competing with plugin initialization at open time)",
    delay_ms: "{n}s",
    // Settings - github
    setting_docs: "Documentation",
    setting_docs_desc: "View the full manual on GitHub",
    btn_github: "GitHub",
    // Settings - reset
    setting_reset: "Reset to defaults",
    setting_reset_desc: "Restore all settings to default values (UI language choice is preserved)",
    btn_reset: "Reset",
    notice_reset: "Settings reset to defaults",
    // Notices
    notice_numbered: "Numbered {count} headings",
    notice_removed: "Removed numbering from {count} headings",
    notice_no_headings: "No headings to process in this document",
    notice_saved: "Settings saved to frontmatter",
    notice_save_failed: "Save failed: {msg}",
  },
};

const DEFAULT_SETTINGS = {
  language: "zh", // "zh" or "en"
  minLevel: 2, // 起始层级（默认 H2，跳过文档大标题）
  maxLevel: 6, // 结束层级（区间连贯，min <= max）
  separator: ".", // "." | ":" | "-" | "—" | ")"
  startAt: 1, // 首个编号层级起始值
  autoDelay: 2000, // auto 防抖延迟 ms（编辑 / 外部修改）
  openDelay: 2000, // 打开文档后首次编号扫描延迟 ms（避开打开瞬间多插件初始化）
};

// ================================================================
//  纯函数区（编号核心，与 Obsidian API 解耦，便于单测）
// ================================================================

// 罗马数字互转（1-3999，供 frontmatter 兼容解析使用，设置页不暴露）
const ROMAN_PAIRS: Array<[number, string]> = [
  [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"],
  [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
];
function romanize(n: number): string | null {
  if (!Number.isInteger(n) || n < 1 || n > 3999) return null;
  let out = "";
  for (const [v, s] of ROMAN_PAIRS) {
    while (n >= v) { out += s; n -= v; }
  }
  return out;
}
function deromanize(s: string): number | null {
  const map: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let total = 0;
  const up = String(s).toUpperCase();
  for (let i = 0; i < up.length; i++) {
    const cur = map[up[i]];
    if (cur === undefined) return null;
    const next = map[up[i + 1]];
    total += next !== undefined && cur < next ? -cur : cur;
  }
  return total > 0 && total <= 3999 ? total : null;
}

// 字母编号：1→A ... 26→Z，27→AA（供 frontmatter 兼容解析使用）
function toLetter(n: number): string | null {
  if (!Number.isInteger(n) || n < 1) return null;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}
function fromLetter(s: string): number | null {
  let n = 0;
  for (const ch of String(s).toUpperCase()) {
    const v = ch.charCodeAt(0) - 64;
    if (v < 1 || v > 26) return null;
    n = n * 26 + v;
  }
  return n > 0 ? n : null;
}

// 按样式把数值转为编号文本
function formatValue(value: number, style: string): string | null {
  if (style === "A") return toLetter(value);
  if (style === "I") return romanize(value);
  return String(value);
}

// 样式串解析："1.1" / "A.a" / "_1.1"（跳过一级）/ "1)"（自定义分隔符）
// 返回 { primaryStyle, subStyle, separator, skipTopLevel }；非法返回 null
function parseStyleString(str: string) {
  if (typeof str !== "string") return null;
  const m = str.match(/^(_?)([1AI])(?:\.([1AI]))?([.:—)])?$/);
  if (!m) return null;
  return {
    primaryStyle: m[2],
    subStyle: m[3] || m[2],
    separator: m[4] || ".",
    skipTopLevel: m[1] === "_",
  };
}

// 解析 frontmatter 紧凑配置（兼容社区插件 number-headings 格式）
// "first-level 2, start-at 2, max 6, 1.1, auto, off"
function parseFrontmatterConfig(raw: unknown) {
  const cfg: Record<string, any> = {};
  if (raw === undefined || raw === null) return cfg;
  if (Array.isArray(raw)) raw = raw.join(", "); // 属性面板输入含逗号会被 Obsidian 存为数组
  if (typeof raw !== "string" || raw.trim() === "") return cfg;
  if (raw.trim().toLowerCase() === "off") { cfg.off = true; return cfg; }
  for (let part of raw.split(",")) {
    part = part.trim();
    if (part === "") continue;
    const low = part.toLowerCase();
    if (low === "auto") { cfg.auto = true; continue; }
    let m = part.match(/^first-level\s+(\d)$/i);
    if (m) { cfg.firstLevel = Math.min(6, Math.max(1, parseInt(m[1], 10))); continue; }
    m = part.match(/^start-at\s+(\d+)$/i);
    if (m) { cfg.startAt = Math.min(99, Math.max(1, parseInt(m[1], 10))); continue; }
    m = part.match(/^max\s+([1-6])$/i);
    if (m) { cfg.maxLevel = parseInt(m[1], 10); continue; }
    const style = parseStyleString(part);
    if (style) Object.assign(cfg, style);
  }
  return cfg;
}

// 全局设置 + frontmatter 覆盖 → 生效配置
// 层级区间连贯 [minLevel, maxLevel]；fm 的 first-level / skipTopLevel 映射到 minLevel
function resolveConfig(settings: typeof DEFAULT_SETTINGS, fmCfg?: Record<string, any>) {
  const cfg: Record<string, any> = {
    primaryStyle: "1",
    subStyle: "1",
    separator: settings.separator,
    minLevel: Math.min(6, Math.max(1, settings.minLevel)),
    maxLevel: Math.min(6, Math.max(1, settings.maxLevel)),
    startAt: settings.startAt,
    auto: false,
    off: false,
  };
  if (cfg.minLevel > cfg.maxLevel) cfg.maxLevel = cfg.minLevel;
  if (fmCfg) {
    if (fmCfg.primaryStyle !== undefined) cfg.primaryStyle = fmCfg.primaryStyle;
    if (fmCfg.subStyle !== undefined) cfg.subStyle = fmCfg.subStyle;
    if (fmCfg.separator !== undefined) cfg.separator = fmCfg.separator;
    if (fmCfg.firstLevel !== undefined) cfg.minLevel = fmCfg.firstLevel;
    if (fmCfg.skipTopLevel === true) cfg.minLevel = Math.max(cfg.minLevel, 2);
    if (fmCfg.maxLevel !== undefined) cfg.maxLevel = fmCfg.maxLevel;
    if (fmCfg.startAt !== undefined) cfg.startAt = fmCfg.startAt;
    if (fmCfg.auto !== undefined) cfg.auto = fmCfg.auto;
    if (fmCfg.off !== undefined) cfg.off = fmCfg.off;
  }
  if (cfg.minLevel > cfg.maxLevel) cfg.maxLevel = cfg.minLevel;
  return cfg;
}

// ================================================================
//  旧编号前缀识别（保守策略：宁可保留正文，也不误删）
// ================================================================
// token：阿拉伯编号（1-3 位，排除 0 / 4 位年份）、中文数字、单字母、罗马数字
const PREFIX_TOKEN = "(?:[1-9]\\d{0,2}|[一二三四五六七八九十百千零〇两]+|[A-Z]|[IVXLCDM]{1,8})";
// 编号分隔符：点 / 顿号 / 冒号 / 半角或全角右括号 / 破折号
const PREFIX_SEP = "[.．、:：)）\\-—]";
const PREFIX_SEP_RE = /[.．、:：)）\-—]/;
// 非包裹形式："1." "1、" "1）" "1.1." "3.3.3" "A." 等
// 前缀后必须是空白 / 中文 / 字母 / 行尾，避免把 "1.0" "2024." 当成编号
const PREFIX_CHAIN_RE = new RegExp(
  "^(" + PREFIX_TOKEN + "(?:" + PREFIX_SEP + PREFIX_TOKEN + ")*)(" + PREFIX_SEP + ")?(?=\\s|[\\u4e00-\\u9fff]|[A-Za-z]|$)[ \\t]*"
);
// 包裹形式："（一）" "(1)" "（1）" 等
const PREFIX_WRAP_RE = new RegExp(
  "^[（(]\\s*(" + PREFIX_TOKEN + "(?:" + PREFIX_SEP + PREFIX_TOKEN + ")*)\\s*[）)]\\s*(?=[\\u4e00-\\u9fff]|[A-Za-z]|$)"
);

interface StripResult {
  text: string;
  matched: boolean;
  prefix: string;
}

function splitPrefixTokens(chain: string): string[] {
  return chain.split(PREFIX_SEP_RE);
}

function isNumericToken(token: string): boolean {
  return /^[1-9]\d{0,2}$/.test(token);
}

// 判断候选前缀是否真的是「旧编号」：
// - 单 token：必须带尾分隔符（"1、" / "1." / "A."），裸 "3 个方法" 不剥
// - 多 token：带尾分隔符直接剥离（"1.1." / "9.9."）
// - 裸多级数字（"1.1 标题"）：仅当与本次计算出的编号一致时才剥，
//   避免把 "1.0 版本" / "3.5 倍增长" 当成编号误删
// - ≥3 级裸数字（"3.3.3 标题"）视为编号残留，允许剥离
function isOldNumbering(chain: string, hasTailSep: boolean, expected?: string): boolean {
  const tokens = splitPrefixTokens(chain);
  for (const token of tokens) {
    if (/^\d+$/.test(token) && !isNumericToken(token)) return false; // 0 / 4 位年份
  }
  if (tokens.length === 1) return hasTailSep;
  if (hasTailSep) return true;
  const allNumeric = tokens.every(isNumericToken);
  if (allNumeric && expected !== undefined && chain === expected) return true;
  return allNumeric && tokens.length >= 3;
}

// 剥离标题文本开头的旧编号前缀；expected 为本次计算出的编号（如 "1.1"）
function stripNumberingPrefix(text: string, expected?: string): StripResult {
  const wrapped = text.match(PREFIX_WRAP_RE);
  if (wrapped) {
    return { text: text.slice(wrapped[0].length), matched: true, prefix: wrapped[0] };
  }
  const m = text.match(PREFIX_CHAIN_RE);
  if (!m) return { text, matched: false, prefix: "" };
  if (!isOldNumbering(m[1], !!m[2], expected)) return { text, matched: false, prefix: "" };
  return { text: text.slice(m[0].length), matched: true, prefix: m[0] };
}

// 兼容旧导出：返回宽松的候选正则（仅用于检测是否存在编号形态）
function buildStripRegex(): RegExp {
  return PREFIX_CHAIN_RE;
}

// 编号前缀 → 文本（token 间固定 "."，尾部接 separator + 空格）
function prefixFromStack(stack: Array<{ value: number; style: string }>, separator: string): string {
  return stack.map((t) => formatValue(t.value, t.style)).join(".") + separator + " ";
}

// 单测辅助：给一组层级序列返回编号文本序列（与编辑器版 computePrefixes 同规则）
// 压入即就绪语义：首层取 startAt，子层从 1 起；同级 +1；降级弹层 +1
function previewNumbering(levels: number[], cfg: Record<string, any>): Array<string | null> {
  const stack: Array<{ value: number; style: string }> = [];
  const out: Array<string | null> = [];
  for (const level of levels) {
    if (level < cfg.minLevel || level > cfg.maxLevel) { out.push(null); continue; }
    const depth = Math.min(level - cfg.minLevel + 1, stack.length + 1);
    if (depth > stack.length) {
      // 升级 / 首层：压入即就绪（首层取 startAt，子层从 1 起）
      while (stack.length < depth) {
        if (stack.length === 0) stack.push({ value: cfg.startAt, style: cfg.primaryStyle });
        else stack.push({ value: 1, style: cfg.subStyle });
      }
    } else if (depth === stack.length) {
      stack[depth - 1].value += 1;
    } else {
      stack.length = depth;
      stack[depth - 1].value += 1;
    }
    out.push(stack.map((t) => formatValue(t.value, t.style)).join("."));
  }
  return out;
}

// ================================================================
//  插件主类
// ================================================================

class XuNumberHeadingsPlugin extends Plugin {
  settings!: typeof DEFAULT_SETTINGS;
  _autoTimers!: Map<string, ReturnType<typeof setTimeout>>;
  _busyPaths!: Set<string>; // 按文件路径加锁：不同文档的自动编号互不阻塞
  _selfWrite!: Map<string, number>; // 自写标记：path -> 时间戳，防止写回自触发新一轮调度

  async onload() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
    // auto 防抖状态：file.path -> timer
    this._autoTimers = new Map();
    this._busyPaths = new Set();
    this._selfWrite = new Map();

    this.addCommand({
      id: "number-headings",
      name: this.t("cmd_number"),
      checkCallback: (checking: boolean) => {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view || !view.file) return false;
        if (checking) return true;
        this.numberActiveEditor(false);
      },
    });
    this.addCommand({
      id: "remove-numbering",
      name: this.t("cmd_remove"),
      checkCallback: (checking: boolean) => {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view || !view.file) return false;
        if (checking) return true;
        this.numberActiveEditor(true);
      },
    });
    this.addCommand({
      id: "save-to-frontmatter",
      name: this.t("cmd_save_fm"),
      checkCallback: (checking: boolean) => {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view || !view.file) return false;
        if (checking) return true;
        this.saveSettingsToFrontmatter(view);
      },
    });

    // auto：事件驱动（无轮询），规范包进 onLayoutReady
    this.app.workspace.onLayoutReady(() => {
      // 启用 / 重载时对当前已打开文档补一次调度（否则无 file-open / editor-change 永不触发）
      this.scheduleForView(this.app.workspace.getActiveViewOfType(MarkdownView), this.settings.openDelay);

      // 编辑触发：防抖后按 frontmatter 授权自动编号（阅读视图没有可编辑缓冲，跳过）
      this.registerEvent(
        this.app.workspace.on("editor-change", (editor: Editor, view: MdView) => {
          if (!view || this.isPreview(view)) return;
          this.scheduleAutoNumber(editor, view);
        })
      );

      // 打开文档触发：源码模式走编辑器，阅读模式走磁盘（openDelay 避开打开瞬间的多插件初始化）
      this.registerEvent(
        this.app.workspace.on("file-open", (file: TFileInstance | null) => {
          if (!file) return;
          const view = this.app.workspace.getActiveViewOfType(MarkdownView);
          if (!view || !view.file || view.file.path !== file.path) return;
          this.scheduleForView(view, this.settings.openDelay);
        })
      );

      // 视图切换（源码 / 阅读、标签页切换）：阅读视图补一次磁盘编号
      this.registerEvent(
        this.app.workspace.on("layout-change", () => {
          const view = this.app.workspace.getActiveViewOfType(MarkdownView);
          if (view && view.file && this.isPreview(view)) this.scheduleDiskRenumber(view.file);
        })
      );

      // 外部修改触发：vault.modify 直接写盘不经编辑器缓冲区（如大纲插件拖拽改层级），
      // editor-change 不触发；且拖拽时活动视图是侧边栏（getActiveViewOfType 为 null），
      // 故用 vault "modify"（同步必触发）+ 遍历叶子按 path 匹配。
      // 防环：自己写回后的 modify 直接跳过；文本无变化不替换，幂等收敛。
      this.registerEvent(
        this.app.vault.on("modify", (file) => {
          if (!(file instanceof TFile) || file.extension !== "md") return;
          if (this.recentSelfWrite(file.path)) return;
          // 外部写盘走磁盘路径重编号（防抖 2s）——
          // 阅读模式下隐藏编辑器的事务写回既不更新预览也不落盘，且其缓冲不随外部写盘同步；
          // 仅 source 模式才有"未保存用户输入"需保护（缓冲落后时轮询等待），preview 直接调度
          const handle = (attempt = 0) => {
            this.app.vault.cachedRead(file).then((disk) => {
              const view = this.findOpenViewFor(file);
              const isSource = !!view && !!view.getMode && view.getMode() === "source";
              if (view && isSource && view.editor && view.editor.getValue() !== disk) {
                // 编辑模式缓冲落后磁盘 = 用户未保存输入，不基于旧缓冲写回；等保存后再触发
                if (attempt < 6) setTimeout(() => handle(attempt + 1), 500);
                return;
              }
              this.scheduleDiskRenumber(file);
            }).catch(() => {});
          };
          handle();
        })
      );
    });

    this.addSettingTab(new NumberHeadingsSettingTab(this.app, this));
  }

  onunload() {
    // 清空所有 auto 防抖定时器，防止插件卸载 / 重载后残留定时器仍触发编号
    if (this._autoTimers) {
      for (const timer of this._autoTimers.values()) clearTimeout(timer);
      this._autoTimers.clear();
    }
  }

  t(key: string, params?: Record<string, string>): string {
    const dict = I18N[this.settings.language] || I18N.zh;
    let text = dict[key] || key;
    if (params) {
      for (const k of Object.keys(params)) text = text.split("{" + k + "}").join(params[k]);
    }
    return text;
  }

  notice(key: string, params?: Record<string, string>) {
    new Notice(this.t(key, params));
  }

  // 阅读视图判定：getMode() === "preview"
  isPreview(view: MdView | null): boolean {
    return !!view && !!view.getMode && view.getMode() === "preview";
  }

  // 自写窗口：写盘 / 事务写回后短时间内跳过自触发的 modify / editor-change
  recentSelfWrite(path: string): boolean {
    const at = this._selfWrite.get(path);
    return at !== undefined && Date.now() - at < 500;
  }

  markSelfWrite(path: string) {
    this._selfWrite.set(path, Date.now());
  }

  // 手动命令优先：取消该文件排队中的自动编号，避免 2s 后再把刚移除的编号加回来
  cancelScheduled(path: string) {
    const prev = this._autoTimers.get(path);
    if (prev) {
      clearTimeout(prev);
      this._autoTimers.delete(path);
    }
  }

  // 按视图模式选择触发方式：阅读模式走磁盘，源码模式走编辑器
  scheduleForView(view: MdView | null, delay: number) {
    if (!view || !view.file) return;
    if (this.isPreview(view)) {
      this.scheduleDiskRenumber(view.file, delay);
    } else if (view.editor) {
      this.scheduleAutoNumber(view.editor, view, delay);
    }
  }

  // 当前活动编辑器执行编号 / 移除
  // 阅读视图：编辑器事务只改隐藏缓冲，必须走磁盘路径并刷新预览
  numberActiveEditor(remove: boolean) {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view || !view.file) return;
    this.cancelScheduled(view.file.path);
    if (this.isPreview(view)) {
      void this.numberFileOnDisk(view.file, remove);
      return;
    }
    if (!view.editor) return;
    const fmCfg = parseFrontmatterConfig(this.readFrontmatterRaw(view.file));
    if (fmCfg.off) { this.notice("notice_no_headings"); return; }
    const cfg = resolveConfig(this.settings, fmCfg);
    const result = remove ? removeNumberingInEditor(view.editor, cfg) : applyNumberingInEditor(view.editor, cfg);
    if (result.count === 0) this.notice("notice_no_headings");
    else this.notice(remove ? "notice_removed" : "notice_numbered", { count: String(result.count) });
  }

  // 阅读视图编号 / 移除：原子写盘 + 刷新预览
  async numberFileOnDisk(file: TFileInstance, remove: boolean) {
    const fmCfg = parseFrontmatterConfig(this.readFrontmatterRaw(file));
    if (fmCfg.off) { this.notice("notice_no_headings"); return; }
    if (this._busyPaths.has(file.path)) return;
    const cfg = resolveConfig(this.settings, fmCfg);
    this._busyPaths.add(file.path);
    let count = 0;
    try {
      this.markSelfWrite(file.path);
      await this.app.vault.process(file, (data) => {
        const res = remove ? removeNumberingFromText(data, cfg) : renumberText(data, cfg);
        count = res.count;
        return res.text;
      });
    } catch (e) {
      // 写盘失败：不提示成功，避免误导
      this.notice("notice_save_failed", { msg: String(e && (e as Error).message ? (e as Error).message : e) });
      this._busyPaths.delete(file.path);
      return;
    }
    this._busyPaths.delete(file.path);
    this.refreshPreview(file);
    if (count === 0) this.notice("notice_no_headings");
    else this.notice(remove ? "notice_removed" : "notice_numbered", { count: String(count) });
  }

  // 写盘后刷新阅读视图（vault.process 通常已触发重载，这里兜底）
  refreshPreview(file: TFileInstance) {
    const view = this.findOpenViewFor(file);
    if (!view || !this.isPreview(view)) return;
    setTimeout(() => {
      try {
        const pm = (view as any).previewMode;
        if (pm && typeof pm.rerender === "function") pm.rerender(true);
      } catch (e) { /* 忽略刷新异常 */ }
    }, 60);
  }

  readFrontmatterRaw(file: TFileInstance): unknown {
    try {
      const cache = this.app.metadataCache.getFileCache(file);
      const fm = cache && cache.frontmatter;
      return fm ? fm[FM_KEY] : undefined;
    } catch (e) {
      return undefined;
    }
  }

  // 保存设置到 frontmatter（processFrontMatter 原子写，YAML 由 Obsidian 自动加引号）
  async saveSettingsToFrontmatter(view: MdView) {
    const parts: string[] = [];
    const s = this.settings;
    parts.push("first-level " + s.minLevel);
    if (s.maxLevel !== 6) parts.push("max " + s.maxLevel);
    if (s.startAt !== 1) parts.push("start-at " + s.startAt);
    parts.push("1.1" + s.separator);
    try {
      await this.app.fileManager.processFrontMatter(view.file, (fm: Record<string, any>) => {
        fm[FM_KEY] = parts.join(", ");
      });
      this.notice("notice_saved");
    } catch (e) {
      this.notice("notice_save_failed", { msg: String(e && (e as Error).message ? (e as Error).message : e) });
    }
  }

  // 按路径找打开的 MarkdownView（活动视图优先，其次遍历叶子）
  findOpenViewFor(file: TFileInstance): MdView | null {
    const active = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (active && active.file && active.file.path === file.path) return active;
    let found: MdView | null = null;
    this.app.workspace.iterateAllLeaves((leaf) => {
      if (!found && leaf.view && leaf.view instanceof MarkdownView &&
          leaf.view.file && leaf.view.file.path === file.path) found = leaf.view;
    });
    return found;
  }

  // 磁盘重编号调度：与编辑器调度共用同一 timer 池（按 path 去重，后到者重置），
  // 遵守延迟静默期——连续操作不断顺延，停止操作后才执行
  scheduleDiskRenumber(file: TFileInstance, delay?: number) {
    const path = file.path;
    const prev = this._autoTimers.get(path);
    if (prev) clearTimeout(prev);
    const timer = setTimeout(async () => {
      this._autoTimers.delete(path);
      // 执行时重读最新磁盘内容（等待期间外部可能又写盘）
      try {
        const cur = await this.app.vault.cachedRead(file);
        await this.runDiskRenumber(file, cur);
      } catch (e) { /* 静默，下次 modify 再触发 */ }
    }, delay === undefined ? this.settings.autoDelay : delay);
    this._autoTimers.set(path, timer);
  }

  // 磁盘重编号：基于 cachedRead 内容计算，有变化才 vault.process 原子写回
  // （幂等收敛：写回再触发 modify，重算无变化即停）
  async runDiskRenumber(file: TFileInstance, disk: string) {
    if (this._busyPaths.has(file.path) || this.recentSelfWrite(file.path)) return;
    const fmCfg = parseFrontmatterConfig(this.readFrontmatterRaw(file));
    if (fmCfg.off) return; // 单篇 off 豁免
    const cfg = resolveConfig(this.settings, fmCfg);
    const res = renumberText(disk, cfg);
    if (res.count === 0 || res.text === disk) return;
    this._busyPaths.add(file.path);
    try {
      this.markSelfWrite(file.path);
      await this.app.vault.process(file, () => res.text);
    } catch (e) {
      // 写盘失败：保持静默，下次 modify 再触发
    } finally {
      this._busyPaths.delete(file.path);
    }
    this.refreshPreview(file);
  }

  // auto 编号调度：编辑 / 打开文档后按延迟自动编号，frontmatter 写 off 可对单篇豁免
  scheduleAutoNumber(editor: Editor, view: MdView, delay?: number) {
    if (!view || !view.file || !editor) return;
    const path = view.file.path;
    // 防自触发轮：事务写回会同步触发 editor-change，自写窗口内的再次调度直接跳过
    if (this.recentSelfWrite(path)) return;
    const prev = this._autoTimers.get(path);
    if (prev) clearTimeout(prev);
    const timer = setTimeout(() => {
      this._autoTimers.delete(path);
      this.runAutoNumber(editor, view, path);
    }, delay === undefined ? this.settings.autoDelay : delay);
    this._autoTimers.set(path, timer);
  }

  runAutoNumber(editor: Editor, view: MdView, expectedPath?: string) {
    if (!view || !view.file || !editor) return;
    const path = view.file.path;
    if (this._busyPaths.has(path)) return;
    if (expectedPath !== undefined) {
      // 调度时锁定的 path：执行时文档已切换则放弃（防误编其他文档）
      if (path !== expectedPath) return;
    } else if (this.app.workspace.getActiveViewOfType(MarkdownView) !== view) {
      return;
    }
    const fmCfg = parseFrontmatterConfig(this.readFrontmatterRaw(view.file));
    if (fmCfg.off) return; // 单篇 off 豁免
    const cfg = resolveConfig(this.settings, fmCfg);
    this._busyPaths.add(path);
    try {
      // 写回前记录自写时间戳：事务触发的 editor-change 会被跳过
      this.markSelfWrite(path);
      applyNumberingInEditor(editor, cfg);
    } finally {
      this._busyPaths.delete(path);
    }
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }
}

// ================================================================
//  编辑器编号核心（收集变更 → 单事务提交，经济替换）
// ================================================================

interface HeadingLine {
  line: number;
  level: number;
  marker: string; // 缩进 + # + 空格
  text: string;
}

// 扫描编辑器中层级区间内的标题行：[{ line, level, marker, text }]
// 跳过 frontmatter 区间（首个 --- 到闭合 ---，含闭合行；未闭合则按普通文档处理），
// 防止 minLevel=1 时 frontmatter 内的 "# 注释" 被误编号；
// 围栏代码块记录开栏字符与长度，只有同字符且长度 >= 开栏的围栏才关闭，
// 因此 4 反引号围栏内的 3 反引号行不会提前结束围栏；
// 支持 1-3 空格缩进的 ATX 标题（Obsidian 大纲同样识别）。
// 注意：Setext 标题（标题 + ===/---）不编号——在行首插入 "1. " 会被 Markdown
// 解析成有序列表，破坏原标题语义，故明确不支持（见 README）。
function collectHeadingLines(editor: { lineCount(): number; getLine(i: number): string }, cfg: Record<string, any>): HeadingLine[] {
  const lines: HeadingLine[] = [];
  const total = editor.lineCount();
  let start = 0;
  if (total > 0 && editor.getLine(0).trim() === "---") {
    for (let j = 1; j < total; j++) {
      if (editor.getLine(j).trim() === "---") { start = j + 1; break; }
    }
  }
  let fenceChar = "";
  let fenceLen = 0;
  for (let i = start; i < total; i++) {
    const raw = editor.getLine(i);
    const fence = raw.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (fenceChar) {
      // 关闭围栏：同字符、长度不短于开栏、且后面没有信息串
      if (fence && fence[1][0] === fenceChar && fence[1].length >= fenceLen && fence[2].trim() === "") {
        fenceChar = "";
        fenceLen = 0;
      }
      continue;
    }
    if (fence) {
      fenceChar = fence[1][0];
      fenceLen = fence[1].length;
      continue;
    }
    const atx = raw.match(/^( {0,3})(#{1,6})[ \t]+(.*)$/);
    if (!atx) continue;
    const level = atx[2].length;
    if (level < cfg.minLevel || level > cfg.maxLevel) continue;
    if (atx[3].trim() === "") continue; // 空标题不编号
    lines.push({ line: i, level, marker: atx[1] + atx[2] + " ", text: atx[3] });
  }
  return lines;
}

// 为标题行集合计算编号文本（栈规则，压入即就绪）
// 跨级跳层（如 H2 → H4）按「不制造空号」处理：层级压缩到当前栈深 + 1，
// 避免出现 2.1.1 之后紧跟 2.2、可见序列缺少 2.1 的跳号
function computePrefixes(headings: HeadingLine[], cfg: Record<string, any>): string[] {
  const stack: Array<{ value: number; style: string }> = [];
  const prefixes: string[] = [];
  for (const h of headings) {
    const depth = Math.min(h.level - cfg.minLevel + 1, stack.length + 1);
    if (depth > stack.length) {
      // 升级 / 首层：压入即就绪（首层取 startAt，子层从 1 起）
      while (stack.length < depth) {
        if (stack.length === 0) stack.push({ value: cfg.startAt, style: cfg.primaryStyle });
        else stack.push({ value: 1, style: cfg.subStyle });
      }
    } else if (depth === stack.length) {
      stack[depth - 1].value += 1;
    } else {
      stack.length = depth;
      stack[depth - 1].value += 1;
    }
    prefixes.push(stack.map((t) => formatValue(t.value, t.style)).join("."));
  }
  return prefixes;
}

// 应用编号：单事务提交；文本无变化不产生变更（不污染撤销栈）
function applyNumberingInEditor(editor: Editor, cfg: Record<string, any>): { count: number } {
  const headings = collectHeadingLines(editor, cfg);
  if (headings.length === 0) return { count: 0 };
  const prefixes = computePrefixes(headings, cfg);
  const changes: Array<{ from: { line: number; ch: number }; to: { line: number; ch: number }; text: string }> = [];
  for (let i = 0; i < headings.length; i++) {
    const h = headings[i];
    const lineText = editor.getLine(h.line);
    // 剥离旧编号前缀，避免重复叠加；expected 用于区分 "1.1 标题" 与 "3.5 倍增长"
    const stripped = stripNumberingPrefix(h.text, prefixes[i]);
    if (stripped.text.trim() === "") continue; // 只剩旧编号的空标题不处理
    const newText = h.marker + prefixes[i] + cfg.separator + " " + stripped.text;
    if (newText === lineText) continue; // 经济替换
    changes.push({
      from: { line: h.line, ch: 0 },
      to: { line: h.line, ch: lineText.length },
      text: newText,
    });
  }
  if (changes.length > 0) {
    editor.transaction({ changes });
  }
  return { count: changes.length };
}

// 磁盘重编号纯函数：阅读视图 / 外部写盘路径用——不依赖编辑器
// （阅读模式下编辑器事务只改隐藏缓冲，既不更新预览也不落盘）
function renumberText(text: string, cfg: Record<string, any>): { text: string; count: number } {
  const arr = text.split("\n");
  const adapter = { lineCount: () => arr.length, getLine: (i: number) => arr[i] };
  const headings = collectHeadingLines(adapter, cfg);
  if (headings.length === 0) return { text, count: 0 };
  const prefixes = computePrefixes(headings, cfg);
  let changed = 0;
  for (let i = 0; i < headings.length; i++) {
    const h = headings[i];
    const lineText = arr[h.line];
    const stripped = stripNumberingPrefix(h.text, prefixes[i]);
    if (stripped.text.trim() === "") continue;
    const newText = h.marker + prefixes[i] + cfg.separator + " " + stripped.text;
    if (newText === lineText) continue;
    arr[h.line] = newText;
    changed++;
  }
  return { text: changed > 0 ? arr.join("\n") : text, count: changed };
}

// 磁盘移除编号纯函数（阅读视图命令用）
function removeNumberingFromText(text: string, cfg: Record<string, any>): { text: string; count: number } {
  const arr = text.split("\n");
  const adapter = { lineCount: () => arr.length, getLine: (i: number) => arr[i] };
  const headings = collectHeadingLines(adapter, cfg);
  if (headings.length === 0) return { text, count: 0 };
  let changed = 0;
  for (const h of headings) {
    const stripped = stripNumberingPrefix(h.text);
    if (!stripped.matched) continue; // 无编号前缀，跳过
    const newText = h.marker + stripped.text;
    if (newText === arr[h.line]) continue;
    arr[h.line] = newText;
    changed++;
  }
  return { text: changed > 0 ? arr.join("\n") : text, count: changed };
}

// 移除编号：单事务提交；前缀不匹配的标题跳过并继续（不中断整批）
function removeNumberingInEditor(editor: Editor, cfg: Record<string, any>): { count: number } {
  const headings = collectHeadingLines(editor, cfg);
  if (headings.length === 0) return { count: 0 };
  const changes: Array<{ from: { line: number; ch: number }; to: { line: number; ch: number }; text: string }> = [];
  for (const h of headings) {
    const lineText = editor.getLine(h.line);
    const stripped = stripNumberingPrefix(h.text);
    if (!stripped.matched) continue;
    const newText = h.marker + stripped.text;
    if (newText === lineText) continue;
    changes.push({
      from: { line: h.line, ch: 0 },
      to: { line: h.line, ch: lineText.length },
      text: newText,
    });
  }
  if (changes.length > 0) {
    editor.transaction({ changes });
  }
  return { count: changes.length };
}

// ================================================================
//  设置面板（极简风：样式区 + frontmatter 说明 + GitHub + 重置）
// ================================================================

class NumberHeadingsSettingTab extends PluginSettingTab {
  plugin: XuNumberHeadingsPlugin;

  constructor(app: App, plugin: XuNumberHeadingsPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    const t = (k: string, p?: Record<string, string>) => this.plugin.t(k, p);
    containerEl.empty();

    // 标准头：英文名（中文名）+ 描述（官方要求 setHeading，禁止直接创建 h2/h3）
    new Setting(containerEl).setName(t("setting_title")).setHeading();
    containerEl.createDiv({ cls: "xu-nh-desc", text: t("setting_header_desc") });

    new Setting(containerEl).setName(t("setting_language")).setDesc(t("setting_language_desc")).addDropdown((dd: any) => {
      dd.addOption("zh", t("lang_zh")).addOption("en", t("lang_en")).setValue(this.plugin.settings.language).onChange(async (v: string) => {
        this.plugin.settings.language = v;
        await this.plugin.saveSettings();
        this.display();
      });
    });

    new Setting(containerEl).setName(t("sec_style")).setHeading();
    const styleDesc = containerEl.createEl("p", { text: t("style_desc") });
    styleDesc.addClass("xu-nh-desc");

    // 起始 / 结束层级双滑条联动：保证区间连贯（min <= max）
    new Setting(containerEl).setName(t("setting_min_level")).setDesc(t("setting_min_level_desc")).addSlider((sl: any) => {
      sl.setLimits(1, 6, 1).setValue(this.plugin.settings.minLevel).setDynamicTooltip().onChange(async (v: number) => {
        this.plugin.settings.minLevel = v;
        if (this.plugin.settings.maxLevel < v) {
          this.plugin.settings.maxLevel = v;
          await this.plugin.saveSettings();
          this.display();
          return;
        }
        await this.plugin.saveSettings();
      });
    });
    new Setting(containerEl).setName(t("setting_max_level")).setDesc(t("setting_max_level_desc")).addSlider((sl: any) => {
      sl.setLimits(1, 6, 1).setValue(this.plugin.settings.maxLevel).setDynamicTooltip().onChange(async (v: number) => {
        this.plugin.settings.maxLevel = v;
        if (this.plugin.settings.minLevel > v) {
          this.plugin.settings.minLevel = v;
          await this.plugin.saveSettings();
          this.display();
          return;
        }
        await this.plugin.saveSettings();
      });
    });
    new Setting(containerEl).setName(t("setting_separator")).setDesc(t("setting_separator_desc")).addDropdown((dd: any) => {
      for (const sep of [".", ":", "-", "—", ")"]) dd.addOption(sep, sep + "（1" + sep + " 标题）");
      dd.setValue(this.plugin.settings.separator).onChange(async (v: string) => {
        this.plugin.settings.separator = v;
        await this.plugin.saveSettings();
      });
    });
    new Setting(containerEl).setName(t("setting_start_at")).setDesc(t("setting_start_at_desc")).addSlider((sl: any) => {
      sl.setLimits(1, 10, 1).setValue(this.plugin.settings.startAt).setDynamicTooltip().onChange(async (v: number) => {
        this.plugin.settings.startAt = v;
        await this.plugin.saveSettings();
      });
    });
    new Setting(containerEl).setName(t("setting_auto_delay")).setDesc(t("setting_auto_delay_desc")).addDropdown((dd: any) => {
      for (const ms of [500, 1000, 2000, 3000]) {
        dd.addOption(String(ms), t("delay_ms", { n: String(ms / 1000) }));
      }
      dd.setValue(String(this.plugin.settings.autoDelay)).onChange(async (v: string) => {
        this.plugin.settings.autoDelay = parseInt(v, 10);
        await this.plugin.saveSettings();
      });
    });
    new Setting(containerEl).setName(t("setting_open_delay")).setDesc(t("setting_open_delay_desc")).addDropdown((dd: any) => {
      for (const ms of [1000, 2000, 3000, 5000]) {
        dd.addOption(String(ms), t("delay_ms", { n: String(ms / 1000) }));
      }
      dd.setValue(String(this.plugin.settings.openDelay)).onChange(async (v: string) => {
        this.plugin.settings.openDelay = parseInt(v, 10);
        await this.plugin.saveSettings();
      });
    });

    containerEl.createEl("hr", { cls: "xu-nh-divider" });
    new Setting(containerEl)
      .setName(t("setting_docs"))
      .setDesc(t("setting_docs_desc"))
      .addButton((btn: any) => btn.setButtonText(t("btn_github")).onClick(() => window.open(GITHUB_URL)));

    new Setting(containerEl).setName(t("setting_reset")).setDesc(t("setting_reset_desc")).addButton((btn: any) =>
      btn.setButtonText(t("btn_reset")).onClick(async () => {
        const lang = this.plugin.settings.language;
        this.plugin.settings = Object.assign({}, DEFAULT_SETTINGS, { language: lang });
        await this.plugin.saveSettings();
        this.display();
        this.plugin.notice("notice_reset");
      })
    );
  }
}

module.exports = XuNumberHeadingsPlugin;
// 纯函数导出（供 Node 单测；不影响 Obsidian 以 default 形式加载插件类）
module.exports.__pure = { romanize, deromanize, toLetter, fromLetter, formatValue, parseStyleString, parseFrontmatterConfig, resolveConfig, buildStripRegex, stripNumberingPrefix, prefixFromStack, computePrefixes, previewNumbering, renumberText, removeNumberingFromText };
