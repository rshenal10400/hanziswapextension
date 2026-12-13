// Shared by the content script and the popup.
var HZS = (function () {
  var DEFAULTS = {
    enabled: true,
    startDate: null,        // set on first run
    perWeek: 30,            // new words unlocked each week
    bonus: 0,               // extra words unlocked by hand
    maxLevel: 3,            // HSK 3.0 levels 1..3
    showPinyin: true,       // small pinyin above each swapped word
    density: 100,           // % of occurrences swapped
    hidden: [],             // words the user switched off
    pausedSites: []
  };

  function load(cb) {
    chrome.storage.local.get(DEFAULTS, function (s) {
      if (!s.startDate) {
        s.startDate = new Date().toISOString().slice(0, 10);
        chrome.storage.local.set({ startDate: s.startDate });
      }
      cb(s);
    });
  }

  // Swappable words in learning order: level 1 by frequency, then 2, then 3.
  function queue(s) {
    return HZS_WORDS.filter(function (w) { return w.tr.length && w.lv <= s.maxLevel; });
  }

  function week(s) {
    var start = new Date(s.startDate + 'T00:00:00');
    return Math.floor((Date.now() - start.getTime()) / (7 * 864e5)) + 1;
  }

  function unlockedCount(s) {
    return Math.min(queue(s).length, week(s) * s.perWeek + s.bonus);
  }

  function active(s) {
    var hidden = new Set(s.hidden);
    return queue(s).slice(0, unlockedCount(s)).filter(function (w) { return !hidden.has(w.zh); });
  }

  return { DEFAULTS: DEFAULTS, load: load, queue: queue, week: week, unlockedCount: unlockedCount, active: active };
})();
