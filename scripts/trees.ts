// Keeps a copy of every device tree the board links that isn't in Linux yet, in device-trees/<model id>/:
// a posted series as its mbox plus the .dts and .dtsi files it adds, or the out-of-tree files a model lists
// in devicetree_files, with a SOURCE.md naming where each came from. device-trees/index.json lists them
// for status.ts. A devicetree_files entry is a file URL, a path under data/device-trees/ for a tree sent in
// to this repository, or a patch URL and #path to cut one new file out.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse } from 'yaml';

type Model = { id: string; vendor: string; name: string; devicetree_posted?: string; devicetree_out_of_tree?: string; devicetree_files?: string[] };
type Entry = { state: 'posted' | 'out-of-tree'; source: string; files: string[]; note?: string };

const models: Model[] = parse(readFileSync('data/models.yaml', 'utf8')).models;
const DT_DIR = /^arch\/arm64\/boot\/dts\/(?:qcom|mediatek)\//;

// A URL pinned to a commit, like a commit's .patch, never changes, so it is kept in .cache/trees and fetched once;
// `--fresh` fetches it again
const CACHE_DIR = '.cache/trees';
const fresh = process.argv.includes('--fresh');

async function get(url: string) {
  if (!/[0-9a-f]{40}/.test(url)) return fetchText(url);
  const file = join(CACHE_DIR, createHash('sha256').update(url).digest('hex').slice(0, 32));
  if (!fresh && existsSync(file)) return readFileSync(file, 'utf8');
  const text = await fetchText(url);
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(file, text);
  return text;
}

// A file or repository that was deleted or made private
class Gone extends Error {}

// GitHub's raw file host answers 429 after a burst of requests, so files on GitHub go through its API instead,
// with the workflow's token when there is one, and a 429 or a server error waits and tries again
async function fetchText(url: string) {
  const github = url.match(/^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/);
  const token = process.env.GITHUB_TOKEN;
  const request = github
    ? { url: `https://api.github.com/repos/${github[1]}/${github[2]}/contents/${github[4]}?ref=${github[3]}`, headers: { Accept: 'application/vnd.github.raw', ...(token ? { Authorization: `Bearer ${token}` } : {}) } }
    : { url, headers: {} };
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(request.url, { headers: { 'User-Agent': 'arewearmyet (+https://arewearmyet.com)', ...request.headers } });
    if (response.ok) return response.text();
    if (response.status === 404 || response.status === 410) throw new Gone(`${url}: HTTP ${response.status}`);
    if ((response.status !== 429 && response.status < 500) || attempt === 4) throw new Error(`${url}: HTTP ${response.status}`);
    await new Promise((resolve) => setTimeout(resolve, attempt * 15000));
  }
}

// The device tree files a patch or mbox creates, by name. A patch stack or series can change a file again
// after creating it, so every later section for that file is applied in order with patch(1).
function newTrees(patch: string) {
  const trees = new Map<string, string>();
  const dir = mkdtempSync(join(tmpdir(), 'trees-'));
  for (const section of patch.split(/^diff --git /m).slice(1)) {
    const path = section.match(/^\+\+\+ b\/(\S+)$/m)?.[1];
    if (!path || !DT_DIR.test(path) || !/\.dtsi?$/.test(path)) continue;
    const name = path.replace(DT_DIR, '');
    if (!trees.has(name) && !/^--- \/dev\/null$/m.test(section)) continue;
    try {
      execFileSync('patch', ['-p1', '-s', '-f', '-d', dir], { input: 'diff --git ' + section, stdio: ['pipe', 'ignore', 'pipe'] });
      trees.set(name, readFileSync(join(dir, path), 'utf8'));
    } catch (error) {
      console.warn(`${name}: a later change doesn't apply, keeping the version before it`);
    }
  }
  rmSync(dir, { recursive: true, force: true });
  return trees;
}

async function posted(model: Model, dir: string): Promise<Entry> {
  const url = model.devicetree_posted!;
  const msgid = decodeURIComponent(url.match(/\/patch\/([^/]+)\/?$/)?.[1] ?? '');
  const [patch] = JSON.parse(await get(`https://patchwork.kernel.org/api/1.3/patches/?project=linux-arm-msm&msgid=${encodeURIComponent(msgid)}`));
  if (!patch) throw new Error(`${model.id}: patchwork has no patch ${msgid}`);
  const series = patch.series?.[0];
  const mbox = await get(series?.mbox ?? patch.mbox);
  writeFileSync(`${dir}/series.mbox`, mbox);
  const trees = newTrees(mbox);
  for (const [file, text] of trees) writeFileSync(`${dir}/${file}`, text);
  const files = [...trees.keys()];
  writeFileSync(`${dir}/SOURCE.md`, [
    `# ${model.vendor} ${model.name}`, '',
    `Posted to linux-arm-msm, not in Linux yet: [${series?.name ?? patch.name}](${url})`, '',
    `- Version: ${series?.version ?? 1}, sent ${patch.date.slice(0, 10)} by ${patch.submitter.name}`,
    `- Patchwork state of this patch: ${patch.state}`,
    `- Files: series.mbox (the whole series)${files.length ? ', ' + files.join(', ') : ''}`, '',
    'Copied by scripts/trees.ts. The device tree files keep their own licence lines.', '',
  ].join('\n'));
  return { state: 'posted', source: url, files: ['series.mbox', ...files] };
}

async function outOfTree(model: Model, dir: string): Promise<Entry> {
  const files: string[] = [];
  const patches = new Map<string, Map<string, string>>();
  for (const entry of model.devicetree_files ?? []) {
    const [url, path] = entry.split('#');
    if (path) {
      if (!patches.has(url)) patches.set(url, newTrees(await get(url)));
      const text = patches.get(url)!.get(path);
      if (!text) throw new Error(`${model.id}: ${url} creates no ${path}`);
      writeFileSync(`${dir}/${path}`, text);
      files.push(path);
    } else {
      const file = url.split('/').pop()!;
      writeFileSync(`${dir}/${file}`, url.startsWith('https://') ? await get(url) : readFileSync(url, 'utf8'));
      files.push(file);
    }
  }
  const note = files.length ? undefined : 'No public source of the tree found yet, only the link above.';
  writeFileSync(`${dir}/SOURCE.md`, [
    `# ${model.vendor} ${model.name}`, '',
    `Carried outside Linux and not sent there yet: ${model.devicetree_out_of_tree}`, '',
    ...(files.length ? (model.devicetree_files ?? []).map((source, i) => `- ${files[i]}: from ${source}`) : [`- ${note}`]), '',
    'Copied by scripts/trees.ts. The device tree files keep their own licence lines.', '',
  ].join('\n'));
  return { state: 'out-of-tree', source: model.devicetree_out_of_tree!, files: ['SOURCE.md', ...files], note };
}

// Written next to the old copy and swapped in at the end, so a failed fetch leaves the old copy in place.
// A model whose source is gone keeps its old copy, and the others are still brought up to date.
const OUT = 'device-trees.new';
const index: Record<string, Entry> = {};
const kept: Record<string, Entry> = existsSync('device-trees/index.json') ? JSON.parse(readFileSync('device-trees/index.json', 'utf8')) : {};
rmSync(OUT, { recursive: true, force: true });
for (const model of models) {
  if (!model.devicetree_posted && !model.devicetree_out_of_tree) continue;
  const dir = `${OUT}/${model.id}`;
  mkdirSync(dir, { recursive: true });
  try {
    index[model.id] = model.devicetree_posted ? await posted(model, dir) : await outOfTree(model, dir);
  } catch (error) {
    const old = kept[model.id];
    if (!(error instanceof Gone) || old?.source !== (model.devicetree_posted ?? model.devicetree_out_of_tree)) throw error;
    console.log(`::warning::${model.id}: ${error.message}, keeping the copy from before`);
    rmSync(dir, { recursive: true });
    cpSync(`device-trees/${model.id}`, dir, { recursive: true });
    index[model.id] = old;
  }
  console.log(`${model.id}: ${index[model.id].state}, ${index[model.id].files.join(', ')}`);
}
writeFileSync(`${OUT}/index.json`, JSON.stringify(index, null, 2) + '\n');
writeFileSync(`${OUT}/README.md`, [
  '# Device trees not in Linux yet', '',
  'A copy of every device tree the board links that Linux doesn\'t have yet: the series posted to linux-arm-msm',
  'and the trees other kernels carry. scripts/trees.ts rewrites this folder from data/models.yaml every day.',
  'Each folder\'s SOURCE.md says where its files came from.', '',
].join('\n'));
rmSync('device-trees', { recursive: true, force: true });
renameSync(OUT, 'device-trees');
