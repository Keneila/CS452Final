/* Builds a copy of the app that needs no server, for static hosting such as GitHub Pages:

     npm run build:pages     ->  dist/pages/

   The copy keeps everyone's data in their own browser (STORAGE = 'localStorage'): sign-up,
   check-ins, predictions, the pain tracker, reports and offline use all work, and nothing is sent
   anywhere. The beta (server) choice is hidden, since there's no server. Accounts made in the same
   browser can still connect to each other.

   All paths in the app are relative, so it works from a sub-folder like
   https://<user>.github.io/<repo>/. Upload the *contents* of dist/pages to the repository. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'dist', 'pages');

/** Replaces exactly one piece of text in a copied file, failing loudly if the source changed. */
function swap(file, from, to) {
  const p = path.join(out, file), s = fs.readFileSync(p, 'utf8');
  if (!s.includes(from)) throw new Error('build-pages: expected to find ' + JSON.stringify(from) + ' in ' + file);
  fs.writeFileSync(p, s.replace(from, to));
}

// Start clean, but keep .git so dist/pages can be its own repository that you rebuild and push.
fs.mkdirSync(out, { recursive: true });
for (const e of fs.readdirSync(out)) if (e !== '.git') fs.rmSync(path.join(out, e), { recursive: true, force: true });
for (const f of ['index.html', 'style.css', 'sw.js']) fs.copyFileSync(path.join(root, f), path.join(out, f));
fs.cpSync(path.join(root, 'src'), path.join(out, 'src'), { recursive: true });
fs.cpSync(path.join(root, 'fonts'), path.join(out, 'fonts'), { recursive: true });

// No server: keep data in the browser.
swap('src/dao/createDAOFactory.js', "export const STORAGE = 'hybrid';", "export const STORAGE = 'localStorage'; // set by tools/build-pages.mjs");
// A new cache name each build, so the offline copy of the app picks up the new files.
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
swap('sw.js', "const CACHE = 'mm-app-v2';", "const CACHE = 'mm-pages-" + stamp + "';");

// GitHub Pages runs files through Jekyll unless this file exists; the app doesn't need it.
fs.writeFileSync(path.join(out, '.nojekyll'), '');
fs.writeFileSync(path.join(out, 'README.md'), [
  '# Menstrual Manager',
  '',
  'A cycle tracker that runs entirely in your browser. Your account and logs are saved in this',
  'browser only and are never sent anywhere. Clearing this site\'s data deletes them, so use',
  'Profile > Download my data to keep a copy.',
  '',
  'Built with `npm run build:pages` from the main project. Do not edit these files directly.',
  ''
].join('\n'));

let count = 0;
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.isDirectory()) walk(path.join(d, e.name)); else count++; } })(out);
console.log('Built ' + count + ' files in ' + path.relative(root, out) + path.sep + '\nUpload everything inside that folder to your GitHub Pages repository.');
