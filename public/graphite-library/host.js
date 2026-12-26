/* The Graphite toolbar owns the panel. The existing Graphite engine owns playback. */
(() => {
 'use strict';
 const trigger=document.getElementById('gmAddMusic');
 if(!trigger){
   if(window.top===window)location.replace((document.documentElement.dataset.return||'/graphite')+'#add-music');
   return;
 }
 const box=document.createElement('dialog'), frame=document.createElement('iframe');
 box.id='gmMusicMenu';box.setAttribute('aria-label','Add music');
 frame.title='Add music';frame.allow='autoplay';box.append(frame);document.body.append(box);
 const drop=document.createElement('div');drop.id='gmMusicDrop';drop.hidden=true;drop.textContent='Drop music on Graphite';document.body.append(drop);
 const labels=['Add music','Ajouter de la musique','Añadir música','Musik hinzufügen','Aggiungi musica','Adicionar música','Προσθήκη μουσικής'];
 function label(){
   const title=labels[lang]||labels[0];trigger.title=frame.title=title;
   trigger.setAttribute('aria-label',title);box.setAttribute('aria-label',title);trigger.querySelector('span').textContent=title;
 }
 label();new MutationObserver(label).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 const small=()=>innerWidth<=740||innerHeight<530;
 let ready=false,loaded=false,expanded=false,preferred=372,listHeight=370,api;
 function size(){
   if(!box.open)return;
   const btn=trigger.getBoundingClientRect(),compact=small();
   box.toggleAttribute('data-full',loaded||expanded);
   const top=innerHeight<480?10:Math.ceil(btn.bottom+9);
   const w=box.offsetWidth;
   const margin=Math.max(16,Math.min(58,innerWidth*.0335));
   const right=innerWidth-w-margin;
   const left=compact?(innerWidth-w)/2:Math.max(12,Math.min(right,Math.max(btn.left-18,el('unit').getBoundingClientRect().right+16)));
   box.style.left=Math.round(left)+'px';box.style.top=top+'px';
   box.style.height=Math.min(innerHeight-top-12,expanded?555:loaded?listHeight:preferred)+'px';
 }
 const show=()=>{
   if(box.open)return;
   if(window.graphiteRepair?.active||window.graphiteAssembly?.active)return;
   takeOver();release(true);
   if(!ready){frame.src='/graphite-library/index.html?panel';ready=true}
   if(small())box.showModal();else box.show();
   el('desk').classList.add('music-open');
   trigger.setAttribute('aria-expanded','true');size();
   if(api)api.focus();
 };
 function hide(focus=true){
   if(api?.busy())return;
   if(box.open)box.close();
   if(focus)trigger.focus({preventScroll:true});
 }
 // Add music goes straight to Srnd Snd. Keep the panel for local drops and playback previews.
 trigger.removeAttribute('aria-haspopup');trigger.removeAttribute('aria-controls');
 trigger.removeAttribute('aria-expanded');
 trigger.onclick=e=>{
   if(api?.busy())return;
   if(positions.size||loaded||e.metaKey||e.ctrlKey||e.shiftKey)window.open('/srnd-snd','_blank','noopener');
   else window.top.location.assign('/srnd-snd');
 };
 trigger.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key))e.stopPropagation()});
 box.addEventListener('cancel',e=>{if(api?.busy())e.preventDefault()});
 box.addEventListener('close',()=>{if(box.open)return;el('desk').classList.remove('music-open');trigger.setAttribute('aria-expanded','false');api?.dismiss()});
 box.addEventListener('click',e=>{if(e.target===box)hide()});
 document.addEventListener('pointerdown',e=>{if(box.open&&!box.contains(e.target)&&!trigger.contains(e.target))hide(false)},true);
 document.addEventListener('keydown',e=>{if(box.open&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();hide()}},true);
 window.addEventListener('resize',size);
 const dragFiles=e=>Array.from(e.dataTransfer?.types||[]).includes('Files');
 document.addEventListener('dragover',e=>{if(!dragFiles(e))return;e.preventDefault();if(!document.querySelector('dialog[open]'))drop.hidden=false});
 document.addEventListener('dragleave',e=>{if(!e.relatedTarget)drop.hidden=true});
 let pending=null;
 document.addEventListener('drop',e=>{
   if(!dragFiles(e))return;e.preventDefault();drop.hidden=true;
   if(document.querySelector('dialog[open]:not(#gmMusicMenu)')||api?.busy())return;
   show();if(!box.open)return;
   const entries=Array.from(e.dataTransfer.items||[],item=>item.webkitGetAsEntry?.()).filter(Boolean);
   const files=Array.from(e.dataTransfer.files);
   if(api)api.drop(entries,files);else pending=[entries,files]
 });
 const builtIns=collection.length;
 const savedSleeve=sleeve, savedPages=getPages, savedArtist=artistName;
 let positions=new Map(),playlist=null;
 const originalAdvance=advance, originalSelect=setSong;
 setSong=function(...args){playlist=null;return originalSelect(...args)};
 advance=function(dir,auto=false){
   const list=playlist, pos=list?.indexOf(current().local)??-1;
   if(tour||aiQueue||pos<0)return originalAdvance(dir,auto);
   if(auto&&pos+dir>=list.length){
     playing=false;elapsed=current().sec||0;sound.pause();refresh();notify();return
   }
   const dest=list[mod(pos+dir,list.length)],indices=positions.get(dest);
   if(!indices){playlist=null;return originalAdvance(dir,auto)}
   [pick,row]=indices;setSong(pick,row,playing,dir);playlist=list;notify()
 };
 const images=new Map();
 function coverImage(url){
   if(!url)return;
   let img=images.get(url);
   if(!img){
     if(images.size>14)images.delete(images.keys().next().value);
     img=new Image();img.decoding='async';img.src=url;images.set(url,img)
   }
   return img.naturalWidth&&img.complete?img:null;
 }
 sleeve=function(i,x,y,d,alpha=1){
   const a=albumAt(i);
   if(!a.mine)return savedSleeve(i,x,y,d,alpha);
   const t=a===collection[album]?current():a.tracks[0];
   const img=coverImage(t.cover||a.cover);
   fade(upper,alpha,()=>{
     if(img){
       const r=Math.min(img.naturalWidth,img.naturalHeight);
       upper.drawImage(img,(img.naturalWidth-r)/2,(img.naturalHeight-r)/2,r,r,x,y,d,d);
     }else{
       upper.save();
       const g=upper.createLinearGradient(x,y,x+d*.7,y+d);g.addColorStop(0,'#504f4b');g.addColorStop(1,'#222323');
       upper.fillStyle=g;upper.fillRect(x,y,d,d);
       upper.strokeStyle='#dfded872';upper.lineWidth=d/390;
       for(let j=0;j<10;j++){upper.beginPath();upper.arc(x+d*.5,y+d*.50,d*(.24+.021*j),0,Math.PI*2);upper.stroke()}
       upper.fillStyle='#d8d6d1';upper.beginPath();upper.arc(x+d*.5,y+d*.50,d*.12,0,Math.PI*2);upper.fill();
       upper.fillStyle='#282927';upper.beginPath();upper.arc(x+d*.5,y+d*.50,d*.014,0,Math.PI*2);upper.fill();upper.restore()
     }
   })
 };
 artistName=function(a){return a?.mine?((a===collection[album]?current().artist:a.artist)||'—'):savedArtist(a)};
 getPages=function(){
   const t=current();if(!t.local)return savedPages();
   return [{name:'File info',rows:[['Format',t.format],['Duration',t.sec?time(t.sec):'–:––'],['File size',(t.bytes/1000000).toFixed(2)+' MB'],['Track',albumOrder()]]},
     {name:'Credits',rows:[['Title',t.title],['Artist',t.artist||'—'],['Album',t.album]]}];
 };
 function notify(){
   const t=current();
   api?.playing(t.local||null,playing);
 }
 for(const evt of ['play','pause','ended','emptied','loadedmetadata','error'])sound.addEventListener(evt,notify);
 function locate(target,play){
   takeOver();release(true);turnTo(0,true);
   const [a,i]=positions.get(target)||[0,2];
   aiQueue=null;inserted=true;transition=move=textChange=morph=null;
   pick=a;row=i;pageIndex=0;state='play';beforeSettings='play';idleBefore='play';
   setSong(a,i,play);textChange=null;notify()
 }
 function mount(items,url,preferredTrack){
   if(tour)endTour();
   const old=current(),active=old.local;
   const records=new Map();positions=new Map();
   for(const t of items){
     let record=records.get(t.album);
     if(!record){
       record={mine:true,title:t.album,artist:t.artist,cover:null,tracks:[]};
       records.set(t.album,record)
     }
     const cover=t.artwork?url(t.artwork):null;
     if(!record.cover&&cover)record.cover=cover;
     record.tracks.push({local:t,title:t.title,album:t.album,artist:t.artist,cover,format:t.file.name.split('.').pop().toUpperCase(),
       url:url(t.file),sec:t.duration||(active===t?old.sec:null),bytes:t.file.size})
   }
   let idx=builtIns;
   for(const r of records.values()){
     r.tracks.sort((a,b)=>(a.local.number||9999)-(b.local.number||9999));
     r.tracks.forEach((t,i)=>positions.set(t.local,[idx,i]));idx++
   }
   collection.splice(builtIns,collection.length-builtIns,...records.values());
   if(!items.length)images.clear();
   if(playlist)playlist=playlist.filter(t=>positions.has(t));
   if(active&&positions.has(active)&&!preferredTrack){
     [album,song]=positions.get(active);pick=album;row=song;refresh();notify()
   }else if(preferredTrack||active){
     // Restore a valid current() before setSong inspects the outgoing track.
     album=pick=0;song=row=2;
     locate(preferredTrack||items[0],false)
   }else{
     if(pick>=collection.length){pick=album;row=song}
     row=Math.min(row,collection[pick].tracks.length-1);move=null;refresh()
   }
 }
 window.graphiteMusic={
   connect(child){
     api=child;size();if(box.open)api.focus();
     if(pending){const args=pending;pending=null;api.drop(...args)}
   },
   layout(filled,more,h){loaded=filled;expanded=more;if(!more&&h>160){
       if(!loaded)preferred=Math.ceil(h)+2;
       else listHeight=Math.max(228,Math.min(546,Math.ceil(h)+4))
     }
     size()},
   mount,
   play(t,start=true,order){
     if(!positions.has(t))return;
     if(current().local===t&&inserted&&state==='play'){if(playing!==start)toggle();notify()}
     else locate(t,start);
     if(order!==undefined)playlist=order?.filter(x=>positions.has(x))||null;
     if(small()&&start)hide()
   },
   duration(t){const p=positions.get(t);if(p&&t.duration)collection[p[0]].tracks[p[1]].sec=t.duration},
   close:hide
 };
 function linked(){
   let hash=location.hash;
   try{if(parent!==window)hash=parent.location.hash||hash}catch{}
   if(hash==='#add-music')show();
 }
 try{parent.addEventListener('hashchange',linked)}catch{}
 linked()
})();
