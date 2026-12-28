// Rich-text storage helpers (shared client + server).
//
// Text-note bodies may now contain a small, safe subset of HTML
// produced by the editor toolbar (bold / italic / underline /
// highlight / colour / size / headings / lists / alignment).
// Old notes are plain text and keep working: bodyToHtml() turns
// plain text into paragraphs, plainTextFromBody() strips tags for
// search + card previews. Everything rendered or stored passes
// through sanitizeRichHtml() — allowlisted tags + style values
// only, so stored content can never carry script/event handlers.

const ALLOWED_TAGS = new Set([
  "p", "div", "br", "strong", "b", "em", "i", "u", "s", "strike",
  "mark", "span", "ul", "ol", "li", "h1", "h2", "h3", "blockquote",
]);

const COLOR_RE =
  /^(#[0-9a-f]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\)|transparent|inherit|currentcolor|black|white|red|orange|yellow|green|blue|purple|pink|gray|grey)$/i;
const FONT_SIZE_RE =
  /^(\d+(\.\d+)?(px|em|rem|%)|small|medium|large|x-large|xx-large)$/i;

function cleanStyle(raw: string): string {
  const out: string[] = [];
  for (const decl of raw.split(";")) {
    const idx = decl.indexOf(":");
    if (idx < 0) continue;
    const prop = decl.slice(0, idx).trim().toLowerCase();
    const value = decl.slice(idx + 1).trim().toLowerCase();
    if (!value || /url|expression|javascript:/.test(value)) continue;
    if ((prop === "color" || prop === "background-color") && COLOR_RE.test(value))
      out.push(`${prop}: ${value}`);
    else if (prop === "font-size" && FONT_SIZE_RE.test(value))
      out.push(`${prop}: ${value}`);
    else if (
      prop === "text-align" &&
      ["left", "center", "right", "justify"].includes(value)
    )
      out.push(`${prop}: ${value}`);
    else if (
      prop === "font-weight" &&
      /^(bold|bolder|normal|[1-9]00)$/.test(value)
    )
      out.push(`${prop}: ${value}`);
    else if (prop === "font-style" && ["italic", "normal"].includes(value))
      out.push(`${prop}: ${value}`);
    else if (
      prop === "text-decoration" &&
      /^(underline|line-through|none)( (underline|line-through))?$/.test(value)
    )
      out.push(`${prop}: ${value}`);
  }
  return out.join("; ");
}

function escapeText(s: string): string {
  return s
    .replace(/&(?!(amp|lt|gt|quot|#39|nbsp);)/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Allowlist-sanitize editor HTML. Safe for dangerouslySetInnerHTML. */
export function sanitizeRichHtml(html: string): string {
  if (!html) return "";
  // Drop script/style/iframe etc. together with their contents.
  let s = html.replace(
    /<(script|style|iframe|object|embed|form|textarea|title|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
    "",
  );
  s = s.replace(/<!--[\s\S]*?-->/g, "");
  let out = "";
  let last = 0;
  const tagRe = /<\/?([a-zA-Z][a-zA-Z0-9]*)((?:\s+[^<>]*?)?)\s*\/?>/g;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(s)) !== null) {
    out += escapeText(s.slice(last, m.index));
    last = m.index + m[0].length;
    const tag = m[1].toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) continue; // strip tag, keep its text
    const closing = m[0].startsWith("</");
    if (closing) {
      if (tag !== "br") out += `</${tag}>`;
      continue;
    }
    if (tag === "br") {
      out += "<br>";
      continue;
    }
    const attrs = m[2] ?? "";
    const styleMatch = attrs.match(/style\s*=\s*"([^"]*)"|style\s*=\s*'([^']*)'/i);
    const alignMatch = attrs.match(/align\s*=\s*"?(left|center|right|justify)"?/i);
    let style = styleMatch ? cleanStyle(styleMatch[1] ?? styleMatch[2] ?? "") : "";
    if (alignMatch && !style.includes("text-align"))
      style = style ? `${style}; text-align: ${alignMatch[1].toLowerCase()}` : `text-align: ${alignMatch[1].toLowerCase()}`;
    out += style ? `<${tag} style="${style}">` : `<${tag}>`;
  }
  out += escapeText(s.slice(last));
  return out.trim();
}

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/gi, " ")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) =>
      String.fromCodePoint(parseInt(n, 16)),
    )
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&");
}

/** Plain text of a body (rich HTML or legacy plain) — search/preview. */
export function plainTextFromBody(body: string): string {
  if (!body) return "";
  const text = body
    .replace(
      /<(script|style|iframe|object|embed|form|textarea|title|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
      "",
    )
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h1|h2|h3|blockquote|ul|ol)>/gi, "\n")
    .replace(/<[^>]+>/g, "");
  return decodeEntities(text).replace(/\n{3,}/g, "\n\n").trim();
}

const RICH_TAG_RE =
  /<(p|div|br|strong|b|em|i|u|s|strike|mark|span|ul|ol|li|h1|h2|h3|blockquote)[\s>]/i;

/** HTML to render/edit: rich bodies sanitized, legacy plain text
 *  escaped and split into paragraphs (newlines preserved). */
export function bodyToHtml(body: string): string {
  if (!body) return "";
  if (RICH_TAG_RE.test(body) || /&(amp|lt|gt|quot|nbsp);/.test(body))
    return sanitizeRichHtml(body);
  return body
    .split(/\n{2,}/)
    .map((para) => `<p>${escapeText(para).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

export function isEmptyBody(body: string): boolean {
  return plainTextFromBody(body).trim().length === 0;
}
