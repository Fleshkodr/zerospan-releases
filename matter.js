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
  // Копия ответа API может устареть после обновления страницы.
  const current = one('[data-version]').textContent.slice(1).split('.').map(Number);
  const next = version.split('.').map(Number);
  const part = next.findIndex((v, i) => v !== current[i]);
  if (part !== -1 && next[part] < current[part]) return;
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
const movie = one('dialog video');
const playFilm = one('[data-film]');
const reel = one('.reel a');
const bench = one('.instrument .frame');
const benchImage = one('#bench-image');
const views = all('.bench-views a');
let view = 0;
const caption = one('dialog .film-title');
const prev = one('dialog [data-prev]');
const next = one('dialog [data-next]');
let selected = 0;
let from;
function updateFrame() {
  const gallery = from === reel;
  prev.hidden = next.hidden = !gallery && from !== bench;
  large.alt = from.querySelector('img')?.alt || 'Десять форм оболочки';
  large.src = from.href;
  caption.textContent = gallery
    ? (selected + 1) + ' / ' + list.length + '  ' + list[selected].querySelector('strong').textContent
    : from === bench ? 'WS-06 · ' + views[view].textContent : 'Десять форм оболочки';
}
function select(index) {
  selected = (index + list.length) % list.length;
  const link = list[selected];
  list.forEach(item => item.removeAttribute('aria-current'));
  link.setAttribute('aria-current', 'true');
  reel.href = scene.src = link.href;
  scene.alt = link.dataset.alt;
  if (modal.open && from === reel) updateFrame();
}
function setView(index) {
  view = (index + views.length) % views.length;
  const link = views[view];
  views.forEach(item => item.removeAttribute('aria-current'));
  link.setAttribute('aria-current', 'true');
  benchImage.alt = link.dataset.alt;
  bench.href = benchImage.src = link.href;
  if (modal.open && from === bench) updateFrame();
}
views.forEach((link, index) => link.addEventListener('click', event => {
  if (!normal(event)) return;
  event.preventDefault();
  setView(index);
}));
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
  if (!normal(event) || event.defaultPrevented) return;
  const active = document.activeElement;
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  const step = event.key === 'ArrowLeft' ? -1 : 1;
  if (modal.open ? from === bench : active === bench || views.includes(active)) {
    event.preventDefault();
    setView((!modal.open && views.includes(active) ? views.indexOf(active) : view) + step);
    if (!modal.open) views[view].focus({preventScroll:true});
    return;
  }
  if (modal.open ? from !== reel : active !== reel && !list.includes(active)) return;
  event.preventDefault();
  select((!modal.open && list.includes(active) ? list.indexOf(active) : selected) + step);
  if (!modal.open) list[selected].focus({preventScroll:true});
});
all('[data-view]').forEach(a => a.addEventListener('click', event => {
  if (!normal(event) || !modal.showModal) return;
  event.preventDefault();
  from = a;
  modal.setAttribute('aria-label','Кадр из игры');
  large.hidden = false;
  movie.hidden = true;
  updateFrame();
  modal.showModal();
}));
playFilm.addEventListener('click', event => {
  if (!normal(event) || !modal.showModal || !movie.canPlayType('video/mp4')) return;
  event.preventDefault();
  from = playFilm;
  prev.hidden = next.hidden = large.hidden = true;
  movie.hidden = false;
  modal.setAttribute('aria-label','Видео из игры');
  caption.textContent = 'Частота · Игровой процесс';
  movie.src = playFilm.href;
  modal.showModal();
  movie.play().catch(() => { /* Запуск доступен через кнопку видеоплеера. */ });
});
modal.addEventListener('close', () => {
  if (!movie.hasAttribute('src')) return;
  movie.pause();
  movie.removeAttribute('src');
  movie.load();
  movie.hidden = true;
});
function changeFrame(delta) {
  if (from === bench) setView(view + delta);
  if (from === reel) select(selected + delta);
}
prev.addEventListener('click', () => changeFrame(-1));
next.addEventListener('click', () => changeFrame(1));
one('dialog [data-close]').addEventListener('click', () => modal.close());
modal.addEventListener('click', event => { if (event.target === modal) modal.close(); });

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
