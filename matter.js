'use strict';
const one = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));

// Статические ссылки работают без сети API и при неполном наборе файлов.
const repo = 'Fleshkodr/zerospan-releases';
const prefix = 'https://github.com/' + repo + '/releases/download/release/';
function applyRelease(release) {
  if (release.draft || release.prerelease || release.tag_name !== 'release' || !Array.isArray(release.assets)) return;
  const version = /<!--\s*zerospan-matter\s+v(\d+\.\d+\.\d+)\s*-->/.exec(release.body || '')?.[1];
  if (!version) return;
  const stem = 'ZeroSpan-Matter-v' + version + '-win-x64.';
  const files = {};
  for (const ext of ['msi', 'zip', 'msi.sha256', 'zip.sha256']) {
    const file = release.assets.find(a => a.name === stem + ext && a.state === 'uploaded' &&
      a.browser_download_url === prefix + stem + ext && Number.isSafeInteger(a.size) && a.size > 0);
    if (!file) return;
    files[ext] = file;
  }
  for (const node of all('[data-version]')) node.textContent = 'v' + version;
  for (const link of all('[data-file]')) link.href = files[link.dataset.file].browser_download_url;
  for (const node of all('[data-size]')) node.textContent = Math.ceil(files[node.dataset.size].size / 1048576) + ' МБ';
}
let lastCheck = 0;
async function update() {
  if (document.hidden || Date.now() - lastCheck < 300000) return;
  lastCheck = Date.now();
  try {
    const response = await fetch('https://api.github.com/repos/' + repo + '/releases/latest', {
      credentials: 'omit', signal: AbortSignal.timeout(9000)
    });
    if (response.ok) applyRelease(await response.json());
  } catch { /* Оставить проверенные ссылки из HTML. */ }
}
update();
setInterval(update, 300000);
document.addEventListener('visibilitychange', update);

const list = all('.scene-list a');
const scene = one('#scene');
const modal = one('dialog');
const large = one('dialog img');
const reel = one('.reel a');
let selected = 0;
let from;
function select(index) {
  selected = (index + list.length) % list.length;
  const link = list[selected];
  list.forEach(item => item.removeAttribute('aria-current'));
  link.setAttribute('aria-current', 'true');
  reel.href = scene.src = link.href;
  scene.alt = link.querySelector('strong').textContent + '. ' + link.querySelector('span').lastChild.textContent;
  if (modal.open && from === reel) {
    large.src = scene.src;
    large.alt = scene.alt;
  }
}
function normal(event) {
  return !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}
list.forEach((link, index) => link.addEventListener('click', event => {
  if (!normal(event)) return;
  event.preventDefault();
  select(index);
  const top = reel.getBoundingClientRect().top;
  if (top < 0 || top > window.innerHeight * .74) reel.scrollIntoView({block:'center'});
}));
document.addEventListener('keydown', event => {
  if (modal.open ? from !== reel : !one('.viewer').contains(document.activeElement)) return;
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  select(selected + (event.key === 'ArrowLeft' ? -1 : 1));
  if (!modal.open) list[selected].focus({preventScroll:true});
});
all('[data-view]').forEach(a => a.addEventListener('click', event => {
  if (!normal(event) || !modal.showModal) return;
  event.preventDefault();
  from = a;
  large.alt = a.querySelector('img')?.alt || 'Десять форм оболочки';
  large.src = a.href;
  modal.showModal();
}));
modal.addEventListener('click', event => { if (event.target !== large) modal.close(); });

// Декоративная осциллограмма вдоль нижней кромки стенда.
const line = one('#wave path');
const waveform = [];
for (let x = 0; x <= 1000; x++) {
  const pulse = (c, w) => Math.exp(-(((x-c)/w)**2));
  const amp = 1.1 + 8*pulse(174,35) + 22*pulse(491,49) + 11*pulse(753,25) + 4*pulse(352,20);
  const y = 25 + amp*(Math.sin(.36*x)*.76 + Math.sin(.88*x)*.24);
  waveform.push((x === 0 ? 'M' : 'L') + x + ' ' + y.toFixed(2));
}
line.setAttribute('d', waveform.join(''));
