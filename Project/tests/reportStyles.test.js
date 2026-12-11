/* The phone prints reports with src/view/reportStyles.js; its rules must stay the same as style.css's. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { REPORT_RULES, reportDocument } from '../src/view/reportStyles.js';

test('report print styles match style.css', () => {
  const css = new Set(fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8').split(/\r?\n/));
  const rules = REPORT_RULES.split('\n').filter((l) => l.trim());
  assert.ok(rules.length > 20);
  rules.forEach((l) => assert.ok(css.has(l), 'not in style.css (update reportStyles.js): ' + l));
  assert.match(reportDocument('Report', '<article class="rp">x</article>'), /^<!doctype html>.*<article class="rp">x<\/article><\/body><\/html>$/s);
});
