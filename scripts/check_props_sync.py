"""比对「两份 props」是否同步（工程手册 §0 约束二）。

时间/位置类参数在项目里存在两份、且不会自动同步：
  - src/Root.tsx 各场景 defaultProps      —— Studio 单场景预览用，Save props 会写它
  - src/OilHesitationSequence 的 s1-s9    —— 成片合成用，只能手改代码

Studio 的 Save props 只写 Root.tsx，成片用另一份 s1-s9。改了一处不同步到另一处，
成片里就看不到你的改动。每攒几个 Studio 改动、或换主题时跑一下本脚本查漏。

用法：
    PYTHONIOENCODING=utf-8 python scripts/check_props_sync.py
    # Windows 终端打印中文报编码错时，务必先设 PYTHONIOENCODING=utf-8

退出码：0 = 已同步；1 = 有差异（逐行打印 场景.键: Root=… Seq=…）。
"""

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def parse_props(block: str) -> dict:
    """从一段 { ... } 里抽出 key: value（忽略行尾注释、数组/字符串按原样保留）。"""
    d = {}
    for m in re.finditer(r"^\s*([a-zA-Z][a-zA-Z0-9]*):\s*(.+?),?\s*(?://.*)?$", block, re.M):
        d[m.group(1)] = m.group(2).rstrip(",").strip().split(" //")[0].strip()
    return d


def main() -> int:
    root = (ROOT / "src" / "Root.tsx").read_text(encoding="utf-8")
    seq = (ROOT / "src" / "OilHesitationSequence" / "index.tsx").read_text(encoding="utf-8")

    root_scenes = {
        m.group(1): parse_props(m.group(2))
        for m in re.finditer(
            r'id="(Scene0\d)[^"]*"[\s\S]*?defaultProps=\{([\s\S]*?)\n\s*\}\}', root
        )
    }
    seq_scenes = {
        "Scene0" + m.group(1): parse_props(m.group(2))
        for m in re.finditer(r"const s(\d) = \{([\s\S]*?)\n\};", seq)
    }

    diffs = []
    for scene in sorted(set(root_scenes) | set(seq_scenes)):
        r = root_scenes.get(scene, {})
        q = seq_scenes.get(scene, {})
        for key in sorted(set(r) | set(q)):
            rv, qv = r.get(key, "<缺>"), q.get(key, "<缺>")
            if rv != qv:
                diffs.append((scene, key, rv, qv))

    if not diffs:
        print("已同步 —— Root.tsx 与 OilHesitationSequence 两份 props 完全一致。")
        return 0
    print("发现未同步的键（Root=Studio 预览用 / Seq=成片用）：")
    for scene, key, rv, qv in diffs:
        print(f"  {scene}.{key}:  Root={rv}   Seq={qv}")
    return 1


if __name__ == "__main__":
    sys.exit(main())
