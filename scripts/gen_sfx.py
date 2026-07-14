"""程序化合成全片音效 -> public/sfx/*.wav（零外部素材依赖，可复现）。

用法：python scripts/gen_sfx.py

设计原则（见工程手册音效规划）：
  - 声音身份 = 视觉身份：纸面/文具/桌面 foley（盖章、图钉、马克笔、筹码、打字机），
    合成音的"设计感"正好贴合半调纸面美学，不追求写实。
  - 全部 44.1kHz 单声道 WAV——WAV 无 mp3 编码器首帧延迟，卡点精确到帧。
  - 海浪/火焰/充能为合成近似版，音量压在 0.1~0.2 垫底即可；嫌质感不足时，
    用同名文件替换 public/sfx/ 下的 WAV 即可升级，代码零改动。

每个条目 = (文件名, aevalsrc 表达式, 时长秒, 后置滤镜)。表达式只依赖 t（秒），
random(n) 为 ffmpeg 内建白噪声源（n = 独立发生器编号）。
"""

import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "sfx"

NOISE = "(random(0)-0.5)*2"  # 白噪声 [-1,1]

SOUNDS: list[tuple[str, str, float, str]] = [
    # 盖章：80Hz 闷响 + 快衰减噪声拍击（全片重音）
    ("stamp", f"(sin(2*PI*80*t)*exp(-20*t) + {NOISE}*exp(-45*t)*0.6)*0.95", 0.40,
     "lowpass=f=800"),
    # 「90」落定加长版（仅 S1 卡点用）：同 stamp/slap 音色，衰减放缓、尾音更长
    ("stamp_long", f"(sin(2*PI*80*t)*exp(-7*t) + {NOISE}*exp(-16*t)*0.6)*0.95", 0.90,
     "lowpass=f=800"),
    ("slap_long", f"{NOISE}*exp(-12*t)", 0.55,
     "highpass=f=300,lowpass=f=4000"),
    # 图钉哒（时间轴节点）
    ("pin", f"{NOISE}*exp(-120*t)", 0.08,
     "bandpass=f=3200:w=2400"),
    # 马克笔涂写（S1 红叉连续划，双重不规则调制模拟笔画）
    ("marker", f"{NOISE}*(0.55+0.45*sin(2*PI*6.5*t))*(0.6+0.4*sin(2*PI*1.7*t+1))", 1.80,
     "bandpass=f=1700:w=1800"),
    # 荧光笔划纸（一笔到底的平滑包络）。曾用 2.6kHz 高频带刺耳如啸叫，
    # 改为 850Hz 暗色调软划纸声
    ("highlighter", f"{NOISE}*sin(PI*t/0.55)*sin(PI*t/0.55)", 0.55,
     "bandpass=f=850:w=700"),
    # 纸面拍击（大字蹦出）
    ("slap", f"{NOISE}*exp(-35*t)", 0.20,
     "highpass=f=300,lowpass=f=4000"),
    # 开关咔哒·高（拨回「打」）
    ("click_hi", f"({NOISE}*exp(-150*t) + sin(2*PI*2300*t)*exp(-70*t)*0.5)", 0.09,
     "highpass=f=800"),
    # 开关咔哒·低（拨到「停」）
    ("click_lo", f"({NOISE}*exp(-150*t) + sin(2*PI*850*t)*exp(-60*t)*0.6)", 0.11,
     "lowpass=f=2500"),
    # 筹码落桌（双击 + 1.9kHz 树脂共振）
    ("chip",
     f"(({NOISE}) + sin(2*PI*1900*t)*0.6)*(exp(-90*t) + if(gt(t\\,0.045)\\, exp(-90*(t-0.045))*0.8\\, 0))",
     0.18, "bandpass=f=1900:w=2600"),
    # 扑克牌拍桌（噪声拍 + 120Hz 桌面闷响）。衰减放缓 → 拍桌后留一段尾音
    ("card", f"({NOISE}*exp(-14*t) + sin(2*PI*120*t)*exp(-10*t)*0.5)", 0.70,
     "lowpass=f=5000"),
    # whoosh 上行（噪声包络 + 升调 chirp）
    ("whoosh_up",
     f"({NOISE}*0.8 + sin(2*PI*(250*t+800*t*t))*0.3)*sin(PI*t/0.5)*sin(PI*t/0.5)", 0.50,
     "highpass=f=250,lowpass=f=3500"),
    # whoosh 下行（降调 chirp，也用作红弧回甩/滑落）
    ("whoosh_down",
     f"({NOISE}*0.8 + sin(2*PI*(1100*t-450*t*t))*0.3)*sin(PI*t/0.5)*sin(PI*t/0.5)", 0.50,
     "highpass=f=200,lowpass=f=3000"),
    # 打字机单键
    ("typekey", f"({NOISE}*exp(-160*t) + sin(2*PI*3400*t)*exp(-90*t)*0.35)", 0.06,
     "highpass=f=1000"),
    # 桌面震颤（第四节点震动 / 文字冲击的低频层）
    ("rumble", f"{NOISE}*(1-t/0.5)*(0.6+0.4*sin(2*PI*11*t))*1.4", 0.50,
     "lowpass=f=140"),
    # 海浪环境（双正弦慢涌调制的低通噪声，12s 覆盖 S4 全场）
    ("waves", f"{NOISE}*(0.45+0.3*sin(2*PI*0.085*t)+0.25*sin(2*PI*0.13*t+2))", 12.0,
     "lowpass=f=520"),
    # 火焰噼啪（稀疏脉冲 = 噼啪 + 软噪声床，10s 覆盖 S9）
    ("fire", f"({NOISE}*lt(random(1)\\,0.003)*1.8 + (random(2)-0.5)*0.25)", 10.0,
     "highpass=f=120,lowpass=f=3800"),
    # 电池充能（三次谐波升调 + 音量缓升，7s = 210 帧恰好覆盖充能窗口）
    ("charge",
     "(sin(2*PI*(55*t+6*t*t))*0.55 + sin(2*PI*(110*t+12*t*t))*0.3 + sin(2*PI*(165*t+18*t*t))*0.15)*(0.25+0.75*t/7)",
     7.0, "lowpass=f=800"),
]


TARGET_PEAK_DB = -3.0  # 所有文件统一归一化到 -3dBFS 峰值，cue 表里的 vol 才有一致意义


def _peak_db(path: Path) -> float:
    r = subprocess.run(
        ["ffmpeg", "-i", str(path), "-af", "volumedetect", "-f", "null", "-"],
        capture_output=True, text=True,
    )
    for line in r.stderr.splitlines():
        if "max_volume" in line:
            return float(line.split("max_volume:")[1].replace("dB", "").strip())
    return 0.0


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, expr, dur, post in SOUNDS:
        dst = OUT / f"{name}.wav"
        tmp = OUT / f"_{name}.tmp.wav"
        cmd = [
            "ffmpeg", "-y", "-f", "lavfi",
            "-i", f"aevalsrc='{expr}':s=44100:d={dur}",
            "-af", post,
            "-ar", "44100", "-ac", "1", "-sample_fmt", "s16",
            str(tmp),
        ]
        r = subprocess.run(cmd, capture_output=True, text=True)
        if r.returncode != 0:
            print(f"FAIL {name}: {r.stderr[-300:]}", file=sys.stderr)
            return 1
        # 二次通道：量峰值 -> 增益到统一目标（带通滤波会不可预测地吃掉噪声能量，
        # 曾导致 marker/highlighter/pin 峰值低至 -40dB 以下、实际不可闻）
        gain = TARGET_PEAK_DB - _peak_db(tmp)
        r = subprocess.run(
            ["ffmpeg", "-y", "-i", str(tmp), "-af", f"volume={gain:.1f}dB",
             "-ar", "44100", "-ac", "1", "-sample_fmt", "s16", str(dst)],
            capture_output=True, text=True,
        )
        tmp.unlink(missing_ok=True)
        if r.returncode != 0:
            print(f"FAIL norm {name}: {r.stderr[-300:]}", file=sys.stderr)
            return 1
        print(f"ok  {name}.wav  {dur}s  (归一化 {gain:+.1f}dB)")
    print(f"\n{len(SOUNDS)} 个音效已生成到 {OUT}（峰值统一 {TARGET_PEAK_DB}dBFS）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
