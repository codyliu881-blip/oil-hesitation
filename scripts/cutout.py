"""抠图：素材 -> 带 alpha 的 PNG。

用法：
    # 实心主体 + 纯色底（SPEC §7 原规范，本项目 S1 特朗普）
    python scripts/cutout.py trump-raw.png public/scene-01/trump-cutout.png

    # 半调网点素材
    python scripts/cutout.py in.png out.png --mode silhouette

两种模式：

floodfill（默认，SPEC §7 原规范，适用于**实心主体 + 纯色底**）
  1. 从四角 flood-fill 键出背景（容差默认 55）。不从边中点取种子——宽主体
     顶到画面边缘时，种子会漏进主体内部。
  2. ndimage.label 只保留最大连通不透明区域，保住衣领等内部填充。

silhouette（适用于**半调网点/点画素材**）
  半调图的亮部是"白纸 + 稀疏黑点"，纸的颜色与背景**完全相同**，flood-fill
  会顺着网点缝隙灌进主体，把下巴、领口啃出锯齿缺口。所以不能从纸去找背景，
  要从墨点去重建轮廓：
  1. ink = 灰度 < 阈值（半调图直方图是双峰的，128 干净分离）
  2. 形态学闭运算，半径 > 网点间距 -> 稀疏墨点连成实心块
  3. binary_fill_holes 填上被主体包围的纯白区域（衬衫、领口）
  4. 取最大连通域作为剪影
  alpha 是**实心剪影**，网点白纸保留在内部——与参考包的 halftone 素材一致
  （其 alpha 内部有 ~29% 白纸像素）。
"""

import argparse
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

CONNECTIVITY = np.ones((3, 3), dtype=int)  # 8 邻接


def _largest_component(mask: np.ndarray):
    labels, n = ndimage.label(mask, structure=CONNECTIVITY)
    if n == 0:
        sys.exit("未找到前景：阈值/容差可能过大，整图被键掉了")
    sizes = ndimage.sum(mask, labels, range(1, n + 1))
    keep = int(np.argmax(sizes)) + 1
    return labels == keep, n, sizes


def _mask_floodfill(im: Image.Image, tolerance: int):
    w, h = im.size
    sentinel = (255, 0, 255)
    work = im.copy()
    if (np.array(work) == np.array(sentinel)).all(axis=2).any():
        sentinel = (0, 255, 0)
    for seed in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]:
        ImageDraw.floodfill(work, seed, sentinel, thresh=tolerance)
    bg = (np.array(work) == np.array(sentinel)).all(axis=2)
    mask, n, _ = _largest_component(~bg)
    return mask, {"components": n}


def _mask_silhouette(im: Image.Image, ink_threshold: int, close_radius: int):
    ink = np.array(im.convert("L")) < ink_threshold
    if not ink.any():
        sys.exit("未找到墨点：--ink-threshold 可能过低")
    disk = ndimage.iterate_structure(
        ndimage.generate_binary_structure(2, 1), close_radius
    )
    solid = ndimage.binary_fill_holes(ndimage.binary_closing(ink, structure=disk))
    mask, n, _ = _largest_component(solid)

    # 自检：主体亮部的网点间距。闭运算半径小于它，亮部轮廓就会被背景啃出缺口
    # （本项目的手部关节、领口即因 r=5 < 7.8 而缺角）。
    gap = float(np.percentile(ndimage.distance_transform_edt(~ink)[mask], 99))
    if close_radius < gap:
        print(f"警告：--close-radius {close_radius} 小于实测网点间距 p99 {gap:.1f}，"
              f"亮部边缘可能残缺。建议 --close-radius {int(np.ceil(gap))}", file=sys.stderr)
    return mask, {"components": n, "ink_pct": round(100 * ink.mean(), 1),
                  "dot_gap_p99": round(gap, 1)}


def cutout(src: Path, dst: Path, mode: str, tolerance: int,
           ink_threshold: int, close_radius: int, feather: float) -> dict:
    im = Image.open(src).convert("RGB")
    w, h = im.size

    if mode == "floodfill":
        mask, info = _mask_floodfill(im, tolerance)
    else:
        mask, info = _mask_silhouette(im, ink_threshold, close_radius)

    if mask[0, 0] or mask[0, -1] or mask[-1, 0] or mask[-1, -1]:
        print("警告：主体触及画面四角，抠图结果可能包含背景", file=sys.stderr)

    alpha = (mask * 255).astype(np.uint8)
    if feather:
        alpha = ndimage.gaussian_filter(alpha, sigma=feather)
    img = Image.fromarray(np.dstack([np.array(im), alpha]), "RGBA")

    ys, xs = np.nonzero(mask)
    box = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
    img = img.crop(box)

    dst.parent.mkdir(parents=True, exist_ok=True)
    img.save(dst)

    inside = np.array(img.convert("L"))[np.array(img.getchannel("A")) > 240]
    return {
        "mode": mode,
        "source": f"{w}×{h}",
        **info,
        "subject_pct": round(100 * mask.mean(), 1),
        "paper_inside_pct": round(100 * (inside >= 240).mean(), 1),
        "bbox": box,
        "output": f"{img.width}×{img.height}",
    }


def main():
    p = argparse.ArgumentParser()
    p.add_argument("src", type=Path)
    p.add_argument("dst", type=Path)
    p.add_argument("--mode", choices=["floodfill", "silhouette"], default="floodfill")
    p.add_argument("--tolerance", type=int, default=55, help="floodfill 模式的键出容差")
    p.add_argument("--ink-threshold", type=int, default=128)
    p.add_argument("--close-radius", type=int, default=8, help="须大于半调网点间距（脚本会自检并提示）")
    p.add_argument("--feather", type=float, default=0, help="alpha 高斯羽化 sigma，0=硬边")
    a = p.parse_args()

    info = cutout(a.src, a.dst, a.mode, a.tolerance,
                  a.ink_threshold, a.close_radius, a.feather)
    print(f"{a.src} -> {a.dst}")
    for k, v in info.items():
        print(f"  {k:18} {v}")


if __name__ == "__main__":
    main()
