import {
  Easing,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { z } from "zod";
import { FONTS } from "../shared/fonts";
import { stampPop } from "../shared/motion";
import { PaperBackground, SceneRoot } from "../shared/PaperBackground";
import { COLORS, SHADOWS } from "../shared/theme";

export const SCENE_03_DURATION = 152;

export const scene03Schema = z.object({
  /** 四个节点文案 */
  nodeLabels: z.array(z.string()),
  /** 卡点：2月/4月/6月/7月 的实测帧（场景内） */
  nodeFrames: z.array(z.number()),
  lineStartFrame: z.number(),
  lineEndFrame: z.number(),
  lineY: z.number(),
  lineLeft: z.number(),
  lineRight: z.number(),
  /** 第四节点点亮后：整条线震动 */
  shakeDurationFrames: z.number(),
  shakeAmplitude: z.number(),
  /** 红色弧线箭头甩回起点 */
  arcStartFrame: z.number(),
  arcDurationFrames: z.number(),
  arcHeight: z.number(),
  labelSize: z.number(),
  nodeRadius: z.number(),
});

export type Scene03Props = z.infer<typeof scene03Schema>;

const ARROW_HEAD = 20;

export const Scene03TimelineLoop: React.FC<Scene03Props> = ({
  nodeLabels,
  nodeFrames,
  lineStartFrame,
  lineEndFrame,
  lineY,
  lineLeft,
  lineRight,
  shakeDurationFrames,
  shakeAmplitude,
  arcStartFrame,
  arcDurationFrames,
  arcHeight,
  labelSize,
  nodeRadius,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // 线性自绘：让线头恰好在每个节点被念到时抵达它（四个卡点近似等距）
  const lineProgress = interpolate(frame, [lineStartFrame, lineEndFrame], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const span = lineRight - lineLeft;
  const nodeX = (i: number) =>
    lineLeft + (span * i) / Math.max(1, nodeLabels.length - 1);

  // 第四节点点亮 -> 整条线震动（阻尼衰减）
  const lastFrame = nodeFrames[nodeFrames.length - 1] ?? 0;
  const shakeT = (frame - lastFrame) / Math.max(1, shakeDurationFrames);
  const shake =
    frame >= lastFrame && shakeT <= 1
      ? Math.sin(shakeT * Math.PI * 8) * shakeAmplitude * (1 - shakeT)
      : 0;

  // 红弧线：从末节点甩回起点
  const arc = interpolate(
    frame,
    [arcStartFrame, arcStartFrame + arcDurationFrames],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    },
  );
  const x0 = nodeX(nodeLabels.length - 1);
  const x1 = nodeX(0);
  const arcPath = `M ${x0} ${lineY} Q ${(x0 + x1) / 2} ${lineY - arcHeight} ${x1} ${lineY}`;
  const arcLen = Math.abs(x0 - x1) * 1.35;

  return (
    <SceneRoot>
      <PaperBackground />

      <svg
        width={1920}
        height={1080}
        style={{
          position: "absolute",
          inset: 0,
          zIndex: 12,
          transform: `translateX(${shake}px)`,
          overflow: "visible",
        }}
      >
        {/* 水平时间轴，stroke 自绘 */}
        <line
          x1={lineLeft}
          y1={lineY}
          x2={lineLeft + span * lineProgress}
          y2={lineY}
          stroke={COLORS.ink}
          strokeWidth={5}
          strokeLinecap="round"
        />

        {nodeLabels.map((label, i) => {
          const at = nodeFrames[i] ?? 0;
          const pop = stampPop(frame, fps, at);
          if (!pop.visible) return null;
          const x = nodeX(i);
          const isLast = i === nodeLabels.length - 1;
          return (
            <g key={label} opacity={pop.opacity}>
              <circle
                cx={x}
                cy={lineY}
                r={nodeRadius * pop.scale}
                fill={isLast ? COLORS.marker : COLORS.paper}
                stroke={isLast ? COLORS.marker : COLORS.ink}
                strokeWidth={5}
                style={{ filter: `drop-shadow(0 10px 10px ${SHADOWS.card})` }}
              />
              <text
                x={x}
                y={lineY - nodeRadius - 30}
                textAnchor="middle"
                fill={isLast ? COLORS.marker : COLORS.ink}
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

        {/* 甩回起点的红色弧线箭头 —— 「回原点」的视觉双关 */}
        {arc > 0 && (
          <g stroke={COLORS.marker} fill="none" strokeLinecap="round">
            <path
              d={arcPath}
              strokeWidth={6}
              strokeDasharray={arcLen}
              strokeDashoffset={arcLen * (1 - arc)}
            />
            {arc > 0.92 && (
              <g
                transform={`translate(${x1} ${lineY})`}
                strokeWidth={6}
                opacity={interpolate(arc, [0.92, 1], [0, 1])}
              >
                <line x1={0} y1={0} x2={ARROW_HEAD} y2={-ARROW_HEAD * 0.75} />
                <line x1={0} y1={0} x2={ARROW_HEAD} y2={ARROW_HEAD * 0.75} />
              </g>
            )}
          </g>
        )}
      </svg>
    </SceneRoot>
  );
};
