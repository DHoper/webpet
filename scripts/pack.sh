#!/bin/bash
# 打包擴充功能：輸出 dist/webpet-extension.zip（上傳商店、放到 GitHub Releases 都用這個）
set -e
cd "$(dirname "$0")/.."
mkdir -p dist
rm -f dist/webpet-extension.zip
(cd extension && zip -qr -X ../dist/webpet-extension.zip . -x '*.DS_Store')
v=$(python3 -c "import json;print(json.load(open('extension/manifest.json'))['version'])")
echo "dist/webpet-extension.zip  v$v  $(du -h dist/webpet-extension.zip | cut -f1)"
