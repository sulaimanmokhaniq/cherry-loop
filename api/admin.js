// Serverless admin API for the Cherry Loop site.
// Saves data/site.json and product images to GitHub in ONE commit; Vercel then redeploys automatically.
// Env vars (Vercel -> Settings -> Environment Variables):
//   GITHUB_TOKEN    fine-grained token, repo "cherry-loop", permission Contents: Read and write
//   ADMIN_PASSWORD  password for /admin
//   GITHUB_REPO     optional, default sulaimanmokhaniq/cherry-loop
//   GITHUB_BRANCH   optional, default main
const crypto = require('crypto');

const REPO = process.env.GITHUB_REPO || 'sulaimanmokhaniq/cherry-loop';
const BRANCH = process.env.GITHUB_BRANCH || 'main';
const API = 'https://api.github.com/repos/' + REPO;

async function gh(path, opts) {
  opts = opts || {};
  const r = await fetch(API + path, {
    method: opts.method || 'GET',
    headers: Object.assign({
      Authorization: 'Bearer ' + process.env.GITHUB_TOKEN,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'cherry-loop-admin',
    }, opts.body ? { 'Content-Type': 'application/json' } : {}),
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const text = await r.text();
  let json = null;
  try { json = JSON.parse(text); } catch (e) { /* not json */ }
  if (!r.ok) {
    const err = new Error((json && json.message) || 'GitHub ' + r.status);
    err.status = r.status;
    throw err;
  }
  return json;
}

function samePassword(a, b) {
  const x = crypto.createHash('sha256').update(String(a)).digest();
  const y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
}

const IMG_PATH = /^images\/[A-Za-z0-9._-]{1,80}\.(jpg|jpeg|png)$/;
const SHA = /^[0-9a-f]{40}$/;

function imageUrls(data) {
  const urls = [];
  const shop = data.shop || {};
  ['logo', 'heroImage', 'bandImage'].forEach(function (k) { if (shop[k]) urls.push(shop[k].url); });
  (data.products || []).forEach(function (p) {
    (p.images || []).forEach(function (im) { urls.push(im && im.url); });
  });
  return urls;
}

function validate(data) {
  if (!data || typeof data !== 'object' || !data.shop || typeof data.shop !== 'object') return 'bad_data';
  if (!Array.isArray(data.products) || data.products.length > 200) return 'bad_data';
  if (JSON.stringify(data).length > 400000) return 'too_large';
  const urls = imageUrls(data);
  for (let i = 0; i < urls.length; i++) {
    if (typeof urls[i] !== 'string' || !IMG_PATH.test(urls[i])) return 'bad_image_path';
  }
  return null;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!process.env.GITHUB_TOKEN || !process.env.ADMIN_PASSWORD) {
    return res.status(500).json({ error: 'not_configured' });
  }
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  if (!samePassword(body.password || '', process.env.ADMIN_PASSWORD)) {
    await new Promise(function (r) { setTimeout(r, 700); });
    return res.status(401).json({ error: 'bad_password' });
  }

  try {
    if (body.action === 'load') {
      const f = await gh('/contents/data/site.json?ref=' + encodeURIComponent(BRANCH));
      const data = JSON.parse(Buffer.from(f.content, 'base64').toString('utf8'));
      return res.status(200).json({ data: data });
    }

    if (body.action === 'blob') {
      const c = body.content;
      if (typeof c !== 'string' || !c.length || c.length > 3500000) return res.status(400).json({ error: 'bad_blob' });
      const b = await gh('/git/blobs', { method: 'POST', body: { content: c, encoding: 'base64' } });
      return res.status(200).json({ sha: b.sha });
    }

    if (body.action === 'save') {
      const bad = validate(body.data);
      if (bad) return res.status(400).json({ error: bad });
      const files = Array.isArray(body.files) ? body.files : [];
      if (files.length > 60) return res.status(400).json({ error: 'too_many_files' });
      for (let i = 0; i < files.length; i++) {
        if (!files[i] || !IMG_PATH.test(files[i].path || '') || !SHA.test(files[i].sha || '')) {
          return res.status(400).json({ error: 'bad_file' });
        }
      }
      const ref = await gh('/git/ref/heads/' + encodeURIComponent(BRANCH));
      const head = await gh('/git/commits/' + ref.object.sha);
      const tree = [{
        path: 'data/site.json', mode: '100644', type: 'blob',
        content: JSON.stringify(body.data, null, 2) + '\n',
      }].concat(files.map(function (f) {
        return { path: f.path, mode: '100644', type: 'blob', sha: f.sha };
      }));
      const newTree = await gh('/git/trees', { method: 'POST', body: { base_tree: head.tree.sha, tree: tree } });
      const commit = await gh('/git/commits', {
        method: 'POST',
        body: { message: 'Update shop from admin panel', tree: newTree.sha, parents: [ref.object.sha] },
      });
      await gh('/git/refs/heads/' + encodeURIComponent(BRANCH), { method: 'PATCH', body: { sha: commit.sha } });
      return res.status(200).json({ ok: true, commit: commit.sha });
    }

    return res.status(400).json({ error: 'bad_action' });
  } catch (e) {
    return res.status(502).json({ error: 'github', message: e.message });
  }
};
