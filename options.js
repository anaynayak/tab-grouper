const els = [...document.querySelectorAll('[id]:not(#status):not(#nanoMsg):not(#nanoPrep)')];

const NANO_STATE = { available: 'Model ready.', downloadable: 'Model not downloaded yet.', downloading: 'Model is downloading.', unavailable: 'This device or Chrome cannot run Gemini Nano.' };
(typeof LanguageModel === 'undefined' ? Promise.resolve('unavailable') : LanguageModel.availability(LANG))
  .then((a) => { nanoMsg.textContent = NANO_STATE[a] || a; nanoPrep.hidden = a === 'available' || a === 'unavailable'; })
  .catch(() => { nanoMsg.textContent = NANO_STATE.unavailable; });

nanoPrep.addEventListener('click', async () => {
  nanoPrep.disabled = true;
  try {
    await nanoPrepare((p) => (nanoMsg.textContent = `Downloading... ${Math.round(p * 100)}%`));
    nanoMsg.textContent = 'Model ready.';
  } catch (e) { nanoMsg.textContent = String(e.message || e); }
  nanoPrep.disabled = false;
});
const val = (e) => (e.type === 'checkbox' ? e.checked : e.type === 'number' ? Math.min(+e.max, Math.max(+e.min, +e.value || +e.min)) : e.value);
let timer;

getSettings().then((s) => {
  for (const e of els) e.type === 'checkbox' ? (e.checked = s[e.id]) : (e.value = s[e.id]);
});

for (const e of els) {
  e.addEventListener('change', async () => {
    await chrome.storage.sync.set({ [e.id]: val(e) });
    status.classList.add('on');
    clearTimeout(timer);
    timer = setTimeout(() => status.classList.remove('on'), 1500);
  });
}
