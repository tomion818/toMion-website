(() => {
'use strict';
const root = document.documentElement;
const standalone = document.body.classList.contains('short-site');
const dialog = document.getElementById('anime-watch');
const screen = dialog?.querySelector('.short-screen');
const lang = () => root.lang === 'en' ? 'en' : 'ja';
const text = (ja, en) => lang() === 'ja' ? ja : en;
const query = new URLSearchParams(location.search);
const localize = base => {
  for (const el of base.querySelectorAll('[data-ja]')) el.setAttribute('aria-label', el.dataset[lang()]);
  for (const a of base.querySelectorAll('a[data-local-lang]')) {
    const plain = a.dataset.plain ||= a.getAttribute('href');
    const [url, hash] = plain.split('#');
    a.setAttribute('href', url + text(query.has('lang') ? '?lang=ja' : '', '?lang=en') + (hash ? '#' + hash : ''));
  }
};
let manualCaptions;
// Let the browser time WebVTT, but keep each line on the same baseline in the picture.
// Native video fullscreen and picture-in-picture use the platform's own text tracks.
function drawCaptions(box) {
  const output = box.querySelector('.short-caption');
  if (!output) return;
  const movie = box.querySelector('video');
  const code = box.querySelector('.caption-choice').value;
  const track = Array.from(movie.textTracks).find(t => t.mode === 'hidden' && t.language === code);
  const line = track && !movie.ended ? Array.from(track.activeCues || [], c => c.text).join(' ') : '';
  if (line !== output.textContent) output.textContent = line;
  output.hidden = !line;
  if (line && output.lang !== code) output.lang = code;
}
function setCaptions(box, choice) {
  const movie = box.querySelector('video');
  const menu = box.querySelector('.caption-choice');
  const inPage = box.classList.contains('fixed-cues') && !box.classList.contains('system-video');
  menu.value = choice;
  for (const track of movie.textTracks) {
    const mode = track.language === choice ? (inPage ? 'hidden' : 'showing') : 'disabled';
    if (track.mode !== mode) track.mode = mode;
  }
  drawCaptions(box);
}
let soundOn = true, volume = 1;
function attachControls(box) {
  const movie = box.querySelector('video');
  const surface = box.querySelector('.short-surface');
  const bar = box.querySelector('.film-bar');
  if (!surface || !bar || !movie.textTracks?.length || !movie.textTracks[0].addEventListener) return false;
  const toggle = bar.querySelector('.film-toggle');
  const sound = bar.querySelector('.film-sound');
  const full = bar.querySelector('.film-full');
  const level = bar.querySelector('.film-volume');
  const pos = bar.querySelector('.film-seek');
  const elapsed = bar.querySelector('.film-elapsed');
  const total = bar.querySelector('.film-length').textContent;
  const labelButton = (btn, ja, en) => {
    btn.dataset.ja = ja;
    btn.dataset.en = en;
    btn.setAttribute('aria-label', text(ja, en));
  };
  const showTrack = () => drawCaptions(box);
  for (const track of movie.textTracks) track.addEventListener('cuechange', showTrack);
  for (const track of movie.querySelectorAll('track')) track.addEventListener('load', showTrack);
  for (const name of ['loadeddata','seeked','playing','ended','emptied']) movie.addEventListener(name, showTrack);
  const update = () => {
    const v = movie.currentTime || 0;
    const sec = Math.floor(v);
    elapsed.textContent = movie.ended ? total : Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
    pos.value = v;
    pos.style.setProperty('--fill', Math.min(100, 100 * v / Number(pos.max)) + '%');
    pos.setAttribute('aria-valuetext', elapsed.textContent + ' / ' + total);
    pos.disabled = !movie.readyState;
    showTrack();
  };
  const playback = () => {
    const on = !movie.paused && !movie.ended;
    toggle.classList.toggle('is-on',on);
    if (on) labelButton(toggle,'一時停止','Pause');
    else if (movie.ended) labelButton(toggle,'もう一度再生','Replay');
    else labelButton(toggle,'再生','Play');
    update();
  };
  const volumeState = () => {
    soundOn = !movie.muted;
    volume = movie.volume;
    const muted = !soundOn || !volume;
    sound.classList.toggle('is-off',muted);
    level.value = muted ? 0 : volume;
    level.style.setProperty('--fill', (Number(level.value)*100) + '%');
    if (muted) labelButton(sound,'ミュート解除','Unmute');
    else labelButton(sound,'ミュート','Mute');
  };
  const flip = () => {
    if (movie.paused || movie.ended) movie.play().catch(() => {});
    else movie.pause();
  };
  const toggleMute = () => {
    if (!movie.volume) {
      movie.volume = 1;
      movie.muted = false;
    } else movie.muted = !movie.muted;
  };
  const usingFullscreen = () => document.fullscreenElement === surface || document.webkitFullscreenElement === surface;
  const syncFull = () => {
    full.classList.toggle('is-full',usingFullscreen());
    if (usingFullscreen()) labelButton(full,'全画面表示を終了','Exit fullscreen');
    else labelButton(full,'全画面表示','Fullscreen');
  };
  const useSystem = on => {
    box.classList.toggle('system-video',on);
    setCaptions(box, box.querySelector('.caption-choice').value);
  };
  const expand = async () => {
    try {
      if (usingFullscreen()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else if (surface.requestFullscreen && document.fullscreenEnabled) await surface.requestFullscreen();
      else if (movie.webkitEnterFullscreen) movie.webkitEnterFullscreen();
      else if (surface.webkitRequestFullscreen) surface.webkitRequestFullscreen();
    } catch {
      try {movie.webkitEnterFullscreen?.()} catch {}
    }
  };
  full.hidden = !((surface.requestFullscreen && document.fullscreenEnabled) || movie.webkitEnterFullscreen || surface.webkitRequestFullscreen);
  surface.addEventListener('fullscreenchange',syncFull);
  surface.addEventListener('webkitfullscreenchange',syncFull);
  for (const name of ['webkitbeginfullscreen','enterpictureinpicture']) movie.addEventListener(name, () => useSystem(true));
  for (const name of ['webkitendfullscreen','leavepictureinpicture']) movie.addEventListener(name, () => useSystem(false));
  full.addEventListener('click', expand);
  toggle.addEventListener('click', flip);
  movie.addEventListener('click', flip);
  sound.addEventListener('click', toggleMute);
  level.addEventListener('input', () => {
    try {movie.volume = Number(level.value)} catch {}
    movie.muted = level.value === '0';
    volumeState();
  });
  pos.addEventListener('input', () => {if (movie.readyState) movie.currentTime = Number(pos.value)});
  for (const name of ['play','pause','ended','loadedmetadata']) movie.addEventListener(name,playback);
  movie.addEventListener('timeupdate', update);
  movie.addEventListener('volumechange',volumeState);
  surface.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target.tagName === 'INPUT') return;
    const key = event.key.toLowerCase();
    if (key === 'k' || (event.target === movie && (key === ' ' || key === 'enter'))) flip();
    else if (key === 'f' && !full.hidden) expand();
    else if (key === 'm') toggleMute();
    else if ((key === 'arrowleft' || key === 'arrowright') && movie.readyState)
      movie.currentTime = Math.max(0, Math.min(movie.duration, movie.currentTime + (key === 'arrowleft' ? -2 : 2)));
    else return;
    event.preventDefault();
  });
  movie.muted = !soundOn;
  if (volume !== 1) {try {movie.volume = volume} catch {}}
  volumeState();
  playback();
  syncFull();
  box.classList.add('fixed-cues');
  movie.controls = false;
  movie.tabIndex = 0;
  bar.hidden = false;
  return true;
}
function updateLabels(base) {
  localize(base);
  for (const box of base.querySelectorAll('.short-player')) {
    const menu = box.querySelector('.caption-choice');
    menu.options[2].text = text('字幕オフ', 'Captions off');
    setCaptions(box, manualCaptions || lang());
    box.querySelector('.short-url').hidden = true;
    box.querySelector('.short-result').textContent = '';
  }
}
if (standalone) {
  const button = document.querySelector('.lang');
  const original = document.title;
  const apply = code => {
    root.lang = code;
    button.setAttribute('aria-pressed', String(code === 'en'));
    const name = document.querySelector('h1 [data-l="en"]')?.textContent;
    document.title = text(original, (name ? name + ' | ' : '') + 'toMion Short Anime');
    updateLabels(document);
  };
  let language = 'ja';
  try {if (localStorage.getItem('toMion-lang') === 'en') language = 'en'} catch {}
  if (['ja','en'].includes(query.get('lang'))) language = query.get('lang');
  apply(language);
  button.addEventListener('click', () => {
    manualCaptions = undefined;
    apply(text('en', 'ja'));
    try {localStorage.setItem('toMion-lang', lang())} catch {}
    if (query.has('lang')) {
      query.set('lang', lang());
      try {history.replaceState(history.state, '', '?' + query + location.hash)} catch {}
    }
  });
} else {
  new MutationObserver(() => {
    manualCaptions = undefined;
    if (dialog?.open) updateLabels(dialog);
  }).observe(root, {attributes:true, attributeFilter:['lang']});
}
const stopOthers = () => {
  document.getElementById('soundtrack')?.pause();
  const embed = document.querySelector('details.embed');
  if (embed?.open) embed.open = false;
};
function connect(box) {
  const movie = box.querySelector('video');
  const menu = box.querySelector('.caption-choice');
  const copy = box.querySelector('.short-copy');
  const field = box.querySelector('.short-url');
  const status = box.querySelector('.short-result');
  let timer;
  const framed = attachControls(box);
  setCaptions(box, manualCaptions || lang());
  if (movie.textTracks.length) menu.hidden = false;
  menu.addEventListener('change', () => {
    manualCaptions = menu.value;
    setCaptions(box, menu.value);
  });
  movie.textTracks.addEventListener('change', () => {
    if (framed && !box.classList.contains('system-video')) return;
    const choice = Array.from(movie.textTracks).find(t => t.mode === 'showing')?.language || 'off';
    if (menu.value !== choice && movie.readyState) {
      manualCaptions = choice;
      menu.value = choice;
    }
  });
  movie.addEventListener('loadedmetadata', () => setCaptions(box, manualCaptions || lang()), {once:true});
  const start = box.querySelector('.short-start');
  const reveal = () => {
    start.hidden = true;
    movie.controls = !framed;
    if (framed) box.querySelector('.film-bar').hidden = false;
  };
  if (box.closest('.episode-page') && !movie.error && movie.paused && movie.currentTime === 0) {
    start.hidden = false;
    movie.controls = false;
    if (framed) box.querySelector('.film-bar').hidden = true;
    start.addEventListener('click', () => {
      reveal();
      movie.focus({preventScroll:true});
      const view = box.querySelector('.short-surface') || movie;
      const rect = view.getBoundingClientRect();
      if (rect.top < 0 || rect.bottom > window.innerHeight) view.scrollIntoView({block:'center',behavior:'instant'});
      movie.play().catch(() => {});
    });
    movie.addEventListener('play', reveal, {once:true});
    movie.addEventListener('error', reveal, {once:true});
  }
  movie.addEventListener('play', () => {
    stopOthers();
    if ('mediaSession' in navigator && 'MediaMetadata' in window) {
      try {
        const heading = document.getElementById('short-now') || document.querySelector('.episode-page h1');
        navigator.mediaSession.metadata = new MediaMetadata({title:heading.innerText, artist:'toMion', artwork:[{src:movie.poster,type:'image/jpeg'}]});
      } catch {}
    }
  });
  movie.addEventListener('error', () => {box.querySelector('.short-error').hidden = false});
  copy.hidden = false;
  field.addEventListener('focus', () => field.select());
  copy.addEventListener('click', async () => {
    const url = box.dataset.page + text('', '?lang=en');
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(url);
      field.hidden = true;
      status.textContent = text('コピーしました', 'Link copied');
      timer = setTimeout(() => {status.textContent = ''}, 2300);
    } catch {
      status.textContent = text('下のURLをコピーしてください', 'Select and copy this link');
      field.value = url;
      field.hidden = false;
      field.focus();
      field.select();
    }
  });
  return movie;
}
const direct = document.querySelector('.episode-page .short-player');
if (direct) connect(direct);
window.addEventListener('pagehide', () => {
  for (const video of document.querySelectorAll('.short-player video')) video.pause();
});
if (!dialog || typeof dialog.showModal !== 'function') return;
let ownsEntry = false;
window.addEventListener('hashchange', () => {
  if (dialog.open && !history.state?.shortView) dialog.close();
});
const close = dialog.querySelector('[data-close]');
if (standalone) {
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const b = dialog.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) dialog.close();
  });
}
function clearScreen() {
  const old = screen.querySelector('video');
  if (old) {
    old.pause();
    old.removeAttribute('src');
    old.load();
  }
  screen.replaceChildren();
}
dialog.addEventListener('close', () => {
  if (dialog.open) return;
  clearScreen();
  if ('mediaSession' in navigator) {
    try {navigator.mediaSession.metadata = null} catch {}
  }
  if (ownsEntry && history.state?.shortView) history.back();
  ownsEntry = false;
});
// Keep the originating comic and its position when Back dismisses an episode.
window.addEventListener('popstate', event => {
  const key = event.state?.shortView;
  ownsEntry = Boolean(key);
  if (key) displayFilm(key, false);
  else if (dialog.open) dialog.close();
});
document.addEventListener('click', event => {
  if (event.target.closest('#anime-watch .to-strip') && document.getElementById('comic-reader')?.open && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    dialog.close();
    return;
  }
  const link = event.target.closest('a[data-play-short]');
  if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
  const key = link.dataset.playShort;
  if (!document.getElementById('film-' + key)) return;
  event.preventDefault();
  try {
    const method = (ownsEntry || history.state?.shortView) ? 'replaceState' : 'pushState';
    history[method]({...history.state,shortView:key}, '', location.href);
    ownsEntry = true;
  } catch {ownsEntry = false}
  displayFilm(key, true);
});
function displayFilm(key, play) {
  const fragment = document.getElementById('film-' + key)?.content.cloneNode(true);
  if (!fragment) return;
  stopOthers();
  clearScreen();
  const heading = fragment.querySelector('h2');
  document.getElementById('short-now').replaceChildren(...heading.childNodes);
  heading.remove();
  screen.append(fragment);
  updateLabels(screen);
  const movie = connect(screen.querySelector('.short-player'));
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  close.focus({preventScroll:true});
  if (play) movie.play().catch(err => {
    if (err.name === 'NotAllowedError') movie.focus({preventScroll:true});
  });
}
})();
