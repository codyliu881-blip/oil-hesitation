import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { z } from "zod";
import { FONTS } from "../shared/fonts";
import { StrokedImage } from "../shared/MarkerStroke";
import { entrance, stampPop } from "../shared/motion";
import { PaperBackground, SceneRoot } from "../shared/PaperBackground";
import { COLORS, SHADOWS } from "../shared/theme";

export const SCENE_01_DURATION = 107;

export const scene01Schema = z.object({
  trumpAsset: z.string(),
  trumpX: z.number(),
  trumpY: z.number(),
  trumpScale: z.number(),
  trumpStartFrame: z.number(),
  trumpEndFrame: z.number(),
  mapX: z.number(),
  mapY: z.number(),
  mapScale: z.number(),
  markCount: z.number(),
  markStartFrame: z.number(),
  markEndFrame: z.number(),
  counterEndValue: z.number(),
  counterStartFrame: z.number(),
  /** 卡点：「90」的实测帧（场景内） */
  counterLandFrame: z.number(),
  counterX: z.number(),
  counterY: z.number(),
  unitText: z.string(),
});

export type Scene01Props = z.infer<typeof scene01Schema>;

// SVG 细节 / 描边偏移 = 内部常量（SPEC §6）
const STROKE_X = -26;
const STROKE_Y = 8;
const MAP_W = 600;
const MAP_H = 520;
// 由真实经纬度顶点投影而来的伊朗轮廓
const IRAN_PATH =
  "M 0.0,0.0 L 57.0,29.1 L 107.3,47.3 L 127.4,69.1 L 174.3,101.8 L 224.6,109.1 " +
  "L 305.0,101.8 L 375.4,94.5 L 442.5,76.4 L 486.0,80.0 L 522.9,112.7 L 549.7,149.1 " +
  "L 536.3,192.7 L 526.3,225.5 L 566.5,301.8 L 536.3,360.0 L 573.2,407.3 L 600.0,454.5 " +
  "L 559.8,512.7 L 459.2,512.7 L 408.9,520.0 L 358.7,476.4 L 291.6,461.8 L 241.3,432.7 " +
  "L 191.1,374.5 L 140.8,345.5 L 107.3,334.5 L 97.2,316.4 L 103.9,280.0 L 43.6,247.3 " +
  "L 20.1,210.9 L 33.5,170.9 L 43.6,134.5 L 0.0,80.0 Z";
const MARKS: [number, number][] = [
  [221.2, 145.5],
  [124.0, 196.4],
  [261.5, 367.3],
  [385.5, 341.8],
  [496.1, 258.2],
  [130.7, 305.5],
  [204.5, 247.3],
  [305.0, 190.0],
  [360.0, 270.0],
  [432.0, 215.0],
  [255.0, 300.0],
  [330.0, 335.0],
  [175.0, 250.0],
  [455.0, 300.0],
];

const StrikeMark: React.FC<{ x: number; y: number; at: number }> = ({
  x,
  y,
  at,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { visible, scale, opacity } = stampPop(frame, fps, at);
  if (!visible) return null;
  const r = 17;
  return (
    <g
      transform={`translate(${x} ${y}) scale(${scale})`}
      opacity={opacity}
      stroke={COLORS.marker}
      strokeWidth={7}
      strokeLinecap="round"
    >
      <line x1={-r} y1={-r} x2={r} y2={r} />
      <line x1={-r} y1={r} x2={r} y2={-r} />
    </g>
  );
};

export const Scene01Strike90: React.FC<Scene01Props> = ({
  trumpAsset,
  trumpX,
  trumpY,
  trumpScale,
  trumpStartFrame,
  trumpEndFrame,
  mapX,
  mapY,
  mapScale,
  markCount,
  markStartFrame,
  markEndFrame,
  counterEndValue,
  counterStartFrame,
  counterLandFrame,
  counterX,
  counterY,
  unitText,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const trump = entrance(frame, fps, trumpStartFrame, trumpEndFrame);
  const trumpRise = interpolate(trump.progress, [0, 1], [420, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const map = entrance(frame, fps, markStartFrame - 20, markStartFrame);
  const mapPop = interpolate(map.progress, [0, 1], [0.9, 1], {
    extrapolateRight: "clamp",
  });

  // 计数器在卡点帧落定。必须线性：缓出曲线会让 round() 提前几帧就读到终值，
  // 数字先到、词后到，卡点就废了。落定的力度交给 stampPop。
  const count = Math.round(
    interpolate(frame, [counterStartFrame, counterLandFrame], [0, counterEndValue], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
  );
  // 落定瞬间的一记轻微过冲（stampPop 的 1.6x 对 210px 数字太猛，取其四分之一）
  const land = stampPop(frame, fps, counterLandFrame);
  const counterScale = land.visible ? 1 + (land.scale - 1) * 0.25 : 1;
  // 计数器随开跳一起淡入——在此之前 count 恒为 0，不做门控会看到静止的「0」空转
  const counterAppear = interpolate(
    frame,
    [counterStartFrame, counterStartFrame + 8],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const trumpBox: React.CSSProperties = {
    position: "absolute",
    left: 960 + trumpX,
    bottom: 0 + trumpY,
    width: 880,
    height: 760,
    opacity: trump.opacity,
    objectFit: "contain",
    objectPosition: "center bottom",
    transformOrigin: "center bottom",
    zIndex: 12,
  };

  return (
    <SceneRoot>
      <PaperBackground />

      <AbsoluteFill
        style={{
          zIndex: 8,
          opacity: map.opacity,
          transform: `translate(${mapX}px, ${mapY}px) scale(${mapScale * mapPop})`,
        }}
      >
        <svg
          width={MAP_W}
          height={MAP_H}
          viewBox={`0 0 ${MAP_W} ${MAP_H}`}
          style={{
            position: "absolute",
            left: 1290 - MAP_W / 2,
            top: 540 - MAP_H / 2,
            overflow: "visible",
            filter: `drop-shadow(0 22px 20px ${SHADOWS.card})`,
          }}
        >
          <path
            d={IRAN_PATH}
            fill="rgba(26,26,26,0.06)"
            stroke={COLORS.ink}
            strokeWidth={5}
            strokeLinejoin="round"
          />
          {MARKS.slice(0, markCount).map(([x, y], i) => (
            <StrikeMark
              key={i}
              x={x}
              y={y}
              at={
                markStartFrame +
                (i * (markEndFrame - markStartFrame)) / Math.max(1, markCount - 1)
              }
            />
          ))}
        </svg>
      </AbsoluteFill>

      <StrokedImage
        asset={trumpAsset}
        alt="Trump halftone cutout"
        strokeX={STROKE_X}
        strokeY={STROKE_Y}
        style={trumpBox}
        transform={`translate(-50%, ${trumpRise}px) scale(${trumpScale})`}
      />

      <div
        style={{
          position: "absolute",
          left: counterX,
          top: counterY,
          transform: `translate(-50%, -50%) scale(${counterScale})`,
          opacity: counterAppear,
          display: "flex",
          alignItems: "baseline",
          gap: 14,
          zIndex: 24,
        }}
      >
        <span
          style={{
            fontFamily: FONTS.numeral,
            fontWeight: 800,
            fontSize: 210,
            lineHeight: 1,
            color: COLORS.ink,
            letterSpacing: -6,
          }}
        >
          {count}
        </span>
        <span
          style={{
            fontFamily: FONTS.sans,
            fontWeight: 900,
            fontSize: 58,
            color: COLORS.marker,
          }}
        >
          {unitText}
        </span>
      </div>
    </SceneRoot>
  );
};
