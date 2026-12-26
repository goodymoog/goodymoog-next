/* Goodymoog Studio. Local files only. Pass pack() output to GraphiteTransfer.write or .zip. */
(() => {
  'use strict';
  const FORMAT = 'goodymoog-library-1';
  const MAX_SONGS = 2000, MAX_ENTRIES = 12000, MAX_GROUPS = 250;
  const MAX_INDEX = 4 * 1024 * 1024, MAX_IMAGE = 8 * 1024 * 1024;
  const AUDIO = /\.(mp3|wav|flac|m4a|aac|ogg|oga|opus|aif|aiff)$/i;
  const TYPES = new Map([['image/jpeg','jpg'],['image/png','png'],['image/gif','gif'],['image/webp','webp']]);
  const utf8 = new TextEncoder();
  const collator = new Intl.Collator(undefined, {numeric: true, sensitivity: 'base'});
  const tooLarge = () => new RangeError('Choose a smaller folder. A library holds up to 2,000 tracks.');
  const tooManyGroups = () => new RangeError('The index is too large to reopen. Export fewer collections or cartridges.');
  const check = signal => {
    if (signal?.aborted) throw new DOMException('Import canceled.', 'AbortError');
  };
  let serial = 0;
  function uid() {
    return globalThis.crypto?.randomUUID?.() || ('local-' + Date.now().toString(36) + '-' + (++serial).toString(36));
  }
  function text(value, fallback = '') {
    if (typeof value !== 'string') return fallback;
    return value.slice(0, 1024).replace(/[\x00-\x1f\x7f]/g, ' ').trim().slice(0, 160)
      .replace(/[\ud800-\udfff]/gu, '�') || fallback;
  }
  function number(n) {
    if (typeof n === 'string') n = Number(n.slice(0, 24).split('/')[0]);
    return Number.isSafeInteger(n) && n >= 0 ? n : 0;
  }
  function duration(n) { return Number.isFinite(n) && n > 0 && n < 1e9 ? n : null; }
  const folderOf = path => path.slice(0, path.lastIndexOf('/') + 1);
  function pathOf(p) {
    if (typeof p !== 'string' || !p || p.length > 4096 || p.includes('\0')) return '';
    const parts = p.replace(/\\/g, '/').normalize('NFC').split('/');
    return parts.some(s => !s || s.startsWith('.') || s === '__MACOSX') ? '' : parts.join('/');
  }
  function entry(file, path) {
    return {file, path: pathOf(path || file?.webkitRelativePath || file?.name)};
  }
  function artwork(b) {
    return b && TYPES.has(b.type) && b.size > 0 && b.size <= MAX_IMAGE && typeof b.slice === 'function' ? b : null;
  }

  // Archive extraction may lose MIME information. Inspect local sidecar bytes, never follow URLs.
  async function sidecar(file) {
    if (!file || file.size < 12 || file.size > MAX_IMAGE) return null;
    try {
      const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
      const sig = String.fromCharCode(...b);
      let type;
      if (sig.startsWith('\x89PNG\r\n\x1a\n')) type = 'image/png';
      else if (sig.startsWith('\xff\xd8\xff')) type = 'image/jpeg';
      else if (/^GIF8[79]a/.test(sig)) type = 'image/gif';
      else if (sig.startsWith('RIFF') && sig.slice(8,12) === 'WEBP') type = 'image/webp';
      if (type) return file.type === type ? file : file.slice(0, file.size, type);
    } catch { /* A missing or unreadable cover should not block a playable file. */ }
    return null;
  }

  // Read each directory until the browser reports an empty batch. Capture all roots while
  // the drop event is live, before the first await invalidates DataTransferItem access.
  async function dropped(dataTransfer, signal) {
    check(signal);
    if ((dataTransfer?.items?.length || 0) > MAX_ENTRIES || (dataTransfer?.files?.length || 0) > MAX_ENTRIES) throw tooLarge();
    const roots = [];
    for (const item of Array.from(dataTransfer?.items || [])) {
      if (item.kind && item.kind !== 'file') continue;
      let node;
      try { node = item.webkitGetAsEntry?.() || item.getAsEntry?.(); } catch {}
      if (node) roots.push({node});
      else {
        const file = item.getAsFile?.();
        if (file) roots.push({file});
      }
    }
    if (!roots.length) return Array.from(dataTransfer?.files || [], file => entry(file)).filter(e => e.path);
    const out = [];
    let visited = 0;
    async function walk(node, prefix, depth) {
      check(signal);
      if (++visited > MAX_ENTRIES || depth > 24) throw tooLarge();
      if (!node || !pathOf(node.name)) return;
      const path = prefix + node.name;
      if (node.isFile) {
        const file = await new Promise((resolve, reject) => node.file(resolve, reject));
        check(signal);
        if (file) out.push(entry(file, path));
      } else if (node.isDirectory) {
        const reader = node.createReader();
        for (;;) {
          check(signal);
          const batch = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
          check(signal);
          if (!batch.length) break;
          if (batch.length + visited > MAX_ENTRIES) throw tooLarge();
          for (const child of batch) await walk(child, path + '/', depth + 1);
        }
      }
    }
    for (const {node,file} of roots) {
      if (node) await walk(node, '', 0);
      else if (file) out.push(entry(file));
      if (out.length > MAX_ENTRIES) throw tooLarge();
    }
    check(signal);
    return out.filter(e => e.path);
  }

  async function read(entries, existing = [], onProgress = () => {}, signal) {
    check(signal);
    if (entries.length > MAX_ENTRIES || existing.length > MAX_SONGS) throw tooLarge();
    const inputs = [], files = new Map(), folderArt = new Map(), indexes = [];
    const known = new Map(existing.map(t => [t.signature, t]));
    const details = new Map(), byPath = new Map(), pictureCache = new Map(), embedded = new Map();
    const tracks = [], collections = [], cartridges = [], groups = [];
    let skipped = 0, manifestBytes = 0, artBytes = 0;
    for (const source of entries) {
      const {file,path} = source?.file ? entry(source.file, source.path) : entry(source);
      if (!file || typeof file.name !== 'string') continue;
      if (!path || !(file.size > 0)) { if (AUDIO.test(file.name)) skipped++; continue; }
      files.set(path, file);
      if (AUDIO.test(file.name)) inputs.push({file,path,signature:source?.file && source.signature});
      else if (/(^|\/)graphite\.json$/i.test(path)) indexes.push({file,path});
      else if (/^(cover|folder)\.(png|jpe?g|webp|gif)$/i.test(file.name)) {
        const base = folderOf(path);
        if (!folderArt.has(base) || /^cover\./i.test(file.name)) folderArt.set(base, file);
      }
    }
    if (inputs.length > MAX_SONGS || indexes.length > 20) throw tooLarge();
    for (const {file,path} of indexes) {
      check(signal);
      if (file.size > MAX_INDEX) continue;
      manifestBytes += file.size;
      if (manifestBytes > MAX_INDEX * 4) throw tooLarge();
      const base = folderOf(path);
      let data;
      try { data = JSON.parse((await file.text()).replace(/^\uFEFF/, '')); } catch { continue; }
      check(signal);
      if (data?.format !== FORMAT || !Array.isArray(data.tracks)) continue;
      const resolved = new Map();
      for (const tag of data.tracks.slice(0, MAX_SONGS)) {
        const relative = pathOf(tag?.path);
        if (!relative) continue;
        const key = base + relative;
        if (!files.has(key) || details.has(key)) continue;
        const art = pathOf(tag.cover);
        details.set(key, {tag, art:art ? files.get(base + art) : null, order:details.size});
        resolved.set(relative, key);
      }
      for (const kind of ['collections','cartridges']) {
        if (!Array.isArray(data[kind])) continue;
        for (const item of data[kind].slice(0, MAX_GROUPS)) {
          const name = text(item?.name);
          if (!name || !Array.isArray(item.tracks)) continue;
          const paths = new Set();
          for (const p of item.tracks.slice(0, MAX_SONGS)) {
            const target = resolved.get(pathOf(p));
            if (target) paths.add(target);
          }
          if (paths.size) groups.push({kind,name,paths,capacity:number(item.capacity)});
        }
      }
    }
    inputs.sort((a,b) => (details.get(a.path)?.order ?? Infinity) - (details.get(b.path)?.order ?? Infinity)
      || collator.compare(a.path, b.path));
    async function coverOf(file) {
      if (!file) return null;
      if (!pictureCache.has(file)) pictureCache.set(file, await sidecar(file));
      return pictureCache.get(file);
    }
    // Avoid duplicating the same embedded cover across tracks. Never assume equal size means equal pixels.
    async function share(b, album) {
      if (!b) return null;
      const key = JSON.stringify([album,b.type,b.size]);
      const prev = embedded.get(key);
      if (prev && prev !== b) {
        try {
          const a = new Uint8Array(await prev.arrayBuffer()), c = new Uint8Array(await b.arrayBuffer());
          if (a.length === c.length && a.every((v,i) => v === c[i])) return prev;
        } catch { return null; }
      } else if (prev) return prev;
      embedded.set(key, b);
      artBytes += b.size;
      if (artBytes > 256 * 1024 * 1024) throw new RangeError('Too much embedded artwork. Import fewer albums at once.');
      return b;
    }
    for (let i = 0; i < inputs.length; i++) {
      check(signal);
      const {file,path} = inputs[i];
      const signature = inputs[i].signature || JSON.stringify([path,file.size,file.lastModified]);
      let track = known.get(signature);
      if (track) skipped++;
      else {
        if (existing.length + tracks.length >= MAX_SONGS) throw tooLarge();
        const {tag,art} = details.get(path) || {};
        let meta = {};
        try { meta = await window.readAudioTags(file) || {}; } catch { /* Fall back to file and folder names. */ }
        check(signal);
        const stem = text(file.name.replace(AUDIO, ''), 'Untitled');
        const folder = text(path.split('/').at(-2), 'Unknown album');
        const album = text(tag?.album, text(meta.album, folder));
        const image = await coverOf(art) || await share(artwork(meta.artwork), album) || await coverOf(folderArt.get(folderOf(path)));
        track = {
          id:uid(), file, signature, title:text(tag?.title,text(meta.title,stem)),
          artist:typeof tag?.artist === 'string' ? text(tag.artist) : text(meta.artist), album,
          number:number(tag?.number ?? meta.track), year:typeof tag?.year === 'string' ? text(tag.year) : text(meta.year),
          artwork:image, duration:duration(tag?.duration)
        };
        known.set(signature, track);
        tracks.push(track);
      }
      byPath.set(path, track.id);
      check(signal);
      onProgress(i + 1, inputs.length, file.name);
      if (i % 12 === 11) await new Promise(resolve => setTimeout(resolve, 0));
    }
    check(signal);
    for (const {kind,name,paths,capacity} of groups) {
      const ids = [...paths].map(p => byPath.get(p)).filter(Boolean);
      if (!ids.length) continue;
      const target = kind === 'collections' ? collections : cartridges;
      if (target.length >= MAX_GROUPS) throw tooManyGroups();
      const group = {id:uid(), name, ids};
      if (target === cartridges) group.capacity = capacity;
      target.push(group);
    }
    return {tracks,collections,cartridges,skipped};
  }

  function safe(s, max = 60) {
    const name = text(s).normalize('NFC').replace(/[\\/:*?"<>|\x00-\x1f\x7f-\x9f]/g, '-')
      .replace(/\s+/g, ' ').slice(0,max).replace(/[\ud800-\udbff]$/, '').replace(/^[. ]+|[. ]+$/g, '');
    return /^(con|prn|aux|nul|conin\$|conout\$|com[1-9¹²³]|lpt[1-9¹²³])([ .]|$)/i.test(name) ? '_' + name : name || 'Untitled';
  }
  function build(tracks, collections, cartridges, countOnly) {
    if (tracks.length > MAX_SONGS) throw tooLarge();
    const files = [], paths = new Map(), covers = new Map(), dirs = new Map(), meta = [];
    let bytes = 0, referenceBytes = 0;
    function push(path, data) {
      const isText = typeof data === 'string';
      const length = isText ? utf8.encode(data).length : data.size;
      if (path === 'graphite.json' && length > MAX_INDEX) throw tooManyGroups();
      bytes += length;
      if (!Number.isSafeInteger(bytes)) throw new RangeError('Selection is too large.');
      if (!countOnly) files.push({path,blob:isText ? new Blob([data],{type:path === 'graphite.json' ? 'application/json' : 'text/plain;charset=UTF-8'}) : data});
    }
    for (const t of tracks) {
      const ext = t.file?.name?.match(AUDIO)?.[0].toLowerCase();
      if (!ext || !t.file.size || !t.id || paths.has(t.id)) throw new Error('Each track needs a unique ID and an audio file.');
      const album = text(t.album, 'Unknown album'), title = text(t.title, 'Untitled');
      if (!dirs.has(album)) dirs.set(album, String(dirs.size + 1).padStart(3,'0') + ' ' + safe(album,50));
      const path = 'Music/' + dirs.get(album) + '/' + String(paths.size + 1).padStart(4,'0') + ' ' + safe(title) + ext;
      paths.set(t.id,path); push(path,t.file);
      if (t.artwork && !covers.has(t.artwork)) {
        if (!artwork(t.artwork)) throw new Error('Choose PNG, JPEG, WebP or GIF artwork up to 8 MiB.');
        const image = 'Artwork/' + String(covers.size + 1).padStart(4,'0') + '.' + TYPES.get(t.artwork.type);
        covers.set(t.artwork,image); push(image,t.artwork);
      }
      const item = {title,artist:text(t.artist),album,number:number(t.number),year:text(t.year),path,cover:covers.get(t.artwork) || null};
      if (duration(t.duration)) item.duration = t.duration;
      meta.push(item);
    }
    function encodeGroups(source, isCard) {
      const saved = [];
      for (const group of source) {
        if (!Array.isArray(group?.ids)) continue;
        if (group.ids.length > MAX_SONGS) throw tooLarge();
        const refs = [...new Set(group.ids)].map(id => paths.get(id)).filter(Boolean);
        if (!refs.length) continue;
        for (const p of refs) referenceBytes += p.length;
        if (saved.length >= MAX_GROUPS || referenceBytes > MAX_INDEX) throw tooManyGroups();
        const name = text(group.name, isCard ? 'Cartridge' : 'Collection');
        if (isCard) saved.push({name,capacity:number(group.capacity),tracks:refs});
        else {
          saved.push({name,tracks:refs});
          const path = 'Playlists/' + String(saved.length).padStart(3,'0') + ' ' + safe(name) + '.m3u8';
          push(path,'#EXTM3U\n' + refs.map(p => '../' + p + '\n').join(''));
        }
      }
      return saved;
    }
    const index = {format:FORMAT,tracks:meta,collections:encodeGroups(collections,false)};
    const cards = encodeGroups(cartridges,true);
    if (cards.length) index.cartridges = cards;
    push('graphite.json',JSON.stringify(index,null,2));
    return countOnly ? bytes : files;
  }

  function pack(tracks, collections = [], cartridges = []) { return build(tracks, collections, cartridges, false); }
  function measure(tracks, collections = [], cartridges = []) { return build(tracks, collections, cartridges, true); }
  window.StudioIO = Object.freeze({read,dropped,pack,measure});
})();
