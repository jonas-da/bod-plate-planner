#!/bin/sh
# Builds the GitHub Pages site into docs/.
# index.html is written as a page fragment (the claude.ai artifact adds <html>/<head>/<body>);
# this wraps it in a full document so it works on any static host.
set -e
cd "$(dirname "$0")"
rm -rf docs && mkdir -p docs/src
{
  printf '<!doctype html>\n<html lang="nb">\n<head>\n<meta charset="utf-8">\n'
  printf '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
  printf '<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}img{max-width:100%%}[hidden]{display:none!important}</style>\n'
  printf '</head>\n<body>\n'
  cat index.html
  printf '\n</body>\n</html>\n'
} > docs/index.html
cp src/optimizer.js src/worker.js src/i18n.js docs/src/
touch docs/.nojekyll
echo "Built docs/ ($(wc -c < docs/index.html) bytes)"
