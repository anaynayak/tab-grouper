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
    byDomain.get(d).push(t.id);
  }

  // Merge every tab into this window, even single-tab domains.
  await chrome.tabs.move(tabs.map((t) => t.id), { windowId: win.id, index: -1 });

  // Domains with a single tab stay ungrouped.
  for (const [d, tabIds] of [...byDomain].sort(([a], [b]) => a.localeCompare(b))) {
    if (tabIds.length < 2) continue;
    const groupId = await chrome.tabs.group({ tabIds, createProperties: { windowId: win.id } });
    await chrome.tabGroups.update(groupId, { title: d });
  }

  for (const w of wins) {
    if (w.id !== win.id && !(await chrome.tabs.query({ windowId: w.id })).length) {
      chrome.windows.remove(w.id).catch(() => {});
    }
  }
});
