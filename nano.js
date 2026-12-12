// Chrome's built-in Gemini Nano. The Prompt API is unavailable in service workers, so this runs in an
// offscreen page (background.js) and in the options page (the "Prepare model" button needs a user click).
const LANG = { expectedInputs: [{ type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] };

const SCHEMA = {
  type: 'object',
  properties: { topics: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, topic: { type: 'string' } }, required: ['title', 'topic'] } } },
  required: ['topics'],
};

// Returns one topic label per item ('' = unassigned). items: [{title, host}].
// The model echoes each title (small models mix up indexes); labels map back by title, in order for duplicates.
async function nanoTopics(items) {
  const state = typeof LanguageModel === 'undefined' ? 'LanguageModel missing in this context' : await LanguageModel.availability(LANG);
  if (state !== 'available') throw new Error(`Gemini Nano is not ready (${state})`);
  const session = await LanguageModel.create(LANG);
  try {
    const titles = items.map((x) => x.title.slice(0, 90) || x.host);
    const list = titles.map((t, i) => `- ${t} (${items[i].host})`).join('\n');
    const out = await session.prompt(
      `Sort these browser tabs into at most 8 broad topics in total. Each topic is a label of 1-3 words in Title Case, ` +
      `like "AI and Agents", "Shopping" or "Personal Finance". Prefer reusing a broad label over inventing a new one; ` +
      `related tabs must share the exact same label. Reply with every tab, copying its title exactly.\n\n${list}`,
      { responseConstraint: SCHEMA });
    const labels = items.map(() => '');
    for (const { title, topic } of JSON.parse(out).topics) {
      const i = titles.findIndex((t, j) => t === title && labels[j] === '');
      if (i >= 0) labels[i] = String(topic).trim().slice(0, 30);
    }
    return { labels, raw: out };
  } finally { session.destroy(); }
}

// Options-page button: create() needs a user gesture to start the download.
async function nanoPrepare(onProgress) {
  if (typeof LanguageModel === 'undefined') throw new Error('Prompt API not available in this Chrome');
  if ((await LanguageModel.availability(LANG)) === 'unavailable') throw new Error('This device cannot run Gemini Nano');
  const s = await LanguageModel.create({ ...LANG, monitor: (m) => m.addEventListener('downloadprogress', (e) => onProgress?.(e.loaded)) });
  s.destroy();
}

if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage && typeof document !== 'undefined' && location.pathname.endsWith('offscreen.html')) {
  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg.type !== 'tg-nano') return;
    nanoTopics(msg.items).then(reply, (e) => reply({ error: String(e) }));
    return true;
  });
}
