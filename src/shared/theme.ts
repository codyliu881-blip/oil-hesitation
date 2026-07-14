/**
 * 全片锁定的视觉常量（SPEC §3）。
 * 颜色/阴影一律不做 prop —— 场景只从这里引用。
 */

export const COLORS = {
  paper: "#DAD9D5", // 纸底
  ink: "#1A1A1A", // 墨黑
  marker: "#E04329", // 红马克笔签名色：描边、强调、「犹豫」
  chartOrange: "#E85D24",
  chartAmber: "#E8741E",
  highlighter: "#F5C518", // 荧光笔黄（S2 扫词）
  grey: "#8A8E93",
} as const;

export const SHADOWS = {
  cutout: "rgba(55, 45, 31, 0.28)", // 抠图主体投影
  card: "rgba(71, 50, 28, 0.3)", // 卡片/图表投影
} as const;

/** 背景之上的柔光罩（SPEC §3 三层结构第一层的一部分） */
export const SOFT_LIGHT =
  "linear-gradient(180deg, rgba(255,255,255,0.06), rgba(63,54,42,0.12)), " +
  "radial-gradient(circle at 50% 72%, rgba(255,255,255,0.18), transparent 38%)";

/** 签名弹入手感（SPEC §3 签名动效） */
export const SPRING_POP = {
  damping: 18,
  mass: 0.75,
  stiffness: 110,
} as const;

export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;

/**
 * 旁白实测 1549 帧（transcript-beats.md，= 51.64s × 30fps）
 * + 场景9 尾部 30 帧金句留白（静音停顿）= 1579。
 */
export const TOTAL_FRAMES = 1579;
