# -*- coding: utf-8 -*-
"""한글(hwpx) 메모의 작성 시각을 사람이 차례로 단 것처럼 바꾼다 (사용자 요청, 2026-11-29: 항상 적용).
- 문서 순서대로, 메모 길이(글자 수)에 따라 간격을 둔다: 읽고 생각하는 시간 40~120초 + 글자당 약 1.2초.
- 첫 메모 시각은 그 파일의 가장 이른 메모 시각을 그대로 쓴다(없으면 지금에서 전체 걸린 시간을 뺀 시각).
- 본문과 메모 글자는 바꾸지 않는다. CreateDateTime과 Command 안의 시각(FILETIME)만 바꾼다.
사용: python3 -I retime.py 원본.hwpx 결과.hwpx [--start=2026-11-29T05:10:00Z]
"""
import re, sys, zipfile, random, time, calendar

MEMO = re.compile(r'<hp:fieldBegin [^>]*type="MEMO".*?</hp:fieldBegin>', re.S)

def filetime(t):
    v = int((t + 11644473600) * 10_000_000)
    return v & 0xFFFFFFFF, v >> 32

def parse_iso(s):
    return calendar.timegm(time.strptime(s, "%Y-%m-%dT%H:%M:%SZ"))

def durations(blocks, seed):
    rnd = random.Random(seed)
    out = []
    for b in blocks:
        sub = re.search(r"<hp:subList.*?</hp:subList>", b, re.S)
        n = len("".join(re.findall(r"<hp:t>([^<]*)</hp:t>", sub.group(0) if sub else "")))
        out.append(rnd.randint(40, 120) + int(n * rnd.uniform(1.0, 1.4)))
    return out

def retime_xml(xml, start=None, seed=None, end=None, only=None):
    """end를 주면 마지막 메모가 그 시각에 끝나도록 거꾸로 맞춘다 (새로 단 메모용).
    only를 주면 그 id의 메모만 바꾼다(다른 사람 메모의 시각은 그대로)."""
    keep = lambda b: only is None or re.search(r'fieldBegin id="(\d+)"', b).group(1) in only
    blocks = [b for b in MEMO.findall(xml) if keep(b)]
    if not blocks:
        return xml, []
    if end is not None:
        durs = durations(blocks, seed)
        start = end - sum(durs[1:])
    elif start is None:
        olds = [parse_iso(d) for b in blocks for d in re.findall(r'name="CreateDateTime">([^<]+)<', b)]
        durs = durations(blocks, seed)
        start = min(olds) if olds else time.time() - sum(durs)
    else:
        durs = durations(blocks, seed)
    t = float(start)
    times, it = [], iter(range(len(blocks)))
    def fix(m):
        nonlocal t
        b = m.group(0)
        if not keep(b):
            return b
        i = next(it)
        if i > 0:
            t += durs[i]
        iso = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(t))
        lo, hi = filetime(t)
        b = re.sub(r'(name="CreateDateTime">)[^<]*(<)', rf"\g<1>{iso}\2", b)
        b = re.sub(r'(name="Command">MEMO/\d+/\d+/)\d+/\d+/', rf"\g<1>{lo}/{hi}/", b)
        times.append(iso)
        return b
    return MEMO.sub(fix, xml), times

if __name__ == "__main__":
    import xml.etree.ElementTree as ET
    src, dst = sys.argv[1], sys.argv[2]
    opt = dict(a[2:].split("=", 1) for a in sys.argv[3:] if a.startswith("--") and "=" in a)
    start = parse_iso(opt["start"]) if "start" in opt else None
    zin = zipfile.ZipFile(src)
    xml = zin.read("Contents/section0.xml").decode("utf8")
    out, times = retime_xml(xml, start, seed=src)
    ET.fromstring(out.encode("utf8"))
    with zipfile.ZipFile(dst, "w") as z:
        for info in zin.infolist():
            z.writestr(info, out.encode("utf8") if info.filename == "Contents/section0.xml" else zin.read(info.filename), compress_type=info.compress_type)
    print(len(times), "memos:", times[0] if times else "-", "→", times[-1] if times else "-")
