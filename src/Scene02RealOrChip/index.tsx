import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { z } from "zod";
import { FONTS } from "../shared/fonts";
import { draw, entrance } from "../shared/motion";
import { PaperBackground, SceneRoot } from "../shared/PaperBackground";
import { COLORS } from "../shared/theme";

export const SCENE_02_DURATION = 132;

export const scene02Schema = z.object({
  leftText: z.string(),
  /** 只有这部分被荧光笔扫过 */
  rightText: z.string(),
  rightSuffix: z.string(),
  leftStartFrame: z.number(),
  leftEndFrame: z.number(),
  rightStartFrame: z.number(),
  rightEndFrame: z.number(),
  dividerStartFrame: z.number(),
  dividerEndFrame: z.number(),
  /** 卡点：「谈判筹码」的实测帧（场景内） */
  highlightStartFrame: z.number(),
  highlightDurationFrames: z.number(),
  fontSize: z.number(),
  leftX: z.number(),
  rightX: z.number(),
  textY: z.number(),
});

export type Scene02Props = z.infer<typeof scene02Schema>;

const HIGHLIGHT_PAD_X = 22;
const HIGHLIGHT_PAD_Y = 6;

export const Scene02RealOrChip: React.FC<Scene02Props> = ({
  leftText,
  rightText,
  rightSuffix,
  leftStartFrame,
  leftEndFrame,
  rightStartFrame,
  rightEndFrame,
  dividerStartFrame,
  dividerEndFrame,
  highlightStartFrame,
  highlightDurationFrames,
  fontSize,
  leftX,
  rightX,
  textY,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const left = entrance(frame, fps, leftStartFrame, leftEndFrame);
  const right = entrance(frame, fps, rightStartFrame, rightEndFrame);
  const divider = draw(frame, dividerStartFrame, dividerEndFrame);

  // 荧光笔：scaleX 从左扫到右（SPEC §6 S2）
  const sweep = interpolate(
    frame,
    [highlightStartFrame, highlightStartFrame + highlightDurationFrames],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const slide = (progress: number) =>
    interpolate(progress, [0, 1], [70, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

  const word: React.CSSProperties = {
    position: "absolute",
    top: textY,
    fontFamily: FONTS.sans,
    fontWeight: 900,
    fontSize,
    lineHeight: 1.15,
    color: COLORS.ink,
    whiteSpace: "nowrap",
    zIndex: 20,
  };

  return (
    <SceneRoot>
      <PaperBackground />

      {/* 分屏竖线，自绘 */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          left: 960,
          top: 540,
          width: 5,
          height: 620 * divider,
          backgroundColor: COLORS.ink,
          opacity: 0.75,
          transform: "translate(-50%, -50%)",
          transformOrigin: "center",
          zIndex: 10,
        }}
      />

      <div
        style={{
          ...word,
          left: leftX,
          opacity: left.opacity,
          transform: `translate(-50%, ${slide(left.progress)}px)`,
        }}
      >
        {leftText}
      </div>

      <div
        style={{
          ...word,
          left: rightX,
          opacity: right.opacity,
          transform: `translate(-50%, ${slide(right.progress)}px)`,
        }}
      >
        {/* 荧光笔在文字下层，扫过「谈判筹码？」（含问号） */}
        <span style={{ position: "relative", display: "inline-block" }}>
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              left: -HIGHLIGHT_PAD_X,
              right: -HIGHLIGHT_PAD_X,
              top: -HIGHLIGHT_PAD_Y,
              bottom: -HIGHLIGHT_PAD_Y,
              backgroundColor: COLORS.highlighter,
              transform: `scaleX(${sweep})`,
              transformOrigin: "left center",
              zIndex: -1,
            }}
          />
          {rightText}
          {rightSuffix}
        </span>
      </div>
    </SceneRoot>
  );
};
