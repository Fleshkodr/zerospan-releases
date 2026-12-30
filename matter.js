'use strict';
const one = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));

// Название остаётся читаемым без PNG, без сценариев и во время загрузки.
const logo = one('.wordmark img');
function showLogo() {
  if (!logo.naturalWidth) return;
  one('.wordmark span').hidden = true;
  logo.hidden = false;
}
logo.addEventListener('load', showLogo, {once:true});
if (logo.complete) showLogo();

// Статические ссылки работают без сети API и при неполном наборе файлов.
const repo = 'Fleshkodr/zerospan-releases';
const prefix = 'https://github.com/' + repo + '/releases/download/release/';
function applyRelease(release) {
  if (!release || release.draft || release.prerelease || release.tag_name !== 'release' ||
      typeof release.body !== 'string' || !Array.isArray(release.assets)) return;
  // Смешанные и устаревшие ответы не меняют комплект ссылок.
  if (release.body.match(/<!--\s*zerospan-matter\b/g)?.length !== 1) return;
  const version = /<!--\s*zerospan-matter\s+v(\d{1,3}\.\d{1,3}\.\d{1,5})\s*-->/.exec(release.body)?.[1];
  if (!version || version.split('.').some(p => String(Number(p)) !== p)) return;
  const current = one('[data-version]').textContent.slice(1).split('.').map(Number);
  const next = version.split('.').map(Number);
  const part = next.findIndex((v, i) => v !== current[i]);
  if (part !== -1 && next[part] < current[part]) return;
  const stem = 'ZeroSpan-Matter-v' + version + '-win-x64.';
  const files = {};
  for (const ext of ['zip', 'zip.sha256']) {
    const file = release.assets.find(a => a && a.name === stem + ext && a.state === 'uploaded' &&
      a.browser_download_url === prefix + stem + ext && Number.isSafeInteger(a.size) && a.size > 0);
    if (!file) return;
    files[ext] = file;
  }
  for (const node of all('[data-version]')) node.textContent = 'v' + version;
  for (const node of all('[data-crash-name]')) node.textContent = 'Chastota-' + version + '-Crash-*.zip';
  for (const link of all('[data-file="zip"], [data-file="zip.sha256"]')) link.href = files[link.dataset.file].browser_download_url;
  for (const node of all('[data-size="zip"]')) node.textContent = Math.ceil(files.zip.size / 1_000_000) + ' МБ';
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

const modal = one('dialog');
const large = one('dialog img');
const movie = one('dialog video');
const playFilm = one('[data-film]');
const caption = one('dialog .film-title');
const prev = one('dialog [data-prev]');
const next = one('dialog [data-next]');
let from;

function normal(event) {
  return !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

// Одна группа кадров может иметь кнопки под снимком и в соседней колонке.
// Без сценариев каждая кнопка открывает сам снимок.
function gallery(id, label) {
  const image = document.getElementById(id);
  const frame = image.closest('[data-view]');
  const choices = all('a[aria-controls="' + id + '"]');
  const controls = frame.parentElement.querySelector('.frame-controls');
  const step = frame.parentElement.querySelector('[data-step-text]');
  const status = document.createElement('span');
  status.className = 'sr';
  status.setAttribute('role','status');
  status.setAttribute('aria-atomic','true');
  frame.after(status);
  const first = Math.max(0, choices.findIndex(link => link.hasAttribute('aria-current')));
  let selected = first;
  function title(prefix = label) {
    const link = choices[selected];
    const name = (link.querySelector('strong') || link).textContent.trim();
    const entity = link.querySelector('[data-entity]');
    if (entity) return '№ ' + entity.textContent + ' · ' + name;
    const number = (selected - first + choices.length) % choices.length + 1;
    return (prefix ? prefix + ' · ' : '') + number + ' / ' + choices.length + '  ' + name;
  }
  function select(index, focus) {
    selected = (index + choices.length) % choices.length;
    const link = choices[selected];
    choices.forEach(item => item.removeAttribute('aria-current'));
    link.setAttribute('aria-current', 'true');
    image.alt = link.dataset.alt;
    if (step) step.textContent = link.dataset.step;
    frame.href = image.src = link.href;
    if (controls) controls.querySelector('span').textContent = title('');
    if (modal.open) {
      updateFrame();
      return;
    }
    status.textContent = step ? title() + '. ' + image.alt + ' ' + step.textContent : image.alt;
    if (focus) {
      link.focus();
    } else {
      const area = frame.getBoundingClientRect();
      if (area.bottom < innerHeight * .18 || area.top > innerHeight * .74) {
        frame.scrollIntoView({block:'center'});
      }
    }
  }
  choices.forEach((link, index) => link.addEventListener('click', event => {
    if (!normal(event)) return;
    event.preventDefault();
    select(index, false);
  }));
  // Enter активирует ссылку. Пробел, Home и End меняют кадр без прокрутки страницы.
  if (step) choices.forEach((link, index) => link.addEventListener('keydown', event => {
    if (!normal(event) || event.defaultPrevented) return;
    if (event.key === ' ' || event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      select(event.key === 'Home' ? 0 : event.key === 'End' ? choices.length - 1 : index, true);
    }
  }));
  function move(delta, active) {
    const index = choices.indexOf(active);
    select((index < 0 ? selected : index) + delta, index >= 0);
  }
  if (controls) {
    controls.querySelector('span').textContent = title('');
    controls.querySelectorAll('button').forEach((button,index) => {
      button.addEventListener('click', () => move(index ? 1 : -1));
    });
    controls.hidden = false;
  }
  return {frame, choices, controls, title, move};
}

const galleries = [
  gallery('bench-image','Атака'),
  gallery('gate-image','Створ'),
  gallery('scene',''),
  gallery('guest-photo','Осадок')
];
const albums = all('[data-album]').map(album => Array.from(album.querySelectorAll('[data-view]')));
const photo = large.parentElement;
const scale = one('dialog [data-scale]');
function setScale(actual) {
  photo.classList.toggle('original',actual);
  scale.setAttribute('aria-pressed',String(actual));
  scale.title = actual ? 'Вписать снимок в экран' : 'Показать в исходном размере';
  photo.tabIndex = actual ? 0 : -1;
  photo.scrollTo(0,0);
  if (actual) photo.focus({preventScroll:true});
}
function checkScale() {
  // На узком экране подпись и кнопки занимают две строки.
  const toolbar = caption.parentElement.getBoundingClientRect().height;
  const inset = parseFloat(getComputedStyle(modal).getPropertyValue('--film-ui')) || 60;
  const fits = large.naturalWidth <= innerWidth * .96 &&
    large.naturalHeight <= innerHeight * .95 - Math.max(toolbar, inset);
  scale.hidden = large.hidden || !large.naturalWidth || fits;
  if (scale.hidden && photo.classList.contains('original')) setScale(false);
}
scale.addEventListener('click', () => setScale(!photo.classList.contains('original')));
large.addEventListener('load',checkScale);
window.addEventListener('resize', () => { if (modal.open) checkScale(); });
function updateFrame() {
  setScale(false);
  const group = galleries.find(group => group.frame === from);
  const album = albums.find(items => items.includes(from));
  prev.hidden = next.hidden = !group && !album;
  large.alt = from.querySelector('img')?.alt || from.dataset.alt || '';
  large.src = from.href;
  const counter = album ? (album.indexOf(from) + 1) + ' / ' + album.length + '  ' : '';
  caption.textContent = group ? group.title() : counter + from.dataset.title;
  if (group && from.querySelector('#gate-image')) {
    const description = document.createElement('span');
    description.className = 'sr';
    description.textContent = '. ' + large.alt;
    caption.append(description);
  }
}
document.addEventListener('keydown', event => {
  if (!normal(event) || event.defaultPrevented) return;
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  const delta = event.key === 'ArrowLeft' ? -1 : 1;
  if (modal.open) {
    if (event.target === photo && photo.classList.contains('original')) return;
    if (!prev.hidden) {
      event.preventDefault();
      changeFrame(delta);
    }
    return;
  }
  const active = document.activeElement;
  const group = galleries.find(group =>
    group.frame === active || group.choices.includes(active) || group.controls?.contains(active)
  );
  if (!group) return;
  event.preventDefault();
  group.move(delta, active);
});
if (modal.showModal) {
  all('[data-view], [data-film]').forEach(a => a.setAttribute('aria-haspopup','dialog'));
}
all('[data-view]').forEach(a => a.addEventListener('click', event => {
  if (!normal(event) || !modal.showModal) return;
  event.preventDefault();
  from = a;
  modal.setAttribute('aria-label', a.querySelector('img') ? 'Кадр из игры' : 'Движение пульта');
  large.hidden = false;
  movie.hidden = true;
  updateFrame();
  modal.showModal();
  if (large.complete) checkScale();
}));
playFilm.addEventListener('click', event => {
  if (!normal(event) || !modal.showModal || !movie.canPlayType('video/mp4')) return;
  event.preventDefault();
  from = playFilm;
  scale.hidden = prev.hidden = next.hidden = large.hidden = true;
  movie.hidden = false;
  modal.setAttribute('aria-label','Видео из игры');
  caption.textContent = 'Zero Span · Игровой процесс';
  movie.src = playFilm.href;
  modal.showModal();
  playAlone(movie).catch(() => { /* Запуск доступен через кнопку видеоплеера. */ });
});
modal.addEventListener('close', () => {
  setScale(false);
  scale.hidden = true;
  large.removeAttribute('src');
  large.alt = '';
  if (!movie.hasAttribute('src')) return;
  movie.pause();
  movie.removeAttribute('src');
  movie.load();
  movie.hidden = true;
});
function changeFrame(delta) {
  const album = albums.find(items => items.includes(from));
  if (album) {
    from = album[(album.indexOf(from) + delta + album.length) % album.length];
    updateFrame();
    return;
  }
  galleries.find(group => group.frame === from)?.move(delta, from);
}
prev.addEventListener('click', () => changeFrame(-1));
next.addEventListener('click', () => changeFrame(1));
one('dialog [data-close]').addEventListener('click', () => modal.close());
modal.addEventListener('click', event => { if (event.target === modal) modal.close(); });

// Один источник звука для трейлера, видео из игры, музыки и эффектов.
const players = all('.soundtrack audio, video');
const problem = one('.play-error');
function pauseOthers(current) {
  for (const other of players) {
    if (other !== current && !other.paused) other.pause();
  }
}
function playAlone(player) {
  pauseOthers(player);
  return player.play();
}
for (const player of players) {
  const track = player.closest('.track');
  player.addEventListener('play', () => {
    // Нативные кнопки, клавиши и повторный запуск после паузы.
    if (player.paused) return;
    pauseOthers(player);
    track?.classList.add('playing');
    problem.textContent = '';
  });
  player.addEventListener('pause', () => track?.classList.remove('playing'));
  if (track) player.addEventListener('error', () => {
    track.classList.remove('playing');
    problem.textContent = 'Не удалось загрузить запись. Проверь соединение. Обнови страницу.';
  });
}
window.addEventListener('pagehide', () => pauseOthers(null));

// До явного запуска загружается только постер. Без сценариев ссылка ведёт к MP4.
const trailer = one('#trailer-film');
const startTrailer = one('.trailer-play');
const trailerError = one('.trailer-error');
startTrailer.addEventListener('click', event => {
  if (!normal(event) || !trailer.canPlayType('video/mp4')) return;
  event.preventDefault();
  trailerError.hidden = true;
  startTrailer.hidden = true;
  trailer.hidden = false;
  trailer.src = startTrailer.href;
  trailer.focus({preventScroll:true});
  playAlone(trailer).catch(() => { /* При запрете запуска остаётся штатная кнопка плеера. */ });
});
startTrailer.addEventListener('keydown', event => {
  if (event.key === ' ' && normal(event) && !event.repeat) {
    event.preventDefault();
    startTrailer.click();
  }
});
trailer.addEventListener('error', () => {
  const focused = document.activeElement === trailer;
  trailer.pause();
  trailer.hidden = true;
  startTrailer.hidden = false;
  trailerError.hidden = false;
  if (focused) startTrailer.focus({preventScroll:true});
});

// Время начала каждой волны взято из Short-018.json.
const battle = one('#battle-audio');
const battleButton = one('button[aria-controls="battle-audio"]');
const battleTitle = one('#battle-title');
const battleIdle = battleTitle.textContent;
const battleStart = battleButton.textContent;
const waves = [
  [0, '04 · Исполин'], [4.8, '10 · Маяки'], [10.8, '12 · Близнецы'],
  [15.6, '14 · Разряд'], [20.4, '16 · Резак'], [25.2, '24 · Улей']
];
function updateBattle() {
  const idle = battle.ended || battle.error || (battle.paused && battle.currentTime === 0);
  const wave = waves.reduce((active, cue) => cue[0] <= battle.currentTime ? cue : active);
  const title = idle ? battleIdle : 'Волна ' + wave[1];
  const label = idle ? battleStart : battle.paused ? 'Продолжить запись' : 'Пауза';
  if (battleTitle.textContent !== title) battleTitle.textContent = title;
  if (battleButton.textContent !== label) battleButton.textContent = label;
}
battleButton.hidden = false;
battleButton.addEventListener('click', () => {
  if (!battle.paused) return battle.pause();
  if (battle.error) battle.load();
  playAlone(battle).catch(error => {
    if (error.name !== 'AbortError' && !battle.error)
      problem.textContent = 'Запись боя не запустилась. Нажми кнопку воспроизведения в плеере «Осадок».';
  });
});
for (const name of ['play','pause','timeupdate','seeking','seeked','ended','error']) {
  battle.addEventListener(name, updateBattle);
}

// У подборок и звуков свои метки. Без JavaScript доступны оба плеера и ссылки на фрагменты.
for (const section of all('.mix, .effect')) {
  const audio = section.querySelector('audio');
  const links = Array.from(section.querySelectorAll('a[data-at]'));
  const button = section.querySelector('.cue-head button');
  const heading = section.querySelector('.cue-head h3');
  const locate = button && document.createElement('button');
  const type = section.matches('.effect') ? 'audio/wav' : 'audio/mpeg';
  const name = section.querySelector('h3').textContent;
  let current = -1;
  // Прокручивай список только по запросу. Смена темы сама страницу не двигает.
  if (locate) {
    locate.hidden = true;
    locate.type = 'button';
    locate.className = 'cue-jump';
    locate.addEventListener('click', () => {
      const row = links[current];
      if (!row) return;
      row.focus({preventScroll:true});
      row.scrollIntoView({block:'center', inline:'nearest'});
    });
    button.before(locate);
  }
  function refresh() {
    const index = audio.ended || audio.error ? -1 : links.reduce((last, link, i) =>
      Number(link.dataset.at) <= audio.currentTime ? i : last, -1);
    if (index !== current) {
      links[current]?.removeAttribute('aria-current');
      links[index]?.setAttribute('aria-current', 'time');
      current = index;
      if (locate) {
        heading.classList.toggle('sr', index >= 0);
        locate.hidden = index < 0;
        if (index >= 0) {
          const title = links[index].querySelector('b').textContent;
          locate.textContent = title;
          locate.setAttribute('aria-label', 'Перейти к теме «' + title + '» в списке');
        }
      }
    }
    if (button) {
      button.hidden = index === -1;
      const label = audio.paused ? 'Продолжить' : 'Пауза';
      if (button.textContent !== label) button.textContent = label;
    }
  }
  function play() {
    playAlone(audio).catch(error => {
      if (error.name !== 'AbortError' && !audio.error)
        problem.textContent = 'Запись не запустилась. Нажми кнопку воспроизведения в плеере «' + name + '».';
    });
  }
  for (const event of ['timeupdate','seeking','seeked','play','pause','ended','error'])
    audio.addEventListener(event, refresh);
  button?.addEventListener('click', () => audio.paused ? play() : audio.pause());
  for (const link of links) link.addEventListener('click', event => {
    if (!normal(event) || !audio.canPlayType(type)) return;
    event.preventDefault();
    if (audio.error) audio.load();
    audio.currentTime = Number(link.dataset.at);
    play();
  });
}

const mixSwitch = one('.mix-switch');
const mixButtons = all('.mix-switch button');
function chooseMix(selected) {
  for (const button of mixButtons) {
    const section = document.getElementById(button.getAttribute('aria-controls'));
    button.setAttribute('aria-pressed', String(button === selected));
    if (button !== selected) section.querySelector('audio').pause();
    section.hidden = button !== selected;
  }
}
for (const button of mixButtons) button.addEventListener('click', () => chooseMix(button));
chooseMix(mixButtons[0]);
mixSwitch.hidden = false;

const recordings = one('#full-themes');
recordings.addEventListener('toggle', () => {
  if (!recordings.open) recordings.querySelectorAll('audio').forEach(audio => audio.pause());
});
one('a[href="#full-themes"]').addEventListener('click', event => {
  if (normal(event)) recordings.open = true;
});
function showAudioSection() {
  if (location.hash === '#full-themes') recordings.open = true;
  const selected = mixButtons.find(button => '#' + button.getAttribute('aria-controls') === location.hash);
  if (!selected) return;
  chooseMix(selected);
  // При переходе из README нужная подборка могла быть скрыта.
  document.getElementById(selected.getAttribute('aria-controls')).scrollIntoView({block:'start'});
}
showAudioSection();
window.addEventListener('hashchange', showAudioSection);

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
