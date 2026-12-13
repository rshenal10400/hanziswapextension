import os
import json, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from l1_curated import L1
from l23_fixes import FIX, PY

import os
SRC = os.environ.get('HSK_SRC', 'complete-hsk-vocabulary/wordlists/exclusive/new/')
# Triggers removed after review: too ambiguous in English text (auxiliaries, homographs)
DROP = {"left","hard","break","rest","second","close","last","first","too","both","that",
        "have","has","had","do","does","did","is","am","are","will","date","words","word",
        "matter","matters","found","all","one","sun","put","puts","stand","stands","play",
        "plays","played","playing","floor","move","moves","moved","find","finds","get","gets","got"}
BADSTART = re.compile(r'^(surname|variant|old variant|euphemistic|archaic|\(classical\)|\(dialect\)|used in|see |abbr|\(Tw\)|erhua variant|\(literary\)|\(bound form\)|\(old\)|\(coll\.\)|classifier|particle|prefix|suffix|\(onom)', re.I)
# Words that make poor auto-triggers even when single-word
AUTO_STOP = set("""the a an to of and or in on at by for with as be it its it's this that these those
not no yes can will would should could may might must shall do does did have has had get got make made
take took go went come came see saw say said give gave put set let keep run turn way well just very so
than then there here now also only even still yet already ever never again back up down out off over
under into onto upon about above below after before since until while when where why how what which who
whom whose all any some each every both either neither one two own same other such more most less least
much many few little lot lots good bad new old big small long short high low right left first last next
part kind sort type thing things time times day year people person man men woman women child way case
point fact place group number problem world area state hand work week life system company question
level mean means order form line end use used using like likes liked""".split())

def best_form(w):
    fs = w['forms']
    good = [f for f in fs if f['meanings'] and not BADSTART.match(f['meanings'][0])
            and not f['transcriptions']['pinyin'][:1].isupper()]
    return (good or fs)[0]

def clean(gloss):
    g = re.sub(r'\([^)]*\)', '', gloss).strip()
    g = re.sub(r'^to ', '', g).strip()
    g = re.sub(r'\s+', ' ', g)
    return g

entries = []   # {zh, py, en, lv, tr}
used = {}      # trigger(lower) -> zh

def add(zh, py, en, lv, triggers):
    tr = []
    for t in triggers:
        k = t.lower()
        if k in DROP or k in used: continue
        used[k] = zh; tr.append(t)
    entries.append({"zh": zh, "py": py, "en": en, "lv": lv, "tr": tr})

# Level 1: curated, ordered by corpus frequency
freq = {w['simplified']: w.get('frequency', 99999) for w in json.load(open(SRC + '1.json'))}
l1_order = sorted((k.strip() for k in L1), key=lambda z: freq.get(z, 99999))
seen = set()
for zh in l1_order:
    if zh in seen: continue
    seen.add(zh)
    py, en, tr = L1.get(zh) or L1.get(zh + ' ')
    add(zh, py, en, 1, tr)

missing = [w['simplified'] for w in json.load(open(SRC + '1.json')) if w['simplified'] not in seen]

# Levels 2-3: automatic, conservative
for lv in (2, 3):
    words = sorted(json.load(open(SRC + f'{lv}.json')), key=lambda w: w.get('frequency', 99999))
    for w in words:
        zh = w['simplified']
        if zh in seen: continue
        seen.add(zh)
        f = best_form(w)
        py = re.sub(r'\d','',f['transcriptions']['pinyin'].replace(' ', ''))
        glosses = [clean(g) for m in f['meanings'][:2] for g in m.split(';')]
        glosses = [g for g in glosses if g]
        en = '; '.join(glosses[:3])[:60]
        py = PY.get(zh, py)
        if zh in FIX:
            add(zh, py, ', '.join(FIX[zh][:2]) if FIX[zh] else en, lv, FIX[zh]); continue
        tr = []
        if glosses:
            g = glosses[0]
            if re.fullmatch(r"[a-z][a-z\-]{3,}", g) and g not in AUTO_STOP:
                tr = [g]
                if (w.get('pos') or ['x'])[0].startswith('n') and not re.search(r'(s|sh|ch|x|y|self|one|thing|body)$', g): tr.append(g+'s')
        add(zh, py, en, lv, tr)

out = {"version": "hsk3.0-2021", "words": entries}
json.dump(out, open('words.json', 'w'), ensure_ascii=False, separators=(',', ':'))
sw = [e for e in entries if e['tr']]
print('total', len(entries), 'swappable', len(sw), 'by level', {l: sum(1 for e in sw if e['lv'] == l) for l in (1, 2, 3)})
print('L1 words not curated (kept as review-only):', len(missing))
for e in [e for e in sw if e['lv'] > 1][:400:4]:
    print(e['lv'], e['zh'], e['py'], e['tr'], '|', e['en'])
