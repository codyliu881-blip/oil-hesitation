import {
  interpolate,
  OffthreadVideo,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { z } from "zod";
import { FONTS } from "../shared/fonts";
import { PaperBackground, SceneRoot } from "../shared/PaperBackground";
import { COLORS } from "../shared/theme";

// 87 帧覆盖旁白到「是犹豫。」念完；+30 帧尾部留白，让金句回味（纯静音停顿）
export const SCENE_09_DURATION = 117;

export const scene09Schema = z.object({
  line1: z.string(),
  line2: z.string(),
  /** line2 中标红的字（「犹豫」） */
  line2Accent: z.string(),
  line1StartFrame: z.number(),
  /** 卡点：「是犹豫」的实测帧（场景内），第二句从这里开始打 */
  line2StartFrame: z.number(),
  perCharFrames: z.number(),
  fontSize: z.number(),
  moneyAsset: z.string(),
  moneyY: z.number(),
  moneyScale: z.number(),
  /** 燃烧美钞的倾斜角度（度，负=左倾） */
  moneyTilt: z.number(),
  vignetteStartFrame: z.number(),
});

export type Scene09Props = z.infer<typeof scene09Schema>;

const CURSOR = "▌";

export const Scene09Hesitation: React.FC<Scene09Props> = ({
  line1,
  line2,
  line2Accent,
  line1StartFrame,
  line2StartFrame,
  perCharFrames,
  fontSize,
  moneyAsset,
  moneyY,
  moneyScale,
  moneyTilt,
  vignetteStartFrame,
}) => {
  const frame = useCurrentFrame();

  const shown = (text: string, start: number) =>
    Math.max(
      0,
      Math.min(text.length, Math.floor((frame - start) / perCharFrames)),
    );

  const n1 = shown(line1, line1StartFrame);
  const n2 = frame >= line2StartFrame ? shown(line2, line2StartFrame) : 0;
  const line1Done = n1 >= line1.length;
  const line2Done = n2 >= line2.length;

  // 光标停在当前正在打的行末
  const cursorVisible = Math.floor(frame / 7) % 2 === 0;
  const line1Cursor = !line1Done;
  const line2Cursor = line1Done && frame >= line2StartFrame && !line2Done;

  // line2 拆成「是」+「犹豫」，后者标红
  const accentStart = line2.indexOf(line2Accent);
  const renderLine2 = () => {
    const chars = line2.slice(0, n2);
    const nodes: React.ReactNode[] = [];
    for (let i = 0; i < chars.length; i++) {
      const isAccent =
        accentStart >= 0 && i >= accentStart && i < accentStart + line2Accent.length;
      nodes.push(
        <span key={i} style={{ color: isAccent ? COLORS.marker : COLORS.ink }}>
          {chars[i]}
        </span>,
      );
    }
    return nodes;
  };

  const moneyWidth = 1920 * moneyScale;
  const moneyFade = interpolate(frame, [0, 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  // 穿纸叠化（8→9）：金句开场从纸面轻轻浮现
  const enterFade = interpolate(frame, [0, 8], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const vignette = interpolate(frame, [vignetteStartFrame, SCENE_09_DURATION], [0, 0.5], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <SceneRoot>
      <PaperBackground />

      {/* 燃烧美钞：黑底无 alpha。screen 混合把黑变透明，但在浅色纸上 screen 会把
          钞票冲得发白。故先在钞票下方铺一片暖色深底（钞票在暗处燃烧），screen 混合
          在深底上还原钞票本色 → 醒目；深底用径向渐变化开、融入纸面。 */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          left: "50%",
          top: moneyY + (moneyWidth * 9) / 16 / 2,
          width: moneyWidth * 1.15,
          height: (moneyWidth * 9) / 16,
          transform: `translate(-50%, -50%) rotate(${moneyTilt}deg)`,
          background:
            "radial-gradient(ellipse 60% 55% at 50% 50%, rgba(24,16,8,0.92), rgba(30,20,10,0.6) 45%, rgba(30,22,14,0) 72%)",
          opacity: moneyFade,
          zIndex: 5,
        }}
      />
      <OffthreadVideo
        src={staticFile(moneyAsset)}
        muted
        style={{
          position: "absolute",
          left: "50%",
          top: moneyY,
          width: moneyWidth,
          height: (moneyWidth * 9) / 16,
          transform: `translateX(-50%) rotate(${moneyTilt}deg)`,
          mixBlendMode: "screen",
          // 深底上再拉一点饱和/对比，钞票绿与火焰橙更跳
          filter: "saturate(1.5) contrast(1.15)",
          opacity: moneyFade,
          zIndex: 6,
        }}
      />

      {/* 打字机（整体上移，与底部燃烧美钞拉开距离） */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 24,
          transform: "translateY(-110px)",
          opacity: enterFade,
          zIndex: 20,
        }}
      >
        <div
          style={{
            fontFamily: FONTS.serif,
            fontWeight: 700,
            fontSize,
            color: COLORS.ink,
            letterSpacing: 2,
          }}
        >
          {line1.slice(0, n1)}
          {line1Cursor && (
            <span style={{ opacity: cursorVisible ? 1 : 0 }}>{CURSOR}</span>
          )}
        </div>
        <div
          style={{
            fontFamily: FONTS.serif,
            fontWeight: 900,
            fontSize: fontSize * 1.3,
            letterSpacing: 4,
          }}
        >
          {renderLine2()}
          {line2Cursor && (
            <span style={{ opacity: cursorVisible ? 1 : 0, color: COLORS.ink }}>
              {CURSOR}
            </span>
          )}
        </div>
      </div>

      {/* 末尾暗角收束 */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(circle at 50% 50%, transparent 40%, rgba(20,15,10,${vignette}) 100%)`,
          pointerEvents: "none",
          zIndex: 30,
        }}
      />
    </SceneRoot>
  );
};
