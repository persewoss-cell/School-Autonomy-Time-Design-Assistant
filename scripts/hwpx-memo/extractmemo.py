# -*- coding: utf-8 -*-
"""메모가 달린 hwpx에서 메모 목록을 뽑아 addmemo.py 형식(JSON)으로 저장한다.
기존 메모를 유지한 채 새 메모를 더하거나 고칠 때: extractmemo → stripmemo → (목록 고치기) → addmemo.
사용: python3 -I extractmemo.py 메모있는.hwpx 메모지운.hwpx 결과.json
nth는 '메모를 지운 파일' 기준으로 계산한다(지우면 메모 때문에 나뉜 글자가 다시 붙기 때문)."""
import re, sys, zipfile, json

def unent(x):
    return x.replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", '"').replace("&apos;", "'").replace("&amp;", "&")
src, stripped, dst = sys.argv[1:4]
s = zipfile.ZipFile(src).read("Contents/section0.xml").decode()
MEMO = re.compile(r'<hp:fieldBegin id="(\d+)" type="MEMO"[^>]*>(.*?)</hp:fieldBegin>', re.S)
plain = MEMO.sub("", s)  # 메모 내용 뺀 본문 (위치 계산용)
memos = []
for m in MEMO.finditer(s):
    bid, inner = m.group(1), m.group(2)
    sub = re.search(r"<hp:subList.*?</hp:subList>", inner, re.S).group(0)
    lines = [unent("".join(re.findall(r"<hp:t>([^<]*)</hp:t>", p))) for p in re.findall(r"<hp:p\b.*?</hp:p>", sub, re.S)]
    end = s.find(f'beginIDRef="{bid}"', m.end())
    anchor = unent("".join(re.findall(r"<hp:t>([^<]*)</hp:t>", s[m.end():end])))
    before = unent("".join(re.findall(r"<hp:t>([^<]*)</hp:t>", MEMO.sub("", s[:m.start()]))))
    memos.append(dict(anchor=anchor, occ=before.count(anchor) if anchor else 0, lines=[l for l in lines if l.strip()]))
st = zipfile.ZipFile(stripped).read("Contents/section0.xml").decode()
ts = [unent(t) for t in re.findall(r"<hp:t>([^<]*)</hp:t>", st)]
out = []
for mm in memos:
    a = mm["anchor"]
    if not a.strip():
        print("빈 대상 메모 건너뜀:", mm["lines"][:1]); continue
    seen, cnt, nth = "", 0, None
    acc = 0
    for t in ts:
        if a in t:
            cnt += 1
            # 이 칸 안의 대상 글자가 전체 본문에서 몇 번째 등장인지
            if seen.count(a) + 0 >= mm["occ"] - (t.count(a) - 1) and seen.count(a) <= mm["occ"]:
                nth = cnt; break
        seen += t
    if nth is None:
        print("자리 못 찾음:", a); continue
    out.append(dict(find=a, nth=nth, tag=mm["lines"][0], body="\n".join(mm["lines"][1:])))
json.dump(out, open(dst, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(out), "memos →", dst)
