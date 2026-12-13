# 汉字 Swap: HSK 3.0 Chrome extension

**Website:** https://rshenal10400.github.io/hanziswapextension/ (download the extension, or open the Dubbing Studio in your browser)

As you browse, this extension replaces English words you're learning with their Chinese. A few new words unlock each week. It also includes a **Dubbing Studio**: load a Chinese clip and subtitles, mute the original, and voice each line yourself.

- 1,104 swappable words from HSK 3.0 (2021) Levels 1–3, in learning order: Level 1 first, most common words first.
- Pinyin is shown above each swapped word. Hover for the meaning and the original English; click to hear it.
- "I know this — hide" turns off a word you already know.
- Code blocks, inputs and editable areas are never changed. Text that loads later is swapped too.

## Install
1. Download [`hanzi-swap.zip`](https://rshenal10400.github.io/hanziswapextension/hanzi-swap.zip) and unzip it, or clone this repo and use the `extension/` folder.
2. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and select the unzipped folder (or `extension/`).

## Dubbing Studio
Open it from the popup. Load a 20–60 s clip and, if you have them, Chinese `.srt`/`.vtt` subtitles. For each line: **Listen** (Space), **Dub it** (R), then **Original then me** (C). Takes stay on the page until you close it; download any you want to keep.

## Rebuilding the word data
```
git clone --depth 1 https://github.com/drkameleon/complete-hsk-vocabulary.git
cd tools && HSK_SRC=../complete-hsk-vocabulary/wordlists/exclusive/new/ python3 build_data.py && python3 make_extension_data.py
```
- `tools/l1_curated.py`: hand-picked English triggers for Level 1.
- `tools/l23_fixes.py`: corrections to the automatic triggers for Levels 2–3.

## Website
`docs/` is the GitHub Pages site: a landing page, the downloadable zip and the hosted Dubbing Studio. After changing `extension/`, run `tools/package.sh` to rebuild the zip and the studio copy.

## Known limits
Swaps are word for word, so some read oddly in context (e.g. "called" → 叫). Level 2–3 triggers are matched automatically and only partly reviewed. Hide any swap that reads wrong.

## Credits
The word list comes from [complete-hsk-vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary) (MIT).
