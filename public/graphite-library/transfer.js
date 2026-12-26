/* Graphite local transfer. No network, dependencies or source-file mutations. */
(() => {
  'use strict';

  const BLOCK = 512 * 1024;
  const MAX_ARCHIVE = 512 * 1024 * 1024;
  const MAX_ZIP_FILES = 2000;
  const MAX_WRITE_FILES = 10000;
  const utf8 = new TextEncoder();
  const reserved = /^(?:CON|PRN|AUX|NUL|CONIN\$|CONOUT\$|COM[1-9¹²³]|LPT[1-9¹²³])(?: *\.|$)/i;
  const invalid = /[\u0000-\u001f\u007f-\u009f\\:*?"<>|\ud800-\udfff]/u;

  function check(signal) {
    if (signal?.aborted) throw new DOMException('Transfer canceled.', 'AbortError');
  }

  function prepare(files, isZip, progress, signal) {
    check(signal);
    const countLimit = isZip ? MAX_ZIP_FILES : MAX_WRITE_FILES;
    if (!Array.isArray(files) || !files.length) throw new TypeError('Select files to transfer.');
    if (files.length > countLimit) throw new RangeError('Transfer at most ' + countLimit + ' files at once.');
    if (progress != null && typeof progress !== 'function') throw new TypeError('Invalid progress callback.');

    const entries = [];
    const names = new Map();
    let total = 0;
    let archiveSize = 22;
    for (const item of files) {
      const path = item?.path;
      const blob = item?.blob;
      if (typeof path !== 'string' || !path || path.length > 240) {
        throw new TypeError('Use a nonempty relative path up to 240 characters.');
      }
      if (!(blob instanceof Blob)) throw new TypeError('Each transfer item needs a file or blob.');
      const parts = path.normalize('NFC').split('/');
      if (parts.length > 16) throw new RangeError('Use at most 16 path components.');
      let full = '';
      for (let i = 0; i < parts.length; ++i) {
        const part = parts[i];
        if (!part || /^ |[ .]$/.test(part) || invalid.test(part) || reserved.test(part) ||
            utf8.encode(part).length > 255) {
          throw new TypeError('Unsafe or incompatible file name in ' + path);
        }
        full += (i ? '/' : '') + part;
        const key = full.toUpperCase().normalize('NFC');
        const directory = i < parts.length - 1;
        if (names.has(key)) {
          if (!directory || names.get(key) !== full) {
            throw new Error('Duplicate or conflicting file name: ' + full);
          }
        } else {
          names.set(key, directory ? full : null);
        }
      }
      const name = isZip ? utf8.encode(full) : null;
      total += blob.size;
      if (!Number.isSafeInteger(total)) throw new RangeError('The transfer is too large.');
      if (isZip) {
        archiveSize += 30 + 46 + 2 * name.length + blob.size;
        if (archiveSize > MAX_ARCHIVE) {
          throw new RangeError('The ZIP exceeds 512 MiB. Choose a folder or transfer fewer files at once.');
        }
      }
      entries.push({parts, name, blob});
    }
    let bytes = 0;
    function report(delta) {
      bytes += delta;
      progress?.(bytes, total);
      check(signal);
    }
    report(0);
    return {entries, report};
  }

  const two = n => String(n).padStart(2, '0');

  // Test for both files and directories. A permissions or I/O error must stop the copy.
  async function exists(parent, name, directory) {
    try {
      if (directory) await parent.getDirectoryHandle(name, {create: false});
      else await parent.getFileHandle(name, {create: false});
      return true;
    } catch (error) {
      if (error.name === 'NotFoundError') return false;
      if (error.name === 'TypeMismatchError') return true;
      throw error;
    }
  }

  async function newFolder(parent, signal) {
    const t = new Date();
    const date = [t.getFullYear(), two(t.getMonth() + 1), two(t.getDate())].join('-');
    const time = [t.getHours(), t.getMinutes(), t.getSeconds()].map(two).join('-');
    // The browser's create flag is not exclusive. Use a fresh nonce plus an existence check.
    for (let attempt = 0; attempt < 8; ++attempt) {
      check(signal);
      const nonce = Array.from(crypto.getRandomValues(new Uint8Array(6)),
        n => n.toString(16).padStart(2, '0')).join('');
      const name = 'Graphite ' + date + ' ' + time + ' ' + nonce;
      if (await exists(parent, name, true)) continue;
      check(signal);
      const folder = await parent.getDirectoryHandle(name, {create: true});
      return {folder, name};
    }
    throw new Error('Could not create a unique Graphite folder.');
  }

  async function write(dirHandle, files, progress, signal) {
    const {entries, report} = prepare(files, false, progress, signal);
    const {folder, name} = await newFolder(dirHandle, signal);
    const dirs = new Map();
    for (const {parts, blob} of entries) {
      let parent = folder;
      let key = '';
      for (const part of parts.slice(0, -1)) {
        check(signal);
        key += '/' + part;
        if (!dirs.has(key)) {
          if (await exists(parent, part, true)) throw new Error('Folder already exists: ' + part);
          check(signal);
          dirs.set(key, await parent.getDirectoryHandle(part, {create: true}));
        }
        parent = dirs.get(key);
      }
      check(signal);
      const leaf = parts[parts.length - 1];
      if (await exists(parent, leaf, false)) throw new Error('Refusing to overwrite ' + leaf);
      check(signal);
      const handle = await parent.getFileHandle(leaf, {create: true});
      check(signal);
      const stream = await handle.createWritable({mode: 'exclusive', keepExistingData: true});
      let tail = 0;
      try {
        check(signal);
        if (handle.getFile && (await handle.getFile()).size !== 0) {
          throw new Error('Refusing to overwrite ' + leaf);
        }
        for (let offset = 0; offset < blob.size; offset += BLOCK) {
          check(signal);
          const bytes = new Uint8Array(await blob.slice(offset, offset + BLOCK).arrayBuffer());
          check(signal);
          await stream.write(bytes);
          if (offset + bytes.length === blob.size) tail = bytes.length;
          else report(bytes.length);
        }
        check(signal);
        await stream.close();
      } catch (error) {
        try { await stream.abort(); } catch { /* Preserve the original failure. */ }
        throw error;
      }
      report(tail);
    }
    return name;
  }

  // ZIP method 0, UTF-8 names, standard CRC-32. No ZIP64 is needed under these limits.
  const crcTable = Uint32Array.from({length: 256}, (_, n) => {
    for (let i = 0; i < 8; ++i) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0);
    return n;
  });

  function record(length) {
    const bytes = new Uint8Array(length);
    const view = new DataView(bytes.buffer);
    return {
      bytes,
      u16: (i, n) => view.setUint16(i, n, true),
      u32: (i, n) => view.setUint32(i, n, true)
    };
  }

  async function zip(files, progress, signal) {
    const {entries, report} = prepare(files, true, progress, signal);
    const locals = [];
    const index = [];
    let offset = 0, indexSize = 0;
    const now = new Date();
    for (const {name, blob} of entries) {
      check(signal);
      let crc = 0xffffffff;
      for (let i = 0; i < blob.size; i += BLOCK) {
        check(signal);
        const chunk = new Uint8Array(await blob.slice(i, i + BLOCK).arrayBuffer());
        check(signal);
        for (let k = 0; k < chunk.length; ++k) crc = crcTable[(crc ^ chunk[k]) & 255] ^ (crc >>> 8);
        report(chunk.length);
      }
      crc = (crc ^ 0xffffffff) >>> 0;
      const modified = new Date(blob.lastModified);
      const d = modified.getFullYear() >= 1980 && modified.getFullYear() <= 2107 ? modified : now;
      const local = record(30);
      local.u32(0, 0x04034b50);
      local.u16(4, 20);
      local.u16(6, 0x0800);
      local.u16(10, (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1));
      local.u16(12, ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate());
      local.u32(14, crc);
      local.u32(18, blob.size);
      local.u32(22, blob.size);
      local.u16(26, name.length);
      const central = record(46);
      central.u32(0, 0x02014b50);
      central.u16(4, 20);
      central.bytes.set(local.bytes.subarray(4), 6);
      central.u32(42, offset);
      locals.push(local.bytes, name, blob);
      index.push(central.bytes, name);
      offset += 30 + name.length + blob.size;
      indexSize += 46 + name.length;
    }
    const end = record(22);
    end.u32(0, 0x06054b50);
    end.u16(8, entries.length);
    end.u16(10, entries.length);
    end.u32(12, indexSize);
    end.u32(16, offset);
    check(signal);
    return new Blob([...locals, ...index, end.bytes], {type: 'application/zip'});
  }

  window.GraphiteTransfer = Object.freeze({write, zip});
})();
