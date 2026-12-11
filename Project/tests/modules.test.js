/* Loads every browser file, so a typo in a screen that the other tests don't reach still fails
   npm test. (Views and presenters only touch the page when a screen is shown, not when loaded.) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const src = fileURLToPath(new URL('../src', import.meta.url));
const files = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? files(p) : p.endsWith('.js') ? [p] : []; });

test('every file in src/ loads', async () => {
  // main.js starts the app on load (it needs a page); everything it imports is checked here.
  const all = files(src).filter((f) => relative(src, f) !== 'main.js');
  assert.ok(all.length > 50);
  for (const f of all) {
    await assert.doesNotReject(import(pathToFileURL(f).href), relative(src, f));
  }
});
