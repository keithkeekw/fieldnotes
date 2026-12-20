import assert from "node:assert/strict";
import test from "node:test";
import { cleanRichText, htmlToMarkdown, sanitizeHtml } from "../text.js";

test("sanitizeHtml strips scripts but preserves tables", () => {
  const html = '<table><tr><th><p>Metric</p></th><th><p>Value</p></th></tr><tr><td><p>Quality</p></td><td><p><strong>92%</strong></p></td></tr></table><script>alert(1)</script>';
  const clean = sanitizeHtml(html);
  assert.ok(clean.includes("<table>"));
  assert.ok(clean.includes("<th>"));
  assert.ok(!clean.includes("<script"));
  assert.ok(!clean.includes("alert"));
});

test("htmlToMarkdown renders GFM tables with clean cells", () => {
  const markdown = htmlToMarkdown(
    "<table><tbody><tr><th><p>Metric</p></th><th><p>Value</p></th></tr><tr><td><p>Quality</p></td><td><p><strong>92%</strong></p></td></tr></tbody></table>",
  );
  assert.equal(markdown, "| Metric | Value |\n| --- | --- |\n| Quality | **92%** |");
});

test("cleanRichText removes empty formatting", () => {
  assert.equal(cleanRichText("<p><br></p>"), "");
  assert.equal(cleanRichText("<p>Hello</p>"), "<p>Hello</p>");
});
