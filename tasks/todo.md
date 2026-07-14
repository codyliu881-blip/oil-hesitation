# 阶段 3：逐场景实现 + 母合成组装

## 0. 补齐卡点词（前置，不做完不许写场景时间参数）
- [x] `script.md` 补【】标记：beat 3 的 2月/4月/6月/7月；beat 8 的 打一下/停一下/喊和平/留后手；beat 10 的两个「要么」；beat 11 的「是犹豫」半句起点
- [x] 重跑 `python scripts/align_vo.py` → 21 个卡点全命中，0 个 ⚠，帧数总和 = 1549 ✅
- [x] 新卡点回填 SPEC §4 卡点词表（含场景内帧）

## 1. 骨架
- [x] `Root.tsx` 注册场景 `<Composition>`（defaultProps 内联）— S1-S3 已注册，S4-S9 待批次 2/3
- [x] 每场景独立文件夹 + zod schema；时间帧必须 prop，颜色/阴影/描边偏移走 `theme.ts`
- [x] 验证: `npx tsc` 通过

## 2. 逐场景（每个做完渲一张静帧自检）
- [x] S1 `Scene01Strike90`  0–107f    计数器 0→90 落定卡 86f（85帧=89、86帧=90，实测）
- [x] S2 `Scene02RealOrChip` 107–239f  荧光笔卡 113f 起扫「谈判筹码」
- [x] S3 `Scene03TimelineLoop` 239–391f 四节点卡 0/35/69/107f + 震动 + 红弧甩回
- [x] S4 `Scene04OilPrice` 292f  折线卡 跌171/抬头282（数值验证过），海洋修为灰度水带
- [x] S5 `Scene05IranRecharge` 257f  三盖章卡 172/183/210（171帧无、172帧起，实测），图标内联
- [x] S6 `Scene06SwitchBets` 259f  四次拨动卡 63/94/121/153；修了颜色-拨柄不同步、筹码堆叠
- [x] S7 `Scene07Cycle` 161f   三节点卡 81/110/135，环闭合后加速旋转
- [x] S8 `Scene08TwoCards` 102f  两次拍牌卡 0/52，落地过冲+尘土
- [x] S9 `Scene09Hesitation` 87f 打字机，「是犹豫」卡 61f，燃烧美钞 screen 混合

## 3. 组装
- [x] `OilHesitationSequence` 用 `<Series>` 串 9 场景，`durationInFrames` 取 §5 帧窗口
- [x] 时间类 props 已是场景内帧（取自 transcript），与 beat 窗口对齐，无需再重校时
- [x] `BAKE_AUDIO = false`（默认无声）；置 true 时 VO 全音量 + 配乐（BAKE_MUSIC）duck 0.2
- [x] 验证: 帧数总和 = 1549；卡点全片帧静帧已抽查（86/562/1523 等落点正确）

## 4. 收尾
- [x] 卡点帧逐一比对：全片帧静帧验证，与 transcript「全片帧」列一致
- [x] 全片 MP4 渲染完成：out/final.mp4，h264 1920×1080 30fps 1549 帧 21.9MB
- [x] `npm run lint`（eslint + tsc）通过 — 补了缺失的 eslint.config.mjs
- [x] 渲染稳健性：移除未使用的 Ma Shan Zheng 字体（曾致渲染中断）

## Review
- 卡点全部由 `transcript-beats.md` 的实测帧驱动，无手写魔数；换话题改 script.md 重跑即可
- 三个共享动效原语（entrance/stampPop/draw）统一手感；stampPop 卡点帧 opacity=1（不淡入）
- 两个素材坑均已解决：keyed-ocean/burning-bill 都是 yuv420p 无 alpha，
  海洋用灰度化去绿+Loop 续播，美钞用 screen 混合去黑底
- 图标构建期内联（icons.ts），避免 @iconify 运行时异步拉取导致渲染缺图
