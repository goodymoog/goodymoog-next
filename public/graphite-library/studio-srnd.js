'use strict';
/* Srnd Snd digital releases. Visitors never publish or upload audio here. */
window.setupSrnd=function({state,el,btn,svg,ico,close,dialog,note,toast,task,end,failure,modified,render,go,sample,unique,showAlbum,pickFiles,addToCard}){
 const $=id=>document.getElementById(id),catalog=window.GraphiteCatalog,preview=!!document.documentElement.dataset.preview;
 const key='goodymoog.srnd-snd.v1', grid=$('releases'), q=$('query');
 const pinned=()=>{try{const list=JSON.parse(localStorage.getItem(key)||'[]');return new Set(Array.isArray(list)?list:[])}catch{return new Set()}};
 const pageSize=30,contactTitle='Contact Srnd Snd';
 let pins=pinned(),pageNumber=0;
  // Editorial suggestions drawn from Théo’s release notes on /music. Explicit tags win.
  const editorial = new Map([
    ['warp-drive', ['Dark', 'Introspective']],
    ['sickwiththeflow', ['Raw', 'Introspective', 'Electronic']],
    ['new-mexico-ii', ['Calm', 'Meditative']]
  ]);
  const values = items => [...new Set(items.filter(v => typeof v === 'string').map(v => v.trim()).filter(Boolean))];
  const soundsFor = a => values(Array.isArray(a.sounds) ? a.sounds : editorial.get(a.id) || []);
 function persist(next){
  try{if(next.size)localStorage.setItem(key,JSON.stringify([...next]));else localStorage.removeItem(key);pins=next;return true}
  catch{toast('Allow browser storage to save releases.');return false}
 }
 const code=a=>'SS '+String(catalog.indexOf(a)+1).padStart(3,'0');
 const trackCount=a=>a.tracks.length+(a.tracks.length===1?' track':' tracks');
 const available=a=>Array.isArray(a.audio)&&a.audio.length>0&&a.audio.length===a.tracks.length;
 function ordered(a){
  const used=new Set(),local=state.tracks.filter(t=>t.album===a.title&&t.artist===a.artist);
  return a.tracks.map((name,i)=>{
   const existing=(a.audio?.[i]&&state.tracks.find(t=>!used.has(t)&&t.signature==='srnd:'+a.audio[i]))
    ||local.find(t=>!used.has(t)&&t.title===name&&(!t.number||Number(t.number)===i+1));
   if(existing)used.add(existing);
   return existing
  })
 }
 const imported=a=>ordered(a).filter(Boolean);
 const complete=a=>a.tracks.length>0&&ordered(a).every(Boolean);
 const saved=()=>catalog.filter(a=>pins.has(a.id)&&!complete(a));
 function photo(a,thumbnail=false){
  const i=el('img');
  i.alt='';i.draggable=false;
  if(thumbnail&&catalog.length>6){i.loading='lazy';i.decoding='async'}
  i.src=a.cover;
  return i
 }
 function save(a,remove=false){
  const next=pinned();
  if(remove)next.delete(a.id);else next.add(a.id);
  if(!persist(next)){if(dialog.open)note('Could not save. Allow browser storage for this site.','error');return}
  const previous=document.activeElement;
  close();
  if(remove&&locationState().local){go('albums',null,locationState().libraryTerm);toast('Release removed from saved albums');return}
  render();
  if(previous?.dataset.album===a.id)
    [...grid.querySelectorAll('.ssSelect')].find(b=>b.dataset.album===a.id)?.focus({preventScroll:true});
  toast(remove?'Release removed from saved albums':'Saved cover and track list in Albums')
 }
 window.addEventListener('storage',e=>{if(e.key===key||e.key===null){pins=pinned();if(!dialog.open&&getPath()[0]!=='artists')render()}});
 const fold=text=>String(text).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase();
 const textIndex=new Map(catalog.map(a=>[a,fold([a.title,a.artist,a.genre,a.year,...soundsFor(a),...a.tracks].join(' '))]));
 const matches=(a,term)=>!term||textIndex.get(a).includes(fold(term));
 const types={artists:a=>[a.artist],genres:a=>[a.genre],sounds:soundsFor};
 const directories=new Map();
 const collator=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
 for(const [kind,getNames] of Object.entries(types)){
  const all=new Map();
  for(const a of catalog)for(const name of values(getNames(a))){
   if(!all.has(name))all.set(name,[]);
   all.get(name).push(a)
  }
  directories.set(kind,new Map([...all].sort(([a],[b])=>collator.compare(a,b))))
 }
 const getPath=()=>location.hash.slice(1).split('/');
 const selected=()=>catalog.find(a=>a.id===getPath()[1]);
 const locationState=()=>history.state?.discovery||{};
 const titleCase=s=>s[0].toUpperCase()+s.slice(1);
 function context(){
  let [page,kind,value]=getPath();
  if(page==='release')[page,kind,value]=(locationState().from||'').split('/');
  if(page!=='browse'||!directories.has(kind))return {kind:'releases',name:''};
  let name='';
  try{name=decodeURIComponent(value||'')}catch{}
  if(!directories.get(kind).has(name))name='';
  return {kind,name}
 }
 function results(){
  const {kind,name}=context(),term=fold(q.value.trim());
  return (name?directories.get(kind).get(name):catalog).filter(a=>matches(a,term))
 }
 function remember(n){
  history.replaceState({...history.state,discovery:{...locationState(),term:q.value,page:n}},'');
 }
 function route(fragment,info={}){
  const dest='/srnd-snd'+(preview?'/':'')+(fragment?'#'+fragment:'');
  const op=location.pathname+location.hash===dest?'replaceState':'pushState';
  history[op]({discovery:info},'',dest);
  go('srnd');
  const title=grid.querySelector('h1,h2')||$('srndHeading');
  title.tabIndex=-1;title.focus({preventScroll:true})
 }
 function details(a){
  const local=$('catalog').hidden;
  const info=local?{local:true,libraryTerm:$('localQuery').value}:getPath()[0]==='release'?locationState():{...locationState(),from:location.hash.slice(1)};
  route('release/'+a.id,info)
 }
 function returnLink(){
  const info=locationState(),{name}=context();
  if(info.local)return btn('My library',()=>go('albums',null,info.libraryTerm),'arrow','allReleases');
  const caption=name|| (info.term?'Search results':'All releases');
  return btn(caption,()=>route(info.from||'',{term:info.term,page:info.page,parent:info.parent}),'arrow','allReleases')
 }
 function index(){route('')}
 function by(field,name){
  const kind=field.toLowerCase()+'s';
  const parent=getPath()[0]==='browse'&&context().kind===kind&&!context().name?
   {term:q.value,page:pageNumber}:{};
  route('browse/'+kind+'/'+encodeURIComponent(name),{parent})
 }
 $('digital').onclick=index;
 const tabs=[...$('browseBy').querySelectorAll('[data-browse]')];
 for(const tab of tabs){
  tab.onclick=()=>{
   const k=tab.dataset.browse;
   route(k==='releases'?'':'browse/'+k);
   tab.focus({preventScroll:true})
  }
 }
 q.oninput=()=>{remember(0);draw()};
  function pagination(total){
  const pages=Math.ceil(total/pageSize),bar=el('div','paging');
  bar.setAttribute('role','navigation');bar.setAttribute('aria-label','Release pages');
  function change(number){
   if(number<0||number>=pages)return;
   remember(number);draw();
   const heading=$('releaseIndex');heading.tabIndex=-1;
   heading.focus({preventScroll:true});heading.scrollIntoView?.({block:'start'})
  }
  const prev=btn('Previous',()=>change(pageNumber-1),'arrow','pagePrev');
  const next=btn('Next',()=>change(pageNumber+1),'','pageNext');next.append(svg('arrow'));
  prev.disabled=pageNumber===0;next.disabled=pageNumber===pages-1;
  const label=el('label','jumpPage'),jump=el('select');
  jump.setAttribute('aria-label','Page');
  for(let i=0;i<pages;i++){
   const option=el('option','',String(i+1));option.value=String(i+1);jump.append(option)
  }
  jump.value=String(pageNumber+1);jump.onchange=()=>change(Number(jump.value)-1);
  label.append('Page ',jump,' of '+pages);
  bar.append(prev,label,next);return bar
 }

 function tile(a,local=false){
  const item=el('article','ssItem'),title=el('div','ssTitle');
  const inspect=btn('',()=>details(a),'','ssArt');
  inspect.setAttribute('aria-label','View '+a.title+' by '+a.artist);
  const jacket=el('span','ssCover');jacket.append(photo(a,true));inspect.append(jacket);
  const text=btn('',()=>details(a),'','ssName');
  text.title=[a.title,a.artist,a.genre,a.year].join(' · ');
  text.append(el('b','',a.title));
  const artist=btn(a.artist,()=>by('Artist',a.artist),'','ssArtist');
  artist.title='Browse '+a.artist;
  const meta=el('div','ssMeta');meta.append(artist);
  if(local)meta.append(el('span','',available(a)?'Not downloaded':'Track list only'));
  else if(a.genre){
   const genre=btn(a.genre,()=>by('Genre',a.genre),'','ssGenre');
   genre.title='Browse '+a.genre;meta.append(genre)
  }
  const action=complete(a)?ico('Open '+a.title+' in Albums','check',()=>showAlbum(imported(a)[0])):
   pins.has(a.id)?ico('Saved '+a.title+' · options','check',()=>details(a)):
   available(a)?ico('Add '+a.title+' to library','add',()=>details(a)):
   ico('Save '+a.title+' cover and track list to Albums','add',()=>save(a));
  action.classList.add('ssSelect');action.dataset.album=a.id;title.append(text,action);
  item.append(inspect,title,meta);return item
 }
 function renderSaved(term,alpha){
  const panel=$('catalogSaves'),list=saved().filter(a=>matches(a,term));
  panel.replaceChildren();panel.hidden=!list.length;
  if(!list.length)return;
  const board=$('results').querySelector('.grid')||el('div','ssGrid');
  for(const a of list)board.append(tile(a,true));
  if(alpha){
   const name=n=>n.querySelector('b').textContent;
   board.append(...[...board.children].sort((a,b)=>collator.compare(name(a),name(b))))
  }
  if(board.parentNode)panel.hidden=true;else panel.append(board)
 }
 function groupTile(kind,[name,list]){
  const button=btn('',()=>by(kind.slice(0,-1),name),'','groupEntry');
  button.dataset.group=name;
  const stack=el('span','sleeves');
  for(const a of list.slice(0,3))stack.append(photo(a,true));
  const caption=el('span','groupCaption');
  caption.append(el('b','',name),el('small','',list.length===1?'1 release':list.length+' releases'));
  button.append(stack,caption,svg('forward'));return button
 }
 function draw(){
  const [page]=getPath(),a=page==='release'?selected():null;
  const artist=page==='artists',home=!a&&!artist;
  const {kind,name}=context(),info=locationState();
  const directory=kind!=='releases'&&!name;
  if(home&&location.hash&&page!=='browse'&&location.pathname.split('/')[1]==='srnd-snd'&&page!=='from-player')
   history.replaceState(null,'',location.pathname+location.search);
  const subject=a?a.title:artist?'For artists':name||(directory?titleCase(kind):'');
  document.title=(subject?subject+' · ':'')+'Srnd Snd · Goodymoog';
  const inShelf=!!(a&&info.local);
  $('libraryLink').setAttribute('aria-pressed',String(inShelf));
  $('digital').setAttribute('aria-pressed',String(!artist&&!inShelf));
  $('artistsLink').setAttribute('aria-pressed',String(artist));
  $('catalog').querySelector('.catalogHeader').hidden=!home;
  if(q.value!==(info.term||''))q.value=info.term||'';
  grid.replaceChildren();
  if(artist){
   const section=el('article','artistPage'),intro=el('div');
   intro.append(el('h1','','For artists'),
    el('p','','Srnd Snd is the streaming service that powers Graphite.'),
    el('p','','Send us a private listening link and a few words about your release. We review each submission personally.'));
   const sheet=el('section','');sheet.id='sheet';section.append(intro,sheet);grid.append(section);
   return inquire()
  }
  if(a)return record(a);
  for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.browse===kind));
  q.placeholder=directory?'Search '+kind:'Search music';
  q.setAttribute('aria-label',name?'Search releases in '+name:directory?q.placeholder:'Search Srnd Snd');
  if(name){
   const row=el('div','selectedGroup');
   const back=btn(titleCase(kind),()=>route('browse/'+kind,info.parent||{}),'arrow');
   back.id='groupBack';
   row.append(back,el('h2','',name));grid.append(row)
  }
  const term=fold(q.value.trim());
  const entries=directory?[...directories.get(kind)].filter(([value])=>fold(value).includes(term)):results();
  const unit=directory?kind:'releases';
  pageNumber=Math.min(Math.max(0,Number(info.page)||0),Math.max(0,Math.ceil(entries.length/pageSize)-1));
  $('resultCount').textContent=entries.length+' '+(entries.length===1?unit.slice(0,-1):unit);
  if(!entries.length){
   const empty=el('div','nothing');
   empty.append(el('h2','',term?'No matching '+unit:'No '+unit+' yet'));
   if(term)empty.append(btn('Clear search',()=>{q.value='';q.oninput();q.focus()}));
   else if(directory)empty.append(btn('All releases',index));
   grid.append(empty);return
  }
  const board=el('div',directory?'directory':'ssGrid');
  const start=pageNumber*pageSize;
  for(const item of entries.slice(start,start+pageSize))board.append(directory?groupTile(kind,item):tile(item));
  grid.append(board);
  if(entries.length>pageSize)grid.append(pagination(entries.length))
 }
 function record(a){
  const page=el('article','recordPage'),cover=el('div','recordArt'),info=el('div','recordInfo');
  const image=photo(a);image.alt=a.title+' by '+a.artist;cover.append(image);
  const legend=el('div','recordLegend');
  legend.append(el('span','serial',code(a)+'   /   '+a.year));
  const source=locationState(),subset=source.local?saved().filter(x=>matches(x,(source.libraryTerm||'').trim())):results();
  const list=subset.includes(a)?subset:source.local?[a]:catalog;
  if(list.length>1){
    const next=list[(list.indexOf(a)+1)%list.length];
    const link=btn('Next release',()=>details(next),'','nextRecord');
    link.setAttribute('aria-label','Next release, '+next.title);link.title=next.title;link.append(svg('arrow'));legend.append(link)
  }
  cover.append(legend);
  const meta=el('div','recordBy');
  meta.append(btn(a.artist,()=>by('Artist',a.artist)),btn(a.genre,()=>by('Genre',a.genre)),el('span','',trackCount(a)));
  info.append(el('h1','',a.title),meta);
  const tracks=el('ol','ssTracks');
  for(const name of a.tracks)tracks.append(el('li','',name));
  info.append(tracks);
  const controls=el('div','recordActions');
  let hint='';
  if(complete(a)){
    controls.append(btn('Open in Albums',()=>showAlbum(imported(a)[0]),'grid','solid'),
      btn('Add to cartridge',()=>addToCard(imported(a)),'card'))
  }else{
    if(available(a)){
      controls.append(btn('Add album to library · Free',()=>download(a),'tray','solid'));
      hint='To keep the audio in this browser, choose Save on this device after downloading.'
    }else hint='Streaming isn’t available for this release yet.';
    if(pins.has(a.id)){
      if(!source.local)controls.append(btn('View saved albums',()=>go('albums'),'check',available(a)?'':'solid'));
      controls.append(btn('Remove saved release',()=>save(a,true)))
    }else controls.append(btn('Save cover and track list',()=>save(a),'add',available(a)?'':'solid'));
    const primary=source.local&&pins.has(a.id)&&!available(a);
    const importOwn=btn('Import your files',pickFiles,'folder',primary?'solid':'');
    if(primary)controls.prepend(importOwn);else controls.append(importOwn)
  }
  info.append(controls);if(hint)info.append(el('p','ssHint',hint));
  page.append(cover,info);grid.append(returnLink(),page);
  const tags=soundsFor(a);
  if(tags.length){
    const line=el('div','soundLine');line.append(el('span','','Sound'));
    for(const tag of tags)line.append(btn(tag,()=>by('Sound',tag)));
    cover.append(line)
  }
 }
 function openSheet(title){
  const area=$('sheet'),heading=el('h2','',title);
  heading.tabIndex=-1;area.replaceChildren(heading);heading.focus({preventScroll:true});
  if(title!==contactTitle&&window.innerWidth<=760&&heading.getBoundingClientRect().top>window.innerHeight*.54)heading.scrollIntoView?.({block:'start'})
 }
 function sheetNote(text){$('sheet').append(el('p','',text))}
 function closeSheet(){index()}
 function finishSheet(label,fn){$('sheet').append(btn(label,fn,'','sheetDone'))}
 // Published audio must live under this release's same-origin directory.
 async function download(a){
  if(!available(a)||!/^[a-z0-9-]+$/.test(a.id))return;
  const root='/graphite-library/releases/'+a.id+'/';
  if(![a.cover,...a.audio].every(p=>typeof p==='string' && p.startsWith(root)&&/^[\w-]+\.[a-z0-9]+$/i.test(p.slice(root.length))))
   return failure('Release unavailable','Check the album files with Srnd Snd.');
  const job=task('Adding '+a.title);
  try{
   let total=0;
   async function read(p){
    const response=await fetch(p,{signal:job.signal,credentials:'omit',redirect:'error',mode:'same-origin'});
    if(!response.ok)throw Error('Download failed');
    const b=await response.blob();total+=b.size;
    if(!b.size||total>105*1024*1024||/^(text\/|application\/(json|xml))/i.test(b.type))throw Error('Invalid media');
    return b
   }
   const art=await read(a.cover);
   if(!/^image\/(jpeg|png|webp|gif)$/i.test(art.type)||art.size>8388608)throw Error('Invalid cover');
   const pending=[],list=[],matches=ordered(a);
   for(let i=0;i<a.audio.length;i++){
    const path=a.audio[i],signature='srnd:'+path,old=matches[i];
    if(old){list.push(old);continue}
    if(!/\.(mp3|flac|wav|m4a|aac|ogg|oga|opus|aiff?)$/i.test(path))throw Error('Invalid path');
    const blob=await read(path);
    const file=new File([blob],path.split('/').pop(),{type:blob.type,lastModified:0});
    const t={id:unique(),file,signature,title:a.tracks[i],artist:a.artist,album:a.title,number:i+1,year:String(a.year),artwork:art,duration:null};
    pending.push(t);list.push(t);job.progress(i+1,a.audio.length,a.tracks[i])
   }
   if(job.signal.aborted)throw new DOMException('Canceled','AbortError');
   if(pending.length+state.tracks.length>2000)throw Error('Full');
   state.tracks.push(...pending);end();if(pending.length){modified();sample(pending)}
   showAlbum(list[0]);toast('Album ready · Choose Add to cartridge to copy it')
  }catch(e){
   if(e.name==='AbortError'){end();toast('Download canceled');return}
   failure('Album could not be added',e.message==='Full'?'Library holds up to 2,000 tracks.':'No tracks were added. Check your connection and try again.')
  }
 }
 function inquire(){
  openSheet(contactTitle);
  const form=el('form','inquiry');$('sheet').append(form);
  const add=(title,key,limit,kind='text',hint='')=>{
   const l=el('label','fieldLabel',title),i=el(kind==='textarea'?'textarea':'input');
   if(kind!=='textarea')i.type=kind;
   i.name=key;i.maxLength=limit;i.required=key!=='note';i.placeholder=hint;
   i.autocomplete=kind==='email'?'email':key==='name'?'name':'off';
   i.oninput=()=>i.setCustomValidity('');l.append(i);form.append(l);return i
  };
  add('Artist or band','artist',80);
  add('Email','email',254,'email');
  add('Release title','release',120);
  add('Listening link','link',500,'url','https://…');
  add('Message (optional)','note',600,'textarea','About the release, timing or pricing');
  const trap=el('input');trap.type='text';trap.hidden=true;trap.name='website';trap.autocomplete='off';trap.tabIndex=-1;form.append(trap);
  const hint=el('p','',preview?'Private preview. You can review the form here. Nothing will be sent.':'Your details go to Srnd Snd through Goodymoog’s contact service, Basin.');
  const row=el('div','tail'),submit=el('button','solid',preview?'Preview message':'Send to Srnd Snd');
  submit.type='submit';row.append(btn('Cancel',closeSheet),submit);
  const alert=el('p','error');alert.setAttribute('role','alert');alert.hidden=true;
  form.append(hint,alert,row);
  form.onsubmit=async e=>{
   e.preventDefault();
   for(const i of form.elements){
    if(!i.required)continue;
    if(!i.value.trim())return reject(i,'Please fill in this field.');
    if(i.name==='link'){
      let u;try{u=new URL(i.value)}catch{}
      if(!u||u.protocol!=='https:'||u.username||u.password)return reject(i,'Use an HTTPS link without login details.')
    }
   }
   function reject(i,text){i.setCustomValidity(text);i.reportValidity()}
   const data=Object.fromEntries(new FormData(form));
   data.kind='artist';
   if(preview){
    openSheet('Message preview',true);
    sheetNote('To Srnd Snd');
    const message=el('div','reviewText',[data.artist,data.email,data.release,data.link,data.note].filter(Boolean).join('\n'));
    $('sheet').append(message);sheetNote('Private preview only. Nothing was sent or published.');
    const again=btn('Edit',()=>{openSheet(contactTitle);$('sheet').append(form)});
    const actions=el('div','tail');actions.append(again,btn('Done',closeSheet,'','solid'));$('sheet').append(actions);return
   }
   if(submit.disabled)return;
   const previous=submit.textContent;
   submit.disabled=true;submit.textContent='Sending…';alert.hidden=true;
   try{
    const r=await fetch('/api/artist-inquiry',{method:'POST',mode:'same-origin',credentials:'omit',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(18000)});
    const response=await r.json();
    if(!r.ok||response.ok!==true){
     if([400,413,429].includes(r.status)&&response.error){alert.hidden=false;alert.textContent=response.error;return}
     throw Error('Delivery unknown')
    }
    if(!form.isConnected)return;
    openSheet('Message sent');
    sheetNote('Srnd Snd received your submission. Your listening link stays private.');
    finishSheet('Done',closeSheet,'')
   }catch{
    alert.hidden=false;alert.textContent='Delivery could not be confirmed. Keep your message and try again later.'
   }finally{submit.disabled=false;submit.textContent=previous}
  }
 }
 const pitch=()=>{if(!document.body.classList.contains('inCatalog')||getPath()[0]!=='artists')route('artists')};
 $('artistsLink').onclick=pitch;
 return {saved,render:draw,renderSaved,hasPins:()=>pins.size>0,clear:()=>persist(new Set())}
};
