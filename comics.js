(() => {
'use strict';
const $=(selector,base=document)=>base.querySelector(selector);
const many=(selector,base=document)=>Array.from(base.querySelectorAll(selector));
const html=document.documentElement;
const lang=()=>html.lang==='en'?'en':'ja';
const mode=(ja,en)=>lang()==='ja'?ja:en;
const book=document.body.classList.contains('comics-site');
const dialog=$('#comic-reader');
const matchRoute=()=>location.hash.match(/^#comic-(E\d{2})$/)?.[1];
const simple=e=>!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&e.button===0;
const query=new URLSearchParams(location.search);
const today=()=>new Date(Date.now()+32400000).toISOString().slice(0,10);
function pendingNotices(){
  for(const story of many('[data-through]')){
    const notice=$('.tba',story);
    const finished=story.dataset.through<today();
    if(notice)notice.hidden=finished;
    const listing=$('.back-list',story);
    if(listing){
      const selected=listing.hash.endsWith('-other')?'-other':'';
      const dest=(finished?'#past':'#live')+selected;
      if(listing.hash!==dest)listing.hash=dest;
    }
  }
}
function translateReader(base){
  for(const el of many('[data-ja]',base))el.setAttribute('aria-label',el.dataset[lang()]);
  for(const el of many('img[data-alt]',base)){
    el.dataset.altJa ||= el.alt;el.alt=mode(el.dataset.altJa,el.dataset.alt);
  }
  for(const anchor of many('a[data-local-lang],a[data-read]',base)){
    const initial=anchor.dataset.plain ||= anchor.getAttribute('href');
    const [name,hash]=initial.split('#');
    anchor.setAttribute('href',name+(lang()==='en'?'?lang=en':query.has('lang')?'?lang=ja':'')+(hash?'#'+hash:''));
  }
  pendingNotices();
}
if(book){
  const language=$('.lang');
  let pref='ja';
  try{if(localStorage.getItem('toMion-lang')==='en')pref='en'}catch{}
  if(['ja','en'].includes(query.get('lang')))pref=query.get('lang');
  const jpTitle=document.title;
  const apply=value=>{
    html.lang=value;
    language.setAttribute('aria-pressed',String(value==='en'));
    translateReader(document);
    const name=$('h1 [data-l="en"]')?.textContent;
    document.title=mode(jpTitle,(name||$('h1').textContent)+' | toMion Comics');
    for(const strip of many('.comic-story')){
      const transcript=$('.transcript',strip);
      if(transcript)transcript.open=value==='en';
      const status=$('.share-result',strip);
      if(status)status.textContent='';
      $('.copy-manually',strip).hidden=true;
    }
  };
  apply(pref);
  language.addEventListener('click',()=>{
    apply(mode('en','ja'));
    try{localStorage.setItem('toMion-lang',lang())}catch{}
    if(query.has('lang')){
      query.set('lang',lang());
      try{history.replaceState(history.state,'','?'+query+location.hash)}catch{}
    }
  });
}else{
  translateReader(document);
  new MutationObserver(()=>translateReader(document)).observe(html,{attributes:true,attributeFilter:['lang']});
}
document.addEventListener('visibilitychange',pendingNotices);
window.addEventListener('pageshow',pendingNotices);
function midnight(){
  pendingNotices();
  setTimeout(midnight,86400000-((Date.now()+32400000)%86400000)+120);
}
midnight();
function describeZoom(article,large){
  const art=$('.sheet-image',article);
  art.dataset.ja=large?'4コマを元のサイズに戻す':'4コマを拡大';
  art.dataset.en=large?'Fit comic to page':'Zoom in on comic';
  art.setAttribute('aria-label',art.dataset[lang()]);
  art.setAttribute('aria-pressed',String(large));
}
const resetZoom=article=>{
  describeZoom(article,false);
  article.classList.remove('enlarged');
  $('.scale-comic',article).setAttribute('aria-pressed','false');
  $('img',$('.strip-media',article)).parentElement.scrollLeft=0;
  if(dialog)dialog.classList.remove('reading-large');
};
function bindStory(el){
  const zoom=$('.scale-comic',el),art=$('.sheet-image',el);
  art.setAttribute('role','button');
  describeZoom(el,false);
  const changeZoom=()=>{
    if(el.classList.contains('enlarged')){
      resetZoom(el);
      if(dialog?.open)dialog.scrollTop=0;
      else el.scrollIntoView({block:'start',behavior:'instant'});
      return;
    }
    el.classList.add('enlarged');
    describeZoom(el,true);
    zoom.setAttribute('aria-pressed','true');
    if(dialog)dialog.classList.add('reading-large');
    art.scrollLeft=0;
    if(dialog?.open)dialog.scrollTop=0;
    else el.scrollIntoView({block:'start',behavior:'instant'});
  };
  zoom.addEventListener('click',changeZoom);
  art.addEventListener('keydown',ev=>{
    if(ev.key===' '&&!ev.altKey&&!ev.ctrlKey&&!ev.metaKey&&!ev.shiftKey){ev.preventDefault();changeZoom()}
  });
  art.addEventListener('click',e=>{if(simple(e)){e.preventDefault();changeZoom()}});
  let timer;
  const copy=$('.copy-comic',el),status=$('.share-result',el),manual=$('.copy-manually',el);
  manual.onfocus=()=>manual.select();
  copy.addEventListener('click',async()=>{
    const value=el.dataset.permalink+(lang()==='en'?'?lang=en':'');
    clearTimeout(timer);
    manual.hidden=true;
    try{
      await navigator.clipboard.writeText(value);
      status.textContent=mode('リンクをコピーしました','Link copied');
      timer=setTimeout(()=>{status.textContent=''},2300);
    }catch{
      status.textContent=mode('下のURLをコピーしてください','Select and copy this link');
      manual.hidden=false;manual.value=value;manual.focus();manual.select();
    }
  });
}
if(book){
  const article=$('.comic-story');
  if(article){
    bindStory(article);
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&article.classList.contains('enlarged'))resetZoom(article);
    });
  }
}
if(!dialog||!dialog.showModal)return;
const holder=$('.reader-holder',dialog);
let goBackTo='';
function loadIssue(key,method,focusStep){
  const tpl=$('#strip-'+key);
  if(!tpl)return;
  const fragment=tpl.content.cloneNode(true);
  holder.replaceChildren(fragment);
  const el=$('.comic-story',holder);
  const panelTitle=$('.strip-title',el);
  $('#reader-title').textContent=$('[data-l="'+lang()+'"]',panelTitle)?.textContent||panelTitle.textContent;
  dialog.classList.remove('reading-large');
  $('.transcript',el).open=lang()==='en';
  translateReader(dialog);
  bindStory(el);
  if(method){
    // A pasted #comic-… URL has no listing behind it. Only step back to an entry we pushed.
    const openedFromList=method==='pushState'||history.state?.openedFromList===true;
    try{history[method]({reader:key,openedFromList},'','#comic-'+key)}catch{}
  }
  if(!dialog.open)dialog.showModal();
  const control=focusStep!==undefined?many('[data-step]',el)[focusStep]:$('[data-close]',dialog);
  control.focus({preventScroll:true});
  dialog.scrollTop=0;
}
for(const open of many('a[data-read]')){
  open.setAttribute('aria-haspopup','dialog');
  open.addEventListener('click',ev=>{
    if(!simple(ev))return;
    ev.preventDefault();
    loadIssue(open.dataset.read,'pushState');
  });
}
dialog.addEventListener('click',ev=>{
  const step=ev.target.closest('a[data-step]'),back=ev.target.closest('a.back-list');
  if(!simple(ev))return;
  if(step){
    ev.preventDefault();
    loadIssue(step.dataset.step,'replaceState',many('[data-step]',holder).indexOf(step));
  }else if(back){
    ev.preventDefault();goBackTo=back.hash;dialog.close();
  }
});
dialog.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.target.closest('input')||$('.enlarged',holder))return;
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault();
    const i=e.key==='ArrowLeft'?0:1;
    loadIssue(many('[data-step]',holder)[i].dataset.step,'replaceState',i);
  }
});
function jumpToEvent(){
  const hash=goBackTo;
  goBackTo='';
  if(!hash)return;
  const tab=hash.endsWith('-other')?'other':'tomion';
  const destination=$('[data-tab="'+tab+'"]');
  destination.click();
  destination.focus({preventScroll:true});
  let target=$('#live');
  if(hash.startsWith('#past')){
    const archive=$(hash).parentElement;
    archive.open=true;
    target=archive;
    try{history.replaceState(null,'',hash)}catch{}
    $('summary',archive).focus({preventScroll:true});
  }
  target.scrollIntoView({block:'start',behavior:'instant'});
}
dialog.addEventListener('close',()=>{
  holder.replaceChildren();
  dialog.classList.remove('reading-large');
  if(matchRoute()&&history.state?.openedFromList===true){history.back();return}
  if(matchRoute()){
    const item=$('a[data-read="'+matchRoute()+'"]');
    const selected=item?.closest('[data-group]')?.dataset.group==='other'?'-other':'';
    goBackTo=goBackTo||((item?.closest('.past')?'#past':'#live')+selected);
  }
  jumpToEvent();
});
function syncHistory(){
  const key=matchRoute();
  if(key&&$('#strip-'+key)){
    if(!dialog.open||!$('[data-issue="'+key+'"]',holder))loadIssue(key);
  }else if(dialog.open)dialog.close();
  else if(goBackTo)requestAnimationFrame(jumpToEvent);
}
window.addEventListener('popstate',syncHistory);
window.addEventListener('hashchange',syncHistory);
syncHistory();
})();
