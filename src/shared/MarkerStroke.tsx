import { Img, staticFile } from "remotion";
import { COLORS, SHADOWS } from "./theme";

/**
 * 红马克笔描边（SPEC §3）：复制主体剪影、纯色填充、偏移几像素。
 * 用 mask-image 把 div 裁成素材的 alpha 形状，因此素材必须是抠好的透明 PNG。
 */
export const MarkerStroke: React.FC<{
  assetUrl: string;
  /** 描边相对主体的像素偏移，如 -26 / 8 */
  strokeX: number;
  strokeY: number;
  color?: string;
  opacity?: number;
  /** 与被描边的 <Img> 完全一致的盒子（position/尺寸/objectPosition…） */
  style: React.CSSProperties;
  /** 与被描边的 <Img> 完全一致的 transform */
  transform?: string;
}> = ({
  assetUrl,
  strokeX,
  strokeY,
  color = COLORS.marker,
  opacity = 0.95,
  style,
  transform = "",
}) => (
  <div
    aria-hidden="true"
    style={{
      ...style,
      backgroundColor: color,
      opacity: Number(style.opacity ?? 1) * opacity,
      maskImage: `url(${assetUrl})`,
      WebkitMaskImage: `url(${assetUrl})`,
      maskRepeat: "no-repeat",
      WebkitMaskRepeat: "no-repeat",
      // 必须跟随 <Img> 的 objectFit，否则素材宽高比与盒子不一致时，
      // 描边会被拉伸成一块与主体对不上的色块（100% 100% 只在两者恰好同比时正确）
      maskSize: (style.objectFit as string) ?? "contain",
      WebkitMaskSize: (style.objectFit as string) ?? "contain",
      maskPosition: style.objectPosition ?? "center",
      WebkitMaskPosition: style.objectPosition ?? "center",
      // 偏移放在最前，避免被后续 scale 放大
      transform: `translate(${strokeX}px, ${strokeY}px) ${transform}`,
      willChange: "transform, opacity",
    }}
  />
);

/** 描边层 + 主体图，共用同一个盒子与 transform。中景元素的标准用法。 */
export const StrokedImage: React.FC<{
  asset: string;
  alt: string;
  strokeX: number;
  strokeY: number;
  strokeColor?: string;
  strokeOpacity?: number;
  style: React.CSSProperties;
  transform?: string;
}> = ({
  asset,
  alt,
  strokeX,
  strokeY,
  strokeColor,
  strokeOpacity,
  style,
  transform = "",
}) => {
  const assetUrl = staticFile(asset);
  return (
    <>
      <MarkerStroke
        assetUrl={assetUrl}
        strokeX={strokeX}
        strokeY={strokeY}
        color={strokeColor}
        opacity={strokeOpacity}
        style={style}
        transform={transform}
      />
      <Img
        src={assetUrl}
        alt={alt}
        style={{
          ...style,
          transform,
          filter: `drop-shadow(0 28px 26px ${SHADOWS.cutout})`,
          willChange: "transform, opacity",
        }}
      />
    </>
  );
};
