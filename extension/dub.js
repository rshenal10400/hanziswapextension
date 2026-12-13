(function () {
  var $ = function (id) { return document.getElementById(id); };
  var video = $('video');
  var A = 0, B = 0, lines = [], sel = -1, busy = false, stopTimer = null, stream = null;

  // ---------- helpers ----------
  function fmt(t) { var m = Math.floor(t / 60), s = (t - m * 60).toFixed(1); return m + ':' + (s < 10 ? '0' : '') + s; }
  function status(t) { $('status').textContent = t; }
  function toPinyin(txt) {
    return Array.from(txt).map(function (c) { return HZS_PINYIN[c] || (/[一-鿿]/.test(c) ? '?' : (/[，。！？、,.!?]/.test(c) ? '' : c)); })
      .filter(function (x) { return x && x.trim(); }).join(' ');
  }
  function setRange(a, b) {
    A = Math.max(0, a); B = Math.max(A + 0.2, b);
    $('range').textContent = fmt(A) + ' – ' + fmt(B);
  }
  function line() { return lines[sel]; }

  // ---------- loading ----------
  function loadVideo(file) {
    if (!file || !/^video\//.test(file.type)) { status('That file is not a video.'); return; }
    video.src = URL.createObjectURL(file);
    video.style.display = 'block';
    $('dropHint').style.display = 'none';
    video.onloadedmetadata = function () {
      setRange(0, Math.min(video.duration, 4));
      status('Loaded "' + file.name + '" (' + fmt(video.duration) + '). Set A–B around a line or load subtitles.');
    };
  }
  $('videoFile').onchange = function () { loadVideo(this.files[0]); };
  var drop = $('drop');
  drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', function () { drop.classList.remove('over'); });
  drop.addEventListener('drop', function (e) {
    e.preventDefault(); drop.classList.remove('over');
    Array.from(e.dataTransfer.files).forEach(function (f) {
      if (/\.(srt|vtt)$/i.test(f.name)) loadSubs(f); else loadVideo(f);
    });
  });

  function parseTime(s) {
    var m = s.trim().replace(',', '.').split(':').map(parseFloat);
    return m.length === 3 ? m[0] * 3600 + m[1] * 60 + m[2] : m[0] * 60 + m[1];
  }
  function loadSubs(file) {
    file.text().then(function (txt) {
      var blocks = txt.replace(/\r/g, '').split(/\n\s*\n/), out = [];
      blocks.forEach(function (b) {
        var rows = b.split('\n').filter(Boolean);
        var i = rows.findIndex(function (r) { return r.indexOf('-->') !== -1; });
        if (i === -1) return;
        var t = rows[i].split('-->');
        var text = rows.slice(i + 1).join(' ').replace(/<[^>]+>/g, '').trim();
        if (text) out.push({ a: parseTime(t[0]), b: parseTime(t[1].split(' ').filter(Boolean)[0]), zh: text, takes: [], listens: 0 });
      });
      if (!out.length) { status('No subtitle lines found in that file.'); return; }
      lines = out; renderLines(); pick(0);
      status(out.length + ' lines loaded. Work through them one at a time.');
    });
  }
  $('subFile').onchange = function () { loadSubs(this.files[0]); };

  // ---------- lines ----------
  function renderLines() {
    var ol = $('lines'); ol.innerHTML = '';
    lines.forEach(function (l, i) {
      var li = document.createElement('li');
      if (i === sel) li.className = 'sel';
      var t = document.createElement('div'); t.className = 't'; t.textContent = (i + 1) + '.  ' + fmt(l.a) + ' – ' + fmt(l.b);
      var p = document.createElement('div'); p.className = 'p'; p.textContent = toPinyin(l.zh);
      var z = document.createElement('div'); z.className = 'z'; z.contentEditable = 'true'; z.textContent = l.zh;
      z.addEventListener('input', function () { l.zh = z.textContent; p.textContent = toPinyin(l.zh); if (i === sel) showCurrent(); });
      z.addEventListener('keydown', function (e) { e.stopPropagation(); });
      var n = document.createElement('div'); n.className = 'n'; n.textContent = l.takes.length ? l.takes.length + ' takes' : '';
      var del = document.createElement('button'); del.className = 'del'; del.textContent = '×'; del.title = 'Remove line';
      del.onclick = function (e) { e.stopPropagation(); lines.splice(i, 1); if (sel >= lines.length) sel = lines.length - 1; renderLines(); showCurrent(); };
      li.onclick = function (e) { if (e.target !== z) pick(i); };
      [t, p, z, n, del].forEach(function (x) { li.appendChild(x); });
      ol.appendChild(li);
    });
  }
  function pick(i) {
    sel = i; var l = line();
    if (l) { setRange(Math.max(0, l.a - 0.25), l.b + 0.35); if (video.src) video.currentTime = A; }
    renderLines(); showCurrent(); renderTakes();
  }
  function showCurrent() {
    var l = line();
    $('curText').textContent = l ? (l.zh || '…') : 'Pick or add a line →';
    $('curPinyin').textContent = l ? toPinyin(l.zh) : '';
  }
  $('addLine').onclick = function () {
    if (!video.src) { status('Load a video first.'); return; }
    lines.push({ a: A, b: B, zh: '', takes: [], listens: 0 });
    lines.sort(function (x, y) { return x.a - y.a; });
    var i = lines.findIndex(function (l) { return l.a === A && l.b === B; });
    pick(i);
    var z = document.querySelectorAll('#lines .z')[i]; if (z) z.focus();
  };
  $('setA').onclick = function () { setRange(video.currentTime, Math.max(B, video.currentTime + 0.5)); syncLine(); };
  $('setB').onclick = function () { setRange(A, video.currentTime); syncLine(); };
  function syncLine() { var l = line(); if (l) { l.a = A; l.b = B; renderLines(); } }
  $('speed').onchange = function () { video.playbackRate = +this.value; };

  // ---------- playback ----------
  function playRange(muted, volume) {
    return new Promise(function (resolve) {
      clearTimeout(stopTimer);
      video.muted = !!muted; video.volume = volume == null ? 1 : volume;
      video.currentTime = A;
      var rate = video.playbackRate;
      video.play();
      stopTimer = setTimeout(function () { video.pause(); video.muted = false; video.volume = 1; resolve(); }, (B - A) / rate * 1000);
    });
  }
  function need() {
    if (!video.src) { status('Load a video first.'); return false; }
    if (busy) return false;
    return true;
  }
  function listen() {
    if (!need()) return;
    busy = true;
    var l = line(); if (l) { l.listens++; renderTakes(); }
    status('Listening… copy the melody of the sentence, not just the words.');
    playRange(false).then(function () { busy = false; status('Again, or press R to dub it.'); });
  }

  function countdown() {
    return new Promise(function (resolve) {
      var el = $('countdown'), n = 3; el.style.display = 'block'; el.textContent = n;
      var iv = setInterval(function () {
        n--; if (n > 0) { el.textContent = n; return; }
        clearInterval(iv); el.style.display = 'none'; resolve();
      }, 650);
    });
  }

  function record() {
    if (!need()) return;
    busy = true;
    var getMic = stream ? Promise.resolve(stream) : navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    getMic.then(function (s) {
      stream = s;
      video.currentTime = A;
      return countdown();
    }).then(function () {
      var chunks = [], rec = new MediaRecorder(stream);
      rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
      rec.onstop = function () {
        var blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
        if (!line()) { lines.push({ a: A, b: B, zh: '', takes: [], listens: 0 }); sel = lines.length - 1; }
        var l = line();
        l.takes.unshift({ url: URL.createObjectURL(blob), at: new Date(), n: l.takes.length + 1 });
        $('recDot').style.display = 'none'; $('record').classList.remove('on');
        busy = false; renderLines(); renderTakes();
        status('Take ' + l.takes.length + ' saved. Press P to watch it, or C to compare with the original.');
      };
      rec.onstart = function () {
        $('recDot').style.display = 'block'; $('record').classList.add('on');
        status('Recording. Say the line in time with the picture.');
        var shadow = $('shadow').checked;
        playRange(!shadow, shadow ? 0.25 : 1).then(function () { setTimeout(function () { rec.stop(); }, 250); });
      };
      rec.start();
    }).catch(function (e) {
      busy = false;
      status('Microphone blocked: ' + e.message + '. Allow it in the address bar and try again.');
    });
  }

  function playTake(t) {
    var l = line(); t = t || (l && l.takes[0]);
    if (!t) { status('No take yet. Press R to record one.'); return Promise.resolve(); }
    if (!need()) return Promise.resolve();
    busy = true; status('Your take…');
    var audio = new Audio(t.url);
    video.playbackRate = +$('speed').value;
    audio.playbackRate = 1;
    var p = playRange(true);
    audio.play();
    return p.then(function () { setTimeout(function () { audio.pause(); busy = false; status('Listen to the original again and fix one thing.'); }, 300); });
  }
  function compare() {
    if (!need()) return;
    var l = line(); if (!l || !l.takes.length) { status('Record a take first.'); return; }
    busy = true; status('Original…');
    playRange(false).then(function () {
      busy = false; return new Promise(function (r) { setTimeout(r, 400); });
    }).then(function () { return playTake(); });
  }

  function renderTakes() {
    var l = line(), ul = $('takes'); ul.innerHTML = '';
    $('reps').innerHTML = l ? '<span><b>' + l.listens + '</b> listens</span><span><b>' + l.takes.length + '</b> takes</span>' : '';
    if (!l) return;
    l.takes.forEach(function (t) {
      var li = document.createElement('li');
      var b = document.createElement('button'); b.textContent = '▶ Take ' + t.n; b.onclick = function () { playTake(t); };
      var a = document.createElement('a'); a.href = t.url; a.download = 'dub-line' + (sel + 1) + '-take' + t.n + '.webm'; a.textContent = '⬇';
      a.title = 'Download this take';
      var s = document.createElement('span'); s.textContent = t.at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); s.style.color = '#999';
      [b, s, a].forEach(function (x) { li.appendChild(x); });
      ul.appendChild(li);
    });
  }

  $('listen').onclick = listen;
  $('record').onclick = record;
  $('playTake').onclick = function () { playTake(); };
  $('compare').onclick = compare;
  document.addEventListener('keydown', function (e) {
    if (e.target.isContentEditable || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); listen(); }
    else if (e.key === 'r' || e.key === 'R') record();
    else if (e.key === 'p' || e.key === 'P') playTake();
    else if (e.key === 'c' || e.key === 'C') compare();
    else if (e.key === 'ArrowDown' && sel < lines.length - 1) pick(sel + 1);
    else if (e.key === 'ArrowUp' && sel > 0) pick(sel - 1);
  });
})();
