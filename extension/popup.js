var $ = function (id) { return document.getElementById(id); };
var settings, host = null;

function save(patch) {
  Object.assign(settings, patch);
  chrome.storage.local.set(patch, render);
}

function speak(zh) {
  var u = new SpeechSynthesisUtterance(zh);
  u.lang = 'zh-CN'; u.rate = 0.8;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}

function render() {
  var s = settings, q = HZS.queue(s), n = HZS.unlockedCount(s), wk = HZS.week(s);
  $('enabled').checked = s.enabled;
  $('week').textContent = wk;
  $('unlocked').textContent = n;
  $('barfill').style.width = (100 * n / q.length) + '%';
  var weeksLeft = Math.ceil((q.length - n) / s.perWeek);
  $('progress').textContent = n + ' of ' + q.length + ' swappable words (HSK 1–' + s.maxLevel + ')' +
    (n < q.length ? ' · all live in about ' + weeksLeft + ' more week' + (weeksLeft === 1 ? '' : 's') : ' · all live!');
  $('perWeek').value = String(s.perWeek);
  $('maxLevel').value = String(s.maxLevel);
  $('density').value = String(s.density);
  $('showPinyin').checked = s.showPinyin;
  $('hiddenInfo').textContent = s.hidden.length ? s.hidden.length + ' word(s) hidden as known.' : '';

  var start = Math.max(0, n - s.perWeek);
  var ul = $('newwords'); ul.innerHTML = '';
  q.slice(start, n).reverse().forEach(function (w) {
    var li = document.createElement('li');
    li.title = 'Swaps: ' + w.tr.join(', ') + '  (click to hear)';
    [['zh', w.zh], ['py', w.py], ['en', w.en]].forEach(function (c) {
      var sp = document.createElement('span'); sp.className = c[0]; sp.textContent = c[1]; li.appendChild(sp);
    });
    li.onclick = function () { speak(w.zh); };
    ul.appendChild(li);
  });

  if (host) $('pause').textContent = s.pausedSites.indexOf(host) === -1 ? 'Pause on ' + host : 'Resume on ' + host;
}

HZS.load(function (s) {
  settings = s;
  render();
  chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
    if (!tabs[0]) return;
    chrome.tabs.sendMessage(tabs[0].id, 'hzs-count', function (r) {
      if (chrome.runtime.lastError || !r) { $('onpage').textContent = '–'; return; }
      $('onpage').textContent = r.count; host = r.host; render();
    });
  });
});

$('enabled').onchange = function () { save({ enabled: this.checked }); };
$('perWeek').onchange = function () { save({ perWeek: +this.value }); };
$('maxLevel').onchange = function () { save({ maxLevel: +this.value }); };
$('density').onchange = function () { save({ density: +this.value }); };
$('showPinyin').onchange = function () { save({ showPinyin: this.checked }); };
$('boost').onclick = function () { save({ bonus: settings.bonus + 10 }); };
$('pause').onclick = function () {
  if (!host) return;
  var p = settings.pausedSites.slice(), i = p.indexOf(host);
  if (i === -1) p.push(host); else p.splice(i, 1);
  save({ pausedSites: p });
};
$('dub').onclick = function () { chrome.tabs.create({ url: chrome.runtime.getURL('dub.html') }); };
