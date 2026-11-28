#!/bin/sh
# grab.sh <unit> <n> <anims...> : copy newest workbench preview and slice it
u=$1; n=$2; shift 2
f=$(ls -t /tmp/claude-tool-results/*/*.png | head -1)
cp "$f" sheets/${u}_$n.png && python3 extract.py $u sheets/${u}_$n.png "$@"
