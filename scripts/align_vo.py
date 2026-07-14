"""全自动 VO 对齐：vo.mp3 + script.md -> transcript-beats.md

用法：python scripts/align_vo.py
换话题时只需替换 public/audio/vo.mp3 与 script.md，本脚本不含任何题材相关内容。

流程：
  1. faster-whisper (small/cpu/int8/zh) 词级转写
  2. 归一化（去标点、全角转半角、中文数字转阿拉伯数字）后，用 rapidfuzz
     把词流按顺序切分到 script.md 的已知行上
  3. 【】标记的卡点词在所属 beat 的词级时间戳内定位。字符匹配失败时回退到
     拼音匹配——whisper 的同音字误识别（袭船/细传、拖不起/脱不起）是中文
     场景的系统性问题，字符相似度对它无效。命中方式记入输出表以便审计。
  4. 相似度 < 85 或卡点词未命中 -> 输出表中标 ⚠ 并附 whisper 原文

时间轴有两套：
  - 语音窗口：whisper 实测的句子起止，卡点词时间戳基于它
  - 场景窗口：连续无缝的切点（本 beat 结束 = 下一 beat 起始），供 <Series>
    直接使用。它同时保证 whisper 漏识句尾词时窗口不会偏短。
"""

import re
import sys
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path

from faster_whisper import WhisperModel
from pypinyin import lazy_pinyin
from rapidfuzz import fuzz

ROOT = Path(__file__).resolve().parent.parent
AUDIO = ROOT / "public" / "audio" / "vo.mp3"
SCRIPT = ROOT / "script.md"
OUT = ROOT / "transcript-beats.md"

FPS = 30
MATCH_THRESHOLD = 85.0

# ---------------------------------------------------------------- 归一化

CN_DIGIT = {"〇": 0, "零": 0, "一": 1, "二": 2, "三": 3, "四": 4,
            "五": 5, "六": 6, "七": 7, "八": 8, "九": 9, "两": 2}
CN_UNIT = {"十": 10, "百": 100, "千": 1000}
CN_NUM = set(CN_DIGIT) | set(CN_UNIT)

KEEP = re.compile(r"[0-9a-zA-Z一-鿿]")


def _cn_run_to_arabic(run: str) -> str:
    """把一段连续的中文数字字符转成阿拉伯数字串。九十->90，十五->15，二〇二五->2025。"""
    if all(c in CN_DIGIT for c in run):  # 纯数字读法，逐字映射
        return "".join(str(CN_DIGIT[c]) for c in run)
    total = 0
    num = None
    for c in run:
        if c in CN_DIGIT:
            num = CN_DIGIT[c]
        else:  # 单位
            total += (1 if num is None else num) * CN_UNIT[c]
            num = None
    if num is not None:
        total += num
    return str(total)


def normalize(chars):
    """输入 [(char, tag)]，输出 (归一化字符串, [tag])，两者等长。

    tag 用于把归一化后的每个字符追溯回它来自哪个 whisper 词。
    中文数字整段转换时，整段输出统一归属该段首字符的 tag。
    """
    # 全角转半角 + 丢弃标点空白
    flat = []
    for ch, tag in chars:
        for c in unicodedata.normalize("NFKC", ch):
            if KEEP.match(c):
                flat.append((c, tag))

    out, tags, i = [], [], 0
    while i < len(flat):
        if flat[i][0] in CN_NUM:
            j = i
            while j < len(flat) and flat[j][0] in CN_NUM:
                j += 1
            arabic = _cn_run_to_arabic("".join(c for c, _ in flat[i:j]))
            out.extend(arabic)
            tags.extend([flat[i][1]] * len(arabic))
            i = j
        else:
            out.append(flat[i][0])
            tags.append(flat[i][1])
            i += 1
    return "".join(out), tags


def norm_text(text: str) -> str:
    s, _ = normalize([(c, 0) for c in text])
    return s


_PY_CACHE = {}


def pinyin_of(s: str):
    """逐字取拼音（不带声调）。逐字而非整串，是为了让结果与字符位置一一对应。"""
    out = []
    for c in s:
        if c not in _PY_CACHE:
            _PY_CACHE[c] = lazy_pinyin(c)[0] if "一" <= c <= "鿿" else c
        out.append(_PY_CACHE[c])
    return out


def find_sublist(hay, needle, start=0):
    for i in range(start, len(hay) - len(needle) + 1):
        if hay[i:i + len(needle)] == needle:
            return i
    return -1


# ---------------------------------------------------------------- 数据结构

@dataclass
class Word:
    text: str
    start: float
    end: float


@dataclass
class Beat:
    idx: int
    raw: str            # 原始行（含【】）
    display: str        # 去掉【】的旁白句
    cues: list          # 卡点词原文
    score: float = 0.0
    start: float = 0.0  # 语音窗口（whisper 实测）
    end: float = 0.0
    sf: int = 0         # 场景窗口（连续切点，供 <Series>）
    ef: int = 0
    w0: int = 0
    w1: int = 0
    heard: str = ""     # whisper 原文
    matched: bool = False
    warn: list = field(default_factory=list)


def f(t: float) -> int:
    return round(t * FPS)


# ---------------------------------------------------------------- 输入

def load_script():
    beats = []
    for line in SCRIPT.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        cues = re.findall(r"【(.+?)】", line)
        beats.append(Beat(idx=len(beats) + 1,
                          raw=line,
                          display=line.replace("【", "").replace("】", ""),
                          cues=cues))
    return beats


def transcribe():
    print("加载 faster-whisper small（首次运行需从 HuggingFace 下载 ~460MB 模型，请稍候）…",
          file=sys.stderr)
    model = WhisperModel("small", device="cpu", compute_type="int8")
    print("转写中（52秒音频 CPU 约需 1 分钟）…", file=sys.stderr)
    segments, info = model.transcribe(
        str(AUDIO),
        language="zh",
        word_timestamps=True,
        initial_prompt="以下是简体中文的新闻评论旁白。",
    )
    words = [Word(w.word, w.start, w.end)
             for seg in segments for w in (seg.words or [])]
    return words, info.duration


# ---------------------------------------------------------------- 对齐

def char_time(words, tags, gnorm, gidx: float):
    """把归一化字符位置换算成秒。在词内按字符比例线性插值，提高卡点精度。"""
    wi = tags[gidx]
    w = words[wi]
    span = [k for k, t in enumerate(tags) if t == wi]
    pos = span.index(gidx)
    frac = pos / max(len(span), 1)
    return w.start + frac * (w.end - w.start)


def align_beats(beats, words, gnorm, tags, total_frames):
    cursor = 0
    for b in beats:
        target = norm_text(b.display)
        lo = cursor
        hi = min(len(gnorm), cursor + len(target) * 2 + 60)
        window = gnorm[lo:hi]
        if not window:
            b.warn.append("音频词流已耗尽，未能匹配")
            continue

        a = fuzz.partial_ratio_alignment(target, window)
        b.score = a.score
        s, e = lo + a.dest_start, lo + max(a.dest_end, a.dest_start + 1)

        b.matched = True
        b.w0, b.w1 = tags[s], tags[e - 1]
        b.start, b.end = words[b.w0].start, words[b.w1].end
        b.heard = "".join(w.text for w in words[b.w0:b.w1 + 1]).strip()
        if b.score < MATCH_THRESHOLD:
            b.warn.append(f"beat 匹配相似度 {b.score:.1f}% < {MATCH_THRESHOLD:.0f}%")
        cursor = e

    # 场景窗口：切点落在下一 beat 的起音处，句间停顿归前一个场景。
    # 这样 <Series> 无缝衔接，且 whisper 漏识句尾词（如「蓄力」）时窗口不会偏短。
    ok = [b for b in beats if b.matched]
    for i, b in enumerate(ok):
        b.sf = 0 if i == 0 else f(b.start)
        b.ef = total_frames if i == len(ok) - 1 else f(ok[i + 1].start)


def locate_cues(beats, words, gnorm, tags):
    """在 beat 的词级时间戳内定位每个卡点词。三级回退，命中方式一并返回。"""
    gpy = pinyin_of(gnorm)
    rows = []
    for b in beats:
        if not b.cues or not b.matched:
            continue
        span = [k for k, t in enumerate(tags) if b.w0 <= t <= b.w1]
        if not span:
            continue
        lo, hi = span[0], span[-1] + 1
        seg, seg_py = gnorm[lo:hi], gpy[lo:hi]

        search_from = 0
        for cue in b.cues:
            q = norm_text(cue)
            i, how = seg.find(q, search_from), "字符"

            if i < 0:  # 同音字误识别：拼音逐音节精确匹配
                i = find_sublist(seg_py, pinyin_of(q), search_from)
                how = "拼音"

            if i < 0:  # 最后的模糊兜底
                a = fuzz.partial_ratio_alignment(q, seg[search_from:])
                if a and a.score >= MATCH_THRESHOLD:
                    i, how = search_from + a.dest_start, f"模糊{a.score:.0f}%"

            if i < 0:
                b.warn.append(f"卡点词「{cue}」未在本 beat 内定位到")
                rows.append((cue, None, None, b.idx, "未命中", ""))
                continue

            heard = seg[i:i + len(q)]
            search_from = i + len(q)
            t = char_time(words, tags, gnorm, lo + i)
            rows.append((cue, t, f(t), b.idx, how, heard))
    return rows


# ---------------------------------------------------------------- 输出

def render(beats, cues, duration):
    total_frames = round(duration * FPS)
    L = []
    L.append("# transcript-beats.md")
    L.append("")
    L.append(f"由 `scripts/align_vo.py` 自动生成。音频 `public/audio/vo.mp3`，"
             f"时长 **{duration:.2f}s**，{FPS}fps → **{total_frames} 帧**。")
    L.append("")
    L.append("## Beat 表")
    L.append("")
    L.append("语音窗口 = whisper 实测起止；场景窗口 = 连续切点，直接用作 "
             "`<Series.Sequence durationInFrames>`。")
    L.append("")
    L.append("| # | 旁白句 | 语音 start(s) | 语音 end(s) | 场景 start(f) | 场景 end(f) | 时长(f) | 相似度 |")
    L.append("|---|---|---|---|---|---|---|---|")
    for b in beats:
        mark = "⚠ " if b.warn else ""
        L.append(f"| {mark}{b.idx} | {b.display} | {b.start:.2f} | {b.end:.2f} | "
                 f"{b.sf} | {b.ef} | {b.ef - b.sf} | {b.score:.1f}% |")
    L.append("")
    L.append("## 卡点词表")
    L.append("")
    L.append("| 卡点词 | 秒 | 帧 | 所属 beat | 命中方式 | whisper 原文 |")
    L.append("|---|---|---|---|---|---|")
    for cue, t, fr, bi, how, heard in cues:
        if t is None:
            L.append(f"| ⚠ {cue} | — | — | {bi} | 未命中 | — |")
        else:
            flag = "" if how == "字符" else " ⚑"
            L.append(f"| {cue}{flag} | {t:.2f} | {fr} | {bi} | {how} | {heard} |")
    L.append("")
    if any(r[4] != "字符" and r[1] is not None for r in cues):
        L.append("> ⚑ = 非字符精确命中（whisper 同音字误识别，已按拼音定位）。"
                 "时间戳可用，但请对照「whisper 原文」列确认是同一个词。")
        L.append("")
    L.append("## ⚠ 人工复核清单")
    L.append("")
    flagged = [b for b in beats if b.warn]
    if not flagged:
        L.append("无。所有 beat 与卡点词均高置信度命中。")
    else:
        for b in flagged:
            L.append(f"- **Beat {b.idx}** — {'；'.join(b.warn)}")
            L.append(f"  - 脚本：{b.display}")
            L.append(f"  - whisper 原文：{b.heard or '（空）'}")
            L.append(f"  - 当前窗口：{b.start:.2f}s – {b.end:.2f}s")
    L.append("")
    L.append("## 校验")
    L.append("")
    covered = sum(b.ef - b.sf for b in beats if b.matched)
    delta = total_frames - covered
    L.append(f"- 场景帧数总和：**{covered}** 帧")
    L.append(f"- 音频总帧数：**{total_frames}** 帧（{duration:.2f}s × {FPS}fps）")
    L.append(f"- 差值：**{delta}** 帧 — {'✅ 无缝覆盖' if delta == 0 else '❌ 场景未覆盖全片'}")
    L.append(f"- 语音实际范围：{f(beats[0].start)} – {f(beats[-1].end)} 帧"
             f"（首尾静音 {f(beats[0].start)} + {total_frames - f(beats[-1].end)} 帧已并入首/末场景）")
    L.append("")
    OUT.write_text("\n".join(L) + "\n", encoding="utf-8")
    print(f"已写出 {OUT}", file=sys.stderr)


def main():
    beats = load_script()
    words, duration = transcribe()
    if not words:
        sys.exit("whisper 未返回词级时间戳")
    gnorm, tags = normalize([(c, i) for i, w in enumerate(words) for c in w.text])
    align_beats(beats, words, gnorm, tags, round(duration * FPS))
    cues = locate_cues(beats, words, gnorm, tags)
    render(beats, cues, duration)


if __name__ == "__main__":
    main()
