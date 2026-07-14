import { Easing, interpolate, spring } from "remotion";
import { SPRING_POP } from "./theme";

/**
 * 签名弹入（SPEC §3）：spring 位移 + 线性淡入。
 * 全片所有「弹入」都走这里，保证手感一致。
 */
export const entrance = (
  frame: number,
  fps: number,
  startFrame: number,
  endFrame: number,
) => {
  const durationInFrames = Math.max(1, endFrame - startFrame);
  const progress = spring({
    frame: frame - startFrame,
    fps,
    config: SPRING_POP,
    durationInFrames,
  });
  const opacity = interpolate(frame, [startFrame, startFrame + 16], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  return { opacity, progress };
};

/**
 * 盖章/拍落式 pop：在卡点帧瞬间出现并轻微过冲。
 * 卡点词驱动的动画用它——起点就是词的实测帧，不做前摇。
 *
 * opacity 在卡点帧直接为 1，不做淡入：淡入会让元素在被念到的那一帧还是透明的，
 * 观感上词先到、图后到，卡点就白卡了。冲击力交给 scale 过冲。
 */
export const stampPop = (frame: number, fps: number, atFrame: number) => {
  const s = spring({
    frame: frame - atFrame,
    fps,
    config: { damping: 12, mass: 0.5, stiffness: 200 },
    durationInFrames: 20,
  });
  const visible = frame >= atFrame;
  return {
    visible,
    scale: interpolate(s, [0, 1], [1.6, 1], { extrapolateRight: "clamp" }),
    opacity: visible ? 1 : 0,
  };
};

/** 自绘线条/图表的进度（SPEC §3：interpolate 自绘） */
export const draw = (frame: number, from: number, to: number) =>
  interpolate(frame, [from, to], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
