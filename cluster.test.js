const assert = require('assert');
const { clusterTabs } = require('./cluster.js');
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
const e = clusterTabs([t(1, 'a', 'https://x.com'), t(2, 'b', 'https://y.com'), t(3, 'c', 'https://z.com')], 0.7, [[1, 0], [0.8, 0.6], [0, 1]]);
assert.deepStrictEqual(e.clusters[0].tabs.map((x) => x.id), [1, 2]);
assert.deepStrictEqual(e.rest.map((x) => x.id), [3]);
console.log('ok');
