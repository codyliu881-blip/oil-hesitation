import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { z } from "zod";
import { FONTS } from "../shared/fonts";
import { entrance, stampPop } from "../shared/motion";
import { PaperBackground, SceneRoot } from "../shared/PaperBackground";
import { COLORS, SHADOWS } from "../shared/theme";

export const SCENE_07_DURATION = 161;

export const scene07Schema = z.object({
  // —— 第一幕：立场文字 ——
  line1: z.string(),
  line2: z.string(),
  stanceStartFrame: z.number(),
  /** 卡点：「不是好战」蹦出并震荡的实测帧（场景内） */
  punchFrame: z.number(),
  stanceFadeStart: z.number(),
  stanceFadeEnd: z.number(),
  stanceY: z.number(),
  stanceSize: z.number(),
  // —— 第二幕：轮回环 ——
  nodeLabels: z.array(z.string()),
  /** 卡点：打不死/谈不拢/拖不起 的实测帧（场景内） */
  nodeFrames: z.array(z.number()),
  /** 三节点都出现后，箭头把它们连成环的绘制窗口 */
  arcStartFrame: z.number(),
  arcEndFrame: z.number(),
  /** 环闭合后开始旋转（轮回，会一直转下去，被场景末尾截断） */
  spinStartFrame: z.number(),
  cx: z.number(),
  cy: z.number(),
  radius: z.number(),
  labelSize: z.number(),
});

export type Scene07Props = z.infer<typeof scene07Schema>;

const ANGLES = [-90, 30, 150]; // 顶、右下、左下
const NODE_R = 22;

/** 第一幕：「支持强硬，」淡入，「不是好战」在卡点帧猛地蹦出并震荡 */
const StanceText: React.FC<{
  line1: string;
  line2: string;
  startFrame: number;
  punchFrame: number;
  fadeStart: number;
  fadeEnd: number;
  y: number;
  fontSize: number;
}> = ({ line1, line2, startFrame, punchFrame, fadeStart, fadeEnd, y, fontSize }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame < startFrame || frame >= fadeEnd) return null;

  const l1 = entrance(frame, fps, startFrame, startFrame + 16);
  const l1slide = interpolate(l1.progress, [0, 1], [40, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  // 「不是好战」蹦出：scale 过冲 + 整句震荡（阻尼衰减的横向抖动）
  const punch = stampPop(frame, fps, punchFrame);
  const st = frame - punchFrame;
  const shake =
    st >= 0 && st < 22 ? Math.sin(st * 1.6) * Math.exp(-st / 6) * 22 : 0;
  const fade = interpolate(frame, [fadeStart, fadeEnd], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        top: y,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        opacity: fade,
        transform: `translate(${shake}px, -50%)`,
        zIndex: 20,
      }}
    >
      <div
        style={{
          fontFamily: FONTS.sans,
          fontWeight: 900,
          fontSize,
          whiteSpace: "nowrap",
          display: "flex",
          alignItems: "center",
        }}
      >
        <span
          style={{
            display: "inline-block",
            color: COLORS.ink,
            opacity: l1.opacity,
            transform: `translateY(${l1slide}px)`,
          }}
        >
          {line1}
        </span>
        {punch.visible && (
          <span
            style={{
              display: "inline-block",
              color: COLORS.marker,
              transform: `scale(${punch.scale})`,
              transformOrigin: "center",
            }}
          >
            {line2}
          </span>
        )}
      </div>
    </div>
  );
};

/** 第二幕：三节点逐个落定 → 箭头连成环 → 旋转轮回 */
const CycleRing: React.FC<{
  nodeLabels: string[];
  nodeFrames: number[];
  arcStartFrame: number;
  arcEndFrame: number;
  spinStartFrame: number;
  cx: number;
  cy: number;
  radius: number;
  labelSize: number;
}> = ({
  nodeLabels,
  nodeFrames,
  arcStartFrame,
  arcEndFrame,
  spinStartFrame,
  cx,
  cy,
  radius,
  labelSize,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const nodePos = (i: number) => {
    const a = (ANGLES[i] * Math.PI) / 180;
    return { x: cx + radius * Math.cos(a), y: cy + radius * Math.sin(a) };
  };

  // 三段连接弧同时生长，闭合成环
  const arcT = interpolate(frame, [arcStartFrame, arcEndFrame], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const arcLen = (2 * Math.PI * radius) / 3;
  const arcPath = (i: number) => {
    const p0 = nodePos(i);
    const p1 = nodePos((i + 1) % 3);
    // 顺时针小弧（120°<180° → large-arc=0, sweep=1）
    return `M ${p0.x} ${p0.y} A ${radius} ${radius} 0 0 1 ${p1.x} ${p1.y}`;
  };
  // 箭头落在弧中点、沿顺时针切线方向，指示轮回流向
  const arrowMid = (i: number) => {
    const a = ((ANGLES[i] + 60) * Math.PI) / 180;
    const x = cx + radius * Math.cos(a);
    const y = cy + radius * Math.sin(a);
    const ang = (Math.atan2(Math.cos(a), -Math.sin(a)) * 180) / Math.PI;
    return { x, y, ang };
  };

  // 闭合后旋转：整圆旋转视觉上静止，箭头绕圈流动 = 轮回。第二段提速（疲惫的加速）
  let spin = 0;
  if (frame > spinStartFrame) {
    const t = frame - spinStartFrame;
    spin = Math.min(t, 30) * 3 + Math.max(0, t - 30) * 6;
  }

  return (
    <svg
      width={1920}
      height={1080}
      style={{ position: "absolute", inset: 0, zIndex: 12, overflow: "visible" }}
    >
      {/* 连接弧 + 箭头：闭合后整体旋转 */}
      <g transform={`rotate(${spin} ${cx} ${cy})`}>
        {arcT > 0 &&
          [0, 1, 2].map((i) => (
            <path
              key={i}
              d={arcPath(i)}
              fill="none"
              stroke={COLORS.ink}
              strokeWidth={6}
              strokeLinecap="round"
              strokeDasharray={arcLen}
              strokeDashoffset={arcLen * (1 - arcT)}
            />
          ))}
        {arcT >= 1 &&
          [0, 1, 2].map((i) => {
            const { x, y, ang } = arrowMid(i);
            return (
              <g key={i} transform={`translate(${x} ${y}) rotate(${ang})`}>
                <polygon points="-15,-12 17,0 -15,12" fill={COLORS.ink} />
              </g>
            );
          })}
      </g>

      {/* 三节点（静止、始终可读）：spring pop + 红字 */}
      {nodeLabels.map((label, i) => {
        const at = nodeFrames[i] ?? 0;
        const pop = stampPop(frame, fps, at);
        if (!pop.visible) return null;
        const { x, y } = nodePos(i);
        const isTop = ANGLES[i] === -90;
        return (
          <g key={label} opacity={pop.opacity}>
            <circle
              cx={x}
              cy={y}
              r={NODE_R * pop.scale}
              fill={COLORS.marker}
              stroke={COLORS.paper}
              strokeWidth={4}
              style={{ filter: `drop-shadow(0 8px 10px ${SHADOWS.card})` }}
            />
            <text
              x={x}
              y={isTop ? y - NODE_R - 22 : y + NODE_R + labelSize}
              textAnchor="middle"
              fill={COLORS.marker}
              style={{
                fontFamily: FONTS.sans,
                fontWeight: 900,
                fontSize: labelSize,
              }}
            >
              {label}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

export const Scene07Cycle: React.FC<Scene07Props> = ({
  line1,
  line2,
  stanceStartFrame,
  punchFrame,
  stanceFadeStart,
  stanceFadeEnd,
  stanceY,
  stanceSize,
  nodeLabels,
  nodeFrames,
  arcStartFrame,
  arcEndFrame,
  spinStartFrame,
  cx,
  cy,
  radius,
  labelSize,
}) => {
  return (
    <SceneRoot>
      <PaperBackground />
      <StanceText
        line1={line1}
        line2={line2}
        startFrame={stanceStartFrame}
        punchFrame={punchFrame}
        fadeStart={stanceFadeStart}
        fadeEnd={stanceFadeEnd}
        y={stanceY}
        fontSize={stanceSize}
      />
      <CycleRing
        nodeLabels={nodeLabels}
        nodeFrames={nodeFrames}
        arcStartFrame={arcStartFrame}
        arcEndFrame={arcEndFrame}
        spinStartFrame={spinStartFrame}
        cx={cx}
        cy={cy}
        radius={radius}
        labelSize={labelSize}
      />
    </SceneRoot>
  );
};
