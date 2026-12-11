/**
 * Lightweight Zero-Dependency Canvas2D Markdown Rich-Text Engine.
 * Supports:
 * - Inline: ***bold italic***, **bold**, *italic*, ~~strike~~, `code`, ==highlight==, [link](url)
 * - Block : # / ## / ### headings, > blockquotes, - / * / + unordered lists, 1. ordered lists, --- dividers
 * - Works seamlessly with Holofy solid & multi-stop gradient colors, CJK + Latin wrapping, and L/C/R alignment.
 */
import { roundRect } from './image-ops.js';
import { resolveCanvasColor } from './color-fill.js';

const DEFAULT_MONO = 'ui-monospace, "Cascadia Mono", "Consolas", monospace';

export function parseInlineMarkdown(input, inherited = {}) {
  const src = String(input ?? '');
  const base = {
    bold: Boolean(inherited.bold),
    italic: Boolean(inherited.italic),
    strike: Boolean(inherited.strike),
    code: Boolean(inherited.code),
    highlight: Boolean(inherited.highlight),
    underline: Boolean(inherited.underline)
  };
  const runs = [];
  let buf = '';
  let i = 0;

  const flush = () => {
    if (buf) {
      runs.push({ text: buf, ...base });
      buf = '';
    }
  };

  while (i < src.length) {
    // Backslash escape
    if (src[i] === '\\' && i + 1 < src.length && /[\\*_~`=[\]()]/.test(src[i + 1])) {
      buf += src[i + 1];
      i += 2;
      continue;
    }

    // Inline code `...`
    if (src[i] === '`') {
      const end = src.indexOf('`', i + 1);
      if (end > i + 1) {
        flush();
        runs.push({ text: src.slice(i + 1, end), ...base, code: true });
        i = end + 1;
        continue;
      }
    }

    // Link [label](url) -> render label cleanly underlined
    if (src[i] === '[') {
      const mid = src.indexOf('](', i + 1);
      if (mid > i + 1) {
        const end = src.indexOf(')', mid + 2);
        if (end > mid + 2) {
          flush();
          runs.push(...parseInlineMarkdown(src.slice(i + 1, mid), { ...base, underline: true }));
          i = end + 1;
          continue;
        }
      }
    }

    // ***bold italic***
    if (src.startsWith('***', i)) {
      const end = src.indexOf('***', i + 3);
      if (end > i + 3) {
        flush();
        runs.push(...parseInlineMarkdown(src.slice(i + 3, end), { ...base, bold: true, italic: true }));
        i = end + 3;
        continue;
      }
    }

    // **bold** or __bold__
    if (src.startsWith('**', i) || src.startsWith('__', i)) {
      const tok = src.slice(i, i + 2);
      const end = src.indexOf(tok, i + 2);
      if (end > i + 2) {
        flush();
        runs.push(...parseInlineMarkdown(src.slice(i + 2, end), { ...base, bold: true }));
        i = end + 2;
        continue;
      }
    }

    // ~~strike~~
    if (src.startsWith('~~', i)) {
      const end = src.indexOf('~~', i + 2);
      if (end > i + 2) {
        flush();
        runs.push(...parseInlineMarkdown(src.slice(i + 2, end), { ...base, strike: true }));
        i = end + 2;
        continue;
      }
    }

    // ==highlight==
    if (src.startsWith('==', i)) {
      const end = src.indexOf('==', i + 2);
      if (end > i + 2) {
        flush();
        runs.push(...parseInlineMarkdown(src.slice(i + 2, end), { ...base, highlight: true }));
        i = end + 2;
        continue;
      }
    }

    // *italic* (require non-space after opening *)
    if (src[i] === '*' && src[i + 1] && src[i + 1] !== ' ' && src[i + 1] !== '*') {
      const end = src.indexOf('*', i + 1);
      if (end > i + 1 && src[end - 1] !== ' ') {
        flush();
        runs.push(...parseInlineMarkdown(src.slice(i + 1, end), { ...base, italic: true }));
        i = end + 1;
        continue;
      }
    }

    // _italic_ (avoid triggering inside identifiers like DRIFTER_01)
    if (
      src[i] === '_' &&
      (i === 0 || !/[A-Za-z0-9]/.test(src[i - 1])) &&
      src[i + 1] &&
      src[i + 1] !== ' ' &&
      src[i + 1] !== '_'
    ) {
      const end = src.indexOf('_', i + 1);
      if (end > i + 1 && src[end - 1] !== ' ' && (!src[end + 1] || !/[A-Za-z0-9]/.test(src[end + 1]))) {
        flush();
        runs.push(...parseInlineMarkdown(src.slice(i + 1, end), { ...base, italic: true }));
        i = end + 1;
        continue;
      }
    }

    buf += src[i];
    i++;
  }

  flush();
  return runs;
}

function buildRunFont(run, fontSize, fontWeight, fontFamily, monoFont) {
  const style = run.italic ? 'italic ' : '';
  const w = run.bold ? Math.min(900, Math.max(700, fontWeight + 200)) : fontWeight;
  const sz = run.code ? Math.max(10, Math.round(fontSize * 0.90)) : Math.round(fontSize);
  const fam = run.code ? monoFont || DEFAULT_MONO : fontFamily;
  return `${style}${w} ${sz}px ${fam}`;
}

function measureRun(ctx, run, fontSize, fontWeight, fontFamily, monoFont) {
  ctx.font = buildRunFont(run, fontSize, fontWeight, fontFamily, monoFont);
  const textW = ctx.measureText(run.text).width;
  const padX = run.code ? fontSize * 0.24 : run.highlight ? fontSize * 0.14 : 0;
  return { textW, padX, totalW: textW + padX * 2 };
}

export function measureMarkdownLineWidth(ctx, text, { fontSize, fontWeight = 500, fontFamily, monoFont = DEFAULT_MONO, inherited } = {}) {
  const runs = parseInlineMarkdown(text, inherited);
  let total = 0;
  for (const r of runs) {
    total += measureRun(ctx, r, fontSize, fontWeight, fontFamily, monoFont).totalW;
  }
  return total;
}

export function fitMarkdownLineSize(ctx, text, basePx, minPx, maxW, { fontWeight = 700, fontFamily, monoFont = DEFAULT_MONO, inherited } = {}) {
  let size = Math.round(basePx);
  const minSize = Math.round(minPx);
  const measured = measureMarkdownLineWidth(ctx, text, { fontSize: size, fontWeight, fontFamily, monoFont, inherited });
  if (measured > maxW && measured > 0) {
    size = Math.max(minSize, Math.floor((size * maxW) / measured));
  }
  return size;
}

function drawStyledRunsLine(ctx, runs, anchorX, y, opts) {
  const {
    fontSize,
    fontWeight = 500,
    fontFamily,
    monoFont = DEFAULT_MONO,
    align = 'left',
    baseline = 'middle',
    maxWidth = Infinity,
    color = '#FFFFFF',
    accentColor = '#F5B971',
    codeBg = 'rgba(255, 255, 255, 0.14)',
    highlightBg = 'rgba(245, 185, 113, 0.24)',
    isLightSurface = false
  } = opts;

  if (!runs.length) return 0;

  const metrics = runs.map((r) => ({ run: r, ...measureRun(ctx, r, fontSize, fontWeight, fontFamily, monoFont) }));
  const rawW = metrics.reduce((acc, m) => acc + m.totalW, 0);
  const scaleX = Number.isFinite(maxWidth) && rawW > maxWidth && rawW > 0 ? maxWidth / rawW : 1;
  const visualW = rawW * scaleX;

  let startX = anchorX;
  if (align === 'center') startX = anchorX - visualW / 2;
  else if (align === 'right') startX = anchorX - visualW;

  const yTop = baseline === 'top' ? y : baseline === 'middle' ? y - fontSize * 0.54 : y - fontSize * 0.82;
  const yMid = yTop + fontSize * 0.54;
  const yBot = yTop + fontSize * 1.06;

  ctx.save();
  if (scaleX < 1) {
    ctx.translate(startX, 0);
    ctx.scale(scaleX, 1);
    ctx.translate(-startX, 0);
  }

  const gradEndX = startX + rawW;
  const mainFill =
    typeof color === 'string'
      ? resolveCanvasColor(ctx, color, startX, yTop, gradEndX, yBot)
      : color;
  const accFill =
    typeof accentColor === 'string'
      ? resolveCanvasColor(ctx, accentColor, startX, yTop, gradEndX, yBot)
      : accentColor;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  let cx = startX;
  for (const { run, textW, padX, totalW } of metrics) {
    // Background pill for `code` or ==highlight==
    if (run.code || run.highlight) {
      ctx.save();
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      const pillH = fontSize * 1.08;
      const pillY = yMid - pillH / 2;
      ctx.fillStyle = run.code ? codeBg : highlightBg;
      roundRect(ctx, cx, pillY, totalW, pillH, fontSize * 0.22);
      ctx.fill();
      if (run.code) {
        ctx.strokeStyle = isLightSurface ? 'rgba(18, 24, 38, 0.18)' : 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = Math.max(1, fontSize * 0.045);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.font = buildRunFont(run, fontSize, fontWeight, fontFamily, monoFont);
    ctx.fillStyle = run.highlight && !isLightSurface ? accFill : mainFill;
    ctx.fillText(run.text, cx + padX, yMid);

    if (run.strike || run.underline) {
      ctx.save();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = run.highlight && !isLightSurface ? accFill : mainFill;
      ctx.lineWidth = Math.max(1.2, fontSize * 0.065);
      const lineY = run.strike ? yMid + fontSize * 0.02 : yMid + fontSize * 0.44;
      ctx.beginPath();
      ctx.moveTo(cx + padX, lineY);
      ctx.lineTo(cx + padX + textW, lineY);
      ctx.stroke();
      ctx.restore();
    }

    cx += totalW;
  }

  ctx.restore();
  return visualW;
}

export function drawMarkdownLine(ctx, text, x, y, opts) {
  const runs = parseInlineMarkdown(text, opts?.inherited);
  return drawStyledRunsLine(ctx, runs, x, y, opts);
}

function wrapRunsToLines(ctx, runs, maxWidth, fontSize, fontWeight, fontFamily, monoFont) {
  const lines = [];
  let cur = [];
  let curW = 0;

  const pushLine = () => {
    lines.push(cur);
    cur = [];
    curW = 0;
  };

  for (const run of runs) {
    // Keep inline `code` pills atomic unless wider than full line
    if (run.code) {
      const w = measureRun(ctx, run, fontSize, fontWeight, fontFamily, monoFont).totalW;
      if (curW + w > maxWidth && cur.length > 0) pushLine();
      cur.push(run);
      curW += w;
      continue;
    }

    const NO_LINE_START = /^[。，、；：！？）》】」』”’.,;:!?)}\]]$/;
    // Tokenize keeping ASCII word chunks intact while breaking CJK per character
    const tokens = run.text.match(/[A-Za-z0-9]+|[^\sA-Za-z0-9]|\s+/g) || [];
    for (const tok of tokens) {
      if (cur.length === 0 && /^\s+$/.test(tok)) continue;
      const chunkRun = { ...run, text: tok };
      const w = measureRun(ctx, chunkRun, fontSize, fontWeight, fontFamily, monoFont).totalW;
      // CJK kinsoku (避头点): allow slight hanging punctuation rather than stranding `。` / `，` alone on a new line
      const isHangPunct = NO_LINE_START.test(tok) && cur.length > 0 && curW + w <= maxWidth + fontSize * 0.95;
      if (curW + w > maxWidth && cur.length > 0 && !isHangPunct) {
        pushLine();
        if (/^\s+$/.test(tok)) continue;
      }
      // If a single long Latin token still overflows an empty line, split char-by-char
      if (w > maxWidth && tok.length > 1) {
        let piece = '';
        for (const ch of tok) {
          const testW = measureRun(ctx, { ...run, text: piece + ch }, fontSize, fontWeight, fontFamily, monoFont).totalW;
          if (curW + testW > maxWidth && (piece || cur.length > 0)) {
            if (piece) {
              cur.push({ ...run, text: piece });
              piece = '';
            }
            pushLine();
          }
          piece += ch;
        }
        if (piece) {
          cur.push({ ...run, text: piece });
          curW += measureRun(ctx, { ...run, text: piece }, fontSize, fontWeight, fontFamily, monoFont).totalW;
        }
        continue;
      }
      const prev = cur[cur.length - 1];
      if (
        prev &&
        !prev.code &&
        prev.bold === chunkRun.bold &&
        prev.italic === chunkRun.italic &&
        prev.strike === chunkRun.strike &&
        prev.highlight === chunkRun.highlight &&
        prev.underline === chunkRun.underline
      ) {
        prev.text += tok;
      } else {
        cur.push(chunkRun);
      }
      curW += w;
    }
  }
  if (cur.length > 0) lines.push(cur);
  return lines;
}

function buildMarkdownBlockItems(ctx, text, opts) {
  const {
    maxWidth,
    fontSize,
    lineHeight,
    fontWeight = 500,
    fontFamily,
    monoFont = DEFAULT_MONO,
    autoQuoteQuotes = false
  } = opts;

  const rawLines = String(text ?? '').split('\n');
  const items = [];
  let sawQuoteDivider = false;

  for (let idx = 0; idx < rawLines.length; idx++) {
    const raw = rawLines[idx];
    const trimmed = raw.trim();

    if (!trimmed) {
      if (items.length > 0) items.push({ kind: 'gap', height: Math.round(lineHeight * 0.42) });
      continue;
    }

    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      items.push({ kind: 'hr', height: Math.round(lineHeight * 0.55) });
      continue;
    }

    let kind = 'para';
    let content = trimmed;
    let prefix = '';
    let scale = 1.0;
    let inherited = {};
    let indent = 0;

    const hMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    const qMatch = trimmed.match(/^>\s?(.*)$/);
    const ulMatch = trimmed.match(/^[-*+]\s+(.+)$/);
    const olMatch = trimmed.match(/^(\d+\.)\s+(.+)$/);

    if (hMatch) {
      kind = 'heading';
      const lvl = hMatch[1].length;
      scale = lvl === 1 ? 1.20 : lvl === 2 ? 1.12 : 1.06;
      inherited = { bold: true };
      content = hMatch[2];
    } else if (qMatch) {
      kind = 'quote';
      inherited = { italic: true };
      content = qMatch[1];
      indent = Math.round(fontSize * 0.65);
    } else if (ulMatch) {
      kind = 'list';
      prefix = '•';
      content = ulMatch[1];
      indent = Math.round(fontSize * 0.85);
    } else if (olMatch) {
      kind = 'list';
      prefix = olMatch[1];
      content = olMatch[2];
      indent = Math.round(fontSize * 1.15);
    } else if (autoQuoteQuotes && (trimmed.startsWith('“') || trimmed.startsWith('"') || trimmed.startsWith('「'))) {
      kind = 'autoquote';
      inherited = { italic: true };
      if (!sawQuoteDivider && items.length > 0) {
        sawQuoteDivider = true;
        items.push({ kind: 'hr', short: true, height: Math.round(lineHeight * 0.48) });
      }
    }

    const fs = Math.round(fontSize * scale);
    const lh = Math.round(lineHeight * (scale > 1 ? scale * 0.96 : 1));
    const runs = parseInlineMarkdown(content, inherited);
    const availW = Math.max(40, maxWidth - indent);
    const wrapped = wrapRunsToLines(ctx, runs, availW, fs, fontWeight, fontFamily, monoFont);

    for (let li = 0; li < wrapped.length; li++) {
      items.push({
        kind,
        runs: wrapped[li],
        prefix: li === 0 ? prefix : '',
        indent,
        fontSize: fs,
        height: lh
      });
    }
  }
  return items;
}

export function measureMarkdownBlockHeight(ctx, text, opts) {
  const { maxHeight = Infinity, maxLines = Infinity } = opts;
  const items = buildMarkdownBlockItems(ctx, text, opts);
  let totalH = 0;
  let lineCount = 0;
  for (const it of items) {
    if (it.kind !== 'gap' && it.kind !== 'hr') {
      if (lineCount >= maxLines) break;
      lineCount++;
    }
    if (totalH + it.height > maxHeight && totalH > 0) break;
    totalH += it.height;
  }
  return totalH;
}

export function drawMarkdownBlock(ctx, text, anchorX, startY, opts) {
  const {
    maxWidth,
    maxHeight = Infinity,
    maxLines = Infinity,
    align = 'left',
    fontSize,
    fontWeight = 500,
    fontFamily,
    monoFont = DEFAULT_MONO,
    color = '#FFFFFF',
    mutedColor = 'rgba(220, 228, 245, 0.76)',
    accentColor = '#F5B971',
    dividerColor = 'rgba(255, 255, 255, 0.18)',
    codeBg = 'rgba(255, 255, 255, 0.14)',
    highlightBg = 'rgba(245, 185, 113, 0.24)',
    isLightSurface = false
  } = opts;

  const items = buildMarkdownBlockItems(ctx, text, opts);
  const visible = [];
  let accH = 0;
  let lineCount = 0;
  let truncated = false;

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const isText = it.kind !== 'gap' && it.kind !== 'hr';
    if (isText && lineCount >= maxLines) {
      truncated = true;
      break;
    }
    if (accH + it.height > maxHeight && visible.length > 0) {
      truncated = true;
      break;
    }
    visible.push(it);
    accH += it.height;
    if (isText) lineCount++;
  }

  // Append clean ellipsis to last text line if truncated
  if (truncated) {
    for (let i = visible.length - 1; i >= 0; i--) {
      const it = visible[i];
      if (it.runs && it.runs.length) {
        const lastRun = it.runs[it.runs.length - 1];
        if (!lastRun.text.endsWith('…')) {
          lastRun.text = lastRun.text.replace(/\s+$/, '') + '…';
        }
        break;
      }
    }
  }

  let curY = startY;
  for (const it of visible) {
    if (it.kind === 'gap') {
      curY += it.height;
      continue;
    }
    if (it.kind === 'hr') {
      const lineY = curY + it.height * 0.48;
      const lineW = it.short ? maxWidth * 0.42 : maxWidth;
      const lx = align === 'center' ? anchorX - lineW / 2 : align === 'right' ? anchorX - lineW : anchorX;
      ctx.save();
      ctx.strokeStyle = dividerColor;
      ctx.lineWidth = Math.max(1.2, fontSize * 0.055);
      ctx.beginPath();
      ctx.moveTo(lx, lineY);
      ctx.lineTo(lx + lineW, lineY);
      ctx.stroke();
      ctx.restore();
      curY += it.height;
      continue;
    }

    const useMuted = it.kind === 'quote' || it.kind === 'autoquote';
    const textColor = useMuted ? mutedColor : color;
    const isLeft = align === 'left';
    const lineAnchorX = isLeft ? anchorX + it.indent : anchorX;
    const lineMaxW = Math.max(40, maxWidth - (isLeft ? it.indent : 0));

    if (it.kind === 'quote' && isLeft) {
      ctx.save();
      ctx.fillStyle =
        typeof accentColor === 'string'
          ? resolveCanvasColor(ctx, accentColor, anchorX, curY, anchorX + 4, curY + it.height)
          : accentColor;
      ctx.fillRect(anchorX + 2, curY + it.height * 0.14, Math.max(2.5, fontSize * 0.12), it.height * 0.72);
      ctx.restore();
    }

    if (it.kind === 'list' && it.prefix && isLeft) {
      ctx.save();
      ctx.font = `700 ${it.fontSize}px ${fontFamily}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle =
        typeof accentColor === 'string'
          ? resolveCanvasColor(ctx, accentColor, anchorX, curY, anchorX + it.indent, curY + it.height)
          : accentColor;
      ctx.fillText(it.prefix, anchorX + 2, curY + it.fontSize * 0.54);
      ctx.restore();
    }

    drawStyledRunsLine(ctx, it.runs, lineAnchorX, curY, {
      fontSize: it.fontSize,
      fontWeight,
      fontFamily,
      monoFont,
      align,
      baseline: 'top',
      maxWidth: lineMaxW,
      color: textColor,
      accentColor,
      codeBg,
      highlightBg,
      isLightSurface
    });

    curY += it.height;
  }

  return curY - startY;
}
