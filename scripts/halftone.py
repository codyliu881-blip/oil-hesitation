"""把抠好的透明 PNG 转成半调网点风格，匹配参考包的视觉系统（SPEC §3 中景铁律）。

用法：
    python scripts/halftone.py public/scene-01/trump-cutout.png public/scene-01/trump-halftone.png

参数默认值由参考包 iran-halftone.png 实测得来：
  网屏周期 6.6px、网屏角度 45°、网点覆盖率约 50%、边缘抗锯齿（非纯二值）。

调幅网屏（AM screen）算法：把坐标旋转到网屏角度，按周期切成方格，
每格中心画一个圆点，圆点面积正比于该处的墨量（1 - 灰度）。
面积 πR² = ink · p²  =>  R = p·sqrt(ink/π)，故半色调覆盖率随灰度线性变化。
alpha 沿用输入图，不重新抠图。

--contrast：把参考素材的网点模糊回局部覆盖率可知，其面部覆盖率约 0.46，
而本片素材的皮肤墨量本来就有 0.41 —— 两者**平均色调其实一致**，差别在
局部对比：参考图有接近纸白的高光和纯黑的阴影，而摄影棚打光的照片是平的。
所以要的不是提亮（gamma），也不是直方图匹配（会被大面积深色西装带偏），
而是绕 pivot 的 S 曲线：拉开高光与阴影，均值不动。
"""

import argparse
import sys
from pathlib import Path

import numpy as np
from PIL import Image


def halftone(src: Path, dst: Path, period: float, angle: float, gamma: float,
             contrast: float, pivot: float) -> dict:
    im = Image.open(src)
    if im.mode != "RGBA":
        sys.exit(f"输入必须是抠好的 RGBA PNG（当前 {im.mode}），先跑 scripts/cutout.py")
    alpha = np.array(im.getchannel("A"))
    gray = np.array(im.convert("L")).astype(np.float64) / 255.0

    # 墨量：0=白纸 1=实心黑。gamma <1 提亮、>1 压暗
    ink = np.clip(1.0 - gray, 0.0, 1.0) ** gamma
    # 绕 pivot 拉对比：高光推向纸白、阴影推向实心
    ink = np.clip(pivot + (ink - pivot) * contrast, 0.0, 1.0)

    h, w = gray.shape
    y, x = np.mgrid[0:h, 0:w].astype(np.float64)
    t = np.deg2rad(angle)
    u = x * np.cos(t) + y * np.sin(t)
    v = -x * np.sin(t) + y * np.cos(t)

    # 到所在网格中心的距离
    du = (u % period) - period / 2.0
    dv = (v % period) - period / 2.0
    r = np.hypot(du, dv)

    radius = period * np.sqrt(ink / np.pi)
    # 半像素软边 = 抗锯齿，与参考素材一致（其非二值像素占 28.5%）
    coverage = np.clip(radius - r + 0.5, 0.0, 1.0)

    out_gray = np.round((1.0 - coverage) * 255).astype(np.uint8)
    rgba = np.dstack([out_gray, out_gray, out_gray, alpha])
    dst.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgba, "RGBA").save(dst)

    inside = alpha > 240
    g = out_gray[inside]
    return {
        "size": f"{w}×{h}",
        "period_px": period,
        "angle_deg": angle,
        "gamma": gamma,
        "ink_pct": round(100 * float((g < 128).mean()), 1),
        "bimodal_pct": round(100 * float(((g <= 30) | (g >= 225)).mean()), 1),
    }


def main():
    p = argparse.ArgumentParser()
    p.add_argument("src", type=Path)
    p.add_argument("dst", type=Path)
    p.add_argument("--period", type=float, default=6.6, help="网屏周期(px)，实测自参考素材")
    p.add_argument("--angle", type=float, default=45.0)
    p.add_argument("--gamma", type=float, default=1.0)
    p.add_argument("--contrast", type=float, default=2.0, help="绕 pivot 的对比系数")
    p.add_argument("--pivot", type=float, default=0.44, help="皮肤墨量，实测自参考素材面部")
    a = p.parse_args()

    info = halftone(a.src, a.dst, a.period, a.angle, a.gamma, a.contrast, a.pivot)
    print(f"{a.src} -> {a.dst}")
    for k, v in info.items():
        print(f"  {k:12} {v}")
    print("  reference iran-halftone.png: ink_pct 50.6  bimodal_pct 71.5")


if __name__ == "__main__":
    main()
