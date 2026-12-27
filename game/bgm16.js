(function (w) {
  'use strict';
  // MapData (field 11) -> MusicList. These are scene tracks, not battle cues.
  const tracks = Object.freeze({
    1: 'music012', 2: 'music013', 3: 'music040', 8: 'music016', 9: 'music016',
    23: 'music041', 24: 'music041', 25: 'music001', 26: 'music001',
    79: 'music012', 80: 'music013', 801: 'music012'
  });
  const names = Array.from(new Set(Object.values(tracks))).sort();
  const doc = w.document;
  let audio;
  try { audio = new w.Audio(); } catch (_) {}
  if (!audio || !doc || !w.URL || !w.URL.createObjectURL) {
    w.MapMusic = { enter() {}, mount(el) { if (el) el.textContent = '当前环境不支持播放本地音乐'; } };
    return;
  }
  audio.loop = true;
  audio.preload = 'none';
  const prefKey = 'tyxj.map-music.v1';
  let enabled = true, volume = 0.5, canSavePrefs = true;
  try {
    const saved = JSON.parse(w.localStorage.getItem(prefKey) || '{}');
    enabled = saved.enabled !== false;
    if (Number.isFinite(saved.volume)) volume = Math.max(0, Math.min(1, saved.volume));
  } catch (_) { canSavePrefs = false; }
  function savePrefs() {
    try {
      w.localStorage.setItem(prefKey, JSON.stringify({ enabled, volume }));
      canSavePrefs = true;
    } catch (_) { canSavePrefs = false; }
  }
  function applyVolume() {
    try { audio.volume = volume; } catch (_) {}
  }
  applyVolume();
  const formats = ['ogg', 'm4a', 'mp3'];
  const files = new Map(), failed = new Set();
  let oggOK = true;
  try { oggOK = !audio.canPlayType || !!audio.canPlayType('audio/ogg; codecs="vorbis"'); } catch (_) {}
  let current = '', source = null, generation = 0, playing = false, starting = false, waiting = false;
  let ui = null, volatile = false, cleared = false, selectionError = false;
  function valid(key) {
    const parts = key.split('.');
    return parts.length === 2 && names.includes(parts[0]) && formats.includes(parts[1]);
  }
  function chosen(name) { return formats.some(ext => files.has(name + '.' + ext)); }
  function render() {
    if (!ui) return;
    const count = names.filter(chosen).length;
    ui.on.checked = enabled;
    ui.vol.value = Math.round(volume * 100);
    ui.vol.disabled = !enabled;
    ui.level.textContent = Math.abs(audio.volume - volume) > 0.01 ? '设备音量' : ui.vol.value + '%';
    ui.clear.disabled = !count;
    ui.count.textContent = '已选 ' + count + '/' + names.length;
    let message = !enabled ? '音乐已关' : !current ? '尚未进入地图' :
      !chosen(current) ? '当前地图需要 ' + current :
      !source ? current + ' 无法播放，请选同名 M4A 或 MP3' :
      !volume ? '已静音' : waiting ? '轻触画面播放 ' + current :
      playing ? '正在播放 ' + current : '当前曲目 ' + current;
    if (selectionError) message = '未选到匹配的文件';
    ui.status.textContent = message;
    ui.note.textContent = (volatile ? '曲目仅本次可用' : '曲目仅存本机') +
      (canSavePrefs ? '' : ' · 音量设置仅本次有效') + '，不会上传';
  }

  // One audio element per page. Ignore promises from superseded play attempts.
  function suspend() {
    generation++;
    waiting = playing = starting = false;
    audio.pause();
  }
  function release() {
    if (!source) return;
    suspend();
    audio.onerror = null;
    audio.removeAttribute('src');
    audio.load();
    w.URL.revokeObjectURL(source.url);
    source = null;
  }
  function invalidSource(entry) {
    if (source !== entry) return;
    failed.add(entry.key);
    release();
    sync();
  }
  function start() {
    const entry = source, attempt = ++generation;
    waiting = false;
    starting = true;
    let promise;
    try { promise = audio.play(); } catch (err) { promise = Promise.reject(err); }
    Promise.resolve(promise).then(() => {
      if (attempt !== generation) return;
      starting = false;
      playing = true;
      render();
    }, err => {
      if (attempt !== generation) return;
      starting = false;
      if (err && err.name === 'NotSupportedError') return invalidSource(entry);
      waiting = true;
      render();
    });
  }
  function sync() {
    let key;
    if (current) {
      for (const ext of formats) {
        if (ext === 'ogg' && !oggOK) continue;
        const candidate = current + '.' + ext;
        if (files.has(candidate) && !failed.has(candidate)) { key = candidate; break; }
      }
    }
    if (source && (source.key !== key || source.file !== files.get(key))) release();
    if (!source && key) {
      const file = files.get(key);
      let url;
      try { url = w.URL.createObjectURL(file); } catch (_) {
        failed.add(key);
        return sync();
      }
      const entry = source = { key, file, url };
      audio.onerror = () => { if (audio.error) invalidSource(entry); };
      audio.src = url;
    }
    if (!enabled || volume === 0 || doc.hidden) {
      if (source) suspend();
    } else if (source && !playing && !waiting && !starting) start();
    render();
  }
  function gesture() {
    if (waiting && source && enabled && volume && !doc.hidden) start();
  }
  if (doc.addEventListener) {
    for (const event of ['pointerdown', 'touchend', 'keydown', 'click']) {
      doc.addEventListener(event, gesture, { passive: true, capture: true });
    }
    doc.addEventListener('visibilitychange', sync);
  }
  function enter(id) {
    const next = Object.prototype.hasOwnProperty.call(tracks, id) ? tracks[id] : '';
    if (current === next) return;
    current = next;
    selectionError = false;
    sync();
  }

  // Store just the matching blobs, never a path, directory handle or unrelated file.
  const database = new Promise(resolve => {
    try {
      const request = w.indexedDB.open('tyxj-map-music', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('tracks');
      request.onerror = request.onblocked = () => resolve(null);
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
    } catch (_) { resolve(null); }
  });
  function transaction(mode, operation) {
    database.then(db => {
      if (!db) throw new Error();
      const tx = db.transaction('tracks', mode);
      tx.onabort = () => { volatile = true; render(); };
      tx.oncomplete = () => { if (mode === 'readwrite') volatile = false; sync(); };
      operation(tx.objectStore('tracks'));
    }).catch(() => { volatile = true; render(); });
  }
  transaction('readonly', store => {
    const req = store.openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor || cleared) return;
      const key = cursor.key;
      if (typeof key === 'string' && valid(key) && !files.has(key) &&
          cursor.value instanceof w.Blob && cursor.value.size) files.set(key, cursor.value);
      cursor.continue();
    };
  });
  function select(input) {
    const selected = new Map();
    for (const file of Array.from(input.files || [])) {
      const key = file.name.toLowerCase();
      if (!file.size || !valid(key)) continue;
      selected.set(key, file);
      files.set(key, file);
      failed.delete(key);
    }
    input.value = '';
    selectionError = !selected.size;
    if (!selected.size) return render();
    sync();
    transaction('readwrite', store => {
      for (const [key, file] of selected) store.put(file, key);
    });
  }
  function clear() {
    cleared = true;
    files.clear();
    failed.clear();
    selectionError = false;
    sync();
    transaction('readwrite', store => store.clear());
  }
  function mount(el) {
    if (!el) return;
    el.innerHTML = [
      '<div class="mm16">',
      '<style>.mm16{color:#f4edd5;font-size:14px;line-height:1.5;text-align:left}',
      '.mm16 .mmrow{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:6px 0}',
      '.mm16 .mmrow label{display:inline-flex;gap:5px;align-items:center;white-space:nowrap}',
      '.mm16 .mmrow input{accent-color:#e7c275;margin:0;padding:0}',
      '.mm16 .mmrow input[type=range]{flex:1;min-width:65px;width:80px;height:28px}',
      '.mm16 .mmrow input[type=checkbox]{width:18px;height:18px}',
      '.mm16 .mmrow button{width:auto;margin:0;padding:6px 10px;font-size:14px;',
      'color:#ffedc2;border:1px solid #b99f69;background:linear-gradient(#38576c,#18394a);border-radius:5px}',
      '.mm16 .mmrow button:disabled{opacity:.55}.mm16 .mmrow button:active{background:#163041}',
      '.mm16 small{display:block;font-size:12px;color:#c3d9dc}.mm16 [role=status]{color:#a5ece4}</style>',
      '<div class="mmrow"><label><input type="checkbox">背景音乐</label>',
      '<input type="range" aria-label="音乐音量" min="0" max="100" step="1"><span data-level></span></div>',
      '<div class="mmrow"><button type="button" data-pick>选择本机音乐</button>',
      '<input type="file" multiple accept=".ogg,.m4a,.mp3" hidden style="display:none">',
      '<span data-count></span><button type="button" data-clear>清除缓存</button></div>',
      '<div role="status"></div><small>music001、012、013、016、040、041 · OGG / M4A / MP3</small>',
      '<small data-note></small></div>'
    ].join('');
    const get = s => el.querySelector(s);
    const input = get('input[type=file]');
    ui = { on: get('input[type=checkbox]'), vol: get('input[type=range]'), level: get('[data-level]'),
      count: get('[data-count]'), clear: get('[data-clear]'), status: get('[role=status]'), note: get('[data-note]') };
    ui.on.onchange = e => { enabled = e.target.checked; savePrefs(); sync(); };
    ui.vol.oninput = e => { volume = Number(e.target.value) / 100; applyVolume(); savePrefs(); sync(); };
    get('[data-pick]').onclick = () => input.click();
    input.onchange = () => select(input);
    ui.clear.onclick = clear;
    render();
  }
  w.MapMusic = { mount, enter };
})(typeof window !== 'undefined' ? window : globalThis);
