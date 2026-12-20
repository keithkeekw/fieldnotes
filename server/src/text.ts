import DOMPurify from "isomorphic-dompurify";
import TurndownService from "turndown";
import { tables } from "turndown-plugin-gfm";

const turndown = new TurndownService({ headingStyle: "atx", bulletListMarker: "-" });
turndown.use(tables);
turndown.addRule("tableCell", {
  filter: ["th", "td"],
  replacement: (content, node) => {
    const siblings = node.parentNode ? Array.from(node.parentNode.childNodes) : [];
    const prefix = siblings.indexOf(node) === 0 ? "| " : " ";
    const text = content.replace(/\s*\n+\s*/g, " ").replace(/\|/g, "\\|").trim();
    return `${prefix}${text} |`;
  },
});

const ALLOWED_TAGS = [
  "p",
  "br",
  "strong",
  "em",
  "b",
  "i",
  "u",
  "ul",
  "ol",
  "li",
  "h2",
  "h3",
  "a",
  "blockquote",
  "code",
  "pre",
  "table",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "th",
  "td",
  "colgroup",
  "col",
];
const ALLOWED_ATTR = ["href", "target", "rel", "colspan", "rowspan", "colwidth"];

export function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
  });
}

export function cleanRichText(html: string): string {
  const sanitized = sanitizeHtml(html || "").trim();
  if (!sanitized) return "";
  const text = sanitized.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();
  return text ? sanitized : "";
}

export function htmlToMarkdown(html: string): string {
  return turndown.turndown(sanitizeHtml(html)).trim();
}
