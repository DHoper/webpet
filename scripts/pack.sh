#!/bin/bash
# 打包擴充功能：輸出 dist/webpet-extension.zip（上傳商店、放到 GitHub Releases 都用這個）
# 會先複製一份，拿掉 .js 裡 // <測試> … // </測試> 之間只給 tests/ 用的程式，再壓縮
set -e
cd "$(dirname "$0")/.."
mkdir -p dist
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp -r extension "$tmp/ext"
python3 - "$tmp/ext" <<'EOF'
import pathlib, re, sys, subprocess
for f in pathlib.Path(sys.argv[1]).glob('*.js'):
    s = f.read_text(encoding='utf-8')
    t = re.sub(r'\n[ \t]*// <測試>.*?// </測試>[^\n]*', '', s, flags=re.S)
    if t != s:
        f.write_text(t, encoding='utf-8')
        subprocess.run(['node', '-e', 'new Function(require("fs").readFileSync(process.argv[1],"utf8"))', str(f)], check=True)
        print(f'{f.name}: 拿掉 {len(s) - len(t)} 字元的測試程式')
EOF
rm -f dist/webpet-extension.zip
(cd "$tmp/ext" && zip -qr -X "$OLDPWD/dist/webpet-extension.zip" . -x '*.DS_Store')
v=$(python3 -c "import json;print(json.load(open('extension/manifest.json'))['version'])")
echo "dist/webpet-extension.zip  v$v  $(du -h dist/webpet-extension.zip | cut -f1)"
