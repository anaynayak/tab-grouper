importScripts('settings.js', 'cluster.js');

const LOG = '[tab-grouper]';
const COLORS = ['blue', 'cyan', 'green', 'yellow', 'orange', 'red', 'pink', 'purple', 'grey'];

const SLD = new Set(['co', 'com', 'org', 'net', 'gov', 'edu', 'ac']);

// shortcut: no public-suffix list; handles co.uk-style suffixes via SLD above, upgrade if odd TLDs misgroup.
const domain = (url, main = false) => {
  if (isLocal(url)) return 'local';
  try {
    const h = new URL(url).hostname.replace(/^www\./, '') || 'other';
    if (!main || /^[\d.]+$/.test(h) || h.includes(':')) return h;
    const p = h.split('.');
    return p.slice(p.length > 2 && p.at(-2).length <= 3 && SLD.has(p.at(-2)) ? -3 : -2).join('.');
  } catch { return 'other'; }
};

// Stable colour per domain so a group looks the same on every run.
const colorFor = (d) => {
  let h = 0;
  for (const c of d) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length];
};

const urlOf = (t) => t.url || t.pendingUrl || '';

// Topic labels from Gemini Nano via an offscreen page; same label on 2+ tabs makes a group.
// shortcut: only the first 60 leftover tabs are sent (model context is small), the rest stay in Misc.
async function nanoGroups(list) {
  const batch = list.slice(0, 60);
  if (!(await chrome.offscreen.hasDocument())) {
    await chrome.offscreen.createDocument({ url: 'offscreen.html', reasons: ['WORKERS'], justification: 'Run the on-device Gemini Nano model to label tabs by topic' });
  }
  try {
    const r = await chrome.runtime.sendMessage({ type: 'tg-nano', items: batch.map((t) => ({ title: t.title || '', host: domain(urlOf(t)) })) });
    if (!r || r.error) throw new Error(r?.error || 'no response from offscreen page');
    console.log(`${LOG} Nano raw reply:`, r.raw);
    console.table(batch.map((t, i) => ({ label: r.labels[i] || '(none)', title: (t.title || '').slice(0, 70), host: domain(urlOf(t)) })));
    const by = new Map();
    batch.forEach((t, i) => {
      const k = r.labels[i].toLowerCase();
      if (k) by.set(k, { name: r.labels[i], tabs: [...(by.get(k)?.tabs || []), t] });
    });
    const groups = [], used = new Set();
    for (const { name, tabs } of by.values()) if (tabs.length > 1) { groups.push([name, tabs]); tabs.forEach((t) => used.add(t.id)); }
    console.log(`${LOG} Nano groups:`, groups.map(([n, ts]) => `${n} (${ts.length})`), `| ${batch.length - used.size} tabs unlabelled or alone`);
    return { groups, rest: list.filter((t) => !used.has(t.id)) };
  } finally { await chrome.offscreen.closeDocument().catch(() => {}); }
}

async function groupTabs(active) {
  const s = await getSettings();
  const ignored = s.ignored.split('\n').map((l) => l.trim().toLowerCase().replace(/^www\./, '')).filter(Boolean);
  const isIgnored = (t) => { const d = domain(urlOf(t)); return ignored.some((i) => d === i || d.endsWith('.' + i)); };

  const win = await chrome.windows.get(active.windowId);
  // Incognito and normal windows cannot share tabs, so only merge matching ones.
  const wins = (await chrome.windows.getAll({ windowTypes: ['normal'] }))
    .filter((w) => w.incognito === win.incognito && (s.mergeWindows || w.id === win.id));
  const ids = new Set(wins.map((w) => w.id));
  // Pinned tabs cannot be grouped; leave them where they are.
  const all = (await chrome.tabs.query({})).filter((t) => ids.has(t.windowId) && !t.pinned && !isIgnored(t));

  let tabs = all;
  if (s.closeDuplicates) {
    // Keep the active tab, else a loaded one, else the first.
    const key = (t) => (s.duplicatesIgnoreHash ? urlOf(t).split('#')[0] : urlOf(t));
    const rank = (t) => (t.active ? 2 : t.discarded || t.status === 'unloaded' ? 0 : 1);
    const keep = new Map();
    for (const t of all) {
      if (!urlOf(t)) continue;
      const k = key(t);
      if (!keep.has(k) || rank(t) > rank(keep.get(k))) keep.set(k, t);
    }
    const dupes = all.filter((t) => urlOf(t) && keep.get(key(t)) !== t);
    if (dupes.length) await chrome.tabs.remove(dupes.map((t) => t.id));
    const gone = new Set(dupes.map((t) => t.id));
    tabs = all.filter((t) => !gone.has(t.id));
  }

  const byDomain = new Map();
  for (const t of tabs) {
    const d = domain(urlOf(t), s.mainDomain);
    if (!byDomain.has(d)) byDomain.set(d, []);
    byDomain.get(d).push(t);
  }

  // Domains sort alphabetically; tabs within a domain sort by URL.
  const sorted = [...byDomain]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([d, ts]) => [d, ts.sort((a, b) => (a.url || '').localeCompare(b.url || '')).map((t) => t.id)]);
  const small = (ids) => ids.length < s.minTabs;

  // Merge every tab into this window in final order; small domains (Misc) go last.
  const order = [...sorted.filter(([, i]) => !small(i)), ...sorted.filter(([, i]) => small(i))];
  if (order.length) await chrome.tabs.move(order.flatMap(([, i]) => i), { windowId: win.id, index: -1 });

  const group = async (tabIds, title) => {
    const groupId = await chrome.tabs.group({ tabIds, createProperties: { windowId: win.id } });
    await chrome.tabGroups.update(groupId, {
      title,
      collapsed: s.collapse,
      ...(s.colorize && { color: colorFor(title) }),
    });
  };
  const misc = [];
  for (const [d, tabIds] of sorted) {
    if (small(tabIds)) misc.push(...tabIds);
    else await group(tabIds, d);
  }
  // A lone leftover tab is not worth a group of its own.
  let rest = misc;
  const byId = new Map(tabs.map((t) => [t.id, t]));
  console.log(`${LOG} ${tabs.length} tabs, ${misc.length} leftover for Misc | nano=${s.nano} cluster=${s.cluster} useMisc=${s.useMisc} minTabs=${s.minTabs}`);
  if (!s.nano) console.log(`${LOG} Nano is off: enable it in the extension options.`);
  if (s.nano && rest.length > 1) {
    try {
      const found = await nanoGroups(rest.map((id) => byId.get(id)));
      for (const [name, ts] of found.groups) await group(ts.map((t) => t.id), '🤖 ' + name);
      rest = found.rest.map((t) => t.id);
    } catch (e) { console.error(`${LOG} Gemini Nano failed, skipping:`, e); }
  }
  if (s.cluster && rest.length > 1) {
    const found = clusterTabs(rest.map((id) => byId.get(id)), s.clusterThreshold);
    for (const c of found.clusters) await group(c.tabs.map((t) => t.id), '✨ ' + c.name);
    rest = found.rest.map((t) => t.id);
  }
  if (s.useMisc && rest.length > 1) await group(rest, s.miscName || 'Misc');

  for (const w of wins) {
    if (w.id !== win.id && !(await chrome.tabs.query({ windowId: w.id })).length) {
      chrome.windows.remove(w.id).catch(() => {});
    }
  }
}

// Brief badge so a click always gives feedback, including on failure.
async function flash(text, color) {
  await chrome.action.setBadgeBackgroundColor({ color });
  await chrome.action.setBadgeText({ text });
  setTimeout(() => chrome.action.setBadgeText({ text: '' }), 2000);
}

let busy = false; // double clicks would interleave moves and groups
chrome.action.onClicked.addListener(async (tab) => {
  if (busy) return;
  busy = true;
  chrome.action.setBadgeBackgroundColor({ color: '#1a73e8' });
  chrome.action.setBadgeText({ text: '...' }); // Gemini Nano can take several seconds
  try { await groupTabs(tab); await flash('OK', '#188038'); }
  catch (e) { console.error(e); await flash('ERR', '#d93025'); }
  finally { busy = false; }
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: 'ungroup', title: 'Ungroup all tabs in this window', contexts: ['action'] });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== 'ungroup') return;
  const tabs = await chrome.tabs.query({ windowId: tab.windowId });
  const grouped = tabs.filter((t) => t.groupId !== chrome.tabGroups.TAB_GROUP_ID_NONE).map((t) => t.id);
  if (grouped.length) await chrome.tabs.ungroup(grouped);
});

chrome.tabs.onActivated.addListener(async ({ tabId, windowId }) => {
  if (!(await getSettings()).accordion) return;
  const { groupId } = await chrome.tabs.get(tabId);
  if (groupId === chrome.tabGroups.TAB_GROUP_ID_NONE) return;
  for (const g of await chrome.tabGroups.query({ windowId, collapsed: false })) {
    if (g.id !== groupId) chrome.tabGroups.update(g.id, { collapsed: true }).catch(() => {});
  }
});
