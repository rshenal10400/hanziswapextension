(function () {
  if (window.__hzsLoaded) return;
  window.__hzsLoaded = true;

  var SKIP = /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|INPUT|SELECT|OPTION|CODE|PRE|KBD|SAMP|SVG|MATH|CANVAS|IFRAME|HEAD|TITLE)$/;
  var settings, byTrigger, regex, observer, tip, count = 0;

  HZS.load(function (s) {
    settings = s;
    if (!s.enabled || s.pausedSites.indexOf(location.hostname) !== -1) return;
    build();
    if (!regex) return;
    walk(document.body);
    observe();
  });

  function esc(t) { return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  function build() {
    byTrigger = new Map();
    HZS.active(settings).forEach(function (w) {
      w.tr.forEach(function (t) { if (!byTrigger.has(t.toLowerCase())) byTrigger.set(t.toLowerCase(), w); });
    });
    var keys = Array.from(byTrigger.keys()).sort(function (a, b) { return b.length - a.length; });
    if (!keys.length) return;
    regex = new RegExp('(?<![\\w\'’-])(' + keys.map(esc).join('|') + ')(?![\\w\'’-])', 'gi');
  }

  // Same text always gets the same decision, so the page doesn't flicker.
  function keep(str, i) {
    if (settings.density >= 100) return true;
    var h = 0, k = str + i;
    for (var j = 0; j < k.length; j++) h = (h * 31 + k.charCodeAt(j)) | 0;
    return Math.abs(h) % 100 < settings.density;
  }

  function okMatch(m) {
    // "US" is not "us"; "I" must be the capital pronoun.
    if (m.length <= 3 && m === m.toUpperCase() && m.toLowerCase() !== 'i' && m.toLowerCase() !== 'tv') return false;
    if (m.toLowerCase() === 'i' && m !== 'I') return false;
    return true;
  }

  function skipEl(el) {
    for (var e = el; e && e !== document.body; e = e.parentElement) {
      if (SKIP.test(e.tagName) || e.isContentEditable || (e.classList && (e.classList.contains('hzs') || e.id === 'hzs-tip'))) return true;
    }
    return false;
  }

  function walk(root) {
    if (!root) return;
    var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (!n.nodeValue || n.nodeValue.length < 2 || !/[A-Za-z]/.test(n.nodeValue)) return NodeFilter.FILTER_REJECT;
        return skipEl(n.parentElement) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [];
    while (tw.nextNode()) nodes.push(tw.currentNode);
    if (observer) observer.disconnect();
    nodes.forEach(swap);
    if (observer) observer.observe(document.body, { childList: true, subtree: true });
  }

  function swap(node) {
    var text = node.nodeValue, last = 0, frag = null, m, i = 0;
    regex.lastIndex = 0;
    while ((m = regex.exec(text))) {
      var w = byTrigger.get(m[1].toLowerCase());
      if (!w || !okMatch(m[1]) || !keep(text, i++)) continue;
      frag = frag || document.createDocumentFragment();
      if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
      frag.appendChild(makeSpan(w, m[1]));
      last = m.index + m[1].length;
      count++;
    }
    if (!frag) return;
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
    node.parentNode.replaceChild(frag, node);
  }

  function makeSpan(w, original) {
    var el;
    if (settings.showPinyin) {
      el = document.createElement('ruby');
      el.appendChild(document.createTextNode(w.zh));
      var rt = document.createElement('rt');
      rt.textContent = w.py;
      el.appendChild(rt);
    } else {
      el = document.createElement('span');
      el.textContent = w.zh;
    }
    el.className = 'hzs hzs-l' + w.lv;
    el.dataset.zh = w.zh;
    el.dataset.orig = original;
    return el;
  }

  function observe() {
    var pending = [], timer = null;
    observer = new MutationObserver(function (muts) {
      muts.forEach(function (mu) {
        mu.addedNodes.forEach(function (n) {
          if (n.nodeType === 1 && !(n.classList && n.classList.contains('hzs')) && n.id !== 'hzs-tip') pending.push(n);
          else if (n.nodeType === 3 && n.parentElement) pending.push(n.parentElement);
        });
      });
      if (pending.length && !timer) timer = setTimeout(function () {
        var batch = pending; pending = []; timer = null;
        batch.forEach(function (n) { if (n.isConnected) walk(n); });
      }, 400);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  // ---------- tooltip ----------
  function speak(zh) {
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(zh);
      u.lang = 'zh-CN'; u.rate = 0.8;
      var v = speechSynthesis.getVoices().find(function (v) { return /zh[-_]CN/i.test(v.lang); });
      if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch (e) {}
  }

  function wordFor(zh) { return HZS_WORDS.find(function (w) { return w.zh === zh; }); }

  function showTip(el) {
    var w = wordFor(el.dataset.zh);
    if (!w) return;
    if (!tip) {
      tip = document.createElement('div');
      tip.id = 'hzs-tip';
      document.documentElement.appendChild(tip);
      tip.addEventListener('mouseleave', hideTip);
    }
    tip.innerHTML = '';
    var big = document.createElement('div'); big.className = 'hzs-big'; big.textContent = w.zh;
    var py = document.createElement('div'); py.className = 'hzs-py'; py.textContent = w.py;
    var en = document.createElement('div'); en.className = 'hzs-en'; en.textContent = w.en;
    var orig = document.createElement('div'); orig.className = 'hzs-orig'; orig.textContent = 'original: "' + el.dataset.orig + '"  ·  HSK ' + w.lv;
    var row = document.createElement('div'); row.className = 'hzs-row';
    var b1 = document.createElement('button'); b1.textContent = '🔊 Hear it';
    b1.onclick = function () { speak(w.zh); };
    var b2 = document.createElement('button'); b2.textContent = 'I know this — hide';
    b2.title = 'Stop swapping this word everywhere';
    b2.onclick = function () {
      settings.hidden.push(w.zh);
      chrome.storage.local.set({ hidden: settings.hidden });
      document.querySelectorAll('.hzs[data-zh="' + w.zh + '"]').forEach(function (n) {
        n.replaceWith(document.createTextNode(n.dataset.orig));
      });
      hideTip();
    };
    row.appendChild(b1); row.appendChild(b2);
    [big, py, en, orig, row].forEach(function (n) { tip.appendChild(n); });
    var r = el.getBoundingClientRect();
    tip.style.display = 'block';
    var top = r.bottom + 6, left = Math.min(r.left, window.innerWidth - 270);
    if (top + tip.offsetHeight > window.innerHeight) top = r.top - tip.offsetHeight - 6;
    tip.style.top = Math.max(4, top) + 'px';
    tip.style.left = Math.max(4, left) + 'px';
  }

  function hideTip() { if (tip) tip.style.display = 'none'; }

  var hoverTimer;
  document.addEventListener('mouseover', function (e) {
    var el = e.target.closest && e.target.closest('.hzs');
    if (el) { clearTimeout(hoverTimer); hoverTimer = setTimeout(function () { showTip(el); }, 250); }
    else if (tip && !tip.contains(e.target)) { clearTimeout(hoverTimer); hoverTimer = setTimeout(hideTip, 300); }
  });
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('.hzs');
    if (el && !e.target.closest('a')) speak(el.dataset.zh);
  });
  window.addEventListener('scroll', hideTip, { passive: true });

  chrome.runtime.onMessage.addListener(function (msg, _s, reply) {
    if (msg === 'hzs-count') reply({ count: count, host: location.hostname });
  });
})();
