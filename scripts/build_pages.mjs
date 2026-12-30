import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const docs = path.join(root, 'docs');
const readSource = (name) => fs.readFileSync(path.join(root, name), 'utf8').replace(/\r\n/g, '\n');

function buildIndex() {
  let html = readSource('Index.html').replace('  <base target="_top">\n', '');
  const marker = "  <?!= include('App'); ?>";
  const bridgeTags = '  <script src="./config.js"></script>\n  <script src="./assets/api-bridge.js"></script>\n';
  if (!html.includes(marker)) throw new Error('Titik pemasangan API bridge pada Index.html tidak ditemukan.');
  html = html.replace(marker, bridgeTags + marker);
  return html.replace(/<\?!=\s*include\(['"]([^'"]+)['"]\);\s*\?>/g, (_match, name) => readSource(`${name}.html`));
}

function buildSelfPage() {
  let html = readSource('SelfAbsensi.html');
  const templateConstants = `const SELF_TYPE = <?!= JSON.stringify(selfType) ?>;
let SELF_TOKEN = <?!= JSON.stringify(selfToken) ?>;
const SELF_BUILD = <?!= JSON.stringify(selfBuild) ?>;`;
  const staticConstants = `const SELF_PAGE_PARAMS = new URLSearchParams(window.location.search);
const SELF_TYPE = String(SELF_PAGE_PARAMS.get('self') || '').toLowerCase();
let SELF_TOKEN = String(SELF_PAGE_PARAMS.get('token') || '');
const SELF_BUILD = 'GTCMS-V2.0-INDUCTION-ASSESSMENT-2026.12.25.04';`;
  if (!html.includes(templateConstants)) throw new Error('Konstanta template SelfAbsensi.html tidak ditemukan.');
  html = html.replace(templateConstants, staticConstants);
  const marker = '<script>\nconst SELF_PAGE_PARAMS';
  const bridgeTags = '<script src="./config.js"></script>\n<script src="./assets/api-bridge.js"></script>\n<script>\nconst SELF_PAGE_PARAMS';
  if (!html.includes(marker)) throw new Error('Titik pemasangan API bridge pada SelfAbsensi.html tidak ditemukan.');
  return html.replace(marker, bridgeTags);
}

fs.mkdirSync(path.join(docs, 'assets'), { recursive: true });
fs.writeFileSync(path.join(docs, 'index.html'), buildIndex(), 'utf8');
fs.writeFileSync(path.join(docs, 'self.html'), buildSelfPage(), 'utf8');
console.log(`GitHub Pages source generated in ${docs}`);
