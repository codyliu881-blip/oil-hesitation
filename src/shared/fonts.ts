/**
 * 中文字体栈（SPEC §3）。模块加载时即注册 @font-face，
 * 场景直接引用 FONTS.* 作为 fontFamily。
 *
 * 不传 subsets：4.0.397 的中文 subset 名是编号（'[4]'、'[5]'…），
 * 而非后续版本的 'chinese-simplified'，写死会随版本崩。省略即注册全部
 * unicode-range，浏览器按需惰性下载，只是 @font-face 声明数很多
 * （每个权重约 100 条，故 ignoreTooManyRequestsWarning）。
 * 权重只加载 SPEC 用到的。
 */

import { loadFont as loadSans } from "@remotion/google-fonts/NotoSansSC";
import { loadFont as loadSerif } from "@remotion/google-fonts/NotoSerifSC";
import { loadFont as loadNumeral } from "@remotion/google-fonts/Montserrat";

// 标题/大数字，Black 900 —— 替代参考项目的 Arial Black
const { fontFamily: sans } = loadSans("normal", {
  weights: ["400", "900"],
  ignoreTooManyRequestsWarning: true,
});

// 打字机 punchline —— 衬线逐字打出，中文语境比等宽机打字体更像「结案陈词」
const { fontFamily: serif } = loadSerif("normal", {
  weights: ["400", "700"],
  ignoreTooManyRequestsWarning: true,
});

// 数字计数器：数字保持西文字体，与中文标题混排
const { fontFamily: numeral } = loadNumeral("normal", {
  weights: ["700", "800"],
  subsets: ["latin"],
});

// 注：SPEC §3 的 Ma Shan Zheng（手写批注）「如用到」才加载；9 个场景均未用，
// 故不加载，避免每次渲染白拉一套中文字体。将来若有手写需求再引入。
export const FONTS = { sans, serif, numeral } as const;
