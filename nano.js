// Chrome's built-in Gemini Nano. The Prompt API is unavailable in service workers, so this runs in an
// offscreen page (background.js) and in the options page (the "Prepare model" button needs a user click).
const LANG = { expectedInputs: [{ type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] };

const SCHEMA = {
  type: 'object',
  properties: { topics: { type: 'array', items: { type: 'object', properties: { i: { type: 'integer' }, topic: { type: 'string' } }, required: ['i', 'topic'] } } },
  required: ['topics'],
};

// Returns one topic label per item ('' = unassigned). items: [{title, host}].
async function nanoTopics(items) {
  if (typeof LanguageModel === 'undefined' || (await LanguageModel.availability(LANG)) !== 'available') throw new Error('Gemini Nano is not ready');
  const session = await LanguageModel.create(LANG);
  try {
    const list = items.map((x, i) => `${i}: ${x.title.slice(0, 90)} (${x.host})`).join('\n');
    const out = await session.prompt(
      `Give each browser tab a short topic label of 1-3 words in Title Case, like "AI Agents" or "Personal Finance". ` +
      `Use the exact same label for tabs about the same topic. Reply for every index.\n\n${list}`,
      { responseConstraint: SCHEMA });
    const labels = items.map(() => '');
    for (const { i, topic } of JSON.parse(out).topics) if (labels[i] === '') labels[i] = String(topic).trim().slice(0, 30);
    return labels;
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
    nanoTopics(msg.items).then((labels) => reply({ labels }), (e) => reply({ error: String(e) }));
    return true;
  });
}
