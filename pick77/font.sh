#!/bin/sh
# 標題字：只切這兩頁用到的字（來源跟 fonts/phk_title.woff2 同一套：Chiron GoRound TC 900，OFL 1.1，見 fonts/LICENSES.md）
# 用法：sh pick77/font.sh ChironGoRoundTC_900Black.ttf ；兩頁加了新字要重切一次
cd "$(dirname "$0")/.." && cat clearpick.html washpick.html pick77/*.js js/data.js js/balance.js 2>/dev/null | python3 -c "import sys;print(''.join(sorted(set(sys.stdin.read()))))" > /tmp/p77.txt
pyftsubset "$1" --text-file=/tmp/p77.txt --flavor=woff2 --output-file=pick77/title.woff2 --layout-features='' && ls -l pick77/title.woff2
