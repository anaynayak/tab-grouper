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
console.log('ok');
