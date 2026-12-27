(() => {
'use strict';
const $ = (s, within = document) => within.querySelector(s);
const all = (s, within = document) => Array.from(within.querySelectorAll(s));
const html = document.documentElement;
const tracks = JSON.parse($('#tracks-data').textContent);
const waves = JSON.parse($('#waves-data').textContent);
const audio = $('#soundtrack');
const single = Boolean(html.dataset.track);
const root = single ? '../../' : '';
let lang = 'ja', active = Math.max(0, tracks.findIndex(t => t.key === html.dataset.track)), slide = 0, viewing = 0;
const translate = (ja, en) => lang === 'ja' ? ja : en;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const getTitle = i => tracks[i][lang];
const watchUrl = i => 'https://www.youtube.com/watch?v=' + tracks[i].video;
const hud = $('#deck');
const playcopy = $('.listen-copy');
const picture = $('#thumb');
const range = $('#seek');
const menu = $('#menubtn'), nav = $('#navigation');
const queue = $('#queue'), watch = $('#watch');
const films = $('#films'), spotify = $('.embed');
const mob = window.matchMedia('(max-width:760px)');

function menuState(isOpen, returnFocus = false) {
  menu.setAttribute('aria-expanded', String(isOpen));
  document.body.classList.toggle('menu-open', isOpen);
  for (const part of [$('#main'), $('footer'), $('.skip')]) part.inert = isOpen;
  if (isOpen) $('a', nav).focus({preventScroll:true});
  else if (returnFocus) menu.focus({preventScroll:true});
}
menu.addEventListener('click', () => menuState(menu.getAttribute('aria-expanded') !== 'true'));
nav.addEventListener('click', e => {if (e.target.closest('a')) menuState(false)});
$('.mast .logo').addEventListener('click', () => menuState(false));
document.addEventListener('keydown', e => {
  if (!document.body.classList.contains('menu-open')) return;
  if (e.key === 'Escape') menuState(false,true);
  if (e.key !== 'Tab') return;
  const first = $('.mast .logo');
  if (document.activeElement === menu && !e.shiftKey) { e.preventDefault(); first.focus(); }
  else if (document.activeElement === first && e.shiftKey) { e.preventDefault(); menu.focus(); }
});
mob.addEventListener('change', () => {menuState(false); updateLayout()});
let syncScene = () => {};
if (!single) {
const slides = all('.scene');
$('.slide-count i').style.width=(100/slides.length)+'%';
syncScene = () => {
  const target=slides.findIndex(el=>el.dataset.scene===tracks[active].key);
  if(target>=0 && target!==slide) changePhoto(target);
};
if ('IntersectionObserver' in window) {
  const sceneObserver = new IntersectionObserver(([entry])=>{
    entry.target.classList.toggle('out-of-view',!entry.isIntersecting);
  });
  sceneObserver.observe($('.hero'));
}
function changePhoto(n) {
  slide = (n+slides.length)%slides.length;
  const image = $('img',slides[slide]);
  const reveal = () => {
    if(image !== $('img',slides[slide])) return;
    slides.forEach((el,i)=>{
      el.classList.toggle('current',i===slide);
      el.setAttribute('aria-hidden',String(i!==slide));
    });
    $('.slide-count strong').textContent=String(slide+1).padStart(2,'0');
    $('.slide-count i').style.transform='translateX('+(slide*100)+'%)';
  };
  if (image.dataset.src && !image.getAttribute('src')) {
    image.onload=reveal;
    image.onerror=()=>{image.removeAttribute('src'); if (image === $('img',slides[slide])) changePhoto(0)};
    image.src=image.dataset.src;
  } else if(image.complete) reveal(); else image.onload=reveal;
}
$('#previous-pic').onclick=()=>changePhoto(slide-1);
$('#next-pic').onclick=()=>changePhoto(slide+1);
let swipe;
$('.hero').addEventListener('touchstart', e=>{
  swipe=(e.touches.length===1 && !e.target.closest('a,button'))?[e.touches[0].clientX,e.touches[0].clientY]:null;
}, {passive:true});
$('.hero').addEventListener('touchend', e=>{
  if(!swipe) return;
  const x=e.changedTouches[0].clientX-swipe[0], y=e.changedTouches[0].clientY-swipe[1];
  if(Math.abs(x)>55 && Math.abs(x)>1.8*Math.abs(y))changePhoto(slide+(x>0?-1:1));
  swipe=null;
}, {passive:true});
$('.hero').addEventListener('touchcancel',()=>{swipe=null},{passive:true});
}
const arrows = [$('#film-prev'),$('#film-next')];
function arrowState() {
  arrows[0].disabled=films.scrollLeft<3;
  arrows[1].disabled=films.scrollWidth-films.offsetWidth-films.scrollLeft<3;
}
arrows.forEach((arrow,i)=> arrow.addEventListener('click', ()=>{
  const children=all('li',films);
  const tileWidth=children[1].offsetLeft-children[0].offsetLeft;
  films.scrollBy({left:(i?1:-1)*tileWidth,behavior:reduced.matches?'instant':'smooth'});
}));
films.addEventListener('scroll',arrowState,{passive:true});
films.addEventListener('focusin',e=>{
  if(e.target.matches(':focus-visible'))e.target.closest('li')?.scrollIntoView({behavior:'instant',block:'nearest',inline:'nearest'});
});
const dayOf=ms=>new Date(ms+32400000).toISOString().slice(0,10);
const liveGroups=all('.live-pane').map(panel=>({
  panel,
  rows:all('.event',panel),
  upcoming:$('.upcoming',panel),
  past:$('.past',panel),
  tab:$('#tab-'+panel.dataset.group)
}));
function arrange(block,rows){
  const previous=Array.from(block.children);
  if(previous.length!==rows.length||rows.some((row,i)=>row!==previous[i]))block.replaceChildren(...rows);
  block.hidden=rows.length===0;
}
function refreshCalendar(){
  const today=dayOf(Date.now());
  $('#year').textContent=today.slice(0,4);
  for(const {panel,rows,upcoming,past,tab} of liveGroups){
    const dates=row=>row.dataset.dates.split(' ');
    const nextDate=row=>dates(row).find(d=>d>=today)||row.dataset.last;
    const upcomingRows=rows.filter(row=>row.dataset.last>=today)
      .sort((a,b)=>nextDate(a).localeCompare(nextDate(b)));
    const finished=rows.filter(row=>row.dataset.last<today)
      .sort((a,b)=>b.dataset.last.localeCompare(a.dataset.last));
    arrange(upcoming,upcomingRows);
    arrange(past,finished);
    $('.past-total',panel).textContent=String(finished.length).padStart(2,'0');
    $('.history',panel).hidden=!finished.length;
    $('.none-yet',panel).hidden=Boolean(upcomingRows.length);
    const onNow=upcomingRows.some(row=>dates(row).length===1&&dates(row)[0]===today);
    $('.today-mark',tab).hidden=!onNow;
    if(panel.dataset.group!=='tomion')continue;
    const news=$('#show-news'), next=upcomingRows[0];
    news.hidden=!next; $('#evergreen').hidden=Boolean(next);
    if(next){
      const date=$('time',news);
      date.dateTime=nextDate(next);
      date.textContent=date.dateTime.replaceAll('-','.');
      $('span',news).textContent=translate(next.dataset.newsJa,next.dataset.newsEn);
    }
  }
}
const clockTick=()=>{refreshCalendar();setTimeout(clockTick,86400000-((Date.now()+32400000)%86400000)+50)};
clockTick();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCalendar()});
window.addEventListener('pageshow',refreshCalendar);
if(liveGroups.length){
  const tablist=$('.show-tabs');
  tablist.setAttribute('role','tablist');
  function selectGroup(which,writeURL=false){
    for(const {tab,panel} of liveGroups){
      const chosen=panel.dataset.group===which;
      tab.setAttribute('aria-selected',String(chosen));
      tab.tabIndex=chosen?0:-1;
      panel.hidden=!chosen;
    }
    if(writeURL){
      const hash=which==='tomion'?'#live':'#live-other';
      if(location.hash!==hash){
        try{history.replaceState(history.state,'',hash)}catch{}
      }
    }
  }
  liveGroups.forEach(({tab,panel},i)=>{
    tab.setAttribute('role','tab');
    panel.setAttribute('role','tabpanel');
    panel.setAttribute('aria-labelledby',tab.id);
    panel.tabIndex=0;
    tab.addEventListener('click',ev=>{
      if(ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;
      ev.preventDefault();
      selectGroup(tab.dataset.tab,true);
    });
    tab.addEventListener('keydown',ev=>{
      let next;
      if(ev.key==='ArrowLeft')next=(i+liveGroups.length-1)%liveGroups.length;
      else if(ev.key==='ArrowRight')next=(i+1)%liveGroups.length;
      else if(ev.key==='Home')next=0;
      else if(ev.key==='End')next=liveGroups.length-1;
      else if(ev.key===' ')next=i;
      else return;
      ev.preventDefault();
      const target=liveGroups[next].tab;
      selectGroup(target.dataset.tab,true);
      target.focus({preventScroll:true});
    });
  });
  function routeTab(){
    if(location.hash==='#live-other'||/^#(dates|upcoming|past)-other$/.test(location.hash))selectGroup('other');
    else if(['#live','#upcoming','#past','#dates-tomion'].includes(location.hash))selectGroup('tomion');
    if(location.hash==='#past'||location.hash==='#past-other')$(location.hash).parentElement.open=true;
  }
  selectGroup('tomion');
  routeTab();
  window.addEventListener('hashchange',routeTab);
  window.addEventListener('pageshow',routeTab);
  for(const a of all('#show-news,#navigation a[href="#live"]'))a.addEventListener('click',()=>selectGroup('tomion'));
}
const mast=$('.mast'), slot=$('#deck-slot');
const sections=all('#navigation>a').map(a=>[a,document.getElementById(a.hash.slice(1))]).filter(([,section])=>section && !single);
let showBar=false,queued=false;
function pin(){
  const y=window.scrollY;
  mast.classList.toggle('pinned',y>32);
  const atFoot=y+window.innerHeight>=document.documentElement.scrollHeight-10;
  const marker=mast.offsetHeight+100;
  let index=-1;
  sections.forEach(([,sec],i)=>{if(sec.getBoundingClientRect().top<=marker)index=i});
  if(atFoot)index=sections.length-1;
  sections.forEach(([a],i)=>{if(i===index)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});
  const float=showBar && slot.getBoundingClientRect().bottom < mast.offsetHeight;
  hud.classList.toggle('docked',float);
  document.body.classList.toggle('has-deck',float);
  queued=false;
}
window.addEventListener('scroll',()=>{if(!queued){queued=true;requestAnimationFrame(pin)}},{passive:true});
$('#minimize').onclick=()=>{audio.pause();showBar=false;pin()};
// The preview is loaded only when the visitor presses a playback control.
const bars=$('.bars');
const timeLabel = v => '0:' + String(Math.floor(Math.min(25,Math.max(0,v)))).padStart(2,'0');
let barFill=null,seekDrag=false,manualPosition=0;
function waveform(){
  const width=Math.max(100,Math.round(bars.clientWidth));
  const source=waves[tracks[active].key];
  const count=Math.min(source.length,Math.max(35,Math.floor(width/4.2)));
  const interval=width/count,thick=Math.max(1.3,Math.min(3.2,interval*.58));
  let path='';
  for(let i=0;i<count;i++){
    const height=3+source[Math.round(i*(source.length-1)/(count-1))]*.34;
    path+='M'+((i+.5)*interval-thick/2).toFixed(1)+' '+ (19-height/2).toFixed(1)+'h'+thick.toFixed(2)+'v'+height.toFixed(1)+'h-'+thick.toFixed(2)+'Z';
  }
  bars.innerHTML='<svg viewBox="0 0 '+width+' 38" preserveAspectRatio="none"><defs><clipPath id="played"><rect width="0" height="38"/></clipPath></defs><path class="base" d="'+path+'"/><path class="fill" clip-path="url(#played)" d="'+path+'"/></svg>';
  barFill=$('rect',bars);
  displayTime();
}
function displayTime(){
  const now=seekDrag?Number(range.value):(audio.ended?25:audio.readyState===0?manualPosition:audio.currentTime);
  if(!seekDrag)range.value=String(now);
  $('#elapsed').textContent=timeLabel(now);
  const text=timeLabel(now)+' / 0:25';
  if(range.getAttribute('aria-valuetext')!==text)range.setAttribute('aria-valuetext',text);
  barFill?.setAttribute('width',(Math.min(now/25,1)*100)+'%');
}
function playingState(){
  const yes=!audio.paused&&!audio.ended;
  document.body.classList.toggle('playing',yes);
  const complete = audio.ended && !seekDrag && !audio.error;
  $('#preview-finish').hidden=!complete;
  hud.classList.toggle('finished',complete);
  $('#playing-badge').textContent=yes?'NOW PLAYING':complete?translate('試聴終了','PREVIEW ENDED'):translate('全5曲・各25秒','5 TRACKS · 25s');
  playcopy.textContent=yes?translate('一時停止','Pause'):complete?translate('もう一度聴く','Play again'):translate('25秒聴いてみる','Listen for 25s');
  const playback=complete?translate('もう一度聴く','Play again'):translate(yes?'試聴を一時停止':'試聴を再生',yes?'Pause preview':'Play preview');
  $('.round-play').setAttribute('aria-label',playback);
  $('.hero-listen').setAttribute('aria-label',getTitle(active)+' · '+playcopy.textContent);
  all('[data-choose]').forEach((row,i)=>{
    row.setAttribute('aria-label',getTitle(i)+' · '+(i===active?playback:translate('試聴を再生','Play preview')));
    if(i===active)row.setAttribute('aria-current','true');else row.removeAttribute('aria-current');
  });
  if(yes){showBar=true;$('#play-error').hidden=true}
  pin();
}
function trackInfo(){
  $('#track-title').textContent=getTitle(active);
  picture.src=root+'images/'+tracks[active].key+'-xs.webp';
  picture.style.objectPosition=active===0?'70% 45%':'center';
  $('#num').textContent=String(active+1).padStart(2,'0');
  all('[data-current-video]').forEach(a=>{
    a.href=watchUrl(active);
    a.dataset.watch=active;
    a.setAttribute('aria-label',getTitle(active)+(a.classList.contains('watch-full') ? translate(' のフルMVを見る',' · Watch full video') : translate(' のMVを見る',' · Watch music video')));
  });
  picture.parentElement.title = getTitle(active);
  picture.parentElement.setAttribute('aria-label',getTitle(active)+translate(' · 試聴リストを開く',' · Choose a preview'));
  if(single)refreshSongPage();
  updateSongLinks();
  if('mediaSession' in navigator && 'MediaMetadata' in window && audio.readyState && !$('#anime-watch[open] video')) {
    try{
      navigator.mediaSession.metadata = new MediaMetadata({title:getTitle(active),artist:'toMion',artwork:[{src:picture.src,type:'image/webp'}]});
    }catch{}
  }
  playingState();
}
function play(){
  for(const sample of all('.after-audio')) if(!sample.paused)sample.pause();
  if(spotify?.open) spotify.open=false;
  if(watch.open) watch.close();
  if(audio.ended || manualPosition>=25)manualPosition=audio.currentTime=0;
  audio.play().catch(err=>{if(err.name!=='AbortError'){$('#play-error').hidden=false;playingState()}});
}
function togglePlayback(){if(audio.paused)play();else audio.pause()}
function moveTo(value,start){
  audio.pause();manualPosition=0;
  active=(value+tracks.length)%tracks.length;
  audio.src=root+'audio/'+tracks[active].key+'.mp3';
  $('#play-error').hidden=true;
  seekDrag=false;
  syncScene();trackInfo();waveform();
  if(start)play();
}
for(const btn of all('.listen-toggle'))btn.onclick=togglePlayback;
$('#back').onclick=()=>moveTo(active-1,!audio.paused);
$('#forward').onclick=()=>moveTo(active+1,!audio.paused);
all('[data-choose]').forEach((row,i)=>row.addEventListener('click',()=>{
  queue.close();
  if(active===i)togglePlayback();else moveTo(i,true);
}));
audio.addEventListener('loadedmetadata',()=>{
  if(manualPosition>0)audio.currentTime=manualPosition;
  trackInfo();
});
audio.addEventListener('timeupdate',displayTime);
audio.addEventListener('play',()=>{syncScene();trackInfo()});
audio.addEventListener('pause',playingState);
audio.addEventListener('ended',()=>{manualPosition=0;displayTime();playingState()});
audio.addEventListener('error',()=>{$('#play-error').hidden=false;playingState()});
range.oninput=()=>{
  seekDrag=true;
  manualPosition=Number(range.value);
  if(audio.readyState) audio.currentTime=manualPosition;
  displayTime();
};
range.onchange = range.onpointercancel = range.onblur = ()=>{seekDrag=false;displayTime();playingState()};
audio.addEventListener('seeked',playingState);
const sound=$('#sound');
function markMute(){
  $('use',sound).setAttribute('href',audio.muted?'#i-mute':'#i-volume');
  sound.classList.toggle('muted',audio.muted);
  sound.setAttribute('aria-label',audio.muted?translate('ミュート解除','Unmute'):translate('ミュート','Mute'));
}
audio.addEventListener('volumechange',markMute);
sound.addEventListener('click',()=>{audio.muted=!audio.muted;markMute()});
if('mediaSession' in navigator){
  for(const [event,action] of [['nexttrack',()=>moveTo(active+1,true)],['previoustrack',()=>moveTo(active-1,true)],['play',play],['pause',()=>audio.pause()]]){
    try{
      navigator.mediaSession.setActionHandler(event,()=>{
        const movie=$('#anime-watch[open] video');
        if(!movie){action();return}
        const after=$('#anime-watch[open] .after-song[data-after-active] .after-audio');
        if(after && event==='play'){if(after.paused)after.closest('.after-song').querySelector('.after-play').click();return}
        if(after && event==='pause'){after.pause();return}
        if(event==='pause')movie.pause();
        else if(event==='play')movie.play().catch(()=>{});
        else $('#anime-watch .short-next')?.click();
      });
    }catch{}
  }
}
function updateLayout(){pin();waveform();arrowState()}
window.addEventListener('pagehide',()=>audio.pause());
window.addEventListener('resize',updateLayout);
document.fonts?.ready.then(updateLayout);
function openSheet(dialog){
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
}
all('[data-queue]').forEach(btn=>btn.onclick=()=>{
  openSheet(queue);
  $('[data-choose="'+active+'"]').focus();
});
all('dialog').forEach(d=>{
  $('[data-close]',d).onclick=()=>d.close();
  d.addEventListener('click', e=>{
    if(e.target!==d)return;
    const r=d.getBoundingClientRect();
    if(e.clientX<r.left || e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)d.close();
  });
});
spotify?.addEventListener('toggle',()=>{
  const iframe=$('iframe',spotify);
  if(spotify.open){
    audio.pause();
    iframe.src=iframe.dataset.src;
  } else iframe.removeAttribute('src');
});
function viewVideo(i){
  audio.pause();
  if(spotify?.open)spotify.open=false;
  if(queue.open)queue.close();
  viewing=(i+tracks.length)%tracks.length;
  const name=getTitle(viewing);
  $('#watch-label').textContent=name;
  $('#external-video').href=watchUrl(viewing);
  const frame=document.createElement('iframe');
  frame.title='toMion — '+name;
  frame.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';
  frame.referrerPolicy='strict-origin-when-cross-origin';
  frame.allowFullscreen=true;
  frame.src='https://www.youtube-nocookie.com/embed/'+tracks[viewing].video+'?autoplay=1&playsinline=1&rel=0';
  $('.screen').replaceChildren(frame);
  openSheet(watch);
}
all('[data-watch]').forEach(a=>a.addEventListener('click',e=>{
  if(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button!==0) return;
  if(!/^https?:$/.test(location.protocol)||!window.HTMLDialogElement){
    audio.pause();if(queue.open)queue.close();return;
  }
  e.preventDefault();
  viewVideo(Number(a.dataset.watch));
}));
$('#watch-next').onclick=()=>viewVideo(viewing+1);
watch.addEventListener('close',()=>$('.screen').replaceChildren());
function switchLanguage(code) {
  lang=code;
  html.lang=code;
  all('[data-ja]').forEach(n=>n.setAttribute('aria-label',n.dataset[code]));
  all('[data-alt]').forEach(n=>{n.dataset.orig ||= n.alt;n.alt=code==='ja'?n.dataset.orig:n.dataset.alt});
  $('.lang').setAttribute('aria-pressed',String(code==='en'));
  const locale=code==='en'?'?lang=en':query.has('lang')?'?lang=ja':'';
  for(const a of all('.profile-link[data-member]')) a.href='members/'+a.dataset.member+'/'+locale;
  for(const a of all('.song-page')) {
    const path=a.getAttribute('href').split('?')[0];
    a.href=path+(locale|| (path.endsWith('/rolling-story-en/')?'?lang=ja':''));
  }
  document.title=translate('toMion（トミオン） | OFFICIAL SITE','toMion | Official Site');
  trackInfo();markMute();refreshCalendar();updateLayout();
}
const homeURL='https://tomion.netlify.app/';
const songPath=()=> 'listen/'+tracks[active].slug+'/';
function refreshSongPage(){
  const track=tracks[active];
  const title=getTitle(active);
  document.title=title+' | toMion';
  const art=$('#feature-art');
  const next=root+'images/'+track.key+'.webp';
  if(art.getAttribute('src')!==next)art.src=next;
  $('#feature-name').textContent=title;
  $('#feature-num').textContent=String(active+1).padStart(2,'0');
  $('.feature').dataset.key=track.key;
  const service=track.key==='rolling'||track.key==='space'?track.key:'artist';
  for(const line of all('[data-service]'))line.hidden=line.dataset.service!==service;
  if(html.dataset.track!==track.key){
    html.dataset.track=track.key;
    if(location.protocol==='https:' || location.protocol==='http:'){
      try{history.replaceState(null,'',root+songPath()+location.search+location.hash)}catch{}
    }
    $('link[rel="canonical"]').href=homeURL+songPath();
  }
}
const copyBtns=all('.copy-link');
function linkToSong(){return homeURL+songPath()+(lang==='en'?'?lang=en':tracks[active].key==='english'?'?lang=ja':'')}
function updateSongLinks(){
  for(const button of copyBtns){
    const field=$('input',button.parentElement);
    if(field.value!==linkToSong()){
      field.value=linkToSong();
      field.hidden=true;
      $('.copy-status',button.parentElement).textContent='';
    }
    button.setAttribute('aria-label',getTitle(active)+translate(' · 曲のURLをコピー',' · Copy song link'));
  }
}
copyBtns.forEach(button=>{
  let timer;
  const status=$('.copy-status',button.parentElement),field=$('input',button.parentElement);
  field.addEventListener('focus',()=>field.select());
  button.addEventListener('click',async()=>{
    const url=linkToSong();
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(url);
      if(url!==linkToSong())return;
      field.hidden=true;
      status.textContent=translate('コピーしました','Copied!');
      timer=setTimeout(()=>{status.textContent=''},2500);
    } catch {
      field.value=linkToSong();field.hidden=false;
      status.textContent=translate('下のURLをコピーしてください','Select and copy the link');
      field.focus();field.select();
    }
  });
});
let pref=html.dataset.track==='english'?'en':'ja';
try{const saved=localStorage.getItem('toMion-lang');if(['en','ja'].includes(saved))pref=saved}catch{}
const query=new URLSearchParams(location.search);
if(['en','ja'].includes(query.get('lang')))pref=query.get('lang');
$('.lang').onclick=()=>{
  switchLanguage(lang==='ja'?'en':'ja');
  try{localStorage.setItem('toMion-lang',lang)}catch{}
  if(query.has('lang')){
    query.set('lang',lang);
    try{history.replaceState(null,'','?'+query+location.hash)}catch{}
  }
};
if(!single){
  const preset=tracks.findIndex(t=>t.slug===query.get('track')||t.key===query.get('track'));
  if(preset>0)moveTo(preset,false);
}
switchLanguage(pref);
})();
