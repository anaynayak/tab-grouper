// Cluster tabs by topic: TF-IDF over title + URL path words, cosine similarity.
const STOP = new Set('the and for with from that this you your how what are was not but all can new com www http https html php index home page pages search login sign view edit'.split(' '));

const tokens = (t) => {
  let path = '';
  try { path = new URL(t.url || t.pendingUrl || '').pathname; } catch {}
  return `${t.title || ''} ${path}`.toLowerCase().split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w));
};

// shortcut: single-link merging can chain loosely related tabs; swap for average-link if clusters sprawl.
function clusterTabs(tabs, threshold = 0.25) {
  const docs = tabs.map((t) => {
    const tf = new Map();
    for (const w of tokens(t)) tf.set(w, (tf.get(w) || 0) + 1);
    return tf;
  });
  const df = new Map();
  for (const tf of docs) for (const w of tf.keys()) df.set(w, (df.get(w) || 0) + 1);
  const vecs = docs.map((tf) => {
    const v = new Map();
    let norm = 0;
    for (const [w, n] of tf) { const x = n * Math.log(1 + tabs.length / df.get(w)); v.set(w, x); norm += x * x; }
    for (const [w, x] of v) v.set(w, x / (Math.sqrt(norm) || 1));
    return v;
  });

  const parent = tabs.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < tabs.length; i++) {
    for (let j = i + 1; j < tabs.length; j++) {
      let dot = 0;
      for (const [w, x] of vecs[i]) dot += x * (vecs[j].get(w) || 0);
      if (dot >= threshold) parent[find(i)] = find(j);
    }
  }

  // A tab opened from another one in this set is almost certainly the same task.
  const at = new Map(tabs.map((t, i) => [t.id, i]));
  tabs.forEach((t, i) => { if (at.has(t.openerTabId)) parent[find(i)] = find(at.get(t.openerTabId)); });

  const groups = new Map();
  tabs.forEach((t, i) => { const r = find(i); groups.set(r, [...(groups.get(r) || []), i]); });
  const clusters = [], rest = [];
  for (const idx of groups.values()) {
    if (idx.length < 2) { rest.push(tabs[idx[0]]); continue; }
    // Name: the word with the most weight among words at least two tabs share.
    const score = new Map(), seen = new Map();
    for (const i of idx) for (const [w, x] of vecs[i]) { score.set(w, (score.get(w) || 0) + x); seen.set(w, (seen.get(w) || 0) + 1); }
    const name = [...score].filter(([w]) => seen.get(w) > 1).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Related';
    clusters.push({ name, tabs: idx.map((i) => tabs[i]) });
  }
  return { clusters, rest };
}

// Local files, loopback, private LAN ranges and .local/.localhost names share one bucket.
const LOCAL_RE = /^(localhost|0\.0\.0\.0|127(\.\d+){3}|10(\.\d+){3}|192\.168(\.\d+){2}|172\.(1[6-9]|2\d|3[01])(\.\d+){2}|169\.254(\.\d+){2}|\[(::1?|f[cd][0-9a-f:]*|fe80[0-9a-f:]*)\])$|\.(local|localhost)$/i;
function isLocal(url) {
  try { const u = new URL(url); return u.protocol === 'file:' || LOCAL_RE.test(u.hostname); } catch { return false; }
}

if (typeof module !== 'undefined') module.exports = { clusterTabs, isLocal };
