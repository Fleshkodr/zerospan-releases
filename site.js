// ZERO SPAN · © 2026 Fleshkodr
'use strict';

const byId = id => document.getElementById(id);
const repo = 'Fleshkodr/zerospan-releases';
const latest = 'https://api.github.com/repos/' + repo + '/releases/latest';
const refreshMs = 5 * 60 * 1000;
const page = {
  version: document.querySelector('.version').textContent,
  title: byId('title').textContent,
  focus: byId('focus').textContent,
  cases: byId('cases').textContent
};
let lastCheck = 0;
let checking = false;

function describeStage(release, number, sameVersion) {
  const match = /<!--\s*zerospan-status\s+({[^\n]*?})\s*-->/.exec(release.body || '');
  let status;
  try { status = match && JSON.parse(match[1]); } catch { status = null; }
  if (status?.stage !== number) status = null;
  byId('stage').textContent = String(number).padStart(2, '0');
  byId('title').textContent = typeof status?.title === 'string' ? ' · ' + status.title : sameVersion ? page.title : '';
  byId('focus').textContent = typeof status?.focus === 'string' ? status.focus :
    sameVersion ? page.focus : 'Обновление доступно. Подробности смотрите в описании выпуска на GitHub.';
  const count = status?.quests;
  let cases = sameVersion ? page.cases : 'сюжетные задания';
  if (Number.isSafeInteger(count) && count > 0) {
    const suffix = {one:'задание', few:'задания', many:'заданий'}[new Intl.PluralRules('ru').select(count)];
    cases = count + ' ' + suffix;
  }
  byId('cases').textContent = cases;
  document.querySelectorAll('.scale li').forEach((tick, i) => {
    if (number === i) tick.setAttribute('aria-current', 'step');
    else tick.removeAttribute('aria-current');
  });
  document.querySelector('.scale').hidden = number >= 9;
  byId('home-info').hidden = number < 5;
}

function showPackage(pair, link, checksum, size) {
  byId(link).href = pair.file.browser_download_url;
  byId(checksum).href = pair.sum.browser_download_url;
  byId(size).textContent = Math.ceil(pair.file.size / (1024 * 1024)) + ' МБ';
}

function applyRelease(release) {
  if (release.draft || release.prerelease || release.tag_name !== 'release' || !Array.isArray(release.assets)) return;
  const version = /\bv(\d+\.(\d+)\.\d+)\b/.exec(release.name);
  if (!version) return;
  const stem = 'ZeroSpan-v' + version[1] + '-win-x64.';
  const base = 'https://github.com/' + repo + '/releases/download/release/';
  const asset = name => release.assets.find(a =>
    a.state === 'uploaded' && a.name === name && a.browser_download_url === base + name &&
    Number.isSafeInteger(a.size) && a.size > 0);
  // Never mix a binary with a checksum from another build or format.
  function pair(extension) {
    const file = asset(stem + extension);
    const sum = asset(stem + extension + '.sha256');
    return file && sum ? {file, sum} : null;
  }
  const installer = pair('msi');
  const portable = pair('zip');
  if (!installer && !portable) return;
  showPackage(installer || portable, 'download', 'checksum', 'size');
  byId('download-name').textContent = installer ? 'Установщик MSI' : 'Скачать ZIP';
  byId('checksum').setAttribute('aria-label', installer ? 'SHA-256 установщика MSI' : 'SHA-256 архива ZIP');
  byId('portable-package').hidden = !installer || !portable;
  if (installer && portable) showPackage(portable, 'portable', 'portable-checksum', 'portable-size');
  document.querySelectorAll('.installer-info').forEach(section => { section.hidden = !installer; });
  byId('portable-info').hidden = !portable;
  const label = 'v' + version[1];
  document.querySelector('.version').textContent = label;
  describeStage(release, Number(version[2]), label === page.version);
}

// The HTML links always reach the release page, including when REST is unavailable.
async function update() {
  if (document.hidden || checking || Date.now() - lastCheck < refreshMs) return;
  checking = true;
  lastCheck = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(latest, {signal: controller.signal, credentials: 'omit', cache: 'no-cache'});
    if (response.ok) applyRelease(await response.json());
  } catch {
    // Keep the last complete pair while offline.
  } finally {
    clearTimeout(timeout);
    checking = false;
  }
}
update();
setInterval(update, refreshMs);
document.addEventListener('visibilitychange', update);
window.addEventListener('pageshow', update);

const gallery = [
  ['shift', 'Рабочее место инженера'],
  ['signal', 'Первый замер'],
  ['notebook', 'Сравнение записей в блокноте']
];
const modal = document.querySelector('dialog');
let index = 0;
function move(direction) {
  index = (index + direction + gallery.length) % gallery.length;
  const [name, caption] = gallery[index];
  byId('frame').src = byId('enlarge').href = 'assets/' + name + '.png';
  byId('frame').alt = byId('caption').textContent = caption;
  byId('counter').textContent = '0' + (index + 1) + ' / 03';
  if (modal.open) showFull();
}
function showFull() {
  byId('full').src = byId('frame').src;
  byId('full').alt = byId('frame').alt;
}
byId('prev').onclick = () => move(-1);
byId('next').onclick = () => move(1);
byId('enlarge').onclick = event => {
  if (!modal.showModal || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  showFull();
  modal.showModal();
};
byId('close').onclick = () => modal.close();
modal.onclick = event => { if (event.target === modal) modal.close(); };
document.addEventListener('keydown', event => {
  if (!modal.open && !byId('shots').contains(document.activeElement)) return;
  if (event.key === 'ArrowRight') move(1);
  if (event.key === 'ArrowLeft') move(-1);
});
