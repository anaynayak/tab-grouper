const els = [...document.querySelectorAll('[id]:not(#status)')];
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
