import atlasData from '../assets/mascot/parts.json' with { type: 'json' };
const { art, poses } = atlasData;

export const scenes = {
  sail: [480, 336, 1950],
  github: [284, 256, 935],
  listen: [456, 372, 2180],
  detective: [392, 336, 1290],
  shelf: [384, 336, 1040],
} as const;

export type Scene = keyof typeof scenes;
type Prop = keyof typeof art;

// 每张原画开始的时间，单位毫秒。停顿留给表情，抬手时画得更密。
const cues = {
  sail: [0, 220, 268, 308, 347, 383, 420, 458, 499, 544, 596, 657],
  github: [0, 180, 222, 260, 299, 337, 380, 425, 482, 695, 747, 812],
  listen: [0, 203, 266, 317, 367, 418, 474, 531, 589, 662, 738, 824],
  detective: [0, 196, 254, 304, 347, 388, 432, 475, 524, 701, 757, 810],
  shelf: [0, 228, 286, 331, 370, 413, 457, 504, 562, 654, 708, 784],
} satisfies Record<Scene, number[]>;

const rad = Math.PI / 180;
function phase(t: number, start: number, end: number) {
  return Math.max(0, Math.min(1, (t - start) / (end - start)));
}
function ease(t: number, start: number, end: number) {
  const u = phase(t, start, end);
  return u * u * (3 - 2 * u);
}
function arch(t: number, start: number, end: number) {
  return Math.sin(Math.PI * phase(t, start, end));
}

export function performer(
  ctx: CanvasRenderingContext2D,
  atlas: CanvasImageSource
) {
  // 人物整张取用。图集前四个数字是取图范围，后四个是落在画布上的位置和大小。
  function actor(scene: Scene, ms: number) {
    const index = cues[scene].findLastIndex((at) => ms >= at);
    const [sx, sy, sw, sh, x, y, w, h] = poses[scene][index];
    ctx.drawImage(atlas, sx, sy, sw, sh, x, y, w, h);
  }

  function prop(
    name: Prop,
    x: number,
    y: number,
    width: number,
    angle = 0,
    opacity = 1
  ) {
    if (opacity <= 0 || width <= 0) return;
    const [sx, sy, sw, sh] = art[name];
    const h = (sh / sw) * width;
    ctx.save();
    ctx.translate(x, y);
    if (angle) ctx.rotate(angle * rad);
    ctx.globalAlpha = opacity;
    ctx.drawImage(atlas, sx, sy, sw, sh, -width / 2, -h / 2, width, h);
    ctx.restore();
  }

  function listen(ms: number) {
    prop('pillow', 210, 310, 393);
    actor('listen', ms);
    const breathe = ease(ms, 822, 1580) - 0.38 * ease(ms, 1580, 2180);
    prop(
      'bubble',
      353 + 40 * breathe,
      225 - 32 * breathe,
      49 * breathe,
      4 - 11 * breathe
    );
  }

  function detective(ms: number) {
    actor('detective', ms);
    const surprise = ease(ms, 733, 881);
    prop(
      'flash',
      332 + 5 * surprise,
      114 - 24 * surprise,
      44 * surprise + 7 * arch(ms, 859, 1100),
      -18 + 10 * surprise,
      surprise
    );
  }

  function sail(ms: number) {
    // 整艘船随涟漪轻晃，前面的纸折线压住衣摆。蜻蜓停下时也随船起伏。
    const dip = arch(ms, 924, 1710),
      bob = Math.sin(ms * 0.0064);
    prop('water', 205, 298, 363 + 10 * dip + 6 * bob);
    ctx.save();
    ctx.translate(205, 292 + 2 * bob + 3 * dip);
    ctx.rotate((1.1 * Math.sin(ms * 0.004) + 2.5 * dip) * rad);
    ctx.translate(-205, -292);
    function hull() {
      prop('hull', 205, 256, 380);
    }
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(57, 203);
    ctx.lineTo(193, 178);
    ctx.lineTo(361, 213);
    ctx.lineTo(306, 300);
    ctx.lineTo(118, 300);
    ctx.closePath();
    ctx.clip();
    hull();
    ctx.restore();
    actor('sail', ms);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(62, 211);
    ctx.lineTo(183, 248);
    ctx.lineTo(360, 220);
    ctx.lineTo(308, 302);
    ctx.lineTo(119, 302);
    ctx.closePath();
    ctx.clip();
    hull();
    ctx.restore();
    const flight = ease(ms, 213, 1030),
      land = arch(ms, 972, 1180);
    const flap = Math.sin(ms * 0.061);
    const fly = flight < 1;
    const x = 530 - 155 * flight - 43 * arch(ms, 289, 922),
      y = 65 + 9 * flight - 25 * arch(ms, 443, 1020) - 3 * land;
    prop(
      fly && flap < 0 ? 'downWing' : 'upWing',
      x,
      y,
      fly && flap < 0 ? 68 : 56,
      -17 + 4 * flap * (1 - flight)
    );
    ctx.restore();
  }

  return {
    sail: (t: number) => sail(t * scenes.sail[2]),
    github: (t: number) => actor('github', t * scenes.github[2]),
    listen: (t: number) => listen(t * scenes.listen[2]),
    detective: (t: number) => detective(t * scenes.detective[2]),
    shelf: (t: number) => actor('shelf', t * scenes.shelf[2]),
  };
}
