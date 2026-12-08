const assert = require('assert');
const { clusterTabs, isLocal } = require('./cluster.js');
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
for (const u of ['file:///a/b.html', 'http://localhost:3000', 'http://127.0.0.1:80', 'http://[::1]:8080', 'http://192.168.1.5', 'http://10.0.0.2', 'http://172.20.1.1', 'http://nas.local', 'http://app.localhost']) assert.ok(isLocal(u), u);
for (const u of ['https://example.com', 'http://172.32.0.1', 'http://8.8.8.8', 'not a url']) assert.ok(!isLocal(u), u);
console.log('ok');
