import {
  AbsoluteFill,
  Audio,
  interpolate,
  Sequence,
  Series,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { z } from "zod";
import { FONTS } from "../shared/fonts";
import { COLORS, TOTAL_FRAMES } from "../shared/theme";
import { SCENE_01_DURATION, Scene01Strike90 } from "../Scene01Strike90";
import { SCENE_02_DURATION, Scene02RealOrChip } from "../Scene02RealOrChip";
import { SCENE_03_DURATION, Scene03TimelineLoop } from "../Scene03TimelineLoop";
import { SCENE_04_DURATION, Scene04OilPrice } from "../Scene04OilPrice";
import { SCENE_05_DURATION, Scene05IranRecharge } from "../Scene05IranRecharge";
import { SCENE_06_DURATION, Scene06SwitchBets } from "../Scene06SwitchBets";
import { SCENE_07_DURATION, Scene07Cycle } from "../Scene07Cycle";
import { SCENE_08_DURATION, Scene08TwoCards } from "../Scene08TwoCards";
import { SCENE_09_DURATION, Scene09Hesitation } from "../Scene09Hesitation";

export const OIL_HESITATION_SEQUENCE_DURATION = TOTAL_FRAMES;

export const oilHesitationSequenceSchema = z.object({});

// 音频以 stem 交付（SPEC §8）：交付干净成片时应为 false（无声，音轨单独给）。
// 现暂置 true 以便预览时能听 VO 核对同步；配乐 music.mp3 到位后再开 BAKE_MUSIC。
const BAKE_AUDIO = true;
const BAKE_MUSIC = false;
// 中文平台观看习惯：句级字幕。样式收在全片视觉系统内（Noto Sans + 墨色 + 纸底衬条），
// 不用"白字黑边"外挂风。交付无字幕版时置 false，可渲两版按渠道选。
const BAKE_SUBS = true;

// 句级字幕表：帧窗直接取自 transcript-beats.md 的 beat 表（全片帧）。
// 长句按标点拆条（单条 ≤ 22 字），拆分点对齐卡点词实测帧——不手标时间，只抄实测。
// 末句「最贵的…是犹豫。」画面打字机已逐字打出全句，字幕重复度最高，嫌重复可删末条。
const SUBTITLES: { text: string; from: number; to: number }[] = [
  // from=5：VO 实测 0.157s 开口（silencedetect），字幕等旁白开口再现
  { text: "特朗普说，这一次，美军打了伊朗近90个目标。", from: 5, to: 107 },
  { text: "但问题是——这是真打，", from: 107, to: 162 },
  { text: "还是又一次把战争打成谈判筹码？", from: 162, to: 239 },
  { text: "2月底开火，4月暂停；", from: 239, to: 308 },
  { text: "6月刚签字，7月又炸回原点。", from: 308, to: 391 },
  { text: "想看懂这场戏，不用听白宫怎么说，看油价就够了。", from: 391, to: 517 },
  { text: "他一喊谈判，油价就跌；", from: 517, to: 578 },
  { text: "他一说停火结束，霍尔木兹一紧，油价立刻抬头。", from: 578, to: 683 },
  { text: "市场松一口气的时候，伊朗也在喘一口气。", from: 683, to: 774 },
  { text: "每一次“快和平了”，都可能是在给下一次", from: 774, to: 850 },
  { text: "报复、封锁、袭船，重新蓄力。", from: 850, to: 940 },
  { text: "真正危险的，不是打。", from: 940, to: 998 },
  { text: "是真打一下，又停一下；", from: 998, to: 1055 },
  { text: "喊和平，又留后手；", from: 1055, to: 1110 },
  { text: "让全世界在油价和战争之间反复下注。", from: 1110, to: 1199 },
  { text: "支持强硬，不是好战。", from: 1199, to: 1266 },
  { text: "是受够了这种打不死、谈不拢、拖不起的轮回。", from: 1266, to: 1360 },
  { text: "要么把牌一次打明白。", from: 1360, to: 1412 },
  { text: "要么别再拿战争吓市场。", from: 1412, to: 1462 },
  // 末句拆两条：跟打字机同步揭晓，避免字幕提前剧透「是犹豫」（卡点 1523）
  { text: "最贵的，从来不是开火。", from: 1462, to: 1523 },
  { text: "是犹豫", from: 1523, to: 1549 },
];

// 音效轨：纸面/文具 foley 路线（盖章/图钉/马克笔/筹码/打字机），素材由
// scripts/gen_sfx.py 程序化合成（零外部依赖，同名替换 public/sfx/*.wav 即可升级）。
// 帧号全部来自各场景 props 的卡点实测帧（全片帧 = 场景内帧 + 场景起点）。
// 混音层级：VO(1.0) > 重音(0.4~0.5) > 常规(0.25~0.35) > 环境层(0.1~0.2)。
const BAKE_SFX = true;

type SfxCue = {
  src: string;
  at: number;
  vol: number;
  /** 循环/环境层：播放帧长（一次性音效省略，播完即止） */
  dur?: number;
  fadeIn?: number;
  fadeOut?: number;
};

const SFX_CUES: SfxCue[] = [
  // —— S1 打击90 ——
  { src: "sfx/marker.wav", at: 26, vol: 0.35 }, // 14 个红叉连续划
  // 计数器落定「90」：正逢 VO 重读"90"，低频闷响会被男声同频段掩蔽，
  // 叠一层中高频拍击(slap)从人声上方切出来。用加长版音色，尾音更足
  { src: "sfx/stamp_long.wav", at: 86, vol: 0.75 },
  { src: "sfx/slap_long.wav", at: 86, vol: 0.4 },
  // —— S2 真打/筹码 ——
  { src: "sfx/slap.wav", at: 150, vol: 0.3 }, // 「真打？」蹦出
  { src: "sfx/highlighter.wav", at: 219, vol: 0.25 }, // 荧光笔扫词（软划纸声）
  // —— S3 时间轴 ——
  { src: "sfx/pin.wav", at: 249, vol: 0.3 },
  { src: "sfx/pin.wav", at: 285, vol: 0.3 },
  { src: "sfx/pin.wav", at: 316, vol: 0.3 },
  { src: "sfx/pin.wav", at: 355, vol: 0.3 },
  { src: "sfx/rumble.wav", at: 355, vol: 0.25 }, // 第四节点 → 整线震动
  { src: "sfx/whoosh_down.wav", at: 357, vol: 0.3 }, // 红弧甩回
  // —— S4 油价折线 ——
  { src: "sfx/waves.wav", at: 391, vol: 0.06, dur: 292, fadeIn: 15, fadeOut: 20 },
  { src: "sfx/whoosh_down.wav", at: 560, vol: 0.3 }, // 油价砸落
  { src: "sfx/stamp.wav", at: 560, vol: 0.35 }, // 「谈判」章
  { src: "sfx/whoosh_up.wav", at: 673, vol: 0.3 }, // 油价抬头
  { src: "sfx/stamp.wav", at: 673, vol: 0.35 }, // 「停火结束」章
  // —— S5 伊朗蓄力 ——
  { src: "sfx/whoosh_up.wav", at: 723, vol: 0.22 }, // 哈梅内伊右侧滑入
  { src: "sfx/charge.wav", at: 713, vol: 0.1, dur: 210, fadeIn: 20, fadeOut: 20 },
  { src: "sfx/stamp.wav", at: 855, vol: 0.45 }, // 报复
  { src: "sfx/stamp.wav", at: 866, vol: 0.45 }, // 封锁
  { src: "sfx/stamp.wav", at: 893, vol: 0.45 }, // 袭船
  // —— S6 开关下注 ——
  { src: "sfx/chip.wav", at: 1003, vol: 0.35 }, // 打一下·下注
  { src: "sfx/click_lo.wav", at: 1034, vol: 0.4 }, // 拨到「停」
  { src: "sfx/chip.wav", at: 1034, vol: 0.35 },
  { src: "sfx/chip.wav", at: 1061, vol: 0.35 }, // 喊和平·下注
  { src: "sfx/click_hi.wav", at: 1093, vol: 0.4 }, // 拨回「打」
  { src: "sfx/chip.wav", at: 1093, vol: 0.35 },
  // —— S7 立场 + 轮回 ——
  { src: "sfx/stamp.wav", at: 1217, vol: 0.75 }, // 「不是好战！」重拍（全片最重一击）
  { src: "sfx/rumble.wav", at: 1217, vol: 0.55 }, // + 低频震颤
  { src: "sfx/stamp.wav", at: 1280, vol: 0.4 }, // 打不死
  { src: "sfx/stamp.wav", at: 1309, vol: 0.4 }, // 谈不拢
  { src: "sfx/stamp.wav", at: 1334, vol: 0.4 }, // 拖不起
  { src: "sfx/whoosh_up.wav", at: 1337, vol: 0.25 }, // 弧线连环
  // —— S8 两张牌 ——
  { src: "sfx/card.wav", at: 1360, vol: 0.45 },
  { src: "sfx/card.wav", at: 1412, vol: 0.45 },
  // —— S9 犹豫 ——
  { src: "sfx/fire.wav", at: 1462, vol: 0.2, dur: 117, fadeIn: 10, fadeOut: 30 },
  // 打字机：与打字节奏同步（perCharFrames=3），"是犹豫"三字稍重
  ...Array.from({ length: 11 }, (_, i) => ({
    src: "sfx/typekey.wav",
    at: 1469 + 3 * i,
    vol: 0.3,
  })),
  ...Array.from({ length: 3 }, (_, i) => ({
    src: "sfx/typekey.wav",
    at: 1526 + 3 * i,
    vol: 0.38,
  })),
];

const SfxTrack: React.FC = () => (
  <>
    {SFX_CUES.map((c, i) => (
      <Sequence key={i} from={c.at} durationInFrames={c.dur}>
        <Audio
          src={staticFile(c.src)}
          volume={(f) =>
            c.dur != null
              ? interpolate(
                  f,
                  [0, c.fadeIn ?? 0, c.dur - (c.fadeOut ?? 0), c.dur],
                  [c.fadeIn ? 0 : c.vol, c.vol, c.vol, c.fadeOut ? 0 : c.vol],
                  { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
                )
              : c.vol
          }
        />
      </Sequence>
    ))}
  </>
);

/** 底部句级字幕：硬切（字幕惯例），纸底衬条保证在任何画面上可读 */
const Subtitles: React.FC = () => {
  const frame = useCurrentFrame();
  const cue = SUBTITLES.find((s) => frame >= s.from && frame < s.to);
  if (!cue) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: "none", zIndex: 50 }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 16,
          display: "flex",
          justifyContent: "center",
        }}
      >
        <span
          style={{
            fontFamily: FONTS.sans,
            fontWeight: 700,
            fontSize: 36,
            lineHeight: 1.35,
            letterSpacing: 1,
            color: COLORS.ink,
            backgroundColor: "rgba(218, 217, 213, 0.8)",
            padding: "5px 20px",
            borderRadius: 8,
            whiteSpace: "nowrap",
          }}
        >
          {cue.text}
        </span>
      </div>
    </AbsoluteFill>
  );
};

// 每场景的 look props 镜像 Root.tsx 的内联 defaultProps。时间类 props 已是
// 场景内帧（取自 transcript-beats.md 的「场景内帧」列），与 beat 窗口对齐，
// 故此处无需再重校时。
const s1 = {
  trumpAsset: "scene-01/trump-halftone.png",
  trumpX: -470,
  trumpY: 10,
  trumpScale: 1,
  trumpStartFrame: 2,
  trumpEndFrame: 40,
  mapX: 0,
  mapY: -40,
  mapScale: 1,
  markCount: 14,
  markStartFrame: 26,
  markEndFrame: 80,
  counterEndValue: 90,
  counterStartFrame: 60,
  counterLandFrame: 86,
  counterX: 1300,
  counterY: 890,
  unitText: "个目标",
};

const s2 = {
  leftText: "真打？",
  rightText: "谈判筹码",
  rightSuffix: "？",
  leftStartFrame: 43,
  leftEndFrame: 71,
  rightStartFrame: 109,
  rightEndFrame: 132,
  dividerStartFrame: 0,
  dividerEndFrame: 30,
  highlightStartFrame: 112,
  highlightDurationFrames: 16,
  fontSize: 120,
  leftX: 520,
  rightX: 1400,
  textY: 470,
};

const s3 = {
  nodeLabels: ["2月开火", "4月暂停", "6月签字", "7月炸回"],
  nodeFrames: [10, 46, 77, 116],
  lineStartFrame: 18,
  lineEndFrame: 107,
  lineY: 560,
  lineLeft: 300,
  lineRight: 1620,
  shakeDurationFrames: 20,
  shakeAmplitude: 10,
  arcStartFrame: 118,
  arcDurationFrames: 32,
  arcHeight: 560,
  labelSize: 46,
  nodeRadius: 20,
};

const s4 = {
  shipAsset: "scene-04/tanker-ship.png",
  oceanAsset: "scene-04/keyed-ocean.webm",
  barrelAsset: "scene-04/oil-barrel.png",
  shipStartX: 300,
  shipEndX: 1480,
  shipY: 390,
  shipWidth: 860,
  shipBob: 10,
  oceanY: 720,
  oceanScale: 1.1,
  chartLeft: 180,
  chartRight: 1740,
  chartTop: 130,
  chartHeight: 420,
  dipFrame: 169,
  dipDurationFrames: 20,
  riseFrame: 282,
  dipLabel: "谈判",
  riseLabel: "停火结束",
};

const s5 = {
  khameneiAsset: "scene-05/khamenei-halftone.png",
  khameneiX: 520,
  khameneiY: 0,
  khameneiScale: 1,
  khameneiStartFrame: 40,
  khameneiEndFrame: 78,
  // 比例贴近真实电池（高:宽 ≈ 3.4:1），中心与旧值（842, 560）保持一致
  barX: 777,
  barY: 340,
  barWidth: 130,
  barHeight: 440,
  barStartFrame: 30,
  barEndFrame: 240,
  stampFrames: [172, 183, 210],
  stampLabels: ["报复", "封锁", "袭船"],
  stampX: 560,
  stampSize: 64,
};

const s6 = {
  leftLabel: "打",
  rightLabel: "停",
  // 只在状态真正切换的两帧翻面：停一下@94 打→停，留后手@153 停→打
  // （打一下/喊和平不翻面：开场即「打」、喊和平仍属「停」）
  toggleFrames: [94, 153],
  // 筹码解耦：四个卡点词各下一注 打一下/停一下/喊和平/留后手
  chipFrames: [63, 94, 121, 153],
  switchX: 700,
  switchY: 300,
  switchW: 520,
  switchH: 190,
  lineY: 640,
  lineLeft: 260,
  lineRight: 1660,
  lineStartFrame: 60, // 对齐「是真打一下」
  chipX: 960,
  chipY: 950,
  chipSize: 120,
};

const s7 = {
  line1: "支持强硬，",
  line2: "不是好战！",
  stanceStartFrame: 0,
  punchFrame: 18, // 「不是好战」实测落帧（场景内）
  stanceFadeStart: 68,
  stanceFadeEnd: 80,
  stanceY: 470,
  stanceSize: 104,
  nodeLabels: ["打不死", "谈不拢", "拖不起"],
  nodeFrames: [81, 110, 135],
  arcStartFrame: 138,
  arcEndFrame: 150,
  spinStartFrame: 150,
  cx: 960,
  cy: 540,
  radius: 250,
  labelSize: 46,
};

const s8 = {
  leftText: "打明白",
  rightText: "别吓市场",
  slapFrames: [0, 52],
  cardW: 480,
  cardH: 620,
  leftX: 660,
  rightX: 1260,
  cardY: 560,
  tiltDeg: 5,
  fontSize: 88,
};

const s9 = {
  line1: "最贵的，从来不是开火。",
  line2: "是犹豫",
  line2Accent: "犹豫",
  line1StartFrame: 4,
  line2StartFrame: 61,
  perCharFrames: 3,
  fontSize: 84,
  moneyAsset: "scene-09/burning-bill.webm",
  moneyY: 540,
  moneyScale: 0.62,
  moneyTilt: -8, // 倾斜度（负=左倾），破掉过于水平的构图
  vignetteStartFrame: 74,
};

export const OilHesitationSequence: React.FC<
  z.infer<typeof oilHesitationSequenceSchema>
> = () => {
  return (
    <>
      <Series>
        <Series.Sequence durationInFrames={SCENE_01_DURATION}>
          <Scene01Strike90 {...s1} />
        </Series.Sequence>
        <Series.Sequence durationInFrames={SCENE_02_DURATION}>
          <Scene02RealOrChip {...s2} />
        </Series.Sequence>
        <Series.Sequence durationInFrames={SCENE_03_DURATION}>
          <Scene03TimelineLoop {...s3} />
        </Series.Sequence>
        <Series.Sequence durationInFrames={SCENE_04_DURATION}>
          <Scene04OilPrice {...s4} />
        </Series.Sequence>
        <Series.Sequence durationInFrames={SCENE_05_DURATION}>
          <Scene05IranRecharge {...s5} />
        </Series.Sequence>
        <Series.Sequence durationInFrames={SCENE_06_DURATION}>
          <Scene06SwitchBets {...s6} />
        </Series.Sequence>
        <Series.Sequence durationInFrames={SCENE_07_DURATION}>
          <Scene07Cycle {...s7} />
        </Series.Sequence>
        <Series.Sequence durationInFrames={SCENE_08_DURATION}>
          <Scene08TwoCards {...s8} />
        </Series.Sequence>
        <Series.Sequence durationInFrames={SCENE_09_DURATION}>
          <Scene09Hesitation {...s9} />
        </Series.Sequence>
      </Series>

      {BAKE_SUBS && <Subtitles />}
      {BAKE_SFX && <SfxTrack />}

      {BAKE_AUDIO && <Audio src={staticFile("audio/vo.mp3")} />}
      {BAKE_AUDIO && BAKE_MUSIC && (
        <Audio src={staticFile("audio/music.mp3")} volume={0.2} />
      )}
    </>
  );
};
