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

# 本機版：manifest 多一個固定的 key，擴充功能 ID 永遠是 scripts/local-id.txt 那個，
# 換資料夾、換版本都不會變，存檔就會留著（商店版不能帶 key，所以分開打包）
python3 - "$tmp/ext/manifest.json" scripts/local-key.txt <<'EOF2'
import json, sys
m = json.load(open(sys.argv[1], encoding='utf-8'))
m['key'] = open(sys.argv[2]).read().strip()
json.dump(m, open(sys.argv[1], 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
EOF2
rm -f dist/webpet-local.zip
(cd "$tmp/ext" && zip -qr -X "$OLDPWD/dist/webpet-local.zip" . -x '*.DS_Store')
echo "dist/webpet-local.zip  v$v（本機版，ID $(cat scripts/local-id.txt)）"
