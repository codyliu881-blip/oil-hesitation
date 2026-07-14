import "./index.css";
import { Composition } from "remotion";
import {
  OIL_HESITATION_SEQUENCE_DURATION,
  OilHesitationSequence,
  oilHesitationSequenceSchema,
} from "./OilHesitationSequence";
import {
  SCENE_01_DURATION,
  Scene01Strike90,
  scene01Schema,
} from "./Scene01Strike90";
import {
  SCENE_02_DURATION,
  Scene02RealOrChip,
  scene02Schema,
} from "./Scene02RealOrChip";
import {
  SCENE_03_DURATION,
  Scene03TimelineLoop,
  scene03Schema,
} from "./Scene03TimelineLoop";
import {
  SCENE_04_DURATION,
  Scene04OilPrice,
  scene04Schema,
} from "./Scene04OilPrice";
import {
  SCENE_05_DURATION,
  Scene05IranRecharge,
  scene05Schema,
} from "./Scene05IranRecharge";
import {
  SCENE_06_DURATION,
  Scene06SwitchBets,
  scene06Schema,
} from "./Scene06SwitchBets";
import { SCENE_07_DURATION, Scene07Cycle, scene07Schema } from "./Scene07Cycle";
import {
  SCENE_08_DURATION,
  Scene08TwoCards,
  scene08Schema,
} from "./Scene08TwoCards";
import {
  SCENE_09_DURATION,
  Scene09Hesitation,
  scene09Schema,
} from "./Scene09Hesitation";

// Studio 的 "Save props" 依赖：defaultProps 必须是内联对象字面量（SPEC §2）
export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="Scene01Strike90"
        component={Scene01Strike90}
        durationInFrames={SCENE_01_DURATION}
        fps={30}
        width={1920}
        height={1080}
        schema={scene01Schema}
        defaultProps={{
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
        }}
      />
      <Composition
        id="Scene02RealOrChip"
        component={Scene02RealOrChip}
        durationInFrames={SCENE_02_DURATION}
        fps={30}
        width={1920}
        height={1080}
        schema={scene02Schema}
        defaultProps={{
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
        }}
      />
      <Composition
        id="Scene03TimelineLoop"
        component={Scene03TimelineLoop}
        durationInFrames={SCENE_03_DURATION}
        fps={30}
        width={1920}
        height={1080}
        schema={scene03Schema}
        defaultProps={{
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
        }}
      />
      <Composition
        id="Scene04OilPrice"
        component={Scene04OilPrice}
        durationInFrames={SCENE_04_DURATION}
        fps={30}
        width={1920}
        height={1080}
        schema={scene04Schema}
        defaultProps={{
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
        }}
      />
      <Composition
        id="Scene05IranRecharge"
        component={Scene05IranRecharge}
        durationInFrames={SCENE_05_DURATION}
        fps={30}
        width={1920}
        height={1080}
        schema={scene05Schema}
        defaultProps={{
          khameneiAsset: "scene-05/khamenei-halftone.png",
          khameneiX: 520,
          khameneiY: 0,
          khameneiScale: 1,
          khameneiStartFrame: 40,
          khameneiEndFrame: 78,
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
        }}
      />
      <Composition
        id="Scene06SwitchBets"
        component={Scene06SwitchBets}
        durationInFrames={SCENE_06_DURATION}
        fps={30}
        width={1920}
        height={1080}
        schema={scene06Schema}
        defaultProps={{
          leftLabel: "打",
          rightLabel: "停",
          toggleFrames: [94, 153],
          chipFrames: [63, 94, 121, 153],
          switchX: 700,
          switchY: 300,
          switchW: 520,
          switchH: 190,
          lineY: 640,
          lineLeft: 260,
          lineRight: 1660,
          lineStartFrame: 60,
          chipX: 960,
          chipY: 950,
          chipSize: 120,
        }}
      />
      <Composition
        id="Scene07Cycle"
        component={Scene07Cycle}
        durationInFrames={SCENE_07_DURATION}
        fps={30}
        width={1920}
        height={1080}
        schema={scene07Schema}
        defaultProps={{
          line1: "支持强硬，",
          line2: "不是好战！",
          stanceStartFrame: 0,
          punchFrame: 18,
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
        }}
      />
      <Composition
        id="Scene08TwoCards"
        component={Scene08TwoCards}
        durationInFrames={SCENE_08_DURATION}
        fps={30}
        width={1920}
        height={1080}
        schema={scene08Schema}
        defaultProps={{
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
        }}
      />
      <Composition
        id="Scene09Hesitation"
        component={Scene09Hesitation}
        durationInFrames={SCENE_09_DURATION}
        fps={30}
        width={1920}
        height={1080}
        schema={scene09Schema}
        defaultProps={{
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
          moneyTilt: -8,
          vignetteStartFrame: 74,
        }}
      />
      <Composition
        id="OilHesitationSequence"
        component={OilHesitationSequence}
        durationInFrames={OIL_HESITATION_SEQUENCE_DURATION}
        fps={30}
        width={1920}
        height={1080}
        schema={oilHesitationSequenceSchema}
        defaultProps={{}}
      />
    </>
  );
};
