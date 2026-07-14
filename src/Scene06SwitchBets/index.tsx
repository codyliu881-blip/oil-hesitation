import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { z } from "zod";
import { FONTS } from "../shared/fonts";
import { stampPop } from "../shared/motion";
import { PaperBackground, SceneRoot } from "../shared/PaperBackground";
import { COLORS, SHADOWS } from "../shared/theme";

export const SCENE_06_DURATION = 259;

export const scene06Schema = z.object({
  leftLabel: z.string(),
  rightLabel: z.string(),
  /** 开关翻面帧（场景内）：只在状态真正切换时翻，与筹码解耦 */
  toggleFrames: z.array(z.number()),
  /** 筹码落点（场景内）：打一下/停一下/喊和平/留后手 四次下注 */
  chipFrames: z.array(z.number()),
  switchX: z.number(),
  switchY: z.number(),
  switchW: z.number(),
  switchH: z.number(),
  lineY: z.number(),
  lineLeft: z.number(),
  lineRight: z.number(),
  /** 油价行情线开始出现的帧（场景内）：对齐「是真打一下」 */
  lineStartFrame: z.number(),
  chipX: z.number(),
  chipY: z.number(),
  chipSize: z.number(),
});

export type Scene06Props = z.infer<typeof scene06Schema>;

// 已发生的拨动次数
const togglesSoFar = (frame: number, toggleFrames: number[]) =>
  toggleFrames.filter((f) => frame >= f).length;

// 股市行情参数
const STOCK_PPF = 7; // 每帧价格点对应的像素宽（自左向右推进速度）
const STOCK_STEP = 2.4; // 打/停 带来的每帧漂移
const STOCK_NOISE = 6; // 高频抖动幅度
const STOCK_REVERT = 0.045; // 均值回归系数（限幅，不飞出画面）
const STOCK_KICK = 26; // 拨动瞬间的跳空幅度
// 确定性伪随机 [-1,1]（GLSL 风格 hash）——保证逐帧可复现
const stockHash = (k: number) => {
  const s = Math.sin(k * 12.9898) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
};

/** 经典赌场筹码：外盘 + 边缘交替色块 + 内圈 + 中心印字 */
const EDGE_SPOTS = 6;
const Chip: React.FC<{
  size: number;
  color: string;
  label: string;
  scale: number;
}> = ({ size, color, label, scale }) => {
  const r = size / 2;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      style={{
        transform: `scale(${scale})`,
        overflow: "visible",
        filter: `drop-shadow(0 10px 14px ${SHADOWS.card})`,
      }}
    >
      {/* 外盘 */}
      <circle cx={r} cy={r} r={r - 2} fill={color} />
      {/* 边缘交替色块 */}
      {Array.from({ length: EDGE_SPOTS }).map((_, k) => (
        <rect
          key={k}
          x={r - size * 0.06}
          y={1}
          width={size * 0.12}
          height={size * 0.17}
          rx={size * 0.03}
          fill={COLORS.paper}
          transform={`rotate(${(360 / EDGE_SPOTS) * k} ${r} ${r})`}
        />
      ))}
      {/* 内圈虚线环 */}
      <circle
        cx={r}
        cy={r}
        r={r * 0.66}
        fill="none"
        stroke={COLORS.paper}
        strokeWidth={size * 0.035}
      />
      {/* 中心盘 */}
      <circle
        cx={r}
        cy={r}
        r={r * 0.52}
        fill={color}
        stroke={COLORS.paper}
        strokeWidth={size * 0.02}
      />
      {/* 中心印字 */}
      <text
        x={r}
        y={r}
        textAnchor="middle"
        dominantBaseline="central"
        fill={COLORS.paper}
        style={{
          fontFamily: FONTS.sans,
          fontWeight: 900,
          fontSize: size * 0.44,
        }}
      >
        {label}
      </text>
    </svg>
  );
};

export const Scene06SwitchBets: React.FC<Scene06Props> = ({
  leftLabel,
  rightLabel,
  toggleFrames,
  chipFrames,
  switchX,
  switchY,
  switchW,
  switchH,
  lineY,
  lineLeft,
  lineRight,
  lineStartFrame,
  chipX,
  chipY,
  chipSize,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const n = togglesSoFar(frame, toggleFrames);
  // 每次拨动切换一侧：偶数=左(打)，奇数=右(停)
  const onRight = n % 2 === 1;

  // 拨柄位置带 spring 手感
  const lastToggle = toggleFrames[n - 1] ?? -999;
  const settle = spring({
    frame: frame - lastToggle,
    fps,
    config: { damping: 14, mass: 0.6, stiffness: 180 },
    durationInFrames: 18,
  });
  const knobT = onRight ? settle : 1 - settle;
  const travel = switchW - switchH;
  const knobLeft = switchX + travel * knobT;
  // 颜色跟随拨柄位置，而非拨动瞬间——否则拨柄滑动的 18 帧里颜色已经翻好，二者对不上
  const showRight = knobT > 0.5;

  // 下方小油价线 = 股市涨跌行情：从「是真打一下」(lineStartFrame) 起，自左向右逐帧
  // 描画。随「打(涨)/停(跌)」漂移，叠加高频抖动，拨动瞬间跳空反应，均值回归限幅。
  // 价格序列 price[i] = 起点后第 i 帧，只依赖 frame → 逐帧确定、可任意 seek。
  const head = frame - lineStartFrame; // 已描画的帧数（= 右端推进量）
  const maxI = Math.floor((lineRight - lineLeft) / STOCK_PPF);
  const price: number[] = [];
  let p = 0;
  for (let i = 0; i <= head && i <= maxI; i++) {
    const k = lineStartFrame + i;
    const dir = togglesSoFar(k, toggleFrames) % 2 === 0 ? 1 : -1; // 打=涨 停=跌
    const kick = toggleFrames.includes(k) ? dir * STOCK_KICK : 0; // 拨动瞬间跳空
    p += dir * STOCK_STEP + stockHash(k) * STOCK_NOISE - p * STOCK_REVERT + kick;
    price[i] = p;
  }
  const linePts: string[] = [];
  for (let i = 0; i < price.length; i++) {
    const x = lineLeft + i * STOCK_PPF;
    linePts.push(`${x.toFixed(1)},${(lineY - price[i]).toFixed(1)}`);
  }
  // 行情推进的领头点
  const headI = price.length - 1;
  const headX = lineLeft + headI * STOCK_PPF;
  const headY = headI >= 0 ? lineY - price[headI] : lineY;

  const trackColor = showRight ? COLORS.marker : COLORS.ink;

  return (
    <SceneRoot>
      <PaperBackground />

      {/* 「打 ⇄ 停」标签 */}
      <div
        style={{
          position: "absolute",
          left: switchX - 30,
          top: switchY - 90,
          fontFamily: FONTS.sans,
          fontWeight: 900,
          fontSize: 60,
          color: showRight ? COLORS.grey : COLORS.ink,
          zIndex: 20,
        }}
      >
        {leftLabel}
      </div>
      <div
        style={{
          position: "absolute",
          left: switchX + switchW - 90,
          top: switchY - 90,
          fontFamily: FONTS.sans,
          fontWeight: 900,
          fontSize: 60,
          color: showRight ? COLORS.marker : COLORS.grey,
          zIndex: 20,
        }}
      >
        {rightLabel}
      </div>

      {/* 拨动开关（代码绘制） */}
      <div
        style={{
          position: "absolute",
          left: switchX,
          top: switchY,
          width: switchW,
          height: switchH,
          borderRadius: switchH / 2,
          backgroundColor: trackColor,
          opacity: 0.9,
          boxShadow: `inset 0 6px 14px rgba(0,0,0,0.3)`,
          zIndex: 22,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: knobLeft + 6,
          top: switchY + 6,
          width: switchH - 12,
          height: switchH - 12,
          borderRadius: "50%",
          backgroundColor: COLORS.paper,
          boxShadow: `0 8px 16px ${SHADOWS.card}`,
          zIndex: 24,
        }}
      />

      {/* 下方小油价线 */}
      <svg
        width={1920}
        height={1080}
        style={{ position: "absolute", inset: 0, zIndex: 14, overflow: "visible" }}
      >
        <polyline
          points={linePts.join(" ")}
          fill="none"
          stroke={COLORS.chartOrange}
          strokeWidth={5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {headI >= 0 && (
          <circle cx={headX} cy={headY} r={7} fill={COLORS.chartOrange} />
        )}
      </svg>

      {/* 筹码：四次下注各落一枚（与开关翻面解耦）。
          颜色/印字跟随该帧开关所处的一侧——落在「停」侧就落红色停码。 */}
      {chipFrames.map((at, i) => {
        const pop = stampPop(frame, fps, at);
        if (!pop.visible) return null;
        const toRight = togglesSoFar(at, toggleFrames) % 2 === 1;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: chipX,
              top: chipY - i * (chipSize * 0.5),
              transform: "translate(-50%, -50%)",
              zIndex: 26 + i,
            }}
          >
            <Chip
              size={chipSize}
              color={toRight ? COLORS.marker : COLORS.ink}
              label={toRight ? rightLabel : leftLabel}
              scale={pop.scale}
            />
          </div>
        );
      })}
    </SceneRoot>
  );
};
