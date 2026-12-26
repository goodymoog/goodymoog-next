// Local, best-effort tag reader. Text is untrusted: render it with textContent.
(() => {
  'use strict';
  const MiB = 1024 * 1024, MAX_ART = 8 * MiB, MAX_TAG = 12 * MiB;
  const str = (b, i, n) => String.fromCharCode(...b.subarray(i, i + n));
  const u16 = (b, i) => b[i] * 256 + b[i + 1];
  const u32 = (b, i) => u16(b, i) * 65536 + u16(b, i + 2);
  const le32 = (b, i) => b[i] + b[i + 1] * 256 + b[i + 2] * 65536 + b[i + 3] * 16777216;
  const syncsafe = (b, i) => {
    if (i + 4 > b.length || (b[i] | b[i + 1] | b[i + 2] | b[i + 3]) & 128) return -1;
    return b[i] * 2097152 + b[i + 1] * 16384 + b[i + 2] * 128 + b[i + 3];
  };
  const decoders = ['windows-1252', 'utf-16le', 'utf-16be', 'utf-8'].map(s => new TextDecoder(s));
  function decode(bytes, encoding = 3) {
    if (encoding === 1 && bytes[0] === 254 && bytes[1] === 255) encoding = 2;
    if (!decoders[encoding]) return '';
    return decoders[encoding].decode(bytes.subarray(0, 8192)).split('\0', 1)[0]
      .replace(/[\x01-\x1f\x7f]/g, ' ').trim().slice(0, 1024);
  }

  function deunsync(b) {
    const out = new Uint8Array(b.length);
    let k = 0;
    for (let i = 0; i < b.length; i++) {
      out[k++] = b[i];
      if (b[i] === 255 && b[i + 1] === 0) i++;
    }
    return out.subarray(0, k);
  }

  function imageType(b) {
    if (b.length < 12 || b.length > MAX_ART) return '';
    if (b[0] === 255 && b[1] === 216 && b[2] === 255) return 'image/jpeg';
    if (u32(b, 0) === 0x89504e47 && u32(b, 4) === 0x0d0a1a0a) return 'image/png';
    if (['GIF87a', 'GIF89a'].includes(str(b, 0, 6))) return 'image/gif';
    if (str(b, 0, 4) === 'RIFF' && str(b, 8, 4) === 'WEBP') return 'image/webp';
    return '';
  }

  const id3Fields = {
    TIT2:'title', TT2:'title', TPE1:'artist', TP1:'artist', TALB:'album', TAL:'album',
    TPE2:'albumArtist', TP2:'albumArtist', TRCK:'track', TRK:'track',
    TDRC:'year', TYER:'year', TYE:'year'
  };
  function id3Picture(frame, legacy, addPicture) {
    const encoding = frame[0];
    if (encoding > 3) return;
    let pos = legacy ? 4 : frame.indexOf(0, 1) + 1;
    if (!pos || pos >= frame.length) return;
    const type = frame[pos++];
    const step = encoding === 1 || encoding === 2 ? 2 : 1;
    // Description terminators must align to code units, including the optional BOM.
    for (let end = Math.min(frame.length, pos + 65536); pos < end; pos += step) {
      if (!frame[pos] && (step === 1 || frame[pos + 1] === 0)) {
        addPicture(frame.subarray(pos + step), type);
        return;
      }
    }
  }

  function id3(b, version, flags, put, addPicture) {
    if (version < 2 || version > 4 || (version === 2 && flags & 64)) return;
    if (version < 4 && flags & 128) b = deunsync(b);
    let pos = 0;
    if (flags & 64) {
      pos = version === 3 ? u32(b, 0) + 4 : syncsafe(b, 0);
      if (!(pos >= 4)) return;
    }
    const legacy = version === 2, head = legacy ? 6 : 10;
    for (let count = 0; count < 2048 && pos + head <= b.length; count++) {
      const id = str(b, pos, legacy ? 3 : 4);
      if (!/^[A-Z0-9]{3,4}$/.test(id)) break;
      const length = legacy ? b[pos + 3] * 65536 + u16(b, pos + 4)
        : version === 4 ? syncsafe(b, pos + 4) : u32(b, pos + 4);
      const format = legacy ? 0 : b[pos + 9];
      pos += head;
      if (length < 0 || pos + length > b.length) break;
      let frame = b.subarray(pos, pos + length);
      pos += length;
      if (!length || (format & (version === 4 ? 0x0c : 0xc0))) continue; // encrypted or compressed
      if (version === 4 && ((format & 2) || (flags & 128))) frame = deunsync(frame);
      if (format & (version === 4 ? 64 : 32)) frame = frame.subarray(1);
      if (version === 4 && format & 1) frame = frame.subarray(4);
      if (id3Fields[id]) put(id3Fields[id], decode(frame.subarray(1), frame[0]));
      if (id === 'APIC' || id === 'PIC') id3Picture(frame, legacy, addPicture);
    }
  }

  function id3v1(b, put) {
    if (!b || str(b, 0, 3) !== 'TAG') return;
    put('title', decode(b.subarray(3, 33), 0));
    put('artist', decode(b.subarray(33, 63), 0));
    put('album', decode(b.subarray(63, 93), 0));
    put('year', decode(b.subarray(93, 97), 0));
    if (b[125] === 0 && b[126]) put('track', String(b[126]));
  }

  const vorbisFields = {
    TITLE:'title', ARTIST:'artist', ALBUMARTIST:'albumArtist', 'ALBUM ARTIST':'albumArtist',
    ALBUM:'album', TRACKNUMBER:'track', TRACK:'track', DATE:'year', YEAR:'year'
  };
  function vorbis(b, put) {
    let pos = 4 + le32(b, 0);
    const count = le32(b, pos);
    pos += 4;
    for (let i = 0; i < Math.min(4096, count) && pos + 4 <= b.length; i++) {
      const size = le32(b, pos);
      pos += 4;
      if (pos + size > b.length) return;
      const item = b.subarray(pos, pos + size);
      const split = item.subarray(0, 64).indexOf(61);
      if (split > 0) {
        const field = vorbisFields[str(item, 0, split).toUpperCase()];
        if (field) put(field, decode(item.subarray(split + 1)));
      }
      pos += size;
    }
  }

  async function flac(read, pos, put, addPicture) {
    for (let count = 0; count < 96; count++) {
      const h = await read(pos, 4);
      if (!h) break;
      const kind = h[0] & 127, size = h[1] * 65536 + u16(h, 2);
      pos += 4;
      if (kind === 4 && size <= 2 * MiB) {
        const b = await read(pos, size);
        if (b) vorbis(b, put);
      }
      if (kind === 6 && size <= MAX_ART + 65536) {
        const b = await read(pos, size);
        if (b) {
          let i = 8 + u32(b, 4); // picture type, MIME string
          i += 4 + u32(b, i) + 16; // description, width, height, color depth, palette count
          const bytes = u32(b, i);
          if (i + 4 + bytes <= b.length) addPicture(b.subarray(i + 4, i + 4 + bytes), u32(b, 0));
        }
      }
      pos += size;
      if (h[0] & 128) break;
    }
  }

  const mp4Fields = {
    '©nam':'title', '©ART':'artist', 'aART':'albumArtist', '©alb':'album',
    '©day':'year', 'trkn':'track', 'covr':'artwork'
  };
  function ilst(b, put, addPicture) {
    let p = 0;
    for (let i = 0; i < 1024 && p + 8 <= b.length; i++) {
      const size = u32(b, p), field = mp4Fields[str(b, p + 4, 4)];
      if (size < 8 || p + size > b.length) break;
      const end = p + size;
      let d = p + 8;
      p = end;
      if (!field) continue;
      for (let j = 0; j < 32 && d + 8 <= end; j++) {
        const n = u32(b, d);
        if (n < 8 || d + n > end) break;
        if (str(b, d + 4, 4) === 'data' && n >= 16) {
          const kind = u32(b, d + 8) & 0xffffff, value = b.subarray(d + 16, d + n);
          if (field === 'artwork') addPicture(value, 3);
          else if (field === 'track') {
            if (value.length >= 4 && u16(value, 2)) put('track', String(u16(value, 2)));
          } else if (kind === 1 || kind === 2 || kind === 0) put(field, decode(value, kind === 2 ? 2 : 3));
        }
        d += n;
      }
    }
  }

  // Walk only container headers; a multi-gigabyte mdat is skipped in a single offset change.
  async function mp4(read, start, end, put, addPicture, depth = 0) {
    for (let p = start; p + 8 <= end;) {
      const h = await read(p, Math.min(16, end - p));
      if (!h) return;
      const type = str(h, 4, 4);
      let size = u32(h, 0), head = 8;
      if (size === 1) {
        if (h.length < 16) break;
        size = u32(h, 8) * 4294967296 + u32(h, 12);
        head = 16;
      } else if (!size) size = end - p;
      if (!Number.isSafeInteger(size) || size < head || size > end - p) break;
      if (depth < 4 && ['moov', 'udta', 'meta'].includes(type)) {
        await mp4(read, p + head + (type === 'meta' ? 4 : 0), p + size, put, addPicture, depth + 1);
      } else if (type === 'ilst' && size - head <= MAX_TAG) {
        const b = await read(p + head, size - head);
        if (b) ilst(b, put, addPicture);
      }
      p += size;
    }
  }

  window.readAudioTags = async function readAudioTags(file) {
    const result = {title:'', artist:'', album:'', track:'', year:'', artwork:null};
    let albumArtist = '', hasFrontCover = false, budget = 24 * MiB, calls = 160;
    function put(key, value) {
      if (!value) return;
      if (key === 'albumArtist') { if (!albumArtist) albumArtist = value; return; }
      if (key === 'track') value = value.match(/^0*([1-9]\d*)/)?.[1] || '';
      if (key === 'year') value = value.match(/\b(\d{4})\b/)?.[1] || '';
      if (!result[key]) result[key] = value;
    }
    function addPicture(bytes, type) {
      if (hasFrontCover || (result.artwork && type !== 3)) return;
      const mime = imageType(bytes);
      if (!mime) return; // never follow a URL or hand arbitrary markup to the browser
      result.artwork = new Blob([bytes], {type:mime});
      hasFrontCover = type === 3;
    }
    async function read(pos, length) {
      if (--calls < 0 || !Number.isSafeInteger(pos) || !Number.isSafeInteger(length) ||
          pos < 0 || length < 1 || length > budget || pos + length > file.size) return null;
      budget -= length;
      const buffer = await file.slice(pos, pos + length).arrayBuffer();
      return buffer.byteLength === length ? new Uint8Array(buffer) : null;
    }
    try {
      if (!Number.isSafeInteger(file?.size) || file.size < 8) return result;
      let pos = 0, head = await read(0, Math.min(file.size, 16));
      const hasID3 = head && str(head, 0, 3) === 'ID3' && head.length >= 10;
      if (hasID3) {
        const size = syncsafe(head, 6);
        if (size >= 0 && size <= MAX_TAG) {
          const body = await read(10, size);
          if (body) id3(body, head[3], head[5], put, addPicture);
        }
        pos = size >= 0 ? 10 + size + (head[3] === 4 && head[5] & 16 ? 10 : 0) : file.size;
        head = await read(pos, 8);
      }
      if (head && str(head, 0, 4) === 'fLaC') {
        await flac(read, pos + 4, put, addPicture);
      } else if (head && ['ftyp','moov','free','wide','mdat'].includes(str(head, 4, 4))) {
        await mp4(read, pos, file.size, put, addPicture);
      } else if (file.size >= 128 && (hasID3 || /\.mp3$/i.test(file.name || '') ||
        (head && head[0] === 255 && (head[1] & 224) === 224))) {
        id3v1(await read(file.size - 128, 128), put);
      }
    } catch {
      // Damaged or no longer accessible files still yield any successfully read tags.
    }
    if (!result.artist) result.artist = albumArtist;
    return result;
  };
})();
