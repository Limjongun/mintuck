#!/bin/sh
set -eu
if [ "${1:-}" = clean ]; then
 rm -f dist/qa.html dist/check.js dist/qa-studio.js dist/fixture.webm
 exit
fi
ffmpeg -loglevel error -y -f lavfi -i 'testsrc2=duration=2:size=180x160:rate=6' -c:v libvpx -threads 1 dist/fixture.webm
cp tests/browser.js dist/check.js
sed 's/return {has:id/window.QA={all,wav};return {has:id/' dist/studio.js >dist/qa-studio.js
sed 's/studio.js/qa-studio.js/;s@</head>@<script defer src="check.js"></script></head>@' dist/index.html >dist/qa.html
