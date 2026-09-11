/*
 * XU Number Headings - main.js
 * 标题编号：标题多级自动编号（数字样式），层级区间连贯可选，frontmatter 配置覆盖
 * 纯 JavaScript 实现，无需编译，直接放入插件目录即可运行
 *
 * 功能：
 *   1. 「编号所有标题」：按编号栈算法为层级区间内的标题生成多级数字编号（单事务提交，经济替换）
 *   2. 「移除所有编号」：清除编号前缀，保留标题文本
 *   3. 「保存设置到 frontmatter」：将当前设置以紧凑格式写入本文档，按文档覆盖全局设置
 *   4. 自动编号：编辑 / 打开文档后按可配置延迟自动编号（事件驱动无轮询），
 *      frontmatter 写 off 可对单篇豁免，frontmatter 紧凑配置可按文档覆盖全局设置
 *
 * 相对社区插件 number-headings 的改进：
 *   - 前缀解析失败跳过该条并继续（原实现直接 return 中断整批）
 *   - 无 10 秒轮询：auto 走 editor-change / file-open 事件 + 可配置防抖延迟
 *   - 无 setTimeout HACK；无生产日志
 *
 * 双语 UI（中文 / 英文），可在设置面板顶部切换界面语言。
 */
const { Plugin, Notice, PluginSettingTab, Setting, MarkdownView } = require("obsidian");

const PLUGIN_ID = "xu-number-headings";
const GITHUB_URL = "https://github.com/xcloud-ai/xu-number-headings";
const FM_KEY = "number headings";

// ================================================================
//  i18n (Bilingual support)  中英双语
// ================================================================

const I18N = {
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
const ROMAN_PAIRS = [
  [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"],
  [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
];
function romanize(n) {
  if (!Number.isInteger(n) || n < 1 || n > 3999) return null;
  let out = "";
  for (const [v, s] of ROMAN_PAIRS) {
    while (n >= v) { out += s; n -= v; }
  }
  return out;
}
function deromanize(s) {
  const map = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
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
function toLetter(n) {
  if (!Number.isInteger(n) || n < 1) return null;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}
function fromLetter(s) {
  let n = 0;
  for (const ch of String(s).toUpperCase()) {
    const v = ch.charCodeAt(0) - 64;
    if (v < 1 || v > 26) return null;
    n = n * 26 + v;
  }
  return n > 0 ? n : null;
}

// 按样式把数值转为编号文本
function formatValue(value, style) {
  if (style === "A") return toLetter(value);
  if (style === "I") return romanize(value);
  return String(value);
}

// 样式串解析："1.1" / "A.a" / "_1.1"（跳过一级）/ "1)"（自定义分隔符）
// 返回 { primaryStyle, subStyle, separator, skipTopLevel }；非法返回 null
function parseStyleString(str) {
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
function parseFrontmatterConfig(raw) {
  const cfg = {};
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
function resolveConfig(settings, fmCfg) {
  const cfg = {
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

// 依据生效样式集构造「旧编号前缀」正则：^(token)(.token)*(sep)?\s+
function buildPrefixRegex(cfg) {
  const classes = [];
  if (cfg.primaryStyle === "1" || cfg.subStyle === "1") classes.push("\\d{1,4}");
  if (cfg.primaryStyle === "A" || cfg.subStyle === "A") classes.push("[A-Z]{1,3}");
  if (cfg.primaryStyle === "I" || cfg.subStyle === "I") classes.push("[IVXLCDM]{1,8}");
  if (classes.length === 0) classes.push("\\d{1,4}");
  const token = "(?:" + classes.join("|") + ")";
  const sep = cfg.separator.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp("^(" + token + "(?:\\." + token + ")*)" + sep + "\\s+");
}

// 编号前缀 → 文本（token 间固定 "."，尾部接 separator + 空格）
function prefixFromStack(stack, separator) {
  return stack.map((t) => formatValue(t.value, t.style)).join(".") + separator + " ";
}

// 单测辅助：给一组层级序列返回编号文本序列（与编辑器版 computePrefixes 同规则）
// 压入即就绪语义：首层取 startAt，子层从 1 起；同级 +1；降级弹层 +1
function previewNumbering(levels, cfg) {
  const stack = [];
  const out = [];
  for (const level of levels) {
    if (level < cfg.minLevel || level > cfg.maxLevel) { out.push(null); continue; }
    const depth = level - cfg.minLevel + 1;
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
  async onload() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
    // auto 防抖状态：file.path -> timer
    this._autoTimers = new Map();
    this._numberingBusy = false;

    this.addCommand({
      id: "number-headings",
      name: this.t("cmd_number"),
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view || !view.editor) return false;
        if (checking) return true;
        this.numberActiveEditor(false);
      },
    });
    this.addCommand({
      id: "remove-numbering",
      name: this.t("cmd_remove"),
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view || !view.editor) return false;
        if (checking) return true;
        this.numberActiveEditor(true);
      },
    });
    this.addCommand({
      id: "save-to-frontmatter",
      name: this.t("cmd_save_fm"),
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view || !view.file) return false;
        if (checking) return true;
        this.saveSettingsToFrontmatter(view);
      },
    });

    // auto：事件驱动（无轮询），规范包进 onLayoutReady
    this.app.workspace.onLayoutReady(() => {
      // 启用 / 重载时对当前已打开文档补一次调度（否则无 file-open / editor-change 永不触发）
      const activeView = this.app.workspace.getActiveViewOfType(MarkdownView);
      if (activeView && activeView.file && activeView.editor) {
        this.scheduleAutoNumber(activeView.editor, activeView, this.settings.openDelay);
      }
      // 编辑触发：防抖后按 frontmatter 授权自动编号
      this.registerEvent(
        this.app.workspace.on("editor-change", (editor, view) => {
          this.scheduleAutoNumber(editor, view);
        })
      );
      // 打开文档触发：防抖用 openDelay（默认 3s），避开打开瞬间多插件初始化的争用
      this.registerEvent(
        this.app.workspace.on("file-open", (file) => {
          if (!file) return;
          const view = this.app.workspace.getActiveViewOfType(MarkdownView);
          if (view && view.file && view.file.path === file.path) {
            this.scheduleAutoNumber(view.editor, view, this.settings.openDelay);
          }
        })
      );
      // 外部修改触发：vault.modify 直接写盘不经编辑器缓冲区（如大纲插件拖拽改层级），
      // editor-change 不触发；且拖拽时活动视图是侧边栏（getActiveViewOfType 为 null），
      // 故用 vault "modify"（同步必触发）+ 遍历叶子按 path 匹配。
      // 防环：applyNumberingInEditor 文本无变化不替换，幂等收敛。
      this.registerEvent(
        this.app.vault.on("modify", (file) => {
          if (!(file instanceof TFile) || file.extension !== "md") return;
          const active = this.app.workspace.getActiveViewOfType(MarkdownView);
          if (active && active.file && active.file.path === file.path) {
            this.scheduleAutoNumber(active.editor, active);
            return;
          }
          this.app.workspace.iterateAllLeaves((leaf) => {
            const v = leaf.view;
            if (v instanceof MarkdownView && v.file && v.file.path === file.path && v.editor) {
              this.scheduleAutoNumber(v.editor, v);
            }
          });
        })
      );
    });

    this.addSettingTab(new NumberHeadingsSettingTab(this.app, this));
  }

  t(key, params) {
    const dict = I18N[this.settings.language] || I18N.zh;
    let text = dict[key] || key;
    if (params) {
      for (const k of Object.keys(params)) text = text.split("{" + k + "}").join(params[k]);
    }
    return text;
  }

  notice(key, params) {
    new Notice(this.t(key, params));
  }

  // 当前活动编辑器执行编号 / 移除
  numberActiveEditor(remove) {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view || !view.editor) return;
    const fmCfg = parseFrontmatterConfig(this.readFrontmatterRaw(view.file));
    if (fmCfg.off) { this.notice("notice_no_headings"); return; }
    const cfg = resolveConfig(this.settings, fmCfg);
    const result = remove ? removeNumberingInEditor(view.editor, cfg) : applyNumberingInEditor(view.editor, cfg);
    if (result.count === 0) this.notice("notice_no_headings");
    else this.notice(remove ? "notice_removed" : "notice_numbered", { count: String(result.count) });
  }

  readFrontmatterRaw(file) {
    try {
      const cache = this.app.metadataCache.getFileCache(file);
      const fm = cache && cache.frontmatter;
      return fm ? fm[FM_KEY] : undefined;
    } catch (e) {
      return undefined;
    }
  }

  // 保存设置到 frontmatter（processFrontMatter 原子写）
  async saveSettingsToFrontmatter(view) {
    const parts = [];
    const s = this.settings;
    parts.push("first-level " + s.minLevel);
    if (s.maxLevel !== 6) parts.push("max " + s.maxLevel);
    if (s.startAt !== 1) parts.push("start-at " + s.startAt);
    parts.push("1.1" + s.separator);
    try {
      await this.app.fileManager.processFrontMatter(view.file, (fm) => {
        fm[FM_KEY] = parts.join(", ");
      });
      this.notice("notice_saved");
    } catch (e) {
      this.notice("notice_save_failed", { msg: String(e && e.message ? e.message : e) });
    }
  }

  // auto 编号调度：编辑 / 打开文档后按延迟自动编号，frontmatter 写 off 可对单篇豁免
  scheduleAutoNumber(editor, view, delay) {
    if (!view || !view.file || !editor) return;
    const path = view.file.path;
    const prev = this._autoTimers.get(path);
    if (prev) clearTimeout(prev);
    const timer = setTimeout(() => {
      this._autoTimers.delete(path);
      this.runAutoNumber(editor, view, path);
    }, delay === undefined ? this.settings.autoDelay : delay);
    this._autoTimers.set(path, timer);
  }

  runAutoNumber(editor, view, expectedPath) {
    if (this._numberingBusy) return;
    if (!view || !view.file || !editor) return;
    if (expectedPath !== undefined) {
      // 调度时锁定的 path：执行时文档已切换则放弃（防误编其他文档）
      if (view.file.path !== expectedPath) return;
    } else if (this.app.workspace.getActiveViewOfType(MarkdownView) !== view) {
      return;
    }
    const fmCfg = parseFrontmatterConfig(this.readFrontmatterRaw(view.file));
    if (fmCfg.off) return; // 单篇 off 豁免
    const cfg = resolveConfig(this.settings, fmCfg);
    this._numberingBusy = true;
    try {
      applyNumberingInEditor(editor, cfg);
    } finally {
      this._numberingBusy = false;
    }
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }
}

// ================================================================
//  编辑器编号核心（收集变更 → 单事务提交，经济替换）
// ================================================================

// 扫描编辑器中层级区间内的标题行：[{ line, level, text }]
function collectHeadingLines(editor, cfg) {
  const lines = [];
  for (let i = 0; i < editor.lineCount(); i++) {
    const m = editor.getLine(i).match(/^(#{1,6})\s+(.*)$/);
    if (!m) continue;
    const level = m[1].length;
    if (level < cfg.minLevel || level > cfg.maxLevel) continue;
    lines.push({ line: i, level, text: m[2] });
  }
  return lines;
}

// 为标题行集合计算编号文本（栈规则，压入即就绪）
function computePrefixes(headings, cfg) {
  const stack = [];
  const prefixes = [];
  for (const h of headings) {
    const depth = h.level - cfg.minLevel + 1;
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
function applyNumberingInEditor(editor, cfg) {
  const headings = collectHeadingLines(editor, cfg);
  if (headings.length === 0) return { count: 0 };
  const prefixes = computePrefixes(headings, cfg);
  const prefixRe = buildPrefixRegex(cfg);
  const changes = [];
  for (let i = 0; i < headings.length; i++) {
    const h = headings[i];
    const lineText = editor.getLine(h.line);
    const hash = lineText.match(/^#{1,6}/)[0];
    const stripped = h.text.replace(prefixRe, ""); // 剥离旧编号前缀，避免重复叠加
    const newText = hash + " " + prefixes[i] + cfg.separator + " " + stripped;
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

// 移除编号：单事务提交；前缀不匹配的标题跳过并继续（不中断整批）
function removeNumberingInEditor(editor, cfg) {
  const headings = collectHeadingLines(editor, cfg);
  if (headings.length === 0) return { count: 0 };
  const prefixRe = buildPrefixRegex(cfg);
  const changes = [];
  for (const h of headings) {
    const lineText = editor.getLine(h.line);
    const m = h.text.match(prefixRe);
    if (!m) continue; // 无编号前缀，跳过
    const newText = lineText.replace(prefixRe, "");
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
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    const t = (k, p) => this.plugin.t(k, p);
    containerEl.empty();

    // 标准头：英文名（中文名）+ 描述（官方要求 setHeading，禁止直接创建 h2/h3）
    new Setting(containerEl).setName(t("setting_title")).setHeading();
    containerEl.createDiv({ cls: "xu-nh-desc", text: t("setting_header_desc") });

    new Setting(containerEl).setName(t("setting_language")).setDesc(t("setting_language_desc")).addDropdown((dd) => {
      dd.addOption("zh", t("lang_zh")).addOption("en", t("lang_en")).setValue(this.plugin.settings.language).onChange(async (v) => {
        this.plugin.settings.language = v;
        await this.plugin.saveSettings();
        this.display();
      });
    });

    new Setting(containerEl).setName(t("sec_style")).setHeading();
    const styleDesc = containerEl.createEl("p", { text: t("style_desc") });
    styleDesc.addClass("xu-nh-desc");

    // 起始 / 结束层级双滑条联动：保证区间连贯（min <= max）
    new Setting(containerEl).setName(t("setting_min_level")).setDesc(t("setting_min_level_desc")).addSlider((sl) => {
      sl.setLimits(1, 6, 1).setValue(this.plugin.settings.minLevel).setDynamicTooltip().onChange(async (v) => {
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
    new Setting(containerEl).setName(t("setting_max_level")).setDesc(t("setting_max_level_desc")).addSlider((sl) => {
      sl.setLimits(1, 6, 1).setValue(this.plugin.settings.maxLevel).setDynamicTooltip().onChange(async (v) => {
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
    new Setting(containerEl).setName(t("setting_separator")).setDesc(t("setting_separator_desc")).addDropdown((dd) => {
      for (const sep of [".", ":", "-", "—", ")"]) dd.addOption(sep, sep + "（1" + sep + " 标题）");
      dd.setValue(this.plugin.settings.separator).onChange(async (v) => {
        this.plugin.settings.separator = v;
        await this.plugin.saveSettings();
      });
    });
    new Setting(containerEl).setName(t("setting_start_at")).setDesc(t("setting_start_at_desc")).addSlider((sl) => {
      sl.setLimits(1, 10, 1).setValue(this.plugin.settings.startAt).setDynamicTooltip().onChange(async (v) => {
        this.plugin.settings.startAt = v;
        await this.plugin.saveSettings();
      });
    });
    new Setting(containerEl).setName(t("setting_auto_delay")).setDesc(t("setting_auto_delay_desc")).addDropdown((dd) => {
      for (const ms of [500, 1000, 2000, 3000]) {
        dd.addOption(String(ms), t("delay_ms", { n: String(ms / 1000) }));
      }
      dd.setValue(String(this.plugin.settings.autoDelay)).onChange(async (v) => {
        this.plugin.settings.autoDelay = parseInt(v, 10);
        await this.plugin.saveSettings();
      });
    });
    new Setting(containerEl).setName(t("setting_open_delay")).setDesc(t("setting_open_delay_desc")).addDropdown((dd) => {
      for (const ms of [1000, 2000, 3000, 5000]) {
        dd.addOption(String(ms), t("delay_ms", { n: String(ms / 1000) }));
      }
      dd.setValue(String(this.plugin.settings.openDelay)).onChange(async (v) => {
        this.plugin.settings.openDelay = parseInt(v, 10);
        await this.plugin.saveSettings();
      });
    });

    containerEl.createEl("hr", { cls: "xu-nh-divider" });
    new Setting(containerEl)
      .setName(t("setting_docs"))
      .setDesc(t("setting_docs_desc"))
      .addButton((btn) => btn.setButtonText(t("btn_github")).onClick(() => window.open(GITHUB_URL)));

    new Setting(containerEl).setName(t("setting_reset")).setDesc(t("setting_reset_desc")).addButton((btn) =>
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
module.exports.__pure = { romanize, deromanize, toLetter, fromLetter, formatValue, parseStyleString, parseFrontmatterConfig, resolveConfig, buildPrefixRegex, prefixFromStack, computePrefixes, previewNumbering };
