(() => {
'use strict';
const root=document.documentElement;
const $=(selector, scope=document)=>scope.querySelector(selector);
const all=(selector, scope=document)=>Array.from(scope.querySelectorAll(selector));
const mode=$('.lang');
const query=new URLSearchParams(location.search);
let lang='ja';
try{if(localStorage.getItem('toMion-lang')==='en')lang='en'}catch{}
if(['en','ja'].includes(query.get('lang')))lang=query.get('lang');
const text=(ja,en)=>lang==='en'?en:ja;
const clock=sec=>'0:'+String(Math.floor(Math.min(25,Math.max(0,sec)))).padStart(2,'0');
const players=all('.cut');
const refresh=[];
const audioList=all('.cut-player audio');
const pauseOthers=except=>audioList.forEach(a=>{if(a!==except && !a.paused)a.pause()});
for(const cut of players){
  const audio=$('audio',cut),play=$('.cut-play',cut),jump=$('.cue',cut);
  const error=$('.cut-error',cut), scrub=$('input',cut);
  const graphic=$('.cut-range',cut), timer=$('.playtime b',cut);
  const title=()=>text(cut.dataset.titleJa,cut.dataset.titleEn);
  let userTime=0,latest=0;
  const now=()=>audio.ended?25:audio.readyState?audio.currentTime:userTime;
  function advance(){
    const sec=now();
    timer.textContent=clock(sec);
    scrub.value=sec;
    const label=clock(sec)+' / 0:25';
    if(scrub.getAttribute('aria-valuetext')!==label)scrub.setAttribute('aria-valuetext',label);
    graphic.style.setProperty('--heard',Math.min(100,sec*4)+'%');
  }
  function update(){
    const playing=!audio.paused && !audio.ended && !audio.error;
    cut.classList.toggle('is-playing',playing);
    cut.classList.toggle('is-done',audio.ended);
    const caption=playing?text('一時停止','Pause'):now()>=25?text('もう一度聴く','Play again'):
      now()>0?text('続きを聴く','Resume'):text('25秒聴く','Play 25s');
    play.setAttribute('aria-label',title()+' · '+caption);
    play.title=caption;
    if(playing && 'mediaSession' in navigator && 'MediaMetadata' in window){
      try{navigator.mediaSession.metadata=new MediaMetadata({title:title(),artist:'toMion',artwork:[{src:$('img',cut).src,type:'image/webp'}]})}catch{}
    }
    advance();
  }
  refresh.push(update);
  function seek(sec){
    userTime=sec;
    if(audio.readyState)audio.currentTime=sec;
    advance();
  }
  function start(from){
    pauseOthers(audio);
    const stamp=++latest;
    error.hidden=true;
    if(!audio.hasAttribute('src') || audio.error)audio.src=audio.dataset.src;
    if(from!==undefined)seek(from);
    else if(now()>=25)seek(0);
    audio.play().catch(e=>{
      if(e.name==='AbortError'||stamp!==latest)return;
      error.hidden=false;
      update();
    });
  }
  play.addEventListener('click',()=>audio.paused?start():audio.pause());
  jump.addEventListener('click',()=>start(Number(cut.dataset.start)));
  scrub.addEventListener('input',()=>{seek(Number(scrub.value));update()});
  audio.addEventListener('loadedmetadata',()=>{
    if(userTime>0)audio.currentTime=userTime;
    update();
  });
  audio.addEventListener('play',()=>{pauseOthers(audio);update()});
  audio.addEventListener('timeupdate',advance);
  for(const name of ['seeked','pause','ended'])audio.addEventListener(name,update);
  audio.addEventListener('error',()=>{error.hidden=false;update()});
}
function language(){
  root.lang=lang;
  mode.setAttribute('aria-pressed',String(lang==='en'));
  for(const el of all('[data-ja]'))el.setAttribute('aria-label',el.dataset[lang]);
  for(const img of all('img[data-alt]')){
    img.dataset.original ||= img.alt;
    img.alt=text(img.dataset.original,img.dataset.alt);
  }
  for(const link of all('a[data-locale]')){
    link.dataset.route ||= link.getAttribute('href');
    const [path,fragment]=link.dataset.route.split('#');
    const search=text(query.has('lang')?'?lang=ja':'','?lang=en');
    link.setAttribute('href',path+search+(fragment?'#'+fragment:''));
  }
  refresh.forEach(render=>render());
}
mode.addEventListener('click',()=>{
  lang=lang==='ja'?'en':'ja';
  try{localStorage.setItem('toMion-lang',lang)}catch{}
  if(query.has('lang')){
    query.set('lang',lang);
    try{history.replaceState(history.state,'','?'+query+location.hash)}catch{}
  }
  language();
});
language();
for(const a of all('a:not([href^="#"])'))a.addEventListener('click',()=>pauseOthers());
window.addEventListener('pagehide',()=>pauseOthers());
})();
