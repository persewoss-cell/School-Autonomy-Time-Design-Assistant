# -*- coding: utf-8 -*-
"""본문 글자에 밑줄+기울임을 넣는다 (메모와 함께 '빠진 부분'을 문서에 표시할 때, 사용자 요청 2026-11-29).
내용 요소가 성취기준에 없거나, 성취기준 문구가 내용 요소에 없을 때 그 글자에 표시한다.
사용: python3 -I underline.py 원본.hwpx 결과.hwpx 목록.json   ([{"find": "글자", "nth": 1}, ...])
- find는 본문 <hp:t> 한 칸 안에 있어야 한다(메모 내용 칸은 세지 않음). nth는 그 글자가 든 칸 중 몇 번째인지.
- 원래 글자 모양을 복사해 기울임·밑줄만 더한 글자 모양(charPr)을 새로 만든다.
- 바꾼 문단의 <hp:linesegarray>는 지운다(한글이 다시 계산)."""
import re, sys, zipfile, json, os
from xml.sax.saxutils import escape
import xml.etree.ElementTree as ET

src, dst, spec = sys.argv[1:4]
items = json.load(open(spec, encoding="utf-8"))
zin = zipfile.ZipFile(src)
xml = zin.read("Contents/section0.xml").decode("utf8")
hdr = zin.read("Contents/header.xml").decode("utf8")

def memo_ranges(x):
    return [(m.start(), m.end()) for m in re.finditer(r'<hp:fieldBegin [^>]*type="MEMO".*?</hp:fieldBegin>', x, re.S)]
def unent(s):
    return s.replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", '"').replace("&apos;", "'").replace("&amp;", "&")

next_id = max(int(i) for i in re.findall(r'<hh:charPr id="(\d+)"', hdr)) + 1
made = {}
def styled(cid):
    """원래 글자 모양 cid에 기울임+밑줄을 더한 새 글자 모양 id"""
    global hdr, next_id
    if cid in made:
        return made[cid]
    c = re.search(r'<hh:charPr id="%s".*?</hh:charPr>' % cid, hdr, re.S).group(0)
    n = re.sub(r'id="%s"' % cid, f'id="{next_id}"', c, count=1)
    if "<hh:italic/>" not in n:
        n = n.replace("<hh:bold/>", "<hh:italic/><hh:bold/>", 1) if "<hh:bold/>" in n else n.replace("<hh:underline", "<hh:italic/><hh:underline", 1)
    n = re.sub(r'<hh:underline type="[A-Z]+"', '<hh:underline type="BOTTOM"', n, count=1)
    end = hdr.index("</hh:charProperties>")
    hdr = hdr[:end] + n + hdr[end:]
    cnt = int(re.search(r'<hh:charProperties itemCnt="(\d+)"', hdr).group(1))
    hdr = hdr.replace(f'<hh:charProperties itemCnt="{cnt}"', f'<hh:charProperties itemCnt="{cnt + 1}"', 1)
    made[cid] = str(next_id); next_id += 1
    return made[cid]

report = []
for it in items:
    want = escape(it["find"]); nth = it.get("nth", 1)
    rng = memo_ranges(xml)
    pat = r"<hp:t>(.*?)</hp:t>" if os.environ.get("MEMO_TAGGED") else r"<hp:t>([^<]*)</hp:t>"  # 변경 추적 표시가 섞인 칸도 찾기
    hits = [m for m in re.finditer(pat, xml, re.S)
            if want in m.group(1) and not any(a <= m.start() < b for a, b in rng)]
    if len(hits) < nth:
        report.append(("없음", it["find"])); continue
    h = hits[nth - 1]
    rs = xml.rfind("<hp:run ", 0, h.start())
    cid = re.match(r'<hp:run charPrIDRef="(\d+)"', xml[rs:]).group(1)
    new = styled(cid)
    t = h.group(1); i = t.index(want)
    pre, mid, post = t[:i], t[i:i + len(want)], t[i + len(want):]
    rep = (f"<hp:t>{pre}</hp:t></hp:run><hp:run charPrIDRef=\"{new}\"><hp:t>{mid}</hp:t></hp:run>"
           f"<hp:run charPrIDRef=\"{cid}\"><hp:t>{post}</hp:t>")
    xml = xml[:h.start()] + rep + xml[h.end():]
    # 이 문단의 줄 배치 정보 지우기
    pe = xml.find("</hp:p>", h.start())
    ps = xml.rfind("<hp:p ", 0, h.start())
    seg = xml[ps:pe]
    last = seg.rfind("<hp:linesegarray>")
    if last != -1 and "</hp:p>" not in seg[last:] and "<hp:p " not in seg[last:]:
        e = seg.find("</hp:linesegarray>", last) + len("</hp:linesegarray>")
        xml = xml[:ps + last] + xml[ps + e:]
    report.append(("표시", it["find"]))
xml = xml.replace("<hp:t></hp:t>", "<hp:t/>")
ET.fromstring(xml.encode()); ET.fromstring(hdr.encode())
with zipfile.ZipFile(dst, "w") as z:
    for info in zin.infolist():
        data = xml.encode() if info.filename == "Contents/section0.xml" else hdr.encode() if info.filename == "Contents/header.xml" else zin.read(info.filename)
        z.writestr(info, data, compress_type=info.compress_type)
for r in report: print(*r)
