"""Rebuild extension/words.js from tools/words.json (run build_data.py first)."""
import json, os
here = os.path.dirname(os.path.abspath(__file__))
w = json.load(open('words.json'))
with open(os.path.join(here, '..', 'extension', 'words.js'), 'w') as f:
    f.write('// HSK 3.0 (2021) Levels 1-3. Word list: github.com/drkameleon/complete-hsk-vocabulary (MIT); English triggers curated.\n')
    f.write('var HZS_WORDS=' + json.dumps(w['words'], ensure_ascii=False, separators=(',', ':')) + ';\n')
print('wrote extension/words.js:', len(w['words']), 'words')
