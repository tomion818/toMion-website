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
function setCaptions(box, choice) {
  const movie = box.querySelector('video');
  const menu = box.querySelector('.caption-choice');
  for (const track of movie.textTracks) {
    const mode = track.language === choice ? 'showing' : 'disabled';
    if (track.mode !== mode) track.mode = mode;
  }
  menu.value = choice;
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
  setCaptions(box, manualCaptions || lang());
  if (movie.textTracks.length) menu.hidden = false;
  menu.addEventListener('change', () => {
    manualCaptions = menu.value;
    setCaptions(box, menu.value);
  });
  movie.textTracks.addEventListener('change', () => {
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
    movie.controls = true;
  };
  if (box.closest('.episode-page') && !movie.error && movie.paused && movie.currentTime === 0) {
    start.hidden = false;
    movie.controls = false;
    start.addEventListener('click', () => {
      reveal();
      movie.focus({preventScroll:true});
      const rect = movie.getBoundingClientRect();
      if (rect.top < 0 || rect.bottom > window.innerHeight) movie.scrollIntoView({block:'center',behavior:'instant'});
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
