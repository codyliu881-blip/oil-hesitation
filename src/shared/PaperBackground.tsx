import { AbsoluteFill, Img, staticFile } from "remotion";
import { COLORS, SOFT_LIGHT } from "./theme";

/**
 * 三层结构的第一层（SPEC §3）：全片连续、锁定的纸质背景 + 柔光罩。
 * 每个场景的第一个子元素都应是它。
 */
export const PaperBackground: React.FC<{ asset?: string }> = ({
  asset = "shared/background.png",
}) => {
  return (
    <>
      <Img
        src={staticFile(asset)}
        alt="Locked shared paper background"
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          zIndex: 0,
        }}
      />
      <AbsoluteFill
        aria-hidden="true"
        style={{
          background: SOFT_LIGHT,
          mixBlendMode: "soft-light",
          pointerEvents: "none",
          zIndex: 2,
        }}
      />
    </>
  );
};

/** 场景根容器：纸底色 + 裁切，避免弹入元素溢出画面 */
export const SceneRoot: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <AbsoluteFill style={{ backgroundColor: COLORS.paper, overflow: "hidden" }}>
    {children}
  </AbsoluteFill>
);
