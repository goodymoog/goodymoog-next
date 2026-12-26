/* Optional, origin-local Library. No files are stored until save() is called. */
(() => {
  'use strict';
  const database = 'goodymoog-graphite-studio';
  const known = new WeakMap();
  const token = () => crypto.getRandomValues(new Uint32Array(4)).join('-');

  function check(ok) {
    if (!ok) throw new TypeError('The library contains invalid or missing data.');
  }
  function text(value) { check(typeof value === 'string'); return value; }
  function id(value) { check(text(value).length > 0); return value; }
  function tag(value) { check(value == null || typeof value === 'string' || Number.isFinite(value)); return value ?? null; }

  // Whitelist fields and snapshot mutable lists before opening IndexedDB.
  function snapshot(input) {
    const ids = new Set();
    const revision = input.revision === null ? null : id(input.revision);
    check(Array.isArray(input.tracks));
    const tracks = Array.from(input.tracks, t => {
      check(!ids.has(id(t.id)) && t.file instanceof File);
      ids.add(t.id);
      check(t.artwork == null || t.artwork instanceof Blob);
      check(t.duration == null || (Number.isFinite(t.duration) && t.duration >= 0));
      return {
        id:t.id, file:t.file, signature:text(t.signature), title:text(t.title),
        artist:text(t.artist), album:text(t.album), number:tag(t.number), year:tag(t.year),
        artwork:t.artwork ?? null, duration:t.duration ?? null
      };
    });
    function groups(list, cartridge) {
      const seen = new Set();
      check(Array.isArray(list));
      return Array.from(list, group => {
        check(!seen.has(id(group.id)) && Array.isArray(group.ids));
        seen.add(group.id);
        const refs = Array.from(group.ids);
        check(refs.every(ref => ids.has(ref)) && refs.length === new Set(refs).size);
        const item = {id:group.id, name:text(group.name), ids:refs};
        if (cartridge) {
          check(Number.isSafeInteger(group.capacity) && group.capacity >= 0);
          item.capacity = group.capacity;
        }
        return item;
      });
    }
    return {revision, tracks, collections:groups(input.collections), cartridges:groups(input.cartridges, true)};
  }

  // Issue all requests synchronously inside the read callback, including on Safari.
  // The revision check and the media writes share a single serializable transaction.
  function transaction(mode, work) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open(database, 1);
      let blocked = false;
      open.onblocked = () => {
        blocked = true;
        reject(new Error('Close other Library tabs and retry.'));
      };
      open.onerror = () => reject(open.error);
      open.onupgradeneeded = () => {
        open.result.createObjectStore('library');
        open.result.createObjectStore('media');
      };
      open.onsuccess = () => {
        const db = open.result;
        if (blocked) return db.close();
        let tx, result, failure;
        try {
          tx = db.transaction(['library','media'], mode);
          tx.oncomplete = () => resolve(result);
          tx.onabort = () => reject(failure || tx.error || new Error('Library storage was interrupted.'));
          const head = tx.objectStore('library'), media = tx.objectStore('media');
          const current = head.get('current');
          current.onsuccess = () => {
            try { result = work(current.result, head, media); }
            catch (error) { failure = error; tx.abort(); }
          };
        } catch (error) { reject(error); }
        finally { db.close(); }
      };
    });
  }

  function match(previous, revision) {
    if (revision !== (previous === undefined ? null : id(previous.revision))) {
      const err = new Error('The saved library changed. Reload before saving or removing it.');
      err.name = 'ConflictError';
      throw err;
    }
  }

  async function read() {
    const files = new Map();
    const data = await transaction('readonly', (current, head, media) => {
      if (current === undefined) return null;
      id(current.revision);
      check(Array.isArray(current.tracks));
      for (const t of current.tracks) {
        for (const key of [id(t.file), t.artwork === null ? null : id(t.artwork)]) {
          if (key && !files.has(key)) files.set(key, media.get(key));
        }
      }
      return current;
    });
    if (!data) return null;
    for (const [key, request] of files) {
      const record = request.result;
      check(record && record.blob instanceof Blob && record.blob.size === record.size);
      const {blob, name, lastModified, type} = record;
      check(blob.type === type);
      let value = blob;
      if (key.startsWith('f-')) {
        check(Number.isSafeInteger(lastModified));
        value = new File([blob], text(name), {type, lastModified});
      } else check(key.startsWith('a-'));
      files.set(key, value);
      known.set(value, key);
    }
    for (const t of data.tracks) {
      check(t.file.startsWith('f-') && (t.artwork === null || t.artwork.startsWith('a-')));
      t.file = files.get(t.file);
      t.artwork = t.artwork === null ? null : files.get(t.artwork);
    }
    return snapshot(data);
  }

  async function save(input) {
    const data = snapshot(input), files = new Map();
    // Immutable blobs keep opaque identities across metadata edits and shared album covers.
    function keyFor(blob, kind) {
      if (!blob) return null;
      let key = known.get(blob);
      if (!key || !key.startsWith(kind)) {
        key = kind + token();
        known.set(blob, key);
      }
      files.set(key, blob);
      return key;
    }
    for (const t of data.tracks) {
      t.file = keyFor(t.file, 'f-');
      t.artwork = keyFor(t.artwork, 'a-');
    }
    return transaction('readwrite', (previous, head, media) => {
      match(previous, data.revision);
      const old = new Set();
      for (const t of previous?.tracks || []) {
        old.add(id(t.file));
        if (t.artwork !== null) old.add(id(t.artwork));
      }
      for (const key of old) if (!files.has(key)) media.delete(key);
      for (const [key, value] of files) {
        if (old.has(key)) continue;
        const {type, size} = value;
        const record = {type, size, blob:value.slice(0, size, type)};
        // Store the File attributes separately. Some engines only restore a Blob.
        if (key.startsWith('f-')) {
          record.name = value.name;
          record.lastModified = value.lastModified;
        }
        media.put(record, key);
      }
      data.revision = token();
      head.put(data, 'current');
      return data.revision;
    });
  }

  async function forget(revision) {
    return transaction('readwrite', (previous, head, media) => {
      match(previous, revision);
      head.clear();
      media.clear();
      return true;
    });
  }

  window.StudioShelf = Object.freeze({read, save, forget});
})();
