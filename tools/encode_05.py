# 用法: python3 tools/encode_05.py <repo根目錄> <desktop|mobile> <完整05頁.html>
# 把修改後的 05 頁切回 assets/v24_<mode>_05_00..15.js（decode_05.py 的反向）
import json, sys
root, mode, src = sys.argv[1:4]
PREFIX = '(window.__v24_chunks||(window.__v24_chunks=[])).push('
html = open(src, encoding='utf-8').read()
inner = json.dumps(html).replace('</', '<\\/')
# keep the original chunk boundaries' sizing: first 15 chunks share one length, last gets the remainder
old = []
for i in range(16):
    raw = open(f'{root}/assets/v24_{mode}_05_{i:02d}.js', encoding='utf-8').read()
    old.append(len(json.loads(raw[raw.index('.push(')+6:raw.rindex(');')])))
# reuse the original boundaries for chunks 00-14; chunk 15 takes whatever is left
cuts = [sum(old[:i]) for i in range(16)]
if len(inner) > cuts[15]:
    parts = [inner[cuts[i]:cuts[i+1]] for i in range(15)] + [inner[cuts[15]:]]
else:
    # page got much smaller: split evenly into 16 chunks instead
    size = -(-len(inner) // 16)
    parts = [inner[i*size:(i+1)*size] for i in range(16)]
for i, part in enumerate(parts):
    with open(f'{root}/assets/v24_{mode}_05_{i:02d}.js', 'w', encoding='utf-8', newline='') as f:
        f.write(PREFIX + json.dumps(part).replace('</', '<\\/') + ');')
print(mode, 'chunks written; sizes', [len(p) for p in parts])
