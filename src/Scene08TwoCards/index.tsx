import {
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { z } from "zod";
import { FONTS } from "../shared/fonts";
import { PaperBackground, SceneRoot } from "../shared/PaperBackground";
import { COLORS, SHADOWS } from "../shared/theme";

export const SCENE_08_DURATION = 102;

export const scene08Schema = z.object({
  leftText: z.string(),
  rightText: z.string(),
  /** 卡点：两个「要么」的实测帧（场景内） */
  slapFrames: z.array(z.number()),
  cardW: z.number(),
  cardH: z.number(),
  leftX: z.number(),
  rightX: z.number(),
  cardY: z.number(),
  tiltDeg: z.number(),
  fontSize: z.number(),
});

export type Scene08Props = z.infer<typeof scene08Schema>;

const STROKE_OFFSET = 10;

const CornerIndex: React.FC<{
  rank: string;
  suit: string;
  color: string;
  corner: "tl" | "br";
}> = ({ rank, suit, color, corner }) => (
  <div
    style={{
      position: "absolute",
      ...(corner === "tl"
        ? { top: 26, left: 26 }
        : { bottom: 26, right: 26, transform: "rotate(180deg)" }),
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      lineHeight: 1,
      color,
      fontFamily: FONTS.sans,
      fontWeight: 900,
      zIndex: 2,
    }}
  >
    <span style={{ fontSize: 58 }}>{rank}</span>
    <span style={{ fontSize: 52, marginTop: 4 }}>{suit}</span>
  </div>
);

const Card: React.FC<{
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  tilt: number;
  fontSize: number;
  at: number;
  rank: string;
  suit: string;
  suitColor: string;
}> = ({ text, x, y, w, h, tilt, fontSize, at, rank, suit, suitColor }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame < at) return null;

  const s = spring({
    frame: frame - at,
    fps,
    config: { damping: 11, mass: 0.6, stiffness: 190 },
    durationInFrames: 22,
  });
  // 从上方拍落 + 落地过冲
  const drop = interpolate(s, [0, 1], [-260, 0], { extrapolateRight: "clamp" });
  const scale = interpolate(s, [0, 0.6, 1], [1.35, 0.97, 1], {
    extrapolateRight: "clamp",
  });
  // 落地瞬间的尘土
  const dust = interpolate(frame - at, [0, 10], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <>
      {dust > 0 && (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            left: x,
            top: y + h / 2,
            width: w * 1.3,
            height: 40,
            transform: "translate(-50%, -50%)",
            borderRadius: "50%",
            background: `radial-gradient(ellipse, rgba(120,110,95,${0.28 * dust}), transparent 70%)`,
            zIndex: 8,
          }}
        />
      )}
      <div
        style={{
          position: "absolute",
          left: x,
          top: y + drop,
          width: w,
          height: h,
          transform: `translate(-50%, -50%) rotate(${tilt}deg) scale(${scale})`,
          zIndex: 20,
        }}
      >
        {/* 红描边层（偏移） */}
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            transform: `translate(${STROKE_OFFSET}px, ${STROKE_OFFSET}px)`,
            backgroundColor: COLORS.marker,
            borderRadius: 20,
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundColor: "#F5F4F0",
            border: `4px solid ${COLORS.ink}`,
            borderRadius: 20,
            boxShadow: `0 18px 26px ${SHADOWS.card}`,
            overflow: "hidden",
          }}
        >
          {/* 四角点数花色 */}
          <CornerIndex rank={rank} suit={suit} color={suitColor} corner="tl" />
          <CornerIndex rank={rank} suit={suit} color={suitColor} corner="br" />
          {/* 中心大花色，淡色衬底 */}
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: h * 0.62,
              color: suitColor,
              opacity: 0.1,
              zIndex: 1,
            }}
          >
            {suit}
          </div>
          {/* 牌面中文字 */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 24,
              textAlign: "center",
              zIndex: 3,
            }}
          >
            <span
              style={{
                fontFamily: FONTS.sans,
                fontWeight: 900,
                fontSize,
                color: COLORS.ink,
                lineHeight: 1.2,
              }}
            >
              {text}
            </span>
          </div>
        </div>
      </div>
    </>
  );
};

// 穿纸叠化（8→9）：末尾前景淡出化回纸面，让金句从纸上浮现。零时长成本。
const EXIT_FADE_FRAMES = 10;

export const Scene08TwoCards: React.FC<Scene08Props> = ({
  leftText,
  rightText,
  slapFrames,
  cardW,
  cardH,
  leftX,
  rightX,
  cardY,
  tiltDeg,
  fontSize,
}) => {
  const frame = useCurrentFrame();
  const exitFade = interpolate(
    frame,
    [SCENE_08_DURATION - EXIT_FADE_FRAMES, SCENE_08_DURATION],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  return (
    <SceneRoot>
      <PaperBackground />
      <div style={{ position: "absolute", inset: 0, opacity: exitFade }}>
        <Card
          text={leftText}
          x={leftX}
          y={cardY}
          w={cardW}
          h={cardH}
          tilt={-tiltDeg}
          fontSize={fontSize}
          at={slapFrames[0] ?? 0}
          rank="A"
          suit="♠"
          suitColor={COLORS.ink}
        />
        <Card
          text={rightText}
          x={rightX}
          y={cardY}
          w={cardW}
          h={cardH}
          tilt={tiltDeg}
          fontSize={fontSize}
          at={slapFrames[1] ?? 0}
          rank="K"
          suit="♥"
          suitColor={COLORS.marker}
        />
      </div>
    </SceneRoot>
  );
};
