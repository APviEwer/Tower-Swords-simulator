# 用法: python3 tools/decode_05.py <repo根目錄> <desktop|mobile> <輸出.html>  把 05 頁的 16 塊還原成完整 HTML
import json,sys,glob
root,mode,out=sys.argv[1:4]
parts=[]
for i in range(16):
    raw=open(f"{root}/assets/v24_{mode}_05_{i:02d}.js",encoding='utf-8').read()
    a=raw.index('.push(');b=raw.rindex(');')
    parts.append(json.loads(raw[a+6:b]))
open(out,'w',encoding='utf-8').write(json.loads(''.join(parts)))
