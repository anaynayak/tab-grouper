// Chrome's built-in Gemini Nano. The Prompt API is unavailable in service workers, so this runs in an
// offscreen page (background.js) and in the options page (the "Prepare model" button needs a user click).
const LANG = { expectedInputs: [{ type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] };

const TOPICS_SCHEMA = {
  type: 'object',
  properties: { topics: { type: 'array', maxItems: 8, items: { type: 'string' } } },
  required: ['topics'],
};

// Exactly one answer per tab, in order, each restricted to a topic from step 1: nothing to echo or misalign.
const assignSchema = (topics, n) => ({
  type: 'object',
  properties: { tabs: { type: 'array', minItems: n, maxItems: n, items: { type: 'object', properties: { i: { type: 'integer' }, topic: { type: 'string', enum: topics } }, required: ['i', 'topic'] } } },
  required: ['tabs'],
});

// Returns one topic label per item ('' = unassigned). items: [{title, host}].
// Two prompts: a small model fails at "pick topics and label every tab" in one go (it just listed the topics).
async function nanoTopics(items) {
  const state = typeof LanguageModel === 'undefined' ? 'LanguageModel missing in this context' : await LanguageModel.availability(LANG);
  if (state !== 'available') throw new Error(`Gemini Nano is not ready (${state})`);
  const session = await LanguageModel.create(LANG);
  try {
    const list = items.map((x, i) => `${i}: ${x.title.slice(0, 90) || x.host} (${x.host})`).join('\n');
    const step1 = await session.prompt(
      `Here are browser tab titles. List at most 8 broad topics that cover them. Each topic is 1-3 words in Title Case, ` +
      `like "AI and Agents", "Shopping" or "Personal Finance". Prefer broad topics over narrow ones.\n\n${list}`,
      { responseConstraint: TOPICS_SCHEMA });
    const topics = [...new Set(JSON.parse(step1).topics.map((t) => String(t).trim().slice(0, 30)).filter(Boolean))];
    if (!topics.length) throw new Error('Nano returned no topics');
    const step2 = await session.prompt(
      `Assign each tab to exactly one of these topics: ${topics.join(', ')}.\n` +
      `Answer once per tab, in order, as {"i": <tab number>, "topic": <topic>}.\n\n${list}`,
      { responseConstraint: assignSchema(topics, items.length) });
    const labels = JSON.parse(step2).tabs.map((x) => x.topic);
    return { labels: items.map((_, i) => labels[i] || ''), raw: { topics, assignment: JSON.parse(step2) } };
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
