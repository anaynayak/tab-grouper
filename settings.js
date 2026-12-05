// Shared by the service worker (importScripts) and the options page.
const DEFAULTS = {
  mergeWindows: true,
  closeDuplicates: false, // destructive, so opt-in
  duplicatesIgnoreHash: true,
  mainDomain: false, // group subdomains under their main site
  minTabs: 2, // domains with fewer tabs go to the Misc group
  useMisc: true,
  miscName: 'Misc',
  miscMax: 0, // 0 = no limit; extra small-domain tabs stay ungrouped
  cluster: false, // split leftover tabs into topic groups
  clusterThreshold: 0.25, // 0-1, lower = bigger clusters
  semantic: false, // use the bundled ML model instead of word matching
  semanticThreshold: 0.45,
  colorize: true,
  collapse: true,
  accordion: false, // opening a group collapses the others
  ignored: '', // one domain per line; matching tabs are left untouched
};

const getSettings = async () => ({ ...DEFAULTS, ...(await chrome.storage.sync.get(null)) });
