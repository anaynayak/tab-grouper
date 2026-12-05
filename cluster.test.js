const assert = require('assert');
const { clusterTabs, clusterUntil } = require('./cluster.js');
const t = (id, title, url) => ({ id, title, url });
const { clusters, rest } = clusterTabs([
  t(1, 'Kubernetes ingress controller setup', 'https://a.dev/docs/kubernetes/ingress'),
  t(2, 'nginx ingress kubernetes not routing', 'https://b.com/questions/123/ingress-kubernetes'),
  t(3, 'Best sourdough bread recipe', 'https://c.com/recipes/sourdough'),
]);
assert.strictEqual(clusters.length, 1);
assert.deepStrictEqual(clusters[0].tabs.map((x) => x.id), [1, 2]);
assert.ok(['kubernetes', 'ingress'].includes(clusters[0].name));
assert.deepStrictEqual(rest.map((x) => x.id), [3]);
const o = clusterTabs([t(1, 'Alpha', 'https://x.com/a'), { ...t(2, 'Zeta', 'https://y.com/b'), openerTabId: 1 }]);
assert.strictEqual(o.clusters.length, 1);
// Weak overlap only joins once the threshold loosens.
const w = [t(1, 'redis cluster failover guide notes', 'https://a.com/x'), t(2, 'redis tuning payments report summary', 'https://b.com/y'), t(3, 'payments invoice export', 'https://c.com/z')];
assert.strictEqual(clusterUntil(w, 0.9, 1).rest.length <= 1, true);
assert.strictEqual(clusterUntil(w, 0.9, 0).rest.length, 3);
console.log('ok');
