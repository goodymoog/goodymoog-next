/* Music comes from local files or approved, same-origin Srnd Snd downloads. */
(() => {
'use strict';
const $=id=>document.getElementById(id);
const modal=$('modal'),dialog=$('dialog'),content=$('results'),top=$('detailHeader'),audio=$('audio');
const state={tracks:[],collections:[],cartridges:[],revision:null};
const urls=new Map(),groups={collections:'collection',cartridges:'cartridge'};
const viewNames={tracks:'Tracks',albums:'Albums',cartridges:'Cartridges',collections:'Collections'};
const unique=()=>crypto.randomUUID?.()||crypto.getRandomValues(new Uint32Array(4)).join('-');
const clean=v=>String(v||'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,150);
const compare=(a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true,sensitivity:'base'});
const count=(n,s='track')=>n+' '+s+(n===1?'':'s');
const clock=x=>Number.isFinite(x)?Math.floor(x/60)+':'+String(Math.floor(x%60)).padStart(2,'0'):'–:––';
function size(bytes){
 if(!bytes)return '0 B';
 const k=Math.min(4,Math.floor(Math.log10(Math.max(1,bytes))/3)),v=bytes/1000**k;
 return Number(v.toFixed(v<10?2:1))+' '+['B','KB','MB','GB','TB'][k]
}
let view=document.documentElement.dataset.entry==='srnd'?'srnd':'albums',detail=null,filter='',alpha=false,dirty=false,busy=false,toastTimer,artTarget=[],queue=[],playing=null;
let albumMap,byId,currentScope,pickMode='music',durationQueue=[],sampling=0;
function el(tag,cl='',text){const n=document.createElement(tag);if(cl)n.className=cl;if(text!=null)n.textContent=text;return n}
function svg(s){const node=document.createElementNS('http://www.w3.org/2000/svg','svg'),u=document.createElementNS(node.namespaceURI,'use');u.setAttribute('href','#i-'+s);node.setAttribute('aria-hidden','true');node.append(u);return node}
function btn(label,run,icon='',cl=''){
 const b=el('button',cl);b.type='button';if(icon)b.append(svg(icon));if(label)b.append(document.createTextNode(label));b.onclick=run;return b
}
function ico(label,icon,run){const b=btn('',run,icon,'icon');b.title=label;b.setAttribute('aria-label',label);return b}
function note(text,cl=''){const n=el('p',cl,text);modal.append(n);return n}
function rule(label,handler,icon,cl=''){const b=btn(label,handler,icon,'action '+cl);b.append(svg('forward'));modal.append(b);return b}
function open(title,wide=false){
 $('toast').hidden=true;$('dialogTitle').textContent=title;
 modal.replaceChildren();dialog.classList.toggle('wide',wide);$('close').hidden=false;
 if(!dialog.open)dialog.showModal();dialog.scrollTop=0
}
function close(){if(dialog.open)dialog.close()}
$('close').onclick=close;
dialog.oncancel=e=>{if(busy)e.preventDefault()};
dialog.onclick=e=>{if(e.target!==dialog||busy)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()};
function tail(label,handler,cancel='Cancel'){
 const p=el('div','tail'),go=btn(label,handler,'','solid');if(cancel)p.append(btn(cancel,close,'','outline'));p.append(go);modal.append(p);return go
}
function confirm(title,summary,go,fn){open(title);note(summary);tail(go,()=>{close();fn()})}
function field(label,initial='',limit=120){
 const l=el('label','fieldLabel',label),i=el('input');i.type='text';i.value=initial;i.maxLength=limit;i.oninput=()=>i.setCustomValidity('');l.append(i);modal.append(l);return i
}
function invalid(input,text){input.setCustomValidity(text);input.reportValidity();input.focus()}
function toast(text){
 clearTimeout(toastTimer);$('toast').textContent=text;$('toast').hidden=false;
 toastTimer=setTimeout(()=>$('toast').hidden=true,4000)
}
function failure(title,text){busy=false;open(title);note(text);tail('Close',close,'')}
function task(title,canStop=true){
 busy=true;open(title);$('close').hidden=true;
 const bar=el('progress'),abort=new AbortController();bar.max=1;modal.append(bar);const info=note('Preparing…');info.setAttribute('role','status');
 if(canStop){const b=tail('Cancel',()=>{abort.abort();info.textContent='Stopping…';b.disabled=true},'');}
 return {signal:abort.signal,progress:(n,max,file)=>{bar.value=n/Math.max(1,max);info.textContent=file?n+' of '+max+' · '+file:size(n)+' of '+size(max)}}
}
function end(){busy=false;close()}
function url(blob){if(!urls.has(blob))urls.set(blob,URL.createObjectURL(blob));return urls.get(blob)}
function release(){
 const keep=new Set(state.tracks.flatMap(t=>[t.file,t.artwork]));
 for(const [b,u] of urls)if(!keep.has(b)){URL.revokeObjectURL(u);urls.delete(b)}
}
function art(track,cl='cover'){
 const c=el('span',cl);
 const vinyl=()=>{c.classList.add('vinyl');c.style.setProperty('--color',['#706353','#495c65','#77676d','#626659','#696176'][String(track?.album||'').length%5])};
 if(track?.artwork){
  const img=el('img');img.src=url(track.artwork);img.alt='';img.loading='lazy';img.onerror=()=>{img.remove();vinyl()};c.append(img)
 }else vinyl();
 return c
}
function collage(ts){
 const set=[],seen=new Set();
 for(const t of ts){if(!seen.has(t.album)){set.push(t);seen.add(t.album)}if(set.length===4)break}
 if(set.length<2)return art(set[0]);
 const wrap=el('span','cover four');for(let n=0;n<4;n++)wrap.append(art(set[n%set.length]));return wrap
}
function cartImage(){const i=el('img','cartImg');i.alt='';i.src='/graphite-player/assets/player/cartridge.webp';return i}
function column(name,desc){const c=el('span','column');c.append(el('b','',name));if(desc)c.append(el('small','',desc));return c}
function index(){
 byId=new Map(state.tracks.map(t=>[t.id,t]));albumMap=new Map();
 for(const t of state.tracks){
  const a=albumMap.get(t.album)||{name:t.album,tracks:[],artists:new Set()};
  a.tracks.push(t);if(t.artist)a.artists.add(t.artist);if(!a.cover||t.artwork&&!a.cover.artwork)a.cover=t;
  albumMap.set(t.album,a)
 }
 for(const a of albumMap.values()){
  a.tracks.sort((a,b)=>(a.number||1e6)-(b.number||1e6)||compare(a.file.name,b.file.name));
  a.artist=a.artists.size>1?'Various artists':Array.from(a.artists)[0]||'Unknown artist'
 }
}
const items=g=>g.ids.map(id=>byId.get(id)).filter(Boolean);
const groupKind=g=>Object.hasOwn(g,'capacity')?'cartridges':'collections';
function saveLabel(){
 $('save').hidden=!state.revision&&!dirty&&!state.tracks.length;
 $('open').hidden=view!=='cartridges';
 $('guide').hidden=view!=='cartridges';
 $('save').replaceChildren(svg(state.revision&&!dirty?'check':state.tracks.length?'save':'lock'),document.createTextNode(state.revision?(dirty?'Save changes':'Saved on this device'):state.tracks.length?'Save on this device':'Files stay on this device'))
}
function modified(){
 dirty=true;index();release();queue=queue.filter(t=>byId.has(t.id));if(playing&&!byId.has(playing.id))stop();
 saveLabel();updatePlayer()
}
function go(where,entry=null,term=''){
 if(view==='srnd'&&where!=='srnd'&&location.pathname.split('/')[1]==='srnd-snd'){
    history.pushState({libraryTerm:term},'','/library'+(document.documentElement.dataset.preview?'/':'')+'#'+where)
 }
 view=where;detail=entry;filter=term;render();window.scrollTo({top:0,behavior:'instant'})
}
function blank(title,desc,buttons,icon='song'){
 const n=el('div','empty');if(icon)n.append(icon==='card'?cartImage():svg(icon));n.append(el('h2','',title));
 if(desc)n.append(el('p','',desc));if(buttons){const c=el('div','inline');c.append(...buttons);n.append(c)}content.append(n)
}
const srnd=window.setupSrnd({
 state,el,btn,svg,ico,open,close,modal,dialog,rule,note,tail,toast,task,end,failure,modified,render,go,sample,unique,
 showAlbum:t=>go('albums',albumMap.get(t.album)),pickFiles:()=>pick('files'),addToCard:ts=>addTo('cartridges',ts)
});
const localQuery=$('localQuery');
document.querySelectorAll(".top nav button,.switcher button").forEach(b=>b.dataset.reserve=b.textContent);
const foldText=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase();
localQuery.oninput=()=>{
 filter=localQuery.value;
 history.replaceState({...history.state,libraryTerm:filter},'');
 browse()
};
$('libraryLink').onclick=()=>navigate('albums');
function render(){
 const label=view==='srnd',pins=srnd.saved();
 const width=Math.min(6,Math.max(3,window.GraphiteCatalog.length,albumMap.size+pins.length));
 document.body.dataset.columns=String(width);
 document.body.classList.toggle('inCatalog',label);
 $('libraryLink').setAttribute('aria-pressed',String(!label));
 $('catalog').hidden=!label;$('library').hidden=label;
 $('catalogSaves').hidden=true;$('catalogSaves').replaceChildren();
 $('welcome').hidden=true;
 top.replaceChildren();content.replaceChildren();saveLabel();
 if(label){srnd.render();return}
 $('digital').setAttribute('aria-pressed','false');
 $('artistsLink').setAttribute('aria-pressed','false');
 document.title='My library · Goodymoog Graphite';
 document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));
 if(detail&&view==='albums')detail=albumMap.get(detail.name)||null;
 if(detail&&groups[view]&&!state[view].includes(detail))detail=null;
 $('localHeader').hidden=!!detail;
 if(detail){showDetail();return}
 const n=view==='albums'?albumMap.size+pins.length:state[view].length;
 if(!n)filter='';
 const summary=[];
 if(pins.length)summary.push(count(pins.length,'saved release'));
 if(state.tracks.length)summary.push(count(state.tracks.length,'local track'));
 $('shelfSummary').textContent=summary.join('  ·  ')||'Your saved releases and local music.';
 localQuery.value=filter;
 localQuery.placeholder=view==='albums'?'Search library':'Search '+view;
 localQuery.parentElement.hidden=!n;
 const tools=$('shelfTools');tools.replaceChildren();
 if(n>1){
  const sort=ico(alpha?'Show original order':'Sort by name','sort',()=>{alpha=!alpha;render();tools.firstElementChild.focus({preventScroll:true})});
  sort.setAttribute('aria-pressed',String(alpha));tools.append(sort)
 }
 if(groups[view]&&n)tools.append(btn('New '+groups[view],()=>editGroup(view),'add'));
 if(view==='tracks'&&n)tools.append(btn('Play all',()=>playList(currentScope),'play'));
 if(view==='albums'&&!n){$('welcome').hidden=false;return}
 browse()
}
function browse(){
 content.replaceChildren();$('catalogSaves').hidden=true;
 const term=foldText(filter.trim()),match=s=>foldText(s).includes(term),matches=t=>match([t.title,t.artist,t.album,t.file.name].join(' '));
 if(view==='tracks'){
   currentScope=state.tracks.filter(matches);
   if(alpha)currentScope.sort((a,b)=>compare(a.title,b.title));
   if(!state.tracks.length)return blank('No audio files yet',srnd.saved().length?'Saved track lists don’t include audio. Import your files to play them here.':'Drop your music here or select files from your device.',[btn('Import files',()=>pick('files'),'add','solid')]);
   rows(currentScope)
 }else{
  const grid=el('div',view==='cartridges'?'cardGrid':'grid');
  const entries=view==='albums'?[...albumMap.values()]:state[view].slice();
  if(alpha)entries.sort((a,b)=>compare(a.name,b.name));
  if(!entries.length&&groups[view]){
    const card=view==='cartridges';
    return blank(card?'Your first cartridge':'Your first collection',card?'Choose the music for one memory card and check how much space it will need.':'Choose the tracks and put them in your own order. Your albums stay intact.',[btn('New '+groups[view],()=>editGroup(view),'add','solid')],card?'card':'list')
  }
  for(const g of entries){
   const tracks=view==='albums'?g.tracks:items(g);
   if(!match(g.name)&&!tracks.some(matches))continue;
   if(view==='cartridges'){
    const b=btn('',()=>go(view,g),'','cartridge');b.append(cartImage(),el('h2','',g.name),el('span','sub',count(tracks.length)),capacity(g));grid.append(b);continue
   }
   const tile=el('article','tile'),b=btn('',()=>go(view,g),'','tileface');
   b.append(view==='albums'?art(g.cover):collage(tracks),column(g.name,view==='albums'?g.artist:count(tracks.length)));
   tile.append(b,ico('Options for '+g.name,'more',()=>groupMenu(view,g)));grid.append(tile)
  }
  if(grid.children.length)content.append(grid)
 }
 if(view==='albums')srnd.renderSaved(term,alpha);
 if(!content.children.length&&$('catalogSaves').hidden)blank('No matches','Try a different title, artist or album.',null,'search')
}
function showDetail(){
 const a=detail,album=view==='albums',card=view==='cartridges',list=album?a.tracks:items(a);
 top.append(btn(viewNames[view],()=>go(view),'back'));
 const head=el('div','collectionhead'),pic=card?cartImage():album?art(a.cover,'albumFace'):collage(list);
 if(!card)pic.classList.add('albumFace');
 const info=el('div','info'),tools=el('div','controls');
 info.append(el('h1','',a.name),el('div','sub',(album?a.artist+' · ':'')+count(list.length)));
 if(card)info.append(capacity(a));
 if(list.length)tools.append(btn('Play',()=>playList(list),'play','solid'));
 if(album)tools.append(btn('Change cover',()=>chooseCover(list),'sleeve'));
 else tools.append(btn('Edit',()=>editGroup(view,a),'edit'));
 if(list.length)tools.append(card?btn('Transfer',()=>transfer(list,a),'send'):btn('Add to cartridge',()=>addTo('cartridges',list),'card'));
 tools.append(ico('More options','more',()=>groupMenu(view,a)));
 info.append(tools);head.append(pic,info);top.append(head);
 if(!list.length)return blank('No tracks yet','Choose a few tracks to get started.',[state.tracks.length?btn('Choose tracks',()=>editGroup(view,a),'add','solid'):btn('Add music',importMenu,'add','solid')]);
 rows(list,album?null:a)
}
function rows(ts,group=null){
 const fragment=document.createDocumentFragment();
 ts.forEach((t,i)=>{
   const row=el('div','row'),line=btn('',()=>playing===t?pausePlay():playList(ts,i),'','line');
   const cover=art(t),mark=el('span','playmark');cover.append(mark);
   if(!group)line.append(el('span','num',String(i+1).padStart(2,'0')));
   line.append(cover,column(t.title,[t.artist,t.album].filter(Boolean).join(' · ')));
   const length=el('span','len',clock(t.duration));row._track=t;row.append(line,length);
   if(group){
    const c=el('span','compact');
    for(const d of [-1,1]){
     const b=ico('Move '+t.title+(d<0?' up':' down'),d<0?'up':'down',()=>{
       const j=i+d;[group.ids[j],group.ids[i]]=[group.ids[i],group.ids[j]];
       if(sameOrder(ts,queue))queue=items(group);
       modified();render();content.querySelectorAll('.row')[j]?.querySelector('.line')?.focus({preventScroll:true})
     });
     b.disabled=i+d<0||i+d>=ts.length;c.append(b)
    }row.append(c)
   }
   row.append(ico('Options for '+t.title,'more',()=>trackMenu(t,group)));fragment.append(row)
 });
 content.append(fragment);paintRows()
}
function sameOrder(a,b){return a.length===b.length&&a.every((t,i)=>t===b[i])}
function navigate(next){
 const path=next==='srnd'?'/srnd-snd':'/library';
 const hash=next==='srnd'?'':'#'+next;
 const dest=path+(document.documentElement.dataset.preview?'/':'')+hash;
 if(location.pathname+location.hash!==dest)history.pushState(null,'',dest);
 go(next)
}
function resumeRoute(){
 const hash=location.hash.slice(1);
 const next=Object.hasOwn(viewNames,hash)?hash:(location.pathname.split('/')[1]==='srnd-snd'||['release','browse','artists','srnd-snd'].includes(hash.split('/')[0]))?'srnd':'albums';
 go(next,null,history.state?.libraryTerm||'')
}
window.addEventListener('popstate',()=>{if(!busy){close();resumeRoute()}});
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>navigate(b.dataset.view));
$('explore').onclick=()=>navigate('srnd');
function groupMenu(type,g){
 const album=type==='albums',card=type==='cartridges',list=album?g.tracks:items(g);
 open(g.name);note(count(list.length));
 if(list.length)rule('Play',()=>{close();playList(list)},'play');
 if(album)rule('Change cover',()=>chooseCover(list),'sleeve');
 else rule('Edit '+groups[type],()=>editGroup(type,g),'edit');
 if(list.length){
  if(!card)rule('Add to cartridge',()=>addTo('cartridges',list),'card');
  if(type!=='collections')rule('Add to collection',()=>addTo('collections',list),'list');
  rule('Preview on Graphite',()=>preview(list),'player');
  rule('Transfer',()=>transfer(list,album?null:g),'send')
 }
 if(!album)rule('Delete '+groups[type],()=>confirm('Delete '+g.name+'?','Only this '+groups[type]+' will be removed. Your tracks and any files on the card will stay where they are.','Delete',()=>{
    state[type]=state[type].filter(x=>x!==g);modified();go(type)
 }),'trash','danger')
}
function trackMenu(t,g){
 open(t.title);note([t.artist,t.album,t.file.name,size(t.file.size)].filter(Boolean).join(' · '));
 rule('Add to collection',()=>addTo('collections',[t]),'list');
 rule('Add to cartridge',()=>addTo('cartridges',[t]),'card');
 rule('Edit track',()=>{
   open('Edit track');note('Edits are saved in the library index. Your original file stays unchanged.');
   const title=field('Title',t.title),artist=field('Artist',t.artist),album=field('Album',t.album);
   tail('Save',()=>{if(!clean(title.value))return invalid(title,'Enter a title.');t.title=clean(title.value);t.artist=clean(artist.value);t.album=clean(album.value)||'Unknown album';close();modified();render()})
 },'edit');
 rule('Change track artwork',()=>chooseCover([t]),'sleeve');
 rule('Preview on Graphite',()=>preview([t]),'player');
 if(g)rule('Remove from '+groups[groupKind(g)],()=>{g.ids=g.ids.filter(id=>id!==t.id);close();modified();render()},'x');
 rule('Remove from library',()=>confirm('Remove this track?',t.title+' will also leave your collections and cartridges. Your original file is untouched.','Remove',()=>{
    state.tracks=state.tracks.filter(x=>x!==t);
    for(const g of [...state.collections,...state.cartridges])g.ids=g.ids.filter(id=>id!==t.id);
    close();modified();render()
 }),'trash','danger')
}
function chooseCover(ts){artTarget=ts.slice();$('coverPick').click()}
$('coverPick').onchange=async e=>{
 const f=e.target.files?.[0];e.target.value='';if(!f)return;
 if(!/^image\/(png|jpeg|webp)$/.test(f.type)||f.size>8388608)return failure('Choose a cover','Use a PNG, JPEG or WebP photo up to 8 MiB.');
 const u=URL.createObjectURL(f);
 try{const im=new Image();im.src=u;await im.decode();if(!im.naturalWidth)throw Error()}
 catch{return failure('Image could not be opened','Choose a different JPEG, WebP or PNG.')}finally{URL.revokeObjectURL(u)}
 for(const t of artTarget)t.artwork=f;artTarget=[];close();modified();render();toast('Cover updated')
};
function bundle(ts,g=null){
 if(!g)return [ts,state.collections,state.cartridges];
 return groupKind(g)==='cartridges'?[ts,state.collections,[g]]:[ts,[g],[]]
}
function bytes(ts,g){return ts.length?StudioIO.measure(...bundle(ts,g)):0}
function capacity(g){
 const s=el('div','storage'),legend=el('div','storageLegend'),meter=el('div','meter'),bar=el('i');
 let used;
 try{used=bytes(items(g),g)}catch(e){s.textContent=e.message;s.classList.add('over');return s}
 const remaining=g.capacity-used;
 legend.append(el('span','',size(used)+' to copy'),el('span','',!g.capacity?'Free space unknown':remaining<0?size(-remaining)+' over':size(remaining)+' left'));
 bar.style.width=(g.capacity?Math.min(100,100*used/g.capacity):0)+'%';
 s.classList.toggle('over',!!g.capacity&&remaining<0);meter.append(bar);s.append(legend,meter);s.title='Estimated after copying, based on the free space you entered.';return s
}
function addTo(type,list){
 open('Add to '+groups[type]);note(count(list.length)+' selected');
 for(const g of state[type]){
   const ids=new Set(g.ids),more=list.map(t=>t.id).filter(id=>!ids.has(id));
   const b=rule(g.name,()=>{g.ids.push(...more);close();modified();go(type,g);toast('Added '+count(more.length))},more.length?'add':'check');b.disabled=!more.length
 }
 rule('New '+groups[type],()=>editGroup(type,null,list),'add')
}
function editGroup(type,g=null,initial=[]){
 const card=type==='cartridges',label=groups[type],selected=new Set(g?g.ids:initial.map(t=>t.id));
 open((g?'Edit ':'New ')+label,true);
 const name=field('Name',g?.name||'',70);name.placeholder=card?'Memory 01':'Collection name';
 let free,unit,estimate;
 const draft=()=>({name:clean(name.value)||name.placeholder,ids:[...selected],capacity:free&&free.value!==''?Math.round(Number(free.value)*Number(unit.value)):0});
 if(card){
  const line=el('div','inline');
  free=el('input');free.type='number';free.placeholder='Unknown';free.min='0';free.step='any';free.setAttribute('aria-label','Free space');
  unit=el('select');unit.setAttribute('aria-label','Free space unit');
  for(const [u,n] of [['GB',1e9],['MB',1e6],['KB',1e3]])unit.add(new Option(u,String(n)));
  if(g?.capacity){unit.value=g.capacity>=1e9?'1000000000':g.capacity>=1e6?'1000000':'1000';free.value=String(g.capacity/Number(unit.value))}
  line.append(free,unit);modal.append(el('h3','','Free space before transfer'),line);
  note('Enter the available space shown by your computer. The estimate includes artwork and playlists. Leave blank if unknown.');
  estimate=el('div');modal.append(estimate);
 }
 const box=el('div','picks'),q=el('input');q.type='search';q.placeholder='Find tracks';q.setAttribute('aria-label','Find tracks');
 const line=el('div','pair'),stats=el('span'),selectAll=btn('Select all',()=>{});line.append(stats,selectAll);
 function recalc(){
  if(card){free.setCustomValidity('');const d=draft();estimate.replaceChildren(capacity(d))}
  stats.textContent=selected.size+' selected';
  const visible=Array.from(box.children).filter(b=>!b.hidden);
  const all=visible.length&&visible.every(b=>selected.has(b._id));selectAll.disabled=!visible.length;
  selectAll.textContent=all?'Deselect all':'Select all';
  selectAll.onclick=()=>{for(const b of visible){if(all)selected.delete(b._id);else selected.add(b._id);b.firstChild.checked=!all}recalc()}
 }
 if(card){name.oninput=free.oninput=unit.onchange=recalc}
 if(state.tracks.length){
  if(card&&state.collections.length){
   const presets=el('select');presets.setAttribute('aria-label','Add a collection');presets.add(new Option('Add a collection…',''));
   for(const c of state.collections)presets.add(new Option(c.name,c.id));
   presets.onchange=()=>{const c=state.collections.find(c=>c.id===presets.value);if(c)for(const id of c.ids)selected.add(id);presets.value='';for(const b of box.children)b.firstChild.checked=selected.has(b._id);recalc()};
   modal.append(presets)
  }
  for(const t of state.tracks){
   const l=el('label','pickLabel'),cb=el('input');cb.type='checkbox';cb.checked=selected.has(t.id);
   l._id=t.id;l._text=[t.title,t.artist,t.album].join(' ').toLocaleLowerCase();
   cb.onchange=()=>{if(cb.checked)selected.add(t.id);else selected.delete(t.id);recalc()};
   l.append(cb,art(t),column(t.title,t.artist||t.album));box.append(l)
  }
  q.oninput=()=>{const term=q.value.trim().toLocaleLowerCase();for(const b of box.children)b.hidden=!b._text.includes(term);recalc()};
  modal.append(q,line,box)
 }else note('You can add tracks after you import your music.');
 recalc();
 tail('Save',()=>{
   const d=draft();if(!clean(name.value))return invalid(name,'Enter a name.');
   if(state[type].some(other=>other!==g&&other.name.toLowerCase()===d.name.toLowerCase()))return invalid(name,'That name is already in use.');
   if(card&&(!free.validity.valid||!Number.isSafeInteger(d.capacity)||d.capacity<0||(free.value!==''&&!d.capacity)))return invalid(free,'Enter a positive amount or leave the field blank.');
   if(!g&&state[type].length>=250)return failure('Limit reached','Keep up to 250 groups of each type.');
   const entry=g||{id:unique()};if(!g)state[type].push(entry);
   entry.name=d.name;entry.ids=d.ids;if(card)entry.capacity=d.capacity;
   close();modified();go(type,entry)
 });
 name.focus()
}
function transfer(ts,g=null){
 if(!ts.length)return;
 const card=g&&groupKind(g)==='cartridges';let n;
 try{n=bytes(ts,g)}catch(e){return failure('Check the selection',e.message)}
 open('Transfer music');
 if(card){modal.append(capacity(g));note(g.name+' · '+count(ts.length)+' · '+(g.capacity?'Based on '+size(g.capacity)+' of free space before copying.':'Free space has not been entered.'))}
 else note(count(ts.length)+' · '+size(n)+' including artwork and playlists.');
 if(card&&g.capacity&&n>g.capacity){
  note('The selection is larger than the space you entered. Remove tracks or update the available space.','error');
  rule('Edit cartridge',()=>editGroup('cartridges',g),'edit');return
 }
 const direct=window.isSecureContext&&typeof window.showDirectoryPicker==='function';
 note(direct?'Choose a folder on the card. Graphite makes a new copy and leaves existing folders alone.':'Extract the downloaded ZIP onto your memory card. Keep graphite.json, music, artwork and playlists together.');
 if(direct)rule('Copy to folder',()=>write(false,ts,g),'folder');
 const zip=rule('Download ZIP',()=>write(true,ts,g),'tray');zip.disabled=n>512*1024*1024;
 note('ZIP supports up to 512 MiB and 2,000 files. Allow extra space for the card’s filesystem. Check the actual free space before copying.');
 if(card)rule('Update free space',()=>editGroup('cartridges',g),'edit');
}
async function write(zip,ts,g){
 let folder;
 if(!zip){
  try{folder=await window.showDirectoryPicker({id:'graphite-library',mode:'readwrite'})}
  catch(e){if(e.name!=='AbortError')failure('Cannot write to that folder','Choose another writable folder or download a ZIP.');return}
 }
 const taskInfo=task(zip?'Preparing ZIP':'Copying to folder');
 try{
  const docs=StudioIO.pack(...bundle(ts,g));let info;
  if(zip){
    const data=await GraphiteTransfer.zip(docs,taskInfo.progress,taskInfo.signal);
    const link=el('a'),u=URL.createObjectURL(data);link.href=u;link.download='Graphite-'+(g?.name||'Library').replace(/[^\p{L}\p{N} _-]/gu,'-').slice(0,60)+'.zip';
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(u),120000);
    info='Check your downloads. Extract the folder onto your card and keep the index with the audio files.'
  }else{
    const root=await GraphiteTransfer.write(folder,docs,taskInfo.progress,taskInfo.signal);
    info=count(ts.length)+' copied to “'+root+'”. Eject the card from your computer before removing it. Recheck free space before the next copy.'
  }
  end();open(zip?'ZIP ready':'Transfer complete');note(info);tail('Done',close,'')
 }catch(e){
  const canceled=taskInfo.signal.aborted;
  failure(canceled?'Transfer canceled':'Transfer interrupted',(canceled?'Your original files are untouched.':e.message||'Check the selection and try again.')+(zip?'':' The new folder may be incomplete.'))
 }
}
function importMenu(){
 open('Add music');rule('Choose files',()=>pick('files'),'song');rule('Add folder',()=>pick('folder'),'folder');rule('Import folder',()=>{close();pick('folder')},'folder');
 rule('Open cartridge',openCard,'card');
 note('Drop files anywhere on this page. Music stays on this device.')
}
function openCard(){
 open('Open cartridge');modal.append(cartImage());note('Choose an exported Graphite folder or a music folder on the card. Extract ZIP files first. This adds tracks to your library without changing the card.');
 rule('Choose folder',()=>pick('folder','cartridge'),'folder')
}
function pick(id,mode='music'){close();pickMode=mode;$(id).click()}
$('filesBtn').onclick=()=>pick('files');$('folderBtn').onclick=()=>pick('folder');
$('open').onclick=openCard;$('add').onclick=()=>pick('files');
for(const id of ['files','folder'])$(id).onchange=e=>{
 const files=Array.from(e.target.files||[]);e.target.value='';
 if(files.length)importFiles(files,pickMode)
};
function fold(target,incoming){
 const newGroups=[];
 for(const g of incoming){
   if(target.some(o=>o.name===g.name&&o.ids.join('|')===g.ids.join('|')))continue;
   const old=g.name;
   for(let n=2;target.some(o=>o.name.toLowerCase()===g.name.toLowerCase());n++)g.name=old+' ('+n+')';
   target.push(g);newGroups.push(g)
 }
 return newGroups
}
async function importFiles(entries,mode='music',drop=false){
 if(busy)return;
 const taskInfo=task('Reading music');
 try{
   if(drop)entries=await StudioIO.dropped(entries,taskInfo.signal);
   const batch=await StudioIO.read(entries,state.tracks,taskInfo.progress,taskInfo.signal);
   if(mode==='cartridge'&&!batch.cartridges.length&&batch.tracks.length){
    const device=entries[0]?.webkitRelativePath?.split('/')[0];
    batch.cartridges.push({id:unique(),ids:batch.tracks.map(t=>t.id),capacity:0,name:clean(device)||'Memory '+String(state.cartridges.length+1).padStart(2,'0')})
   }
   if(taskInfo.signal.aborted)throw new DOMException('Canceled','AbortError');
   if(batch.collections.length+state.collections.length>250||batch.cartridges.length+state.cartridges.length>250)throw Error('This would exceed the limit of 250 collections or cartridges.');
   const lists=fold(state.collections,batch.collections),cards=fold(state.cartridges,batch.cartridges);
   if(!batch.tracks.length&&!lists.length&&!cards.length){
    end();if(batch.skipped)return toast('No new tracks. Check for duplicates or unreadable files.');
    return failure('No music found','Choose MP3, FLAC, WAV, M4A, AAC, Ogg, Opus or AIFF audio. Unzip any archives first.')
   }
   state.tracks.push(...batch.tracks);end();modified();
   if(mode==='cartridge'&&cards.length)go('cartridges',cards.length===1?cards[0]:null);
   else go('albums');
   sample(batch.tracks);
   toast('Added '+count(batch.tracks.length)+(batch.skipped?' · '+batch.skipped+' skipped':'')+(lists.length?' · '+count(lists.length,'collection'):'')+(cards.length?' · '+count(cards.length,'cartridge'):''))
 }catch(e){
  if(e.name==='AbortError'){end();toast('Import canceled')}else failure('Could not add music',e.message||'Check the selected files.')
 }
}
const isDrag=e=>Array.from(e.dataTransfer?.types||[]).includes('Files');
window.addEventListener('dragover',e=>{if(!isDrag(e))return;e.preventDefault();if(!dialog.open)$('drop').hidden=false});
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('drop').hidden=true});
window.addEventListener('drop',e=>{if(!isDrag(e))return;e.preventDefault();$('drop').hidden=true;if(!dialog.open&&!busy)importFiles(e.dataTransfer,'music',true)});
function sample(ts){
 durationQueue.push(...ts.filter(t=>!t.duration));
 function run(){
  while(sampling<3&&durationQueue.length){
   const t=durationQueue.shift();if(!byId.has(t.id))continue;
   const a=new Audio();a.preload='metadata';sampling++;let completed=false;
   const done=()=>{
    if(completed)return;completed=true;clearTimeout(timeout);
    if(Number.isFinite(a.duration)&&a.duration>0)t.duration=a.duration;
    for(const r of content.querySelectorAll('.row'))if(r._track===t)r.querySelector('.len').textContent=clock(t.duration);
    a.onerror=a.onloadedmetadata=null;a.removeAttribute('src');a.load();sampling--;run()
   };
   const timeout=setTimeout(done,5000);a.onerror=a.onloadedmetadata=done;a.src=url(t.file)
  }
 }
 run()
}
function playList(ts,position=0){
 if(!ts.length)return toast('Choose some tracks first.');
 queue=ts.slice();playing=queue[position];audio.pause();audio.src=url(playing.file);audio.load();updatePlayer();start()
}
function start(){
 const old=playing;audio.play().catch(e=>{if(e.name!=='AbortError'&&playing===old)toast('This browser cannot preview the track. The original is still available to export.')})
}
function pausePlay(){if(!playing)return;if(audio.paused)start();else audio.pause()}
function stop(){playing=null;audio.pause();audio.removeAttribute('src');audio.load();queue=[];updatePlayer()}
function step(dir,auto=false){
 if(!queue.length)return;
 const p=queue.indexOf(playing)+dir;
 if(auto&&p>=queue.length){audio.currentTime=0;paintRows();return}
 playList(queue,(p+queue.length)%queue.length)
}
function paintRows(){
 const running=playing&&!audio.paused;
 for(const r of content.querySelectorAll('.row')){
  const t=r._track,active=playing===t,playingHere=active&&running;
  r.classList.toggle('current',active);
  r.querySelector('.playmark').replaceChildren(svg(playingHere?'pause':'play'));
  r.querySelector('.line').setAttribute('aria-label',(playingHere?'Pause ':'Play ')+t.title)
 }
 $('toggle').setAttribute('aria-label',running?'Pause':'Play');$('toggle').replaceChildren(svg(running?'pause':'play'))
}
function timeline(){
 const duration=Number.isFinite(audio.duration)?audio.duration:playing?.duration;
 const position=audio.currentTime||0;
 $('at').textContent=clock(position);$('duration').textContent=clock(duration);
 const seek=$('seek');seek.disabled=!(duration>0);seek.max=duration||1;seek.value=position;seek.style.setProperty('--progress',(duration?100*position/duration:0)+'%')
}
function updatePlayer(){
 document.body.classList.toggle('playing',!!playing);$('deck').hidden=!playing;
 $('now').replaceChildren();if(playing)$('now').append(art(playing),column(playing.title,playing.artist||playing.album));
 timeline();paintRows()
}
$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);$('toggle').onclick=pausePlay;$('stop').onclick=stop;
$('now').onclick=()=>playing&&go('albums',albumMap.get(playing.album));$('nowMenu').onclick=()=>playing&&trackMenu(playing);
audio.ontimeupdate=audio.ondurationchange=timeline;audio.onplay=audio.onpause=paintRows;audio.onended=()=>step(1,true);
$('seek').oninput=e=>{audio.currentTime=Number(e.target.value);timeline()};
window.addEventListener('keydown',e=>{if(e.code==='Space'&&playing&&e.target===document.body&&!dialog.open){e.preventDefault();pausePlay()}});
function options(){
 open('Library');
 if(state.revision&&!state.tracks.length&&!state.cartridges.length&&!state.collections.length)rule('Restore saved copy',savePrompt,'save');
 else rule(state.revision?'Save changes on this device':'Save on this device',savePrompt,'save').disabled=!dirty&&!state.revision;
 if(state.tracks.length){
  rule('Preview on Graphite',()=>preview(state.tracks),'player');
  rule('Transfer library',()=>transfer(state.tracks),'send');
 }
 rule('Import folder',()=>{close();pick('folder')},'folder');
 rule('Open cartridge',openCard,'card');
 rule('Guide',guide,'guide');
 if(state.tracks.length||state.collections.length||state.cartridges.length)rule('Clear this tab',()=>confirm('Clear this tab?','Unsaved changes will be lost. Any saved library and original files will be kept.','Clear',()=>{
    stop();state.tracks=[];state.collections=[];state.cartridges=[];durationQueue=[];dirty=false;index();release();go('albums')
 }),'x','danger');
 if(srnd.hasPins())rule('Clear saved releases',()=>confirm('Clear saved releases?','Removes Srnd Snd bookmarks in this browser. Your music files and cartridges stay intact.','Clear',()=>{srnd.clear();render()}),'trash','danger');
 if(state.revision)rule('Remove saved copy',removeSaved,'trash','danger')
}
function savePrompt(){
 if(!state.tracks.length&&!state.collections.length&&!state.cartridges.length){
   if(state.revision){task('Restoring library',false);return restore().finally(end)}return guide()
 }
 open(state.revision?'Save changes?':'Save on this device?');
 note('This stores a copy of your music, artwork, collections and cartridge plans in this browser profile. Anyone using the profile can open it. Nothing is uploaded.');
 note('Save again after edits. Browser data can be cleared or evicted, so keep your original files. You can remove the saved copy in Library settings.');
 if(state.revision)note('This replaces the last library saved in this browser.');
 tail('Save',async()=>{
  task('Saving locally',false);
  try{
    state.revision=await StudioShelf.save(state);dirty=false;saveLabel();end();toast('Saved on this device')
  }catch(e){failure('Could not save',e.name==='ConflictError'?'Another tab changed this library. Export your edits before reloading.':'Check available browser storage or use Transfer library. Your session is still open.')}
 })
}
async function restore(){
 try{
  const saved=await StudioShelf.read();
  if(saved){Object.assign(state,saved);index();render();sample(state.tracks)}
  else if(state.revision){state.revision=null;saveLabel();toast('No saved library found.')}
 }catch{toast('Saved music is unavailable here. You can still import files for this session.')}
}
function removeSaved(){
 confirm('Remove saved copy?','Deletes only the browser copy. This tab, your original files and exported cartridges stay intact.','Remove saved copy',async()=>{
  task('Removing saved copy',false);
  try{await StudioShelf.forget(state.revision);state.revision=null;dirty=!!(state.tracks.length||state.collections.length||state.cartridges.length);saveLabel();end();toast('Saved copy removed')}
  catch{failure('Could not remove the saved copy','It may have changed in another tab. Export any edits before reloading.')}
 })
}
function guide(){
 open('Using Library');
 modal.append(el('h3','','Srnd Snd'));note('Save a release to keep its cover and track list in this browser. Releases with audio can be added to your library and copied to a cartridge. For your own music, choose Import files or drop a folder here.');
 modal.append(el('h3','','Add your music'));note('Drop files or album folders anywhere. MP3, WAV, FLAC, M4A, AAC, Ogg, Opus and AIFF can be copied. Playback depends on your browser. Select an album to change its cover.');
 modal.append(el('h3','','Make a collection'));note('Pick tracks in the order you want. Move them up or down with the arrows. Use the three dots to edit a track or send music to Graphite for a preview.');
 modal.append(el('h3','','Prepare a cartridge'));note('Enter the space your computer reports as free on that card. Library estimates what will remain after one copy. It cannot read live disk capacity. Update this value before each transfer.');
 note('Transfer makes a new folder or a ZIP to extract. Use a card reader and eject the card from your computer. Physical playback is still in development.');
 modal.append(el('h3','','Keep your work'));note('Save on this device before leaving to keep a browser copy. Changes are manual. Use Transfer library in settings for an independent backup.');
 tail('Done',close,'')
}
$('options').onclick=options;$('guide').onclick=guide;$('save').onclick=()=>state.revision&&!dirty?options():savePrompt();
window.addEventListener('beforeunload',e=>{if(dirty||busy){e.preventDefault();e.returnValue=''}});
// Transfer files only between a specific Goodymoog player tab and the Library tab that it opened, or vice versa.
let playerWindow=null,shareItems=null,waiting=false;
const home=document.documentElement.dataset.return;
$('back').href=home;
function preview(list){
 if(!list.length)return;
 let docs;
 try{docs=StudioIO.pack(list,state.collections,[])}catch(e){failure('Could not preview',e.message);return}
 const signatures=new Map(list.map(t=>[t.file,t.signature]));
 const entries=docs.map(({path,blob})=>({path,signature:signatures.get(blob),file:new File([blob],path.split('/').pop(),{type:blob.type,lastModified:blob.lastModified||Date.now()})}));
 const win=window.open(home+'#add-music','_blank');
 if(!win)return failure('Allow a new tab','Allow this site to open Graphite, then try again.');
 audio.pause();close();shareItems=entries;playerWindow=win;
 setTimeout(()=>{if(playerWindow===win&&shareItems){playerWindow=shareItems=null;toast('The preview did not connect. Try again.')}},30000)
}
window.addEventListener('message',e=>{
 if(e.origin!==location.origin)return;
 if(e.data?.gm==='panel-ready'&&playerWindow&&e.source?.top===playerWindow&&shareItems){
   e.source.postMessage({gm:'from-library',entries:shareItems},e.origin);shareItems=null;playerWindow=null
 }else if(e.data?.gm==='from-player'&&waiting&&window.opener&&e.source===window.opener&&Array.isArray(e.data.entries)){
   waiting=false;importFiles(e.data.entries)
 }
});
async function init(){
 index();render();$('surface').inert=$('add').disabled=$('options').disabled=$('open').disabled=true;
 busy=true;
 await restore();
 busy=false;$('surface').inert=$('add').disabled=$('options').disabled=$('open').disabled=false;
 if(location.hash!=='#from-player'&&(location.hash||view==='srnd'))resumeRoute();
 if(location.hash==='#from-player'&&window.opener){
  waiting=true;window.opener.postMessage({gm:'library-ready'},location.origin);
  history.replaceState(null,'',location.pathname+location.search);
  setTimeout(()=>{if(waiting){waiting=false;toast('Player session unavailable. Choose your files here.')}},30000)
 }
}
init();
})();
// READY
