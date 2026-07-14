import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { z } from "zod";
import { FONTS } from "../shared/fonts";
import { CHAIN_PATHS, ICON_VIEWBOX, MISSILE_PATHS, SHIP_PATHS } from "../shared/icons";
import { StrokedImage } from "../shared/MarkerStroke";
import { entrance, stampPop } from "../shared/motion";
import { PaperBackground, SceneRoot } from "../shared/PaperBackground";
import { COLORS, SHADOWS } from "../shared/theme";

export const SCENE_05_DURATION = 257;

export const scene05Schema = z.object({
  khameneiAsset: z.string(),
  khameneiX: z.number(),
  khameneiY: z.number(),
  khameneiScale: z.number(),
  khameneiStartFrame: z.number(),
  khameneiEndFrame: z.number(),
  barX: z.number(),
  barY: z.number(),
  barWidth: z.number(),
  barHeight: z.number(),
  barStartFrame: z.number(),
  barEndFrame: z.number(),
  /** 卡点：报复 / 封锁 / 袭船 的实测帧（场景内） */
  stampFrames: z.array(z.number()),
  stampLabels: z.array(z.string()),
  stampX: z.number(),
  stampSize: z.number(),
});

export type Scene05Props = z.infer<typeof scene05Schema>;

const STROKE_X = 26;
const STROKE_Y = 10;
const ICON_SETS = [MISSILE_PATHS, CHAIN_PATHS, SHIP_PATHS];

const Stamp: React.FC<{
  paths: string[];
  label: string;
  x: number;
  y: number;
  size: number;
  at: number;
}> = ({ paths, label, x, y, size, at }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { visible, scale, opacity } = stampPop(frame, fps, at);
  if (!visible) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        transform: `translate(-50%, -50%) scale(${scale}) rotate(-6deg)`,
        opacity,
        display: "flex",
        alignItems: "center",
        gap: 20,
        border: `6px solid ${COLORS.marker}`,
        borderRadius: 10,
        padding: "12px 26px",
        backgroundColor: "rgba(218,217,213,0.85)",
        boxShadow: `0 16px 20px ${SHADOWS.card}`,
        zIndex: 30,
      }}
    >
      <svg width={size} height={size} viewBox={ICON_VIEWBOX}>
        {paths.map((d, i) => (
          <path key={i} d={d} fill={COLORS.marker} />
        ))}
      </svg>
      <span
        style={{
          fontFamily: FONTS.sans,
          fontWeight: 900,
          fontSize: size * 0.78,
          color: COLORS.marker,
          whiteSpace: "nowrap",
        }}
      >
        {label}
      </span>
    </div>
  );
};

export const Scene05IranRecharge: React.FC<Scene05Props> = ({
  khameneiAsset,
  khameneiX,
  khameneiY,
  khameneiScale,
  khameneiStartFrame,
  khameneiEndFrame,
  barX,
  barY,
  barWidth,
  barHeight,
  barStartFrame,
  barEndFrame,
  stampFrames,
  stampLabels,
  stampX,
  stampSize,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const man = entrance(frame, fps, khameneiStartFrame, khameneiEndFrame);
  // 从画面右侧滑入（与场景1特朗普左侧升起区分开）
  const slideX = interpolate(man.progress, [0, 1], [760, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // 蓄力条：缓慢回血（「伊朗也在喘一口气」）
  const charge = interpolate(frame, [barStartFrame, barEndFrame], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  // 充能期间闪电轻微呼吸脉动（约 1.4Hz），充满即停——只提示「正在充」，不抢戏
  const charging = frame >= barStartFrame && frame < barEndFrame;
  const boltPulse = charging
    ? 1 + 0.07 * Math.sin(((frame - barStartFrame) / fps) * Math.PI * 2 * 1.4)
    : 1;

  const box: React.CSSProperties = {
    position: "absolute",
    left: 960 + khameneiX,
    bottom: khameneiY,
    width: 620,
    height: 720,
    opacity: man.opacity,
    objectFit: "contain",
    objectPosition: "center bottom",
    transformOrigin: "center bottom",
    zIndex: 12,
  };

  return (
    <SceneRoot>
      <PaperBackground />

      <StrokedImage
        asset={khameneiAsset}
        alt="Khamenei halftone cutout"
        strokeX={STROKE_X}
        strokeY={STROKE_Y}
        style={box}
        transform={`translate(-50%, 0px) translateX(${slideX}px) scale(${khameneiScale})`}
      />

      {/* 蓄力电池：充能隐喻（顶部电极帽 + 分段电量 + 中心闪电） */}
      {/* 电极帽 */}
      <div
        style={{
          position: "absolute",
          left: barX + barWidth / 2,
          top: barY - 20,
          transform: "translateX(-50%)",
          width: barWidth * 0.44,
          height: 20,
          backgroundColor: COLORS.ink,
          borderRadius: "7px 7px 0 0",
          zIndex: 22,
        }}
      />
      {/* 电池主体 */}
      <div
        style={{
          position: "absolute",
          left: barX,
          top: barY,
          width: barWidth,
          height: barHeight,
          border: `6px solid ${COLORS.ink}`,
          borderRadius: 16,
          overflow: "hidden",
          backgroundColor: "rgba(255,255,255,0.18)",
          boxShadow: `0 12px 18px ${SHADOWS.card}`,
          zIndex: 22,
        }}
      >
        {/* 电量：从底部充上来 */}
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: `${charge * 100}%`,
            background: `linear-gradient(180deg, ${COLORS.chartOrange}, ${COLORS.marker})`,
          }}
        />
        {/* 分段隔线（电池格） */}
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: `${(i / 6) * 100}%`,
              height: 4,
              backgroundColor: COLORS.paper,
              opacity: 0.55,
            }}
          />
        ))}
      </div>
      {/* 中心闪电：充能符号，墨填 + 纸描边，空/满背景上都看得清 */}
      <svg
        style={{
          position: "absolute",
          left: barX + barWidth / 2,
          top: barY + barHeight / 2,
          transform: `translate(-50%, -50%) scale(${boltPulse})`,
          zIndex: 23,
        }}
        width={barWidth * 0.62}
        height={barWidth * 0.95}
        viewBox="0 0 24 36"
      >
        <path
          d="M13 1 L3 20 L11 20 L9 35 L21 14 L13 14 Z"
          fill={COLORS.ink}
          stroke={COLORS.paper}
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
      </svg>

      {stampLabels.map((label, i) => (
        <Stamp
          key={label}
          paths={ICON_SETS[i] ?? MISSILE_PATHS}
          label={label}
          x={stampX}
          y={300 + i * 190}
          size={stampSize}
          at={stampFrames[i] ?? 0}
        />
      ))}
    </SceneRoot>
  );
};
