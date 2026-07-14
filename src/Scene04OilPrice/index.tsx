import {
  Easing,
  Img,
  interpolate,
  Loop,
  OffthreadVideo,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { z } from "zod";
import { FONTS } from "../shared/fonts";
import { stampPop } from "../shared/motion";
import { PaperBackground, SceneRoot } from "../shared/PaperBackground";
import { COLORS, SHADOWS } from "../shared/theme";

export const SCENE_04_DURATION = 292;

export const scene04Schema = z.object({
  shipAsset: z.string(),
  oceanAsset: z.string(),
  barrelAsset: z.string(),
  shipStartX: z.number(),
  shipEndX: z.number(),
  shipY: z.number(),
  shipWidth: z.number(),
  shipBob: z.number(),
  oceanY: z.number(),
  oceanScale: z.number(),
  chartLeft: z.number(),
  chartRight: z.number(),
  chartTop: z.number(),
  chartHeight: z.number(),
  /** 卡点：「跌」的实测帧（场景内） */
  dipFrame: z.number(),
  dipDurationFrames: z.number(),
  /** 卡点：「抬头」的实测帧（场景内） */
  riseFrame: z.number(),
  dipLabel: z.string(),
  riseLabel: z.string(),
});

export type Scene04Props = z.infer<typeof scene04Schema>;

const BARREL_H = 132;
const LINE_W = 7;
// keyed-ocean.webm 实测帧数（ffprobe），循环续播用
const OCEAN_FRAMES = 180;

/**
 * 油价折线的形状**由旁白词的实测帧直接定义**（SPEC §6 S4：全片技术核心）。
 * value: 0 = 图表底部，1 = 顶部。
 */
const priceAt = (
  f: number,
  dipFrame: number,
  dipDur: number,
  riseFrame: number,
  endFrame: number,
) =>
  interpolate(
    f,
    [
      0,
      dipFrame * 0.6,
      dipFrame, // 「跌」——在这一帧之前还在高位
      dipFrame + dipDur, // 砸到谷底
      riseFrame - 12,
      riseFrame, // 「抬头」——从这一帧开始陡升
      riseFrame + 6, // 6 帧内急升到顶（配「立刻」）
      endFrame, // 到顶后停住不动 → 切场景前留一口气，不改时长、不动后续同步
    ],
    [0.62, 0.66, 0.64, 0.2, 0.22, 0.26, 0.95, 0.95],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.quad),
    },
  );

const Label: React.FC<{
  text: string;
  x: number;
  y: number;
  at: number;
}> = ({ text, x, y, at }) => {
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
        transform: `translate(-50%, -50%) scale(${scale})`,
        opacity,
        backgroundColor: COLORS.marker,
        color: COLORS.paper,
        fontFamily: FONTS.sans,
        fontWeight: 900,
        fontSize: 38,
        padding: "10px 22px",
        borderRadius: 6,
        whiteSpace: "nowrap",
        boxShadow: `0 14px 18px ${SHADOWS.card}`,
        zIndex: 30,
      }}
    >
      {text}
    </div>
  );
};

export const Scene04OilPrice: React.FC<Scene04Props> = ({
  shipAsset,
  oceanAsset,
  barrelAsset,
  shipStartX,
  shipEndX,
  shipY,
  shipWidth,
  shipBob,
  oceanY,
  oceanScale,
  chartLeft,
  chartRight,
  chartTop,
  chartHeight,
  dipFrame,
  dipDurationFrames,
  riseFrame,
  dipLabel,
  riseLabel,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const end = SCENE_04_DURATION;

  const xAt = (f: number) =>
    chartLeft + ((chartRight - chartLeft) * f) / end;
  const yAt = (f: number) =>
    chartTop +
    chartHeight *
      (1 - priceAt(f, dipFrame, dipDurationFrames, riseFrame, end));

  // 折线随时间自绘：只画到当前帧
  const pts: string[] = [];
  for (let f = 0; f <= frame; f += 2) {
    pts.push(`${xAt(f).toFixed(1)},${yAt(f).toFixed(1)}`);
  }
  pts.push(`${xAt(frame).toFixed(1)},${yAt(frame).toFixed(1)}`);

  const headX = xAt(frame);
  const headY = yAt(frame);

  const shipX = interpolate(frame, [0, end], [shipStartX, shipEndX], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const bob = Math.sin((frame / fps) * 1.6) * shipBob;

  return (
    <SceneRoot>
      <PaperBackground />

      {/* 中景：海洋水带（灰度化去掉绿幕，贴合黑白半调调色板）+ 油轮 */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: oceanY,
          bottom: 0,
          overflow: "hidden",
          zIndex: 6,
        }}
      >
        {/* 海洋素材只有 180 帧，S4 长 292 帧；不循环的话播完就冻在最后一帧。
            用 <Loop> 让它无缝续播，波浪持续到场景结束。 */}
        <Loop durationInFrames={OCEAN_FRAMES}>
          <OffthreadVideo
            src={staticFile(oceanAsset)}
            muted
            style={{
              position: "absolute",
              left: "50%",
              top: -oceanY,
              width: 1920,
              height: 1080,
              objectFit: "cover",
              transform: `translateX(-50%) scale(${oceanScale})`,
              transformOrigin: "center top",
              // keyed-ocean.webm 无 alpha（yuv420p），灰度化直接把绿幕转成
              // 黑白碎波，既去绿又统一到半调风格
              filter: "grayscale(1) contrast(1.1) brightness(0.95)",
              opacity: 0.9,
            }}
          />
        </Loop>
        {/* 水面上缘融进纸底 */}
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            height: 120,
            background: `linear-gradient(180deg, ${COLORS.paper} 0%, rgba(218,217,213,0) 100%)`,
          }}
        />
      </div>
      <Img
        src={staticFile(shipAsset)}
        alt="Tanker ship"
        style={{
          position: "absolute",
          left: shipX,
          top: shipY + bob,
          width: shipWidth,
          transform: "translateX(-50%)",
          filter: `grayscale(1) drop-shadow(0 24px 22px ${SHADOWS.cutout})`,
          zIndex: 8,
        }}
      />

      {/* 前景：自绘油价折线 */}
      <svg
        width={1920}
        height={1080}
        style={{ position: "absolute", inset: 0, zIndex: 20, overflow: "visible" }}
      >
        <line
          x1={chartLeft}
          y1={chartTop + chartHeight}
          x2={chartRight}
          y2={chartTop + chartHeight}
          stroke={COLORS.ink}
          strokeWidth={3}
          opacity={0.25}
        />
        <polyline
          points={pts.join(" ")}
          fill="none"
          stroke={COLORS.chartOrange}
          strokeWidth={LINE_W}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ filter: `drop-shadow(0 10px 12px ${SHADOWS.card})` }}
        />
      </svg>

      {/* 油桶挂在线端 */}
      <Img
        src={staticFile(barrelAsset)}
        alt="Oil barrel"
        style={{
          position: "absolute",
          left: headX,
          top: headY,
          height: BARREL_H,
          transform: "translate(-50%, -50%)",
          zIndex: 26,
          filter: `drop-shadow(0 12px 12px ${SHADOWS.card})`,
        }}
      />

      <Label
        text={dipLabel}
        x={xAt(dipFrame + dipDurationFrames)}
        y={yAt(dipFrame + dipDurationFrames) + 110}
        at={dipFrame}
      />
      <Label
        text={riseLabel}
        x={xAt(riseFrame) - 40}
        y={yAt(riseFrame) + 120}
        at={riseFrame}
      />
    </SceneRoot>
  );
};
