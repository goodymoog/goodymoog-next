/* Goodymoog Library. All file processing is in this tab. */
(() => {
'use strict';
const $=id=>document.getElementById(id);
const requestAnimationFrameSafe=window.requestAnimationFrame?.bind(window)||queueMicrotask;
const audio=$('audio'), modal=$('dialog'), body=$('dialogBody'), content=$('content');
let host;
try{host=window.parent.graphiteMusic}catch{}
let playerRunning=false;
const active=()=>host?playerRunning:!audio.paused;
function layout(){
 if(!host)return;
 const height=$('workspace').getBoundingClientRect().height;
 if(!height)return;
 let desired=height;
 if(tracks.length&&!modal.open){
   const end=content.lastElementChild;
   const items=end?end.getBoundingClientRect().bottom-content.getBoundingClientRect().top+content.scrollTop+15:0;
   desired=height-content.offsetHeight+items;
 }
 host.layout(!!tracks.length,modal.open,desired)
}
function syncPlayer(preferred=null){if(host)host.mount(tracks,url,preferred)}
$('exit').onclick=()=>host?.close();
const supported=/\.(mp3|wav|flac|m4a|aac|ogg|oga|opus|aif|aiff)$/i;
const txt=(value,fallback='')=>typeof value==='string'?value.replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,160)||fallback:fallback;
const clock=t=>Number.isFinite(t)?Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'):'–:––';
const count=(n,s='track')=>n+' '+s+(n===1?'':'s');
const size=n=>n>=1073741824?(n/1073741824).toFixed(2)+' GB':n>=1048576?(n/1048576).toFixed(1)+' MB':Math.ceil(n/1024)+' KB';
const total=items=>items.reduce((s,t)=>s+t.file.size,0);
const listName=c=>c.name;
const compare=(a,b)=>a.localeCompare(b,undefined,{numeric:true,sensitivity:'base'});
const albums=()=>[...new Set(tracks.map(t=>t.album))].sort(compare);
const albumSongs=name=>tracks.filter(t=>t.album===name).sort((a,b)=>(a.number||9999)-(b.number||9999)||compare(a.file.name,b.file.name));
let tracks=[],lists=[],current=null,queue=[],view='tracks',detail=null,noticeTimer,working=false,dirty=false;
let durationTasks=[],running=0;
const urls=new Map();
function url(blob){if(!urls.has(blob)) urls.set(blob,URL.createObjectURL(blob));return urls.get(blob)}
function release(){
 const used=new Set(tracks.flatMap(t=>[t.file,t.artwork]));
 for(const [b,u] of urls)if(!used.has(b)){URL.revokeObjectURL(u);urls.delete(b)}
}
function el(tag,cl='',text){const n=document.createElement(tag);if(cl)n.className=cl;if(text!==undefined)n.textContent=text;return n}
function symbol(n){const node=document.createElementNS('http://www.w3.org/2000/svg','svg'),use=document.createElementNS(node.namespaceURI,'use');use.setAttribute('href','#i-'+n);node.setAttribute('aria-hidden','true');node.append(use);return node}
function button(t,fn,cl='',i){
 const b=el('button',cl);b.type='button';if(i)b.append(symbol(i));if(t)b.append(document.createTextNode(t));b.onclick=fn;return b;
}
function icon(i,label,fn){const b=button('',fn,'icon',i);b.title=label;b.setAttribute('aria-label',label);return b}
function notify(s){clearTimeout(noticeTimer);$('toast').textContent=s;$('toast').hidden=false;noticeTimer=setTimeout(()=>$('toast').hidden=true,4250)}
function show(title){
 $('dialogTitle').textContent=title;body.replaceChildren();$('close').hidden=false;$('toast').hidden=true;
 if(!modal.open)modal.showModal();modal.scrollTop=0;layout();
}
function done(){modal.close();layout()}
modal.addEventListener('close',layout);
function note(s){const p=el('p','',s);body.append(p);return p}
function act(t,fn,i,cls=''){const b=button(t,fn,'action '+cls,i);body.append(b);return b}
function twins(...buttons){const d=el('div','twins');d.append(...buttons);body.append(d)}
function confirmAction(title,text,label,fn){show(title);note(text);twins(button('Cancel',done,'pill'),button(label,()=>{done();fn()},'pill black'))}
$('close').onclick=done;
modal.oncancel=e=>{if(working)e.preventDefault()};
modal.onclick=e=>{if(e.target!==modal||working)return;const b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)done()};
window.addEventListener('beforeunload',e=>{if(dirty||working){e.preventDefault();e.returnValue=''}});
function cover(box,art){
 box.replaceChildren();
 if(art){const img=el('img');img.src=url(art);img.alt='';img.loading='lazy';img.onerror=()=>{if(img.parentElement===box)img.replaceWith(symbol('song'))};box.append(img)}
 else box.append(symbol('song'));
}
function preview(){syncPlayer();playerState()}
function playerState(){
 const isPlaying=current&&active();
 const transport=$('toggle');
 if(transport){transport.replaceChildren(symbol(isPlaying?'pause':'play'));transport.title=isPlaying?'Pause':'Play';transport.setAttribute('aria-label',transport.title)}
 for(const row of content.querySelectorAll('.row')){
  if(!row.track)continue;
  const active=row.track===current;row.classList.toggle('current',active);
  const playing=active&&isPlaying;
  row.querySelector('.playicon').replaceChildren(symbol(playing?'pause':'play'));
  row.querySelector('.line').setAttribute('aria-label',(playing?'Pause ':'Play ')+row.track.title);
 }
}
function select(t,play=false){
 current=t||null;
 if(host){
   if(!current)syncPlayer();
   else if(play)host.play(t,true,view==='collections'&&detail?queue:null);
   else syncPlayer(t);
   playerState();return
 }
 audio.pause();
 if(t){audio.src=url(t.file);audio.load()}else{audio.removeAttribute('src');audio.load()}
 playerState();if(play&&t)toggle();
}
function toggle(){
 if(!current){if(tracks.length)select(tracks[0],true);return}
 if(host)return host.play(current,!active());
 if(!audio.paused)audio.pause();
 else audio.play().catch(()=>notify('This browser cannot preview this track. You can still transfer the original.'))
}
audio.onpause=audio.onplay=playerState;
audio.onended=()=>{const i=queue.indexOf(current)+1;if(i&&i<queue.length)select(queue[i],true)};
document.addEventListener('keydown',e=>{
 if(modal.open)return;
 if(e.key==='Escape'){e.preventDefault();if(!$('searchBar').hidden)$('closeSearch').click();else host?.close()}
 if(e.code==='Space'&&e.target===document.body&&current){e.preventDefault();toggle()}
});
function getLengths(){
 while(running<3&&durationTasks.length){
  const t=durationTasks.shift();if(!tracks.includes(t))continue;
  running++;
  const test=new Audio();test.preload='metadata';
  let finished=false;
  const stop=()=>{if(finished)return;finished=true;clearTimeout(id);
    if(Number.isFinite(test.duration)){t.duration=test.duration;host?.duration(t)}
    if(t.lengthNode)t.lengthNode.textContent=clock(t.duration);
    test.onerror=test.onloadedmetadata=null;test.removeAttribute('src');test.load();running--;getLengths()};
  const id=setTimeout(stop,5000);test.onerror=test.onloadedmetadata=stop;test.src=url(t.file);
 }
}
function empty(title,desc,label,fn,ico){
 const box=el('div','empty');box.append(symbol(ico),el('h2','',title));if(desc)box.append(el('span','',desc));
 if(label)box.append(button(label,fn,'pill black','add'));content.append(box);
}
function searchOff(){ $('search').value='';$('searchBar').hidden=true; }
function go(w,sub=null){view=w;detail=sub;searchOff();content.scrollTop=0;render()}
function render(){
 const term=$('search').value.trim().toLowerCase(),loaded=tracks.length>0;
 const landing=!loaded;
 $('actions').hidden=!loaded;$('searchBtn').hidden=!loaded;$('start').hidden=!landing;
 $('summary').hidden=!loaded;content.hidden=landing;
 document.body.classList.toggle('filled',loaded);
 $('heading').textContent=loaded?'Music':'Add music';$('add').hidden=$('send').hidden=!loaded;
 requestAnimationFrameSafe(layout);
 document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));
 const transport=icon(active()?'pause':'play',active()?'Pause':'Play',toggle);transport.id='toggle';
 $('summary').replaceChildren(transport,el('span','',count(tracks.length)+' · '+size(total(tracks))),button('Clear session',clearSession),icon('grid','Open library',studioMenu),icon('guide','Help',guide));
 content.replaceChildren();
 if(landing)return;
 const match=s=>s.toLowerCase().includes(term);
 if(view==='albums'&&detail===null){
  const grid=el('div','grid');
  for(const album of albums()){
   const items=albumSongs(album);
   if(!match(album)&&!items.some(t=>match(t.artist)))continue;
   const b=button('',()=>go(view,album)),art=el('span','art');
   cover(art,items.find(t=>t.artwork)?.artwork);
   b.append(art,el('b','',album),el('small','',count(items.length)));grid.append(b);
  }
  if(!grid.children.length)return empty('No matching albums',null,null,null,'search');
  content.append(grid);return
 }
 if(view==='collections'&&!detail){
  if(!lists.length)return empty('Create a collection','Choose tracks and set their playing order.','New collection',()=>editList(),'list');
  const bar=el('div','sub');bar.append(el('span','',count(lists.length,'collection')),button('New collection',()=>editList(),'plain','add'));content.append(bar);
  for(const l of lists.filter(x=>match(x.name))){
   const row=el('div','row'),b=button('',()=>go(view,l),'line'),a=el('span','art'),col=el('span','column');
   cover(a,l.items[0]?.artwork);col.append(el('b','',l.name),el('small','',count(l.items.length)));b.append(a,col);row.append(b,icon('more','Edit '+l.name,()=>editList(l)));content.append(row);
  }
  if(content.children.length===1)empty('No matching collections',null,null,null,'search');return
 }
 const collection=view==='collections'?detail:null;
 let items=collection?collection.items:view==='albums'?albumSongs(detail):tracks;
 if(detail){
  const bar=el('div','sub'),back=button(collection?collection.name:detail,()=>go(view),'','back');
  back.style.overflowWrap='anywhere';bar.append(back);
  const controls=el('div','headtools');
  if(items.length)controls.append(button('Play',()=>{queue=items.slice();select(queue[0],true)},'plain','play'));
  controls.append(button(collection?'Edit':'Artwork',()=>collection?editList(collection):chooseArtwork(items),'plain'));
  bar.append(controls);content.append(bar);
 }
 const visible=items.filter(t=>match([t.title,t.artist,t.album,t.file.name].join(' ')));
 if(!visible.length){
  if(term)return empty('No matching tracks',null,null,null,'search');
  return empty('No tracks yet',null,loaded?'Choose tracks':'Add music',()=>loaded?editList(collection):$('files').click(),'song');
 }
 const fragment=document.createDocumentFragment();
 visible.forEach((t,index)=>{
  const r=el('div','row'),b=button('',()=>{
   queue=visible.slice();
   if(t===current&&active())toggle();else select(t,true)
  },'line');
  r.track=t;const a=el('span','art'),col=el('span','column');cover(a,t.artwork);
  a.append(el('span','playicon'));col.append(el('b','',t.title),el('small','',[t.artist,t.album].filter(Boolean).join(' · ')));
  t.lengthNode=el('span','length',clock(t.duration));
  b.append(a,col);r.append(b,t.lengthNode);
  if(collection&&!term){
   const ctrl=el('span','ctrl');
   for(const n of [-1,1]){
    const k=index+n,move=icon('back','Move '+t.title+(n<0?' up':' down'),()=>{
     [items[index],items[k]]=[items[k],items[index]];dirty=true;
     if(queue.includes(t))queue=items.slice();render()
    });
    move.disabled=k<0||k>=items.length;move.firstChild.style.transform='rotate('+(n<0?90:-90)+'deg)';ctrl.append(move)
   }
   r.append(ctrl)
  }
  r.append(icon('more','Options for '+t.title,()=>trackMenu(t,collection)));fragment.append(r)
 });
 content.append(fragment);playerState()
}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>go(b.dataset.view));
$('searchBtn').onclick=()=>{$('searchBar').hidden=false;$('search').focus();layout()};
$('search').oninput=render;$('closeSearch').onclick=()=>{searchOff();render()};
$('search').onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();$('closeSearch').click()}};
function clearSession(){
 confirmAction('Clear this session?','This removes the tracks and collections from this tab. Your original files and any exported copies are untouched.','Clear session',()=>{
  tracks=[];lists=[];queue=[];durationTasks=[];select(null);release();dirty=false;go('tracks')
 })
}
function remove(t){
 tracks=tracks.filter(x=>x!==t);for(const l of lists)l.items=l.items.filter(x=>x!==t);
 queue=queue.filter(x=>x!==t);if(current===t)select(queue[0]||tracks[0]);else syncPlayer();release();
 if(view==='albums'&&detail&&!albumSongs(detail).length)detail=null;
 dirty=!!(tracks.length||lists.length);go(view,detail);
}
function field(label,value,limit=100){
 const l=el('label','',label),i=el('input');i.value=value;i.maxLength=limit;l.append(i);body.append(l);return i
}
function editList(list,firstTrack){
 show(list?'Edit collection':'New collection');
 const name=field('Name',list?.name||'',72);name.placeholder='Collection name';
 const selected=new Set(list?.items||[]);if(firstTrack)selected.add(firstTrack);
 if(tracks.length){
  const picker=el('div','chooser');
  for(const t of tracks){
   const row=el('label','option'),box=el('input');box.type='checkbox';box.checked=selected.has(t);
   box.onchange=()=>box.checked?selected.add(t):selected.delete(t);
   const col=el('span','column');col.append(el('b','',t.title),el('small','',t.artist||t.album));row.append(box,col);picker.append(row)
  }
  body.append(picker)
 }else note('You can add tracks after you import your music.');
 const save=()=>{
  const n=txt(name.value);
  if(!n||lists.some(x=>x!==list&&x.name.toLowerCase()===n.toLowerCase())){name.setCustomValidity('Choose a unique name.');name.reportValidity();return}
  const l=list||{};l.name=n;l.items=[...selected];if(!list)lists.push(l);
  dirty=true;done();go('collections',l)
 };
 name.oninput=()=>name.setCustomValidity('');name.onkeydown=e=>{if(e.key==='Enter')save()};
 if(list)act('Delete collection',()=>confirmAction('Delete collection?','Your tracks will stay in the library.','Delete',()=>{
  lists=lists.filter(c=>c!==list);dirty=true;go('collections')
 }),null,'red');
 twins(button('Cancel',done,'pill'),button('Save collection',save,'pill black'));name.focus()
}
function addTo(t){
 show('Add to collection');note(t.title);
 for(const l of lists){const added=l.items.includes(t);const b=act(l.name,()=>{l.items.push(t);dirty=true;done();render();notify('Added to '+l.name)},added?'check':'add');b.disabled=added}
 act('New collection',()=>editList(null,t),'list')
}
function chooseArtwork(items){
 const file=el('input');file.type='file';file.accept='image/jpeg,image/png,image/webp';
 file.onchange=async()=>{
  const b=file.files[0];if(!b)return;
  const error=()=>{show('Choose a different image');note('Use a JPEG, PNG or WebP up to 8 MB.');twins(button('Try again',()=>chooseArtwork(items),'pill black'))};
  if(!/^image\/(png|jpeg|webp)$/.test(b.type)||b.size>8*1024*1024)return error();
  const previewURL=URL.createObjectURL(b);
  try{const img=new Image();img.src=previewURL;await img.decode()}catch{return error()}finally{URL.revokeObjectURL(previewURL)}
  items.forEach(t=>t.artwork=b);dirty=true;done();preview();release();render();notify('Artwork updated for '+count(items.length))
 };file.click()
}
function trackMenu(t,l){
 show(t.title);note([t.artist,t.album,t.file.name,size(t.file.size)].filter(Boolean).join(' · '));
 act('Add to collection',()=>addTo(t),'list');
 act('Edit track details',()=>{
  show('Edit track details');note('Changes are saved in the cartridge index. The original audio file stays as it is.');
  const name=field('Title',t.title),artist=field('Artist',t.artist),album=field('Album',t.album);
  twins(button('Cancel',done,'pill'),button('Save',()=>{
   t.title=txt(name.value,t.title);t.artist=txt(artist.value);t.album=txt(album.value,'Unknown album');dirty=true;
   if(view==='albums')detail=t.album;done();preview();render()
  },'pill black'))
 });
 act('Change track artwork',()=>chooseArtwork([t]));
 if(l)act('Remove from this collection',()=>{l.items=l.items.filter(x=>x!==t);dirty=true;done();render()});
 act('Remove from library',()=>{done();remove(t);notify('Removed from this session. Your file is unchanged.')},null,'red')
}
function pick(id){if(modal.open)done();$(id).click()}
$('filesBtn').onclick=()=>pick('files');$('folderBtn').onclick=()=>pick('folder');
$('add').onclick=()=>{show('Add music');act('Open library',studioMenu,'grid');note('Choose files or an album folder. You can also drag music onto this page.');act('Choose files',()=>pick('files'),'song');act('Add folder',()=>pick('folder'),'folder');act('Open cartridge',()=>$('open').click(),'card')};
$('open').onclick=()=>{show('Open cartridge');miniCard();note('Insert your card in a reader. Choose a music folder or a previously exported Graphite folder to load tracks, artwork and collections into this tab.');note('Tracks will be added to this session. Nothing on the card will change.');twins(button('Choose folder',()=>pick('folder'),'pill black','folder'))};
for(const id of ['folder','files'])$(id).onchange=e=>{
 const files=Array.from(e.target.files||[],file=>({file,path:file.webkitRelativePath||file.name}));e.target.value='';load(files);
};
function miniCard(){const img=el('img','miniCard');img.src='/graphite-player/assets/player/cartridge.webp';img.alt='Graphite memory cartridge';body.prepend(img)}
function guide(){
 show('Playing your music');
 body.append(el('h3','','1. Add your music'));note('Choose files or drop a music folder onto the player. Your songs appear on Graphite alongside the demo albums. Playback depends on the browser.');
 body.append(el('h3','','2. Make it yours'));note('Select a track to hear it. Close the panel to use the player controls. The three dots let you edit a track, change its cover or add it to a collection.');
 body.append(el('h3','','3. Transfer before leaving'));note('Choose Transfer and save to a card reader or download and unzip the folder. Keep the music and index together. Eject the card using your computer.');
 note('Closing the panel keeps your tracks. Leaving the page clears them. Open cartridge reloads an exported folder. Hardware playback is in development.');
 twins(button('Done',done,'pill black'))
};
function begin(title){
 working=true;show(title);$('close').hidden=true;
 const bar=el('progress');bar.max=1;bar.value=0;body.append(bar);const info=note('Preparing…');info.setAttribute('role','status');
 const c=new AbortController(),cancel=button('Cancel',()=>{c.abort();cancel.disabled=true;info.textContent='Stopping…'},'pill');twins(cancel);
 return {signal:c.signal,progress:(n,max,text)=>{bar.value=n/Math.max(max,1);info.textContent=text||size(n)+' of '+size(max)}}
}
function end(){working=false;done()}
function fail(msg,err){
 working=false;show(msg);note(err);twins(button('Done',done,'pill black'))
}
function unique(label,source){
 let n=label,j=2;const used=new Set(source.map(s=>s.toLowerCase()));while(used.has(n.toLowerCase()))n=label+' ('+(j++)+')';return n
}
function readInfo(file){return window.readAudioTags(file).catch(()=>({}))}
async function load(files){
 if(working||!files.length)return;
 files=files.map(({file,path,signature})=>({file,signature,path:path.normalize('NFC')}));
 const old=tracks.length,oldLists=lists.length;
 const input=files.filter(({file,path})=>file.size>0&&supported.test(file.name)&&!path.split('/').some(s=>s.startsWith('.')||s==='__MACOSX'));
 if(!input.length)return fail('No music found','Choose a folder with MP3, WAV, FLAC, M4A, AAC, OGG, Opus or AIFF files. Unzip any archive first.');
 if(input.length>2000||old+input.length>2000)return fail('Choose a smaller folder','A session holds up to 2,000 tracks. Import fewer albums at a time.');
 const task=begin('Reading music');
 try{
  const map=new Map(files.map(f=>[f.path,f.file])),details=new Map(),order=new Map(),restored=[],cache=new Map();
  for(const {file,path} of files.filter(f=>/(^|\/)graphite\.json$/i.test(f.path)&&f.file.size<=4194304).slice(0,20)){
   const base=path.slice(0,path.lastIndexOf('/')+1);let saved;
   try{saved=JSON.parse(await file.text())}catch{continue}
   if(saved?.format!=='goodymoog-library-1'||!Array.isArray(saved.tracks))continue;
   for(const tag of saved.tracks.slice(0,2000)){
    if(typeof tag?.path!=='string')continue;
    const art=typeof tag.cover==='string'?map.get(base+tag.cover.normalize('NFC')):null;
    if(!map.has(base+tag.path.normalize('NFC')))continue;
    order.set(base+tag.path.normalize('NFC'),order.size);
    details.set(base+tag.path.normalize('NFC'),{...tag,artwork:art&&/^image\/(jpeg|webp|png|gif)$/.test(art.type)&&art.size<=8388608?art:null})
   }
   if(Array.isArray(saved.collections))for(const l of saved.collections.slice(0,250))
    if(txt(l?.name)&&Array.isArray(l.tracks))restored.push({name:txt(l.name),paths:l.tracks.slice(0,2000).filter(x=>typeof x==='string').map(x=>base+x.normalize('NFC'))})
  }
  const known=new Map(tracks.map(t=>[t.signature,t])),lookup=new Map(),pending=[];
  input.sort((a,b)=>(order.get(a.path)??Infinity)-(order.get(b.path)??Infinity)||compare(a.path,b.path));
  for(let i=0;i<input.length;i++){
   if(task.signal.aborted)break;
   const {file,path}=input[i],saved=details.get(path);
   const signature=input[i].signature||JSON.stringify([path,file.size,file.lastModified]);
   if(known.has(signature)){lookup.set(path,known.get(signature));continue}
   const meta=await readInfo(file);
   const stem=file.name.replace(supported,''),folder=path.split('/').at(-2);
   const t={file,signature,title:txt(saved?.title,txt(meta.title,stem)),artist:typeof saved?.artist==='string'?txt(saved.artist):txt(meta.artist),album:txt(saved?.album,txt(meta.album,folder||'Unknown album')),number:Number(saved?.number||meta.track)||0,year:txt(saved?.year,txt(meta.year)),artwork:saved?.artwork||meta.artwork||null};
   if(!t.artwork){
    const base=path.slice(0,path.lastIndexOf('/')+1),art=map.get(base+'cover.jpg')||map.get(base+'cover.png')||map.get(base+'folder.jpg');
    if(art?.size<=8388608&&/^image\/(jpeg|png)$/.test(art.type))t.artwork=art
   }
   if(t.artwork&&!saved?.artwork&&meta.artwork){
    const key=[t.album,t.artwork.size,t.artwork.type].join('|');
    const other=cache.get(key);
    if(other&&other!==t.artwork){
     const a=new Uint8Array(await other.arrayBuffer()),b=new Uint8Array(await t.artwork.arrayBuffer());
     if(a.every((v,k)=>v===b[k]))t.artwork=other
    }else cache.set(key,t.artwork)
   }
   known.set(signature,t);lookup.set(path,t);pending.push(t);task.progress(i+1,input.length,'Reading '+(i+1)+' of '+input.length);
   if(i%12===11)await new Promise(resolve=>setTimeout(resolve,0))
  }
  if(task.signal.aborted){end();return notify('Import canceled')}
  tracks.push(...pending);for(const list of restored){
   const items=[...new Set(list.paths.map(p=>lookup.get(p)).filter(Boolean))];
   if(items.length&&!lists.some(l=>l.name===list.name&&l.items.length===items.length&&l.items.every((t,i)=>t===items[i])))lists.push({name:unique(list.name,lists.map(listName)),items})
  }
  end();
  if(!pending.length&&oldLists===lists.length)return notify('Those tracks are already in this session.')
  dirty=true;if(!current){queue=tracks.slice();select(tracks[0])}else{if(old===queue.length)queue=tracks.slice();syncPlayer()}
  durationTasks.push(...pending);getLengths();
  go(view==='albums'?'albums':'tracks');
  const dup=input.length-pending.length;
  if(dup||lists.length>oldLists)notify('Added '+count(pending.length)+(dup?' · '+dup+' already here':'')+(lists.length>oldLists?' · Collections restored':''))
 }catch(e){fail('Could not finish importing',e.message||'Keep the source drive connected and try again.')}
}
function isFileDrag(e){return Array.from(e.dataTransfer?.types||[]).includes('Files')}
window.addEventListener('dragover',e=>{if(!isFileDrag(e))return;e.preventDefault();if(!modal.open)$('dropHint').hidden=false});
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('dropHint').hidden=true});
async function enumerate(entry,out,level=0){
 if(level>24||out.length>=12000)throw Error('Choose a smaller music folder.');
 if(!entry||entry.name.startsWith('.'))return;
 if(entry.isFile){
  const file=await new Promise((resolve,reject)=>entry.file(resolve,reject));
  out.push({file,path:entry.fullPath.slice(1)});return
 }
 const reader=entry.createReader();
 for(;;){const batch=await new Promise((resolve,reject)=>reader.readEntries(resolve,reject));if(!batch.length)break;for(const child of batch)await enumerate(child,out,level+1)}
}
window.addEventListener('drop',async e=>{
 if(!isFileDrag(e))return;e.preventDefault();$('dropHint').hidden=true;if(modal.open||working)return;
 const roots=Array.from(e.dataTransfer.items||[],i=>i.webkitGetAsEntry?.()).filter(Boolean);
 return acceptDrop(roots,Array.from(e.dataTransfer.files))
});
async function acceptDrop(roots,files){
 if(working||modal.open)return;
 if(!roots.length)return load(Array.from(files,file=>({file,path:file.name})));
 try{const out=[];for(const root of roots)await enumerate(root,out);if(out.length)await load(out);else notify('No files found')}
 catch{fail('Could not open this folder','Use Add folder to select a smaller music folder.')}
}
function safe(s,max=60){
 let value=s.normalize('NFC').replace(/[\\/:*?"<>|\x00-\x1f\x7f-\x9f]/g,'-').replace(/\s+/g,' ').trim().slice(0,max).replace(/[\ud800-\udbff]$/,'').replace(/^[. ]+|[. ]+$/g,'');
 if(/^(con|prn|aux|nul|conin\$|conout\$|com[1-9¹²³]|lpt[1-9¹²³])([ .]|$)/i.test(value))value='_'+value;
 return value||'Untitled'
}
function packageTracks(items,scope=null){
 const files=[],paths=new Map(),covers=new Map(),dirs=new Map(),meta=[],groups=[];
 const textFile=(path,text)=>files.push({path,blob:new Blob([text],{type:'text/plain;charset=UTF-8'})});
 let n=0;
 for(const t of items){
  if(!dirs.has(t.album)){
   const name=String(dirs.size+1).padStart(3,'0')+' '+safe(t.album,50);dirs.set(t.album,name)
  }
  const ext=t.file.name.match(supported)[0].toLowerCase();
  const path='Music/'+dirs.get(t.album)+'/'+String(++n).padStart(4,'0')+' '+safe(t.title)+ext;
  paths.set(t,path);files.push({path,blob:t.file});
  if(t.artwork&&!covers.has(t.artwork)){
   const suffix=t.artwork.type==='image/png'?'png':t.artwork.type==='image/webp'?'webp':t.artwork.type==='image/gif'?'gif':'jpg';
   const location='Artwork/'+String(covers.size+1).padStart(4,'0')+'.'+suffix;
   files.push({path:location,blob:t.artwork});covers.set(t.artwork,location)
  }
  meta.push({title:t.title,artist:t.artist,album:t.album,number:t.number,year:t.year,path,cover:covers.get(t.artwork)||null})
 }
 for(const l of scope?[scope]:lists){
  const refs=l.items.map(t=>paths.get(t)).filter(Boolean);if(!refs.length)continue;
  groups.push({name:l.name,tracks:refs});
  const id=String(groups.length).padStart(3,'0');textFile('Playlists/'+id+' '+safe(l.name)+'.m3u8','#EXTM3U\n'+refs.map(p=>'../'+p+'\n').join(''))
 }
 const index=JSON.stringify({format:'goodymoog-library-1',tracks:meta,collections:groups},null,2);
 if(groups.length>250||new Blob([index]).size>4194304)throw Error('The index is too large to reopen. Transfer a smaller selection of tracks or collections.');
 textFile('graphite.json',index);
 return files
}
async function transfer(mode,items,scope,all){
 let handle;
 if(mode==='folder'){
  try{handle=await window.showDirectoryPicker({mode:'readwrite',id:'graphite-transfer'})}
  catch(e){if(e.name==='AbortError')return;return fail('Choose a writable folder','Allow folder access in your browser, or use Download ZIP and extract the files onto your card.')}
 }
 const task=begin(mode==='folder'?'Copying music':'Preparing ZIP');
 try{
  const files=packageTracks(items,scope);
  let name='';
  if(mode==='folder')name=await GraphiteTransfer.write(handle,files,task.progress,task.signal);
  else{
   const blob=await GraphiteTransfer.zip(files,task.progress,task.signal);
   const link=el('a'),u=URL.createObjectURL(blob);link.href=u;link.download='Graphite-'+safe(scope?.name||'Library')+'.zip';
   document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(u),120000)
  }
  end();if(all&&mode==='folder')dirty=false;
  show(mode==='folder'?'Transfer complete':'ZIP ready');
  note(mode==='folder'?count(items.length)+' copied into “'+name+'” in '+handle.name+'. Use your computer to eject the card before removing it.':'Check your downloads, then extract the ZIP onto your card. Keep the music, artwork, playlists and graphite.json together.');
  twins(button('Done',done,'pill black'))
 }catch(e){
  const cancel=task.signal.aborted||e.name==='AbortError';
  fail(cancel?'Transfer canceled':'Transfer interrupted',(cancel?'Your original files are unchanged.':e.message||'Check the destination and available space.')+(mode==='folder'?' The new folder may be incomplete. Check the card before ejecting it.':''))
 }
}
$('send').onclick=()=>{
 show('Transfer music');miniCard();
 const select=el('select'),options=[{title:'Entire library',items:tracks},...lists.filter(l=>l.items.length).map(l=>({title:'Collection · '+l.name,scope:l,items:l.items})),...albums().map(a=>({title:'Album · '+a,album:a}))];
 options.forEach((o,i)=>select.add(new Option(o.title,String(i))));
 const label=el('label','','Music to copy');label.append(select);body.append(label);
 const stats=note(''),direct=window.isSecureContext&&typeof window.showDirectoryPicker==='function';
 note(direct?'Choose a folder on your memory card. Each copy gets its own folder and leaves existing files alone.':'Download the ZIP, then extract it onto your memory card. This browser does not offer direct folder writes.');
 const run=mode=>{const o=options[select.selectedIndex];return transfer(mode,o.items||albumSongs(o.album),o.scope,select.selectedIndex===0)};
 if(direct)act('Copy to folder',()=>run('folder'),'folder');
 act('Download ZIP',()=>run('zip'),'card');
 const sync=()=>{const o=options[select.selectedIndex],items=o.items||albumSongs(o.album);
 stats.textContent=count(items.length)+' · '+size(total(items))+' of audio · Original formats';
 };select.onchange=sync;sync();
 note('ZIP limit of 512 MiB and 2,000 files including artwork. Confirm free space on your card. Hardware playback is still in development.')
};

// The user chooses whether to share the current tab's tracks with the full Library.
let libraryWindow=null;
function studioMenu(){
 if(!tracks.length){navigateToLibrary();return}
 show('Open library');
 note('Open the full Library in a new tab with this session’s tracks, artwork and collections. Files stay on this device.');
 act('Open with my music',navigateToLibrary,'grid');
 act('Open without these tracks',()=>navigateToLibrary(false),'forward')
}
function navigateToLibrary(send=true){
 const pending=send!==false&&tracks.length;
 const win=window.open('/library'+(pending?'#from-player':''),'_blank');
 if(!win){notify('Allow pop-ups to open Library.');return}
 if(host&&active()&&current)host.play(current,false);
 done();
 if(!pending)return;
 libraryWindow=win;
 setTimeout(()=>{if(libraryWindow===win){libraryWindow=null;notify('Could not connect to Library.')}},30000)
}
$('studioLink').onclick=studioMenu;
window.addEventListener('message',e=>{
 if(e.origin!==location.origin)return;
 if(e.data?.gm==='library-ready'&&libraryWindow&&e.source===libraryWindow){
   const signatures=new Map(tracks.map(t=>[t.file,t.signature]));
   const entries=packageTracks(tracks).map(({path,blob})=>({path,signature:signatures.get(blob),file:new File([blob],path.split('/').pop(),{type:blob.type,lastModified:blob.lastModified||Date.now()})}));
   e.source.postMessage({gm:'from-player',entries},e.origin);libraryWindow=null
 }else if(e.data?.gm==='from-library'&&receiving&&e.source===top.opener&&Array.isArray(e.data.entries)){
   receiving=false;load(e.data.entries)
 }
});
let receiving=false;
try{
 if(host&&top.opener&&top.location.hash==='#add-music'){
  receiving=true;top.opener.postMessage({gm:'panel-ready'},location.origin);
  setTimeout(()=>receiving=false,30000)
 }
}catch{}

render();
if(host)host.connect({
  focus(){
    layout();
    if(!modal.open){const title=$('heading');title.tabIndex=-1;title.focus({preventScroll:true});requestAnimationFrameSafe(layout)}
  },
  busy(){return working},
  dismiss(){if(!working&&modal.open)done();$('toast').hidden=true;searchOff();render()},
  drop:acceptDrop,
  playing(track,on){
   current=track||null;playerRunning=!!(track&&on);playerState()
  }
});
$('start').querySelector('img').addEventListener('load',layout);
document.fonts?.ready.then(layout);
})();
