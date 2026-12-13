#!/bin/sh
# Rebuild docs/hanzi-swap.zip and the hosted studio from extension/. Run from the repo root.
set -e
rm -f docs/hanzi-swap.zip
(cd extension && zip -qr ../docs/hanzi-swap.zip . -x '.*')
mkdir -p docs/studio
cp extension/dub.js extension/dub.css extension/pinyin.js docs/studio/
sed 's#<link rel="stylesheet" href="dub.css">#<link rel="stylesheet" href="dub.css">\n<meta name="viewport" content="width=device-width, initial-scale=1">#' extension/dub.html > docs/studio/index.html
echo "docs/hanzi-swap.zip: $(du -h docs/hanzi-swap.zip | cut -f1)"
