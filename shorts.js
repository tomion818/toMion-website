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
const afterLabels = new WeakMap();
function updateLabels(base) {
  localize(base);
  for (const box of base.querySelectorAll('.short-player')) {
    const menu = box.querySelector('.caption-choice');
    menu.options[2].text = text('字幕オフ', 'Captions off');
    setCaptions(box, manualCaptions || lang());
    box.querySelector('.short-url').hidden = true;
    box.querySelector('.short-result').textContent = '';
    afterLabels.get(box)?.();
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
function connectAfter(box, movie) {
  const panel = box.querySelector('.after-song');
  if (!panel) return;
  const tracks = JSON.parse(panel.dataset.tracks);
  const audio = panel.querySelector('.after-audio');
  const play = panel.querySelector('.after-play');
  const cover = play.querySelector('img');
  const action = play.querySelector('small');
  const title = play.querySelector('strong');
  const swap = panel.querySelector('.after-swap');
  const mv = panel.querySelector('.after-mv');
  const page = panel.querySelector('.after-page');
  const seek = panel.querySelector('.after-seek');
  const wave = panel.querySelector('.after-wave');
  const clock = panel.querySelector('.after-elapsed');
  const error = panel.querySelector('.after-error');
  // The movie and its after-song use the same on-page volume and mute controls.
  const previewSound = panel.querySelector('.after-sound');
  function syncSound(){
    const off = movie.muted || movie.volume === 0;
    if (audio.muted !== off) audio.muted = off;
    if (audio.volume !== movie.volume) {try { audio.volume = movie.volume } catch {}}
    previewSound.classList.toggle('is-off',off);
    previewSound.setAttribute('aria-label', off ? text('試聴のミュートを解除','Unmute preview') : text('試聴をミュート','Mute preview'));
  }
  movie.addEventListener('volumechange',syncSound);
  previewSound.addEventListener('click', () => {
    if (!movie.volume) {
      try { movie.volume=1 } catch {}
      movie.muted=false;
    } else movie.muted=!movie.muted;
    syncSound();
  });
  const limit = Number(seek.max);
  let track = tracks[0], pending = 0, attempt = 0;
  const time = () => audio.ended ? limit : audio.readyState ? Math.min(limit, audio.currentTime) : pending;
  const progress = () => {
    const now = time();
    seek.value = now;
    clock.textContent = '0:' + String(Math.floor(now)).padStart(2,'0');
    seek.setAttribute('aria-valuetext', clock.textContent + ' / 0:25');
    wave.style.setProperty('--heard', now / limit * 100 + '%');
  };
  const state = () => {
    const on = !audio.paused && !audio.ended && !audio.error;
    play.classList.toggle('is-on', on);
    const label = on ? text('一時停止','Pause') :
      time() >= limit ? text('もう一度聴く','Play again') :
      time() > 0 ? text('続きを聴く','Resume') : text('25秒聴く','Listen for 25s');
    action.textContent = label;
    play.setAttribute('aria-label', track[lang()] + ' · ' + label);
    progress();
  };
  const labels = () => {
    syncSound();
    title.textContent = track[lang()];
    page.href = track.page + text(query.has('lang') || track.key === 'english' ? '?lang=ja' : '', '?lang=en');
    if (swap) swap.querySelector('span').textContent = track === tracks[0]
      ? text('英語版を聴く','Play in English') : text('日本語版を聴く','Play in Japanese');
    state();
  };
  afterLabels.set(box, labels);
  function select(next) {
    track = next;
    pending = 0;
    error.hidden = true;
    cover.src = track.cover;
    mv.href = track.mv;
    const path = track.levels.map((level, i) => {
      const height = 3 + level * .27;
      return 'M' + (4*i+2) + ' ' + (16-height/2).toFixed(1) + 'v' + height.toFixed(1);
    }).join('');
    for (const stroke of wave.querySelectorAll('path')) stroke.setAttribute('d', path);
    labels();
  }
  function listen() {
    if (panel.hidden || !movie.ended || !box.isConnected) return;
    stopOthers();
    syncSound();
    const id = ++attempt;
    error.hidden = true;
    panel.setAttribute('data-after-active', '');
    if (audio.getAttribute('src') !== track.audio || audio.error) audio.src = track.audio;
    if (time() >= limit) pending = audio.currentTime = 0;
    audio.play().catch(err => {
      if (id !== attempt || err.name === 'AbortError') return;
      error.hidden = false;
      state();
    });
  }
  play.addEventListener('click', () => audio.paused ? listen() : audio.pause());
  swap?.addEventListener('click', () => {
    audio.pause();
    select(track === tracks[0] ? tracks[1] : tracks[0]);
    listen();
  });
  // The waveform can be positioned with touch or arrow keys before loading an MP3.
  seek.addEventListener('input', () => {
    pending = Number(seek.value);
    if (audio.readyState) audio.currentTime = pending;
    state();
  });
  panel.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.key.toLowerCase() !== 'k') return;
    event.preventDefault();
    if (!event.repeat) play.click();
  });
  for (const link of [mv, page]) link.addEventListener('click', () => audio.pause());
  audio.addEventListener('loadedmetadata', () => {
    if (pending > 0) audio.currentTime = pending;
    state();
  });
  audio.addEventListener('play', () => {
    if (panel.hidden || !movie.ended || !box.isConnected) {audio.pause(); return}
    state();
    if ('mediaSession' in navigator && 'MediaMetadata' in window) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({title:track[lang()], artist:'toMion', artwork:[{src:cover.src,type:'image/webp'}]});
      } catch {}
    }
  });
  audio.addEventListener('timeupdate', progress);
  for (const name of ['pause', 'ended']) audio.addEventListener(name, state);
  audio.addEventListener('error', () => {
    if (!panel.hidden && audio.error) {error.hidden = false; state()}
  });

  // Keep the last frame. Only scroll as far as needed for the controls, inside
  // the dialog when present. Never pull someone back from elsewhere on the page.
  const modal = box.closest('dialog');
  const surface = box.querySelector('.short-surface');
  const revealPreview = () => {
    if (panel.hidden || !box.isConnected || document.fullscreenElement || movie.webkitDisplayingFullscreen) return;
    const frame = surface.getBoundingClientRect();
    const bottom = modal ? modal.getBoundingClientRect().bottom : window.innerHeight;
    const top = modal ? modal.querySelector('.dialog-title').getBoundingClientRect().bottom : 0;
    if (frame.bottom <= top || frame.top >= bottom) return;
    const shift = panel.getBoundingClientRect().bottom - bottom + 4;
    if (shift > 0) (modal || window).scrollBy({top:shift, behavior:'instant'});
  };
  movie.addEventListener('ended', () => {
    if (!movie.ended || !box.isConnected || !panel.hidden) return;
    select(tracks[0]);
    panel.hidden = false;
    requestAnimationFrame(revealPreview);
  });
  surface.addEventListener('fullscreenchange', revealPreview);
  movie.addEventListener('webkitendfullscreen', revealPreview);
  const reset = () => {
    if (panel.hidden) return;
    ++attempt;
    audio.pause();
    if (audio.hasAttribute('src')) {audio.removeAttribute('src'); audio.load()}
    panel.hidden = true;
    panel.removeAttribute('data-after-active');
    if (modal) modal.scrollTop = 0;
    else if (surface.getBoundingClientRect().top < 0) surface.scrollIntoView({block:'nearest',behavior:'instant'});
  };
  movie.addEventListener('play', reset);
  movie.addEventListener('seeking', () => {if (!movie.ended) reset()});
}
function connect(box) {
  const movie = box.querySelector('video');
  const menu = box.querySelector('.caption-choice');
  const copy = box.querySelector('.short-copy');
  const field = box.querySelector('.short-url');
  const status = box.querySelector('.short-result');
  let timer;
  const framed = attachControls(box);
  connectAfter(box, movie);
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
if (standalone && 'mediaSession' in navigator) {
  for (const name of ['play', 'pause']) {
    try {
      navigator.mediaSession.setActionHandler(name, () => {
        const box = direct || dialog?.querySelector('.short-player');
        if (!box || !direct && !dialog.open) return;
        const after = box.querySelector('.after-song[data-after-active]');
        const media = after ? after.querySelector('audio') : box.querySelector('video');
        if (name === 'pause') media.pause();
        else if (media.paused && after) after.querySelector('.after-play').click();
        else if (media.paused) media.play().catch(() => {});
      });
    } catch {}
  }
}
window.addEventListener('pagehide', () => {
  for (const media of document.querySelectorAll('.short-player video, .after-audio')) media.pause();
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
  for (const old of screen.querySelectorAll('video, .after-audio')) {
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
