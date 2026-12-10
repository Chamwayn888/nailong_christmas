import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

export const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

export const GESTURE_LABELS = {
  none: '等待手势…',
  open: '张开手掌 → 持续放大',
  fist: '握拳 → 持续缩小',
  pinch: '捏合 → 旋转',
  heart: '比心 → 爱心',
};

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export class GestureTracker {
  constructor(video, callbacks = {}) {
    this.video = video;
    this.cb = callbacks;
    this.landmarker = null;

    this.state = {
      gesture: 'none',
      hand: false,
      landmarks: null,
      d48: 0,
      middle: 0,
      pip: 0,
      openCount: 0,
    };

    this.lastDetect = 0;
    this.lastTs = 0;
    this.lastHandle = 0;
    this.rawCandidate = 'none';
    this.rawCount = 0;
    this.stable = 'none';
    this.prevStable = 'none';
    this.heartHold = 0;
    this.heartSent = false;
    this.lastPalm = null;
  }

  async init() {
    const base = import.meta.env.BASE_URL;
    const fileset = await FilesetResolver.forVisionTasks(`${base}mediapipe-wasm`);
    const options = {
      baseOptions: {
        modelAssetPath: `${base}models/hand_landmarker.task`,
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      numHands: 1,
      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    };
    try {
      this.landmarker = await HandLandmarker.createFromOptions(fileset, options);
    } catch (err) {
      options.baseOptions.delegate = 'CPU';
      this.landmarker = await HandLandmarker.createFromOptions(fileset, options);
    }
  }

  processFrame(now) {
    const v = this.video;
    if (!this.landmarker || !v || v.readyState < 2) return;
    if (now - this.lastDetect < 33) return;
    this.lastDetect = now;

    let ts = now;
    if (ts <= this.lastTs) ts = this.lastTs + 1;
    this.lastTs = ts;

    let res = null;
    try {
      res = this.landmarker.detectForVideo(v, ts);
    } catch {
      return;
    }
    const lm = (res && res.landmarks && res.landmarks[0]) || null;
    this.handle(lm, now);
  }

  handle(lm, now) {
    const prevHandle = this.lastHandle || now - 33;
    const dt = Math.min(0.1, Math.max(0.001, (now - prevHandle) / 1000));
    this.lastHandle = now;

    if (!lm) {
      this.state.hand = false;
      this.state.landmarks = null;
      this.lastPalm = null;
      this.heartHold = 0;
      this.heartSent = false;
      this.transition('none', now);
      return;
    }

    const palmSize = dist(lm[0], lm[9]) || 1e-6;
    const d48 = dist(lm[4], lm[8]) / palmSize;
    const ext = [8, 12, 16, 20].map((i) => dist(lm[i], lm[0]) / palmSize);
    const openCount = ext.filter((v) => v > 1.7).length;
    const middleExt = ext[1];
    const avgExt = (ext[0] + ext[1] + ext[2] + ext[3]) / 4;

    const ax = lm[5].x - lm[6].x;
    const ay = lm[5].y - lm[6].y;
    const bx = lm[7].x - lm[6].x;
    const by = lm[7].y - lm[6].y;
    const pipCos =
      (ax * bx + ay * by) / ((Math.hypot(ax, ay) || 1e-6) * (Math.hypot(bx, by) || 1e-6));

    let raw = 'none';
    if (openCount >= 4 && d48 > 0.85) raw = 'open';
    else if (d48 < 0.34 && middleExt < 1.45 && ext[2] < 1.7 && openCount === 0 && pipCos > -0.85)
      raw = 'heart';
    else if (openCount === 0 && avgExt < 1.35) raw = 'fist';
    else if (d48 < 0.6) raw = 'pinch';

    this.state.hand = true;
    this.state.landmarks = lm;
    this.state.d48 = d48;
    this.state.middle = middleExt;
    this.state.pip = pipCos;
    this.state.openCount = openCount;

    this.transition(raw, now);

    if (this.stable === 'pinch') {
      const px = 1 - (lm[0].x + lm[9].x) / 2;
      const py = (lm[0].y + lm[9].y) / 2;
      if (this.lastPalm) {
        const sx = this.lastPalm.x + (px - this.lastPalm.x) * 0.55;
        const sy = this.lastPalm.y + (py - this.lastPalm.y) * 0.55;
        this.cb.onRotate && this.cb.onRotate(sx - this.lastPalm.x, sy - this.lastPalm.y);
        this.lastPalm = { x: sx, y: sy };
      } else {
        this.lastPalm = { x: px, y: py };
      }
    } else {
      this.lastPalm = null;
    }

    const heartAllowed = this.prevStable !== 'pinch' && this.prevStable !== 'fist';
    if (this.stable === 'heart' && heartAllowed) {
      this.heartHold += dt;
      if (this.heartHold > 0.55 && !this.heartSent) {
        this.heartSent = true;
        this.cb.onHeartEnter && this.cb.onHeartEnter();
      }
    } else {
      this.heartHold = 0;
      this.heartSent = false;
    }
  }

  transition(raw, now) {
    if (raw === this.rawCandidate) this.rawCount += 1;
    else {
      this.rawCandidate = raw;
      this.rawCount = 1;
    }
    if (this.rawCount < 3 || this.stable === raw) return;

    this.prevStable = this.stable;
    this.stable = raw;
    this.state.gesture = raw;
  }

  get label() {
    return GESTURE_LABELS[this.state.gesture] || GESTURE_LABELS.none;
  }
}
