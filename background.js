const domain = (url) => {
  try { return new URL(url).hostname.replace(/^www\./, '') || 'other'; }
  catch { return 'other'; }
};

chrome.action.onClicked.addListener(async (active) => {
  const win = await chrome.windows.get(active.windowId);
  // Incognito and normal windows cannot share tabs, so only merge matching ones.
  const wins = (await chrome.windows.getAll({ windowTypes: ['normal'] }))
    .filter((w) => w.incognito === win.incognito);
  const ids = new Set(wins.map((w) => w.id));
  // Pinned tabs cannot be grouped; leave them where they are.
  const tabs = (await chrome.tabs.query({})).filter((t) => ids.has(t.windowId) && !t.pinned);

  const byDomain = new Map();
  for (const t of tabs) {
    const d = domain(t.url || t.pendingUrl || '');
    if (!byDomain.has(d)) byDomain.set(d, []);
    byDomain.get(d).push(t);
  }

  // Domains with a single tab are pooled into one "Misc" group, placed last.
  // Domains sort alphabetically; tabs within a domain sort by URL.
  const misc = [];
  const sorted = [...byDomain]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([d, ts]) => [d, ts.sort((a, b) => (a.url || '').localeCompare(b.url || '')).map((t) => t.id)]);

  // Merge every tab into this window in final order, even single-tab domains.
  const order = [...sorted.filter(([, ids]) => ids.length > 1), ...sorted.filter(([, ids]) => ids.length < 2)];
  await chrome.tabs.move(order.flatMap(([, ids]) => ids), { windowId: win.id, index: -1 });

  const group = async (tabIds, title) => {
    const groupId = await chrome.tabs.group({ tabIds, createProperties: { windowId: win.id } });
    await chrome.tabGroups.update(groupId, { title });
  };
  for (const [d, tabIds] of sorted) {
    if (tabIds.length < 2) misc.push(...tabIds);
    else await group(tabIds, d);
  }
  if (misc.length) await group(misc, 'Misc');

  for (const w of wins) {
    if (w.id !== win.id && !(await chrome.tabs.query({ windowId: w.id })).length) {
      chrome.windows.remove(w.id).catch(() => {});
    }
  }
});
