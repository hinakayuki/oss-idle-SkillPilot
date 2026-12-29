// SkillPilot 3.4.0 (7K Mania Exclusive · CHRONO-7 Flight Deck UI/UX Overhaul)
// Local revision of the 3.0.0 pre-release. Keep CHRONO-7 and the v3 XP ledger.
// 7K planning, progression recovery and opt-in exploration. See README for limits.
// Original project https://github.com/hinakayuki/oss-idle-SkillPilot

// Offline simulator · adapted from oss-idle (AGPL-3.0) · https://github.com/oss-idle/oss-idle · see accompanying sources.
var LocalMania = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // LocalSim/engine.js
  var engine_exports = {};
  __export(engine_exports, {
    addXp: () => addXp,
    afterPlay: () => afterPlay,
    allowedRate: () => allowedRate,
    chart: () => chart,
    cleanMods: () => cleanMods,
    decayed: () => decayed,
    effectiveLevelOf: () => effectiveLevelOf,
    fatigueLevel: () => fatigueLevel,
    isRankedMods: () => isRankedMods,
    jackInterval: () => jackInterval,
    memory: () => memory,
    modXpMultipliers7k: () => modXpMultipliers7k,
    modsFor: () => modsFor,
    playLevelOf: () => playLevelOf,
    profile: () => profile,
    query: () => query,
    rateUnlocks: () => rateUnlocks,
    recall: () => recall,
    restedFatigue: () => restedFatigue,
    sample: () => sample,
    skillNames: () => skillNames,
    skillXPMultiplier: () => skillXPMultiplier,
    summary: () => summary,
    trialFactory: () => trialFactory,
    unpack: () => unpack,
    warmup: () => warmup,
    warmupBar: () => warmupBar,
    warmupCurve: () => warmupCurve,
    xpForLevel: () => xpForLevel
  });

  // latest/packages/shared/src/rate.ts
  var RATE_STEP = 0.05;
  var MIN_RATE = 0.5;
  var MAX_RATE = 1.5;
  var round = (rate) => Math.round(rate * 100) / 100;
  var rateUnlocks = (upgrades, prestige) => upgrades + prestige;
  var unlockedSteps = (speedUpgrades) => Math.max(0, speedUpgrades) * RATE_STEP;
  var fastestRate = (speedUpgrades) => round(Math.min(MAX_RATE, 1 + unlockedSteps(speedUpgrades)));
  var slowestRate = (speedUpgrades) => round(Math.max(MIN_RATE, 1 - unlockedSteps(speedUpgrades)));
  var allowedRate = (rate, speedUpgrades) => round(Math.min(
    fastestRate(speedUpgrades),
    Math.max(slowestRate(speedUpgrades), Math.round(rate / RATE_STEP) * RATE_STEP)
  ));
  var rateSteps = (speedUpgrades) => {
    const steps = [];
    const last = fastestRate(speedUpgrades) + 1e-9;
    for (let rate = slowestRate(speedUpgrades); rate <= last; rate += RATE_STEP) {
      steps.push(round(rate));
    }
    return steps;
  };
  var scoreMultiplier = (rate) => rate < 1 ? round(0.3 + (Math.max(MIN_RATE, rate) - MIN_RATE) * 0.3 / (1 - RATE_STEP - MIN_RATE)) : 1;
  var RATES = rateSteps(Math.round((MAX_RATE - 1) / RATE_STEP)).filter((rate) => rate !== 1);

  // latest/packages/shared/src/mods.ts
  var Mods = ["EZ", "NF", "HR", "SD", "PF", "JT", "HD", "FL", "RT"];
  var EXCLUSIVE = [["EZ", "HR"], ["NF", "SD", "PF", "JT"]];
  var RULESET_ONLY = {
    HD: "osu",
    FL: "osu",
    RT: "mania7k"
  };
  var modFits = (mod, ruleset) => (RULESET_ONLY[mod] ?? ruleset) === ruleset;
  var modsFor = (mods, ruleset) => mods.filter((m) => modFits(m, ruleset));
  var UNRANKED = ["NF"];
  var WINDOW_FACTOR = 1.4;
  var SCORE_MULTIPLIER = {
    EZ: 0.3,
    NF: 0.5
  };
  var clash = (a, b) => EXCLUSIVE.some((set) => set.includes(a) && set.includes(b));
  var cleanMods = (mods) => {
    const kept = [];
    for (const mod of mods) {
      if (!Mods.includes(mod) || kept.some((k) => clash(k, mod))) continue;
      kept.push(mod);
    }
    return Mods.filter((m) => kept.includes(m));
  };
  var isRankedMods = (mods) => !mods.some((m) => UNRANKED.includes(m));
  var modsScoreMultiplier = (mods) => mods.reduce((m, mod) => m * (SCORE_MULTIPLIER[mod] ?? 1), 1);
  var windowScale = (mods) => mods.includes("EZ") ? WINDOW_FACTOR : mods.includes("HR") ? 1 / WINDOW_FACTOR : 1;
  var EZ_XP = 0.5;
  var modXpFactor = (mods) => isRankedMods(mods) ? mods.includes("EZ") ? EZ_XP : 1 : 0;
  var evenModXp = (skills, mods) => Object.fromEntries(skills.map((s) => [s, modXpFactor(mods)]));

  // latest/packages/shared/src/rulesets/mania/bot.ts
  var Bot = class {
    generateEvents(ctx) {
      const events = [];
      ctx.inputs = events;
      for (const note of ctx.notes) {
        const offset = this.pressOffset(note, ctx);
        events.push({
          time: note.time + offset,
          column: note.column,
          action: "press",
          note,
          tail: false,
          ignore: offset === Infinity || offset === -Infinity
        });
        if (note.hold) {
          const roffset = this.releaseOffset(note, ctx);
          events.push({
            time: note.endTime + roffset,
            column: note.column,
            action: "release",
            note,
            tail: true,
            ignore: roffset === Infinity || roffset === -Infinity
          });
        }
      }
      events.sort((a, b) => a.time - b.time);
      return events;
    }
  };

  // latest/packages/shared/src/helpers/mapped.ts
  var mapped = (values) => values.reduce((map, value) => {
    map[value] = value;
    return map;
  }, {});

  // latest/packages/shared/src/rulesets/mania/judgement.ts
  var Judgements = [
    "DIVINE",
    "MARVELOUS",
    "PERFECT",
    "GREAT",
    "GOOD",
    "BAD",
    "MISS"
  ];
  var JUDGEMENT = mapped(Judgements);

  // latest/packages/shared/src/rulesets/mania/mods.ts
  var worstAllowed = (mods) => mods.includes("JT") ? JUDGEMENT.MARVELOUS : mods.includes("PF") ? JUDGEMENT.PERFECT : mods.includes("SD") ? JUDGEMENT.BAD : void 0;
  var failsOn = (judgement, worst) => worst !== void 0 && Judgements.indexOf(judgement) > Judgements.indexOf(worst);
  var maniaScoreMultiplier = (mods, rate) => scoreMultiplier(rate) * modsScoreMultiplier(mods);

  // latest/packages/shared/src/rulesets/mania/runtimeNote.ts
  var RuntimeNote = class _RuntimeNote {
    constructor(time, endTime, column, hold, headJudged, tailJudged, holding, snap = 0, sounds = []) {
      this.time = time;
      this.endTime = endTime;
      this.column = column;
      this.hold = hold;
      this.headJudged = headJudged;
      this.tailJudged = tailJudged;
      this.holding = holding;
      this.snap = snap;
      this.sounds = sounds;
    }
    time;
    endTime;
    column;
    hold;
    headJudged;
    tailJudged;
    holding;
    snap;
    sounds;
    /** the map's own sample files among its sounds (keysounds) */
    get samples() {
      return this.sounds.flatMap((sound) => "file" in sound ? [sound.file] : []);
    }
    /** song time (ms) at which the tail resolved as a MISS (a dropped/fumbled
     *  hold) - lets the renderer keep the remaining body on screen, dimmed,
     *  instead of vanishing it the instant the tail is judged */
    tailMissedAt;
    /** signed press error (ms) recorded when this hold's head was caught;
     *  `undefined` until then (and on a missed head). Combined with the release
     *  error at the tail to form the long note's single judgement. */
    headOffset;
    /** a hold's tail beat-snap divisor, as `snap` */
    endSnap = 0;
    /** which map of a course it belongs to */
    segment = 0;
    /** scroll positions of the head and the tail (see {@link placeOn}) */
    headPos = 0;
    tailPos = 0;
    getEndTime() {
      return this.hold ? this.endTime : this.time;
    }
    /** Work out where the note sits on `scroll` once, so a frame drawing it only does
     *  arithmetic (a lookup per note per frame is garbage the renderer stutters on). */
    placeOn(scroll) {
      this.headPos = scroll.positionAt(this.time);
      this.tailPos = scroll.positionAt(this.getEndTime());
    }
    getId() {
      return `${this.column}-${this.time}`;
    }
    static fromHitObject(hitObject, snap, soundsOf = () => []) {
      const time = "startTime" in hitObject ? hitObject.startTime : 0;
      const sounds = "samples" in hitObject ? soundsOf(hitObject.samples, time) : [];
      return new _RuntimeNote(
        "startTime" in hitObject ? hitObject.startTime : 0,
        "endTime" in hitObject ? hitObject.endTime : 0,
        "column" in hitObject ? hitObject.column : 0,
        "endTime" in hitObject,
        false,
        false,
        false,
        snap,
        sounds
      );
    }
  };

  // latest/packages/shared/src/grade.ts
  var Grades = ["XX", "X", "SS", "S", "A", "B", "C", "D", "F"];
  var GRADE = mapped(Grades);
  var GOOD_GRADE = mapped(Grades);

  // latest/packages/shared/src/math/clamp.ts
  var clamp = (n, min, max2) => Math.max(min, Math.min(max2, n));
  var clamp_default = clamp;

  // latest/packages/shared/src/rulesets/mania/scoring.ts
  var DIVINE_ACCURACY_BONUS = 0.01;
  var MAX_ACCURACY = 1 + DIVINE_ACCURACY_BONUS;
  var ACCURACY = {
    [JUDGEMENT.DIVINE]: 1,
    [JUDGEMENT.MARVELOUS]: 1,
    [JUDGEMENT.PERFECT]: 1,
    [JUDGEMENT.GREAT]: 0.66,
    [JUDGEMENT.GOOD]: 0.33,
    [JUDGEMENT.BAD]: 0.16,
    [JUDGEMENT.MISS]: 0
  };
  var HIT_VALUE = {
    [JUDGEMENT.DIVINE]: 320,
    [JUDGEMENT.MARVELOUS]: 320,
    [JUDGEMENT.PERFECT]: 300,
    [JUDGEMENT.GREAT]: 200,
    [JUDGEMENT.GOOD]: 100,
    [JUDGEMENT.BAD]: 50,
    [JUDGEMENT.MISS]: 0
  };
  var BONUS_VALUE = {
    [JUDGEMENT.DIVINE]: 32,
    [JUDGEMENT.MARVELOUS]: 32,
    [JUDGEMENT.PERFECT]: 32,
    [JUDGEMENT.GREAT]: 16,
    [JUDGEMENT.GOOD]: 8,
    [JUDGEMENT.BAD]: 4,
    [JUDGEMENT.MISS]: 0
  };
  var HIT_BONUS = {
    [JUDGEMENT.DIVINE]: 2,
    [JUDGEMENT.MARVELOUS]: 2,
    [JUDGEMENT.PERFECT]: 1,
    [JUDGEMENT.GREAT]: -4,
    [JUDGEMENT.GOOD]: -24,
    [JUDGEMENT.BAD]: -44,
    [JUDGEMENT.MISS]: -Infinity
  };
  var HP_VALUE = {
    [JUDGEMENT.MISS]: (drain) => -(drain + 1) * 0.75,
    [JUDGEMENT.BAD]: (drain) => -(drain + 1) * 0.16,
    [JUDGEMENT.GOOD]: () => 0,
    [JUDGEMENT.GREAT]: (drain) => 0.4 - drain * 0.04,
    [JUDGEMENT.PERFECT]: (drain) => 0.5 - drain * 0.05,
    [JUDGEMENT.MARVELOUS]: (drain) => 0.55 - drain * 0.05,
    [JUDGEMENT.DIVINE]: (drain) => 0.55 - drain * 0.05
  };
  var MAX_HP = 100;
  var difficultyRange = (value, min, mid, max2) => {
    if (value > 5) return mid + (max2 - mid) * (value - 5) / 5;
    if (value < 5) return mid - (mid - min) * (5 - value) / 5;
    return mid;
  };
  var simulateDrainPass = (objects, drop, multiplier, lowestHpEver) => {
    let hp = 1;
    let hpUncapped = 1;
    let lastTime = objects[0].start;
    for (const o of objects) {
      const gap = drop * (o.start - lastTime);
      hp = Math.max(0, hp - gap);
      hpUncapped = Math.max(0, hpUncapped - gap);
      lastTime = o.end;
      if (hp <= lowestHpEver) return {
        dropTooLow: true,
        hp,
        hpUncapped
      };
      const reduction = drop * (o.end - o.start);
      const overkill = Math.max(0, reduction - hp);
      hp = Math.max(0, hp - reduction);
      hpUncapped = Math.max(0, hpUncapped - reduction);
      for (const inc of o.nested) {
        hpUncapped += multiplier * inc;
        hp = Math.max(0, Math.min(1, hp + multiplier * inc));
      }
      if (overkill > 0 && hp - overkill <= lowestHpEver) return {
        dropTooLow: true,
        hp,
        hpUncapped
      };
      hpUncapped += multiplier * o.own;
      hp = Math.max(0, Math.min(1, hp + multiplier * o.own));
    }
    return {
      dropTooLow: false,
      hp,
      hpUncapped
    };
  };
  var computeHpMultiplier = (objects, drain) => {
    if (objects.length === 0) return 1;
    const ordered = [...objects].sort((a, b) => a.start - b.start);
    const lowestHpEver = difficultyRange(drain, 0.975, 0.8, 0.3);
    const lowestHpEnd = difficultyRange(drain, 0.99, 0.9, 0.4);
    const hpRecoveryAvailable = difficultyRange(drain, 0.04, 0.02, 0);
    let multiplier = 1;
    let testDrop = 25e-5;
    while (true) {
      const pass = simulateDrainPass(ordered, testDrop, multiplier, lowestHpEver);
      if (pass.dropTooLow) {
        testDrop *= 0.96;
        continue;
      }
      if (pass.hp < lowestHpEnd) {
        testDrop *= 0.94;
        multiplier *= 1.01;
        continue;
      }
      if ((pass.hpUncapped - 1) / ordered.length < hpRecoveryAvailable) {
        testDrop *= 0.96;
        multiplier *= 1.01;
        continue;
      }
      return isFinite(multiplier) ? multiplier : 1;
    }
  };
  var maxHpIncrease = (drain) => 55e-4 - drain * 5e-4;
  var DIVINE_WINDOW = 6;
  function maniaWindows(od, divine = false, scale = 1) {
    return {
      [JUDGEMENT.DIVINE]: divine ? DIVINE_WINDOW * scale : -1,
      [JUDGEMENT.MARVELOUS]: 16.5 * scale,
      [JUDGEMENT.PERFECT]: (64 - 3 * od) * scale,
      [JUDGEMENT.GREAT]: (97 - 3 * od) * scale,
      [JUDGEMENT.GOOD]: (127 - 3 * od) * scale,
      [JUDGEMENT.BAD]: (151 - 3 * od) * scale,
      [JUDGEMENT.MISS]: (188 - 3 * od) * scale
    };
  }
  function judge(absOffsetMs, w) {
    if (absOffsetMs <= w[JUDGEMENT.DIVINE]) return JUDGEMENT.DIVINE;
    if (absOffsetMs <= w[JUDGEMENT.MARVELOUS]) return JUDGEMENT.MARVELOUS;
    if (absOffsetMs <= w[JUDGEMENT.PERFECT]) return JUDGEMENT.PERFECT;
    if (absOffsetMs <= w[JUDGEMENT.GREAT]) return JUDGEMENT.GREAT;
    if (absOffsetMs <= w[JUDGEMENT.GOOD]) return JUDGEMENT.GOOD;
    if (absOffsetMs <= w[JUDGEMENT.BAD]) return JUDGEMENT.BAD;
    return JUDGEMENT.MISS;
  }
  function holdTiers(w) {
    return [
      {
        judgement: JUDGEMENT.DIVINE,
        head: w[JUDGEMENT.DIVINE] * 1.2,
        combined: w[JUDGEMENT.DIVINE] * 2.4
      },
      {
        judgement: JUDGEMENT.MARVELOUS,
        head: w[JUDGEMENT.MARVELOUS] * 1.2,
        combined: w[JUDGEMENT.MARVELOUS] * 2.4
      },
      {
        judgement: JUDGEMENT.PERFECT,
        head: w[JUDGEMENT.PERFECT] * 1.1,
        combined: w[JUDGEMENT.PERFECT] * 2.2
      },
      {
        judgement: JUDGEMENT.GREAT,
        head: w[JUDGEMENT.GREAT],
        combined: w[JUDGEMENT.GREAT] * 2
      },
      {
        judgement: JUDGEMENT.GOOD,
        head: w[JUDGEMENT.GOOD],
        combined: w[JUDGEMENT.GOOD] * 2
      }
    ];
  }
  function judgeHold(headErr, tailErr, w) {
    const combined = headErr + tailErr;
    for (const tier of holdTiers(w)) {
      if (headErr <= tier.head && combined <= tier.combined) return tier.judgement;
    }
    return JUDGEMENT.BAD;
  }
  var MAX_SCORE = 1e6;
  var ScoreState = class {
    /**
     * @param maxObjects total number of judgements the play will have, used to
     *   normalise the score to 1,000,000. When 0, the running judged count is
     *   used (so the score reflects only what has been judged so far).
     * @param noFail when set, HP draining to 0 never marks the play failed
     *   (used by the local debug play).
     */
    constructor(hp_diff, od, maxObjects = 0, noFail = false, hpMultiplier = 1, divineUnlocked = false, scoreMultiplier2 = 1, worstAllowed2) {
      this.od = od;
      this.maxObjects = maxObjects;
      this.noFail = noFail;
      this.divineUnlocked = divineUnlocked;
      this.od = this.od;
      this.rules = {
        drain: hp_diff,
        hpMultiplier,
        scoreMultiplier: scoreMultiplier2,
        worstAllowed: worstAllowed2
      };
    }
    od;
    maxObjects;
    noFail;
    divineUnlocked;
    counts = {
      [JUDGEMENT.DIVINE]: 0,
      [JUDGEMENT.MARVELOUS]: 0,
      [JUDGEMENT.PERFECT]: 0,
      [JUDGEMENT.GREAT]: 0,
      [JUDGEMENT.GOOD]: 0,
      [JUDGEMENT.BAD]: 0,
      [JUDGEMENT.MISS]: 0
    };
    combo = 0;
    maxCombo = 0;
    score = 0;
    /** current health (0..MAX_HP); drains on bad hits, restores on good ones */
    hp = MAX_HP;
    /** 1-based judgement index at which HP first hit 0, or -1 if never failed */
    failedIndex = -1;
    accEarned = 0;
    accPossible = 0;
    bonus = 100;
    judged = 0;
    /** the rules `add` judges by unless it is given a map's */
    rules;
    /** Wipe all running state back to the start - used to rewind a play (seek). */
    reset() {
      for (const j of Object.keys(this.counts)) this.counts[j] = 0;
      this.combo = 0;
      this.maxCombo = 0;
      this.score = 0;
      this.hp = MAX_HP;
      this.failedIndex = -1;
      this.accEarned = 0;
      this.accPossible = 0;
      this.bonus = 100;
      this.judged = 0;
    }
    add(j, rules = this.rules) {
      this.counts[j]++;
      this.judged++;
      this.accEarned += ACCURACY[j];
      this.accPossible += ACCURACY[JUDGEMENT.MARVELOUS];
      this.bonus = clamp_default(this.bonus + HIT_BONUS[j], 0, 100);
      const hpChange = HP_VALUE[j](rules.drain);
      this.hp = clamp_default(this.hp + (hpChange > 0 ? hpChange * rules.hpMultiplier : hpChange), 0, MAX_HP);
      const dead = this.hp <= 0 || failsOn(j, rules.worstAllowed);
      if (!this.noFail && dead && this.failedIndex < 0) this.failedIndex = this.judged;
      const max2 = MAX_SCORE * 0.5 / this.maxObjects;
      const base_score = max2 * (HIT_VALUE[j] / HIT_VALUE[JUDGEMENT.MARVELOUS]);
      const bonus_score = max2 * (BONUS_VALUE[j] * Math.sqrt(this.bonus) / HIT_VALUE[JUDGEMENT.MARVELOUS]);
      this.score += (base_score + bonus_score) * rules.scoreMultiplier;
      if (j === JUDGEMENT.MISS) {
        this.combo = 0;
      } else {
        this.combo++;
        if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      }
    }
    /** Nothing below marvelous landed. The divine accuracy bonus and the top two
     *  grades all hang on this, and a pure play is exactly a 1M play. */
    get pure() {
      return this.counts[JUDGEMENT.PERFECT] === 0 && this.counts[JUDGEMENT.GREAT] === 0 && this.counts[JUDGEMENT.GOOD] === 0 && this.counts[JUDGEMENT.BAD] === 0 && this.counts[JUDGEMENT.MISS] === 0;
    }
    /** The divine bonus is applied here rather than accumulated into accEarned:
     *  one late GREAT has to take back every divine bonus already earned. */
    get accuracy() {
      if (this.accPossible === 0) return 1;
      const bonus = this.pure ? this.counts[JUDGEMENT.DIVINE] * DIVINE_ACCURACY_BONUS : 0;
      return (this.accEarned + bonus) / this.accPossible;
    }
    get MISS() {
      return this.counts[JUDGEMENT.MISS];
    }
    get failed() {
      return this.failedIndex >= 0;
    }
    get grade() {
      if (this.failed) return GRADE.D;
      if (this.pure) {
        const spoiled = this.counts[JUDGEMENT.MARVELOUS] > 0;
        const divine = this.counts[JUDGEMENT.DIVINE] > 0 || this.divineUnlocked;
        return !spoiled && divine ? GRADE.XX : GRADE.X;
      }
      if (this.accuracy >= 1) return GRADE.SS;
      if (this.accuracy >= 0.95) return GRADE.S;
      if (this.accuracy >= 0.9) return GRADE.A;
      if (this.accuracy >= 0.8) return GRADE.B;
      if (this.accuracy >= 0.7) return GRADE.C;
      return GRADE.D;
    }
  };

  // latest/packages/shared/src/chart/stable.ts
  var MAX_SPEED = 1e12;
  var bpmOf = (red) => red.beatLengthUnlimited > 0 ? 6e4 / red.beatLengthUnlimited : red.bpm;
  var SV_MIN = 0.01;
  var SV_MAX = 10;
  var stableScroll = (beatmap) => {
    const reds = beatmap.controlPoints.timingPoints;
    const greens = beatmap.controlPoints.effectPoints;
    const baseBpm = beatmap.bpmUnlimited / beatmap.difficulty.clockRate;
    const times = /* @__PURE__ */ new Set([0]);
    for (const r of reds) times.add(r.startTime);
    for (const g of greens) times.add(g.startTime);
    const sorted = [...times].sort((a, b) => a - b);
    const points = [];
    let ri = -1;
    let gi = -1;
    let pos = 0;
    let prevTime = sorted[0];
    let prevSpeed = 0;
    for (let i = 0; i < sorted.length; i++) {
      const t = sorted[i];
      while (ri + 1 < reds.length && reds[ri + 1].startTime <= t) ri++;
      while (gi + 1 < greens.length && greens[gi + 1].startTime <= t) gi++;
      const bpm = ri >= 0 ? bpmOf(reds[ri]) : baseBpm;
      const sv = gi >= 0 ? Math.min(SV_MAX, Math.max(SV_MIN, greens[gi].scrollSpeedUnlimited)) : 1;
      const speed = Math.min(MAX_SPEED, bpm / baseBpm * sv);
      if (i > 0) pos += prevSpeed * (t - prevTime);
      points.push({
        time: t,
        pos,
        speed
      });
      prevTime = t;
      prevSpeed = speed;
    }
    return points;
  };
  var SHORT_MS = 2;
  var STOP_SPEED = 0.02;
  var STOP_MS = 8;
  var RUN_MS = 30;
  var stableCamera = (scroll) => {
    const last = scroll.length - 1;
    const short = (i2) => i2 < last && scroll[i2].speed > STOP_SPEED && scroll[i2 + 1].time - scroll[i2].time <= SHORT_MS;
    const stop = (i2) => scroll[i2].speed <= STOP_SPEED && (i2 === last || scroll[i2 + 1].time - scroll[i2].time >= STOP_MS);
    const camera = [];
    let held = false;
    let i = 0;
    while (i < scroll.length) {
      let end = i;
      while (short(end)) end++;
      if (end === i) {
        camera.push(scroll[i++]);
        continue;
      }
      if (stop(end) && scroll[end].time - scroll[i].time <= RUN_MS) {
        camera.push({
          time: scroll[i].time,
          pos: scroll[i].pos,
          speed: 0
        });
        held = true;
      } else for (let k = i; k < end; k++) camera.push(scroll[k]);
      i = end;
    }
    return held ? camera : void 0;
  };

  // latest/packages/shared/src/rulesets/mania/scroll.ts
  var ScrollModel = class {
    segments;
    /** every point at which the scroll speed changes (BPM section and/or SV) */
    speedChanges;
    /** `rate` speeds the map up: its times shrink, the scroll speed stays the same,
     *  so the notes come denser. A stable beatmap as `source` is read by `stableScroll`. */
    constructor(source, rate = 1) {
      const points = "controlPoints" in source ? stableScroll(source) : source;
      this.segments = points.map((s) => ({
        time: s.time / rate,
        cumulative: s.pos / rate,
        speed: s.speed
      }));
      this.speedChanges = this.segments.map((s) => ({
        time: s.time,
        speed: s.speed
      }));
    }
    /** Scroll speed multiplier in effect at time `t`. */
    getSpeedAt(t) {
      const segs = this.segments;
      if (!segs.length) return 1;
      if (t <= segs[0].time) return segs[0].speed;
      let lo = 0;
      let hi = segs.length - 1;
      while (lo < hi) {
        const mid = lo + hi + 1 >> 1;
        if (segs[mid].time <= t) lo = mid;
        else hi = mid - 1;
      }
      return segs[lo].speed;
    }
    /** Cumulative scroll distance at time `t` (in base-speed-ms units). */
    positionAt(t) {
      const segs = this.segments;
      if (t <= segs[0].time) {
        return segs[0].cumulative + segs[0].speed * (t - segs[0].time);
      }
      let lo = 0;
      let hi = segs.length - 1;
      while (lo < hi) {
        const mid = lo + hi + 1 >> 1;
        if (segs[mid].time <= t) lo = mid;
        else hi = mid - 1;
      }
      const seg = segs[lo];
      return seg.cumulative + seg.speed * (t - seg.time);
    }
    /** When the scroll reaches `pos`: the inverse of {@link positionAt} (the
     *  latest such time across a stop). */
    timeAt(pos) {
      const segs = this.segments;
      if (pos < segs[0].cumulative) {
        return segs[0].time + (segs[0].speed ? (pos - segs[0].cumulative) / segs[0].speed : 0);
      }
      let lo = 0;
      let hi = segs.length - 1;
      while (lo < hi) {
        const mid = lo + hi + 1 >> 1;
        if (segs[mid].cumulative <= pos) lo = mid;
        else hi = mid - 1;
      }
      const seg = segs[lo];
      return seg.time + (seg.speed ? (pos - seg.cumulative) / seg.speed : 0);
    }
  };
  var BARLINE_EPSILON = 1e-6;
  function buildBarlines(timing, songEndMs, scroll, rate = 1) {
    const lines = [];
    for (let i = 0; i < timing.length; i++) {
      const red = timing[i];
      const end = i + 1 < timing.length ? timing[i + 1].time : songEndMs * rate;
      const measure = Math.min(6e4, Math.max(6, red.beatLength)) * Math.max(1, red.meter);
      const from = red.time + (red.omitFirstBarline ? measure : 0);
      for (let t = from; t < end - BARLINE_EPSILON; t += measure) {
        lines.push({
          time: t / rate,
          pos: scroll.positionAt(t / rate)
        });
      }
    }
    return lines;
  }

  // latest/packages/shared/src/rulesets/mania/maniaGame.ts
  var hpMultiplierOf = (notes, drain) => {
    const inc = maxHpIncrease(drain);
    return computeHpMultiplier(notes.map((n) => n.hold ? {
      start: n.time,
      end: n.endTime,
      nested: [inc, inc],
      own: 0
    } : {
      start: n.time,
      end: n.time,
      nested: [],
      own: inc
    }), drain);
  };
  var ManiaGame = class {
    keyCount;
    scroll;
    /** what the screen follows: the scroll, unless the chart says otherwise */
    camera;
    /** drawn, never judged */
    decorations;
    barlines;
    notes;
    score;
    songStartMs;
    songEndMs;
    totalNotes;
    /** osu!mania's HP gain multiplier for this map at this rate */
    hpMultiplier;
    /** judgement hit windows (ms) for this map's OD (a course's first map) */
    windows;
    /** per map of a course; one for a single map */
    parts;
    /** every resolved note's signed timing error - drives the hit-error bar and
     *  the result-screen deviance graph. A long note contributes one entry, its
     *  *combined* head+tail error (matching the single judgement). */
    hits = [];
    /** every individual landed press/release error (ms), each long note's head
     *  press and tail release sampled *separately* - the unstable-rate population,
     *  kept apart from `hits` (whose LN entry is the combined error). */
    timings = [];
    events;
    /** Every judgement (a bot input, or a timed-out miss) in the single
     *  chronological order both client and server resolve them. Built once so the
     *  outcome is independent of how finely the clock is stepped - the server's one
     *  jump to the end and the client's per-frame updates produce an identical score. */
    schedule;
    schedPtr = 0;
    /** ascending input times of audible hits (note heads the bot actually presses).
     *  Known up front, so hitsounds can be scheduled ahead on the audio clock
     *  rather than fired reactively - which keeps them playing through tab blur and
     *  avoids a burst when a throttled tab catches up. */
    hitTimes;
    /** the same audible head presses as `hitTimes`, paired with their note so the
     *  client can play the note's keysound (or the default) at the press time. */
    headHits;
    /** scroll position of each note's head, parallel to `notes` (ascending) */
    notePositions;
    /** ascending note times, for O(log N) windowed nps counts */
    noteTimes;
    /** ascending note times per column, indexed by column */
    columnNoteTimes;
    visibleAhead;
    visibleBehind;
    /** last judgement, for the centre popup */
    lastFlash;
    /** per-column song-time of the last hit, for receptor glow */
    columnFlash;
    /** per-column song-times the last hold was caught and let go: held while start > end */
    holdStart;
    holdEnd;
    lastTime = 0;
    playOn;
    /** `source`: a chart, or an osu!stable beatmap to read as one. */
    constructor(source, bot, options = {}) {
      const chart2 = source;
      this.keyCount = chart2.keys;
      this.columnFlash = new Array(this.keyCount).fill(-Infinity);
      this.holdStart = new Array(this.keyCount).fill(-Infinity);
      this.holdEnd = new Array(this.keyCount).fill(-Infinity);
      this.notes = chart2.notes.map((n) => {
        const note = new RuntimeNote(
          n.time,
          n.end ?? 0,
          n.column,
          n.end !== void 0,
          false,
          false,
          false,
          n.snap,
          n.sounds
        );
        if (n.endSnap !== void 0) note.endSnap = n.endSnap;
        return note;
      });
      const rate = options.rate ?? 1;
      if (rate !== 1) for (const n of this.notes) {
        n.time /= rate;
        n.endTime /= rate;
      }
      this.totalNotes = this.notes.length;
      const mods = options.mods ?? [];
      const segments = options.segments ?? [{
        od: chart2.od,
        hp: chart2.hp,
        rate: 1,
        mods: [],
        firstNote: 0
      }];
      segments.forEach((seg, i) => {
        const end = segments[i + 1]?.firstNote ?? this.notes.length;
        for (let k = seg.firstNote; k < end; k++) this.notes[k].segment = i;
      });
      this.parts = segments.map((seg, i) => {
        const segMods = [...mods, ...seg.mods];
        const given = options.segments ? void 0 : options.hpMultiplier;
        return {
          windows: maniaWindows(seg.od, options.divine, windowScale(segMods)),
          rules: {
            drain: seg.hp,
            hpMultiplier: given ?? hpMultiplierOf(this.notes.filter((n) => n.segment === i), seg.hp),
            scoreMultiplier: maniaScoreMultiplier(segMods, rate * seg.rate),
            worstAllowed: worstAllowed(segMods)
          }
        };
      });
      const [first] = this.parts;
      this.hpMultiplier = first.rules.hpMultiplier;
      this.playOn = options.playOn ?? false;
      this.score = new ScoreState(
        first.rules.drain,
        chart2.od,
        this.notes.length,
        options.noFail || mods.includes("NF"),
        first.rules.hpMultiplier,
        options.divine,
        first.rules.scoreMultiplier,
        first.rules.worstAllowed
      );
      this.songEndMs = this.notes.reduce((m, n) => Math.max(m, n.hold ? n.endTime : n.time), 0) + 2e3;
      this.songStartMs = this.notes.reduce((m, n) => Math.min(m, n.time), Infinity) - 2e3;
      this.scroll = new ScrollModel(chart2.scroll, rate);
      this.camera = chart2.camera ? new ScrollModel(chart2.camera, rate) : this.scroll;
      this.decorations = chart2.decorations.map((d) => ({
        column: d.column,
        time: d.time / rate,
        pos: this.scroll.positionAt(d.time / rate)
      }));
      this.barlines = buildBarlines(chart2.timing, this.songEndMs, this.scroll, rate);
      this.windows = first.windows;
      this.visibleAhead = options.scrollMs ?? 600;
      this.visibleBehind = this.visibleAhead * 0.3;
      for (const n of this.notes) n.placeOn(this.scroll);
      this.notePositions = this.notes.map((n) => n.headPos);
      this.noteTimes = this.notes.map((n) => n.time);
      this.columnNoteTimes = Array.from({ length: this.keyCount }, () => []);
      for (const n of this.notes) this.columnNoteTimes[n.column].push(n.time);
      const context = {
        notes: this.notes,
        inputs: [],
        keyCount: this.keyCount,
        mods,
        // the windows without EZ/HR: what the bot blames is mod-independent
        // ponytail: a course's first map's OD for all of it; per-map once the bot reads notes' maps
        windows: maniaWindows(chart2.od, options.divine),
        scroll: this.scroll,
        speedChanges: this.scroll.speedChanges,
        visibleNotes: (t) => this.visibleNotesAt(t),
        visibleRange: (t) => this.visibleRange(t),
        npsAt: (t, d, k) => this.npsAt(t, d, k),
        recentNotes: (t, d, k) => this.recentNotes(t, d, k),
        recentRange: (t, d) => this.recentRange(t, d)
      };
      this.events = bot.generateEvents(context);
      this.headHits = this.events.filter((e) => !e.tail && !e.ignore).map((e) => ({
        time: e.time,
        note: e.note
      }));
      this.hitTimes = this.headHits.map((h) => h.time);
      this.schedule = this.events.map((event) => this.toScheduled(event));
      this.schedule.sort((a, b) => a.time - b.time);
    }
    /** Place an input on the resolution timeline (see the schedule build above). */
    toScheduled(event) {
      const windows = this.parts[event.note.segment].windows;
      const deadline = (event.tail ? event.note.endTime : event.note.time) + windows[JUDGEMENT.MISS];
      const timedOut = event.ignore || event.time > deadline;
      return {
        time: timedOut ? deadline : event.time,
        event,
        timedOut
      };
    }
    /**
     * Fold streamed replay inputs into a play already in progress. Online plays
     * receive the server's offsets a few seconds at a time (anti-cheat: the client
     * never knows the whole outcome up front), so events arrive after construction.
     * Every streamed input lands ahead of the live clock, so only the unresolved
     * tail of the schedule is re-sorted - anything already judged is untouched, and
     * the score stays identical to the all-at-once replay.
     */
    appendReplay(events) {
      if (!events.length) return;
      for (const event of events) {
        this.events.push(event);
        this.schedule.push(this.toScheduled(event));
        if (!event.tail && !event.ignore) {
          this.headHits.push({
            time: event.time,
            note: event.note
          });
          this.hitTimes.push(event.time);
        }
      }
      const tail = this.schedule.slice(this.schedPtr);
      tail.sort((a, b) => a.time - b.time);
      for (let i = 0; i < tail.length; i++) this.schedule[this.schedPtr + i] = tail[i];
      this.headHits.sort((a, b) => a.time - b.time);
      this.hitTimes.sort((a, b) => a - b);
    }
    /**
     * The notes on screen at song time `t`, accounting for speed changes: a note
     * is visible when its scroll distance from the judgement line falls within
     * the approach window. Uses binary search over precomputed positions.
     */
    visibleNotesAt(t) {
      const [lo, hi] = this.visibleRange(t);
      return this.notes.slice(lo, hi);
    }
    /** `[lo, hi)` index range into `notes` of the notes visible at song time `t`. */
    visibleRange(t) {
      const pos = this.scroll.positionAt(t);
      const lo = lowerBound(this.notePositions, pos - this.visibleBehind);
      const hi = lowerBound(this.notePositions, pos + this.visibleAhead);
      return [lo, hi];
    }
    /**
     * Average notes per second at a given time in a given window
     */
    npsAt(time, duration = 1e3, column) {
      if (time < this.notePositions[0] + duration) {
        duration = Math.max(1e3, time - this.notePositions[0]);
      }
      const times = column === void 0 ? this.noteTimes : this.columnNoteTimes[column] ?? EMPTY_TIMES;
      const during = lowerBound(times, time);
      const before = lowerBound(times, time - duration);
      return Math.round((during - before) / (duration / 1e3) * 10) / 10;
    }
    /**
     * The notes whose head falls in `[time - duration, time)`, ascending by time,
     * optionally filtered to a single column. The counting counterpart of `npsAt`
     * - use it when a skill needs the actual recent notes (e.g. their spacing)
     * rather than just a rate.
     */
    recentNotes(time, duration = 1e3, column) {
      const [lo, hi] = this.recentRange(time, duration);
      const slice = this.notes.slice(lo, hi);
      return column === void 0 ? slice : slice.filter((n) => n.column === column);
    }
    /** `[lo, hi)` index range into `notes` whose head lies in `[time - duration, time)`. */
    recentRange(time, duration = 1e3) {
      const lo = lowerBound(this.noteTimes, time - duration);
      const hi = lowerBound(this.noteTimes, time);
      return [lo, hi];
    }
    /** Advance the simulation to song time `nowMs`, resolving every judgement that
     *  has come due in chronological order. */
    update(nowMs) {
      this.lastTime = nowMs;
      while (this.schedPtr < this.schedule.length && this.schedule[this.schedPtr].time <= nowMs) {
        if (this.score.failed && !this.playOn) break;
        const { event, timedOut } = this.schedule[this.schedPtr++];
        if (timedOut) this.applyMiss(event);
        else this.applyEvent(event);
      }
    }
    now() {
      return this.lastTime;
    }
    /**
     * Move the play to song time `t`. Forward of the current position this is just
     * `update`; seeking backward rewinds all note and score state to the start and
     * replays up to `t`, so notes that had already been judged become un-judged
     * (and visible) again. Used by the debug transport.
     */
    seek(t) {
      if (t < this.lastTime) this.reset();
      this.update(t);
    }
    /** Rewind every note/score/judgement back to the pre-play state. */
    reset() {
      this.schedPtr = 0;
      this.lastTime = 0;
      this.hits.length = 0;
      this.timings.length = 0;
      this.lastFlash = void 0;
      this.columnFlash.fill(-Infinity);
      this.holdStart.fill(-Infinity);
      this.holdEnd.fill(-Infinity);
      this.score.reset();
      for (const n of this.notes) {
        n.headJudged = false;
        n.tailJudged = false;
        n.holding = false;
        n.tailMissedAt = void 0;
        n.headOffset = void 0;
      }
    }
    /**
     * Per-input replay offsets (signed ms), one entry per press/release the bot
     * produced, so an online client can reproduce the exact judgement the server
     * computed. `offset === null` marks an ignored input (an intentional miss).
     * Judgement is pure given `(offset, windows)`, so replaying these yields an
     * identical score.
     */
    replayOffsets() {
      return this.events.map((e) => ({
        id: e.note.getId(),
        ...e.tail ? { tail: true } : {},
        ...!e.ignore ? { offset: e.time - (e.tail ? e.note.endTime : e.note.time) } : {}
      }));
    }
    applyEvent(ev) {
      const note = ev.note;
      if (!ev.tail) {
        if (note.headJudged) return;
        note.headJudged = true;
        const offset = ev.time - note.time;
        if (note.hold) {
          note.holding = !ev.ignore;
          if (note.holding) {
            this.holdStart[ev.column] = ev.time;
            note.headOffset = offset;
            this.timings.push(offset);
          }
          return;
        }
        const j = ev.ignore ? JUDGEMENT.MISS : judge(Math.abs(offset), this.parts[note.segment].windows);
        this.timings.push(offset);
        this.registerHit(j, note, ev.time, note.time, offset);
      } else {
        if (note.tailJudged) return;
        note.tailJudged = true;
        if (note.holding) this.holdEnd[ev.column] = ev.time;
        note.holding = false;
        const j = this.judgeTail(note, ev);
        if (j === JUDGEMENT.MISS) note.tailMissedAt = Math.min(Math.max(ev.time, note.time), note.endTime);
        if (note.headOffset !== void 0) this.timings.push(ev.time - note.endTime);
        this.registerHit(
          j,
          note,
          ev.time,
          note.endTime,
          j === JUDGEMENT.MISS ? null : this.combinedOffset(note, ev, j)
        );
      }
    }
    /** The single osu!mania judgement for a long note, combining the press error
     *  recorded at its head with this release. A hold misses outright when its head
     *  was never caught, or when the key leaves the tail's window - released before
     *  the early MEH window opens (a body drop) or after the late OK window closes
     *  (a too-late release; late MEH is impossible). */
    judgeTail(note, ev) {
      if (ev.ignore || note.headOffset === void 0) return JUDGEMENT.MISS;
      const release = ev.time - note.endTime;
      const { windows } = this.parts[note.segment];
      if (release > windows[JUDGEMENT.GOOD] || release < -windows[JUDGEMENT.BAD])
        return JUDGEMENT.MISS;
      return judgeHold(Math.abs(note.headOffset), Math.abs(release), windows);
    }
    /**
     * The signed offset to plot for a judged (non-miss) long note on the hit-error
     * bar / deviance graph. A hold is graded on its combined error `|head| + |tail|`
     * against windows scaled up to ~2.4× the single-tap ones, so that raw magnitude
     * plotted on tap-window bands would land a MARVELOUS out in the GREAT/BAD zone.
     * Instead the combined error is remapped into the tap-window band of its own
     * judgement (so the dot sits with its colour) and signed by the larger of the
     * two errors, so it still leans early/late toward the dominant mistake.
     */
    combinedOffset(note, ev, j) {
      const head = note.headOffset;
      const release = ev.time - note.endTime;
      const dir = Math.abs(head) >= Math.abs(release) ? Math.sign(head) : Math.sign(release);
      const combined = Math.abs(head) + Math.abs(release);
      const w = this.parts[note.segment].windows;
      const edges = holdTiers(w).map((t) => ({
        judgement: t.judgement,
        tap: w[t.judgement],
        combined: t.combined
      })).concat({
        judgement: JUDGEMENT.BAD,
        tap: w[JUDGEMENT.BAD],
        combined: w[JUDGEMENT.MISS] + w[JUDGEMENT.BAD]
      });
      const k = edges.findIndex((e) => e.judgement === j);
      const tLo = k === 0 ? 0 : edges[k - 1].tap;
      const cLo = k === 0 ? 0 : edges[k - 1].combined;
      const span = edges[k].combined - cLo;
      const frac = span > 0 ? Math.min(1, Math.max(0, (combined - cLo) / span)) : 0;
      return dir * (tLo + frac * (edges[k].tap - tLo));
    }
    /** Resolve an input that was never hit in time as a MISS (its hit window fully
     *  elapsed). Mirrors `applyEvent` but always registers a MISS with no offset. */
    applyMiss(ev) {
      const note = ev.note;
      if (!ev.tail) {
        if (note.headJudged) return;
        note.headJudged = true;
        if (!note.hold) this.registerHit(JUDGEMENT.MISS, note, note.time, note.time, null);
      } else {
        if (note.tailJudged) return;
        note.tailJudged = true;
        if (note.holding) this.holdEnd[note.column] = ev.time;
        note.holding = false;
        this.registerHit(JUDGEMENT.MISS, note, note.endTime, note.endTime, null);
      }
    }
    registerHit(j, note, hitTime, noteTime, offset) {
      this.score.add(j, this.parts[note.segment].rules);
      this.lastFlash = {
        judgement: j,
        time: hitTime
      };
      if (j !== JUDGEMENT.MISS) this.columnFlash[note.column] = hitTime;
      this.hits.push({
        time: noteTime,
        offset,
        judgement: j,
        hp: this.score.hp
      });
    }
    /** true once the play is over - either HP hit 0 (failed) or every note has
     *  been fully resolved. */
    get finished() {
      return this.score.failed && !this.playOn || this.schedPtr >= this.schedule.length && this.allJudged();
    }
    allJudged() {
      for (const n of this.notes) {
        if (!n.headJudged) return false;
        if (n.hold && !n.tailJudged) return false;
      }
      return true;
    }
    /** Unstable rate of this play: 10× the standard deviation over every landed
     *  press and release, each long note's head and tail counted separately. */
    unstableRate() {
      return urOf(this.timings);
    }
  };
  function urOf(offs) {
    if (offs.length < 2) return 0;
    const mean = offs.reduce((a, b) => a + b, 0) / offs.length;
    const variance = offs.reduce((a, b) => a + (b - mean) ** 2, 0) / offs.length;
    return Math.sqrt(variance) * 10;
  }
  var EMPTY_TIMES = [];
  function lowerBound(arr, target) {
    let lo = 0;
    let hi = arr.length;
    while (lo < hi) {
      const mid = lo + hi >> 1;
      if (arr[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  // latest/packages/shared/src/big.ts
  var PLAIN_MAX = 1e300;
  var PLAIN_EXP = 300;
  var TOP_EXP = 9e15;
  var SAFE = 2 ** 53;
  var TEXT = /^-?\d+(\.\d+)?(e[+-]?\d+)?$/;
  function partsOf(n) {
    if (n === 0) return [0, 0];
    const [m, e] = n.toExponential().split("e");
    return [Number(m), Number(e)];
  }
  var Big = class _Big {
    constructor(plain, m = 0, e = 0) {
      this.plain = plain;
      this.m = m;
      this.e = e;
    }
    plain;
    m;
    e;
    static from(v) {
      if (v instanceof _Big) return v;
      return typeof v === "number" ? _Big.ofNumber(v) : _Big.parse(v);
    }
    /** m × 10^e, any m. */
    static normal(m, e) {
      if (!Number.isFinite(m)) throw new RangeError(`Big: ${m}`);
      if (m === 0) return ZERO;
      while (Math.abs(m) >= 10) {
        m /= 10;
        e++;
      }
      while (Math.abs(m) < 1) {
        m *= 10;
        e--;
      }
      if (e < PLAIN_EXP) return _Big.ofNumber(Number(`${m}e${e}`));
      if (e > TOP_EXP) throw new RangeError(`Big: past 1e${TOP_EXP}`);
      return new _Big(void 0, m, e);
    }
    static ofNumber(n) {
      if (!Number.isFinite(n)) throw new RangeError(`Big: ${n}`);
      if (Math.abs(n) < PLAIN_MAX) return new _Big(n);
      const [m, e] = partsOf(n);
      return new _Big(void 0, m, e);
    }
    static parse(s) {
      if (!TEXT.test(s)) throw new RangeError(`Big: malformed "${s}"`);
      const n = Number(s);
      if (Number.isFinite(n)) return _Big.ofNumber(n);
      const [ms, es = "0"] = s.split("e");
      const [m, e] = partsOf(Number(ms));
      return _Big.normal(m, e + Number(es));
    }
    static addParts([m1, e1], [m2, e2]) {
      if (m1 === 0) return _Big.normal(m2, e2);
      if (e2 > e1) return _Big.addParts([m2, e2], [m1, e1]);
      if (m2 === 0 || e1 - e2 > 17) return _Big.normal(m1, e1);
      return _Big.normal(m1 + m2 / 10 ** (e1 - e2), e1);
    }
    parts() {
      return this.plain === void 0 ? [this.m, this.e] : partsOf(this.plain);
    }
    op(o, plain, parts) {
      const b = _Big.from(o);
      if (this.plain !== void 0 && b.plain !== void 0) {
        const r = plain(this.plain, b.plain);
        if (Number.isFinite(r)) return _Big.ofNumber(r);
      }
      return parts(this.parts(), b.parts());
    }
    add(o) {
      return this.op(o, (a, b) => a + b, _Big.addParts);
    }
    sub(o) {
      return this.op(o, (a, b) => a - b, (a, [m, e]) => _Big.addParts(a, [-m, e]));
    }
    mul(o) {
      return this.op(o, (a, b) => a * b, ([m1, e1], [m2, e2]) => _Big.normal(m1 * m2, e1 + e2));
    }
    div(o) {
      return this.op(o, (a, b) => a / b, ([m1, e1], [m2, e2]) => _Big.normal(m1 / m2, e1 - e2));
    }
    pow(n) {
      if (this.plain !== void 0) {
        const r = this.plain ** n;
        if (Number.isFinite(r)) return _Big.ofNumber(r);
        if (Number.isNaN(r) || this.plain === 0) throw new RangeError(`Big: ${this.plain} ** ${n}`);
      }
      const [m, e] = this.parts();
      if (m < 0 && !Number.isInteger(n)) throw new RangeError(`Big: negative ** ${n}`);
      const l = n * (e + Math.log10(Math.abs(m)));
      const le = Math.floor(l);
      return _Big.normal((m < 0 && n % 2 !== 0 ? -1 : 1) * 10 ** (l - le), le);
    }
    floor() {
      return this.plain === void 0 ? this : new _Big(Math.floor(this.plain));
    }
    ceil() {
      return this.plain === void 0 ? this : new _Big(Math.ceil(this.plain));
    }
    /** Math.round's: an integer stays as it is. */
    round() {
      return this.plain === void 0 ? this : new _Big(Math.round(this.plain));
    }
    abs() {
      if (this.plain === void 0) return new _Big(void 0, Math.abs(this.m), this.e);
      return new _Big(Math.abs(this.plain));
    }
    cmp(o) {
      const b = _Big.from(o);
      if (this.plain !== void 0 && b.plain !== void 0)
        return this.plain < b.plain ? -1 : this.plain > b.plain ? 1 : 0;
      const [m1, e1] = this.parts();
      const [m2, e2] = b.parts();
      const s1 = Math.sign(m1);
      const s2 = Math.sign(m2);
      if (s1 !== s2) return s1 < s2 ? -1 : 1;
      if (e1 !== e2) return e1 < e2 ? -s1 : s1;
      return m1 < m2 ? -1 : m1 > m2 ? 1 : 0;
    }
    lt(o) {
      return this.cmp(o) < 0;
    }
    lte(o) {
      return this.cmp(o) <= 0;
    }
    gt(o) {
      return this.cmp(o) > 0;
    }
    gte(o) {
      return this.cmp(o) >= 0;
    }
    eq(o) {
      return this.cmp(o) === 0;
    }
    max(o) {
      return this.gte(o) ? this : _Big.from(o);
    }
    min(o) {
      return this.lte(o) ? this : _Big.from(o);
    }
    log10() {
      return this.plain === void 0 ? this.e + Math.log10(this.m) : Math.log10(this.plain);
    }
    /** Infinity above 1.8e308. */
    toNumber() {
      return this.plain ?? Number(`${this.m}e${this.e}`);
    }
    isZero() {
      return this.plain === 0;
    }
    toJSON() {
      return toJson(this);
    }
    valueOf() {
      throw new RangeError("Big: compare with .lt/.gt/.eq, not operators");
    }
    toString() {
      return toText(this);
    }
  };
  var ZERO = Big.from(0);
  var ONE = Big.from(1);
  function toText(b) {
    return b.plain === void 0 ? `${b.m}e${b.e}` : String(b.plain).replace("e+", "e");
  }
  function toJson(b) {
    return b.plain !== void 0 && Math.abs(b.plain) < SAFE ? b.plain : toText(b);
  }

  // latest/packages/shared/src/xpGain.ts
  var scaleXp = (raw, multipliers) => {
    const out = {};
    for (const skill of Object.keys(raw)) {
      out[skill] = multipliers(skill).mul(raw[skill]).floor();
    }
    return out;
  };

  // latest/packages/shared/src/helpers/synced.ts
  var Synced = class {
    constructor(v) {
      this.v = v;
      this.callbacks = /* @__PURE__ */ new Set();
    }
    get() {
      return this.v;
    }
    set(v) {
      const prev = this.v;
      this.v = v;
      if (prev !== v) for (const cb of this.callbacks) cb(v, prev);
    }
    sync(cb) {
      this.callbacks.add(cb);
      cb(this.v);
      return () => this.callbacks.delete(cb);
    }
    forceSync(cb) {
      return this.sync(cb);
    }
    desync(cb) {
      this.callbacks.delete(cb);
    }
  };

  // latest/packages/shared/src/math/cubic_bezier.ts
  var cubic_bezier = (x0, y0, x1, y1) => {
    if (!(x0 >= 0 && x0 <= 1 && x1 >= 0 && x1 <= 1)) {
      throw new Error(`CubicBezier x1 & x2 values must be { 0 < x < 1 }, got { x1 : ${x0}, x2: ${x1} }`);
    }
    const ax = 1 - (x1 = 3 * (x1 - x0) - (x0 *= 3)) - x0;
    const ay = 1 - (y1 = 3 * (y1 - y0) - (y0 *= 3)) - y0;
    let i = 0;
    let r = 0;
    let s = 0;
    let d = 0;
    let x = 0;
    return (t) => {
      if (t < 0) return 0;
      if (t > 1) return 1;
      for (r = t, i = 0; 32 > i; i++) {
        if (1e-5 > Math.abs(x = r * (r * (r * ax + x1) + x0) - t)) {
          return r * (r * (r * ay + y1) + y0);
        } else if (1e-5 > Math.abs(d = r * (r * ax * 3 + x1 * 2) + x0)) {
          break;
        } else {
          r -= x / d;
        }
      }
      if ((s = 0) > (r = t)) return 0;
      else if ((d = 1) < r) return 1;
      for (i = 0; d > s && i < 64; i++) {
        if (1e-5 > Math.abs((x = r * (r * (r * ax + x1) + x0)) - t)) break;
        if (t > x) s = r;
        else d = r;
        r = 0.5 * (d - s) + s;
      }
      return r * (r * (r * ay + y1) + y0);
    };
  };
  var cubic_bezier_default = cubic_bezier;

  // latest/packages/shared/src/xp.ts
  var progressionCurve = cubic_bezier_default(0.1, 0.4, 0.95, 0);
  var lateProgressionCurve = cubic_bezier_default(0.5, 0, 1, 0.4);
  var LATE_LEVEL_XP = 1e7;
  var TIER = 10;
  var TIER_STEP = 1.25;
  var lateLevelXp = (level) => {
    if (level < 100) return 0;
    const steps = level - 99;
    return steps * (steps + 1) / 2 * LATE_LEVEL_XP * TIER_STEP ** Math.floor((level - 100) / TIER);
  };
  var earlyXpForLevel = (level) => 100 + progressionCurve(level / 100) * 9900 + lateProgressionCurve((level - 60) / 40) * 9e4 + lateLevelXp(level);
  var LATE_BASE = 1e5;
  var STEP = Big.from(TIER_STEP);
  var LOG_STEP = Math.log10(TIER_STEP);
  var tierOf = (level) => Math.floor((level - 100) / TIER);
  var triangle = (s) => s * (s + 1) / 2;
  var xpForLevel = (level) => {
    if (level < 100) return Big.from(earlyXpForLevel(level));
    return STEP.pow(tierOf(level)).mul(triangle(level - 99) * LATE_LEVEL_XP).add(LATE_BASE);
  };
  var CUMULATIVE = [0];
  for (let i = 0; i < 100; i++) CUMULATIVE.push(CUMULATIVE[i] + earlyXpForLevel(i));
  var Q = (k) => 2e3 * k * k - 17600 * k + 78880;
  var xpToLevel = (level) => {
    const top = Math.ceil(level);
    if (top <= 100) return Big.from(CUMULATIVE[Math.max(0, top)]);
    const n = tierOf(top);
    let partial = 0;
    for (let j = 1; j <= top - 100 - TIER * n; j++) partial += triangle(TIER * n + j);
    return STEP.pow(n).mul(Q(n) + partial).sub(Q(0)).mul(LATE_LEVEL_XP).add(CUMULATIVE[100] + LATE_BASE * (top - 100));
  };
  var heldTotal = (level, xp) => xpToLevel(level).add(xp);
  var costsMore = (level, total) => {
    const tier = tierOf(level) * LOG_STEP;
    const log = total.log10();
    if (tier > log) return true;
    if (level > 100 && tier + 3 * Math.log10(level) + Math.log10(2e7) < log) return false;
    return xpToLevel(level).gt(total);
  };
  var xpGivesLevel = (xp) => {
    const total = Big.from(xp);
    let lo = 0;
    let hi = 128;
    while (!costsMore(hi, total)) {
      lo = hi;
      hi *= 2;
    }
    for (; ; ) {
      const mid = Math.floor((lo + hi) / 2);
      if (mid === lo || mid === hi) break;
      if (costsMore(mid, total)) hi = mid;
      else lo = mid;
    }
    return {
      level: lo,
      xp: total.sub(xpToLevel(lo))
    };
  };
  var settle = (level, xp, steps) => {
    for (let i = 0; i < steps && level + 1 !== level && xp.gt(xpForLevel(level)); i++) {
      xp = xp.sub(xpForLevel(level));
      level++;
    }
    return {
      level,
      xp
    };
  };
  var gainLevels = (level, xp, gained) => {
    let at = settle(level, Big.from(xp).add(gained), Math.max(0, 100 - level));
    if (at.xp.gt(xpForLevel(at.level))) {
      const total = heldTotal(at.level, at.xp);
      const jump = Math.max(at.level, xpGivesLevel(total).level - 1);
      at = settle(jump, total.sub(xpToLevel(jump)), 2);
    }
    return {
      ...at,
      levels: at.level - level
    };
  };
  var levelProgress = (level, xp) => Math.min(1, Math.max(0, Big.from(xp).div(xpForLevel(level)).toNumber()));
  var effectiveLevelOf = (level, xp, prestige = 0) => level + levelProgress(level, xp) + prestige;
  var playLevelOf = (level, xp, lifetimeXp, prestige = 0) => {
    const lifetime = xpGivesLevel(lifetimeXp);
    return Math.max(
      level + levelProgress(level, xp),
      lifetime.level + levelProgress(lifetime.level, lifetime.xp)
    ) + prestige;
  };

  // latest/packages/shared/src/upgrades.ts
  var UPGRADE_XP_BONUS = 0.1;
  var PRESTIGE_XP_BONUS = 0.1;
  var OVERDRIVE_EXPONENT = Math.log10(2);
  var OVERDRIVE_SCALE = 2.5;
  var overdriveMultiplier = (overdrive) => {
    const od = Big.from(overdrive);
    return ONE.max(od.min(od.pow(OVERDRIVE_EXPONENT).mul(OVERDRIVE_SCALE)));
  };
  var upgradeXPMultiplier = (upgrades, overdrive) => overdriveMultiplier(overdrive).mul(UPGRADE_XP_BONUS * upgrades).add(1);
  var prestigeXPMultiplier = (prestige) => Big.from(1 + PRESTIGE_XP_BONUS).pow(prestige);
  var skillXPMultiplier = (upgrades, overdrive, prestige) => upgradeXPMultiplier(upgrades, overdrive).mul(prestigeXPMultiplier(prestige));

  // latest/packages/shared/src/rulesets/skillState.ts
  var SkillState = class {
    constructor(name, def = 0) {
      this.name = name;
      if (def !== 0) this.level.set(def);
    }
    name;
    level = new Synced(0);
    xp = new Synced(ZERO);
    upgrades = new Synced(0);
    overdrive = new Synced(ZERO);
    prestige = new Synced(0);
    /** Everything the skill ever earned, prestige or not: what it plays at follows it. */
    lifetimeXp = new Synced(ZERO);
    static xpForLevel(level) {
      return xpForLevel(level);
    }
    xpMultiplier() {
      return skillXPMultiplier(
        this.upgrades.get(),
        this.overdrive.get(),
        this.prestige.get()
      );
    }
    /** The progress the upgrade and prestige math reads. */
    state() {
      return {
        level: this.level.get(),
        xp: this.xp.get(),
        upgrades: this.upgrades.get(),
        overdrive: this.overdrive.get(),
        prestige: this.prestige.get()
      };
    }
    /** Write back what that math returned. */
    apply(next) {
      void this.level.set(next.level);
      void this.xp.set(next.xp);
      void this.upgrades.set(next.upgrades);
      void this.overdrive.set(next.overdrive);
      void this.prestige.set(next.prestige);
    }
    /** Effective level: what the player earned, how far into the next level they
     *  are, and what prestige granted. The same number the player is shown. */
    effectiveLevel() {
      return effectiveLevelOf(this.level.get(), this.xp.get(), this.prestige.get());
    }
    /** The level the skill plays at in the sim: see {@link playLevelOf}. */
    playLevel() {
      return playLevelOf(this.level.get(), this.xp.get(), this.lifetimeXp.get(), this.prestige.get());
    }
    /** Take on `from`'s whole progression. */
    copy(from) {
      this.apply(from.state());
      void this.lifetimeXp.set(from.lifetimeXp.get());
    }
    /** Earn `xp`: the levels it crossed. */
    gainXP(xp) {
      const gained = Big.from(xp);
      void this.lifetimeXp.set(this.lifetimeXp.get().add(gained));
      const next = gainLevels(this.level.get(), this.xp.get(), gained);
      void this.xp.set(next.xp);
      void this.level.set(next.level);
      return next.levels;
    }
  };

  // latest/packages/shared/src/math/gaussian.ts
  var gaussian = (sigma, centerFactor = 1) => {
    return (Math.random() + Math.random() + Math.random() - 1.5) / (1.5 * centerFactor) * sigma;
  };
  var gaussian_default = gaussian;

  // latest/packages/shared/src/math/normalize.ts
  var normalize = (n, range) => clamp_default((clamp_default(n, range[0], range[1]) - range[0]) / (range[1] - range[0]), 0, 1);
  var smoothNormalize = (n, range, smoothness = 1) => cubic_bezier_default(
    0.25 + 0.25 * smoothness,
    0.25 - 0.25 * smoothness,
    0.75 - 0.25 * smoothness,
    0.75 + 0.25 * smoothness
  )(normalize(n, range));
  var normalize_default = normalize;

  // latest/packages/shared/src/math/transpose.ts
  var transpose = (n, range, target) => target[0] + normalize_default(n, range) * (target[1] - target[0]);
  var transpose_default = transpose;

  // latest/packages/shared/src/rulesets/mania/4k/skills.ts
  var Skills = [
    "accuracy",
    "speed",
    "stamina",
    "jackspeed",
    "coordination",
    "release",
    "reading",
    "consistency",
    "concentration",
    "speedjam",
    "memory"
  ];
  var SKILL = mapped(Skills);
  var PRESSURE_SKILLS = /* @__PURE__ */ new Set([
    SKILL.speed,
    SKILL.stamina,
    SKILL.jackspeed,
    SKILL.coordination,
    SKILL.reading,
    SKILL.speedjam
  ]);
  var PHYSICAL_SKILLS = [
    SKILL.speed,
    SKILL.stamina,
    SKILL.jackspeed,
    SKILL.coordination
  ];
  var MINDBLOCK_EXEMPT = /* @__PURE__ */ new Set([
    ...PHYSICAL_SKILLS,
    SKILL.memory
  ]);
  var MINDBLOCK_SKILLS = Skills.filter((s) => !MINDBLOCK_EXEMPT.has(s));

  // latest/packages/shared/src/rulesets/mania/4k/modXp.ts
  var HR_ACCURACY_XP = 1.1;
  var modXpMultipliers = (mods) => {
    const multipliers = evenModXp(Skills, mods);
    if (mods.includes("HR")) multipliers[SKILL.accuracy] *= HR_ACCURACY_XP;
    return multipliers;
  };

  // latest/packages/shared/src/rulesets/mania/4k/profiler.ts
  var enabled = false;
  var totalMs = /* @__PURE__ */ new Map();
  var calls = /* @__PURE__ */ new Map();
  var skillProfiler = {
    get enabled() {
      return enabled;
    },
    enable() {
      enabled = true;
    },
    disable() {
      enabled = false;
    },
    reset() {
      totalMs.clear();
      calls.clear();
    },
    /** Record one `analyze` call's duration. Only called when enabled. */
    add(skill, ms) {
      totalMs.set(skill, (totalMs.get(skill) ?? 0) + ms);
      calls.set(skill, (calls.get(skill) ?? 0) + 1);
    },
    /** Per-skill totals, slowest first. */
    snapshot() {
      return [...totalMs.entries()].map(([skill, ms]) => ({
        skill,
        totalMs: ms,
        calls: calls.get(skill) ?? 0
      })).sort((a, b) => b.totalMs - a.totalMs);
    }
  };

  // latest/packages/shared/src/rulesets/mania/4k/bots/character.ts
  var newStrain = () => ({
    jackspeed: [],
    accuracy: [],
    concentration: [],
    reading: [],
    consistency: [],
    speed: [],
    coordination: [],
    stamina: [],
    memory: [],
    release: [],
    speedjam: []
  });
  function computeStrainOffset(s) {
    if (s.miss) return Infinity;
    const gauss = gaussian_default(s.strain ?? 0, s.centerFactor);
    const error = s.min * (gauss >= 0 ? 1 : -1) + gauss * s.max + (s.bias ?? 0);
    switch (s.type) {
      case "both":
        return error;
      case "negative":
        return -Math.abs(error);
      case "positive":
        return +Math.abs(error);
    }
    return Math.abs(error) * (Math.random() >= s.type ? -1 : 1);
  }
  function computeReleaseStrainOffset(s) {
    if (s.miss) return Infinity;
    const gauss = gaussian_default(s.release ?? 0, s.centerFactor);
    const error = s.min * (gauss >= 0 ? 1 : -1) + gauss * s.max + (s.bias ?? 0);
    switch (s.type) {
      case "both":
        return error;
      case "negative":
        return -Math.abs(error);
      case "positive":
        return +Math.abs(error);
    }
    return Math.abs(error) * (Math.random() >= s.type ? -1 : 1);
  }
  var generalBasedScoreFactor = (skillLevel, score) => {
    return transpose_default(score.accuracy, [
      transpose_default(skillLevel, [0, 100], [0.7, 0.95]),
      transpose_default(skillLevel, [0, 100], [0.9, 1.05])
    ], [0, 1.5]);
  };
  var hardAccBasedScoreFactor = (skillLevel, score) => {
    return transpose_default(score.accuracy, [
      transpose_default(skillLevel, [0, 60], [0.7, 0.93]),
      transpose_default(skillLevel, [40, 100], [0.98, 1.02])
    ], [0, 1.5]);
  };
  var accBasedScoreFactor = (skillLevel, score) => {
    return transpose_default(score.accuracy, [
      transpose_default(skillLevel, [0, 50], [0.7, 0.95]),
      transpose_default(skillLevel, [30, 100], [1, 1.05])
    ], [0, 1.5]);
  };
  var highAccBasedScoreFactor = (skillLevel, score) => {
    return transpose_default(score.accuracy, [
      transpose_default(skillLevel, [0, 75], [0.7, 0.995]),
      transpose_default(skillLevel, [50, 100], [1, 1.005])
    ], [0, 1.5]);
  };
  var speedBasedScoreFactor = (skillLevel, score) => {
    return transpose_default(score.accuracy, [
      transpose_default(skillLevel, [10, 100], [0.7, 0.9]),
      transpose_default(skillLevel, [10, 100], [1, 0.96])
    ], [0, 1.5]);
  };
  var levelFactorCB = cubic_bezier_default(0, 0.8, 0.4, 1);
  var xpFactorForLevel = (skillLevel) => {
    return 1 + (1 - levelFactorCB(clamp_default(skillLevel / 40, 0, 1))) * 2;
  };
  var xpFactorForScore = (skill, skillLevel, score) => {
    switch (skill) {
      case SKILL.reading:
        return generalBasedScoreFactor(skillLevel, score);
      case SKILL.accuracy:
        return highAccBasedScoreFactor(skillLevel, score);
      case SKILL.concentration:
      case SKILL.release:
        return accBasedScoreFactor(skillLevel, score);
      case SKILL.memory:
      case SKILL.speedjam:
        return hardAccBasedScoreFactor(skillLevel, score);
      case SKILL.consistency:
      case SKILL.coordination:
      case SKILL.speed:
      case SKILL.stamina:
      case SKILL.jackspeed:
      default:
        return speedBasedScoreFactor(skillLevel, score);
    }
  };
  var notesCB = cubic_bezier_default(0.62, 0.16, 0.5, 0.83);
  var highDensityBasedNotesFactor = (skillLevel, notes) => {
    const normalized = normalize_default(notes, [
      transpose_default(skillLevel, [0, 70], [0, 400]),
      transpose_default(skillLevel, [20, 100], [800, 1800])
    ]);
    return notesCB(normalized);
  };
  var mediumDensityBasedNotesFactor = (skillLevel, notes) => {
    const normalized = normalize_default(notes, [
      transpose_default(skillLevel, [0, 70], [0, 200]),
      transpose_default(skillLevel, [0, 100], [300, 1200])
    ]);
    return notesCB(normalized);
  };
  var lowDensityBasedNotesFactor = (skillLevel, notes) => {
    const normalized = normalize_default(notes, [
      transpose_default(skillLevel, [0, 70], [0, 20]),
      transpose_default(skillLevel, [0, 100], [50, 700])
    ]);
    return notesCB(normalized);
  };
  var xpFactorForNotes = (skill, skillLevel, notes) => {
    switch (skill) {
      case SKILL.accuracy:
      case SKILL.concentration:
      case SKILL.release:
      case SKILL.stamina:
      case SKILL.coordination:
        return highDensityBasedNotesFactor(skillLevel, notes);
      case SKILL.speed:
      case SKILL.speedjam:
      case SKILL.consistency:
        return mediumDensityBasedNotesFactor(skillLevel, notes);
      default:
        return lowDensityBasedNotesFactor(skillLevel, notes);
    }
  };
  var LENGTH_START = 12e4;
  var LENGTH_END = 3e5;
  var LENGTH_FACTOR = 3;
  var lengthCB = cubic_bezier_default(0.2, 0, 0.75, 0);
  var xpFactorForLength = (length) => {
    return 1 + lengthCB(clamp_default((length - LENGTH_START) / (LENGTH_END - LENGTH_START), 0, 1)) * (LENGTH_FACTOR - 1);
  };
  var CONSISTENCY_MISS_PENALTY = 0.5;
  var factorXP = (skill, noteXP, level, score, notes, nonAcc, length) => {
    const skillNotes = skill === SKILL.accuracy ? notes : nonAcc;
    if (skillNotes === 0) return 0;
    const factor = xpFactorForLevel(level) * xpFactorForScore(skill, level, score) * xpFactorForNotes(skill, level, skillNotes) * xpFactorForLength(length);
    return mapXP(noteXP / skillNotes * factor * 1e3);
  };
  var xpCB = cubic_bezier_default(0.96, -1.09, 0.27, 1.02);
  var mapXP = (noteXP) => {
    return noteXP + xpCB(normalize_default(noteXP, [0, 1e3])) * noteXP;
  };
  var CharacterBot = class extends Bot {
    constructor(skills) {
      super();
      this.skills = skills;
    }
    skills;
    /**
     * What each note has been possibly strained by
     */
    noteStrains = /* @__PURE__ */ new Map();
    /**
     * Remember by what each note has been strained, so we can apply character progression based on struggles
     */
    noteStrained = /* @__PURE__ */ new Map();
    /**
     * Remember by what each note has been strained, so we can apply character progression based on struggles
     */
    releaseStrained = /* @__PURE__ */ new Map();
    /**
     * Per-column strains
     */
    columnStrains = [];
    /**
     * Global strains
     */
    mapStrain = newStrain();
    /** the play's hit windows, from the context it analyzes */
    windows;
    generateEvents(context) {
      this.analyzeContext(context);
      return super.generateEvents(context);
    }
    analyzeContext(context) {
      this.columnStrains = [];
      this.windows = context.windows;
      for (const note of context.notes) {
        const arr = [];
        this.noteStrains.set(note.getId(), [note, arr]);
        const strain = this.columnStrains[note.column] ??= newStrain();
        for (const skill of this.skills) {
          const t0 = skillProfiler.enabled ? performance.now() : 0;
          const result = {
            ...skill.analyze(
              note,
              context,
              this.mapStrain,
              strain
            ),
            skill: skill.name
          };
          if (skillProfiler.enabled)
            skillProfiler.add(skill.name, performance.now() - t0);
          arr.push([
            result,
            computeStrainOffset(result),
            computeReleaseStrainOffset(result)
          ]);
        }
      }
    }
    pressOffset(note) {
      const strains = this.noteStrains.get(note.getId());
      if (!strains || !strains.length) return 0;
      const { offset, xpStrain } = this.resolveOffset(strains[1], 1);
      this.noteStrained.set(note.getId(), xpStrain);
      return offset;
    }
    releaseOffset(note) {
      const strains = this.noteStrains.get(note.getId());
      if (!strains || !strains.length) return 0;
      const { offset, xpStrain } = this.resolveOffset(strains[1], 2);
      this.releaseStrained.set(note.getId(), xpStrain);
      return offset;
    }
    /**
     * Combine the per-skill strain offsets into the final timing error. `i` selects
     * the press (1) or release (2) offset slot in each entry.
     *
     * The accuracy skill sets the baseline hit cloud. On top of it, the
     * stamina-intensive skills (speed, stamina, jackspeed) *compound their fatigue
     * onto that baseline*: when they show strain their error adds to accuracy's
     * (and a strain-miss drops the note), so being pushed past comfort degrades the
     * baseline rather than merely competing with it 50/50. When fresh they add
     * nothing. The remaining "technique" skills keep the worst-vs-accuracy pick.
     */
    resolveOffset(entries, i) {
      const acc = entries.find((r) => r[0].skill === "accuracy");
      const scan = this.scanEntries(entries, i, acc);
      if (scan.done) return scan.result;
      const { pureness, maxUnpure, lateFloor, floorStrain } = scan;
      let xpStrain = scan.worst[0];
      const worst = i === 1 && Math.random() > 0.5 ? acc : scan.worst;
      let offset = worst[i];
      if (i === 1 && pureness < 1 && worst === acc) {
        acc[0].strain += 2 * (1 - Math.max(0, pureness));
        const affected = computeStrainOffset(acc[0]);
        if (Math.abs(affected) > Math.abs(offset)) {
          offset = affected;
          if (Math.abs(offset) > this.windows[JUDGEMENT.PERFECT]) {
            xpStrain = maxUnpure;
          } else if (Math.abs(offset) > this.windows[JUDGEMENT.MARVELOUS]) {
            xpStrain = null;
          }
        }
      }
      if (i === 1 && floorStrain && offset < lateFloor) {
        offset = lateFloor;
        xpStrain = floorStrain;
      }
      return {
        offset,
        strain: worst[0],
        xpStrain
      };
    }
    /**
     * Single pass over the per-skill entries for {@link resolveOffset}. Returns a
     * finished result the moment a skill forces the outcome - a fumbled-hold release
     * (only on the release slot, `i === 2`) or a strain-miss that drops the note -
     * otherwise the folded accumulators: the worst-vs-accuracy offset pick, the
     * remaining purity budget, the most-impure skill, and the latest physical floor.
     */
    scanEntries(entries, i, acc) {
      let pureness = 1;
      let worst = acc;
      let maxUnpure = acc[0];
      let lateFloor = 0;
      let floorStrain;
      for (const r of entries) {
        const strain = r[0];
        if (i === 2 && strain.forcedRelease?.at !== void 0) {
          return {
            done: true,
            result: {
              offset: strain.forcedRelease.at - strain.note.getEndTime(),
              strain,
              xpStrain: strain
            }
          };
        }
        pureness -= strain.unpure ?? 0;
        if ((strain.unpure ?? 0) > (maxUnpure.unpure ?? 0)) {
          maxUnpure = strain;
        }
        if ((strain.lateFloor ?? 0) > lateFloor) {
          lateFloor = strain.lateFloor;
          floorStrain = strain;
        }
        if (strain.miss) return {
          done: true,
          result: {
            offset: r[i],
            strain,
            xpStrain: r[0]
          }
        };
        if (Math.abs(r[i]) > Math.abs(worst[i])) {
          worst = r;
        }
      }
      return {
        done: false,
        worst,
        pureness,
        maxUnpure,
        lateFloor,
        floorStrain
      };
    }
    /**
     * Per-skill strain at song time `t` - the value carried by the last analyzed
     * note at or before `t` - clamped to [0, 1] for gauge display (the strain HUD).
     * Skills that strain the release rather than the press report that instead.
     */
    strainsAt(t) {
      const out = {};
      for (const name of Object.keys(this.mapStrain)) {
        const series = this.mapStrain[name];
        let lo = 0;
        let hi = series.length;
        while (lo < hi) {
          const mid = lo + hi >> 1;
          if (series[mid].note.time <= t) lo = mid + 1;
          else hi = mid;
        }
        const s = lo > 0 ? series[lo - 1] : void 0;
        const raw = s ? Math.min(1, Math.max(0, s.strain, s.release ?? 0)) : 0;
        const base = Math.min(s?.baseline ?? 0, 0.99);
        out[name] = Math.max(0, (raw - base) / (1 - base));
      }
      return out;
    }
    xp;
    /** What the play's strain is worth before anything of the character's multiplies it. */
    raw = {};
    getSkillsXP(length, score) {
      if (this.xp) return this.xp;
      this.xp = this.skills.reduce((skills, skill) => {
        skills[skill.name] = 0;
        return skills;
      }, {});
      const strained = [
        ...this.noteStrained.entries(),
        ...this.releaseStrained.entries()
      ];
      const notes = strained.length;
      let nonAcc = 0;
      let pressure = 0;
      for (const [, strain] of strained) {
        if (strain !== null) {
          this.xp[strain.skill]++;
          if (PRESSURE_SKILLS.has(strain.skill)) pressure++;
        }
        if (strain?.skill !== SKILL.accuracy) nonAcc++;
      }
      this.xp[SKILL.consistency] = pressure * Math.pow(CONSISTENCY_MISS_PENALTY, score.MISS ?? 0) * 0.33;
      this.xp[SKILL.memory] = this.mapStrain.memory.reduce(
        (sum2, m) => sum2 + (m.memoryCredit ?? 0),
        0
      );
      for (const skill of this.skills) {
        const level = skill.level.get();
        this.raw[skill.name] = factorXP(
          skill.name,
          this.xp[skill.name],
          level,
          score,
          notes,
          nonAcc,
          length
        );
        this.xp[skill.name] = Math.floor(this.raw[skill.name]);
      }
      return this.xp;
    }
    /** {@link getSkillsXP} unfloored: the same for anyone at that level. */
    getRawXP(length, score) {
      this.getSkillsXP(length, score);
      return this.raw;
    }
    /** The share of the play's notes on which any skill in `thresholds` strained past its threshold, above its resting baseline. */
    strainedShare(thresholds) {
      const strained = /* @__PURE__ */ new Set();
      for (const [skill, threshold] of Object.entries(thresholds)) {
        for (const s of this.mapStrain[skill]) {
          const base = Math.min(s.baseline ?? 0, 0.99);
          if ((Math.max(s.strain, s.release ?? 0) - base) / (1 - base) > threshold) strained.add(s.note);
        }
      }
      return this.noteStrains.size ? strained.size / this.noteStrains.size : 0;
    }
    progression;
    applyProgression(length, score, xpMultiplier = 1, mods = [], perSkill = {}) {
      if (this.progression) return this.progression;
      const modded = modXpMultipliers(mods);
      const xp = scaleXp(this.getRawXP(length, score), (name) => this.skills.find((s) => s.name === name).xpMultiplier().mul(modded[name] * Math.max(1, xpMultiplier) * (perSkill[name] ?? 1)));
      this.progression = this.skills.map((skill) => {
        const gained = xp[skill.name];
        const fromLevel = skill.level.get();
        const fromXp = skill.xp.get();
        const levels = skill.gainXP(gained);
        return {
          skill: skill.name,
          gained,
          fromLevel,
          fromXp,
          toLevel: skill.level.get(),
          toXp: skill.xp.get(),
          levels
        };
      });
      return this.progression;
    }
  };

  // latest/packages/shared/src/rulesets/mania/4k/skills/levelCurve.ts
  var LEVEL_MAPPING = [
    // effective, skill        slope   what it costs
    [0, 0],
    [90, 90],
    //             1       a level is a level
    [110, 100],
    //             0.5     two levels per point
    [200, 120]
    //             0.222   four and a half levels per point
  ];
  var mapLevel = (level, mapping = LEVEL_MAPPING) => {
    if (level <= 0) return 0;
    for (let i = 1; i < mapping.length; i++) {
      const from = mapping[i - 1];
      const to = mapping[i];
      if (!from || !to) break;
      const [x0, y0] = from;
      const [x1, y1] = to;
      if (x1 === x0) continue;
      if (level <= x1 || i === mapping.length - 1)
        return y0 + (level - x0) * (y1 - y0) / (x1 - x0);
    }
    return level;
  };

  // latest/packages/shared/src/rulesets/mania/4k/skills/skill.ts
  var Skill = class extends SkillState {
    /** Subscribe to the mapped level the strain curves read. Skills use this
     *  instead of level.sync so prestige bonuses and the xp banked inside the
     *  current level reach their rates - a play gets better as it earns, not
     *  only when the level flips. */
    syncSkillLevel(apply) {
      const run = () => apply(mapLevel(this.effectiveLevel()));
      void this.level.sync(run);
      void this.xp.sync(run);
      void this.prestige.sync(run);
    }
  };

  // latest/packages/shared/src/rulesets/mania/4k/skills/accuracy.ts
  var MIN_BAD_MS = 6;
  var MAX_BAD_MS = 12;
  var MIN_MAX_BAD_MS = 80;
  var Accuracy = class _Accuracy extends Skill {
    static fn = cubic_bezier_default(1, 0.3, 0.9, 0.5);
    bad;
    minMs;
    maxMs;
    constructor(def = 0) {
      super(SKILL.accuracy, def);
      this.syncSkillLevel((level) => {
        const { bad, minMs, maxMs } = _Accuracy.computeForLevel(level);
        this.bad = bad;
        this.minMs = minMs;
        this.maxMs = maxMs;
      });
    }
    static computeForLevel(level) {
      const base = normalize_default(level, [0, 100]) / 2;
      const bonus = normalize_default(level, [100, 200]) / 2;
      const bad = this.fn(1 - base - bonus);
      return {
        bad,
        minMs: MIN_BAD_MS * bad * Math.max(1, MIN_BAD_MS * bad),
        maxMs: MAX_BAD_MS * bad * Math.max(1, MAX_BAD_MS * bad)
      };
    }
    analyze(note, _context, mapStrain, strain) {
      const currentStrain = {
        note,
        strain: this.bad,
        min: gaussian_default(this.minMs),
        max: MIN_MAX_BAD_MS + gaussian_default(this.maxMs),
        type: "both",
        centerFactor: 0.75
      };
      strain.accuracy.push(currentStrain);
      mapStrain.accuracy.push(currentStrain);
      return currentStrain;
    }
  };

  // latest/packages/shared/src/rulesets/mania/4k/skills/concentration.ts
  var Concentration = class _Concentration extends Skill {
    /** error scale (ms) both the wobble and the drift are expressed against */
    static MAX = 60;
    /** stability window per level for the variance wobble (ms) */
    static WOBBLE_MS_PER_LEVEL = 400;
    /** full early→late→early sway cycle, in ms of song time */
    static DRIFT_PERIOD_MS = 5e4;
    /** peak drift (ms) at level 0, before the level dampening */
    static DRIFT_AMOUNT = _Concentration.MAX * 0.4;
    /** how long concentration holds before the drift sets in, at level 0 (ms) */
    static DRIFT_HOLD_BASE_MS = 25e3;
    /** extra hold earned across levels 0..100 (ms) - ~2min of hold by level 90 */
    static DRIFT_HOLD_SPAN_MS = 14e4;
    /** once past the hold, how long the drift takes to ramp in to full (ms) */
    static DRIFT_RAMP_MS = 8e4;
    /** sigma scale of the variance wobble - dampens with level (the "focus") */
    wobbleFocus;
    /** peak ms of the early/late drift - dampens with level (the "phase") */
    driftFocus;
    /** song time (ms) at which the drift starts ramping in - grows with level (the "endurance") */
    driftHoldMs;
    /** one full wobble cycle in song time (ms) - stretches with level */
    wobblePeriodMs;
    constructor(def = 0) {
      super(SKILL.concentration, def);
      const wobbleCurve = cubic_bezier_default(0.3, 0.85, 0.5, 1);
      const driftCurve = cubic_bezier_default(0.3, 0.4, 0.6, 0.8);
      const wobbleSteadiness = (level) => wobbleCurve(Math.min(1, level / 100)) * 0.7 + wobbleCurve(Math.max(0, (level - 100) / 100)) * 0.3;
      const holdCurve = cubic_bezier_default(0.4, 0.3, 0.6, 0.7);
      this.syncSkillLevel((level) => {
        this.wobbleFocus = Math.max(0, 1 - wobbleSteadiness(level));
        this.driftFocus = Math.max(0, 1 - driftCurve(Math.min(1, level / 100)));
        this.driftHoldMs = _Concentration.DRIFT_HOLD_BASE_MS + _Concentration.DRIFT_HOLD_SPAN_MS * holdCurve(Math.min(1, level / 100));
        this.wobblePeriodMs = Math.max(1, level) * _Concentration.WOBBLE_MS_PER_LEVEL;
      });
    }
    analyze(note, _context, mapStrain, colStrain) {
      const wobblePhase = note.time / this.wobblePeriodMs;
      const driftPhase = note.time / _Concentration.DRIFT_PERIOD_MS * 2 * Math.PI;
      const rampEnd = this.driftHoldMs + _Concentration.DRIFT_RAMP_MS;
      const r = Math.min(1, Math.max(0, (note.time - this.driftHoldMs) / (rampEnd - this.driftHoldMs)));
      const endurance = r * r * (3 - 2 * r);
      const currentStrain = {
        note,
        // both the wobble and the drift are held off early in the map and ramp
        // in the longer it runs (endurance), and both dampen with level
        strain: Math.cos(wobblePhase) * this.wobbleFocus * endurance,
        min: 0,
        max: _Concentration.MAX,
        type: "both",
        // directional sway: early on the trough, late on the crest
        bias: Math.sin(driftPhase) * _Concentration.DRIFT_AMOUNT * this.driftFocus * endurance
      };
      colStrain.concentration.push(currentStrain);
      mapStrain.concentration.push(currentStrain);
      return currentStrain;
    }
  };

  // latest/packages/shared/src/math/lerp.ts
  var lerp = (start, end, t) => start + (end - start) * t;
  var lerp_default = lerp;

  // latest/packages/shared/src/rulesets/mania/4k/skills/consistency.ts
  var Consistency = class _Consistency extends Skill {
    static fn = cubic_bezier_default(0.67, 0.28, 0, 0.75);
    static fnMiss = cubic_bezier_default(1, 0.58, 1, 0.89);
    static fnPressure = cubic_bezier_default(1, 0.58, 1, 0.89);
    /** per-input choke probability at level 0; shrinks to ~nothing by ~110 */
    static BASE_CHOKE_CHANCE = 15e-4;
    /** choke probability floor at max level */
    static MIN_CHOKE_CHANCE = 5e-5;
    /** choke chance at the end of the prestige band (level 110 → 200) */
    static BONUS_CHOKE_CHANCE = 1e-5;
    /** share of chokes that drop the input outright (miss chokes); the rest are
     *  accuracy chokes. Scales with the pressure the player is under at that
     *  moment: a choke on an unstraining map is almost always just a flubbed
     *  hit, one mid-pressure caps at the MAX share of full drops. */
    static MISS_CHOKE_SHARE_MIN_MIN = 0.01;
    static MISS_CHOKE_SHARE_MIN_MAX = 1e-3;
    static MISS_CHOKE_SHARE_MAX_MIN = 0.1;
    static MISS_CHOKE_SHARE_MAX_MAX = 0.01;
    /** accuracy-choke error span (ms): large enough to hurt the ratio, mostly
     *  inside the windows so it reads as a flubbed hit rather than a miss */
    static CHOKE_MIN_MS = 25;
    static CHOKE_MAX_MS = 120;
    randomness;
    chokeMin;
    chokeMax;
    constructor(def = 0) {
      super(SKILL.consistency, def);
      this.syncSkillLevel((level) => {
        this.randomness = _Consistency.BASE_CHOKE_CHANCE - _Consistency.fn(level / 110) * (_Consistency.BASE_CHOKE_CHANCE - _Consistency.MIN_CHOKE_CHANCE) - _Consistency.fn(normalize_default(level, [110, 200])) * (_Consistency.MIN_CHOKE_CHANCE - _Consistency.BONUS_CHOKE_CHANCE);
        const chokeLevel = _Consistency.fnMiss(level / 110);
        this.chokeMin = lerp_default(
          _Consistency.MISS_CHOKE_SHARE_MIN_MIN,
          _Consistency.MISS_CHOKE_SHARE_MIN_MAX,
          chokeLevel
        );
        this.chokeMax = lerp_default(
          _Consistency.MISS_CHOKE_SHARE_MAX_MIN,
          _Consistency.MISS_CHOKE_SHARE_MAX_MAX,
          chokeLevel
        );
      });
    }
    analyze(note, _context, mapStrain, colStrain) {
      const pressure = _Consistency.pressureAt(mapStrain);
      const choke = Math.random() < this.randomness;
      const miss = choke && Math.random() < lerp_default(
        this.chokeMin,
        this.chokeMax,
        _Consistency.fnPressure(pressure)
      );
      const acc = choke && !miss;
      const currentStrain = {
        note,
        pressure,
        strain: acc ? 1 : 0,
        // chokes hit presses and releases alike - whichever input this is
        release: acc ? 1 : 0,
        min: acc ? _Consistency.CHOKE_MIN_MS : 0,
        max: acc ? _Consistency.CHOKE_MAX_MS : 0,
        type: "both",
        centerFactor: 0.5,
        miss: miss || void 0
      };
      colStrain.consistency.push(currentStrain);
      mapStrain.consistency.push(currentStrain);
      return currentStrain;
    }
    /** How hard the pressure skills are straining right now, 0..1 - the highest
     *  of their latest analyzed values. Skills analyzed after consistency in the
     *  skill order contribute their previous note's value (one input of lag). */
    static pressureAt(mapStrain) {
      let pressure = 0;
      for (const skill of PRESSURE_SKILLS) {
        const series = mapStrain[skill];
        const last = series.length > 0 ? series[series.length - 1] : void 0;
        if (last) pressure = Math.max(pressure, Math.min(1, Math.max(0, last.strain, last.release ?? 0)));
      }
      return pressure;
    }
  };

  // latest/packages/shared/src/rulesets/mania/4k/skills/speed.ts
  var HAND = mapped(["LEFT", "RIGHT"]);
  var hand = (column, keyCount = 4) => {
    return column < keyCount / 2 ? HAND.LEFT : HAND.RIGHT;
  };
  var MANIP_START_MS = 20;
  var MANIP_END_MS = 80;
  var manipChance = (gap) => {
    if (gap < MANIP_START_MS) return 1;
    if (gap >= MANIP_END_MS) return 0;
    return 1 - (gap - MANIP_START_MS) / (MANIP_END_MS - MANIP_START_MS);
  };
  var MAX_STRAIN = 3;
  var MISS_CHANCE = 0.2;
  var Speed = class _Speed extends Skill {
    static fn = cubic_bezier_default(0, 0.65, 1, 0.45);
    enablednps;
    comfortnps;
    nps;
    constructor(def = 0) {
      super(SKILL.speed, def);
      this.syncSkillLevel((level) => {
        const { enablednps, comfortnps, nps } = _Speed.computeForLevel(level);
        this.enablednps = enablednps;
        this.comfortnps = comfortnps;
        this.nps = nps;
      });
    }
    static computeForLevel(level) {
      const skill = _Speed.fn(Math.min(1, level / 100));
      const bonus = Math.min(100, Math.max(0, level - 100));
      return {
        enablednps: 2 + 5 * skill + bonus * 2,
        comfortnps: 4 + 11 * skill + bonus * 2,
        nps: 3 + 29 * skill + bonus * 4
      };
    }
    analyze(note, context, mapStrain, colStrain) {
      const currentStrain = {
        note,
        strain: 0,
        min: 0,
        max: 160,
        type: 0.85,
        unpure: 0
      };
      const previous = mapStrain.speed.length > 0 ? mapStrain.speed[mapStrain.speed.length - 1] : void 0;
      const previousStrain = !previous ? 0 : previous.strain;
      const previousOverflow = previous?.overflow ?? 0;
      const nps = _Speed.weightedGroups(this._noteGroup, context.recentNotes(note.time));
      const stable = this.nps * 1.1;
      const burst = this.nps * 1.3;
      let recoup = 0;
      let strain = 0;
      currentStrain.unpure = (previous?.unpure ?? 0) / 2;
      if (nps >= this.enablednps) {
        currentStrain.unpure += 0.05;
      } else {
        currentStrain.unpure -= 0.05;
      }
      if (nps <= this.comfortnps) {
        const t = this.comfortnps > 0 ? Math.max(0, nps / this.comfortnps) : 0;
        recoup = lerp_default(0.3, 0.15, t);
        strain = 0;
      } else if (nps <= this.nps) {
        const factor = (nps - this.comfortnps) / Math.max(1e-3, this.nps - this.comfortnps);
        recoup = lerp_default(0.15, 0.04, factor);
        strain = lerp_default(0, 0.02, factor);
        currentStrain.min = gaussian_default(8 * factor * Math.max(1, 8 * factor));
        currentStrain.max = 80 + gaussian_default(8 * factor * Math.max(1, 8 * factor));
        currentStrain.type = 0.75;
        currentStrain.centerFactor = 0.5;
        currentStrain.unpure += 0.05;
      } else if (nps < stable) {
        const t = (nps - this.nps) / (stable - this.nps);
        recoup = lerp_default(0.15, 0.05, t);
        strain = lerp_default(0, 0.015, t);
      } else if (nps < burst) {
        const t = (nps - stable) / (burst - stable);
        recoup = lerp_default(0.05, 0.01, t);
        const burstBase = lerp_default(0.015, 0.05, t);
        strain = burstBase * (1 + previousStrain);
        currentStrain.unpure += 0.05;
      } else {
        const overcap = Math.min(1, (nps - burst) / (burst * 0.2));
        recoup = lerp_default(0.01, 0, overcap);
        strain = lerp_default(0.05 * (1 + previousStrain), 1, overcap);
        currentStrain.unpure += 0.05;
      }
      const accumulated = Math.min(
        MAX_STRAIN,
        (previousStrain + previousOverflow) * (1 - recoup) + cubic_bezier_default(0, 0.8, 1, 0.5)(strain)
      );
      currentStrain.strain = Math.min(1, accumulated);
      currentStrain.overflow = Math.max(0, accumulated - 1);
      const overflowFactor = currentStrain.overflow / (MAX_STRAIN - 1);
      if (Math.random() < overflowFactor * MISS_CHANCE) {
        currentStrain.miss = true;
      }
      colStrain.speed.push(currentStrain);
      mapStrain.speed.push(currentStrain);
      return currentStrain;
    }
    _noteGroup = /* @__PURE__ */ new Map();
    /**
     * Notes-per-second over the trailing `window`, with simultaneous notes
     * (chords) weighted above a single tap - a chord is harder than its notes
     * spread out.
     */
    static weightedGroups(cache, recent) {
      const groups = recent.reduce((acc, note, i) => {
        const cached = cache.get(note.getId());
        if (cached) {
          acc.set(cached.time, cached);
          return acc;
        }
        const prev = i > 0 ? recent[i - 1] : void 0;
        const prevGroup = prev ? cache.get(prev.getId()) : void 0;
        const left = hand(note.column) === HAND.LEFT;
        if (prevGroup && Math.random() < manipChance(note.time - prevGroup.time)) {
          prevGroup?.notes.push(note);
          if (note.time !== prevGroup.time) {
            prevGroup.manip = true;
          }
          if (left) {
            prevGroup.left = true;
          } else {
            prevGroup.right = true;
          }
          prevGroup.columns.set(note.column, (prevGroup.columns.get(note.column) ?? 0) + 1);
          cache.set(note.getId(), prevGroup);
        } else {
          const n = {
            columns: /* @__PURE__ */ new Map([[note.column, 1]]),
            left,
            right: !left,
            notes: [note],
            time: note.time,
            manip: false
          };
          acc.set(note.time, n);
          cache.set(note.getId(), n);
        }
        return acc;
      }, /* @__PURE__ */ new Map());
      let total = 0;
      for (const [, group] of groups) {
        if (group.weight === void 0) {
          group.weight = group.notes.length;
          group.weight /= group.left !== group.right ? 1.75 : 1;
          group.weight /= group.notes.length === 3 && group.columns.size === 3 ? 1.5 : 1;
          group.weight /= group.notes.length === 4 && group.columns.size === 4 ? 2 : 1;
          group.weight *= group.manip ? 1.2 : 1;
        }
        total += group.weight;
      }
      return total;
    }
  };

  // latest/packages/shared/src/rulesets/mania/4k/skills/coordination.ts
  var Coordination = class _Coordination extends Skill {
    /** strain gained per pressed note while ≥1 LN is held, before the
     *  multipliers - the main testing knob (level 0 → level 100+) */
    static GAIN_BASE = 0.33;
    static GAIN_SKILLED = 0.03;
    /** per-second exponential strain decay (level 0 → level 100+) - runs on
     *  elapsed song time, so silence between notes recovers too */
    static DECAY_BASE = 0.16;
    static DECAY_SKILLED = 1.1;
    /** where gain and decay end up across the prestige band (level 100 → 200) */
    static GAIN_BONUS = 0.015;
    static DECAY_BONUS = 1.6;
    /** gain multiplier indexed by how many LNs are held. Four held means both
     *  hands are fully busy (4K) - there is nothing left to press, so no strain */
    static HELD_MULT = [0, 1, 1.25, 1.1, 0];
    /** extra gain when the press shares a hand with a held LN (4K: two columns
     *  per hand) - combined with HELD_MULT multiplicatively */
    static SAME_HAND_MULT = 1.1;
    /** test toggle: fold the same-hand bonus in additively instead */
    static SAME_HAND_ADDITIVE = false;
    /** chance, per press made at max strain, of a coordination error */
    static ERROR_CHANCE = 0.1;
    /** share of those errors that fumble-release a held LN; the rest ignore the
     *  pressed note instead */
    static FUMBLE_SHARE = 0.5;
    /** widest timing error (ms) at full strain */
    static MAX_ERROR_MS = 160;
    fatigueRate;
    decayRate;
    /** LNs currently held (head analyzed, end not reached), with their strain
     *  entry so a later error can fumble-release them */
    active = [];
    constructor(def = 0) {
      super(SKILL.coordination, def);
      const fn = cubic_bezier_default(0.15, 1, 1, 0.86);
      this.syncSkillLevel((level) => {
        const p = fn(Math.min(1, level / 100));
        const bonus = fn(normalize_default(level, [100, 200]));
        this.fatigueRate = lerp_default(
          lerp_default(_Coordination.GAIN_BASE, _Coordination.GAIN_SKILLED, p),
          _Coordination.GAIN_BONUS,
          bonus
        );
        this.decayRate = lerp_default(
          lerp_default(_Coordination.DECAY_BASE, _Coordination.DECAY_SKILLED, p),
          _Coordination.DECAY_BONUS,
          bonus
        );
      });
    }
    analyze(note, _context, mapStrain, colStrain) {
      const previous = mapStrain.coordination.length > 0 ? mapStrain.coordination[mapStrain.coordination.length - 1] : void 0;
      const currentStrain = {
        note,
        strain: previous?.strain ?? 0,
        min: 0,
        max: _Coordination.MAX_ERROR_MS,
        type: "both"
      };
      if (note.hold) currentStrain.forcedRelease = {};
      colStrain.coordination.push(currentStrain);
      mapStrain.coordination.push(currentStrain);
      const elapsed = previous ? note.time - previous.note.time : 0;
      if (elapsed > 0) currentStrain.strain *= Math.exp(-this.decayRate * (elapsed / 1e3));
      this.active = this.active.filter((h) => h.strain.forcedRelease?.at === void 0 && h.note.endTime > note.time);
      const held = this.active.filter((h) => h.note.time < note.time);
      if (held.length > 0) {
        const heldMult = _Coordination.HELD_MULT[Math.min(held.length, _Coordination.HELD_MULT.length - 1)];
        const handMult = held.some((h) => hand(h.note.column) === hand(note.column)) ? _Coordination.SAME_HAND_MULT : 1;
        const mult = _Coordination.SAME_HAND_ADDITIVE ? heldMult + (handMult - 1) : heldMult * handMult;
        currentStrain.strain = Math.min(1, currentStrain.strain + this.fatigueRate * mult);
      }
      currentStrain.release = currentStrain.strain;
      if (currentStrain.strain >= 1 && Math.random() < _Coordination.ERROR_CHANCE) {
        this.breakDown(currentStrain, held, note);
      }
      if (note.hold) this.active.push({
        note,
        strain: currentStrain
      });
      return currentStrain;
    }
    /** A coordination error on this press: either fumble-release a held LN, or
     *  miss the new note entirely. */
    breakDown(currentStrain, held, note) {
      const victim = held[Math.floor(Math.random() * held.length)];
      if (victim && Math.random() < _Coordination.FUMBLE_SHARE) {
        victim.strain.forcedRelease.at = note.time;
      } else {
        currentStrain.miss = true;
      }
    }
  };

  // latest/packages/shared/src/rulesets/mania/4k/skills/jackspeed.ts
  var RECOVERY_CHANCE_MIN = 0.01;
  var RECOVERY_CHANCE_MAX = 0.15;
  var MAX_RECOVERY_CHANCE_MIN = 0.01;
  var MAX_RECOVERY_CHANCE_MAX = 0.15;
  var DRIFT_FACTOR = 0.5;
  var JUMP_JACK_STRAIN_FACTOR = 0.6;
  var JackSpeed = class _JackSpeed extends Skill {
    static fn = cubic_bezier_default(0.83, 0.63, 0.9, 0.71);
    comfort;
    nps;
    max;
    recovery_min;
    recovery_max;
    /** Per-play (keyed on the bot's map strain) last press of each finger. */
    fingers = /* @__PURE__ */ new WeakMap();
    constructor(def = 0) {
      super(SKILL.jackspeed, def);
      this.syncSkillLevel((level) => {
        const { base, comfort, nps, max: max2 } = _JackSpeed.computeForLevel(level);
        this.comfort = comfort;
        this.nps = nps;
        this.max = max2;
        this.recovery_min = transpose_default(base, [0, 1], [RECOVERY_CHANCE_MIN, RECOVERY_CHANCE_MAX]);
        this.recovery_max = transpose_default(base, [0, 1], [MAX_RECOVERY_CHANCE_MIN, MAX_RECOVERY_CHANCE_MAX]);
      });
    }
    static computeForLevel(level) {
      const base = _JackSpeed.fn(smoothNormalize(level, [0, 100], 0.25));
      const normal = _JackSpeed.fn(smoothNormalize(level, [0, 50], 0.25));
      const late = _JackSpeed.fn(smoothNormalize(level, [70, 100], 0.25));
      const verylate = _JackSpeed.fn(smoothNormalize(level, [90, 100], 0.25));
      const bonus = _JackSpeed.fn(smoothNormalize(level, [100, 200], 0.25));
      const comfort = 2 + 2 * base + 0.5 * normal + 0.65 * late + 1.75 * verylate + 8 * bonus;
      const nps = comfort + 1 + 2 * base;
      return {
        base,
        comfort,
        nps,
        max: nps + 1 + 2 * base
      };
    }
    analyze(note, context, mapStrain, colStrain) {
      const currentStrain = {
        note,
        strain: 0,
        min: 0,
        max: 80,
        type: 0.8,
        unpure: 0
      };
      const jumping = this.isJump(note, context, mapStrain.jackspeed.length);
      const fingers = this.fingers.get(mapStrain) ?? {};
      this.fingers.set(mapStrain, fingers);
      const finger = note.column;
      const action = fingers[finger];
      const maxInterval = 1e3 / this.max;
      if (action && Math.random() < manipChance(note.time - action.anchor.time)) {
        currentStrain.strain = action.entry.strain;
        currentStrain.unpure = action.entry.unpure;
        currentStrain.bias = action.entry.bias;
        currentStrain.lateFloor = action.entry.lateFloor;
        currentStrain.type = action.entry.type;
      } else {
        this.jack(currentStrain, action, note, maxInterval, jumping && (action?.jump ?? false));
        fingers[finger] = {
          entry: currentStrain,
          anchor: note,
          jump: jumping
        };
      }
      colStrain.jackspeed.push(currentStrain);
      mapStrain.jackspeed.push(currentStrain);
      return currentStrain;
    }
    /** Is this note part of a jump - two (or more) notes on the same hand pressed
     *  at the same time? Same-time notes are contiguous in the time-sorted list, so
     *  scan both sides of `idx` while the time matches for a same-hand sibling. */
    isJump(note, context, idx) {
      const notes = context.notes;
      const h = hand(note.column, context.keyCount);
      for (let j = idx - 1; j >= 0 && notes[j].time === note.time; j--) {
        if (notes[j].column !== note.column && hand(notes[j].column, context.keyCount) === h) return true;
      }
      for (let j = idx + 1; j < notes.length && notes[j].time === note.time; j++) {
        if (notes[j].column !== note.column && hand(notes[j].column, context.keyCount) === h) return true;
      }
      return false;
    }
    /** Strain this press as a jack on its finger: dirty accuracy in the comfort..nps
     *  band, drift late in nps..max, and carry compounding late debt past max.
     *  `jumpJack` (this press and the finger's previous press are both jumps) only
     *  shaves the strain THIS press adds - the carried debt presses on in full, so
     *  a jump-jack costs less to sustain without ever healing old lateness. */
    jack(currentStrain, action, note, maxInterval, jumpJack) {
      const previous = action?.entry;
      currentStrain.unpure = (previous?.unpure ?? 0) / 2;
      const gap = action ? note.time - action.anchor.time : Infinity;
      const relief = jumpJack ? JUMP_JACK_STRAIN_FACTOR : 1;
      const carried = previous?.lateFloor ?? 0;
      const added = this.bandStrain(currentStrain, gap, carried, maxInterval, relief);
      const debt = Math.max(0, carried + added);
      if (debt > 0) {
        currentStrain.lateFloor = debt;
        currentStrain.bias = debt;
        currentStrain.type = "both";
      }
    }
    /** Classify this press's speed into a strain band (clean / dirty / drift /
     *  over-cap), writing its strain & unpure onto `currentStrain`, and return the
     *  late debt it adds on top of `carried`. A jump-jack's `relief` shaves only the
     *  new deficit this press introduces, never the carried debt or the gap slack
     *  that drains it. */
    bandStrain(currentStrain, gap, carried, maxInterval, relief) {
      const speed = 1e3 / gap;
      let added = maxInterval - gap;
      if (added > 0) added *= relief;
      if (speed <= this.comfort) {
      } else if (speed <= this.nps) {
        const t = (speed - this.comfort) / (this.nps - this.comfort);
        currentStrain.unpure = (currentStrain.unpure ?? 0) + lerp_default(0, 0.01, t);
      } else if (speed <= this.max) {
        const t = (speed - this.nps) / (this.max - this.nps);
        currentStrain.strain = lerp_default(0.1, 0.4, t) * relief;
        if (Math.random() <= this.recovery_min) {
          currentStrain.unpure = (currentStrain.unpure ?? 0) + lerp_default(0.01, 0.05, t);
          added += t * DRIFT_FACTOR * maxInterval * relief;
        }
      } else {
        currentStrain.unpure = (currentStrain.unpure ?? 0) + 0.075;
        currentStrain.strain = Math.min(1, (carried + added) / maxInterval);
        if (Math.random() <= this.recovery_max) {
          added = -carried;
        }
      }
      return added;
    }
  };

  // latest/packages/shared/src/rulesets/mania/memoryRecall.ts
  var FORGET_PLAYS = 10;
  var DAILY_DECAY = 0.05;
  var DAY_MS = 864e5;
  var decayed = (plays, ms) => plays * (1 - DAILY_DECAY) ** (Math.max(0, ms) / DAY_MS);
  var recall = (played, forgetAt, now = Date.now()) => {
    const events = [
      ...played.map((p) => typeof p === "number" ? {
        t: p,
        share: 1,
        forget: false
      } : {
        t: p.at,
        share: p.share,
        forget: false
      }),
      ...forgetAt.map((t) => ({
        t,
        share: 0,
        forget: true
      }))
    ].sort((a, b) => a.t - b.t);
    let plays = 0;
    let last = events[0]?.t ?? now;
    for (const e of events) {
      plays = decayed(plays, e.t - last);
      last = e.t;
      plays = e.forget ? Math.max(0, plays - FORGET_PLAYS) : plays + e.share;
    }
    return decayed(plays, now - last);
  };

  // latest/packages/shared/src/rulesets/mania/4k/skills/memory.ts
  var Memory = class _Memory extends Skill {
    /** the plays of this map that still train memory before this attempt: a pass counts
     *  one, a fail played on the server the share of the map it reached, all fading a little
     *  each day. Seeded per play from server `beatmaps_played` / the local score count. */
    timesPlayed = new Synced(0);
    // Plays needed to reach min / max memorization, interpolated by skill: a
    // stronger memory saturates in fewer plays (low-skill ↔ high-skill bounds).
    static MIN_PLAYS_LOW = 2;
    static MIN_PLAYS_HIGH = 1;
    static MAX_PLAYS_LOW = 60;
    static MAX_PLAYS_HIGH = 18;
    // Where the prestige band (level 100 → 200) takes the plays needed and the ceiling.
    static MAX_PLAYS_BONUS = 8;
    static IMPROVE_BONUS = 0.98;
    // Ceiling on the fraction of SpeedJam error a fully-memorized map removes,
    // by skill: a novice shaves little even off a map they know by heart.
    static IMPROVE_MIN_MIN = 0.1;
    static IMPROVE_MIN_MAX = 0.2;
    static IMPROVE_MAX_MIN = 0.5;
    static IMPROVE_MAX_MAX = 0.95;
    // Skill-induced learning-rate boost: at high skill the memorization curve is
    // climbed faster within the [min, max] plays window (multiplies progress).
    static BOOST_MAX = 1.8;
    // Magnitude of the XP training weight. The `m * (1 - m)` hump peaks at 0.25, so
    // 4 lifts the peak to 1.0: a max-strain note at peak learning then credits memory
    // like a fully-blamed note credits any other skill (XP parity with the rest).
    static TRAIN_SCALE = 4;
    // Plays each memory upgrade forgets on every map, so a ladder bought at
    // mastery has something left to train.
    static FORGET_PLAYS = FORGET_PLAYS;
    // times-played progress → memorization (0..1)
    static LEARN_CB = cubic_bezier_default(0.2, 0, 0.15, 1);
    // skill → learning-rate boost shape
    static BOOST_CB = cubic_bezier_default(0.77, 0.77, 0.35, 0.9);
    static IMPROVE_CB = cubic_bezier_default(0.58, 0.17, 0.35, 0.87);
    // skill → the 0..1 factor every skill-interpolated knob reads
    static SKILL_CB = cubic_bezier_default(0.22, 1, 0.87, 0.78);
    minPlays;
    maxPlays;
    maxImprove;
    boost;
    constructor(def = 0) {
      super(SKILL.memory, def);
      this.syncSkillLevel((level) => {
        const p = _Memory.SKILL_CB(Math.min(1, level / 100));
        const i = _Memory.IMPROVE_CB(Math.min(1, level / 100));
        this.minPlays = lerp_default(_Memory.MIN_PLAYS_LOW, _Memory.MIN_PLAYS_HIGH, p);
        this.maxPlays = lerp_default(_Memory.MAX_PLAYS_LOW, _Memory.MAX_PLAYS_HIGH, p);
        this.maxImprove = lerp_default(
          lerp_default(_Memory.IMPROVE_MIN_MIN, _Memory.IMPROVE_MIN_MAX, i),
          lerp_default(_Memory.IMPROVE_MAX_MIN, _Memory.IMPROVE_MAX_MAX, i),
          p
        );
        this.boost = lerp_default(1, _Memory.BOOST_MAX, _Memory.BOOST_CB(p));
        const bonus = _Memory.SKILL_CB(normalize_default(level, [100, 200]));
        this.maxPlays = lerp_default(this.maxPlays, _Memory.MAX_PLAYS_BONUS, bonus);
        this.maxImprove = lerp_default(this.maxImprove, _Memory.IMPROVE_BONUS, bonus);
      });
    }
    /** {@link recall}: plays that still train memory. */
    static recall = recall;
    analyze(note, _context, mapStrain, strain) {
      const progress = Math.min(
        1,
        normalize_default(this.timesPlayed.get(), [this.minPlays, this.maxPlays]) * this.boost
      );
      const memorized = _Memory.LEARN_CB(progress);
      const reduction = memorized * this.maxImprove;
      const currentStrain = {
        note,
        strain: 0,
        min: 0,
        max: 0,
        type: "both",
        memoryReduction: reduction,
        // XP is earned while *learning*: a hump that is zero on a fresh map (nothing
        // memorized yet) and on a mastered one (no longer trained), peaking mid-recall.
        memoryTrain: _Memory.TRAIN_SCALE * memorized * (1 - memorized)
      };
      strain.memory.push(currentStrain);
      mapStrain.memory.push(currentStrain);
      return currentStrain;
    }
  };

  // latest/packages/shared/src/rulesets/mania/4k/skills/reading.ts
  var HAND2 = mapped(["LEFT", "RIGHT"]);
  var hand2 = (column, keyCount = 4) => {
    return column < keyCount / 2 ? HAND2.LEFT : HAND2.RIGHT;
  };
  var MANIP_MS = 80;
  var Reading = class _Reading extends Skill {
    static fn = cubic_bezier_default(0.22, 1, 0.8, 0.6);
    static fn2 = cubic_bezier_default(0.5, 0, 0.5, 1);
    notes;
    above;
    constructor(def = 0) {
      super(SKILL.reading, def);
      this.syncSkillLevel((level) => {
        const { notes, above } = _Reading.computeForLevel(level);
        this.notes = notes;
        this.above = above;
      });
    }
    static computeForLevel(level) {
      const skill = 7 * this.fn(level / 100) + 4 * this.fn(Math.max(0, level - 100) / 10);
      const bonus = Math.min(1, Math.max(0, (level - 90) / 10));
      return {
        notes: 2 + skill + bonus,
        above: 4 + skill + bonus * 2
      };
    }
    _noteGroup = /* @__PURE__ */ new Map();
    static groups(cache, recent) {
      const groups = Array.from(recent.reduce((acc, note, i) => {
        const cached = cache.get(note.getId());
        if (cached) {
          acc.set(cached.time, cached);
          return acc;
        }
        const prev = i > 0 ? recent[i - 1] : void 0;
        const prevGroup = prev ? cache.get(prev.getId()) : void 0;
        const left = hand2(note.column) === HAND2.LEFT;
        if (prevGroup && note.time - prevGroup.time < MANIP_MS) {
          prevGroup?.notes.push(note);
          if (note.time !== prevGroup.time) {
            prevGroup.manip = true;
          }
          if (left) {
            prevGroup.left = true;
          } else {
            prevGroup.right = true;
          }
          prevGroup.columns.set(note.column, (prevGroup.columns.get(note.column) ?? 0) + 1);
          cache.set(note.getId(), prevGroup);
        } else {
          const n = {
            columns: /* @__PURE__ */ new Map([[note.column, 1]]),
            left,
            right: !left,
            notes: [note],
            time: note.time,
            manip: false,
            mask: 0
          };
          acc.set(note.time, n);
          cache.set(note.getId(), n);
        }
        return acc;
      }, /* @__PURE__ */ new Map()).values());
      for (const group of groups) {
        let mask = 0;
        for (const col of group.columns.keys()) mask |= 1 << col;
        group.mask = mask;
      }
      return groups;
    }
    static countTransitions(cache, notes) {
      const groups = this.groups(cache, notes).sort((a, b) => a.time - b.time);
      const transitions = /* @__PURE__ */ new Set();
      for (let i = 1; i < groups.length; i++) {
        transitions.add(groups[i - 1].mask * 1048576 + groups[i].mask);
      }
      return transitions.size;
    }
    analyze(note, context, mapStrain, strain) {
      const previous = mapStrain.reading.length > 0 ? mapStrain.reading[mapStrain.reading.length - 1] : void 0;
      const previousStrain = !previous ? 0 : previous.strain;
      const notes = context.visibleNotes(note.time - 400);
      const complexity = _Reading.countTransitions(this._noteGroup, notes);
      const strainVal = _Reading.fn2(complexity - this.notes) / Math.max(1, this.notes / 8);
      const strainAboveVal = _Reading.fn2(complexity - this.above) / Math.max(1, this.above / 8);
      const next = previousStrain / 1.15 + strainVal / 8;
      const currentStrain = {
        note,
        strain: next,
        miss: next > 0.9 ? Math.random() > 0.5 ? strainAboveVal > 0.9 : Math.random() < 0.15 : false,
        min: 0,
        max: 180,
        type: "both"
      };
      strain.reading.push(currentStrain);
      mapStrain.reading.push(currentStrain);
      return currentStrain;
    }
  };

  // latest/packages/shared/src/rulesets/mania/4k/skills/release.ts
  var Release = class _Release extends Skill {
    recoveryRate;
    fatigueRate;
    precision;
    baseImprecision;
    /** No rate may reach zero: at zero the decay is a no-op and strain sticks. */
    static MIN_RATE = 1e-4;
    constructor(def = 0) {
      super(SKILL.release, def);
      const fn = cubic_bezier_default(0, 0.65, 1, 0.45);
      const fnBase = cubic_bezier_default(0.5, 1, 0.95, 0.8);
      this.syncSkillLevel((level) => {
        const levelNerf = fnBase(Math.min(1, level / 100)) * 7;
        level -= levelNerf;
        this.precision = level / 120;
        const base = fnBase(Math.max(0, 1 - level / 120));
        const base2 = fnBase(Math.max(0, 1 - level / 150));
        this.baseImprecision = base * (0.1 + 0.02 * base2);
        this.recoveryRate = Math.max(
          _Release.MIN_RATE,
          5e-3 * fn(normalize_default(level, [0, 100])) + 5e-3 * fn(Math.max(0, (level - 100) / 100))
        );
        this.fatigueRate = 8e-4 * (1 - fn(normalize_default(level, [100, 200])));
      });
    }
    analyze(note, _context, mapStrain, colStrain) {
      const currentStrain = {
        note,
        strain: 0,
        min: 0,
        max: 90,
        type: "both"
      };
      if (!note.hold) return currentStrain;
      const previous = mapStrain.release.length > 0 ? mapStrain.release[mapStrain.release.length - 1] : void 0;
      colStrain.release.push(currentStrain);
      mapStrain.release.push(currentStrain);
      const elapsed = previous ? note.time - previous.note.time : 0;
      let release = previous?.release ?? 0;
      if (elapsed > 0) release *= Math.exp(-this.recoveryRate * (elapsed / 1e3));
      currentStrain.release = Math.max(0, Math.min(1, release + this.fatigueRate));
      const floor = (1 - (this.precision - this.baseImprecision)) * 0.65;
      currentStrain.release = Math.max(floor, currentStrain.release);
      currentStrain.baseline = floor;
      currentStrain.centerFactor = Math.max(0.5, (this.precision - this.baseImprecision) * 2.5 - 1);
      return currentStrain;
    }
  };

  // latest/packages/shared/src/helpers/sum.ts
  var sum = (array) => array?.reduce((acc, n) => acc + n, 0) ?? 0;
  var sum_default = sum;

  // latest/packages/shared/src/math/avg.ts
  var avg = (...n) => sum_default(n) / n.length;
  var avg_default = avg;

  // latest/packages/shared/src/rulesets/mania/4k/skills/speedjam.ts
  var SpeedJam = class _SpeedJam extends Skill {
    static DECAY_BASE = 0.16;
    static DECAY_SKILLED = 1.1;
    baseFactor = 0.3;
    decayRate;
    jamFactor;
    constructor(def = 0) {
      super(SKILL.speedjam, def);
      const fn = cubic_bezier_default(0.3, 1, 0.8, 0.7);
      this.syncSkillLevel((level) => {
        const p = fn(Math.min(1, level / 100));
        this.jamFactor = this.baseFactor - ((this.baseFactor - 0.05) * p + 0.05 * fn(normalize_default(level, [100, 200])));
        this.decayRate = lerp_default(_SpeedJam.DECAY_BASE, _SpeedJam.DECAY_SKILLED, p);
      });
    }
    analyze(note, context, mapStrain, strain) {
      const previous = mapStrain.speedjam.length > 0 ? mapStrain.speedjam[mapStrain.speedjam.length - 1] : void 0;
      const previousStrain = !previous ? 0 : previous.strain;
      const elapsed = previous ? note.time - previous.note.time : 0;
      const baseStrain = elapsed > 0 ? previousStrain * Math.exp(-this.decayRate * (elapsed / 1e3)) : previousStrain;
      const speed = avg_default(
        context.scroll.getSpeedAt(note.time - 400),
        context.scroll.getSpeedAt(note.time - 200),
        context.scroll.getSpeedAt(note.time)
      );
      const jam = cubic_bezier_default(0.2, 0, 0.1, 1)(speed < 1 ? 1 - speed : clamp_default(speed - 1, 0, 1)) * 5;
      const currentStrain = {
        note,
        strain: Math.min(1, baseStrain + cubic_bezier_default(0.5, 0, 0.5, 1)(jam * this.jamFactor)),
        min: gaussian_default(this.jamFactor) * jam * 40,
        max: 125,
        type: speed === 1 ? "both" : speed < 1 ? 0.1 : 0.9
      };
      const memory2 = mapStrain.memory[mapStrain.memory.length - 1];
      const reduction = memory2?.note === note ? memory2.memoryReduction ?? 0 : 0;
      if (reduction > 0) {
        memory2.memoryCredit = currentStrain.strain * (memory2.memoryTrain ?? 0);
        currentStrain.strain *= 1 - reduction;
        currentStrain.min *= 1 - reduction;
      }
      strain.speedjam.push(currentStrain);
      mapStrain.speedjam.push(currentStrain);
      return currentStrain;
    }
  };

  // latest/packages/shared/src/helpers/max.ts
  var max = (array) => array?.reduce((acc, n) => n > acc ? n : acc, -Infinity) ?? 0;
  var max_default = max;

  // latest/packages/shared/src/rulesets/mania/4k/skills/stamina.ts
  var Stamina = class _Stamina extends Skill {
    static fn = cubic_bezier_default(0.44, 0.66, 0.9, 0.4);
    recoveryRate;
    fatigueRate;
    nps;
    /** fractional overshoot of comfortable nps at which the map becomes
     *  unplayable (strain settles at 1) - small, so falling under level bites hard */
    static OVERLOAD_WALL = 0.2;
    /** shape of the climb to that wall: >1 stays gentle just over the comfort
     *  line (a tier under = harsh but playable) then steepens into the wall
     *  (two tiers under = impossible) */
    static OVERLOAD_CURVE = 1.6;
    /** Per-second relaxation rates. The two are independent curves on purpose:
     *  deriving fatigue from recovery sent it through zero at mapped level 110
     *  and negative above, which inverted the gate. */
    static RECOVERY_BASE = 0.025;
    static RECOVERY_SPAN = 0.015;
    static FATIGUE_BASE = 0.03;
    static FATIGUE_SPAN = 0.015;
    /** How much of the remaining fatigue rate the 100-200 band takes off. Below
     *  1 so it approaches the floor instead of reaching zero. */
    static FATIGUE_RELIEF = 0.6;
    /** No rate may reach zero: at zero the relaxation step is a no-op and strain
     *  freezes wherever it stands. */
    static MIN_RATE = 1e-3;
    constructor(def = 0) {
      super(SKILL.stamina, def);
      this.syncSkillLevel((level) => {
        const { recoveryRate, fatigueRate, nps } = _Stamina.computeForLevel(level);
        this.nps = nps;
        this.fatigueRate = fatigueRate;
        this.recoveryRate = recoveryRate;
      });
    }
    static computeForLevel(level) {
      const progress = _Stamina.fn(Math.min(1, level / 100));
      const bonusProgress = Math.min(100, Math.max(0, level - 100));
      const nps = 6.6 * progress;
      const bonusNps = 0.6 * bonusProgress;
      const bonus = _Stamina.fn(normalize_default(level, [100, 200]));
      const recoveryRate = _Stamina.RECOVERY_BASE + _Stamina.RECOVERY_SPAN * progress + _Stamina.RECOVERY_SPAN * bonus;
      const fatigueRate = Math.max(
        _Stamina.MIN_RATE,
        (_Stamina.FATIGUE_BASE - _Stamina.FATIGUE_SPAN * progress) * (1 - _Stamina.FATIGUE_RELIEF * bonus)
      );
      return {
        nps: 1.2 + nps + bonusNps,
        recoveryRate,
        fatigueRate
      };
    }
    analyze(note, context, mapStrain, strain) {
      const latest = mapStrain.stamina.length > 0 ? mapStrain.stamina[mapStrain.stamina.length - 1] : void 0;
      const currentStrain = {
        note,
        strain: latest?.strain ?? 0,
        min: 0,
        max: 160,
        type: 0.9,
        unpure: 0
      };
      strain.stamina.push(currentStrain);
      mapStrain.stamina.push(currentStrain);
      const elapsed = latest ? note.time - latest.note.time : 0;
      if (!elapsed) return currentStrain;
      const previous = mapStrain.stamina.length > 0 ? mapStrain.stamina[mapStrain.stamina.length - 1] : void 0;
      currentStrain.unpure = (previous?.unpure ?? 0) / 2;
      const nps = max_default([0, 1, 2, 3].map((k) => context.npsAt(note.time, void 0, k)));
      const overload = Math.max(0, (nps - this.nps) / this.nps);
      const target = Math.pow(overload / _Stamina.OVERLOAD_WALL, _Stamina.OVERLOAD_CURVE);
      const rate = target > currentStrain.strain ? this.fatigueRate : this.recoveryRate;
      currentStrain.strain += (target - currentStrain.strain) * (1 - Math.exp(-rate * (elapsed / 1e3)));
      currentStrain.unpure += currentStrain.strain / 10;
      if (currentStrain.strain > 0.9) {
        currentStrain.miss = currentStrain.strain === 1 ? Math.random() > 0.75 : Math.random() > 0.95;
        currentStrain.unpure += currentStrain.strain / 20;
      }
      return currentStrain;
    }
  };

  // latest/packages/shared/src/rulesets/mania/4k/skills/factory.ts
  var makeOrderedSkills = (def = 0) => [
    new Reading(def),
    new Speed(def),
    new Stamina(def),
    new JackSpeed(def),
    new Concentration(def),
    new Consistency(def),
    new Accuracy(def),
    new Release(def),
    new Coordination(def),
    new Memory(def),
    new SpeedJam(def)
  ];

  // latest/packages/shared/src/fatigue.ts
  var LIGHT_SHARE = 0.2;
  var STRAIN_RATE = 3;
  var STRAIN_CAP = 7 * 60;
  var ONSET_MINUTES = 5 * 60;
  var FULL_MINUTES = 7 * 60;
  var FATIGUE_CB = cubic_bezier_default(0.4, 0, 0.6, 1);
  var PLAY_FLOOR = 0.25;
  var WARM_MINUTES = 90;
  var WARM_EARLY = 30;
  var GEAR_LADDER = 10;
  var GEAR_SPEED = 0.1;
  var GEAR_HOLD = 3;
  var GEAR_DECAY = 0.7;
  var HALF_WARM_MINUTES = 5 * 60;
  var COLD_MINUTES = 6 * 60;
  var COLD_FLOOR = 0.5;
  var COLD_LEVEL = 100;
  var restedFatigue = (fatigue, now, genes = {}, upgrades = 0) => {
    const minutes = fatigue?.minutes ?? 0;
    const rested = Math.max(0, now - (fatigue?.at ?? now)) / 6e4;
    const fast = 1 + (genes.restRate ?? 0);
    const above = Math.max(0, minutes - warmupCurve(upgrades, genes).peakEnd);
    if (rested * fast <= above) return minutes - rested * fast;
    return Math.max(0, minutes - above - (rested - above / fast));
  };
  var ease = (minutes, from, to) => to > from ? FATIGUE_CB((minutes - from) / (to - from)) : Number(minutes >= to);
  var fatigueLevel = (minutes) => {
    const full = Math.min(FULL_MINUTES, STRAIN_CAP);
    return ease(minutes, Math.min(ONSET_MINUTES, full), full);
  };
  var warmGear = (upgrades) => {
    const tiers = Math.max(0, upgrades - GEAR_LADDER);
    return Math.min(upgrades, GEAR_LADDER) + (1 - GEAR_DECAY ** tiers) / (1 - GEAR_DECAY);
  };
  var warmupCurve = (upgrades = 0, genes = {}) => {
    const gear = warmGear(upgrades);
    const hold = gear * GEAR_HOLD + (genes.warmHold ?? 0);
    const cold = Math.min(COLD_MINUTES + hold, STRAIN_CAP);
    const half = Math.min(HALF_WARM_MINUTES + hold, cold);
    const peakEnd = Math.min(WARM_MINUTES + hold, half);
    const warm = Math.min(
      (WARM_MINUTES / (1 + gear * GEAR_SPEED) - WARM_EARLY) / (1 + (genes.warmRate ?? 0)),
      peakEnd
    );
    return {
      warm,
      peakEnd,
      half,
      cold
    };
  };
  var warmup = (minutes, upgrades = 0, genes = {}) => {
    const {
      warm,
      peakEnd,
      half,
      cold
    } = warmupCurve(upgrades, genes);
    if (minutes < warm) return ease(minutes, 0, warm);
    if (minutes < half) return lerp_default(1, 0.5, ease(minutes, peakEnd, half));
    return lerp_default(0.5, 0, ease(minutes, half, cold));
  };
  var SWEET_SPOT = 0.9;
  var BAR_ZONES = [0.4, 0.6, 0.8];
  var crossing = (turned, lo, hi) => {
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (turned(mid)) hi = mid;
      else lo = mid;
    }
    return hi;
  };
  var warmupBar = (minutes, upgrades = 0, genes = {}) => {
    const { warm, peakEnd, cold } = warmupCurve(upgrades, genes);
    const onset = Math.min(ONSET_MINUTES, FULL_MINUTES, STRAIN_CAP);
    const sweetEnd = crossing((m) => warmup(m, upgrades, genes) < SWEET_SPOT, peakEnd, cold);
    const knots = [
      0,
      crossing((m) => warmup(m, upgrades, genes) >= SWEET_SPOT, 0, warm),
      Math.min(sweetEnd, onset),
      onset,
      STRAIN_CAP
    ];
    const at = [0, ...BAR_ZONES, 1];
    let i = 1;
    while (i < knots.length - 1 && minutes > knots[i]) i++;
    const span = knots[i] - knots[i - 1];
    const t = span > 0 ? (minutes - knots[i - 1]) / span : 1;
    return lerp_default(at[i - 1], at[i], Math.min(1, Math.max(0, t)));
  };
  var playedStrain = (minutes, strained, genes = {}) => {
    const rate = STRAIN_RATE * (1 - (genes.strainRate ?? 0));
    return minutes > 0 ? minutes * lerp_default(-1, rate, ease(strained / minutes, LIGHT_SHARE, 1)) : 0;
  };
  var afterPlay = (before, minutes, strained, now, genes = {}, upgrades = 0) => {
    const rested = restedFatigue(before, now - minutes * 6e4, genes, upgrades);
    const next = rested + playedStrain(minutes, strained, genes);
    return {
      at: now,
      minutes: Math.min(STRAIN_CAP, Math.max(0, next))
    };
  };
  var keptShare = (level, fatigue, warm = 1) => {
    const cold = lerp_default(1, COLD_FLOOR, Math.min(1, level / COLD_LEVEL));
    return lerp_default(1, PLAY_FLOOR, fatigue) * lerp_default(cold, 1, warm);
  };

  // latest/packages/shared/src/rulesets/mania/4k/tiring.ts
  var tireSkill = (skill, fatigue, warm = 1) => {
    if (!PHYSICAL_SKILLS.includes(skill.name)) return;
    const kept = keptShare(skill.playLevel(), fatigue, warm);
    if (kept >= 1) return;
    const { level, xp } = xpGivesLevel(heldTotal(skill.level.get(), skill.xp.get()).mul(kept));
    skill.level.set(level);
    skill.xp.set(xp);
    skill.lifetimeXp.set(skill.lifetimeXp.get().mul(kept));
  };

  // latest/packages/shared/src/rulesets/mania/7k/skills.ts
  var Skills7k = [
    "accuracy",
    "speed",
    "stamina",
    "jacks",
    "independence",
    "ln",
    "technical",
    "focus",
    "sv",
    "memory"
  ];
  var SKILL_7K = mapped(Skills7k);
  var PHYSICAL_SKILLS_7K = [
    SKILL_7K.speed,
    SKILL_7K.stamina,
    SKILL_7K.jacks,
    SKILL_7K.ln
  ];
  var MINDBLOCK_SKILLS_7K = Skills7k.filter((s) => !PHYSICAL_SKILLS_7K.includes(s) && s !== SKILL_7K.memory);

  // latest/packages/shared/src/rulesets/mania/7k/modXp.ts
  var HR_ACCURACY_XP_7K = 1.1;
  var modXpMultipliers7k = (mods) => {
    const multipliers = evenModXp(Skills7k, mods);
    if (mods.includes("HR")) multipliers[SKILL_7K.accuracy] *= HR_ACCURACY_XP_7K;
    return multipliers;
  };

  // latest/packages/shared/src/rulesets/mania/7k/bots/character.ts
  var STANDS_FOR = {
    accuracy: "accuracy",
    speed: "speed",
    stamina: "stamina",
    jackspeed: "jacks",
    coordination: "independence",
    release: "ln",
    reading: "technical",
    consistency: "focus",
    concentration: "focus",
    speedjam: "sv",
    memory: "memory"
  };
  var standingFor = (xp4k) => {
    const xp = Object.fromEntries(Skills7k.map((s) => [s, 0]));
    for (const [skill, gained] of Object.entries(xp4k)) {
      xp[STANDS_FOR[skill]] += gained;
    }
    return xp;
  };
  var skillsAt = ({
    progress,
    fatigue,
    warm,
    plays
  }) => makeOrderedSkills().map((skill) => {
    const p = progress(STANDS_FOR[skill.name]);
    skill.apply(p);
    skill.lifetimeXp.set(p.lifetimeXp);
    tireSkill(skill, fatigue, warm);
    if (skill instanceof Memory) skill.timesPlayed.set(plays);
    return skill;
  });
  var Bot7k = class extends Bot {
    bot;
    skills;
    constructor(play) {
      super();
      this.bot = new CharacterBot(skillsAt(play));
      this.skills = Skills7k.map((name) => {
        const skill = new SkillState(name);
        const p = play.progress(name);
        skill.apply(p);
        void skill.lifetimeXp.set(p.lifetimeXp);
        return skill;
      });
    }
    generateEvents(ctx) {
      return this.bot.generateEvents(ctx);
    }
    pressOffset(note) {
      return this.bot.pressOffset(note);
    }
    releaseOffset(note) {
      return this.bot.releaseOffset(note);
    }
    strainsAt(t) {
      const strains = {};
      for (const [skill, strain] of Object.entries(this.bot.strainsAt(t))) {
        const name = STANDS_FOR[skill];
        strains[name] = Math.max(strains[name] ?? 0, strain);
      }
      return strains;
    }
    strainedShare(thresholds) {
      return this.bot.strainedShare(Object.fromEntries(
        Object.keys(STANDS_FOR).filter((skill) => thresholds[STANDS_FOR[skill]] !== void 0).map((skill) => [skill, thresholds[STANDS_FOR[skill]]])
      ));
    }
    getSkillsXP(length, score) {
      return standingFor(this.bot.getSkillsXP(length, score));
    }
    /** {@link getSkillsXP} unfloored: the same for anyone at that level. */
    getRawXP(length, score) {
      return standingFor(this.bot.getRawXP(length, score));
    }
    progression;
    /** Earn the play's xp on the bot's skills: a local play's gains. */
    applyProgression(length, score, xpMultiplier = 1, mods = [], perSkill = {}) {
      if (this.progression) return this.progression;
      const modded = modXpMultipliers7k(mods);
      const xp = scaleXp(this.getRawXP(length, score), (name) => this.skills.find((s) => s.name === name).xpMultiplier().mul(modded[name] * Math.max(1, xpMultiplier) * (perSkill[name] ?? 1)));
      this.progression = this.skills.map((skill) => {
        const gained = xp[skill.name];
        const fromLevel = skill.level.get();
        const fromXp = skill.xp.get();
        const levels = skill.gainXP(gained);
        return {
          skill: skill.name,
          gained,
          fromLevel,
          fromXp,
          toLevel: skill.level.get(),
          toXp: skill.xp.get(),
          levels
        };
      });
      return this.progression;
    }
  };

  // latest/packages/shared/src/rulesets/mania/7k/sim.ts
  var sim7k = { bot: (play) => new Bot7k(play) };

  // latest/packages/shared/src/rulesets/mania/4k/sim.ts
  var skillsFor = ({
    progress,
    fatigue,
    warm,
    plays
  }) => {
    const skills = makeOrderedSkills();
    for (const skill of skills) {
      const p = progress(skill.name);
      skill.apply(p);
      skill.lifetimeXp.set(p.lifetimeXp);
      tireSkill(skill, fatigue, warm);
      if (skill instanceof Memory) skill.timesPlayed.set(plays);
    }
    return skills;
  };
  var sim4k = {
    bot: (play) => new CharacterBot(skillsFor(play))
  };

  // latest/packages/shared/src/rulesets/mania/beat_snap.ts
  var SNAP_DIVISORS = [1, 2, 3, 4, 6, 8, 12, 16];
  var SNAP_TOLERANCE_MS = 3;
  function gcd(a, b) {
    while (b) [a, b] = [b, a % b];
    return a || 1;
  }
  var beatSnap = (time, timingPoints) => {
    let lo = 0;
    let hi = timingPoints.length;
    while (lo < hi) {
      const mid = lo + hi >> 1;
      if (timingPoints[mid].startTime <= time) lo = mid + 1;
      else hi = mid;
    }
    const tp = timingPoints[lo - 1] ?? timingPoints[0];
    if (!tp || tp.beatLength <= 0) return 0;
    const beats = (time - tp.startTime) / tp.beatLength;
    let frac = beats - Math.floor(beats);
    if (frac < 0) frac += 1;
    for (const d of SNAP_DIVISORS) {
      const k = Math.round(frac * d);
      if (Math.abs(frac - k / d) * tp.beatLength <= SNAP_TOLERANCE_MS) {
        return d / gcd((k % d + d) % d, d);
      }
    }
    return 0;
  };
  var beat_snap_default = beatSnap;

  // latest/packages/shared/src/rulesets/mania/bots/replay.ts
  var ReplayBot = class extends Bot {
    offsets;
    byId = /* @__PURE__ */ new Map();
    /** inputs already turned into events, keyed `id:tail` so re-sent offsets are ignored */
    seen = /* @__PURE__ */ new Set();
    constructor(offsets) {
      super();
      this.offsets = [...offsets];
    }
    // unused - generateEvents is overridden to emit from the streamed offsets
    pressOffset() {
      return 0;
    }
    releaseOffset() {
      return 0;
    }
    generateEvents(ctx) {
      for (const note of ctx.notes) this.byId.set(note.getId(), note);
      const events = this.build(this.offsets);
      ctx.inputs = events;
      events.sort((a, b) => a.time - b.time);
      return events;
    }
    /** Fold a streamed chunk of offsets in, returning the input events it adds. */
    addOffsets(offsets) {
      return this.build(offsets);
    }
    build(offsets) {
      const events = [];
      for (const o of offsets) {
        const key = `${o.id}:${o.tail ? 1 : 0}`;
        if (this.seen.has(key)) continue;
        const note = this.byId.get(o.id);
        if (!note) continue;
        this.seen.add(key);
        const off = o.offset == null ? Infinity : o.offset;
        events.push({
          time: (o.tail ? note.endTime : note.time) + off,
          column: note.column,
          action: o.tail ? "release" : "press",
          note,
          tail: !!o.tail,
          ignore: !isFinite(off)
        });
      }
      return events;
    }
  };

  // latest/packages/shared/src/rulesets/mania/xpScore.ts
  var xpScore = (chart2, game, options) => {
    if (windowScale(options.mods ?? []) === 1) return game.score;
    const plain = new ManiaGame(chart2, new ReplayBot(game.replayOffsets()), {
      ...options,
      mods: [],
      noFail: true
    });
    plain.update(plain.songEndMs + 1e3);
    return plain.score;
  };

  // LocalSim/engine.js
  var skillNames = (k) => k === 7 ? Skills7k : Skills;
  var finite = (x, f = 0) => Number.isFinite(+x) ? +x : f;
  function profile(k, source, minutes = 0, genes = {}, generation = 1) {
    const skills = {};
    for (const name of skillNames(k)) {
      const s = source?.[name];
      if (!s || !Number.isFinite(+(s.xp_level ?? s.level))) throw Error("\u7F3A\u5C11\u6280\u80FD " + name);
      const level = Math.trunc(Math.max(0, finite(s.xp_level ?? s.level)));
      const xp = Big.from(s.xp ?? 0);
      const lifetimeXp = Big.from(s.total_xp ?? s.lifetimeXp ?? heldTotal(level, xp));
      skills[name] = { level, xp, lifetimeXp, prestige: Math.max(0, finite(s.prestige)), upgrades: Math.max(0, finite(s.upgrades)), overdrive: Big.from(s.overdrive ?? 0) };
    }
    return { keys: k, skills, minutes: Math.max(0, Math.min(420, finite(minutes))), genes, generation: finite(generation, 1) };
  }
  function addXp(p, gains) {
    for (const [key, skill] of Object.entries(p.skills)) {
      const amount = Math.max(0, finite(gains?.[key]));
      if (!amount) continue;
      const next = gainLevels(skill.level, skill.xp, amount);
      skill.level = next.level;
      skill.xp = next.xp;
      skill.lifetimeXp = skill.lifetimeXp.add(amount);
    }
  }
  function chart(keys, od, hp, objects, points = [], bpm = 0) {
    if (![4, 7].includes(keys) || !objects?.length || objects.length > 12e4) throw Error("\u4EC5\u652F\u6301\u6709\u5B8C\u6574\u7269\u4EF6\u7684 4K / 7K \u5355\u66F2");
    const reds = [], greens = [];
    for (const [t, b, m, omit] of points) {
      if (!Number.isFinite(t) || !Number.isFinite(b) || !b) continue;
      if (b > 0) reds.push({ startTime: t, beatLength: b, beatLengthUnlimited: b, bpm: 6e4 / b, meter: Math.max(1, finite(m, 4)), omitFirstBarline: !!omit });
      greens.push({ startTime: t, scrollSpeedUnlimited: b > 0 ? 1 : -100 / b });
    }
    if (!reds.length) reds.push({ startTime: 0, beatLength: 500, beatLengthUnlimited: 500, bpm: 120, meter: 4 });
    for (const arr of [reds, greens]) arr.sort((a, b) => a.startTime - b.startTime);
    const notes = objects.map(({ column, time, end }) => {
      if (!Number.isInteger(column) || column < 0 || column >= keys || !Number.isFinite(time) || Math.abs(time) > 864e5 || end > 864e5) throw Error("\u8C31\u9762\u7269\u4EF6\u6570\u636E\u65E0\u6548");
      if (!(end > time)) end = void 0;
      return { column, time, end, snap: beat_snap_default(time, reds), endSnap: end === void 0 ? void 0 : beat_snap_default(end, reds), sounds: [] };
    }).sort((a, b) => a.time - b.time || a.column - b.column);
    const last = notes.at(-1);
    const duration = last.end ?? last.time;
    if (!(duration > 0)) throw Error("\u8C31\u9762\u65F6\u957F\u65E0\u6548");
    if (!(bpm > 0)) {
      const spans = /* @__PURE__ */ new Map();
      reds.forEach((r, i) => spans.set(r.bpm, (spans.get(r.bpm) || 0) + Math.max(0, (reds[i + 1]?.startTime ?? duration) - r.startTime)));
      bpm = [...spans].sort((a, b) => b[1] - a[1])[0][0];
    }
    const scroll = stableScroll({ bpmUnlimited: bpm, difficulty: { clockRate: 1 }, controlPoints: { timingPoints: reds, effectPoints: greens } });
    const timing = reds.map(({ startTime: time, beatLength, meter, omitFirstBarline }) => ({ time, beatLength, meter, omitFirstBarline }));
    return { keys, od: Math.max(0, Math.min(10, finite(od, 8))), hp: Math.max(0, Math.min(10, finite(hp, 8))), notes, decorations: [], timing, scroll, camera: stableCamera(scroll), duration };
  }
  function unpack(c) {
    if (!c?.tails || !c.heads?.length || c.tails.length !== c.heads.length) throw Error("\u672A\u7F13\u5B58\u5B8C\u6574\u8C31\u9762");
    return chart(c.keys, c.fullOD ?? c.od, c.fullHP ?? c.hp, Array.from(c.heads, (head, i) => {
      const time = c.firstTime + (head >>> 4);
      return { column: head & 7, time, end: c.tails[i] ? time + c.tails[i] : void 0 };
    }), c.timingData);
  }
  function trialFactory(c, p, rate = 1, mods = [], plays = 0) {
    if (c.keys !== p.keys || !(rate >= 0.25 && rate <= 3)) throw Error("\u952E\u6570\u6216\u500D\u7387\u4E0D\u7B26");
    const k = c.keys, gear = p.skills.stamina.upgrades;
    const thresholds = Object.fromEntries((k === 7 ? PHYSICAL_SKILLS_7K : PHYSICAL_SKILLS).map((s) => [s, s === "coordination" ? 0.3 : 0.2]));
    const options = { rate, mods: modsFor(cleanMods(mods), "mania" + k + "k"), divine: p.generation >= 2 };
    const context = { progress: (name) => p.skills[name], fatigue: fatigueLevel(p.minutes), warm: warmup(p.minutes, gear, p.genes), plays: Math.max(0, finite(plays)) };
    return () => {
      const bot = (k === 7 ? sim7k : sim4k).bot(context);
      const game = new ManiaGame(c, bot, options);
      options.hpMultiplier = game.hpMultiplier;
      game.update(game.songEndMs + 1e3);
      const s = game.score, length = c.duration / rate;
      const share = Math.min(1, bot.strainedShare(thresholds) / 0.4);
      const raw = s.failed || !isRankedMods(options.mods) ? {} : bot.getRawXP(length, xpScore(c, game, options));
      let minHp = 100, lowAt = 0, drop = 0, dropAt = 0, left = 0;
      for (let i = 0; i < game.hits.length; i++) {
        const h = game.hits[i];
        if (h.hp < minHp) {
          minHp = h.hp;
          lowAt = h.time;
        }
        while (left < i && game.hits[left].time < h.time - 5e3) left++;
        const loss = (left ? game.hits[left - 1].hp : 100) - h.hp;
        if (loss > drop) {
          drop = loss;
          dropAt = h.time;
        }
      }
      return { minHp, lowAt, drop, dropAt, failed: s.failed, acc: 100 * s.accuracy, miss: s.MISS, share, raw, length, grade: s.grade, judged: s.judged, elapsed: s.failed ? Math.min(length, Math.max(0, game.hits.at(-1)?.time ?? 0)) : length };
    };
  }
  var quantile = (a, q) => a.length ? a[Math.round(q * (a.length - 1))] : null;
  function summary(samples) {
    const n = samples.length, ok = samples.filter((s) => !s.failed), pass = ok.length;
    if (!n) throw Error("\u65E0\u6A21\u62DF\u6570\u636E");
    const p = pass / n, z = 1.959964, d = 1 + z * z / n, mid = (p + z * z / (2 * n)) / d, r = z * Math.sqrt((p * (1 - p) + z * z / (4 * n)) / n) / d;
    const acc = ok.map((s) => s.acc).sort((a, b) => a - b), miss = ok.map((s) => s.miss).sort((a, b) => a - b);
    const raw = {};
    for (const s of ok) for (const [k, x] of Object.entries(s.raw)) raw[k] = (raw[k] || 0) + x / pass;
    const completed = pass ? ok : samples;
    const share = completed.reduce((a, b) => a + b.share, 0) / completed.length;
    const dist = (name, src = samples, q = 0.5) => quantile(src.map((r2) => r2[name]).filter(Number.isFinite).sort((a, b) => a - b), q);
    return {
      hp10: dist("minHp", samples, 0.1),
      hp50: dist("minHp"),
      lowAt: dist("lowAt"),
      loss5: dist("drop"),
      dropAt: dist("dropAt"),
      death: dist("elapsed", samples.filter((r2) => r2.failed)),
      n,
      pass,
      p,
      elapsed: samples.reduce((a, s) => a + s.elapsed, 0) / n,
      lo: Math.max(0, mid - r),
      hi: Math.min(1, mid + r),
      low: quantile(acc, 0.1),
      med: quantile(acc, 0.5),
      high: quantile(acc, 0.9),
      miss: quantile(miss, 0.5),
      share,
      raw,
      length: samples[0].length
    };
  }
  async function sample(c, p, rate, mods, plays, count, valid = () => true, progress = () => {
  }) {
    const trial = trialFactory(c, p, rate, mods, plays), rows = [];
    for (let i = 0; i < count; i++) {
      if (!valid()) return null;
      rows.push(trial());
      progress(i + 1);
      if (i < count - 1) await new Promise((done) => setTimeout(done, 4));
    }
    return valid() ? summary(rows) : null;
  }
  async function query(text, values = []) {
    try {
      const result = (await globalThis.db?.read((d) => d.exec(text, values)))?.[0];
      return result?.values.map((row) => Object.fromEntries(result.columns.map((k, i) => [k, row[i]]))) || [];
    } catch {
      return [];
    }
  }
  async function memory(keys, id, bid, fallback = 0) {
    if (!globalThis.db?.read || !id || !bid) return fallback;
    const info = (await query(keys === 7 ? "SELECT memoryForgetAt,memoryResetAt FROM character_mania7k WHERE characterId=?" : "SELECT memoryForgetAt,memoryResetAt FROM character WHERE id=?", [id]))[0];
    if (!info) return fallback;
    const since = Number(info?.memoryResetAt) || 0, params = [id, bid, since];
    let forget = [];
    try {
      forget = JSON.parse(info.memoryForgetAt).filter((t) => t >= since);
    } catch {
    }
    const played = await query("SELECT playedAt AS t FROM score WHERE characterId=? AND beatmapId=? AND playedAt>=?", params);
    const failed = await query("SELECT playedAt AS t,share FROM memory_fail WHERE characterId=? AND beatmapId=? AND playedAt>=?", params);
    return recall([...played.map((a) => +a.t), ...failed.map((a) => ({ at: +a.t, share: +a.share }))], forget);
  }
  function jackInterval(p) {
    const skill = new JackSpeed(), a = p.skills.jacks;
    skill.apply(a);
    skill.lifetimeXp.set(a.lifetimeXp);
    tireSkill(skill, fatigueLevel(p.minutes), warmup(p.minutes, p.skills.stamina.upgrades, p.genes));
    return 1e3 / JackSpeed.computeForLevel(mapLevel(skill.effectiveLevel())).max;
  }
  return __toCommonJS(engine_exports);
})();

// Only numerical skill data crosses the local add-on boundary. No tokens, names or paths.
function publishSimSkills(d){
 try{
  if(!d.characterId||!d.liveProfile||d.liveProfile.cached||!d.warmup?.live)return;
  const skills={};
  for(const name of SKILLS_7K){
   const s=d.skillDetails[name]; if(!Number.isFinite(s?.level))return;
   const {level,xp,lifetimeXp,prestige,upgrades,overdrive}=s;
   skills[name]={level,xp,lifetimeXp,prestige,upgrades,overdrive};
  }
  localStorage.setItem("skillpilot:sim:7:"+d.characterId,JSON.stringify({at:d.liveProfile.fetchedAt,skills,
   generation:d.liveProfile.rawMe?.generation??d.liveProfile.rawV1?.generation??1,
   minutes:d.warmup.minutes,genes:d.warmProfile.warmGenes}));
  sessionStorage.setItem("skillpilot:sim-owner:7",String(d.characterId));
  sessionStorage.setItem("skillpilot:sim-time:7",String(d.liveProfile.fetchedAt));
 }catch{}
}
function reviewSignature(d){
 return JSON.stringify([d.characterId,d.liveProfile?.rawMe?.generation,d.warmProfile?.warmGenes,
  Math.floor((d.warmup?.minutes??-1)/5),SKILLS_7K.map(k=>{
   const s=d.skillDetails?.[k];return [s?.level,s?.prestige,s?.upgrades,s?.overdrive,Math.floor(spEffectiveLevelOf(s)*4)];})]);
}
function playbackProfile(data){
 const g=data.warmProfile?.warmGenes||{},curve=LocalMania.warmupCurve(data.skillDetails?.stamina?.upgrades||0,g);
 const start=data.warmup?.live?data.warmup.minutes:null;
 return LocalMania.profile(7,data.skillDetails,Number.isFinite(start)?start:(curve.warm+curve.peakEnd)/2,g,
  data.liveProfile?.rawMe?.generation??data.liveProfile?.rawV1?.generation??data.liveProfile?.generation??1);
}
function historyGains(data,e,k,minutes,raw){
 const out={},recent=data.xpPace?.comboXp?.get(k)?.recent;
 const mods=LocalMania.modXpMultipliers7k(normalizeMods(e.mods).split(","));
 for(const key of SKILLS_7K){
  const arr=recent?.[key];
  let v=arr?.length?median(arr):e.medGains?.[key];
  if(!Number.isFinite(v)){
   const skill=data.skillDetails[key];
   const mult=skill.xpMultiplier??LocalMania.skillXPMultiplier(skill.upgrades||0,Number(skill.overdrive)||0,skill.prestige||0).toNumber();
   v=(raw[key]||0)*mods[key]*mult;
  }
  v=Number(v)||0;
  if(spIsPhysicalSkill("mania7k",key))v*=spXpKept(spFatigueOf(minutes));
  if(key===e.source && e.expXp>0)v=e.expXp/(e.repeat||1);
  out[key]=Math.max(0,v);
 }
 return out;
}
function reviewFilters(rows,prior){
 const filters=new Map(prior||[]),seen=new Map();
 for(const r of rows){
  if((!r.n&&!r.insight)||!r.k||r.mods.includes("NF"))continue;
  const x=seen.get(r.k)||{avoid:false,share:0,count:0,primary:r.primary};
  x.avoid ||= Boolean(r.avoid || r.insight?.passed===false);
  x.noWarm ||= Boolean(r.insight?.trend!=null && r.insight.trend<=0);
  if(r.offer)x.offer=r.offer;
  if(Number.isFinite(r.share))x.share=((x.share||0)*x.count+r.share)/++x.count;
  if(!x.count||(r.xpReview&&!r.offer))delete x.share;
  seen.set(r.k,x);
 }
 for(const [k,v] of seen){
  if(!v.offer&&!v.avoid&&!v.noWarm&&v.share==null)continue;
  if(v.offer)for(const [key,f] of filters)if(f.offer?.skill===v.offer.skill)filters.set(key,{...f,offer:undefined});
  const old=filters.get(k);
  filters.set(k,{...old,...v,noWarm:Boolean(v.noWarm||old?.noWarm),avoid:Boolean(v.avoid||old?.avoid)});
 }
 return filters;
}
async function simulateOrder(data,entries,{count=8,gap=0,independent=false,xpReview=false,valid=()=>true,tick=()=>{}}={}){
 const sim=LocalMania,fit=calibrationFor(data),plays={...data.playedBidCounts},results=[];
 let p=playbackProfile(data);
 const gear=p.skills.stamina.upgrades,g=p.genes;
 const rest=(m,ms)=>sim.restedFatigue({minutes:m,at:0},ms,g,gear);
 const bar=m=>100*sim.warmupBar(m,gear,g);
 const plan=entries.flatMap(e=>Array.from({length:independent?1:clamp(Math.floor(+e.repeat||1),1,100)},()=>e));
 const recent=new Map(),playedAt=new Map(); let elapsed=0;
 for(const a of data.passStats?.historyRows||[]){
  if(!recent.has(a.k))recent.set(a.k,[]);
  if(a.acc>0)recent.get(a.k).push(a.acc);
 }
 for(const [idx,e] of plan.entries()){
  if(!valid())break;
  if(independent)p=playbackProfile(data);
  const bid=Number(e.bid),rate=Number(e.rate),mods=normalizeMods(e.mods),k=sampleKey(bid,rate,mods);
  const row={idx:idx+1,bid,title:e.title||metaCache.get(bid)?.title||String(bid),rate,mods,k};
  tick(results,idx,plan.length,0);
  try{
   if(e.follow||!rate||legalRate(rate,speedSteps(data.skillDetails.speed))!==rate)throw Error('跟随倍率或尚未解锁');
   if(!chartCache.get(bid)?.tails)await ensureChartsLoaded([bid]);
   if(!valid())break;
   const c=chartCache.get(bid),chart=sim.unpack(c);
   
   const leadSec = Number.isFinite(c.durSec) && Number.isFinite(c.strainSec) ? Math.max(0, c.durSec - c.strainSec) : 0;
   if(!independent)p.minutes=rest(p.minutes,1000*(LEAD_SEC+leadSec/rate));
   row.start=bar(p.minutes);
   if(!playedAt.has(bid)){
    plays[bid]=await sim.memory(7,data.characterId,bid,plays[bid]||0);
    playedAt.set(bid,0);
   }
   const remembered=sim.decayed(plays[bid],elapsed-playedAt.get(bid));
   const s=await sim.sample(chart,p,rate,mods.split(","),remembered,count,valid,n=>tick(results,idx,plan.length,n));
   if(!s)break;
   const stats=data.passStats?.comboPassStats?.get(k);
   const quality=data.passStats?.quality?.get(k);
   const history=quality?.stage==="earlier"?[]:((stats?.personal?stats.recentAccs:recent.get(k))||[]).slice(-5);
   const lv=SP_PHYSICAL_SKILLS.mania7k.map(key=>{
    const a=p.skills[key];return spEtMappedLevel(sim.effectiveLevelOf(a.level,a.xp,a.prestige));
   });
   const known=data.xpPace?.strainByKey?.get(k);
   const calibrated=fit?.(k,s.share,lv);
   const share=calibrated?.direct?calibrated.share:known??calibrated?.share??s.share;
   const gains=historyGains(data,e,k,p.minutes,s.raw);
   const primary=Object.keys(s.raw).filter(key=>s.raw[key]>0).sort((a,b)=>s.raw[b]-s.raw[a])[0]||null;
   const played=s.length/60000;
   const onPass=mods.includes("NF")?rest(p.minutes,s.length):sim.afterPlay({minutes:p.minutes,at:0},played,played*share,s.length,g,gear).minutes;
   const failMs=s.pass===count?0:(s.elapsed-s.p*s.length)/(1-s.p);
   const expected=s.p*onPass+(1-s.p)*rest(p.minutes,Math.max(0,failMs));
   const safeHistory=quality?.stage==="near" && history.length>=2 && stats?.recent?.length>=2 && stats.recent.slice(-2).every(Boolean);
   const mismatch=!!(e.source && primary && primary!==e.source && (s.raw[e.source]||0)<s.raw[primary]*.35);
   const nf=mods.includes("NF");
   Object.assign(row,s,{publicShare:s.share,share,primary,mismatch,target:e.source,historyAcc:history.length?median(history):null,
    heatSource:calibrated?.direct||known!=null?"实测":calibrated?"相似":"公开",end:bar(expected),
    avoid:!nf && (frontBanned(frontBans(data.characterId),bid,rate,mods)||stats?.recent?.at(-1)===false||
      (!safeHistory&&(s.p<.875||s.hp10<8||(!xpReview&&mismatch&&(independent||e.explore))))),
    speed:sim.effectiveLevelOf(p.skills.speed.level,p.skills.speed.xp,p.skills.speed.prestige)});
   if(!independent){
    p.minutes=rest(expected,gap*1000);
    if(!mods.includes("NF"))sim.addXp(p,Object.fromEntries(Object.entries(gains).map(([a,x])=>[a,x*s.p])));
    elapsed+=s.elapsed+1000*(gap+LEAD_SEC);
    plays[bid]=remembered+Math.min(1,s.elapsed/s.length);
    playedAt.set(bid,elapsed);
   }
  }catch(err){
   row.error=String(err.message||err);
   if(!independent && Number.isFinite(e.simMin))p.minutes=e.simMin;
   else if(!independent)row.stop=true;
  }
  results.push(row);
  tick(results,idx+1,plan.length,0);
  if(row.stop)break;
  await new Promise(r=>setTimeout(r,5));
 }
 return results;
}

// ─── Throttled Manual 7K Insight Review & Safe Passive Selection Portal Observer (3.10) ─
const insightTTL = 60000;
const passiveInsightHints = new Map(); // key: cid|gen|bid|rate|mods -> { trend, passed, tier, at, geneSig }

function spAttachPassiveInsightObserver(getHost, getData) {
 if (typeof document === "undefined" || typeof MutationObserver === "undefined" || !document.body) return () => {};
 let cardObserver = null, observedCard = null, debounceTimer = null;
 const clearCard = () => {
  if (debounceTimer) { clearTimeout(debounceTimer); debounceTimer = null; }
  if (cardObserver) { cardObserver.disconnect(); cardObserver = null; }
  observedCard = null;
 };
 const extractConfirmedCombo = () => {
  // 3.10 strict rule: ONLY accept when selection explicitly locks (bid, rate, mods); NEVER infer from active/previous play!
  const host = getHost?.();
  const st = host?.state?.current?.();
  if (!st || st.open) return null;
  const sel = st.selection || st.selectedBeatmap || st.hoveredBeatmap || null;
  const bid = Number(sel?.beatmapId ?? sel?.id ?? 0);
  const rawRate = sel?.lockedRate ?? sel?.rate ?? st.selectedRate;
  const rawMods = sel?.lockedMods ?? sel?.mods ?? st.selectedMods;
  if (!(Number.isSafeInteger(bid) && bid > 0) || !(Number(rawRate) > 0) || rawMods == null) return null;
  const d = getData?.();
  if (!d?.characterId || host?.clientLiveRuleset?.() !== "mania7k") return null;
  if (st.characterId != null && Number(st.characterId) > 0 && Number(st.characterId) !== Number(d.characterId)) return null;
  const steps = speedSteps(d.skillDetails?.speed);
  const rate = legalRate(Number(rawRate), steps);
  if (Math.abs(rate - Number(rawRate)) > 0.001) return null;
  const mods = normalizeMods(Array.isArray(rawMods) ? rawMods.join(",") : String(rawMods));
  if (mods.includes("NF")) return null;
  const gen = Number(d.liveProfile?.rawMe?.generation ?? d.liveProfile?.generation ?? 0);
  const geneSig = skillGeneKey(st.genetics || d.liveProfile?.genetics);
  return { cid: d.characterId, gen, geneSig, bid, rate, mods, k: sampleKey(bid, rate, mods) };
 };
 const readCard = () => {
  debounceTimer = null;
  const el = observedCard;
  if (!el || !el.isConnected || el.classList.contains("is-leaving") || el.classList.contains("is-stale") || el.classList.contains("is-loading")) return;
  const inner = el.querySelector(".insight");
  if (!inner || inner.classList.contains("is-stale") || inner.classList.contains("is-loading") || inner.querySelector(".insight__ph, .is-loading, .is-stale")) return;
  const combo = extractConfirmedCombo();
  if (!combo) return;
  const litCnt = inner.querySelectorAll(".insight__head .insight__track .is-lit").length;
  if (litCnt < 1) return;
  const arrows = inner.querySelector(".insight__arrows");
  const trend = arrows ? (arrows.classList.contains("is-up") ? 1 : arrows.classList.contains("is-down") ? -1 : 0) : null;
  const key = `${combo.cid}|${combo.gen}|${combo.k}`;
  passiveInsightHints.set(key, { cid: combo.cid, gen: combo.gen, k: combo.k, tier: litCnt, trend, geneSig: combo.geneSig, at: Date.now() });
  if (passiveInsightHints.size > 400) {
   const firstKey = passiveInsightHints.keys().next().value;
   if (firstKey) passiveInsightHints.delete(firstKey);
  }
 };
 const watchCard = (cardEl) => {
  if (observedCard === cardEl) return;
  clearCard();
  observedCard = cardEl;
  cardObserver = new MutationObserver(() => {
   if (debounceTimer) clearTimeout(debounceTimer);
   debounceTimer = setTimeout(readCard, 160);
  });
  cardObserver.observe(cardEl, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  debounceTimer = setTimeout(readCard, 180);
 };
 const bodyObserver = new MutationObserver((mutations) => {
  for (const m of mutations) {
   for (const n of m.removedNodes) {
    if (n === observedCard) clearCard();
   }
   for (const n of m.addedNodes) {
    if (n?.nodeType === 1 && n.classList?.contains("card-insight")) {
     watchCard(n);
    }
   }
  }
 });
 bodyObserver.observe(document.body, { childList: true });
 const existing = document.body.querySelector(":scope > .card-insight");
 if (existing) watchCard(existing);
 return () => {
  bodyObserver.disconnect();
  clearCard();
 };
}

function insightText(a){
 if(!a)return "";
 if(a.tier===0)return "Insight T0 · 未解锁";
 if(!a.tier)return "Insight · "+(a.note||"不可用");
 const heat=a.trend==null?"":a.trend>0?"升温":a.trend<0?"降温":"持平";
 return ["Insight T"+a.tier,a.passed?"单次通过":"单次失败",heat,a.top?.join("/")].filter(Boolean).join(" · ");
}
function insightParse(a){
 if(a?.tier===0)return {tier:0};
 if(!Number.isInteger(a?.tier)||a.tier<1||a.tier>5||typeof a.passed!=="boolean")return null;
 const w=a.warmup;
 const trend=w?.tier>=1&&w.tier<=5&&Number.isInteger(w.trend)&&Math.abs(w.trend)<=3?w.trend:null;
 const xp={};
 if(a.passed)for(const sk of SKILLS_7K){
  const b=a.xp?.[sk];
  if(!Number.isInteger(b?.tier)||b.tier<2||b.tier>5||![b.lo,b.hi].every(x=>
    ["number","string"].includes(typeof x)&&String(x).trim()&&Number.isFinite(+x)&&+x>=0)||+b.hi<+b.lo||
    (b.tier===5&&+b.lo!==+b.hi))continue;
  xp[sk]={tier:b.tier,lo:+b.lo,hi:+b.hi};
 }
 const mind=Number.isFinite(a.mindblock)&&a.mindblock>=.25&&a.mindblock<=1?a.mindblock:null;
 return {tier:a.tier,passed:a.passed,trend,xp,mind,perfect:a.grade==="XX"||a.grade==="X",top:Array.isArray(a.top)?a.top.filter(s=>SKILLS_7K.includes(s)).slice(0,3):[]};
}
function insightSpeed(s){
 return [s?.upgrades,s?.prestige].every(v=>Number.isSafeInteger(v)&&v>=0)?speedSteps(s):-1;
}
function insightReady(d){
 return Boolean(d?.ruleset==="mania7k"&&d.characterId>0&&d.warmup?.live&&!d.liveProfile?.cached&&
  +d.liveProfile?.rawMe?.character_id===d.characterId&&insightSpeed(d.skillDetails?.speed)>=0);
}
function insightOptions(d,rows,front=false,compare=false){
 const options=new Map(),steps=insightSpeed(d.skillDetails?.speed),bans=frontBans(d.characterId);
 if(steps<0)return [];
 for(const [i,r] of rows.entries()){
  const bid=Number(r.bid),rate=Number(r.rate),mods=normalizeMods(r.mods),k=sampleKey(bid,rate,mods);
  if(!Number.isSafeInteger(bid)||bid<=0||r.avoid||r.error||r.why||r.follow||r.insight?.passed===false||
     !(d.playedBidCounts?.[bid]>0)||!(rate>0)||legalRate(rate,steps)!==rate||mods.includes("NF")||
     normalizeMods(r.mods||"")!==mods||frontBanned(bans,bid,rate,mods))continue;
  const meta=metaCache.get(bid);
  if(meta?.keys!==7||(meta.status&&!["ranked","approved","loved","1","2","4"].includes(String(meta.status).toLowerCase())))continue;
  const recent=d.passStats?.comboPassStats?.get(k)?.recent||[];
  if(recent.at(-1)===false)continue;
  const safe=d.passStats?.quality?.get(k)?.stage==="near"&&recent.length>=2&&recent.slice(-2).every(Boolean);
  const s=r.s||r,weak=s.n>0&&(s.pass<s.n||s.hp10<(r.minHp||8)+14);
  const heat=!front&&!r.independent&&r.heatSource!=="实测"&&(r.end>r.start);
  const unexplored=!recent.length&&(front||r.explore||r.independent);
  if(!compare&&(safe||(!weak&&!unexplored&&!r.mismatch))&&!heat)continue;
  const priority=4*Number(weak)+3*Number(!!r.mismatch)+2*Number(!!heat)+
    Number(!!unexplored)+Math.min(2,Math.log2(Math.max(1,r.repeat||1))*.4)-Math.min(.9,i*.01);
  const prev=options.get(k);
  if(!prev||priority>prev.priority)options.set(k,{bid,rate,mods,k,priority,i});
 }
 return [...options.values()].sort((a,b)=>b.priority-a.priority);
}
function insightQueue(d,entries){
 return entries.map((e,i)=>({...e,idx:i+1,k:sampleKey(e.bid,e.rate,e.mods),quick:true,mods:e.mods||""}));
}
function insightBackoff(header,now){
 const ms=Number.isFinite(Number(header))?1000*Number(header):Date.parse(header)-now;
 return Math.max(insightTTL,Number.isFinite(ms)?ms:0);
}
function makeInsightGate({clock=Date.now,wait=ms=>new Promise(done=>setTimeout(done,ms)),
 send=(...args)=>fetch(...args),getHost=()=>currentHost}={}){
 const kept=new Map(),hold=new Map(),times=[];
 let running=false,next=0,blocked=0;
 const pause=id=>{if(id>0)hold.set(id,clock()+insightTTL);};
 async function review(d,choices,{valid=()=>true,progress=()=>{},lower=()=>null,compare=false,finish=()=>false}={}){
  const answers=new Map(),cid=d.characterId,host=getHost(),todo=choices.slice();
  let calls=0,reason="",hits=0,me;
  const done=note=>{
   if(answers.size&&(!current()||(hold.get(cid)||0)>clock())){answers.clear();note="角色已变，已丢弃复核结果";}
   return {answers,calls,hits,note:[note,"Insight 请求 "+calls+" 次",hits?"复用 "+hits+" 项":""].filter(Boolean).join(" · ")};
  };
  if(!choices.length)return done("没有需复核的已玩临界档");
  if(!insightReady(d)||!host?.api?.me)return done("请切至已登录的 7K 角色并刷新");
  if(running)return done("另一组 Insight 正在复核");
  const sig=reviewSignature(d),stamp=JSON.stringify([sig,d.totalPlays,d.warmup.minutes,d.latestPlay?.playedAt]);
  const baseGeneKey=skillGeneKey(d.liveProfile?.genetics);
  function current(){
   if(!valid()||getHost()!==host||host.clientLiveRuleset?.()!=="mania7k"||reviewSignature(d)!==sig)return false;
   const state=host.state?.current?.();
   if(state?.genetics&&baseGeneKey&&skillGeneKey(state.genetics)!==baseGeneKey)return false;
   const owner=globalThis.sessionStorage?.getItem("skillpilot:sim-owner:7");
   return (!owner||+owner===cid)&&(!state?.characterId||+state.characterId===cid);
  }
  running=true;
  try{
   for(const [k,v] of kept)if(v.until<=clock())kept.delete(k);
   for(const [k,v] of hold)if(v<=clock())hold.delete(k);
   const charts=new Set();
   while(todo.length&&calls<3&&answers.size<3){
    if(!current()){answers.clear();return done("状态已变，已停止");}
    const q=todo.shift(),{bid,rate,k,mods}=q,key=cid+"|"+k,mapKey=cid+"|"+bid;
    if(answers.has(k)||(!compare&&charts.has(bid)&&!q.fallback))continue;
    charts.add(bid);
    if((hold.get(cid)||0)>clock()){reason="角色配置已变，请等 60 秒缓存到期再查";break;}
    const memo=kept.get(mapKey)||kept.get(key);
    let answer;
    if(memo&&memo.until>clock()){
     if(memo.stamp!==stamp||!memo.answer){reason="缓存期内状态已变或请求中断，暂用本地结果";if(compare&&q.i===0)break;continue;}
     answer=memo.answer;hits++;
    }else{
     if(blocked>clock()){reason="Insight 冷却中，剩余 "+Math.ceil((blocked-clock())/1000)+" 秒";break;}
     while(times.length&&times[0]<=clock()-insightTTL)times.shift();
     if(times.length>=6){reason="本分钟已达 6 次，停止复核";break;}
     if(!me){
      progress("核对 7K 角色与已解锁倍速…");
      let timeout;
      try{
       me=await Promise.race([host.api.me({ruleset:"mania7k"}),
        new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error("timeout")),6500);})]);
      }finally{clearTimeout(timeout);}
      if(Number.isFinite(me?.warmup?.bar)&&Number.isFinite(d.warmup.bar)&&
         (Math.abs(me.warmup.bar-d.warmup.bar)>.025||warmupStageOf(me.warmup.bar).id!==warmupStageOf(d.warmup.bar).id))
        return done("热身已变化，请刷新并重新模拟");
      if(!current()||+me?.character_id!==cid||!me?.skills?.jacks||!me.skills.ln||
        insightSpeed(me.skills.speed)<0||me.generation!==d.liveProfile.rawMe.generation||
        SKILLS_7K.some(sk=>{
         const s=me.skills[sk],old=d.liveProfile.rawMe.skills?.[sk];
         return old&&(!s||["upgrades","prestige","overdrive","xp_level"].some(fk=>s[fk]!==old[fk]));
        }))return done("当前角色或技能已变，请刷新后重算");
     }
     if(legalRate(rate,insightSpeed(me.skills.speed))!==rate){reason="跳过未解锁倍速";if(compare&&q.i===0)break;continue;}
     if(next>clock())await wait(next-clock());
     if(!current()){answers.clear();return done("状态已变，已停止");}
     if((hold.get(cid)||0)>clock())return done("配置刚刚改变，请稍后再查");
     progress("Insight "+(calls+1)+"/3 · #"+bid+" ×"+rate.toFixed(2));
     const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),6500);
     const cancel=setInterval(()=>{if(!valid()||getHost()!==host)ctrl.abort();},160);
     calls++;times.push(clock());next=clock()+2000;
     try{
      const res=await send(PUBLIC_API_BASE+"/v1/me/insight",{method:"POST",redirect:"error",cache:"no-store",
       credentials:globalThis.ossIdleDesktop||globalThis.location?.protocol==="app:"?"omit":"include",
       headers:{"Content-Type":"application/json"},signal:ctrl.signal,
       body:JSON.stringify({beatmapId:bid,rate,mods:mods?mods.split(","):[]})});
      if(res.status===429){
       blocked=clock()+insightBackoff(res.headers?.get("Retry-After"),clock());
       reason="服务端限流，暂停 "+Math.ceil((blocked-clock())/1000)+" 秒";break;
      }
      if(res.status===401||res.status===403){reason="登录失效或接口不可用，请刷新";break;}
      if(res.status===404)answer={note:"没有在线谱面"};
      else if(!res.ok){reason="服务端未返回结果，保留本地判断";break;}
      else answer=insightParse(await res.json());
      if(!answer){reason="返回格式未知，保留本地判断";break;}
     }catch{kept.set(key,{until:clock()+insightTTL});throw Error("interrupted");}
     finally{clearTimeout(timeout);clearInterval(cancel);}
     kept.set(answer.tier===0||!answer.tier?mapKey:key,{answer,stamp,until:clock()+insightTTL});
     if(!current()||(hold.get(cid)||0)>clock()){answers.clear();return done("状态已变，结果已丢弃");}
    }
    answers.set(k,answer);
    if(finish(q,answer))break;
    if(answer.passed===false&&!q.fallback){
     const alt=lower(q,answers);
     if(alt&&alt.bid===bid&&alt.rate<rate)todo.unshift({...alt,fallback:true});
    }
   }
   return done(reason||"复核完成");
  }catch(e){
   if(e?.status===429)blocked=clock()+insightTTL;
   return done(e?.status===429?"限流，暂停 60 秒":"请求未完成，未查项保留本地判断");
  }finally{running=false;}
 }
 return {review,pause};
}
const insightGate=makeInsightGate();

// server/insight divides out ONLY skillXPMultiplier(upgrades, overdrive, prestige).
// Wire values already include fatigue, mindblock, medals, mods and genetics — NEVER multiply by xp_multipliers.total!
function insightPace(d,row,skill,gap){
 const a=row.insight,b=a?.xp?.[skill],s=d.liveProfile?.rawMe?.skills?.[skill];
 if(!a?.passed||!b||!s||insightSpeed(s)<0||row.avoid||!(row.n>0)||!(row.pass>0)||
    (skill==="accuracy"&&a.perfect))return null;
 const sec=Number(row.seconds)+LEAD_SEC+Number(gap);
 if(!(sec>0&&Number.isFinite(sec)))return null;
 const mult=LocalMania.skillXPMultiplier(s.upgrades,s.overdrive??0,s.prestige).toNumber();
 const pad=b.tier<5?.5:0;
 const low=Math.max(0,b.lo-pad)*mult,high=(b.hi+pad)*mult;
 const p=row.pass/row.n;
 if(!Number.isFinite(high)||high<=0||p>1)return null;
 return {tier:b.tier,lo:low*p*60/sec,hi:high*p*60/sec,low,high,p,sec};
}
function insightPaceLabel(p,skill){
 const fmt=n=>Number(n.toPrecision(4)).toLocaleString("en-US",{maximumSignificantDigits:4});
 return skill+" T"+p.tier+" · "+fmt(p.lo)+(p.lo===p.hi?"":"–"+fmt(p.hi))+" XP/min ";
}
function insightBest(rows){
 const a=rows[0]?.pace;
 if(!a||!(a.hi>0))return null;
 const tests=rows.slice(1).filter(r=>r.pace&&!r.avoid&&r.insight.passed);
 tests.sort((x,y)=>y.pace.lo-x.pace.lo);
 const win=tests[0];
 if(!win||win.pace.lo<=a.hi*1.05||tests.slice(1).some(t=>t.pace.hi>=win.pace.lo))return null;
 return win;
}
function insightTrial(d,winner,skill,gap){
 const {bid,rate,mods,pace,insight,share,seconds}=winner;
 const meta=metaCache.get(bid);
 const mind=insight.mind??mindFactor((d.recentScores||[]).slice(-50).filter(s=>+s.bid===bid).length);
 const medGains={};
 for(const k of Object.keys(insight.xp)){
  const v=k===skill?pace:insightPace(d,winner,k,gap);
  if(!v)continue;
  const fatigue=spIsPhysicalSkill("mania7k",k)?spFatigueOf(d.warmup?.minutes||0):0;
  medGains[k]=v.low*v.p/spXpKept(fatigue);
 }
 const xp=medGains[skill];
 if(!(xp>0&&Number.isFinite(xp)))return null;
 return {skill,insightOffer:true,playsAt:d.totalPlays,gap,bid,title:winner.title,version:meta?.version,
  rate,rawMods:mods,explore:"试速",plays:0,medXp:xp,peakXp:xp,medGains,sampleMind:mind,
  effDur:seconds,effSr:(meta?.sr||0)*Math.pow(rate,.85),avgAcc:winner.med,avgMiss:winner.miss||0,strainShare:share};
}
function insightSource(e,sk){
 return !e.insightOffer&&(e.source===sk||Number(e.medGains?.[sk])>0);
}
function insightShortlist(d,entries,sk,gap,review,anchor){
 const tally=new Map(),planned=new Set(),skips=scoutPrefs(d.characterId).skip;
 const eligible=e=>{
  const k=sampleKey(e.bid,e.rate,e.mods);
  if(skips?.[e.bid]||review?.get(k)?.avoid||lnHazard(d.passStats,+e.bid,e.rate,e.mods))return false;
  return insightOptions(d,[e],false,true).length>0;
 };
 for(const e of entries){
  const k=sampleKey(e.bid,e.rate,e.mods);
  planned.add(k);
  if(!insightSource(e,sk)||(anchor&&k!==anchor)||!eligible(e))continue;
  if(!tally.has(k))tally.set(k,{e,seconds:0});
  tally.get(k).seconds+=(e.effDur+LEAD_SEC+gap)*(e.repeat||1);
 }
 const base=[...tally.values()].sort((a,b)=>Number(b.e.source===sk)-Number(a.e.source===sk)||b.seconds-a.seconds)[0]?.e;
 if(!base)return [];
 const currentGain=base.source===sk?(base.expXp||0)/(base.repeat||1):Number(base.medGains?.[sk]||0);
 const candidates=[{...base,source:sk,repeat:1,expXp:currentGain}];
 const tested=new Set([sampleKey(base.bid,base.rate,base.mods)]);
 function add(e){
  const k=sampleKey(e.bid,e.rate,e.mods);
  if(tested.has(k)||!eligible(e)||frontWall(d.passStats,+e.bid,e.rate,e.mods))return;
  tested.add(k);candidates.push({...e,source:sk,repeat:1});
 }
 const neighbour=direction=>add({bid:base.bid,title:base.title,rate:(Math.round(base.rate*20)+direction)/20,mods:base.mods});
 neighbour(1);
 const rivals=[];
 for(const it of (d.rankings?.[sk]||[]).slice(0,80)){
  const mods=normalizeMods(it.rawMods??it.mods),k=sampleKey(it.bid,it.rate,mods);
  if(+it.bid===+base.bid||planned.has(k)||it.outdated||it.tailDecaying||!(it.medXp>0&&it.effDur>0))continue;
  const pace=(it.liveXpHi||it.medXp)/(it.effDur+LEAD_SEC+gap);
  if(pace<.85*currentGain/(base.effDur+LEAD_SEC+gap))continue;
  rivals.push({bid:it.bid,title:it.title,rate:it.rate,mods,pace});
 }
 rivals.sort((a,b)=>b.pace-a.pace);
 for(const r of rivals){const n=candidates.length;add(r);if(n<candidates.length)break;}
 neighbour(-1);
 return candidates;
}
async function insightRace(d,entries,sk,gap,review,valid,msg,anchor){
 const empty=note=>({rows:[],note});
 const candidates=insightShortlist(d,entries,sk,gap,review,anchor);
 if(candidates.length<2)return empty("没有值得比较的已玩谱面或相邻倍速，未联网");
 const trials=await simulateOrder(d,candidates,{count:8,independent:true,xpReview:true,valid,
  tick:(_,i,n,j)=>{if(valid())msg("本地比较 "+i+"/"+n+" · "+sk+" · "+j+"/8");}});
 if(!valid())return empty("已停止");
 const allowed=r=>r.n===8&&r.pass>=7&&r.hp10>=8&&!r.avoid;
 if(!trials[0]||!allowed(trials[0]))return empty("原计划档未通过本地检查，请先逐局模拟。未联网");
 const rows=trials.filter(allowed).slice(0,3).map((r,i)=>{
  const c=chartCache.get(r.bid);
  return {...r,xpReview:true,idx:i+1,seconds:c?.durSec>0?c.durSec/r.rate:r.length/1000};
 });
 if(rows.length<2)return empty("其他档未通过本地检查，未联网");
 const pool=insightOptions(d,rows,false,true).sort((a,b)=>a.i-b.i);
 if(pool.length<2||pool[0].i!==0)return empty("可比较项不足，未联网");
 const {answers,note}=await insightGate.review(d,pool,{valid,progress:msg,compare:true,
  finish:(q,a)=>q.i===0&&(!a.passed||!a.xp?.[sk]||(sk==="accuracy"&&a.perfect))});
 for(const row of rows){
  row.insight=answers.get(row.k);
  row.pace=insightPace(d,row,sk,gap);
 }
 const best=insightBest(rows);
 if(best)best.offer=insightTrial(d,best,sk,gap);
 const reason=best?.offer?"建议试排 #"+best.bid+" ×"+best.rate.toFixed(2):
  !rows[0].pace?"原档缺少可重复的目标 XP":
  rows.filter(r=>r.pace).length<2?"有效 XP 区间不足":"收益区间重叠或优势不足 5%";
 return {rows,note:note+" · "+reason};
}

function LocalPreview({data,entries,gap=0,independent=false,review,apply,targets=[]}){
 const [busy,setBusy]=React.useState(false),[count,setCount]=React.useState(8);
 const [rows,show]=React.useState([]),[status,msg]=React.useState("");
 const token=React.useRef(0),sig=reviewSignature(data);
 const [target,choose]=React.useState(""),sk=targets.includes(target)?target:targets[0];
 const canAsk=Boolean(apply&&insightReady(data));
 const [anchor,selectAnchor]=React.useState("");
 const askMaps=React.useMemo(()=>{
  const out=new Map();
  if(canAsk&&sk)for(const e of entries)if(insightSource(e,sk)&&data.playedBidCounts?.[e.bid]>0){
   const k=sampleKey(e.bid,e.rate,e.mods);
   if(!out.has(k))out.set(k,e);
  }
  return out;
 },[entries,canAsk,data,sk]);
 const pinned=askMaps.has(anchor)?anchor:"";
 const requested=review&&sk?[...review.values()].find(r=>r.offer?.skill===sk)?.offer:null;
 const arranged=requested?entries.findIndex(e=>e.insightOffer&&e.source===sk&&e.bid===requested.bid&&e.rate===requested.rate&&e.mods===requested.rawMods):-1;
 const comparison=Boolean(rows[0]?.xpReview),quick=Boolean(rows[0]?.quick);
 const scope=JSON.stringify([sig,gap,data.totalPlays,sk,anchor,targets,canAsk]);
 const queue=React.useMemo(()=>JSON.stringify(entries.map(e=>[e.bid,e.rate,e.mods,e.repeat,e.source])),[entries]);
 const job=React.useRef("");
 const obsolete=comparison&&!askMaps.has(rows[0].k);
 React.useEffect(()=>{job.current="";setBusy(false);show([]);msg("");return ()=>{token.current++;};},[scope]);
 React.useEffect(()=>{if(job.current!=="xp"){token.current++;setBusy(false);show([]);msg("");}},[queue]);
 const pct=x=>Math.round(100*x)+"%";
 async function run(){
  if(busy){token.current++;setBusy(false);msg("已停止，保留已算局");return;}
  const id=++token.current,valid=()=>id===token.current;
  job.current="order";setBusy(true);show([]);msg("读取谱面…");
  try{
   const result=await simulateOrder(data,entries,{count,gap,independent,valid,tick:(r,i,n,j)=>{
    if(!valid())return;
    msg(i+"/"+n+" 局"+(j?" · "+j+"/"+count:""));
    if(!j)show(r.slice());
   }});
   if(valid()){
    show(result);msg((result.at(-1)?.stop?"中断 · ":"")+"共 "+result.length+" 局 · 风险 "+result.filter(r=>r.avoid).length+" · 缺失 "+result.filter(r=>r.error).length);
   }
  }catch(e){if(valid())msg(String(e.message||e));}
  finally{if(valid())setBusy(false);}
 }
 async function ask(compare){
  if(busy)return;
  const id=++token.current,valid=()=>id===token.current;
  job.current=compare?"xp":"check";
  setBusy(true);
  try{
   if(compare){
    const result=await insightRace(data,entries,sk,gap,review,valid,msg,pinned);
    if(valid()){show(result.rows);msg(result.note);}
    return;
   }
   const input=rows.length&&!quick&&!comparison?rows:insightQueue(data,entries);
   const pool=insightOptions(data,input.map(x=>({...x,independent})));
   const {answers,note}=await insightGate.review(data,pool,{valid,progress:msg});
   if(!valid())return;
   const compact=input[0]?.quick;
   if(answers.size){
    const output=compact?pool.filter(q=>answers.has(q.k)).map(q=>{
     const {idx,bid,rate,mods,title,k}=input[q.i];return {idx,bid,rate,mods,title,k,quick:true};
    }):input;
    show(output.map(r=>({...r,insight:answers.get(r.k)||r.insight})));
   }
   msg(note);
  }catch{if(valid())msg("复核中断，保留原计划");}
  finally{if(valid())setBusy(false);}
 }
 const action=(name,fn,disabled=false)=>h("button",{className:"btn btn-xs",onClick:fn,disabled},name);
 return h("div",{className:"sp-local-preview",style:{flexShrink:0,margin:"4px 0",minWidth:0}},
  h("div",{className:"ctrl-row",style:{gap:"5px",flexWrap:"wrap"}},
   action(busy?"停止模拟":independent?"模拟本页":"逐局模拟",run,!busy&&!entries.length),
   h("select",{disabled:busy,value:count,"aria-label":"每局试算次数",style:{width:"auto"},onChange:e=>{setCount(+e.target.value);show([]);msg("");}},
    [4,8,16,32,64].map(n=>h("option",{key:n,value:n},n+" 次/局"))),
   canAsk&&entries.length>0&&action("Insight 复核",()=>ask(false),busy),
   canAsk&&targets.length>1&&h("select",{"aria-label":"Insight 目标技能",value:sk||"",disabled:busy,style:{width:"auto"},onChange:e=>{choose(e.target.value);selectAnchor("");}},
     targets.map(k=>h("option",{key:k,value:k},k))),
   askMaps.size>1&&h("select",{"aria-label":"Insight 原计划谱面",title:"选定一档，与相邻倍速和候选曲比较",value:pinned,disabled:busy,style:{maxWidth:"150px",width:"auto"},onChange:e=>selectAnchor(e.target.value)},
     h("option",{value:""},"自动选主力档"),[...askMaps].map(([k,e])=>h("option",{key:k,value:k},e.title+" ×"+e.rate+(e.mods?" "+e.mods:"")))),
   canAsk&&sk&&entries.length>0&&action("Insight 比XP/m",()=>ask(true),busy),
   h("span",{className:"xp-sub",style:{whiteSpace:"normal",overflowWrap:"anywhere"}},obsolete?"原计划档已变化，请重比":status),
   !busy&&!obsolete&&rows.some(r=>(comparison?r.offer:r.n)||r.insight?.passed===false||(!independent&&r.insight?.trend!=null&&r.insight.trend<=0))&&apply&&
    action(independent?"移除高风险":comparison?"按对比重排":quick?"按复核重排":"按模拟重排",()=>apply({signature:sig,filters:reviewFilters(rows,review)})),
   review&&apply&&action("撤销筛选 "+review.size,()=>apply(null),busy),
   rows.length>0&&action("导出预测",()=>downloadJsonFile("SkillPilot-forecast.json",JSON.stringify({independent,gap,rows:rows.map(({title,offer,insight,version,...numbers})=>({...numbers,...(offer?{recommended:true}:{}),...(insight?{insight:{tier:insight.tier,passed:insight.passed,trend:insight.trend}}:{})}))}))),
   !busy&&rows.length>0&&action("收起",()=>{show([]);msg("");})),
  requested&&h("div",{className:"xp-sub",style:{whiteSpace:"normal"}},"Insight · "+requested.title+" ×"+requested.rate.toFixed(2)+" · "+(arranged>=0?"已排入第 "+(arranged+1)+" 项":"未排入，请核对热身或试速余量")),
  (quick||comparison)&&rows.length>0&&h("div",{style:{overflow:"auto",maxHeight:185,marginTop:4}},rows.map(r=>
   h("div",{key:r.idx,style:{borderTop:"1px solid var(--line)",padding:"4px 0",fontSize:11.5,lineHeight:1.45}},
    h("div",{title:r.title+" #"+r.bid,style:{overflow:"hidden",whiteSpace:"nowrap",textOverflow:"ellipsis",fontWeight:650,color:r.offer?"var(--ice)":"var(--fg-1)"}},
     (r.offer?"建议试排":r.xpReview&&r.idx===1?"原计划":r.xpReview?"候选":"第 "+r.idx+" 项")+" ×"+r.rate.toFixed(2)+(r.mods?" "+r.mods:"")+" · "+r.title),
    r.xpReview&&h("div",null,r.pace?insightPaceLabel(r.pace,sk):"XP 未参与比较"," · 本地 "+r.pass+"/"+r.n),
    h("div",{className:"xp-sub",style:{whiteSpace:"normal"}},insightText(r.insight)||"仅本地")))),
  !quick&&!comparison&&(busy||rows.length>0)&&h("div",{className:"xp-sub",style:{whiteSpace:"normal",lineHeight:1.6}},
   (data.warmup?.live?"":"未知热身，按满热中心估计 · ")+(independent?"各图独立":"按预计 XP、局间休息和热身递推")+" · 公开模拟通过次数及最低 HP 的 P10 · 仅通关局统计 Acc · 主技能按原始 XP · 实服可能不同"),
  !quick&&!comparison&&rows.length>0&&h("div",{className:"table-wrap",style:{maxHeight:"168px",overflow:"auto"}},
   h("table",null,h("tbody",null,rows.map(r=>h("tr",{key:r.idx},
    h("td",{style:{maxWidth:independent?"260px":"115px",overflow:"hidden",textOverflow:"ellipsis"},title:r.title+" ×"+r.rate+" "+r.mods},r.idx+". "+r.title,h("br"),"×"+r.rate+(r.mods?" "+r.mods:"")) ,
    h("td",{title:r.n?"Wilson 95% "+pct(r.lo)+"–"+pct(r.hi):""},r.error||(r.mods.includes("NF")?"NF 免死":(r.avoid?"风险 ":"")+r.pass+"/"+r.n+" · HP "+Math.floor(r.hp10))),
    h("td",{style:{whiteSpace:"normal"}},insightText(r.insight),r.insight&&h("br"),r.med!=null?r.med.toFixed(2)+"%":"—",r.historyAcc!=null?" · 实 "+r.historyAcc.toFixed(2)+"%":""),
    h("td",{title:r.mismatch?"与目标 "+r.target+" 不符":""},(r.mismatch?"≠ ":"")+(r.primary||"—")),
    h("td",null,r.end!=null?r.start.toFixed(1)+"→"+r.end.toFixed(1)+"% "+r.heatSource:"")))))));
}

// 3.5 • Character-local adaptation. Do not use simulated or unlabelled attempts as training failures.
const ADAPT_NEUTRAL=[1,1,1,1,1,1,1,1,1,1,1,1,1,1];
const ADAPT_BASE={name:'均衡',weights:ADAPT_NEUTRAL};
function adaptPreset(name,indices){
 return {name,weights:ADAPT_NEUTRAL.map((_,i)=>i===0?1:indices.includes(i)?3:.55)};
}
const ADAPT_OPTIONS=[ADAPT_BASE,adaptPreset('速度与密度',[2,3,8,9]),
 adaptPreset('长条与放尾',[4,6,11]),adaptPreset('纵连与偏手',[5,6,10]),
 adaptPreset('判定与变速',[7,9,12]),adaptPreset('星数与倍率',[1,9,13])];
const adaptKey=r=>r.bid+'|'+r.rate;
const adaptValid=r=>!r.mods&&!r.fail&&r.pp>0&&r.acc>80&&r.acc<=100;
const adaptPoint=r=>frontPoint(r.bid,r.rate);
function adaptClock(hist){
 const groups=[new Map(),new Map()];
 for(const r of hist){
  if(!adaptValid(r)||!(r.custom>.805&&r.custom<=1)||Math.abs(1-r.rate)<.09)continue;
  const shape=frontShape(chartCache.get(r.bid)),m=metaCache.get(r.bid);
  if(!shape||!(m?.sr>0))continue;
  const raw=r.pp/(8*(5*r.custom-4)*(1+.1*Math.min(1,shape.n/1500)));
  const exponent=Math.log((raw**(1/2.2)+.15)/m.sr)/Math.log(r.rate);
  if(exponent>=.35&&exponent<=1.25)groups[+(r.rate>1)].set(r.bid,exponent);
 }
 const shrink=(g,x)=>g.size<5?x:x+g.size/(g.size+18)*clamp(median([...g.values()])-x,-.16,.16);
 return {down:shrink(groups[0],.74),up:shrink(groups[1],.81),n:groups.map(g=>g.size)};
}
function adaptWindow(hist,now){
 // Compare repeated charts at the same clock, never infer growth from a rise in selected SR.
 const recent=new Map(),past=new Map(),levels=[];
 for(let i=hist.length-1;i>=Math.max(0,hist.length-1600);i--){
  const r=hist[i];if(!adaptValid(r))continue;
  const part=i>=hist.length-240?recent:past,k=adaptKey(r);
  if(!part.has(k))part.set(k,r);
  if(r.v&&now&&hist.length-i>=100&&hist.length-i<=500){
   const delta=r.v.map((v,j)=>v&&now[j]&&v[1]===now[j][1]&&v[0]!=null?Math.abs(spEtMappedLevel(now[j][0])-spEtMappedLevel(v[0])):0);
   levels.push(Math.max(...delta));
  }
 }
 const paired=new Map();
 for(const [key,a] of recent){
  const b=past.get(key);if(b&&!paired.has(a.bid))paired.set(a.bid,Math.abs(b.acc-a.acc));
 }
 const shift=paired.size>=5?median([...paired.values()]):0;
 const progress=levels.length>=4?median(levels):0;
 const resets=new Set();
 if(now)for(const r of hist.slice(-600))for(let j=0;j<(r.v?.length||0);j++){
  if(r.v[j]&&now[j]&&r.v[j][1]!==now[j][1])resets.add(j);
 }
 const speed=Math.max(clamp((shift-.65)/2,0,1),clamp((progress-4)/24,0,1),resets.size ? .4 : 0);
 let width=Math.round(1500-1080*speed);
 if(!speed&&paired.size>=10&&shift<.45&&levels.length>=8&&progress<3)width=2200;
 // Preserve enough distinct charts to avoid fitting a short looping playlist in isolation.
 const ids=new Set();
 for(let i=hist.length-1;i>=Math.max(0,hist.length-2400);i--){
  const r=hist[i];if(adaptValid(r)&&frontShape(chartCache.get(r.bid)))ids.add(r.bid);
  if(hist.length-i>=width&&ids.size>=24)break;
  if(hist.length-i>width&&ids.size<24)width=hist.length-i;
 }
 return {width:Math.min(width,hist.length),tau:Math.max(160,760-555*speed),progress,shift,reset:[...resets],speed};
}
// A reset affects a jack-heavy chart more than a sparse LN chart at equal star rating.
function adaptAffinity(a,b,p){
 if(!a||!b)return 1;
 const use=[.8,clamp(p.peak/33,.15,1),clamp(p.density*p.sec/4700,.12,1),
  clamp(p.jack*5,.04,1),.16+.7*p.ln,clamp(1.7*p.ln,.03,1),.12+.88*p.chord,
  clamp(p.sec/370,.1,1),Math.min(1,p.x[12]||0),.05];
 let max=0,sum=0;
 for(let i=0;i<use.length;i++){
  if(!a[i]||!b[i])continue;
  const reset=a[i][1]!==b[i][1];
  const diff=a[i][0]==null?0:Math.abs(spEtMappedLevel(a[i][0])-spEtMappedLevel(b[i][0]));
  const upgrades=a[i][2]==null||b[i][2]==null?0:Math.abs(a[i][2]-b[i][2]);
  const penalty=use[i]*(Math.min(2.3,diff/24)+.055*upgrades+(reset?1.25:0));
  max=Math.max(max,penalty);sum+=penalty;
 }
 return clamp(Math.exp(-max-.1*sum),.035,1);
}
// Tracker data stays in memory. Never infer an upgrade or prestige from a loss of held XP.
function adaptAnchor(me,at){
 if(!Number.isFinite(at)||!me?.skills)return null;
 const state=SKILLS_7K.map(k=>{
  const a=me.skills[k];
  if(!a||[a.xp_level,a.xp,a.total_xp,a.prestige,a.upgrades].some(v=>v==null))return null;
  const row=[a.xp_level,a.xp,a.total_xp,a.prestige,a.upgrades].map(Number);
  return row.every(v=>Number.isSafeInteger(v)&&v>=0)&&row[0]<5000?row:null;
 });
 return state.some(a=>!a)?null:{at,state,generation:me.generation};
}
function adaptSegments(arr,anchors){
 if(!anchors?.length)return;
 const events=anchors.filter(a=>a?.state).slice().sort((a,b)=>a.at-b.at);
 let left=0,prev=null;
 for(const anchor of events){
  while(left<arr.length&&arr[left].at<=anchor.at)left++;
  const a=prev;prev={...anchor,left};
  if(!a||a.generation!==anchor.generation||a.left===left||left-a.left>2400)continue;
  const allRows=arr.slice(a.left,left);
  const rows=allRows.filter(r=>!r.fail);
  if(!rows.length||rows.some(r=>!r.gains))continue;
  for(let j=0;j<SKILLS_7K.length;j++){
   const start=a.state[j],end=anchor.state[j],key=SKILLS_7K[j];
   if(start[3]!==end[3]||start[4]!==end[4])continue;
   const tmp=start.slice(),values=[];
   const allVals=[];
   for(const r of allRows){
    const curVal=[tmp[0]+tmp[3]+spLevelProgress(tmp[0],tmp[1]),tmp[3],tmp[4]];
    if(r.fail){allVals.push(curVal);continue;}
    const n=Number(r.gains[key]??0);if(!Number.isSafeInteger(n)||n<0)break;
    values.push(curVal);
    allVals.push(curVal);
    advanceHeld(tmp,n);
   }
   if(values.length!==rows.length||tmp.some((v,i)=>v!==end[i]))continue;
   allRows.forEach((r,i)=>{r.v??=Array(SKILLS_7K.length).fill(null);r.v[j]??=allVals[i]});
  }
 }
}
// For U0 only, a decrease past zero with a complete ledger identifies an older
// prestige. We can then downweight earlier results without guessing their levels.
function adaptTimeline(hist,data){
 const now=data?.skillDetails?skillVector(data.skillDetails):null;
 const events=data?.context?.events||[];
 const matched=new Map(events.filter(e=>e.v).map(e=>[e.at+'|'+e.k,e.v]));
 const matchedByKey=new Map();
 for(const e of events){if(!e.v||!Number.isFinite(e.at))continue;let list=matchedByKey.get(e.k);if(!list){list=[];matchedByKey.set(e.k,list);}list.push(e);}
 const findEvV=(r)=>{
  const k=sampleKey(r.bid,r.rate,r.mods);
  const exact=matched.get(r.at+'|'+k);if(exact)return exact;
  const list=matchedByKey.get(k);if(!list)return null;
  let best=null,bestD=4000;
  for(const e of list){const d=Math.abs(e.at-r.at);if(d<bestD){bestD=d;best=e.v;}}
  return best;
 };
 const arr=hist.map(r=>({...r,v:(r.v||findEvV(r))?.slice()}));
 if(!now||data?.adaptiveOff||data?.liveProfile?.cached)return arr;
 const anchors=[...(data.frontAnchors||[])];
 const profile=data.liveProfile;
 const current=adaptAnchor(profile?.rawMe,profile?.fetchedAt);
 if(current)anchors.push(current);
 adaptSegments(arr,anchors);
 for(const [j,key] of SKILLS_7K.entries()){
  const s=data.skillDetails[key];
  if(!now[j]||s.upgrades!==0||!Number.isSafeInteger(s.lifetimeXp)||!(s.lifetimeXp>0)||!Number.isSafeInteger(s.xp)||!Number.isSafeInteger(s.level)||s.level<0||s.level>5000)continue;
  let sum=0;
  for(const r of arr)if(!r.fail)sum+=Number(r.gains?.[key]??0);
  if(sum!==s.lifetimeXp)continue;
  let level=s.level,xp=s.xp,previous=false;
  for(let i=arr.length-1;i>=Math.max(0,arr.length-2450);i--){
   const r=arr[i];
   if(r.fail){
    if(!r.v)r.v=Array(SKILLS_7K.length).fill(null);
    if(!r.v[j])r.v[j]=previous?[null,s.prestige-1,null]:[level+s.prestige+spLevelProgress(level,xp),s.prestige,null];
    continue;
   }
   const amount=Number(r.gains?.[key]??0);
   if(!Number.isSafeInteger(amount)||amount<0)break;
   if(!previous){
    xp-=amount;
    while(xp<0&&level>0){
     const need=LocalMania.xpForLevel(--level).toNumber();
     if(!Number.isFinite(need)||need>Number.MAX_SAFE_INTEGER){xp=NaN;break;}
     xp+=need;
    }
    // The game rounds XP once per play, after charging all crossed levels.
    xp=Math.round(xp);
    if(!Number.isSafeInteger(xp))break;
    if(xp<0){if(level!==0||!s.prestige)break;previous=true}
   }
   if(!r.v)r.v=Array(SKILLS_7K.length).fill(null);
   if(!r.v[j])r.v[j]=previous?[null,s.prestige-1,null]:[level+s.prestige+spLevelProgress(level,xp),s.prestige,null];
  }
 }
 return arr;
}
// One prediction for the first completed NM score at each map/rate.
// Each validation block sees only the earlier prefix. Repeated farms don't vote repeatedly.
function adaptTargets(hist){
 const seen=new Set(),ids=new Set(),all=[];
 for(const [i,r] of hist.entries()){
  if(!adaptValid(r)||seen.has(adaptKey(r)))continue;
  seen.add(adaptKey(r));
  if(!adaptPoint(r))continue;
  if(ids.size>=8)all.push({i,r,kind:ids.has(r.bid)?'rate':'map'});
  ids.add(r.bid);
 }
 return all;
}
function adaptTune(hist){
 const goals=adaptTargets(hist).slice(-60);
 const errs=ADAPT_OPTIONS.map(()=>[]),charts=new Set();
 if(goals.length>=12){
  const stride=Math.ceil(goals.length/3);
  for(let pos=0;pos<goals.length;pos+=stride){
   const block=goals.slice(pos,pos+stride),cut=block[0].i;
   const train=hist.slice(0,cut);
   // No future profile or future judgements are used in feature selection.
   const opt={learnRates:true,window:adaptWindow(train,null),clock:adaptClock(train.slice(-1500))};
   const fits=ADAPT_OPTIONS.map(a=>frontCore(train,{...opt,weights:a.weights}));
   if(fits.some(x=>!x))continue;
   for(const {r} of block){
    if(charts.has(r.bid))continue;
    const pp=fits.map(f=>f.estimate(r.bid,r.rate));
    if(pp.some(p=>!p))continue;
    charts.add(r.bid);
    pp.forEach((p,j)=>errs[j].push(Math.min(.5,Math.abs(p.pp-r.pp)/p.scale)+Math.min(.5,Math.abs(p.acc-r.acc)/20)));
   }
  }
 }
 const n=charts.size,mean=x=>x.reduce((a,b)=>a+b,0)/Math.max(n,1);
 const loss=errs.map(mean),winner=loss.indexOf(Math.min(...loss));
 if(n<12||winner===0||!loss[0])return {weights:ADAPT_NEUTRAL,n,name:'均衡',strength:0};
 const gains=errs[0].map((v,i)=>v-errs[winner][i]),improvement=mean(gains);
 const se=Math.sqrt(mean(gains.map(x=>(x-improvement)**2))/Math.max(1,n-1));
 const strength=clamp((improvement-.6*se)/loss[0]*6,0,.85)*n/(n+14);
 if(strength<.03)return {weights:ADAPT_NEUTRAL,n,name:'均衡',strength:0};
 return {n,strength,name:ADAPT_OPTIONS[winner].name,weights:ADAPT_OPTIONS[winner].weights.map(v=>v**strength)};
}

// Personal survival evidence is restricted to real paired live outcomes. Report a count,
// never turn a missing offline row, skipped track or negative simulation into a loss.
function adaptSurvival(data,now,clock){
 const events=data?.context?.events||[],observed=new Set(),pool=[];
 for(const e of events.slice(-1800)){
  if(e.src!=='live'||!e.v||(!e.fail&&!e.passed)||!Number.isFinite(e.at))continue;
  const [id,rate,mods]=String(e.k).split('|');
  const key=e.at+'|'+e.k;if(mods||observed.has(key))continue;
  const p=frontPoint(+id,+rate,clock);if(!p)continue;
  observed.add(key);
  const w=adaptAffinity(e.v,now,p);
  if(w<.32)continue;
  pool.push({p,fail:!!e.fail,w,at:e.at,v:e.v});
 }
 pool.sort((a,b)=>b.at-a.at);
 const known=pool.slice(0,400);
 const fails=known.filter(x=>x.fail).length;
 function risk(p){
  if(!p||!known.length)return {n:0,loss:0,level:0};
  const unique=new Set();let n=0,loss=0,weight=0,bad=0;
  for(const r of known){
   const q=r.p;
   if(unique.has(q.bid)||q.bid===p.bid)continue;
   const d=((p.eff-q.eff)/1.2)**2+((p.peak-q.peak)/10)**2+((p.jack-q.jack)/.14)**2+
    ((p.ln-q.ln)/.27)**2+((p.chord-q.chord)/.4)**2+Math.log(p.sec/q.sec)**2;
   if(d>3.4)continue;
   const w=r.w*adaptAffinity(r.v,now,p)/(1+d);
   if(w<.09)continue;
   unique.add(q.bid);n++;weight+=w;
   if(r.fail){loss++;bad+=w}
   if(n>=18)break;
  }
  const level=n<5||loss<2?0:clamp((bad+.3)/(weight+2)-.15,0,.6)/.6;
  return {n,loss,level};
 }
 return {n:known.length,fails,risk};
}
const frontModelMemo=new Map();
function frontModel(hist,data=null){
 if(!Array.isArray(hist)||hist.length<8)return null;
 const on=!data?.adaptiveOff;
 const last=hist[hist.length-1];
 const skKey=on&&data?.skillDetails?SKILLS_7K.map(k=>{const s=data.skillDetails[k];return s?`${Math.round(spEffectiveLevelOf(s)*2)}:${s.prestige||0}:${s.upgrades||0}`:"0";}).join(","):"";
 const memoKey=`${data?.characterId||0}|${on?1:0}|${hist.length}|${last?.bid||0}|${last?.at||last?.playedAt||0}|${chartCache.size}|${data?.context?.events?.length||0}|${data?.frontAnchors?.length||0}|${skKey}`;
 if(frontModelMemo.has(memoKey))return frontModelMemo.get(memoKey);
 const rows=on?adaptTimeline(hist,data):hist;
 const now=on&&data?.skillDetails?skillVector(data.skillDetails):null;
 const window=on?adaptWindow(rows,now):{width:Math.min(1500,rows.length),tau:760,speed:0,reset:[]};
 const clock=on?adaptClock(rows.slice(-window.width)):{down:.74,up:.81,n:[0,0]};
 const tune=on?adaptTune(rows.slice(-2400)):{weights:ADAPT_NEUTRAL,n:0,name:'关闭',strength:0};
 const survival=adaptSurvival(on?data:null,now,clock);
 const model=frontCore(rows,{now,window,weights:tune.weights,clock,survival,learnRates:on});
 if(!model)return null;
 model.cal={window,clock,tune,survival,staged:model.rows.filter(x=>x.stage<.65).length};
 if(frontModelMemo.size>8)frontModelMemo.delete(frontModelMemo.keys().next().value);
 frontModelMemo.set(memoKey,model);
 return model;
}
function adaptSummary(model){
 const c=model?.cal;if(!c)return '';
 const {window:w,clock,tune:t,survival:s}=c;
 return ['训练窗口 '+w.width+' 局',t.n>=12?'特征 '+t.name+'（检验 '+t.n+' 张）':t.name==='关闭'?'个人适配已关闭':'均衡权重 · 样本较少',
  '旧状态降权 '+c.staged+' 组',w.reset.length?'Prestige 变化 '+w.reset.map(i=>SKILLS_7K[i]).join(' / '):'',
  '降速 / 加速指数 '+clock.down.toFixed(2)+' / '+clock.up.toFixed(2),
  s.n?'现场 '+s.n+' 局，失败 '+s.fails+' 局':'无配对现场数据，保留模拟筛选'].filter(Boolean).join(' · ');
}

// Estimate rate sensitivity from within-map differences. Each map votes once.
// Fit the slope in log(clock), so a relative step has the same unit at every speed.
function adaptSlopes(rows){
 const groups=new Map(),all=[];
 for(const r of rows){
  if(r.stage<.25)continue;
  if(!groups.has(r.bid))groups.set(r.bid,[]);
  groups.get(r.bid).push(r);
 }
 const local=new Map();
 for(const [bid,a] of groups){
  const v=[];
  for(const l of a)for(const h of a){
   const step=Math.log(h.rate/l.rate);
   if(step<.03||step>.24)continue;
   v.push([(l.acc-h.acc)/step,(l.q-h.q)/step]);
  }
  if(v.length){
   const x=[median(v.map(x=>x[0])),median(v.map(x=>x[1]))];
   all.push(x);local.set(bid,x);
  }
 }
 const w=all.length<4?0:all.length/(all.length+10);
 const acc=12+w*(clamp(median(all.map(x=>x[0])),0,45)-12);
 const q=.72+w*(clamp(median(all.map(x=>x[1])),0,2.5)-.72);
 return {n:all.length,acc,q,estimate(bid,rate,parent){
  const list=groups.get(bid)||[];
  let left,right;
  for(const r of list){
   if(r.rate<rate&&(!left||r.rate>left.rate))left=r;
   if(r.rate>rate&&(!right||r.rate<right.rate))right=r;
  }
  if(left&&right&&right.rate-left.rate<=.21&&parent.rate!==rate){
   const f=Math.log(rate/left.rate)/Math.log(right.rate/left.rate);
   return {acc:left.acc+(right.acc-left.acc)*f,q:left.q+(right.q-left.q)*f,interpolate:true};
  }
  const localSlope=local.get(bid),mix=localSlope?Math.min(.6,list.length/7):0;
  const da=acc+mix*(clamp(localSlope?.[0]??acc,0,55)-acc);
  const dq=q+mix*(clamp(localSlope?.[1]??q,0,3)-q);
  const step=Math.log(rate/parent.rate);
  return {acc:parent.acc+clamp(-step*da,-6,2.5*w),q:parent.q+clamp(-step*dq,-.32,.13*w)};
 }};
}

// On-device validation never consults today's skill levels or later tracker readings.
// A gap with missing gains or a stale observation falls back to history only.
function adaptBefore(history,at,anchors){
 const prev=anchors.filter(a=>a?.at<at&&a.state).sort((a,b)=>a.at-b.at).slice(-100);
 if(!prev.length)return null;
 const a=prev.at(-1),state=a.state.map(x=>x.slice());
 const tail=history.filter(r=>r.at>a.at&&!r.fail);
 if(tail.length>240||tail.some(r=>!r.gains))return null;
 for(const r of tail)for(const [j,k] of SKILLS_7K.entries()){
  const n=Number(r.gains[k]??0);
  if(!Number.isSafeInteger(n)||n<0)return null;
  advanceHeld(state[j],n);
 }
 const skillDetails=Object.fromEntries(SKILLS_7K.map((k,i)=>{
  const [level,xp,lifetimeXp,prestige,upgrades]=state[i];
  return [k,{level,xp,lifetimeXp,prestige,upgrades}];
 }));
 return {skillDetails,frontAnchors:prev};
}
async function adaptReview(hist,anchors=[],valid=()=>true,tick=()=>{}){
 const goals=adaptTargets(hist).slice(-60),samples=[];
 for(const [n,{i,r,kind}] of goals.entries()){
  tick(n+1,goals.length);
  await new Promise(f=>setTimeout(f,1));
  if(!valid())return null;
  const input=hist.slice(0,i).filter(x=>!r.at||x.at<r.at);
  const prior=adaptBefore(input,r.at,anchors);
  const a=frontCore(input)?.estimate(r.bid,r.rate),b=frontModel(input,prior)?.estimate(r.bid,r.rate);
  if(!a||!b||![a.pp,b.pp,a.acc,b.acc].every(Number.isFinite))continue;
  samples.push({kind,tracked:!!prior,pp34:Math.abs(a.pp-r.pp),pp35:Math.abs(b.pp-r.pp),
   acc34:Math.abs(a.acc-r.acc),acc35:Math.abs(b.acc-r.acc)});
 }
 const metrics=rows=>{
  if(rows.length<5)return null;
  const out={count:rows.length};
  for(const k of ['pp34','pp35','acc34','acc35'])out[k]=+(rows.reduce((s,r)=>s+r[k],0)/rows.length).toFixed(3);
  return out;
 };
 if(samples.length<5)return null;
 const result={version:'3.4.0',mode:'7K-NM-completed-MAE',tracked:samples.filter(r=>r.tracked).length,all:metrics(samples)};
 // Never export a small cell, including one recoverable by subtracting the other cell.
 const map=metrics(samples.filter(r=>r.kind==='map')),rate=metrics(samples.filter(r=>r.kind==='rate'));
 if(map&&rate)Object.assign(result,{map,rate});
 return result;
}

// The response is conditional on completing a ranked NM play. A missing row is never a fail.
function hitQuality(r){
 const counts=[r.DIVINE??0,r.MARVELOUS,r.PERFECT,r.GREAT,r.GOOD,r.BAD,r.MISS??r.miss].map(Number);
 if(!counts.every(x=>Number.isInteger(x)&&x>=0))return null;
 const n=counts.reduce((a,b)=>a+b,0);
 return n?counts.reduce((a,b,i)=>a+b*[320,320,300,200,100,50,0][i],0)/(320*n):null;
}
const frontShapes=new WeakMap();
function frontShape(c){
 if(!c?.tails||c.keys!==7||!c.heads?.length||c.heads.length!==c.tails.length)return null;
 if(frontShapes.has(c))return frontShapes.get(c);
 const h=c.heads,n=h.length,last=new Array(7).fill(-1e5),hands=[0,0],bins=[],delta=new Uint32Array(401);
 let hold=0,chord=0,group=0,start=-100,overlap=0,prevTail=new Array(7).fill(-1e5);
 for(let i=0;i<n;i++){
  const t=h[i]>>>4,l=h[i]&7;
  if(l>6)return null;
  if(t-start>12){if(group>=3)chord+=group;group=0;start=t}
  group++;
  if(l!==3)hands[+(l>3)]++;
  const d=t-last[l];if(d>0&&d<=400)delta[d]++;
  if(t-prevTail[l]<90)overlap++;
  last[l]=t;if(c.tails[i]){hold++;prevTail[l]=t+c.tails[i]}
  const j=Math.floor(t/2000);bins[j]=(bins[j]||0)+1;
 }
 if(group>=3)chord+=group;
 for(let i=1;i<delta.length;i++)delta[i]+=delta[i-1];
 const dur=Math.max(1,((h[n-1]>>>4)+c.tails[n-1])/1000);
 const sorted=bins.filter(Boolean).sort((a,b)=>a-b);
 const o={n,dur,sec:Math.max(dur,c.durSec||0),ln:hold/n,chord:chord/n,bias:Math.abs(hands[0]-hands[1])/n,
  p95:sorted[Math.floor(.95*sorted.length)]/2,tail:overlap/n,od:c.fullOD??c.od??8,sv:Math.min(3,Math.log1p(c.svJumps||0)),delta};
 frontShapes.set(c,o);return o;
}
function frontPoint(bid,rate,clock=null){
 const m=metaCache.get(bid),a=frontShape(chartCache.get(bid));
 if(!a||!(m?.sr>0)||!(rate>0))return null;
 const eff=m.sr*rate**(rate<1?(clock?.down??.74):(clock?.up??.81));
 const jack=(a.delta[clamp(Math.round(122*rate),0,400)]+.5*a.delta[clamp(Math.round(176*rate),0,400)])/a.n;
 const density=a.n*rate/a.dur,peak=a.p95*rate,sec=a.sec/rate;
 const x=[1,(eff-6)/1.2,(density-16)/7,(peak-25)/10,(a.ln-.25)*2,jack*4,a.chord*2,(a.od-8)/3,
  Math.log(Math.max(15,sec)/150)*.65,(rate-1)*2,a.bias*4,a.tail*3,a.sv*.35,Math.max(0,eff-6)];
 const scale=8*Math.max(.05,eff-.15)**2.2*(1+Math.min(1,a.n/1500)*.1);
 return {bid,rate,eff,sec,scale,jack,peak,density,ln:a.ln,chord:a.chord,x};
}
// Weighted least squares with a ridge on slopes only. Fit display accuracy and PP quality separately.
function frontFit(rows,weights=ADAPT_NEUTRAL){
 const n=rows[0].x.length,A=Array.from({length:n},(_,i)=>Array.from({length:n+2},(_,j)=>+(i===j&&i!==0)*4/weights[i]));
 for(const r of rows)for(let i=0;i<n;i++){
  const w=r.w*r.x[i];for(let j=0;j<n;j++)A[i][j]+=w*r.x[j];
  A[i][n]+=w*r.acc;A[i][n+1]+=w*r.q;
 }
 for(let i=0;i<n;i++){
  const v=A[i][i];for(let j=i;j<n+2;j++)A[i][j]/=v;
  for(let k=0;k<n;k++)if(k!==i){
   const d=A[k][i];for(let j=i;j<n+2;j++)A[k][j]-=d*A[i][j];
  }
 }
 return x=>[n,n+1].map(j=>x.reduce((s,v,i)=>s+v*A[i][j],0));
}
function frontBook(hist){
 const best=new Map();
 for(const a of hist)if(!a.fail&&a.pp>0&&a.pp>(best.get(a.bid)||0))best.set(a.bid,a.pp);
 const sorted=[...best.values()].sort((a,b)=>b-a),sum=[0],w=[1];
 sorted.forEach((v,i)=>{sum.push(sum[i]+v*w[i]);w.push(w[i]*.95)});
 function rank(x){
  let lo=0,hi=sorted.length;
  while(lo<hi){const i=(lo+hi)>>>1;if(sorted[i]>x)lo=i+1;else hi=i}
  return lo;
 }
 function delta(bid,val){
  const old=best.get(bid)||0;if(!(val>old))return 0;
  const l=rank(val),r=old?rank(old):sorted.length;
  return Math.max(0,val*w[l]-old*w[r]-.05*(sum[r]-sum[l]));
 }
 return {best,delta,total:sum.at(-1)};
}
function frontCore(hist,opt={}){
 const book=frontBook(hist),recent=new Map(),seen=new Set(),blocked=new Set(),maps=new Set();
 for(const r of hist){
  if(r.mods)continue;
  const id=r.bid+'|'+r.rate;
  if(r.fail){
   const p=opt.now&&r.v&&frontPoint(r.bid,r.rate,opt.clock);
   if(!p||adaptAffinity(r.v,opt.now,p)>=.32)blocked.add(id);
   continue;
  }
  seen.add(id);blocked.delete(id);
 }
 const slice=hist.slice(-(opt.window?.width||1500));
 const factors=opt.weights||ADAPT_NEUTRAL;
 for(const [i,r] of slice.entries()){
  if(r.mods||r.fail||!(r.pp>0&&r.acc>80&&r.acc<=100))continue;
  const id=r.bid+'|'+r.rate;
  if(!recent.has(id))recent.set(id,[]);
  recent.get(id).push({...r,i});
 }
 const rows=[];
 for(const list of recent.values()){
  const r=list.at(-1),p=frontPoint(r.bid,r.rate,opt.clock);
  if(!p)continue;
  const stage=adaptAffinity(r.v,opt.now,p);
  const latest=list.filter(x=>adaptAffinity(x.v,opt.now,p)>=stage*.65).slice(-5),acc=median(latest.map(t=>t.acc)),q=median(latest.map(t=>t.pp))/p.scale;
  if(!(q>0&&q<=1.15))continue;
  maps.add(p.bid);
  rows.push({...p,acc,q,stage,w:stage*Math.exp((r.i+1-slice.length)/(opt.window?.tau||760)),count:latest.length});
 }
 if(maps.size<8)return null;
 const fit=frontFit(rows,factors),slopes=opt.learnRates?adaptSlopes(rows):null;
 for(const r of rows)r.base=fit(r.x);
 const max=Math.max(...rows.map(r=>r.eff)),peak=Math.max(...rows.map(r=>r.peak));
 const ceiling=rows.map(r=>r.eff).sort((a,b)=>a-b)[Math.floor(.95*rows.length)];
 function estimate(bid,rate){
  const p=frontPoint(bid,rate,opt.clock);if(!p)return null;
  const near=[];let parent=null;
  for(const r of rows){
   if(r.bid===bid){if(!parent||Math.abs(r.rate-rate)<Math.abs(parent.rate-rate))parent=r;continue}
   let d=0;
   for(let i=1;i<p.x.length;i++){const v=p.x[i]-r.x[i];d+=v*v*factors[i]*(i===1?2.2:i===13?0:i===4?1.4:.65)}
   if(near.length===12&&near[11].d<=d)continue;
   const dup=near.findIndex(a=>a.r.bid===r.bid);
   if(dup>=0){if(near[dup].d<=d)continue;near.splice(dup,1)}
   let j=near.length;while(j&&near[j-1].d>d)j--;
   near.splice(j,0,{d,r});if(near.length>12)near.pop();
  }
  const [a,b]=fit(p.x);
  let da=0,dq=0,w=0,v=0;
  for(const {r,d} of near){
   const z=r.w/(.35+d)**1.4;
   w+=z;da+=z*(r.acc-r.base[0]);dq+=z*(r.q-r.base[1]);v+=z*(r.q-r.base[1])**2;
  }
  const dist=Math.sqrt(near[0].d),uncertainty=Math.sqrt(Math.max(.0016,v/w-(dq/w)**2));
  let acc=a+.6*da/w,q=b+.6*dq/w;
  const diff=parent?Math.abs(Math.log(rate/parent.rate)):Infinity;
  if(parent){
   const proj=slopes?.estimate(bid,rate,parent);
   const alpha=proj?.interpolate ? .9*Math.sqrt(parent.stage) : .92*Math.exp(-diff*5)*Math.sqrt(parent.w);
   const step=Math.log(rate/parent.rate);
   acc+=alpha*((proj?.acc??(parent.acc+Math.min(0,-step*12)))-acc);
   q+=alpha*((proj?.q??(parent.q+Math.min(0,-step*.72)))-q);
  }
  const pp=clamp(q,.01,1)*p.scale;
  const spread=p.scale*(uncertainty+.025*Math.min(3,dist))*(parent?.rate===rate ? .55 : 1);
  return {...p,personalRisk:opt.survival?.risk(p),acc:clamp(acc,80,99.98),pp,spread,dist,diff,old:book.best.get(bid)||0,delta:book.delta(bid,pp),
   kind:seen.has(bid+'|'+rate)?'同速':book.best.has(bid)?'新倍率':'新图'};
 }
 return {book,rows,max,ceiling,peak,estimate,blocked,seen,maps,slopes};
}

// Rank marginal profile PP, including the loss from shifting the existing bests down one slot.
// Risk adjustments are selection policies, not probabilities of passing.
function* frontCandidates(data,model,mode='attack',onlyNew=false){
 const rates=unlockedRates(speedSteps(data.skillDetails.speed)),out=[];
 const eff=k=>spEffectiveLevelOf(data.skillDetails[k]),core=Math.max(1,eff('speed'),eff('stamina'),eff('accuracy'));
 const gap=k=>clamp(1-eff(k)/core,0,1);
 const interval=frontInterval(data);
 const weakness={jacks:gap('jacks'),speed:gap('speed'),ln:gap('ln'),stamina:gap('stamina'),technical:gap('technical')};
 const used=new Set(),stats=data.passStats?.comboPassStats,bans=frontBans(data.characterId),prefs=scoutPrefs(data.characterId);
 const rest=(data.timing?.gap??data.delaySec??queueDelay())+LEAD_SEC;
 let scanned=0,checked=0;
 for(const [bid,m] of metaCache){
  if(excluded(prefs,bid)||m.keys!==7||!m.sr||m.loved||data.ppData?.lovedBids?.has(bid)||m.status&&!['ranked','approved'].includes(String(m.status).toLowerCase()))continue;
  if(++checked%24===0)yield {checked,scanned};
  if(!frontShape(chartCache.get(bid)))continue;
  for(const rate of rates){
   scanned++;
   if(frontBanned(bans,bid,rate,"")||(onlyNew&&model.book.best.has(bid)))continue;
   if(model.seen.has(bid+'|'+rate)||rates.some(v=>v<=rate&&model.blocked.has(bid+'|'+v)))continue;
   if(stats?.get(sampleKey(bid,rate,''))?.recent?.at(-1)===false)continue;
   const clk=model.cal?.clock;
   if(m.sr*rate**(rate<1?(clk?.down??.74):(clk?.up??.81))>model.max*(mode==='steady'?1:1.04))continue;
   const p=model.estimate(bid,rate);
   if(!p||p.dist>2.65||p.peak>model.peak*1.16||p.sec<15)continue;
   if(mode==='limit'&&(!Number.isFinite(p.diff)||p.diff>.105||!model.rows.some(r=>r.bid===bid&&r.rate<rate&&r.rate>=rate-.101)))continue;
   const stress=frontLate(chartCache.get(bid),rate,interval);
   const wall=stress?.worst||0;
   if(mode==='steady'&&wall>=20)continue;
   const load=weakness.jacks*Math.min(1,p.jack*3)+weakness.ln*p.ln+weakness.speed*p.peak/model.peak+
    weakness.stamina*Math.min(1,p.sec/240)*p.density/25+weakness.technical*p.chord*.65;
   const excess=Math.max(0,p.eff-model.ceiling);
   const risk=(p.personalRisk?.level||0)*.1*p.scale+p.scale*Math.min(.29,.008*Math.max(0,wall-6))+p.spread*(.28+.28*Math.max(0,p.dist-.8)+load*.46)+p.scale*(.047*load+.04*excess);
   const safe=p.pp-risk-(mode==='steady'?.55*p.spread:0);
   const gain=model.book.delta(bid,safe);
   if(p.acc<(mode==='steady'?94:90)||p.delta<.01)continue;
   if(mode==='steady'&&(p.dist>1.7||gain<.02||load>.85))continue;
   const utility=mode==='steady'?60*gain/(p.sec+rest):mode==='attack'?
    (gain+.09*p.delta)*Math.min(1,200/p.sec)**.35:
    (.35*p.delta+gain)/(1+6*p.diff)*Math.min(1.5,180/p.sec);
   out.push({...p,title:m.title,version:m.version,wall,load,risk,safe,gain,utility:utility/(1+(wall/13)**3)});
  }
 }
 out.sort((a,b)=>b.utility-a.utility||a.dist-b.dist||a.bid-b.bid);
 const rows=out.filter(p=>{if(used.has(p.bid))return false;used.add(p.bid);return true});
 return {rows,scanned,checked};
}

// Only explicit feedback is stored. Simulation losses stay separate from real failures.
const frontMemory=new Map();
const frontIndexMemory=new Map();
function frontBans(id){
 if(!id)return [];
 if(!frontMemory.has(id)){
  let rows=[];
  try{rows=JSON.parse(localStorage.getItem('skillpilot:limits:7:'+id))||[]}catch{}
  const clean=Array.isArray(rows)?rows.filter(a=>a?.bid>0&&a.rate>=.5&&a.rate<=1.5):[];
  frontMemory.set(id,clean);
  const idx=new Map();
  for(const a of clean){const prev=idx.get(a.bid);if(prev==null||a.rate<prev)idx.set(a.bid,a.rate);}
  frontIndexMemory.set(id,idx);
 }
 return frontMemory.get(id);
}
function frontMark(id,bid,rate,remove=false){
 const rows=frontBans(id).filter(r=>r.bid!==bid);
 if(!remove)rows.push({bid,rate});
 localStorage.setItem('skillpilot:limits:7:'+id,JSON.stringify(rows));
 frontMemory.set(id,rows);
 const idx=new Map();
 for(const a of rows){const prev=idx.get(a.bid);if(prev==null||a.rate<prev)idx.set(a.bid,a.rate);}
 frontIndexMemory.set(id,idx);
}
function frontBanned(bans,bid,rate,mods){
 if(mods && normalizeMods(mods))return false;
 if(bans instanceof Map){const r=bans.get(bid);return r!=null && rate>=r-.001;}
 return Array.isArray(bans) && bans.length>0 && bans.some(a=>a.bid===bid && rate>=a.rate-.001);
}
function frontBanLookup(id){
 if(!id)return null;
 frontBans(id);
 return frontIndexMemory.get(id)||null;
}
function frontDecision(model,data,bid,rate,s,mode){
 const p=model?.estimate(bid,rate);
 const blocked=frontBanned(frontBans(data.characterId),bid,rate,'')||unlockedRates(10).some(v=>v<=rate&&model?.blocked.has(bid+'|'+v))||
  data.passStats?.comboPassStats?.get(sampleKey(bid,rate,''))?.recent?.at(-1)===false;
 // Use the simulator only for downside stress. A high simulated acc cannot inflate PP.
 const loss=p&&s.med!=null?Math.max(0,p.acc-s.med)*.05*p.scale:0;
 const extra=p?.personalRisk?.level||0;
 const minHp=(mode==='steady'?20:8)+Math.round(24*extra);
 const floor=p&&s.pass?Math.max(0,p.pp-loss):0;
 const delta=model?.book.delta(bid,floor)||0;
 let why='';
 if(blocked)why='失败记录';
 else if(!s.pass)why='全部失败';
 else if(s.pass<s.n*(mode==='steady'?1:.875+.125*extra))why='通过次数不足';
 else if(!(s.hp10>=minHp))why='剩余血量低';
 else if(!p||p.dist>2.65||p.eff>model.max*(mode==='steady'?1:1.04)||p.peak>model.peak*1.16)why='超出样本范围';
 else if(data.ppData?.lovedBids?.has(bid)||metaCache.get(bid)?.loved||
  (metaCache.get(bid)?.status&&!['ranked','approved'].includes(String(metaCache.get(bid).status).toLowerCase())))why='不计 PP';
 else if(model.seen.has(bid+'|'+rate))why='已有成绩';
 else if(!(delta>.01))why='增量过低';
 else if(!data.warmup?.live)why='缺少当前热身';
 return {bid,rate,s,p,why,floor,delta,minHp};
}
function frontChoose(results,mode){
 return results.filter(x=>!x.why).sort((a,b)=>{
  const value=x=>x.delta*(mode==='steady'?x.rate:1)*x.s.p;
  return value(b)-value(a)||b.s.hp10-a.s.hp10;
 })[0];
}
function frontTitle(bid){
 const m=metaCache.get(bid);
 return (m?.title||'#'+bid)+(m?.version?' ['+m.version+']':'');
}
function FrontPanel({data,back,onPlaylistsChanged}){
 const [mode,setMode]=React.useState('attack'),[fresh,setFresh]=React.useState(false),[count,setCount]=React.useState(8);
 const [list,setList]=React.useState([]),[summary,setSummary]=React.useState(''),[msg,tell]=React.useState('');
 const [busy,run]=React.useState(''),[q,search]=React.useState(''),[rate,change]=React.useState(1);
 const [taken,take]=React.useState(new Map()),[results,show]=React.useState(new Map()),[skip,hide]=React.useState(new Set());
 const token=React.useRef(0),model=React.useRef(null),[rev,refresh]=React.useState(0);
 const [audit,setAudit]=React.useState(null);
 const id=data.characterId,steps=speedSteps(data.skillDetails.speed),rates=unlockedRates(steps);
 const bans=frontBans(id),problem=String(q).trim().toLowerCase();
 const matches=problem?[...metaCache].filter(([bid,m])=>m.keys===7&&(String(bid)===problem||frontTitle(bid).toLowerCase().includes(problem))).slice(0,6):[];
 const rows=list.filter(p=>!skip.has(p.bid)&&(p.manual||!frontBanned(bans,p.bid,p.rate,''))).slice(0,10);
 React.useEffect(()=>()=>{token.current++},[]);
 const reset=()=>{setAudit(null);model.current=null;token.current++;run('');setList([]);take(new Map());show(new Map());hide(new Set());tell('');setSummary('')};
 const base=()=>frontModel(data.frontHistory||[],data);
 const label={attack:'激进冲分',steady:'稳健刷分',limit:'熟图提速'};
 const entry=(bid,rate)=>({bid,rate,title:frontTitle(bid),mods:'',repeat:1});
 const erase=bid=>{take(prev=>{const a=new Map(prev);a.delete(bid);return a})};
 const update=(bid,rate,remove=false)=>{
  try{
   frontMark(id,bid,rate,remove);refresh(rev+1);erase(bid);
   show(prev=>{const a=new Map(prev);a.delete(bid);return a});
   tell(remove?'已解除限制，可重新试算':'已排除本角色这张图的 NM ×'+rate+' 及更快倍率，低速仍可试算');
  }catch{tell('未能写入本地限制，请检查存储权限')}
 };
 async function loadRecent(k){
  const pending=[...new Set((data.frontHistory||[]).slice(-2400).filter(x=>!x.mods).map(x=>x.bid))].filter(b=>!chartCache.get(b)?.tails);
  for(let i=0;i<pending.length;i+=40){
   tell('补读已玩谱面 '+i+' / '+pending.length);await ensureChartsLoaded(pending.slice(i,i+40));if(k!==token.current)return false;
  }
  return true;
 }
 async function review(){
  const k=++token.current;run('review');setAudit(null);
  try{
   if(!await loadRecent(k))return;
   const out=await adaptReview(data.frontHistory||[],data.frontAnchors,()=>k===token.current,
    (i,n)=>tell('按时间回放 '+i+' / '+n+' · 仅比较已通关成绩'));
   if(k!==token.current)return;
   setAudit(out);tell(out?'':'样本不足。需要先有 8 张训练图，再有至少 5 个可预测的新组合。');
  }catch(e){if(k===token.current)tell(e.message)}
  finally{if(k===token.current)run('')}
 }
 async function scan(){
  reset();const k=++token.current;run('scan');
  try{
   if(!await loadRecent(k))return;
   model.current=base();
   if(!model.current){tell('需要至少 8 张有 NM 成绩和完整物件的 7K 谱面。可在档案库补齐谱面缓存，或直接搜索单图。');return}
   const it=frontCandidates(data,model.current,mode,fresh);
   let next=it.next(),at=Date.now();
   while(!next.done){
    if(Date.now()-at>=20){
     tell('筛选中 · 已检查 '+next.value.checked+' 张');await new Promise(r=>setTimeout(r,1));
     if(k!==token.current)return;at=Date.now();
    }
    next=it.next();
   }
   const {rows,scanned}=next.value;
   setSummary(model.current.maps.size+' 张训练图 · 缓存 '+Math.round(scanned/rates.length)+' 张 · '+scanned+' 个倍率组合 · '+rows.length+' 张候选');
   setList(rows);tell(rows.length?'':'没有符合条件的未打组合，可切换模式或在档案库补齐缓存。');
  }catch(e){if(k===token.current)tell(e.message)}
  finally{if(k===token.current)run('')}
 }
 async function sample(items,around=false,manual=false){
  const k=++token.current,valid=()=>k===token.current;run('test');
  if(manual){model.current=null;setList(items);setSummary('指定谱面 · 单独试算');hide(new Set());take(new Map());show(new Map());search('')}
  try{
   for(const [i,e] of items.entries()){
    const bid=e.bid;
    if(!valid())return;
    erase(bid);show(prev=>{const a=new Map(prev);a.delete(bid);return a});
    try{
     if(!chartCache.get(bid)?.tails)await ensureChartsLoaded([bid]);
     if(!valid())return;
     const c=LocalMania.unpack(chartCache.get(bid)),plays=await LocalMania.memory(7,id,bid,data.playedBidCounts?.[bid]||0);
     const p=playbackProfile(data),tests=[];
     const choices=around?rates.filter(r=>Math.abs(e.rate-r)<.051):[e.rate];
     const fit=model.current??(model.current=base());
     for(const r of choices){
      const s=await LocalMania.sample(c,p,r,[],plays,count,valid,n=>tell((i+1)+'/'+items.length+' · ×'+r.toFixed(2)+' · '+n+'/'+count));
      if(!s||!valid())return;
      tests.push(frontDecision(fit,data,bid,r,s,mode));
     }
     show(prev=>new Map(prev).set(bid,tests));
     const pick=frontChoose(tests,mode);
     if(pick)take(prev=>new Map(prev).set(bid,entry(bid,pick.rate)));
    }catch(err){if(valid())show(prev=>new Map(prev).set(bid,[{error:err.message}]))}
   }
   if(valid())tell('已试算 · 每张图最多选一个倍率。可点「移除」取消入选。');
  }catch(e){if(valid())tell(e.message)}
  finally{if(valid())run('')}
 }
 async function save(){
  run('save');
  try{
   const entries=[...taken.values()];
   if(entries.some(x=>frontBanned(frontBans(id),x.bid,x.rate,'')))throw Error('失败记录已更新，请重算。');
   const res=await saveNativePlaylist({name:'[SkillPilot] '+label[mode],entries,characterId:id,ruleset:'mania7k',scoredSkills:data.skillDetails});
   const stored=notePlaylist(data,entries,queueDelay(),true);
   take(new Map());tell((stored?'':'未能保存冷却。')+'已新建 '+res.name+' · '+res.count+' 首，重启后可见。');onPlaylistsChanged?.();
  }catch(e){tell(e.message)}
  finally{run('')}
 }
 const btn=(t,fn,off=false)=>h('button',{className:'btn btn-xs',onClick:fn,disabled:!!busy||off},t);
 const line=(...a)=>h('div',{className:'ctrl-row',style:{gap:6,flexWrap:'wrap',margin:'4px 0'}},...a);
 const pct=x=>x==null?'—':x.toFixed(1)+'%';
 const sec=t=>t==null?'—':fmtTime(Math.round(t/1000));
 const select=(title,value,set,values,fmt)=>h('select',{'aria-label':title,value,disabled:!!busy,style:{width:'auto'},onChange:e=>set(+e.target.value)},values.map(v=>h('option',{key:v,value:v},fmt(v))));
 return h('div',{className:'sp-front',style:{padding:'6px 10px',overflow:'auto',minHeight:0,flex:1}},
  line(btn('返回 PP / Acc',back),h('div',{className:'seg'},Object.keys(label).map(m=>h('button',{key:m,disabled:!!busy,className:mode===m?'on':'',onClick:()=>{reset();setMode(m);if(m==='limit')setFresh(false)}},label[m]))),
   mode!=='limit'&&h('label',null,h('input',{type:'checkbox',disabled:!!busy,checked:fresh,onChange:e=>{reset();setFresh(e.target.checked)}}),' 只看新图'),
   btn('筛选已缓存谱面',scan),select('每档试算次数',count,setCount,[4,8,16,24,32],n=>n+' 次/档'),
   btn('试算本页',()=>sample(rows),!rows.length),btn('试算本页 ±0.05×',()=>sample(rows,true),!rows.length),
   busy&&busy!=='save'&&h('button',{className:'btn',onClick:()=>{token.current++;run('');tell('已停止，保留已完成结果')}},'停止'),
   btn('新建试打单 ('+taken.size+')',save,!taken.size)),
  line(h('input',{placeholder:'谱面编号或曲名',value:q,disabled:!!busy,'aria-label':'查找 7K 谱面',style:{width:190},onChange:e=>search(e.target.value)}),
   select('试打倍率',rate,change,rates,x=>'×'+x.toFixed(2)),
   btn('本机验证',review,!!data.adaptiveOff),
   audit&&btn('导出汇总',()=>downloadJsonFile('SkillPilot-validation.json',JSON.stringify(audit,null,2))),
   h('span',{className:'xp-sub'},'当前 Speed '+spEffectiveLevelOf(data.skillDetails.speed).toFixed(1)+' · Jacks '+spEffectiveLevelOf(data.skillDetails.jacks).toFixed(1)+' · '+(data.warmup?.live?'热身 '+data.warmup.minutes.toFixed(1)+' min':'热身未知，按 Peak 中点试算，不自动选入'))),
  audit&&h('div',{className:'xp-sub',style:{whiteSpace:'normal',lineHeight:1.65}},
   '最近 '+audit.all.count+' 个首次通关组合中，'+audit.tracked+' 个有此前的技能记录。平均绝对误差（基准 → 自适应） PP '+
   audit.all.pp34+' → '+audit.all.pp35+'，Acc '+audit.all.acc34+' → '+audit.all.acc35+' 个百分点。仅导出样本数和汇总误差，不含逐局成绩。'),
  problem&&(matches.length?matches.map(([bid])=>h('div',{key:bid},line(btn('测相邻倍率',()=>sample([{bid,rate,manual:true}],true,true)),btn('记为打不过',()=>update(bid,rate)),frontTitle(bid)+' #'+bid))):'未找到本机 7K 谱面'),
  !!bans.length&&h('details',null,h('summary',null,'实战限制 · '+bans.length),bans.map(a=>h('div',{key:a.bid},btn('解除',()=>update(a.bid,a.rate,true)),' '+frontTitle(a.bid)+' ≥ ×'+a.rate))),
  h('div',{className:'xp-sub',style:{whiteSpace:'normal',lineHeight:1.65}},'仅 NM。PP 和总增量以通关为前提，按单图替换最佳成绩计算。各档从同一状态独立模拟，显示公开 Bot 通过次数和各局最低 HP 的 P10。实服可能不同。'),
  model.current&&h('div',{className:'xp-sub',style:{whiteSpace:'normal'}},adaptSummary(model.current)),
  h('div',{role:'status',style:{margin:'6px 0'}},[summary,msg].filter(Boolean).join(' · ')),
  rows.length>0&&h('table',{style:{width:'100%'}},h('thead',null,h('tr',null,['图名 / 倍率','通关后估计','公开模拟 / 最低血量','操作'].map(t=>h('th',{key:t},t)))),
   h('tbody',null,rows.map(e=>{
    const bid=e.bid,r=results.get(bid),pick=taken.get(bid),pred=e.manual?model.current?.estimate(bid,e.rate):e;
    return h('tr',{key:bid},
     h('td',{style:{whiteSpace:'normal',maxWidth:225,overflowWrap:'anywhere'}},frontTitle(bid),h('br'),(e.kind||'#'+bid)+' · ×'+e.rate.toFixed(2)),
     h('td',null,pred?h('span',null,pct(pred.acc)+' · '+Math.round(pred.pp)+' pp',h('br'),'总增量 +'+pred.delta.toFixed(2)):'—'),
     h('td',{style:{whiteSpace:'normal'}},r?r.map(t=>t.error?h('span',{key:'err'},t.error):h('div',{key:t.rate,className:t.why?'front-risk':pick?.rate===t.rate?'front-good':'',title:'最低点时间中位数 '+sec(t.s.lowAt)+' · 5 秒最大净掉血中位数 '+t.s.loss5?.toFixed(1)+' HP'},
      '×'+t.rate.toFixed(2)+' · '+t.s.pass+'/'+t.s.n+' · HP '+Math.floor(t.s.hp10)+(t.s.med!=null?' · '+pct(t.s.med):'')+' · '+(t.s.death!=null?'失败 '+sec(t.s.death)+' · ':'')+(t.p?.personalRisk?.level>0?'近似图失败 '+t.p.personalRisk.loss+'/'+t.p.personalRisk.n+' · 要求 HP ≥'+t.minHp+' · ':'')+(t.why||(pick?.rate===t.rate?'入选 +'+t.delta.toFixed(2):'可选')),
      !t.why&&btn(pick?.rate===t.rate?'移除':'选用',()=>pick?.rate===t.rate?erase(bid):take(prev=>new Map(prev).set(bid,entry(bid,t.rate)))))):'待试算'),
     h('td',null,line(btn('测三档',()=>sample([e],true)),btn('跳过',()=>{erase(bid);hide(new Set([...skip,bid]))}),btn('打不过',()=>update(bid,pick?.rate??e.rate)))));
   }))));
}

// Approximate the non-random part of JackSpeed.bandStrain. Full Bot checks still
// handle the probabilistic press merges, timing windows, other skills and actual HP.
const frontTimings=new WeakMap();
function frontLate(c,rate,interval){
 if(!c?.heads?.length||!interval||c.keys!==7)return null;
 let bucket=frontTimings.get(c);
 if(!bucket||bucket.interval!==interval){bucket={interval,items:new Map()};frontTimings.set(c,bucket)}
 if(!bucket.items.has(rate))bucket.items.set(rate,frontLateScan(c,rate,interval));
 return bucket.items.get(rate);
}
function frontLateScan(c,rate,interval){
 if(!interval||!c?.heads?.length||c.keys!==7)return null;
 const last=new Float64Array(7).fill(-1e6),debt=new Float64Array(7),jump=new Uint8Array(7);
 const a=c.heads,late=[];let left=0,worst=0,max=0,when=0;
 for(let i=0;i<a.length;){
  const t0=a[i]>>>4,t=t0/rate;let end=i,n=0;
  while(end<a.length&&(a[end]>>>4)===t0){if((a[end]&7)<4)n++;end++}
  for(let j=i;j<end;j++){
   const l=a[j]&7,gap=t-last[l];if(gap<50)continue;
   const both=(l<4?n:end-i-n)>1;
   const add=interval-gap;
   const d=debt[l]=Math.max(0,debt[l]+(add>0&&both&&jump[l] ? .6 : 1)*add);
   jump[l]=+both;last[l]=t;max=Math.max(max,d);
   if(d<95)continue;
   late.push(t);while(late[left]<t-5000)left++;
   if(late.length-left>worst){worst=late.length-left;when=t+(c.firstTime||0)/rate}
  }
  i=end;
 }
 return {max,worst,when,late:late.length};
}

function frontInterval(d){
 try{return LocalMania.jackInterval(playbackProfile(d))}catch{return 0}
}
function frontWall(stats,bid,rate,mods){
 const ln=lnHazard(stats,bid,rate,mods);
 if(ln)return ln;
 if(normalizeMods(mods).includes('NF')||!stats?.jackInterval)return null;
 const k=sampleKey(bid,rate,mods),st=stats.comboPassStats?.get(k);
 if(stats.quality?.get(k)?.stage==='near'&&st?.recent?.length>=2&&st.recent.slice(-2).every(Boolean))return null;
 const t=frontLate(chartCache.get(bid),rate,stats.jackInterval);
 return t?.worst>=20?t:null;
}

const OVERLAY_ID = "addon-skillpilot";
const HOTKEY = { key: "k", code: "KeyK", ctrl: true, shift: true };
const CACHE_KEY = "skillpilot:meta-cache:v7";
const CHART_CACHE_KEY = "skillpilot:chart-physics:v2";
const CHART_IDB_NAME = "SkillPilotChartCacheDB";
const CHART_IDB_STORE = "charts";
const LAUNCHER_POS_KEY = "skillpilot:launcher-pos:v1";
const HUD_POS_KEY = "skillpilot:hud-pos:v1";
const HUD_COLLAPSED_KEY = "skillpilot:hud-collapsed:v1";
const HUD_CARD_IDS = ["judgements", "nowPlaying", "nextLevel", "thermalPace"];
const GUIDE_SEEN_KEY = "skillpilot:guide-seen:v1";
const KNOWN_MAPS_KEY = "skillpilot:known-maps:v1";
const SESSION_CLOCK_KEY = "skillpilot:session-clock:v1";
const OFFLINE_HISTORY_KEY = "skillpilot:offline-history:v1";
const PL_BACKUPS_KEY = "skillpilot:pl-backups:v1";
const SENTINEL_SEEN_KEY = "skillpilot:sentinel-seen:v1";
const PROGRESS_SNAP_KEY = "skillpilot:progress-snap:v1";
const PREFS_KEY = "skillpilot:prefs:v1";
const SP_UPDATE_CACHE_KEY = "skillpilot:update-check:v1";
const SP_GITHUB_REPO = "hinakayuki/oss-idle-SkillPilot";
const SP_CURRENT_VERSION = "3.4.0";
const SP_UPDATE_TTL_MS = 12 * 60 * 60 * 1000;
const SHARE_PREFIX = "SPPL1:";
const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_OFFLINE_GAP_MS = 60 * 1000; // >= 60s closed counts as an offline session
const HUD_JUDGEMENTS = ["DIVINE", "MARVELOUS", "PERFECT", "GREAT", "GOOD", "BAD", "MISS"];
const HUD_JUDGE_COLORS = {
	DIVINE: "#a8f0ff",
	MARVELOUS: "#ffe88a",
	PERFECT: "#ffd24a",
	GREAT: "#6fe07a",
	GOOD: "#4aa6ff",
	BAD: "#c084fc",
	MISS: "#ff5a72",
};

const SKILLS_7K = [
	"accuracy", "speed", "stamina", "jacks", "independence",
	"ln", "technical", "focus", "sv", "memory",
];
const SKILLS_4K = [
	"accuracy", "speed", "stamina", "jackspeed", "coordination",
	"release", "reading", "consistency", "concentration", "speedjam", "memory",
];
const ONLY_7K_KEYS = new Set(["jacks", "independence", "ln", "technical", "focus", "sv"]);
const ONLY_4K_KEYS = new Set(["jackspeed", "coordination", "release", "reading", "consistency", "concentration", "speedjam"]);

const SKILL_SHORT = {
	accuracy: ["Accuracy", "准度"],
	speed: ["Speed", "速度"],
	stamina: ["Stamina", "耐力"],
	jacks: ["Jacks", "纵连"],
	jackspeed: ["JackSpd", "纵连"],
	independence: ["Indep.", "独立"],
	coordination: ["Coord.", "协调"],
	ln: ["LN", "长条"],
	release: ["Release", "松手"],
	technical: ["Tech", "技术"],
	reading: ["Reading", "读谱"],
	focus: ["Focus", "专注"],
	consistency: ["Consist.", "稳定"],
	concentration: ["Concent.", "集中"],
	sv: ["SV", "变速"],
	speedjam: ["SpdJam", "变速"],
	memory: ["Memory", "记忆"],
};

const SKILL_LABELS = {
	accuracy: "Accuracy 准度",
	speed: "Speed 速度",
	stamina: "Stamina 耐力",
	jacks: "Jacks 纵连",
	jackspeed: "Jack Speed 纵连",
	independence: "Independence 独立",
	coordination: "Coordination 协调",
	ln: "LN 长条",
	release: "Release 松手",
	technical: "Technical 技术",
	reading: "Reading 读谱",
	focus: "Focus 专注",
	consistency: "Consistency 稳定",
	concentration: "Concentration 集中",
	sv: "SV 变速",
	speedjam: "Speedjam 变速",
	memory: "Memory 记忆",
};

const MINDBLOCK_IMMUNE_7K = new Set(["speed", "stamina", "jacks", "ln", "memory"]);
const MINDBLOCK_IMMUNE_4K = new Set(["speed", "stamina", "jackspeed", "memory"]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ─── Formatters & Math ──────────────────────────────────────────────────────
function fmtXP(v) {
	const n = Number(v) || 0;
	if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
	if (n >= 1e4) return `${(n / 1e3).toFixed(1)}k`;
	if (n >= 1e3) return `${(n / 1e3).toFixed(2)}k`;
	return String(Math.round(n));
}

function fmtTime(sec) {
	const s = Math.max(0, Math.round(Number(sec) || 0));
	const h = Math.floor(s / 3600);
	const m = Math.floor((s % 3600) / 60);
	const r = s % 60;
	if (h > 0) return `${h}h ${m < 10 ? "0" : ""}${m}m`;
	return `${m}:${r < 10 ? "0" : ""}${r}`;
}

function fmtAgo(ts) {
	if (!ts) return "-";
	const diff = Math.max(0, Math.floor((Date.now() - ts) / 1000));
	if (diff < 60) return `${diff}s前`;
	if (diff < 3600) return `${Math.floor(diff / 60)}m前`;
	if (diff < 86400) return `${Math.floor(diff / 3600)}h前`;
	return `${Math.floor(diff / 86400)}d前`;
}

function fmtDateTime(ts) {
	if (!ts) return "-";
	const d = new Date(ts);
	const mm = String(d.getMonth() + 1).padStart(2, "0");
	const dd = String(d.getDate()).padStart(2, "0");
	const hh = String(d.getHours()).padStart(2, "0");
	const mi = String(d.getMinutes()).padStart(2, "0");
	return `${mm}-${dd} ${hh}:${mi}`;
}

function fmtDurationLong(sec) {
	const s = Math.max(0, Math.round(Number(sec) || 0));
	const d = Math.floor(s / 86400);
	const h = Math.floor((s % 86400) / 3600);
	const m = Math.floor((s % 3600) / 60);
	if (d > 0) return `${d}d ${h}h ${m}m`;
	if (h > 0) return `${h}h ${m}m`;
	if (m > 0) return `${m}m ${s % 60}s`;
	return `${s}s`;
}

// ─── Offline Session Clock & History Storage ────────────────────────────────
function readSessionClock() {
	try {
		const raw = localStorage.getItem(SESSION_CLOCK_KEY);
		if (!raw) return null;
		const obj = JSON.parse(raw);
		if (obj && typeof obj.lastSeenAt === "number" && obj.lastSeenAt > 0) return obj;
	} catch {
		// ignore
	}
	return null;
}

function writeSessionClock(ts, extra = {}) {
	try {
		const prev = readSessionClock() || {};
		localStorage.setItem(SESSION_CLOCK_KEY, JSON.stringify({
			...prev,
			...extra,
			lastSeenAt: Number(ts) || Date.now(),
		}));
	} catch {
		// ignore
	}
}

function loadOfflineHistory() {
	try {
		const raw = localStorage.getItem(OFFLINE_HISTORY_KEY);
		if (!raw) return [];
		const arr = JSON.parse(raw);
		return Array.isArray(arr) ? arr : [];
	} catch {
		return [];
	}
}

function saveOfflineHistory(list) {
	try {
		localStorage.setItem(OFFLINE_HISTORY_KEY, JSON.stringify((list || []).slice(0, 80)));
	} catch {
		// ignore
	}
}

function upsertOfflineHistory(record) {
	if (!record || !record.id) return loadOfflineHistory();
	const list = loadOfflineHistory();
	const idx = list.findIndex((x) => x.id === record.id);
	if (idx >= 0) {
		list[idx] = record;
	} else {
		list.unshift(record);
	}
	list.sort((a, b) => (b.openedAt || 0) - (a.openedAt || 0));
	const trimmed = list.slice(0, 80);
	saveOfflineHistory(trimmed);
	return trimmed;
}

const DEFAULT_PREFS = {
	onPlayEnd: true,
	watchMaps: true,
	autoModel: true,
	intervalSec: 0,
	offlinePopup: true,
	popupPos: "top-right", // "top-right" | "center"
	cacheCapMb: 64, // Default 64MB dedicated .osu physics cache (restart-effective)
	showLauncher: true,
	// 4 independent floating HUD overlay cards (Thermal Pace optional, default OFF)
	hudMasterHide: false,
	hudJudgements: true,
	hudNowPlaying: true,
	hudNextLevel: true,
	hudThermalPace: false,
	hudSnap: true,
	hudOpacity: 92, // 55..100 (%)
	hudScale: 100, // 85 | 95 | 100 | 110 (%)
	hudLocked: false,
	hudHideInPanel: true,
	hudShowMapa: true,
	hudShowPassBadge: true,
	hudNextMode: "next", // "next" | "prestige"
	hudNextCount: 3, // 3 | 4 | 5
	// Default Peak Planner parameters
	defaultPlanHours: 12, // 4 | 8 | 12 | 24
	defaultKeepPeak: true, personalCalibration:true, trackerHeat:true,
	defaultPlanMode: "aggressive", // "aggressive" | "balanced"
	defaultMbPausePct: 50, // 25 | 35 | 50 | 65
	defaultMbResumePct: 85, // 75 | 85 | 95
	defaultMaxNonImm: 6, // 3 | 6 | 8
	defaultMaxImm: 10, // 5 | 10 | 15 | 20
	// Idle Sentinel Alerts (low-noise milestone & fatigue monitor)
	sentinelEnabled: true,
	sentinelFatigue: true,
	sentinelFailStreak: true,
	sentinelPrestige: false,
	sentinelGene: false,
	// Lightweight GitHub Releases update checker (12h cache, zero background spam)
	autoCheckUpdate: true,
	updateChannel: "prerelease", // "stable" | "prerelease"
};

function spCompareSemver(a, b) {
	const clean = (s) => String(s || "").replace(/^v/i, "").trim();
	const [coreA, preA = ""] = clean(a).split("-", 2);
	const [coreB, preB = ""] = clean(b).split("-", 2);
	const pa = coreA.split(".").map((n) => parseInt(n, 10) || 0);
	const pb = coreB.split(".").map((n) => parseInt(n, 10) || 0);
	for (let i = 0; i < 3; i++) {
		if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
	}
	if (!preA && !preB) return 0;
	if (!preA) return 1;
	if (!preB) return -1;
	return preA.localeCompare(preB, undefined, { numeric: true });
}

function spBuildUpdateCmd(channel = "stable") {
	const rawUrl = `https://raw.githubusercontent.com/${SP_GITHUB_REPO}/main/scripts/install.ps1`;
	return channel === "prerelease"
		? `& ([scriptblock]::Create((irm ${rawUrl}))) -Channel prerelease`
		: `irm ${rawUrl} | iex`;
}

function spReadUpdateCache() {
	try {
		const raw = localStorage.getItem(SP_UPDATE_CACHE_KEY);
		const obj = raw ? JSON.parse(raw) : null;
		return obj && typeof obj === "object" ? obj : null;
	} catch {
		return null;
	}
}

async function spCheckForUpdate({ channel = "prerelease", force = false } = {}) {
	const ch = channel === "stable" ? "stable" : "prerelease";
	const cached = spReadUpdateCache();
	if (!force && cached && cached.channel === ch && (Date.now() - Number(cached.checkedAt || 0)) < SP_UPDATE_TTL_MS) {
		return {
			...cached,
			hasUpdate: spCompareSemver(cached.latestVer, SP_CURRENT_VERSION) > 0,
		};
	}
	try {
		let picked = null;
		if (ch === "stable") {
			const resLatest = await fetch(`https://api.github.com/repos/${SP_GITHUB_REPO}/releases/latest`, {
				headers: { Accept: "application/vnd.github+json" },
			});
			if (resLatest.ok) {
				const one = await resLatest.json();
				if (one && !one.draft && !one.prerelease) picked = one;
			}
			if (!picked) {
				const res = await fetch(`https://api.github.com/repos/${SP_GITHUB_REPO}/releases?per_page=30`, {
					headers: { Accept: "application/vnd.github+json" },
				});
				if (!res.ok) throw new Error(`HTTP ${res.status}`);
				const list = await res.json();
				if (!Array.isArray(list)) throw new Error("Invalid releases payload");
				picked = list.find((r) => r && !r.draft && !r.prerelease) || null;
			}
		} else {
			const res = await fetch(`https://api.github.com/repos/${SP_GITHUB_REPO}/releases?per_page=10`, {
				headers: { Accept: "application/vnd.github+json" },
			});
			if (!res.ok) throw new Error(`HTTP ${res.status}`);
			const list = await res.json();
			if (!Array.isArray(list)) throw new Error("Invalid releases payload");
			picked = list.find((r) => r && !r.draft) || null;
		}
		if (!picked) {
			return { ok: true, checkedAt: Date.now(), channel: ch, latestTag: `v${SP_CURRENT_VERSION}`, latestVer: SP_CURRENT_VERSION, prerelease: false, hasUpdate: false, url: `https://github.com/${SP_GITHUB_REPO}/releases`, notes: "" };
		}
		const latestTag = String(picked.tag_name || "");
		const latestVer = latestTag.replace(/^v/i, "").trim() || SP_CURRENT_VERSION;
		const info = {
			ok: true,
			checkedAt: Date.now(),
			channel: ch,
			latestTag,
			latestVer,
			prerelease: Boolean(picked.prerelease),
			hasUpdate: spCompareSemver(latestVer, SP_CURRENT_VERSION) > 0,
			url: String(picked.html_url || `https://github.com/${SP_GITHUB_REPO}/releases`),
			notes: String(picked.body || "").trim().slice(0, 260),
		};
		try { localStorage.setItem(SP_UPDATE_CACHE_KEY, JSON.stringify(info)); } catch { /* ignore */ }
		return info;
	} catch (e) {
		return { ok: false, error: e instanceof Error ? e.message : String(e), checkedAt: Date.now(), channel: ch, hasUpdate: false };
	}
}

function normalizePrefs(parsed) {
	if (!parsed || typeof parsed !== "object") return { ...DEFAULT_PREFS };
	const cap = clamp(Number(parsed.cacheCapMb || 64), 16, 256);
	const hudOpacity = clamp(Number(parsed.hudOpacity ?? 92), 55, 100);
	const hudScale = [85, 95, 100, 110].includes(Number(parsed.hudScale)) ? Number(parsed.hudScale) : 100;
	const hudNextCount = [3, 4, 5].includes(Number(parsed.hudNextCount)) ? Number(parsed.hudNextCount) : 3;
	const hudNextMode = parsed.hudNextMode === "prestige" ? "prestige" : "next";
	const defaultPlanHours = [4, 8, 12, 24].includes(Number(parsed.defaultPlanHours)) ? Number(parsed.defaultPlanHours) : 12;
	const defaultPlanMode = parsed.defaultPlanMode === "balanced" ? "balanced" : "aggressive";
	const defaultMbPausePct = [25, 35, 50, 65].includes(Number(parsed.defaultMbPausePct)) ? Number(parsed.defaultMbPausePct) : 50;
	const defaultMbResumePct = [75, 85, 95, 100].includes(Number(parsed.defaultMbResumePct)) ? Number(parsed.defaultMbResumePct) : 85;
	const defaultMaxNonImm = [3, 6, 8].includes(Number(parsed.defaultMaxNonImm)) ? Number(parsed.defaultMaxNonImm) : 6;
	const defaultMaxImm = [5, 10, 15, 20].includes(Number(parsed.defaultMaxImm)) ? Number(parsed.defaultMaxImm) : 10;
	const intervalSec = [0, 60, 300, 900].includes(Number(parsed.intervalSec)) ? Number(parsed.intervalSec) : 0;
	const popupPos = parsed.popupPos === "center" ? "center" : "top-right";
	return {
		...DEFAULT_PREFS,
		onPlayEnd: parsed.onPlayEnd !== false,
		watchMaps: parsed.watchMaps !== false,
		autoModel: parsed.autoModel !== false,
		intervalSec,
		offlinePopup: parsed.offlinePopup !== false,
		popupPos,
		cacheCapMb: cap,
		showLauncher: parsed.showLauncher !== false,
		hudMasterHide: Boolean(parsed.hudMasterHide),
		hudJudgements: parsed.hudJudgements !== false,
		hudNowPlaying: parsed.hudNowPlaying !== false,
		hudNextLevel: parsed.hudNextLevel !== false,
		hudThermalPace: Boolean(parsed.hudThermalPace),
		hudSnap: parsed.hudSnap !== false,
		hudOpacity,
		hudScale,
		hudLocked: Boolean(parsed.hudLocked),
		hudHideInPanel: parsed.hudHideInPanel !== false,
		hudShowMapa: parsed.hudShowMapa !== false,
		hudShowPassBadge: parsed.hudShowPassBadge !== false,
		hudNextMode,
		hudNextCount,
		defaultPlanHours,
		defaultPlanMode,
		defaultMbPausePct,
		defaultMbResumePct,
		defaultKeepPeak: parsed.defaultKeepPeak !== false, personalCalibration:parsed.personalCalibration!==false, trackerHeat:parsed.trackerHeat!==false,
		defaultMaxNonImm,
		defaultMaxImm,
		sentinelEnabled: parsed.sentinelEnabled !== false,
		sentinelFatigue: parsed.sentinelFatigue !== false,
		sentinelFailStreak: parsed.sentinelFailStreak !== false,
		sentinelPrestige: Boolean(parsed.sentinelPrestige),
		sentinelGene: Boolean(parsed.sentinelGene),
		autoCheckUpdate: parsed.autoCheckUpdate !== false,
		updateChannel: parsed.updateChannel === "stable" ? "stable" : "prerelease",
	};
}

function loadPrefs() {
	try {
		const raw = localStorage.getItem(PREFS_KEY);
		if (raw) return normalizePrefs(JSON.parse(raw));
	} catch {
		// ignore
	}
	return { ...DEFAULT_PREFS };
}

function savePrefs(prefs) {
	try {
		localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
	} catch {
		// ignore
	}
}

function defaultHudPositions() {
	const w = typeof window !== "undefined" ? (window.innerWidth || 1280) : 1280;
	const x = Math.max(14, w - 254);
	return {
		judgements: { x, y: 54 },
		nowPlaying: { x: Math.max(14, w - 446), y: 16 },
		nextLevel: { x, y: 452 },
		thermalPace: { x, y: 568 },
	};
}

function loadHudPositions() {
	const defs = defaultHudPositions();
	try {
		const raw = localStorage.getItem(HUD_POS_KEY);
		if (!raw) return defs;
		const parsed = JSON.parse(raw);
		const out = { ...defs };
		for (const k of HUD_CARD_IDS) {
			if (parsed?.[k] && Number.isFinite(Number(parsed[k].x)) && Number.isFinite(Number(parsed[k].y))) {
				out[k] = { x: clamp(Math.round(Number(parsed[k].x)), -100, 10000), y: clamp(Math.round(Number(parsed[k].y)), -100, 10000) };
			}
		}
		return out;
	} catch {
		return defs;
	}
}

function saveHudPositions(posMap) {
	try {
		localStorage.setItem(HUD_POS_KEY, JSON.stringify(posMap));
	} catch {
		// ignore
	}
}

function loadHudCollapsed() {
	const out = { judgements: false, nowPlaying: false, nextLevel: false, thermalPace: false };
	try {
		const raw = localStorage.getItem(HUD_COLLAPSED_KEY);
		if (!raw) return out;
		const parsed = JSON.parse(raw);
		for (const k of HUD_CARD_IDS) {
			out[k] = Boolean(parsed?.[k]);
		}
	} catch {
		// ignore
	}
	return out;
}

function saveHudCollapsed(map) {
	try {
		const out = {};
		for (const k of HUD_CARD_IDS) out[k] = Boolean(map?.[k]);
		localStorage.setItem(HUD_COLLAPSED_KEY, JSON.stringify(out));
	} catch {
		// ignore
	}
}

function resetHudPositionsStorage() {
	try {
		localStorage.removeItem(HUD_POS_KEY);
		localStorage.removeItem(HUD_COLLAPSED_KEY);
	} catch {
		// ignore
	}
	return defaultHudPositions();
}

function snapHudPosition(id, rawX, rawY, allPositions = {}, cardMetrics = {}, winW = 1280, winH = 720, scale = 1, threshold = 10) {
	const sc = clamp(Number(scale || 1), 0.75, 1.3);
	const myMetric = cardMetrics?.[id] || {};
	const myW = Math.max(140, Math.round(Number(myMetric.w || 236 * sc)));
	const myH = Math.max(28, Math.round(Number(myMetric.h || 100 * sc)));
	const maxX = Math.max(6, winW - myW - 6);
	const maxY = Math.max(6, winH - Math.min(myH, 56));
	let x = clamp(Math.round(rawX), 6, maxX);
	let y = clamp(Math.round(rawY), 6, maxY);
	const margin = 12;
	const gap = 8;

	const xTargets = [margin, Math.max(6, winW - myW - margin)];
	const yTargets = [margin, Math.max(6, winH - myH - margin)];

	for (const otherId of HUD_CARD_IDS) {
		if (otherId === id) continue;
		const om = cardMetrics?.[otherId];
		if (!om || !om.visible) continue;
		const op = allPositions?.[otherId];
		if (!op || !Number.isFinite(Number(op.x)) || !Number.isFinite(Number(op.y))) continue;
		const ox = Math.round(Number(op.x));
		const oy = Math.round(Number(op.y));
		const ow = Math.max(140, Math.round(Number(om.w || 236 * sc)));
		const oh = Math.max(28, Math.round(Number(om.h || 100 * sc)));
		xTargets.push(ox, ox + ow - myW, ox + ow + gap, ox - myW - gap);
		yTargets.push(oy, oy + oh - myH, oy + oh + gap, oy - myH - gap);
	}

	let bestDx = threshold + 1;
	let snappedX = false;
	for (const tx of xTargets) {
		const clampedTx = clamp(Math.round(tx), 6, maxX);
		const d = Math.abs(x - clampedTx);
		if (d <= threshold && d < bestDx) {
			bestDx = d;
			x = clampedTx;
			snappedX = true;
		}
	}

	let bestDy = threshold + 1;
	let snappedY = false;
	for (const ty of yTargets) {
		const clampedTy = clamp(Math.round(ty), 6, maxY);
		const d = Math.abs(y - clampedTy);
		if (d <= threshold && d < bestDy) {
			bestDy = d;
			y = clampedTy;
			snappedY = true;
		}
	}

	return { x, y, snappedX, snappedY };
}

function loadSentinelSeen() {
	try {
		const raw = localStorage.getItem(SENTINEL_SEEN_KEY);
		if (!raw) return {};
		const obj = JSON.parse(raw);
		return obj && typeof obj === "object" && !Array.isArray(obj) ? obj : {};
	} catch {
		return {};
	}
}

function saveSentinelSeen(map) {
	try {
		const now = Date.now();
		const clean = {};
		for (const [k, v] of Object.entries(map || {})) {
			const ts = Number(v || 0);
			if (ts > 0 && now - ts < 7 * DAY_MS) clean[k] = ts;
		}
		localStorage.setItem(SENTINEL_SEEN_KEY, JSON.stringify(clean));
	} catch {
		// ignore
	}
}

function loadProgressSnapshots() {
	try {
		const raw = localStorage.getItem(PROGRESS_SNAP_KEY);
		if (!raw) return [];
		const arr = JSON.parse(raw);
		return Array.isArray(arr) ? arr : [];
	} catch {
		return [];
	}
}

function saveProgressSnapshots(list) {
	try {
		localStorage.setItem(PROGRESS_SNAP_KEY, JSON.stringify((list || []).slice(-180)));
	} catch {
		// ignore
	}
}

function fmtLocalDayKey(ts = Date.now()) {
	const d = new Date(ts);
	const y = d.getFullYear();
	const m = String(d.getMonth() + 1).padStart(2, "0");
	const day = String(d.getDate()).padStart(2, "0");
	return `${y}-${m}-${day}`;
}

function upsertProgressSnapshot(entry) {
	if (!entry || !entry.date || !entry.ruleset) return loadProgressSnapshots();
	const list = loadProgressSnapshots();
	const idx = list.findIndex((x) => x.date === entry.date && x.ruleset === entry.ruleset);
	const merged = idx >= 0
		? {
				...list[idx],
				...entry,
				pp: Number(entry.pp || 0) > 0 ? Number(entry.pp) : Number(list[idx].pp || 0),
				rank: Number(entry.rank || 0) > 0 ? Number(entry.rank) : Number(list[idx].rank || 0),
				avgAcc: Number(entry.avgAcc || 0) > 0 ? Number(entry.avgAcc) : Number(list[idx].avgAcc || 0),
				updatedAt: Date.now(),
			}
		: { ...entry, updatedAt: Date.now() };
	if (idx >= 0) list[idx] = merged;
	else list.push(merged);
	list.sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.ruleset).localeCompare(String(b.ruleset)));
	const trimmed = list.slice(-180);
	saveProgressSnapshots(trimmed);
	return trimmed;
}

function exportSkillPilotBundle() {
	return {
		format: "SkillPilotConfigBundle",
		version: 1,
		appVersion: SP_CURRENT_VERSION,
		exportedAt: Date.now(),
		data: {
			prefs: loadPrefs(),
			hudPositions: loadHudPositions(),
			hudCollapsed: loadHudCollapsed(),
			launcherPos: loadLauncherPos(),
			playlistBackups: loadPlaylistBackups(),
			offlineHistory: loadOfflineHistory(),
			progressSnapshots: loadProgressSnapshots(),
		},
	};
}

function validateAndImportSkillPilotBundle(rawInput) {
	let obj = rawInput;
	if (typeof rawInput === "string") {
		const trimmed = rawInput.trim();
		if (!trimmed) return { ok: false, error: "导入内容为空，请粘贴 JSON 或选择导出文件。" };
		try {
			obj = JSON.parse(trimmed);
		} catch (e) {
			return { ok: false, error: `JSON 语法无效：${e?.message || "解析失败"}` };
		}
	}
	if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
		return { ok: false, error: "无效的迁移包结构：根节点必须是 JSON 对象。" };
	}
	if (obj.format !== "SkillPilotConfigBundle" || !obj.data || typeof obj.data !== "object" || Array.isArray(obj.data)) {
		return { ok: false, error: "非 SkillPilot 配置迁移包（缺少 format: SkillPilotConfigBundle 或 data 字段）。" };
	}
	const src = obj.data;
	const hasAnyKnown = ["prefs", "hudPositions", "hudCollapsed", "launcherPos", "playlistBackups", "offlineHistory", "progressSnapshots"].some((k) => src[k] !== undefined);
	if (!hasAnyKnown) {
		return { ok: false, error: "迁移包内不包含任何可识别的配置或备份字段。" };
	}

	const applied = {};
	if (src.prefs && typeof src.prefs === "object" && !Array.isArray(src.prefs)) {
		const nextPrefs = normalizePrefs(src.prefs);
		savePrefs(nextPrefs);
		applied.prefs = nextPrefs;
	}
	if (src.hudPositions && typeof src.hudPositions === "object" && !Array.isArray(src.hudPositions)) {
		const curPos = loadHudPositions();
		const nextPos = { ...curPos };
		let cnt = 0;
		for (const k of HUD_CARD_IDS) {
			const p = src.hudPositions[k];
			if (p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y))) {
				nextPos[k] = { x: clamp(Math.round(Number(p.x)), -100, 10000), y: clamp(Math.round(Number(p.y)), -100, 10000) };
				cnt++;
			}
		}
		if (cnt > 0) {
			saveHudPositions(nextPos);
			applied.hudPositions = nextPos;
		}
	}
	if (src.hudCollapsed && typeof src.hudCollapsed === "object" && !Array.isArray(src.hudCollapsed)) {
		const nextCol = loadHudCollapsed();
		for (const k of HUD_CARD_IDS) {
			if (k in src.hudCollapsed) nextCol[k] = Boolean(src.hudCollapsed[k]);
		}
		saveHudCollapsed(nextCol);
		applied.hudCollapsed = nextCol;
	}
	if (src.launcherPos && typeof src.launcherPos === "object" && !Array.isArray(src.launcherPos)) {
		const nextLp = {
			side: src.launcherPos.side === "right" ? "right" : "left",
			topPct: clamp(Number(src.launcherPos.topPct ?? 0.78), 0.06, 0.90),
		};
		saveLauncherPos(nextLp);
		applied.launcherPos = nextLp;
	}
	if (Array.isArray(src.playlistBackups)) {
		const validBackups = src.playlistBackups
			.filter((b) => b && typeof b === "object" && typeof b.code === "string" && b.code.trim().length >= 8)
			.slice(0, 20)
			.map((b, i) => ({
				id: String(b.id || `imp-${Date.now()}-${i}`),
				savedAt: Number.isFinite(Number(b.savedAt)) ? Number(b.savedAt) : Date.now(),
				name: String(b.name || "Imported Backup").slice(0, 80),
				ruleset: String(b.ruleset || "mania7k"),
				count: Math.max(0, Math.round(Number(b.count || 0))),
				reason: String(b.reason || "JSON 迁移包导入").slice(0, 80),
				code: b.code.trim(),
			}));
		savePlaylistBackups(validBackups);
		applied.backupsCount = validBackups.length;
	}
	if (Array.isArray(src.offlineHistory)) {
		const validHist = src.offlineHistory
			.filter((r) => r && typeof r === "object" && typeof r.id === "string" && Number.isFinite(Number(r.openedAt)))
			.slice(0, 80);
		saveOfflineHistory(validHist);
		applied.historyCount = validHist.length;
	}
	if (Array.isArray(src.progressSnapshots)) {
		const validSnaps = src.progressSnapshots
			.filter((s) => s && typeof s === "object" && typeof s.date === "string" && typeof s.ruleset === "string")
			.slice(-180);
		saveProgressSnapshots(validSnaps);
		applied.snapshotsCount = validSnaps.length;
	}
	return { ok: true, applied };
}

function downloadJsonFile(filename, text) {
	const blob = new Blob([text], { type: "application/json;charset=utf-8;" });
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = filename;
	document.body.appendChild(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function resetLauncherPosStorage() {
	try {
		localStorage.removeItem(LAUNCHER_POS_KEY);
	} catch {
		// ignore
	}
	return { side: "left", topPct: 0.78 };
}

function loadLauncherPos() {
	try {
		const raw = localStorage.getItem(LAUNCHER_POS_KEY);
		if (raw) {
			const obj = JSON.parse(raw);
			const side = obj?.side === "right" ? "right" : "left";
			const topPct = clamp(Number(obj?.topPct ?? 0.78), 0.06, 0.90);
			return { side, topPct };
		}
	} catch {
		// ignore
	}
	return { side: "left", topPct: 0.78 };
}

function saveLauncherPos(pos) {
	try {
		localStorage.setItem(LAUNCHER_POS_KEY, JSON.stringify({
			side: pos?.side === "right" ? "right" : "left",
			topPct: clamp(Number(pos?.topPct ?? 0.78), 0.06, 0.90),
		}));
	} catch {
		// ignore
	}
}

// ─── Base64 Playlist Share Code & Auto-Backup Helpers ───────────────────────
function utf8ToBase64(str) {
	const bytes = new TextEncoder().encode(str);
	let bin = "";
	for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
	return btoa(bin);
}

function base64ToUtf8(b64) {
	const bin = atob(b64);
	const bytes = new Uint8Array(bin.length);
	for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
	return new TextDecoder().decode(bytes);
}

function encodePlaylistCode({ name, ruleset, entries }) {
	const compact = (entries || []).map((e) => [
		Number(e.bid || e.beatmapId || 0),
		e.follow ? 0 : Number(e.rate ?? 1),
		normalizeMods(e.mods || "", false),
		Math.max(1, Math.round(Number(e.repeat || 1))),
	]).filter((t) => t[0] > 0);
	const payload = {
		v: 1,
		n: String(name || "Shared Playlist").slice(0, 80),
		r: String(ruleset || "mania7k"),
		t: Date.now(),
		e: compact,
	};
	return SHARE_PREFIX + utf8ToBase64(JSON.stringify(payload));
}

function decodePlaylistCode(raw) {
	const s = String(raw || "").trim();
	if (!s) throw new Error("请先粘贴 Base64 歌单分享码。");
	const b64 = s.startsWith(SHARE_PREFIX) ? s.slice(SHARE_PREFIX.length).trim() : s;
	let obj;
	try {
		obj = JSON.parse(base64ToUtf8(b64));
	} catch {
		throw new Error("Base64 分享码格式无效或已损坏，请检查是否完整复制。");
	}
	if (!obj || !Array.isArray(obj.e) || !obj.e.length) {
		throw new Error("分享码中不包含有效曲目列表。");
	}
	const entries = [];
	if (obj.r && obj.r !== "mania7k") throw new Error("仅支持 mania7k 分享码。");
	for (const row of obj.e) {
		if (!Array.isArray(row) || !row.length) throw new Error("分享码包含空行。");
		const bid = Number(row[0]), raw = (row[1] === "" || row[1] == null) ? 1 : Number(row[1]), repeat = Number(row[3] ?? 1);
		const [entry] = checkedEntries([{ bid, rate: raw, repeat, mods: row[2] }], 10).rows;
		entries.push({ ...entry, rate: raw === 0 ? 0 : entry.rate, follow: raw === 0 });
	}
	if (!entries.length) throw new Error("解析后有效曲目为 0 条。");
	return {
		name: String(obj.n || "Imported Playlist").slice(0, 80),
		ruleset: String(obj.r || "mania7k"),
		createdAt: Number(obj.t || Date.now()),
		entries,
	};
}


function loadPlaylistBackups() {
	try {
		const raw = localStorage.getItem(PL_BACKUPS_KEY);
		if (!raw) return [];
		const arr = JSON.parse(raw);
		return Array.isArray(arr) ? arr : [];
	} catch {
		return [];
	}
}

function savePlaylistBackups(list) {
	try {
		localStorage.setItem(PL_BACKUPS_KEY, JSON.stringify((list || []).slice(0, 20)));
	} catch {
		// ignore
	}
}

function addPlaylistBackup({ name, ruleset, entries, reason }) {
	const code = encodePlaylistCode({ name, ruleset, entries });
	const rec = {
		id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
		savedAt: Date.now(),
		name: String(name || "Backup"),
		ruleset: String(ruleset || "mania7k"),
		count: entries.length,
		reason: reason || "覆盖前自动备份",
		code,
	};
	const next = [rec, ...loadPlaylistBackups()].slice(0, 20);
	savePlaylistBackups(next);
	return rec;
}

async function copyText(text) {
	try {
		if (navigator.clipboard?.writeText) {
			await navigator.clipboard.writeText(text);
			return true;
		}
	} catch {
		// fallback below
	}
	try {
		const ta = document.createElement("textarea");
		ta.value = text;
		ta.style.cssText = "position:fixed;opacity:0;pointer-events:none;";
		document.body.appendChild(ta);
		ta.select();
		const ok = document.execCommand("copy");
		ta.remove();
		return ok;
	} catch {
		return false;
	}
}

function summarizeOfflineWindow(rows, { closedAt, openedAt, ruleset }) {
	const startTs = Number(closedAt) || 0;
	const endTs = Number(openedAt) || Date.now();
	const graceEnd = endTs + 15000;
	const bySkill = {};
	const byMap = new Map();
	let plays = 0;
	let totalXp = 0;

	for (const r of rows) {
		const playedAt = Number(r.playedAt || 0);
		if (playedAt <= startTs || playedAt > graceEnd) continue;
		const bid = Number(r.beatmapId);
		let gains = null;
		try {
			gains = typeof r.gains === "string" ? JSON.parse(r.gains) : r.gains;
		} catch {
			continue;
		}
		if (!gains || typeof gains !== "object") continue;
		if (!rowMatchesRuleset(ruleset, bid, gains)) continue;

		plays++;
		let playXp = 0;
		for (const [sk, rawV] of Object.entries(gains)) {
			const v = Number(rawV || 0);
			if (v > 0) {
				bySkill[sk] = (bySkill[sk] || 0) + v;
				playXp += v;
				totalXp += v;
			}
		}
		const prevMap = byMap.get(bid) || { bid, plays: 0, xp: 0 };
		prevMap.plays += 1;
		prevMap.xp += playXp;
		byMap.set(bid, prevMap);
	}

	const topMaps = [...byMap.values()]
		.sort((a, b) => b.xp - a.xp)
		.slice(0, 3)
		.map((m) => {
			const meta = metaCache.get(m.bid);
			return {
				bid: m.bid,
				title: meta?.title || `Beatmap #${m.bid}`,
				plays: m.plays,
				xp: Math.round(m.xp),
			};
		});

	const sortedSkills = Object.fromEntries(
		Object.entries(bySkill)
			.sort((a, b) => b[1] - a[1])
			.map(([k, v]) => [k, Math.round(v)]),
	);

	return {
		id: `${startTs}-${endTs}`,
		closedAt: startTs,
		openedAt: endTs,
		durationSec: Math.max(0, Math.round((endTs - startTs) / 1000)),
		plays,
		totalXp: Math.round(totalXp),
		bySkill: sortedSkills,
		topMaps,
		ruleset,
	};
}

function median(arr) {
	if (!arr.length) return 0;
	const sorted = [...arr].sort((a, b) => a - b);
	const mid = Math.floor(sorted.length / 2);
	return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function clamp(v, lo, hi) {
	if (!Number.isFinite(v)) return lo;
	return v < lo ? lo : v > hi ? hi : v;
}

// Critical fix: desktop library total_length is in milliseconds (e.g. 210000ms = 210s)!
function normalizeDurSec(raw) {
	let d = Number(raw || 0);
	if (!Number.isFinite(d) || d <= 0) return 0;
	if (d > 3600) d = d / 1000; // convert ms -> sec
	return d > 0 ? d : 0;
}

function csvCell(v) {
	const s = String(v ?? "");
	return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// Keep rates on the same two-decimal grid as the client's strict canPlayAt check.
function speedSteps(speed) {
	const u = Number(speed?.upgrades), p = Number(speed?.prestige);
	return [u, p].every(x => Number.isSafeInteger(x) && x >= 0) ? Math.min(10, u + p) : 0;
}

function legalRate(rate, steps) {
	const n = Number(rate);
	const k = Number.isInteger(steps) ? clamp(steps, 0, 10) : 0;
	return Number.isFinite(n) && n > 0 ? clamp(Math.round(n / 0.05), 20 - k, 20 + k) / 20 : 1;
}

function unlockedRates(steps) {
	const k = clamp(Math.trunc(Number(steps) || 0), 0, 10);
	return Array.from({ length: k * 2 + 1 }, (_, i) => (20 + i - k) / 20);
}

function rateRangeText(steps) {
	return steps ? '×' + legalRate(0.5, steps) + ' 至 ×' + legalRate(1.5, steps) : '仅 ×1';
}

function setting7k(key, fallback) {
	try {
		return JSON.parse(localStorage.getItem(key + ":mania7k") ?? localStorage.getItem(key) ?? "null") ?? fallback;
	} catch { return fallback; }
}

function queueDelay() {
	const n = Number(setting7k("autopilotDelay", 30));
	return Number.isFinite(n) ? clamp(Math.round(n), 3, 120) : 30;
}

const LEAD_SEC = 2;
// A configured 3s countdown is not the elapsed time between the end of one chart
// and the start of the next. The unattended server grants 5s for result collection
// and settles on sweeps. Estimate its extra lag from recent, consecutive finishes.
// Never move the user's slider or include lead-in twice.
function chartTimes(k){
	const [id,raw]=k.split("|"),r=Number(raw);
	const c=chartCache.get(+id),meta=metaCache.get(+id);
	if(!(r>=.50 && r<=1.5))return null;
	const dur=(c?.strainSec ? c.durSec : normalizeDurSec(meta?.dur))/r;
	const active=c?.strainSec ? c.strainSec/r : dur;
	return active>=15 && active<=dur+.1 && dur<=3600 ? {dur,active}:null;
}
function unattendedGap(scores,setting){
	const extra=[];
	for(let i=scores.length-1;i>0&&i>=scores.length-90;i--){
		const x=scores[i],prev=scores[i-1],len=chartTimes(x.k);
		if(!len || x.at<Date.now()-3*DAY_MS || x.failed || prev.failed)continue;
		const delta=(x.at-prev.at)/1000-len.dur-LEAD_SEC-setting;
		if(delta>=-1.5 && delta<=12)extra.push(delta);
	}
	const normal=extra.filter(v=>v>=3.5 && v<=10.5);
	const learned=normal.length>=10 && normal.length>=extra.length*.5;
	const add=learned?clamp(Math.round(median(normal)*10)/10,5,9):6;
	return {setting,add,count:learned?normal.length:0,gap:Math.min(130,setting+add)};
}

// The optional local tracker keeps the latest account responses. Access one key
// read-only, discard identity and unrelated fields, and never create an empty DB.
async function trackerPoints(cid,generation,latestOnly=false,anchors=null){
	if(!(cid>0) || !globalThis.indexedDB?.databases)return [];
	try{
		const names=await indexedDB.databases();
		if(!names.some(x=>x.name==="7k-score-tracker"))return [];
		return await new Promise(resolve=>{
			const op=indexedDB.open("7k-score-tracker");
			let ended=false;
			const timer=setTimeout(()=>finish([]),1300);
			const finish=rows=>{ended=true;clearTimeout(timer);resolve(rows);};
			op.onupgradeneeded=()=>op.transaction?.abort();
			op.onerror=op.onblocked=()=>finish([]);
			op.onsuccess=()=>{
				const db=op.result;
				try{
					if(ended||!db.objectStoreNames.contains("kv"))return finish([]);
					const req=db.transaction("kv","readonly").objectStore("kv").get("api-log");
					req.onerror=()=>finish([]);
					req.onsuccess=()=>{
						const pts=[];
						try{
							for(const x of Array.isArray(req.result)?req.result.slice(0,100):[]){
								const me=x?.answer;
								if(!me || +me.character_id!==cid || !me.skills?.jacks || !me.skills?.ln ||
									(generation!=null && generation!==me.generation))continue;
								if(latestOnly){
         if(SKILLS_7K.every(k=>Number.isFinite(me.skills?.[k]?.xp_level))&& Number.isFinite(+x.at))pts.push({me,at:+x.at});
         continue;
        }
        if(anchors){const a=adaptAnchor(me,Number(x.at));if(a)anchors.push(a)}
        const point=heatPoint(me,Number(x.at)+Math.max(0,Number(x.ms)||0)/2);
								if(point)pts.push(point);
							}
						} catch { /* ignore incomplete entries */ }
						finish(pts);
					};
				}catch{finish([]);}finally{db.close();}
			};
		});
	}catch{return [];}
}
function heatPoint(me,at){
	const t=Date.parse(me?.fatigue?.at), m=me?.fatigue?.minutes;
	if(!Number.isFinite(t)||!Number.isFinite(m)||!(at>=t-1500 && at-t<=300000 && at<=Date.now()+10000 && at>Date.now()-7*DAY_MS))return null;
	if(m<=0 || m>=420)return null;
	const lv=[],epochs=[];
	for(const k of SP_PHYSICAL_SKILLS.mania7k){
		const s=me.skills?.[k];
		if(!Number.isFinite(s?.xp_level)||!Number.isFinite(s.prestige))return null;
		lv.push(spEtMappedLevel(s.xp_level+s.prestige+spLevelProgress(s.xp_level,Number(s.xp)||0)));
		epochs.push(s.prestige);
	}
	// /me.fatigue.minutes subtracts wall time at 1x; restore settlement first.
	const end=m+Math.max(0,at-t)/60000;
	if(!(end>0 && end<419.95))return null;
	return {t,end,lv,epochs,gear:me.skills.stamina.upgrades};
}
function thermalExamples(points,scores,shape,genes){
	const seen=new Map(),observed=[];
	for(const p of points)if(p)seen.set(p.t,p);
	const ordered=[...seen.values()].sort((a,b)=>a.t-b.t);
	let i=0,prev=null;
	for(const p of ordered){
		while(i<scores.length && scores[i].at<p.t-4500)i++;
		const row=scores[i];
		if(!row || Math.abs(row.at-p.t)>4500 || row.failed || !row.gains){prev=null;continue;}
		const a=prev;prev={p,i};
		if(!a || i!==a.i+1 || p.gear!==a.p.gear || p.epochs.some((v,j)=>v!==a.p.epochs[j]))continue;
		const len=chartTimes(row.k);
		if(!len)continue;
		const dt=(p.t-a.p.t)/1000;
		const idle=dt-len.dur;
		if(idle<3.5 || idle>135 || !(a.p.end>0))continue;
		const segmentShape=Number.isFinite(p.gear) ? spWarmShape(p.gear,genes):shape;
		const start=restMinutes(a.p.end,(dt-len.active)/60,segmentShape,genes);
		const heat=(p.end-start)*60/len.active;
		if(!Number.isFinite(heat)||heat< -1.06 || heat>3.07)continue;
		observed.push({k:row.k,at:row.at,heat:clamp(heat,-1,3),lv:a.p.lv,epochs:a.p.epochs});
	}
	return observed;
}
function shareForHeat(target,genes){
	let lo=.2,hi=1;
	for(let i=0;i<17;i++){
		const mid=(lo+hi)/2;
		if(heatRate(mid,genes)<target)lo=mid;else hi=mid;
	}
	return (lo+hi)/2;
}
function heatFeatures(bid,rate,lv){
	const c=chartCache.get(+bid);
	if(!(c?.p95Nps>0 && c.avgNps>0 && lv.length===4))return null;
	// Scale density by the current speed curve. Keep lane and LN constraints
	// independent so that a low-density hold map cannot teach a fast rice map.
	const cap=3+29*speedEase(Math.min(1,lv[0]/100))+4*clamp(lv[0]-100,0,100);
	const scale=rate/Math.max(5,cap);
	return [c.p95Nps*scale,c.avgNps*scale,c.lnRatio||0,(c.peakColNps||0)*rate,c.chord3Pct||0];
}
function trainHeat(rows){
	const train=[];
	for(const x of rows){
		const [id,r]=x.k.split("|"),f=heatFeatures(+id,+r,x.lv);
		if(f)train.push({...x,f,id:+id});
	}
	return train;
}
// Exact measurements require compatible physical skills. Similar charts only
// adjust the forecast, never count as measured. One neighbour per beatmap.
function predictHeat(train,k,lv,epochs,raw,genes){
	if(!train?.length)return null;
	const [id,r]=k.split("|"),f=heatFeatures(+id,+r,lv);
	if(!f)return null;
	const direct=[],neighbors=new Map();
	for(const x of train){
		const ds=Math.abs(lv[0]-x.lv[0]),dt=Math.abs(lv[1]-x.lv[1]),dj=Math.abs(lv[2]-x.lv[2]),dl=Math.abs(lv[3]-x.lv[3]);
		if(x.k===k && ds<=2.5 && dt<=4 && dj<=7 && dl<=5 && x.epochs.every((v,i)=>v===epochs[i]))direct.push(x.heat);
		if(x.id===+id || ds>10 || dt>15 || (f[2]>.15 && dl>12))continue;
		const a=x.f;
		const d=((f[0]-a[0])/.081)**2 + ((f[1]-a[1])/.25)**2 + ((f[2]-a[2])/.22)**2 +
			((f[3]-a[3])/4)**2 + ((f[4]-a[4])/.48)**2 + (ds/9)**2 + (dj/100)**2;
		if(!Number.isFinite(d) || d>11)continue;
		if(!neighbors.has(x.id)||d<neighbors.get(x.id).d)neighbors.set(x.id,{d,heat:x.heat});
	}
	if(direct.length){
		const y=median(direct.slice(-5));
		return {share:shareForHeat(y,genes),direct:true,uncertain:Math.max(...direct)-Math.min(...direct)>1.1};
	}
	if(train.length<8 || neighbors.size<3)return null;
	const near=[...neighbors.values()].sort((a,b)=>a.d-b.d).slice(0,7);
	let s=0,w=0;
	for(const a of near){const m=1/((.55+a.d)**1.65);s+=a.heat*m;w+=m;}
	const y=s/w;
	const alpha=clamp(1-near[0].d/10,.35,.93);
	const value=heatRate(raw,genes)*(1-alpha)+y*alpha;
	return {share:shareForHeat(value,genes),direct:false,uncertain:Math.abs(value)<.45 ||
		Math.abs(y-heatRate(raw,genes))>1.8 || near[0].d>4};
}
function calibrationFor(data){
	const samples=data.thermalRows;
	if(!samples?.length)return null;
	const keys=SP_PHYSICAL_SKILLS.mania7k;
	if(keys.some(k=>!data.skillDetails?.[k]))return null;
	const train=trainHeat(samples);
	const epochs=keys.map(k=>data.skillDetails[k].prestige||0);
	const lv=keys.map(k=>spEtMappedLevel(spEffectiveLevelOf(data.skillDetails[k])));
	const cached=new Map();
	return (k,share,values=lv)=>{
		const key=k+'/'+values.map(x=>Math.round(x*2)).join("/");
		if(!cached.has(key))cached.set(key,predictHeat(train,k,values,epochs,share,data.warmProfile?.warmGenes||{}));
		return cached.get(key);
	};
}
// Keep ETA, HUD and history labels consistent with the offline planner.
function applyThermalEstimates(data){
	const fit=calibrationFor(data),pace=data.xpPace;
	const gap=(data.timing?.gap??data.delaySec)+LEAD_SEC;
	pace.thermalByKey=new Map();
	const byKey=new Map();
	for(const sk of data.skills)for(const it of data.rankings[sk]||[]){
		const key=sampleKey(it.bid,it.rate,it.rawMods??it.mods);
		if(!byKey.has(key)){
			const known=pace.strainByKey?.get(key);
			const raw=pace.estimatedByKey?.get(key)??it.strainShare;
			const est=known==null && Number.isFinite(raw) ? fit?.(key,raw):null;
			if(est)pace.thermalByKey.set(key,est.share);
			const load=known??est?.share??raw;
			if(!Number.isFinite(load))continue;
			const times=chartTimes(key),active=times?.active??it.effDur;
			const delta=heatRate(load,data.warmProfile.warmGenes)*active-gap-((times?.dur??active)-active);
			const kind=known!=null||est?.direct?"校准":est?"相似谱面":it.fitted?"整段修正":"估计";
			byKey.set(key,kind+(delta>0?"升温":"降温"));
		}
		it.heatTag=byKey.get(key);
	}
}
function decodedThermalHistory(cid,generation){
	try{
		const rows=JSON.parse(localStorage.getItem("skillpilot:heat-history:"+cid)||"[]");
		return rows.filter(p=>p?.generation===generation && p.t>Date.now()-7*DAY_MS && p.t<Date.now()+10000 && Number.isFinite(p.end) &&
			p.lv?.length===4 && p.epochs?.length===4 && p.lv.every(Number.isFinite)).slice(-300);
	}catch{return [];}
}
async function readThermalHistory(data,rows,live,prefs){
	if(!prefs.personalCalibration || !(data.characterId>0))return [];
	const cid=data.characterId,me=live?.rawMe;
	const generation=me?.generation??0;
	const own=decodedThermalHistory(cid,generation),point=heatPoint(me,live?.fetchedAt);
	if(point && +me.character_id===cid && !own.some(p=>p.t===point.t)){
		own.push({...point,generation});
		try{localStorage.setItem("skillpilot:heat-history:"+cid,JSON.stringify(own.slice(-300)));}catch{}
	}
	data.frontAnchors=[];
 const local=prefs.trackerHeat && +me?.character_id===cid ? await trackerPoints(cid,me.generation,false,data.frontAnchors):[];
	return thermalExamples([...local,...own],rows,data.warmProfile.shape,data.warmProfile.warmGenes);
}

const blockEase = makeCubicEase(0.6, 0, 0.6, 1);
function mindFactor(count) {
	return 1 - 0.75 * blockEase(clamp(count / 25, 0, 1));
}

const MIND_RECENT_TABLE=Array.from({length:51},(_,i)=>mindFactor(i));

function normalizeMods(modsStr) {
	const order = ["EZ", "NF", "HR", "SD", "PF", "JT", "RT"];
	const kept = new Set(), groups = [["EZ", "HR"], ["NF", "SD", "PF", "JT"]];
	for (const v of String(modsStr || "").toUpperCase().split(",")) {
		const m = v.trim();
		if (!order.includes(m) || groups.some(g => g.includes(m) && g.some(k => kept.has(k)))) continue;
		kept.add(m);
	}
	return order.filter(m => kept.has(m)).join(",");
}

function checkedEntries(entries, steps) {
	let adjusted = 0;
	const rows = entries.map((e, i) => {
		const bid = Number(e.bid ?? e.beatmapId), raw = Number(e.rate ?? 1);
		const repeat = Number(e.repeat ?? 1);
		if (!(Number.isSafeInteger(bid) && bid > 0 && Number.isFinite(raw) && raw >= 0
			&& Number.isInteger(repeat) && repeat > 0 && repeat <= 100)) {
			throw new Error("第 " + (i + 1) + " 行的谱面编号、倍速或重复次数无效。");
		}
		const keys = metaCache.get(bid)?.keys;
		if (keys && Number(keys) !== 7) throw new Error("第 " + (i + 1) + " 行不是 7K 谱面。");
		const follow = e.follow === true || raw === 0;
		const rate = follow ? 0 : legalRate(raw, steps);
		if (!follow && rate !== raw) adjusted++;
		return { bid, rate, repeat, mods: follow ? "" : normalizeMods(e.mods) };
	});
	return { rows, adjusted };
}

// Official oss!idle Speed rate-unlock formula from playManager-BCFneF_3.js:
// Ak(upgrades, prestige) = upgrades + prestige; Vs = 0.05; minRate = max(0.50, 1 - steps*0.05); maxRate = min(1.50, 1 + steps*0.05)
function spReadLiveStateSkillsMap(host = null) {
	const out = new Map();
	try {
		const st = host?.state?.current?.() || globalThis.ossIdle?.state?.current?.();
		const raw = st?.skills ?? st?.character?.skills;
		if (Array.isArray(raw)) {
			for (const item of raw) {
				const k = String(item?.skill || item?.name || "").toLowerCase();
				if (k) out.set(k, item);
			}
		} else if (raw && typeof raw === "object") {
			for (const [k, v] of Object.entries(raw)) {
				if (v && typeof v === "object") out.set(String(k).toLowerCase(), v);
			}
		}
	} catch { /* ignore */ }
	return out;
}

function spNormalizeStateSkill(sk, stS) {
	if (!stS || typeof stS !== "object") return null;
	const hasAny = typeof stS.xp_level === "number" || typeof stS.xpLevel === "number"
		|| typeof stS.level === "number" || typeof stS.upgrades === "number" || typeof stS.prestige === "number";
	if (!hasAny) return null;
	const hasExplicitHeld = typeof stS.xp_level === "number" || typeof stS.xpLevel === "number";
	// Guard against mistaking display `level` (xp_level + prestige) for held `xp_level` when prestige > 0.
	const xpLv = typeof stS.xp_level === "number" ? Number(stS.xp_level)
		: typeof stS.xpLevel === "number" ? Number(stS.xpLevel)
		: (typeof stS.level === "number"
			? (Number(stS.prestige || 0) > 0 && stS.progress != null
				? Math.max(0, Math.floor(Number(stS.level)) - Number(stS.prestige))
				: Number(stS.level))
			: null);
	const playLevel = Number.isFinite(stS.playLevel) ? Number(stS.playLevel)
		: (Number.isFinite(stS.level) && hasExplicitHeld
			? Number(stS.level) + Number(stS.progress || 0) / 100
			: undefined);
	return {
		skill: sk,
		level: xpLv,
		xp: stS.xp != null ? Number(stS.xp) : null,
		lifetimeXp: stS.total_xp != null ? Number(stS.total_xp) : (stS.lifetimeXp != null ? Number(stS.lifetimeXp) : null),
		prestige: typeof stS.prestige === "number" ? Number(stS.prestige) : null,
		upgrades: typeof stS.upgrades === "number" ? Number(stS.upgrades) : null,
		overdrive: stS.overdrive != null ? Number(stS.overdrive) : null,
		playLevel,
		xpMultiplier: Number(stS.xp_multipliers?.total ?? stS.xpMultiplier) || null,
	};
}

function spMergeFresherSkill(sk, apiS, stRaw, dbS = {}) {
	const st = spNormalizeStateSkill(sk, stRaw);
	const hasApi = Boolean(apiS && typeof apiS === "object" && (typeof apiS.level === "number" || typeof apiS.prestige === "number" || typeof apiS.upgrades === "number"));
	if (!st && !hasApi) return dbS && typeof dbS === "object" ? { skill: sk, ...dbS } : null;
	let preferSt = false;
	let prestigeChanged = false;
	let upgradesChanged = false;
	let overdriveChanged = false;
	if (st && hasApi) {
		const stP = st.prestige ?? Number(apiS.prestige || 0), apP = Number(apiS.prestige || 0);
		const stU = st.upgrades ?? Number(apiS.upgrades || 0), apU = Number(apiS.upgrades || 0);
		const stOd = st.overdrive ?? Number(apiS.overdrive || 0), apOd = Number(apiS.overdrive || 0);
		if (stP !== apP) { preferSt = stP > apP; prestigeChanged = true; }
		else if (stU !== apU) { preferSt = stU > apU; upgradesChanged = true; }
		else if (Math.abs(stOd - apOd) > 1e-6) { preferSt = stOd > apOd; overdriveChanged = true; }
		else if (st.lifetimeXp != null && apiS.lifetimeXp != null && st.lifetimeXp !== apiS.lifetimeXp) preferSt = st.lifetimeXp > apiS.lifetimeXp;
		else if (st.level != null && typeof apiS.level === "number" && st.level !== apiS.level) preferSt = st.level > apiS.level;
		else if (st.xp != null && apiS.xp != null && st.xp !== apiS.xp) preferSt = st.xp > apiS.xp;
	} else if (st && !hasApi) {
		preferSt = true;
	}
	const pri = preferSt ? st : apiS;
	const sec = preferSt ? apiS : st;
	const pick = (a, b, c, dflt = 0) => (a != null && Number.isFinite(Number(a)) ? Number(a) : b != null && Number.isFinite(Number(b)) ? Number(b) : c != null && Number.isFinite(Number(c)) ? Number(c) : dflt);
	const pickUnless = (block, a, b, c, dflt = 0) => (block ? pick(a, null, null, dflt) : pick(a, b, c, dflt));
	const pr = pick(pri?.prestige, sec?.prestige, dbS?.prestige, 0);
	const up = pickUnless(prestigeChanged, pri?.upgrades, sec?.upgrades, dbS?.upgrades, 0);
	const od = pickUnless(prestigeChanged, pri?.overdrive, sec?.overdrive, dbS?.overdrive, 0);
	const heldReset = prestigeChanged || upgradesChanged;
	const multChanged = prestigeChanged || upgradesChanged || overdriveChanged;
	return {
		...dbS,
		skill: sk,
		level: pickUnless(heldReset, pri?.level, sec?.level, dbS?.level, 0),
		xp: pickUnless(heldReset, pri?.xp, sec?.xp, dbS?.xp, 0),
		lifetimeXp: Math.max(pick(pri?.lifetimeXp, sec?.lifetimeXp, dbS?.lifetimeXp ?? dbS?.totalXp, 0), 0),
		prestige: pr,
		upgrades: up,
		overdrive: od,
		playLevel: pri?.playLevel ?? (heldReset ? undefined : (sec?.playLevel ?? dbS?.playLevel)),
		xpMultiplier: pri?.xpMultiplier || (multChanged ? spSkillXpMultiplier(up, od, pr) : (sec?.xpMultiplier || dbS?.xpMultiplier || null)),
	};
}

function spUnlockedRateBounds(data, host = null) {
	const sp = data?.skillDetails?.speed ?? data?.liveProfile?.skills?.speed ?? spReadLiveStateSkillsMap(host).get("speed");
	const steps = speedSteps(sp);
	return {steps, minRate:legalRate(.5,steps),maxRate:legalRate(1.5,steps),upgrades:sp?.upgrades||0,
		prestige:sp?.prestige||0, restricted:steps<10, known:!!sp && Number.isInteger(sp.upgrades) && Number.isInteger(sp.prestige)};
}

function spIsRateUnlocked(rate, bounds) {
	if (!bounds || !bounds.restricted) return true;
	const r = Number(rate || 1);
	return r >= bounds.minRate - 0.001 && r <= bounds.maxRate + 0.001;
}

// ─── Exact oss!idle Skill XP Multiplier & Live Range Projector (Scheme A + B) ─
// Official playManager-BCFneF_3.js formula:
// s3(od) = max(1, min(od, 2.5 * od^log10(2))), i3(u, od) = 1 + 0.1 * u * s3(od), o3(p) = 1.1^p, c3 = i3 * o3
const SP_OD_LOG10_2 = Math.log10(2);
const SP_XP_MULT_LEDGER_KEY = "sp_xp_mult_ledger_v2";
const SP_XP_MULT_LEDGER_OLD_KEY = "sp_xp_mult_ledger_v1";

function spSkillXpMultiplier(upgrades = 0, overdrive = 0, prestige = 0) {
	const up = Math.max(0, Number(upgrades) || 0);
	const od = Math.max(0, Number(overdrive) || 0);
	const pr = Math.max(0, Number(prestige) || 0);
	const s3 = od > 0 ? Math.max(1, Math.min(od, 2.5 * Math.pow(od, SP_OD_LOG10_2))) : 1;
	const i3 = 1 + 0.1 * up * s3;
	const o3 = Math.pow(1.1, pr);
	return i3 * o3;
}

function spQuantileSorted(sortedArr, q) {
	if (!sortedArr || !sortedArr.length) return 0;
	if (sortedArr.length === 1) return sortedArr[0];
	const pos = clamp(q, 0, 1) * (sortedArr.length - 1);
	const lo = Math.floor(pos);
	const hi = Math.min(sortedArr.length - 1, lo + 1);
	const frac = pos - lo;
	return sortedArr[lo] + (sortedArr[hi] - sortedArr[lo]) * frac;
}

function spLoadXpMultLedger(charKey) {
	const empty = { epochs: {}, timeline: [], scoreMults: {} };
	try {
		try { localStorage.removeItem(SP_XP_MULT_LEDGER_OLD_KEY); } catch {}
		const raw = localStorage.getItem(SP_XP_MULT_LEDGER_KEY);
		if (!raw) return empty;
		const parsed = JSON.parse(raw);
		const entry = parsed?.[charKey];
		if (!entry || typeof entry !== "object") return empty;
		return {
			epochs: entry.epochs && typeof entry.epochs === "object" ? entry.epochs : {},
			timeline: Array.isArray(entry.timeline) ? entry.timeline : [],
			scoreMults: entry.scoreMults && typeof entry.scoreMults === "object" ? entry.scoreMults : {},
		};
	} catch {
		return empty;
	}
}

function spSaveXpMultLedger(charKey, ledger) {
	try {
		const raw = localStorage.getItem(SP_XP_MULT_LEDGER_KEY);
		const root = raw ? JSON.parse(raw) : {};
		if (root && typeof root === "object") {
			root[charKey] = ledger;
			const keys = Object.keys(root);
			if (keys.length > 4) {
				for (const k of keys.slice(0, keys.length - 4)) delete root[k];
			}
			localStorage.setItem(SP_XP_MULT_LEDGER_KEY, JSON.stringify(root));
		}
	} catch {
		// ignore quota errors
	}
}

function spBuildLiveXpProjector(characterId, skillDetails, skills, rows, now, isLiveVerified = false) {
	const charKey = characterId ? `c_${characterId}` : "c_default";
	const ledger = spLoadXpMultLedger(charKey);
	let dirty = false;

	const curMults = {};
	const curStates = {};
	const curPrest = {};
	const curUpg = {};
	const curLvs = {};
	const hasAnyKnownSkill = skills.some((sk) => {
		const s = skillDetails?.[sk];
		return Number(s?.level || 0) > 0 || Number(s?.prestige || 0) > 0 || Number(s?.upgrades || 0) > 0 || Number(s?.overdrive || 0) > 0;
	});
	// Only persist timeline/epoch snapshots when backed by a verified live /me snapshot (prevents offline/SQLite 1.0x poisoning).
	const canRecordLive = Boolean(isLiveVerified && hasAnyKnownSkill);
	for (const sk of skills) {
		const s = skillDetails?.[sk];
		const up = Number(s?.upgrades || 0);
		const od = Number(s?.overdrive || 0);
		const pr = Number(s?.prestige || 0);
		const lv = Number(s?.level || 0);
		const effLv = Math.round(spEffectiveLevelOf(s || { level: lv, prestige: pr }) * 10) / 10;
		const mult = s?.xpMultiplier > 0 ? Number(s.xpMultiplier) : spSkillXpMultiplier(up, od, pr);
		curMults[sk] = +mult.toFixed(4);
		curPrest[sk] = pr;
		curUpg[sk] = up;
		curLvs[sk] = effLv;
		curStates[sk] = { upgrades: up, overdrive: od, prestige: pr, level: lv, effLv, mult: curMults[sk] };

		if (!canRecordLive) continue;
		const ep = ledger.epochs[sk];
		if (!ep) {
			ledger.epochs[sk] = { prestige: pr, changedAt: 0, peakMult: curMults[sk], prevPeakMult: 0, lastMult: curMults[sk] };
			dirty = true;
		} else if (pr > Number(ep.prestige || 0)) {
			// Official Prestige detected! Record exact epoch boundary and pre-Prestige peak multiplier
			const prevPeak = Math.max(Number(ep.peakMult || 1), Number(ep.lastMult || 1));
			ledger.epochs[sk] = {
				prestige: pr,
				changedAt: now,
				peakMult: curMults[sk],
				prevPeakMult: +prevPeak.toFixed(4),
				lastMult: curMults[sk],
			};
			dirty = true;
		} else if (pr < Number(ep.prestige || 0)) {
			// Character reset / new generation detected — clear stale higher-prestige epoch.
			ledger.epochs[sk] = { prestige: pr, changedAt: now, peakMult: curMults[sk], prevPeakMult: 0, lastMult: curMults[sk] };
			dirty = true;
		} else if (pr === Number(ep.prestige || 0)) {
			const nextPeak = Math.max(Number(ep.peakMult || curMults[sk]), curMults[sk]);
			if (Math.abs(nextPeak - Number(ep.peakMult || 0)) > 0.005 || Math.abs(curMults[sk] - Number(ep.lastMult || 0)) > 0.005) {
				ep.peakMult = +nextPeak.toFixed(4);
				ep.lastMult = curMults[sk];
				dirty = true;
			}
		}
	}

	// Append timeline snapshot when multiplier, prestige, upgrades, or level materially changed (or every 15m heartbeat to bracket plays).
	if (canRecordLive) {
		const lastSnap = ledger.timeline.length ? ledger.timeline[ledger.timeline.length - 1] : null;
		let needSnap = !lastSnap || (now - Number(lastSnap.t || 0) >= 15 * 60 * 1000);
		if (!needSnap && lastSnap && lastSnap.m) {
			for (const sk of skills) {
				const prevM = Number(lastSnap.m[sk] || 1);
				const prevP = lastSnap.p?.[sk];
				const prevU = lastSnap.u?.[sk];
				const prevL = lastSnap.l?.[sk];
				if (
					Math.abs(curMults[sk] - prevM) / Math.max(0.1, prevM) >= 0.015
					|| (prevP != null && prevP !== curPrest[sk])
					|| (prevU != null && prevU !== curUpg[sk])
					|| (prevL != null && Math.abs(curLvs[sk] - prevL) >= 2.0)
				) {
					needSnap = true;
					break;
				}
			}
		}
		if (needSnap) {
			ledger.timeline.push({ t: now, m: { ...curMults }, p: { ...curPrest }, u: { ...curUpg }, l: { ...curLvs } });
			if (ledger.timeline.length > 240) ledger.timeline = ledger.timeline.slice(-240);
			dirty = true;
		}
	}

	const tl = ledger.timeline;
	const firstTlTs = tl.length ? tl[0].t : Infinity;

	// Only accept a timeline entry when BOTH bracketing snapshots agree on (prestige, upgrades, mult) — never guess across an unobserved upgrade gap!
	const lookupBracketedSnap = (playedAt, sk) => {
		if (!tl.length || playedAt < firstTlTs) return null;
		let lo = 0;
		let hi = tl.length - 1;
		let best = 0;
		while (lo <= hi) {
			const mid = (lo + hi) >> 1;
			if (tl[mid].t <= playedAt) {
				best = mid;
				lo = mid + 1;
			} else {
				hi = mid - 1;
			}
		}
		const a = tl[best];
		const b = best + 1 < tl.length ? tl[best + 1] : null;
		const ma = Number(a?.m?.[sk] || 0);
		if (!(ma > 0)) return null;
		if (b) {
			const mb = Number(b?.m?.[sk] || 0);
			const sameM = mb > 0 && Math.abs(mb - ma) / Math.max(0.1, ma) <= 0.025;
			const sameP = a.p?.[sk] == null || b.p?.[sk] == null || a.p[sk] === b.p[sk];
			const sameU = a.u?.[sk] == null || b.u?.[sk] == null || a.u[sk] === b.u[sk];
			const sameL = a.l?.[sk] == null || b.l?.[sk] == null || Math.abs(b.l[sk] - a.l[sk]) <= 4;
			if (sameM && sameP && sameU && sameL) {
				return { m: ma, p: a.p?.[sk] ?? null, u: a.u?.[sk] ?? null, l: a.l?.[sk] ?? null };
			}
			return null;
		}
		// After the latest snapshot: only trust if play happened within 2 minutes of the latest verified snapshot.
		if (playedAt - a.t <= 120000 && now - playedAt <= 180000) {
			return { m: ma, p: a.p?.[sk] ?? null, u: a.u?.[sk] ?? null, l: a.l?.[sk] ?? null };
		}
		return null;
	};

	// Tag only genuinely live or strictly bracketed scores (never retroactively stamp hours-old plays across an upgrade jump).
	if (canRecordLive && Array.isArray(rows) && rows.length) {
		let taggedNew = 0;
		for (let i = Math.max(0, rows.length - 80); i < rows.length; i++) {
			const r = rows[i];
			const ts = Number(r?.playedAt || 0);
			const sid = ts + "|" + r.beatmapId;
			if (!(ts > 0) || ledger.scoreMults[sid]) continue;
			const isFreshLive = (now - ts >= -15000 && now - ts <= 120000);
			if (!isFreshLive && ts < firstTlTs) continue;
			const snap = {};
			let anyTagged = false;
			for (const sk of skills) {
				const br = lookupBracketedSnap(ts, sk);
				if (br) {
					snap[sk] = br;
					anyTagged = true;
				} else if (isFreshLive) {
					snap[sk] = { m: curMults[sk], p: curPrest[sk], u: curUpg[sk], l: curLvs[sk] };
					anyTagged = true;
				}
			}
			if (anyTagged) {
				ledger.scoreMults[sid] = snap;
				taggedNew++;
			}
		}
		if (taggedNew > 0) {
			const sKeys = Object.keys(ledger.scoreMults);
			if (sKeys.length > 800) {
				sKeys.sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
				for (const k of sKeys.slice(0, sKeys.length - 800)) delete ledger.scoreMults[k];
			}
			dirty = true;
		}
	}

	if (dirty) spSaveXpMultLedger(charKey, ledger);

	const idToKey = new Map();
	for (const r of (rows || [])) {
		const numId = Number(r?.id);
		if (numId > 0) idToKey.set(numId, r.playedAt + "|" + r.beatmapId);
	}
	const unpackSnap = (raw) => {
		if (!raw) return null;
		if (typeof raw === "number" && raw > 0) return { mult: raw, prestige: null, upgrades: null, level: null, exact: true };
		if (typeof raw === "object" && Number(raw.m) > 0) {
			return {
				mult: Number(raw.m),
				prestige: raw.p != null ? Number(raw.p) : null,
				upgrades: raw.u != null ? Number(raw.u) : null,
				level: raw.l != null ? Number(raw.l) : null,
				exact: true,
			};
		}
		return null;
	};
	const getMultAtPlay = (scoreId, playedAt, sk) => {
		const mappedKey = idToKey.get(Number(scoreId));
		const stored = mappedKey ? unpackSnap(ledger.scoreMults[mappedKey]?.[sk]) : null;
		if (stored) return stored;
		const br = lookupBracketedSnap(playedAt, sk);
		if (br) return { mult: br.m, prestige: br.p, upgrades: br.u, level: br.l, exact: true };
		return { mult: null, prestige: null, upgrades: null, level: null, exact: false };
	};

	// Scheme B: Pre-compute per-skill legacy calibration (Anchor plays vs Prestige Epoch ratio)
	const calibBySkill = {};
	const comboBuckets = new Map();
	if (Array.isArray(rows)) {
		for (const r of rows) {
			const sid = Number(r?.id || 0);
			const bid = Number(r?.beatmapId || 0);
			const rate = Math.round(Number(r?.rate || 1) * 100) / 100;
			const mods = normalizeMods(r?.mods || "");
			const ts = Number(r?.playedAt || 0);
			let gains = r?.gains;
			if (typeof gains === "string") {
				try { gains = JSON.parse(gains); } catch { continue; }
			}
			if (!gains || typeof gains !== "object") continue;
			const ck = `${bid}|${rate}|${mods}`;
			let b = comboBuckets.get(ck);
			if (!b) { b = []; comboBuckets.set(ck, b); }
			b.push({ sid, ts, gains });
		}
	}

	const isSameCurrentStage = (info, sk) => {
		const st = curStates[sk];
		if (!info?.exact || !(info.mult > 0) || !st) return false;
		if (info.prestige != null && info.prestige !== st.prestige) return false;
		if (info.upgrades != null && info.upgrades !== st.upgrades) return false;
		if (info.level != null && st.effLv - info.level > 4) return false;
		return true;
	};

	for (const sk of skills) {
		const curM = curMults[sk] || 1;
		const ep = ledger.epochs[sk] || { prestige: curStates[sk].prestige, changedAt: 0, peakMult: curM, prevPeakMult: 0 };
		const anchorRatios = [];
		let exactPlayCount = 0;

		for (const plays of comboBuckets.values()) {
			const liveVals = [];
			const legacyVals = [];
			for (const p of plays) {
				const v = Number(p.gains[sk] || 0);
				if (!(v > 0)) continue;
				const info = getMultAtPlay(p.sid, p.ts, sk);
				// Anchor ONLY on real current-stage plays (same prestige/upgrades/level band & close mult) — never upscaled U0 plays!
				if (isSameCurrentStage(info, sk)) {
					const ratio = curM / info.mult;
					exactPlayCount++;
					liveVals.push(v * clamp(ratio, 0.04, 2.5));
				} else if (ep.changedAt > 0 && p.ts >= ep.changedAt) {
					liveVals.push(v);
				} else {
					legacyVals.push(v);
				}
			}
			if (liveVals.length && legacyVals.length) {
				const lMed = median(liveVals.slice(-5));
				const hMed = median(legacyVals.slice(-5));
				if (lMed > 0 && hMed > 0) {
					anchorRatios.push(clamp(lMed / hMed, 0.04, 1.35));
				}
			}
		}

		let legacyScale = 1.0;
		let mode = exactPlayCount > 0 ? "live-exact" : "hist";
		if (anchorRatios.length > 0) {
			legacyScale = clamp(median(anchorRatios), 0.04, 1.35);
			mode = "anchor";
		} else if (ep.prevPeakMult > curM * 1.12) {
			legacyScale = clamp(curM / ep.prevPeakMult, 0.05, 1.0);
			mode = "epoch-est";
		}

		calibBySkill[sk] = {
			curMult: curM,
			upgrades: curStates[sk].upgrades,
			overdrive: curStates[sk].overdrive,
			prestige: curStates[sk].prestige,
			effLv: curStates[sk].effLv,
			changedAt: ep.changedAt || 0,
			prevPeakMult: ep.prevPeakMult || 0,
			legacyScale: +legacyScale.toFixed(4),
			anchorCount: anchorRatios.length,
			exactPlayCount,
			mode,
		};
	}

	const projectPlay = (scoreId, playedAt, sk, rawVal) => {
		const v = Number(rawVal || 0);
		if (!(v > 0)) return { xp: 0, exact: false, mode: "zero" };
		const cal = calibBySkill[sk];
		if (!cal) return { xp: v, exact: false, mode: "hist" };
		const info = getMultAtPlay(scoreId, playedAt, sk);
		if (info.exact && info.mult > 0) {
			const ratio = cal.curMult / info.mult;
			if (ratio <= 1.02) {
				// Downward projection (e.g. post-Prestige / Upgrade buff drop) is safe and exact.
				return { xp: v * clamp(ratio, 0.04, 1.02), exact: isSameCurrentStage(info, sk), mode: "live-exact" };
			}
			// Upward projection is ONLY valid at the same (prestige, upgrades) & similar level (pure Overdrive/Gene buff);
			// never multiply a low-level U0 play upward by curMult/oldMult because baseXP collapses as level climbs!
			if (isSameCurrentStage(info, sk)) {
				return { xp: v * clamp(ratio, 1.0, 2.5), exact: true, mode: "live-exact" };
			}
			return { xp: v * Math.min(1.0, cal.legacyScale), exact: false, mode: "stage-changed" };
		}
		if (cal.changedAt > 0 && playedAt >= cal.changedAt) {
			return { xp: v, exact: true, mode: "epoch-live" };
		}
		return { xp: v * cal.legacyScale, exact: false, mode: cal.mode };
	};

	const summary = {
		bySkill: calibBySkill,
		hasPrestigeDrop: skills.some((sk) => {
			const c = calibBySkill[sk];
			return c && (c.mode === "epoch-est" || (c.mode === "anchor" && c.legacyScale < 0.85));
		}),
	};

	const stageOf = (scoreId, playedAt, sk) => {
		const cal = calibBySkill[sk];
		if (!cal) return 1;
		const info = getMultAtPlay(scoreId, playedAt, sk);
		if (info.exact && info.mult > 0) {
			return cal.changedAt > 0 && playedAt < cal.changedAt ? 1 : 2;
		}
		if (cal.changedAt > 0 && playedAt >= cal.changedAt) return 2;
		return cal.changedAt > 0 ? 1 : 2;
	};

	return { projectPlay, stageOf, calibBySkill, curMults, summary };
}

// ─── Exact oss!idle Warm-up / Fatigue Engine (shared/fatigue.ts) ────────────
const SP_STRAIN_CAP = 420;
const SP_FATIGUE_FROM = 300;
const SP_WARM_MINUTES = 90;
const SP_WARM_EARLY = 30;
const SP_GEAR_LADDER = 10;
const SP_GEAR_SPEED = 0.1;
const SP_GEAR_HOLD = 3;
const SP_GEAR_DECAY = 0.7;
const SP_HALF_WARM = 300;
const SP_COLD_MINUTES = 360;
const SP_SWEET_SPOT = 0.9;
const SP_BAR_ZONES = [0.4, 0.6, 0.8];
const SP_PHYSICAL_SKILLS = {
	mania7k: ["speed", "stamina", "jacks", "ln"],
	mania4k: ["speed", "stamina", "jackspeed", "coordination"],
};
const SP_CORE_PHYSICAL_SKILLS = {
	mania7k: ["speed", "stamina", "jacks"],
	mania4k: ["speed", "stamina", "jackspeed", "coordination"],
};

const spCubicBezier = makeCubicEase;
const SP_STRAIN_EASE = spCubicBezier(0.4, 0, 0.6, 1);

function spStrainEase(minutes, from, to) {
	return to > from ? SP_STRAIN_EASE((minutes - from) / (to - from)) : Number(minutes >= to);
}

const SP_XP_FLOOR = 0.05; // official oss!idle physical XP kept at 100% fatigue (420m)

function spFatigueOf(minutes) {
	return spStrainEase(minutes, SP_FATIGUE_FROM, SP_STRAIN_CAP);
}

function spXpKept(fatigue) {
	const f = clamp(Number(fatigue) || 0, 0, 1);
	return 1 - (1 - SP_XP_FLOOR) * f;
}

function spIsPhysicalSkill(ruleset, skill) {
	const list = SP_PHYSICAL_SKILLS[ruleset] || SP_PHYSICAL_SKILLS.mania7k;
	return list.includes(skill);
}

// Official oss!idle play-strength multiplier fR(playLevel, fatigue, warmth) from main-Dot8i9tF.js & played-BDxC3pV0.js:
// Scales physical skills' effective XP during gameplay (cold down to 50% at Lv.100; fatigued down to 25% * coldFloor = 12.5%).
function spPlayStrengthMult(playLevel = 100, fatigue = 0, warmth = 1) {
	const f = clamp(Number(fatigue) || 0, 0, 1);
	const w = clamp(warmth == null ? 1 : Number(warmth), 0, 1);
	const lvRatio = clamp(Math.max(0, Number(playLevel) || 0) / 100, 0, 1);
	const coldFloor = 1 - 0.5 * lvRatio; // 1.0 at Lv.0 -> 0.50 at Lv>=100
	const fatMult = 1 - 0.75 * f; // 1.0 -> 0.25
	const warmMult = coldFloor + (1 - coldFloor) * w;
	return clamp(fatMult * warmMult, 0.125, 1.0);
}

// ─── Official Et Compression Curve, Focus Drift Model & Prestige Advisor (played.js) ──
const SP_ET_POINTS = [[0, 0], [90, 90], [110, 100], [200, 120]];
const SP_DRIFT_FOCUS_FN = spCubicBezier(0.3, 0.4, 0.6, 0.8);
const SP_DRIFT_HOLD_FN = spCubicBezier(0.4, 0.3, 0.6, 0.7);
const SP_ACC_FOUNDATION_SKILLS = {
	mania7k: new Set(["focus", "technical", "accuracy"]),
	mania4k: new Set(["concentration", "consistency", "reading", "accuracy"]),
};

function spEtMappedLevel(effLv) {
	const lv = Number(effLv) || 0;
	if (lv <= 0) return 0;
	for (let i = 1; i < SP_ET_POINTS.length; i++) {
		const [x0, y0] = SP_ET_POINTS[i - 1];
		const [x1, y1] = SP_ET_POINTS[i];
		if (lv <= x1 || i === SP_ET_POINTS.length - 1) {
			return y0 + ((lv - x0) * (y1 - y0)) / (x1 - x0);
		}
	}
	return lv;
}

function spEtTierInfo(effLv) {
	const lv = Math.max(0, Number(effLv) || 0);
	const mapped = spEtMappedLevel(lv);
	if (lv < 90) {
		return {
			tierId: "steep",
			slope: 1.0,
			mapped,
			shortLabel: "0-90陡坡",
			cls: "pill-pass",
			tip: `有效级 ${lv.toFixed(1)}（映射 ${mapped.toFixed(1)}）：处于 0–90 级 100% 满斜率高收益区，每升 1 级提升最明显`,
		};
	}
	if (lv < 110) {
		const left = Math.max(0, 110 - lv);
		return {
			tierId: "half",
			slope: 0.5,
			mapped,
			shortLabel: "90-110折半",
			cls: "pill-xp",
			tip: `有效级 ${lv.toFixed(1)}（映射 ${mapped.toFixed(1)}）：处于 90–110 级折半斜率区（50%），再升约 ${left.toFixed(0)} 级触及 110 拐点`,
		};
	}
	return {
		tierId: "flat",
		slope: 0.222,
		mapped,
		shortLabel: "110+平缓",
		cls: "pill-unk",
		tip: `有效级 ${lv.toFixed(1)}（映射 ${mapped.toFixed(1)}）：已过 110 级大拐点，后续每级仅折算 0.22 映射级（斜率 22%），边际收益极低`,
	};
}

function spEffectiveLevelOf(skillObj) {
	const lv = Number(skillObj?.level || 0);
	const pr = Number(skillObj?.prestige || 0);
	const prog = typeof spLevelProgress === "function" ? spLevelProgress(lv, Number(skillObj?.xp || 0)) : 0;
	return lv + prog + pr;
}

// Official Focus (7K) / Concentration (4K) long-song drift model from played-BDxC3pV0.js `class y`:
// driftHoldMs = 25s + 140s * bezier(0.4,0.3,0.6,0.7)(min(1, mapped/100)) -> caps at 165s & driftFocus = 0 at effLv >= 110!
function spFocusDriftModel(effLv) {
	const lv = Math.max(0, Number(effLv) || 0);
	const mapped = spEtMappedLevel(lv);
	const r = clamp(mapped / 100, 0, 1);
	const driftFocus = Math.max(0, 1 - SP_DRIFT_FOCUS_FN(r));
	const driftHoldSec = (25000 + 140000 * SP_DRIFT_HOLD_FN(r)) / 1000;
	const evalDuration = (effDurSec) => {
		const d = Number(effDurSec || 0);
		if (!(driftFocus > 0.05) || !(d > driftHoldSec + 10)) {
			return { hasRisk: false, accDrop: 0, passDropPct: 0, excessSec: 0 };
		}
		const excessSec = Math.round(d - driftHoldSec);
		const excessRatio = clamp(excessSec / 80, 0, 1.35);
		const accDrop = clamp(driftFocus * excessRatio * 1.45, 0, 2.2);
		const passDropPct = clamp(Math.round(driftFocus * excessRatio * 11), 0, 14);
		return { hasRisk: accDrop >= 0.22, accDrop, passDropPct, excessSec };
	};
	return { effLv: lv, mapped, driftFocus, driftHoldSec, evalDuration };
}

function spGetFocusEffLevel(ruleset, skillDetails) {
	const focusKey = ruleset === "mania4k" ? "concentration" : "focus";
	const obj = skillDetails?.[focusKey];
	if (!obj || !(Number(obj.level || 0) > 0 || Number(obj.prestige || 0) > 0)) return null;
	return spEffectiveLevelOf(obj);
}

function spGetGeneStrength(genetics, skill) {
	if (!genetics || !skill) return 0;
	const rawPicks = Array.isArray(genetics.picks) ? genetics.picks : [];
	const picks = rawPicks.map((p) => (typeof p === "string" ? p : p?.skill)).filter(Boolean);
	if (!picks.length) return 0;
	{
		const ring = Array.isArray(genetics.skills) && genetics.skills.length ?
			genetics.skills.map((x) => (typeof x === "string" ? x : x?.skill)).filter(Boolean)
			: ["accuracy","ln","independence","speed","stamina","jacks","technical","sv","memory","focus"];
		const at = ring.indexOf(skill);
		if (at >= 0) {
			const beside = [ring[(at + 1) % ring.length], ring[(at + ring.length - 1) % ring.length]];
			return picks.reduce((sum, p) => sum + (p === skill ? 1 : beside.includes(p) ? 0.5 : 0), 0);
		}
	}
	return picks.includes(skill) ? 1 : 0;
}


// Smart Prestige Advisor based on official effectiveLevel reset, Mindblock immunity, Et 110 inflection & Genetics ring picks
function spPrestigeAdvice(skill, skillObj, { ruleset = "mania7k", immuneSet = MINDBLOCK_IMMUNE_7K, genetics = null } = {}) {
	const lv = Number(skillObj?.level || 0);
	const pr = Number(skillObj?.prestige || 0);
	const reqLv = spPrestigeReqLevel(pr);
	const canPrest = lv >= reqLv;
	const nearPrest = lv >= Math.max(92, reqLv - 6);
	if (!canPrest && !nearPrest) return null;

	const effLv = spEffectiveLevelOf(skillObj);
	const isImm = Boolean(immuneSet?.has(skill));
	const isAccFound = Boolean((SP_ACC_FOUNDATION_SKILLS[ruleset] || SP_ACC_FOUNDATION_SKILLS.mania7k).has(skill));
	const geneStr = spGetGeneStrength(genetics, skill);

	if (isImm) {
		if(skill==="speed" && canPrest && speedSteps(skillObj)>Math.min(10,pr+1))
			return {tag:"倍速将收窄",cls:"pill-risk",tip:"转生清空 Speed 升级。请按新解锁范围重新编排，再随有效等级回升刷新歌单。"};
		if (skill === "stamina" && Number(skillObj?.upgrades || 0) > 0 && canPrest) {
			return {
				tag: "重算热身",
				cls: "pill-risk",
				tip: "Stamina 转生会清零耐力升级并改变官方 Peak 热身区间！转生划算但转完后请立刻重新生成 Peak 歌单以免冷手或撞 Pushing。",
			};
		}
		return canPrest
			? { tag: "建议转生", cls: "pill-pass", tip: "免疫 Mindblock 回满速度极快，转生叠加经验倍率并收割 Overdrive 换基因非常划算。" }
			: { tag: "满级可转", cls: "pill-pass", tip: `距转生门槛 Lv.${reqLv} 很近，免疫 Mindblock 达标后建议直接转生。` };
	}
	if (isAccFound) {
		if (geneStr >= 0.5) {
			return {
				tag: "按基因可转",
				cls: "pill-xp",
				tip: `当前基因环已覆盖此树（强度 ${geneStr}），转生可收割 Overdrive 并永久 +1 有效级/升级上限；注意转生后局内 effectiveLevel 会短暂归零，冲榜期建议避开。`,
			};
		}
		if (effLv < 110) {
			return canPrest
				? {
						tag: "非冲榜可转",
						cls: "pill-risk",
						tip: `该技能吃 Mindblock 且直接决定局内准度/防漂移；但官方 Lv.100 起存在 10.1M 经验断崖（100→109 需 16.51 亿 XP），不转生硬憋无法触及有效级 110。冲榜期建议暂泊 Lv.${reqLv} 避开掉准阵痛；空档期应分批转生，靠 Prestige 永久叠加有效级与 ×1.1 倍率。`,
				  }
				: {
						tag: "临近转生",
						cls: "pill-unk",
						tip: `距转生门槛 Lv.${reqLv} 很近（当前有效级 ${effLv.toFixed(1)}）；满级后若正冲榜可暂泊 Lv.${reqLv}，非冲榜空档期再转生叠 Prestige 冲击 110 有效级拐点。`,
				  };
		}
		return {
			tag: "可暂不转",
			cls: "pill-unk",
			tip: "已过有效级 110 拐点且基因环未选此树；除非准备切基因树拿 Overdrive，否则保留高有效级稳住局内准度更舒服。",
		};
	}
	return {
		tag: geneStr >= 0.5 ? "按基因可转" : "按需转生",
		cls: geneStr >= 0.5 ? "pill-xp" : "pill",
		tip: "该技能受 Mindblock 衰减影响、重爬较慢；若当前不冲对应图型榜单或需要基因树 Overdrive 再转生。",
	};
}

// Dynamic "短板攻坚" ROI skill selector: evaluates live effectiveLevel x Et slope x accuracy impact weight
function spComputeWeakSkillPreset(data) {
	const skills = data?.skills || SKILLS_7K;
	const ruleset = data?.ruleset || "mania7k";
	const details = data?.skillDetails || {};
	const focusKey = ruleset === "mania4k" ? "concentration" : "focus";
	const knownLvs = skills
		.map((sk) => spEffectiveLevelOf(details[sk]))
		.filter((v) => v > 0);
	if (knownLvs.length < 3) {
		return (ruleset === "mania4k" ? ["concentration", "consistency", "reading", "accuracy"] : ["focus", "sv", "memory", "technical"])
			.filter((s) => skills.includes(s));
	}
	const medLv = median(knownLvs);
	const scored = [];
	for (const sk of skills) {
		const validCnt = (data?.rankings?.[sk] || []).filter((it) => it.plays >= 1 && !it.outdated && it.medXp > 0).length;
		if (validCnt <= 0) continue;
		const hasDetail = details[sk] && typeof details[sk].level === "number";
		const effLv = hasDetail ? spEffectiveLevelOf(details[sk]) : medLv;
		const et = spEtTierInfo(effLv);
		let w = 1.0;
		if (sk === focusKey) w = ruleset === "mania7k" ? 1.55 : 1.30;
		else if (sk === "technical" || sk === "reading" || sk === "consistency") w = 1.25;
		else if (sk === "sv" || sk === "speedjam") w = 1.12;
		else if (sk === "accuracy") w = effLv < 90 ? 1.18 : 0.42;
		else if (sk === "memory") w = 0.92;
		const gapBoost = 1 + clamp((medLv - effLv) / 28, -0.25, 1.45);
		const roi = et.slope * w * gapBoost;
		scored.push({ sk, roi, effLv });
	}
	scored.sort((a, b) => b.roi - a.roi);
	const picked = scored.slice(0, 4).map((x) => x.sk);
	return picked.length ? picked : skills.slice(0, 4);
}

// Concise 1-line real-time Accuracy Bottleneck Diagnosis for Skills & BP Push tabs
function spDiagnoseAccBottleneck({ ruleset = "mania7k", skills = SKILLS_7K, mergedSkills = {}, warmup = null, warmProfile = null }) {
	const focusKey = ruleset === "mania4k" ? "concentration" : "focus";
	const techKey = ruleset === "mania4k" ? "reading" : "technical";
	const svKey = ruleset === "mania4k" ? "speedjam" : "sv";
	const physKeys = SP_PHYSICAL_SKILLS[ruleset] || SP_PHYSICAL_SKILLS.mania7k;
	const physLvs = physKeys.map((k) => spEffectiveLevelOf(mergedSkills[k])).filter((v) => v > 0);
	const physMed = physLvs.length ? median(physLvs) : 0;

	const focusObj = mergedSkills[focusKey];
	const focusEff = focusObj && (focusObj.level > 0 || focusObj.prestige > 0) ? spEffectiveLevelOf(focusObj) : null;
	const focusDrift = focusEff != null ? spFocusDriftModel(focusEff) : null;
	const accObj = mergedSkills.accuracy;
	const accEff = accObj && (accObj.level > 0 || accObj.prestige > 0) ? spEffectiveLevelOf(accObj) : null;
	const techObj = mergedSkills[techKey];
	const techEff = techObj && (techObj.level > 0 || techObj.prestige > 0) ? spEffectiveLevelOf(techObj) : null;
	const svObj = mergedSkills[svKey];
	const svEff = svObj && (svObj.level > 0 || svObj.prestige > 0) ? spEffectiveLevelOf(svObj) : null;

	const shape = warmProfile?.shape || spWarmShape(Number(mergedSkills?.stamina?.upgrades || 0), warmProfile?.warmGenes || {});
	const hasBar = Boolean(warmup?.live) && typeof warmup?.bar === "number" && Number.isFinite(warmup.bar);
	const wuBar = hasBar ? clamp(warmup.bar, 0, 1) : null;
	const wuLive = Boolean(warmup?.live) && (Number.isFinite(warmup?.minutes) || hasBar);
	const wuMin = wuLive && Number.isFinite(warmup?.minutes) && warmup.minutes > 0
		? Number(warmup.minutes)
		: (wuLive && wuBar != null ? shape.minutesAtBar(wuBar) : null);
	const wuFat = !wuLive ? 0 : (wuBar != null && wuBar < 0.80
		? 0
		: (wuMin != null ? spFatigueOf(wuMin) : 0));
	// Respect server warmup.bar in Peak [0.40, 0.60); above 0.60 (Pushing/Fatigued), use true warmth decay!
	const rawWarmth = wuMin != null ? spWarmthAt(wuMin, shape.curve) : 1;
	const wuWarmth = !wuLive ? 1 : (wuBar != null
		? (wuBar >= 0.40 && wuBar < 0.60 ? 1.0 : wuBar < 0.40 ? Math.max(rawWarmth, clamp(wuBar / 0.40, 0, 1)) : rawWarmth)
		: rawWarmth);
	const wuStr = wuLive ? spPlayStrengthMult(100, wuFat, wuWarmth) : 1;

	const issues = [];
	let severity = "ok";
	if (wuFat > 0.02 || (wuBar != null && wuBar >= 0.80)) {
		severity = "warn";
		issues.push(`疲劳 ${wuMin != null ? `${Math.round(wuMin)}m` : `${Math.round((wuBar || 0.85) * 100)}%`}（物理发挥≈${Math.round(wuStr * 100)}%/XP×${Math.round(spXpKept(wuFat) * 100)}%）`);
	} else if (wuLive && (wuBar != null ? wuBar < 0.40 : wuWarmth < 0.88)) {
		severity = "warn";
		issues.push(`未热身 ${Math.round((wuBar ?? 0.25) * 100)}%（物理发挥≈${Math.round(wuStr * 100)}%）`);
	}
	if (focusEff != null && focusEff < 90 && (physMed === 0 || focusEff <= physMed - 8)) {
		if (severity !== "warn") severity = "warn";
		issues.push(`${SKILL_SHORT[focusKey]?.[0] || focusKey} 有效级 ${Math.floor(focusEff)}（>${fmtTime(focusDrift.driftHoldSec)} 长曲易漂移/Choke，优先拉到 90+）`);
	}
	if (techEff != null && techEff < 92 && physMed > 0 && techEff <= physMed - 10) {
		issues.push(`${SKILL_SHORT[techKey]?.[0] || techKey} 有效级 ${Math.floor(techEff)}（复杂读谱易掉准）`);
	}
	if (svEff != null && svEff < 80 && physMed > 0 && svEff <= physMed - 20) {
		issues.push(`${SKILL_SHORT[svKey]?.[0] || svKey} 有效级 ${Math.floor(svEff)}（变速图掉准明显）`);
	}

	let tail = "";
	if (accEff != null && accEff >= 90 && issues.length > 0) {
		tail = ` ｜ Accuracy 已达 Lv.${Math.floor(accEff)}（过 90 级高收益区），先解上述短板比硬肝 Acc 提准快得多`;
	} else if (accEff != null && accEff < 85 && !issues.length) {
		severity = "info";
		issues.push(`Accuracy 有效级 ${Math.floor(accEff)}（仍在 0–90 陡坡区，补准度收益高）`);
	}

	const text = issues.length
		? `准度瓶颈诊断：${issues.map((s, i) => `①②③④`[i] ? `${"①②③④"[i]} ${s}` : s).join(" · ")}${tail}`
		: (focusEff != null
			? `准度底座健康：热身与核心底座均无明显断层（${SKILL_SHORT[focusKey]?.[0] || focusKey} 无漂移歌长 ${focusDrift.driftFocus <= 0.05 ? "全曲免疫" : `≤${fmtTime(focusDrift.driftHoldSec)}`}）`
			: "");

	return { severity, text, focusDrift, wuFat, wuWarmth, wuStr };
}

// Combined thermal XP multiplier for a single play at `minutes`:
// 1. Direct server Fatigue XP cut (`spXpKept`: 100% -> 5%) on physical skills when minutes > 300.
// 2. Bounded Cold / Fatigue play-strength (`fR`) fail/accuracy yield penalty on demanding physical maps.
function spEffectiveThermalXpMult({
	ruleset = "mania7k",
	skill = "",
	minutes = 100,
	shape = null,
	strainShare = 0.5,
	srRatio = 0.85,
	playLevel = 100,
}) {
	const m = clamp(Number(minutes) || 0, 0, SP_STRAIN_CAP);
	const sh = shape || spWarmShape(0, {});
	const fatigue = spFatigueOf(m);
	const warmth = spWarmthAt(m, sh.curve);
	const isPhys = spIsPhysicalSkill(ruleset, skill);
	const fatXpMult = isPhys ? spXpKept(fatigue) : 1.0;
	const strengthMult = spPlayStrengthMult(playLevel, fatigue, warmth);

	let perfYieldMult = 1.0;
	if (strengthMult < 0.92 && (srRatio >= 0.76 || strainShare >= 0.44)) {
		const deficit = clamp((0.92 - strengthMult) / 0.80, 0, 1);
		const intensity = clamp((Math.max(srRatio, strainShare + 0.28) - 0.74) / 0.36, 0, 1);
		// Physical skills feel both miss/fail loss & acc loss; non-physical skills on hard maps feel fail risk if physical skills collapse
		const scale = isPhys ? 0.42 : 0.22;
		perfYieldMult = clamp(1 - deficit * intensity * scale, 0.35, 1.0);
	}
	return {
		xpMult: fatXpMult * perfYieldMult,
		fatXpMult,
		perfYieldMult,
		strengthMult,
		fatigue,
		warmth,
		isPhys,
	};
}

// Resolve a map entry's strain model using xpPace recent multi-skill gains + metaCache SR
function resolveEntryStrainForSim(bid, rate, mods, effSec, xpPace, thermalCtx) {
	const r = Math.round(Number(rate || 1) * 100) / 100;
	const m = normalizeMods(mods || "", false);
	const meta = metaCache.get(bid);
	const effSr = meta?.sr > 0 ? meta.sr * Math.pow(r, 0.85) : 0;
	const safeSr = Number(thermalCtx?.safeSr || 0);
	const ruleset = thermalCtx?.ruleset || "mania7k";
	const ck = `${bid}|${r}|${m}`;
	const share = xpPace?.strainByKey?.get(ck) ?? xpPace?.thermalByKey?.get(ck) ?? xpPace?.estimatedByKey?.get(ck);
	if (Number.isFinite(share)) return {strainShare:share,srRatio:safeSr ? effSr/safeSr : 1,heatTag:heatRate(share,thermalCtx?.warmGenes)>0?"升温":"降温"};
	const recObj = xpPace?.comboXp?.get(ck)?.recent || xpPace?.mapXpFallback?.get(bid)?.recent || null;
	let medGains = null;
	if (recObj) {
		medGains = {};
		for (const [k, arr] of Object.entries(recObj)) {
			if (Array.isArray(arr) && arr.length) {
				const mv = median(arr);
				if (mv > 0) medGains[k] = mv;
			}
		}
	}
	const sm = estimateMapStrainModel({
		ruleset,
		rate: r,
		effSr,
		safeSr,
		avgPp: 0,
		avgMiss: 10,
		effDur: effSec,
		medGains,
	});
	const srRatio = (effSr > 0 && safeSr > 0) ? (effSr / safeSr) : clamp(sm.strainShare + 0.35, 0.45, 1.05);
	return { strainShare: sm.strainShare, srRatio, heatTag: sm.heatTag };
}

// Trace warm-up/fatigue evolution across one full pass of a playlist (used by PassCheckTab & SkillsTab)
function simulatePlaylistThermalTrace(entries, thermalCtx, delaySec = queueDelay()) {
	if (!entries?.length || !thermalCtx?.shape) return null;
	const shape = thermalCtx.shape;
	const warmGenes = thermalCtx.warmGenes || {};
	const gapMin = Math.max(0.05, Number(delaySec || 3) / 60);
	const avgPhysLv = Number(thermalCtx.avgPhysLv || 100);
	let simMin = Number.isFinite(thermalCtx.startMin) ? clamp(thermalCtx.startMin, 0, SP_STRAIN_CAP) : shape.minutesAtBar(0.5);
	const startMin = simMin;
	const startBar = shape.barAt(simMin);
	let minBar = startBar;
	let maxBar = startBar;
	let coldRuns = 0;
	let fatRuns = 0;
	let totalRuns = 0;
	const perEntry = [];

	for (const e of entries) {
		const bid = Number(e.bid || e.beatmapId || 0);
		const rate = Math.round(Number(e.rate || 1) * 100) / 100;
		const mods = normalizeMods(e.mods || "", false);
		const rep = Math.max(1, Number(e.repeat || 1));
		const meta = metaCache.get(bid);
		const effSec = Number(e.effSec || e.effDur || 0) || Math.max(20, (normalizeDurSec(meta?.dur || 0) || 150) / Math.max(0.5, rate));
		const chart=chartCache.get(bid);
		const durMin=chart?.strainSec?chart.strainSec/rate/60:Math.max(.25,effSec/60);
		const extra=chart?.strainSec?(chart.durSec-chart.strainSec)/rate/60:0;
		const detail = resolveEntryStrainForSim(bid, rate, mods, effSec, thermalCtx.xpPace, thermalCtx);
		const {srRatio,heatTag}=detail;
		const strainShare=e.strainShare ?? detail.strainShare;
		const entryStartMin = simMin;
		let strengthSum = 0;
		let fatXpSum = 0;
		for (let r = 0; r < rep; r++) {
			const fatigue = spFatigueOf(simMin);
			const warmth = spWarmthAt(simMin, shape.curve);
			strengthSum += spPlayStrengthMult(avgPhysLv, fatigue, warmth);
			fatXpSum += spXpKept(fatigue);
			if (simMin < shape.peakFrom) coldRuns++;
			else if (simMin >= SP_FATIGUE_FROM) fatRuns++;
			totalRuns++;
			const t=stepWarmupMinutes(restMinutes(simMin,extra,shape,warmGenes),strainShare,durMin,gapMin,shape,warmGenes);
			maxBar=Math.max(maxBar,shape.barAt(t.settled));
			simMin=t.nextMin;
			const b = shape.barAt(simMin);
			if (b < minBar) minBar = b;
			if (b > maxBar) maxBar = b;
		}
		perEntry.push({
			startMin: entryStartMin,
			endMin: simMin,
			endBar: shape.barAt(simMin),
			avgStrength: strengthSum / rep,
			avgFatXpKept: fatXpSum / rep,
			strainShare,
			srRatio,
			heatTag,
		});
	}
	return {
		startMin,
		endMin: simMin,
		startBar,
		endBar: shape.barAt(simMin),
		minBar,
		maxBar,
		coldRuns,
		fatRuns,
		totalRuns,
		endStage: warmupStageOf(shape.barAt(simMin)),
		perEntry,
	};
}

function spExtractWarmGenes(genetics) {
	if (!genetics || typeof genetics !== "object") return {};
	let ring = [];
	if (Array.isArray(genetics.skills)) {
		ring = genetics.skills.map((e) => (typeof e === "string" ? e : e?.skill)).filter(Boolean);
	}
	const rawPicks = Array.isArray(genetics.picks) ? genetics.picks : [];
	const picks = rawPicks.map((p) => (typeof p === "string" ? p : p?.skill)).filter(Boolean);
	const strength = (skill) => {
		if (!ring.length) ring = ["accuracy","ln","independence","speed","stamina","jacks","technical","sv","memory","focus"];
		const at = ring.indexOf(skill);
		if (at < 0) return 0;
		const beside = [ring[(at + 1) % ring.length], ring[(at + ring.length - 1) % ring.length]];
		return picks.reduce((sum, pk) => sum + (pk === skill ? 1 : beside.includes(pk) ? 0.5 : 0), 0);
	};
	const findTier = (id) => {
		if (Array.isArray(genetics.genes)) {
			const g = genetics.genes.find((e) => e?.id === id);
			return g && Number.isFinite(g.tier) ? { tier: g.tier, skill: g.skill || "stamina" } : null;
		}
		if (genetics.genes && typeof genetics.genes === "object" && Number.isFinite(Number(genetics.genes[id]))) {
			return { tier: Number(genetics.genes[id]), skill: "stamina" };
		}
		return null;
	};
	const effect = (id, per) => {
		const hit = findTier(id);
		if (!hit || hit.tier <= 0) return 0;

		const str = strength(hit.skill);
		return per * hit.tier * str;
	};
	return {
		warmHold: effect("stayWarm", 10),
		warmRate: effect("quickWarmup", 0.1),
		restRate: effect("wellRested", 0.1),
		strainRate: effect("longSets", 0.05),
	};
}

function spWarmCurve(upgrades = 0, genes = {}) {
	const up = Math.max(0, Number(upgrades) || 0);
	const tiers = Math.max(0, up - SP_GEAR_LADDER);
	const gear = Math.min(up, SP_GEAR_LADDER) + (1 - Math.pow(SP_GEAR_DECAY, tiers)) / (1 - SP_GEAR_DECAY);
	const hold = gear * SP_GEAR_HOLD + (Number(genes?.warmHold) || 0);
	const cold = Math.min(SP_COLD_MINUTES + hold, SP_STRAIN_CAP);
	const half = Math.min(SP_HALF_WARM + hold, cold);
	const peakEnd = Math.min(SP_WARM_MINUTES + hold, half);
	const warm = Math.min(
		(SP_WARM_MINUTES / (1 + gear * SP_GEAR_SPEED) - SP_WARM_EARLY) / (1 + (Number(genes?.warmRate) || 0)),
		peakEnd,
	);
	return { warm, peakEnd, half, cold };
}

function spWarmthAt(minutes, curve) {
	if (minutes < curve.warm) return spStrainEase(minutes, 0, curve.warm);
	if (minutes < curve.half) return 1 - 0.5 * spStrainEase(minutes, curve.peakEnd, curve.half);
	return 0.5 - 0.5 * spStrainEase(minutes, curve.half, curve.cold);
}

function peakCaption(profile){
	const sh=profile?.shape;
	if(!sh || profile.staminaUpgrades==null)return "";
	const fmt=x=>x.toFixed(2);
	return " · Stamina U"+profile.staminaUpgrades+" · Peak "+fmt(sh.peakFrom)+"–"+fmt(sh.peakTo)+" 疲劳分钟"+
		(profile.hasGenes?"":"（基因未读取）");
}
function spWarmShape(upgrades = 0, genes = {}) {
	const curve = spWarmCurve(upgrades, genes);
	const cross = (turned, low, high) => {
		let lo = low;
		let hi = high;
		for (let i = 0; i < 30; i++) {
			const mid = (lo + hi) * 0.5;
			if (turned(mid)) hi = mid;
			else lo = mid;
		}
		return hi;
	};
	const peakFrom = cross((m) => spWarmthAt(m, curve) >= SP_SWEET_SPOT, 0, curve.warm);
	const sweetEnd = cross((m) => spWarmthAt(m, curve) < SP_SWEET_SPOT, curve.peakEnd, curve.cold);
	const peakTo = Math.min(sweetEnd, SP_FATIGUE_FROM);
	const knots = [0, peakFrom, peakTo, SP_FATIGUE_FROM, SP_STRAIN_CAP];
	const at = [0, ...SP_BAR_ZONES, 1];
	const barAt = (minutes) => {
		const m = clamp(Number(minutes) || 0, 0, SP_STRAIN_CAP);
		let i = 1;
		while (i < knots.length - 1 && m > knots[i]) i++;
		const span = knots[i] - knots[i - 1];
		const t = span > 0 ? (m - knots[i - 1]) / span : 1;
		return at[i - 1] + (at[i] - at[i - 1]) * clamp(t, 0, 1);
	};
	const minutesAtBar = (bar) => {
		const b = clamp(Number(bar) || 0, 0, 1);
		let i = 1;
		while (i < at.length - 1 && b > at[i]) i++;
		const span = at[i] - at[i - 1];
		const t = span > 0 ? (b - at[i - 1]) / span : 0;
		return knots[i - 1] + (knots[i] - knots[i - 1]) * clamp(t, 0, 1);
	};
	return { curve, knots, peakFrom, peakTo, barAt, minutesAtBar };
}

const SP_DEFAULT_SHAPE = spWarmShape();

function restMinutes(m, elapsed, shape, genes = {}) {
	const fast = 1 + Number(genes.restRate || 0);
	const above = Math.max(0, m - shape.curve.peakEnd);
	const dt = Math.max(0, elapsed);
	return dt * fast <= above ? m - dt * fast : Math.max(0, m - above - (dt - above / fast));
}

function heatRate(share, genes = {}) {
	return -1 + (4 - 3 * (genes.strainRate || 0)) * spStrainEase(share, 0.2, 1);
}

// State at the start of play -> settlement (lead-in counts as rest) -> next start.
function stepWarmupMinutes(curMin, strainShare, durMin, gapMin, shape, genes = {}) {
	const sh = shape || spWarmShape(0, genes);
	const netPerMin = heatRate(strainShare, genes);
	const before = restMinutes(curMin, LEAD_SEC / 60, sh, genes);
	const settled = clamp(before + Math.max(0, durMin) * netPerMin, 0, SP_STRAIN_CAP);
	const nextMin = restMinutes(settled, gapMin, sh, genes);
	return { nextMin, settledMin:settled, settled, deltaMin: nextMin - curMin, netPerMin };
}

// API v2 exposes a rested bar, not 7K note strains. Use only matched, completed plays.
// Store the inferred share (independent of Long Sets), not the heat delta itself.
function sampleKey(bid, rate, mods) {
	return [Number(bid), Number(rate), normalizeMods(mods)].join("|");
}

// 7K progression is per character. A local row id can change on score_sync rebuild.
// Keep the play timestamp + chart/rate/mods, never the SQLite primary key.
const historyKey = id => "skillpilot:progress-7k:v2:" + id;
const historyWindow = 30 * DAY_MS;
const historyLimit = 1600;
const skillIndex = Object.fromEntries(SKILLS_7K.map((k,i) => [k,i]));
const skillGeneKey = genes => {
	if (!genes) return "";
	const picks = (genes.picks || []).map(x => x?.skill || x).sort();
	const levels = Array.isArray(genes.genes) ? genes.genes.map(x => [x.id, x.tier]) : Object.entries(genes.genes || {});
	return picks.join(",") + "|" + levels.filter(x => x[1] > 0).map(x => x.join("=")).sort().join(",");
};
function skillVector(skills) {
	return SKILLS_7K.map(k => {
		const v = skills?.[k];
		if (!v || !Number.isFinite(v.level)) return null;
		return [Math.round(spEffectiveLevelOf(v)*1000)/1000, v.prestige || 0, v.upgrades || 0,
			Number.isFinite(v.overdrive) ? v.overdrive : null, v.xpMultiplier > 0 && Number.isFinite(v.xpMultiplier) ? v.xpMultiplier : null];
	});
}
function progressionPoint(snap, genes) {
	if (!(snap?.characterId > 0 && snap.rawMe?.skills && Number.isFinite(snap.fetchedAt))) return null;
	const skills = snap.skills;
	const state = SKILLS_7K.map(k => {
		const s = skills[k], ms = snap.rawMe.skills[k];
		if (!s || ms?.total_xp == null || ms.xp_level == null || ms.xp == null || ms.prestige == null || ms.upgrades == null) return null;
		const row = [s.level,s.xp,s.lifetimeXp,s.prestige,s.upgrades];
		return row.every(v => Number.isSafeInteger(v) && v >= 0) && s.level < 5000 ? row : null;
	});
	if (state.some(x => x === null)) return null;
	const at = Date.parse(snap.warmup?.at);
	const sh = spWarmShape(skills.stamina.upgrades, spExtractWarmGenes(genes));
	return { time:snap.fetchedAt, gen:snap.rawMe.generation ?? 0, state, v:skillVector(skills),
		g:skillGeneKey(genes), at:Number.isFinite(at) ? at : null,
		m:snap.warmup?.live ? sh.minutesAtBar(snap.warmup.bar) : null };
}
function readBook(id) {
	try {
		const b = JSON.parse(localStorage.getItem(historyKey(id)) || "null");
		if (b && b.id === id && Array.isArray(b.rows) && Array.isArray(b.pending)) {
			b.rows = b.rows.filter(r => r && typeof r.k === "string" && r.at > Date.now()-historyWindow &&
				Array.isArray(r.v) && r.v.length === SKILLS_7K.length && r.v.every(a => !a || Array.isArray(a) && Number.isFinite(a[0])));
			b.pending = b.pending.filter(z => z?.a?.state?.length === 10 && z?.b?.state?.length === 10 && z.a.time > Date.now()-historyWindow);
			return b;
		}
	} catch { /* storage unavailable */ }
	return { id, rows:[], pending:[] };
}
function writeBook(b) {
	b.rows.sort((x,y)=>x.at-y.at);
	b.rows = b.rows.slice(-historyLimit);
	b.pending = b.pending.slice(-32);
	for (const n of [historyLimit, 600, 180]) {
		try {
			localStorage.setItem(historyKey(b.id), JSON.stringify({...b,rows:b.rows.slice(-n)}));
			return true;
		} catch { /* do not delete the last readable state */ }
	}
	return false;
}
function saveObserved(rec, res, failed) {
	const pl = rec?.play;
	if (!pl || !rec.id || !rec.v || pl.beatmapId !== res.beatmapId || res.endedAt < pl.startedAt
		|| res.endedAt > pl.endsAt + 6000 || (!failed && Math.abs(res.endedAt-pl.endsAt)>6000)) return false;
	const k = sampleKey(pl.beatmapId, pl.rate, pl.mods);
	if (normalizeMods(pl.mods).includes("NF")) return false;
	const b = readBook(rec.id);
	if (b.rows.some(x => x.k === k && Math.abs(x.at-res.endedAt)<2000)) return false;
	b.rows.push({k, at:res.endedAt, v:rec.v, g:rec.g, src:"live", fail:failed, start:rec.start,
		accuracy:failed ? null : res.accuracy, xp:failed ? null : res.xp, mind:rec.mind});
	return writeBook(b);
}
// Server gainLevels uses a strict > and rounds the remainder after each song.
function advanceHeld(row, amount) {
	row[1] += amount;
	row[2] += amount;
	while (row[0] < 5000 && row[1] > spXpForLevel(row[0])) {
		row[1] -= spXpForLevel(row[0]++);
	}
	row[1] = Math.round(row[1]);
}
function recoverInterval(a,b,rows) {
	if (a.gen !== b.gen || !a.v || !b.v || b.time <= a.time) return {reason:"角色或时间发生变化"};
	const left = a.state.map((s,i)=>b.state[i][2]-s[2]);
	if (left.some(x=>x<0) || a.state.some((x,i)=> x[3]!==b.state[i][3] || x[4]!==b.state[i][4] || a.v[i][3]!==b.v[i][3]))
		return {reason:"期间转生、升级或回退，保留原始成绩"};
	if (!left.some(Boolean)) return {events:[]};
	const begin = a.at && b.at && b.at > a.at ? a.at : a.time;
	const end = a.at && b.at && b.at > a.at ? b.at+1500 : b.time;
	const selected = [];
	// Absorb a small timestamp offset between the score and fatigue transactions; stop as soon as all XP deltas reach 0!
	for (let j=rows.length-1; j>=0; j--) {
		const r=rows[j];
		if (r.at>end) continue;
		if (r.at<=begin) break;
		if (!left.some(Boolean)) break;
		if (!r.gains || r.failed) continue;
		const amounts=SKILLS_7K.map(sk=>Number(r.gains[sk]??0));
		if (!amounts.every(x=>Number.isSafeInteger(x)&&x>=0)) return {reason:"XP 数值超出可核对范围"};
		if (!amounts.some(Boolean)) continue;
		for (let i=0;i<left.length;i++) left[i]-=amounts[i];
		if (left.some(x=>x<0)) return {reason:"经验合计不符，保留原始成绩", retry:true};
		selected.push({r,amounts});
		if (!left.some(Boolean)) break;
	}
	if (left.some(Boolean)) return {reason:"等待游戏同步分技能 XP",retry:true};
	const held=a.state.map(v=>v.slice()), events=[];
	const stableGenes=a.g===b.g;
	let lastAt=0;
	for (const {r,amounts} of selected.reverse()) {
		if (r.at<=lastAt) return {reason:"成绩时间顺序不明确"};
		lastAt=r.at;
		const v=held.map(([level,xp,life,prestige,upgrades],i)=>[
			Math.round((level+prestige+spLevelProgress(level,xp))*1000)/1000,prestige,upgrades,a.v[i][3],
			stableGenes && a.v[i][4]===b.v[i][4] ? a.v[i][4] : null]);
		events.push({k:r.k,at:r.at,v,g:stableGenes?a.g:null,src:"sync",mind:r.mind});
		held.forEach((s,i)=>advanceHeld(s,amounts[i]));
	}
	if (!held.every((s,i)=>s[0]===b.state[i][0] && s[1]===b.state[i][1] && s[2]===b.state[i][2]))
		return {reason:"等级或级内 XP 不符，保留原始成绩"};
	return {events};
}
function mergeEvents(book,events) {
	const seen = new Set(book.rows.map(x=>x.at+"|"+x.k));
	const active = new Map();
	for (const x of book.rows) if (x.src==="live") {
		if (!active.has(x.k)) active.set(x.k,[]);
		active.get(x.k).push(x.at);
	}
	for (const x of events) {
		const key=x.at+"|"+x.k;
		if (seen.has(key) || active.get(x.k)?.some(t=>Math.abs(t-x.at)<6000)) continue;
		book.rows.push(x);
		seen.add(key);
	}
}
// One uninterrupted interval gives at most one residual. Fit a common offset,
// never invent individual heat readings or treat elapsed wall time as play time.
function fitInterval(a,b,events,rows,pace,genes) {
	if (!pace || events.length<3 || !a.g || a.g!==b.g || a.g!==skillGeneKey(genes) ||
		!(a.m>0 && a.m<420 && b.m>0 && b.m<420) || !b.at ||
		Math.abs(events.at(-1).at-b.at)>2000 || b.time-b.at>90000 || b.time<b.at) return null;
	const warm=spExtractWarmGenes(genes), sh=spWarmShape(a.state[2][4],warm);
	const seq=[];
	let end=a.time;
	for (const x of events) {
		const [bid,rate]=x.k.split("|").map(Number);
		const dur=(chartCache.get(bid)?.strainSec||normalizeDurSec(metaCache.get(bid)?.dur||0))/rate;
		const gap=(x.at-end)/1000-dur;
		const share=pace.estimatedByKey?.get(x.k);
		if (!(dur>=15 && gap>=0 && gap<=150 && Number.isFinite(share))) return null;
		seq.push({share,gap:gap/60,dur:dur/60});
		end=x.at;
	}
	// An intervening scored play without XP leaves the heat equation incomplete.
	if (rows.some(x=>x.at>a.time && x.at<=end && !x.gains)) return null;
	const replay=shift=>{
		let m=a.m;
		for (const x of seq) {
			m=restMinutes(m,x.gap,sh,warm)+heatRate(clamp(x.share+shift,0,1),warm)*x.dur;
			if (!(m>0 && m<420)) return NaN;
		}
		return restMinutes(m,(b.time-end)/60000,sh,warm);
	};
	const base=replay(0);
	if (!Number.isFinite(base) || Math.abs(base-b.m)<.3) return null;
	let lo=-.06,hi=.06;
	const span=replay(.001)-replay(-.001);
	if (!(span>.01)) return null;
	for (let i=0;i<18;i++) {
		const mid=(lo+hi)/2, value=replay(mid);
		if (!Number.isFinite(value)) {
			if (mid>0) hi=mid; else lo=mid;
		} else if (value<b.m) lo=mid; else hi=mid;
	}
	const shift=(lo+hi)/2;
	if (!(Math.abs(replay(shift)-b.m)<.05)) return null;
	// Partial correction only. The unobserved residual need not be caused by every chart.
	return shift*.5;
}

function syncProgress(id,snap,genes,scores,pace=null) {
	const b=readBook(id);
	const point=progressionPoint(snap,genes);
	const last=b.last;
	let changed=false;
	if (point && id===snap.characterId && (!last || point.time>last.time)) {
		if (last?.state?.length===10 && last.time>Date.now()-historyWindow) {
			const different=last.state.some((x,i)=>x[2]!==point.state[i][2] || x[3]!==point.state[i][3] || x[4]!==point.state[i][4]);
			if (different) b.pending.push({a:last,b:point});
		}
		b.last=point;
		changed=true;
	}
	const pending=[];
	for (const interval of b.pending) {
		const r=recoverInterval(interval.a,interval.b,scores);
		if (r.retry && Date.now()-interval.b.time<DAY_MS) { pending.push(interval); continue; }
		changed=true;
		if (r.events) {
			if (r.events.length && b.notice?.at<=interval.b.time) delete b.notice;
			const shift=fitInterval(interval.a,interval.b,r.events,scores,pace,genes);
			if (shift!=null) for (const x of r.events) x.shift=shift;
			mergeEvents(b,r.events);
		}
		else b.notice={at:Date.now(),text:r.retry?"未能核对整段 XP，保留原始成绩":r.reason};
	}
	b.pending=pending;
	b.saved=!changed || writeBook(b);
	return b;
}
// Similarity is an estimate, not a game constant. Use both the limiting skill and all ten skills.
function affinityOf(v,now) {
	let worst=0, sum=0, n=0;
	for (let i=0;i<v.length;i++) {
		const a=v[i], b=now[i];
		if (!a || !b) continue;
		// A different Prestige is not a direct observation of this progression stage.
		if (a[1]!==b[1]) return .18;
		const d=Math.abs(spEtMappedLevel(a[0])-spEtMappedLevel(b[0]));
		const dist=d/12+0.08*Math.abs(a[2]-b[2]);
		sum+=dist; n++;
		worst=Math.max(worst,dist*(i===1?1:0.8));
	}
	return n ? Math.exp(-worst*0.85-sum/n*0.65) : 0;
}
function gainRatio(prev,now) {
	if (!prev || !now || !prev[4] || !now[4]) return 1;
	const raw = now[4] / prev[4];
	if (raw <= 1.02) return clamp(raw, 0.05, 1.02);
	// Only scale XP upward for pure Overdrive/Gene boosts at the SAME (prestige, upgrades) & level band.
	// Low-level U0 plays have far higher baseXP than Lv.100 plays and must NEVER be multiplied upward by curMult/oldMult!
	if (prev[1] !== now[1] || prev[2] !== now[2] || (now[0] - prev[0] > 4)) return 1;
	return clamp(raw, 1.0, 2.5);
}
function weightedMiddle(points) {
	points.sort((a,b)=>a[0]-b[0]);
	let left=points.reduce((s,x)=>s+x[1],0)/2;
	for (let i=0;i<points.length;i++) {
		left-=points[i][1];
		if (Math.abs(left)<1e-9 && i+1<points.length) return (points[i][0]+points[i+1][0])/2;
		if (left<=0) return points[i][0];
	}
	return points.at(-1)?.[0]||0;
}
function matchedEvents(book,scores) {
	const byKey=new Map(), matched=[];
	for (const r of scores) {
		if (!byKey.has(r.k)) byKey.set(r.k,[]);
		byKey.get(r.k).push(r);
	}
	const used=new Set();
	for (const e of book.rows) {
		const rows=byKey.get(e.k)||[];
		if (e.fail) { matched.push({...e,passed:false}); continue; }
		let lo=0,hi=rows.length;
		while (lo<hi) {
			const mid=(lo+hi)>>>1;
			if (rows[mid].at<e.at) lo=mid+1; else hi=mid;
		}
		const row=lo>0 && (!rows[lo] || e.at-rows[lo-1].at<rows[lo].at-e.at) ? rows[lo-1] : rows[lo];
		if (!row || used.has(row) || Math.abs(row.at-e.at)>(e.src==="live"?6000:0)) continue;
		if (e.src==="live" && Number.isFinite(e.accuracy) && Math.abs(row.acc-e.accuracy*100)>.05) continue;
		used.add(row);
		matched.push({...e,...row,passed:true});
	}
	return matched;
}
function personalModel(data,base,events,genes,book) {
	const now=skillVector(data.skillDetails), gene=skillGeneKey(genes);
	const groups=new Map(), byAt=new Map(), seenBids=new Set(), matched=[];
	const info={sync:0,live:0,near:0,fail:0,fit:0,waiting:book.pending.length,stored:book.saved,
		note:book.notice?.at>Date.now()-DAY_MS ? book.notice.text : "", anchored:Boolean(book.last)};
	for (const e of events) {
		const w=affinityOf(e.v,now)*(e.g && gene && e.g!==gene ? .82 : 1);
		const bid=Number(e.k.split("|")[0]);
		const item={...e,bid,w};
		if (!groups.has(e.k)) groups.set(e.k,[]);
		groups.get(e.k).push(item);
		seenBids.add(bid);
		byAt.set(e.at+"|"+e.k,w);
		if (e.src==="live") info.live++; else info.sync++;
		if (e.fail) info.fail++;
		if (w>=.42) { matched.push(item); info.near++; }
	}
	const state={...base.passStats,steps:speedSteps(data.skillDetails.speed),
		charSkills:Object.fromEntries(Object.entries(data.skillDetails).map(([k,v])=>[k,spEtMappedLevel(spEffectiveLevelOf(v))]))};
	const pace={...base.xpPace,strainByKey:data.xpPace.strainByKey};
	const result={...data,passStats:state,xpPace:pace,personal:info,rankings:base.rankings,
		context:{base,events,genes,book}};
	// If no observed-era data is available, preserve the full legacy estimates.
	if (!groups.size) return result;
	const exact=new Map(state.comboPassStats), history=new Map(state.mapRateHistory);
	const comboXp=new Map(pace.comboXp), gainsByKey=new Map(), quality=new Map(), nearBids=new Map();
	const replacement=[], stars=[];
	for (const [k,all] of groups) {
		const [id,rs,mods]=k.split("|"), bid=Number(id), rate=Number(rs);
		const close=all.filter(x=>x.w>=.42).slice(-30);
		if (!close.length) {
			// Known earlier-stage successes and failures may not decide the current pass verdict.
			exact.delete(k);
			quality.set(k,{weight:.55,stage:"earlier"});
			continue;
		}
		const wins=close.filter(x=>x.passed), accs=wins.map(x=>x.acc).filter(x=>x>0);
		const n=close.length, pass=wins.length, count=accs.length;
		const stats={syncOnly:close.every(x=>x.src==="sync"),count:n,pass,fail:n-pass,accSum:count?accs.reduce((x,y)=>x+y,0)*n/count:0,
			missSum:count?wins.reduce((s,x)=>s+x.miss,0)*n/count:0, recent:close.map(x=>x.passed).slice(-6),
			recentAccs:accs.slice(-8),personal:true};
		exact.set(k,stats);
		quality.set(k,{weight:(pass+1)/(n+1),stage:"near",fails:n-pass,pass});
		if (!nearBids.has(bid)) nearBids.set(bid,[]);
		for (const x of close) {
			nearBids.get(bid).push({rate,mods,passed:x.passed,acc:x.acc??0,at:x.at});
			const meta=metaCache.get(bid);
			if (meta?.sr>0) {
				const feat=buildFeatureVec({...meta,rate,mods});
				if (x.passed) stars.push(feat.effSr);
				replacement.push({...feat,bid,rate,mods,acc:x.acc||0,miss:x.miss||0,playedAt:x.at,passed:x.passed,
					recencyWeight:x.w*(x.src==="live"?1:.85)*Math.max(.25,Math.exp((x.at-Date.now())/(10*DAY_MS)))});
			}
		}
		const earned=wins.filter(x=>x.gains).slice(-10);
		if (!earned.length) continue;
		const gains={}, recent={};
		for (const sk of SKILLS_7K) {
			const i=skillIndex[sk];
			const sameStage=earned.filter(x=>x.v?.[i] && now[i] && x.v[i][1]===now[i][1] && x.v[i][2]===now[i][2] && Math.abs(now[i][0]-x.v[i][0])<=5);
			const srcRows=sameStage.length ? sameStage : earned;
			const isPhys=spIsPhysicalSkill("mania7k",sk);
			const freshRows=isPhys ? srcRows.filter(x=>!Number.isFinite(x.start) || spXpKept(spFatigueOf(x.start))>=0.75) : srcRows;
			const useRows=freshRows.length ? freshRows : srcRows;
			const pts=useRows.map(x=>{
				const rawKept = isPhys && Number.isFinite(x.start) ? spXpKept(spFatigueOf(x.start)) : 1;
				// Cap fatigue un-scaling to 2x (floor kept at 0.5) so heavily fatigued plays never explode 20x.
				const kept = Math.max(0.5, rawKept);
				const v=Number(x.gains[sk]||0)*gainRatio(x.v[i],now[i])/kept;
				return [v,x.w*(x.src==="sync" ? .85 : 1)*(rawKept < 0.75 ? 0.5 : 1)];
			}).filter(p=>Number.isFinite(p[0]));
			if (!pts.length) continue;
			const mid=weightedMiddle(pts);
			if (mid>0) gains[sk]=mid;
			recent[sk]=[mid];
		}
		const fitted=earned.filter(x=>Number.isFinite(x.shift)&&gene && x.g===gene);
		const shift=fitted.length ? median(fitted.map(x=>x.shift)) : 0;
		if (shift) info.fit++;
		gainsByKey.set(k,{gains,shift,mind:median(earned.map(x=>x.mind||1)),n:earned.length,acc:count?stats.accSum/n:null,miss:stats.missSum/n});
		comboXp.set(k,{...comboXp.get(k),recent});
	}
	for (const bid of seenBids) {
		const legacy=(history.get(bid)||[]).filter(x=>!groups.has(sampleKey(bid,x.rate,x.mods)));
		history.set(bid,[...(nearBids.get(bid)||[]),...legacy]);
	}
	state.comboPassStats=exact; state.mapRateHistory=history; state.quality=quality;
	state.featureSamples=[...state.featureSamples.filter(x=>!byAt.has(x.playedAt+"|"+sampleKey(x.bid,x.rate,x.mods)))
		.map(x=>({...x,recencyWeight:x.recencyWeight*(matched.length>=6 ? .25 : 1)})),...replacement]
		.sort((a,b)=>a.playedAt-b.playedAt).slice(-1500);
	if (stars.length>=8) {
		stars.sort((x,y)=>x-y);
		state.safeSr=state.maxSafeSr=stars[Math.floor(stars.length*.88)];
		state.limitSr=stars[Math.floor(stars.length*.97)];
	} else if (state.featureSamples.length===0 && groups.size && !matched.length) {
		state.safeSr=state.maxSafeSr=state.limitSr=0;
	}
	state.empCaps=calibratePhysicalCaps(state);
	pace.comboXp=comboXp;
	pace.estimatedByKey=new Map(pace.estimatedByKey);
	result.rankings=Object.fromEntries(data.skills.map(sk=>[sk,(base.rankings[sk]||[]).map(it=>{
		const k=sampleKey(it.bid,it.rate,it.rawMods), adj=gainsByKey.get(k);
		if (!adj) return it;
		const medXp=adj.gains[sk]||0;
		if (!medXp && adj.n<3) return it;
		const medGains=adj.gains, avgMiss=adj.miss;
		const share=clamp((base.xpPace.estimatedByKey.get(k) ?? it.strainShare)+adj.shift,0,1);
		pace.estimatedByKey.set(k,share);
		const heat=heatRate(pace.strainByKey?.get(k)??share,data.warmProfile.warmGenes);
		return {...it,medGains,medXp,liveXpLo:Math.min(it.liveXpLo??medXp,medXp),liveXpHi:Math.max(it.liveXpHi??medXp,medXp),medXpm:medXp*60/it.effDur,avgMiss,avgAcc:adj.acc??it.avgAcc,
			outdated:medXp<=0,tailDecaying:adj.n>=4&&it.tailDecaying,calibrationCount:adj.n,
			shift:adj.shift,sampleMind:adj.mind,strainShare:share,strainPerMin:heat,
			fitted:Boolean(adj.shift),heatTag:(pace.strainByKey?.has(k)?"校准":adj.shift?"整段修正":"估计")+(heat*it.effDur>data.delaySec+LEAD_SEC?"升温":"降温")};
	})]));
	return result;
}

function sampleStoreKey(id) { return "skillpilot:strain:7k:v1:" + id; }

function readSamples(id) {
	try {
		const rows = JSON.parse(localStorage.getItem(sampleStoreKey(id)) || "[]");
		return rows.filter(x => x && typeof x.key === "string" && x.at > Date.now() - 7 * DAY_MS
			&& Number.isFinite(x.share) && x.share >= 0 && x.share <= 1).slice(-600);
	} catch { return []; }
}

function strainIndex(id, skills) {
	const grouped = new Map(), result = new Map();
	const band = physicalBand(skills);
	for (const x of readSamples(id)) {
		if (x.band !== band) continue;
		const a = grouped.get(x.key) || [];
		a.push(x.share);
		grouped.set(x.key, a);
	}
	for (const [k, a] of grouped) result.set(k, median(a.slice(-5)));
	return result;
}

function physicalBand(skills) {
	return SP_PHYSICAL_SKILLS.mania7k.map(k => Math.floor(spEffectiveLevelOf(skills?.[k]) / 5) + "." + (skills?.[k]?.prestige || 0) + "." + (skills?.[k]?.upgrades || 0)).join("/");
}

function inferShare(start, settled, seconds, shape, genes) {
	if (!(settled > 0.02 && settled < SP_STRAIN_CAP - 0.02 && seconds >= 15)) return null;
	const rate = (settled - restMinutes(start, LEAD_SEC / 60, shape, genes)) * 60 / seconds;
	const span = 4 - 3 * (genes.strainRate || 0);
	if (Math.abs(span) < 0.05) return null;
	const eased = (rate + 1) / span;
	if (!(eased >= -0.025 && eased <= 1.025)) return null;
	let lo = 0.2, hi = 1;
	for (let i = 0; i < 28; i++) {
		const mid = (lo + hi) / 2;
		if (spStrainEase(mid, 0.2, 1) < eased) lo = mid;
		else hi = mid;
	}
	return (lo + hi) / 2;
}

function learnPlay(record, snap, shape, genes) {
	const play = record?.play;
	if (!play || !Number.isFinite(record.start) || !snap?.rawMe || record.id !== snap.characterId || record.id <= 0
		|| record.band !== physicalBand(snap.skills) || record.curve !== JSON.stringify([shape.curve, genes])
		|| normalizeMods(play.mods).includes("NF")) return false;
	const at = Date.parse(snap.warmup?.at);
	const sec = (play.endsAt - play.startedAt) / 1000 - LEAD_SEC;
	const age = (snap.fetchedAt - at) / 60000;
	if (!(Math.abs(at - play.endsAt) < 6000 && age >= 0 && age < 0.33 && snap.warmup.minutes > 0)) return false;
	// /me's minutes are rested at 1x without Well Rested in server/api/objects.ts.
	const settled = snap.warmup.minutes + age;
	const active=chartCache.get(play.beatmapId)?.strainSec/play.rate || sec;
	if(active>sec+1)return false;
	const share = inferShare(restMinutes(record.start,Math.max(0,sec-active)/60,shape,genes),settled,active,shape,genes);
	if (share == null) return false;
	const key = sampleKey(play.beatmapId, play.rate, play.mods);
	const rows = readSamples(record.id);
	if (rows.some(x => x.at === at)) return false;
	rows.push({ at, key, share, band: record.band });
	try { localStorage.setItem(sampleStoreKey(record.id), JSON.stringify(rows.slice(-600))); }
	catch { return false; }
	return true;
}


function spNumSkillLv(val, fb = 65) {
	if (typeof val === "number" && Number.isFinite(val) && val > 0) return Math.max(1, val);
	if (val && typeof val === "object" && Number.isFinite(Number(val.level))) {
		return Math.max(1, spEtMappedLevel(spEffectiveLevelOf(val)));
	}
	return fb;
}

function spPlayLevel(s) {
	if (Number.isFinite(s?.playLevel)) return s.playLevel;
	const p = Number(s?.prestige || 0);
	return Math.max(spEffectiveLevelOf(s), spLevelFromLifetimeXp(s?.lifetimeXp) + p);
}

const SP_LEAD_SEC=LEAD_SEC, spRestMinutes=restMinutes, spHeatRatePerMin=heatRate, spMindFactor=mindFactor;
const spReadLearnedStrainMap=strainIndex, spPhysicalBandKey=physicalBand;

// Physics-grounded per-map physical strain share (0..1) & strained-minute delta estimator.
// Accounts for: physical skills (speed/stamina/jacks/ln in 7k) vs non-physical skills (acc/focus/sv/mem/tech/indep),
// slowed-rate cooling (e.g. 0.7x LN farm maps cool hard), and effective SR relative to the player's safeSr ceiling.
function estimateMapStrainModel({
	ruleset = "mania7k",
	rate = 1,
	effSr = 0,
	safeSr = 0,
	avgPp = 0,
	avgMiss = 0,
	effDur = 120,
	medGains = null,
	primarySkill = "",
}) {
	const r = clamp(Number(rate || 1), 0.5, 2.0);
	const durMin = Math.max(0.25, Number(effDur || 120) / 60);
	const physList = SP_PHYSICAL_SKILLS[ruleset] || SP_PHYSICAL_SKILLS.mania7k;
	const coreList = SP_CORE_PHYSICAL_SKILLS[ruleset] || SP_CORE_PHYSICAL_SKILLS.mania7k;

	let totalXp = 0;
	let physXp = 0;
	let coreXp = 0;
	if (medGains && typeof medGains === "object") {
		for (const [k, rawV] of Object.entries(medGains)) {
			const v = Number(rawV || 0);
			if (!(v > 0)) continue;
			totalXp += v;
			if (physList.includes(k)) physXp += v;
			if (coreList.includes(k)) coreXp += v;
		}
	}
	const physRatio = totalXp > 0
		? physXp / totalXp
		: (physList.includes(primarySkill) ? 0.72 : 0.14);
	const coreRatio = totalXp > 0
		? coreXp / totalXp
		: (coreList.includes(primarySkill) ? 0.72 : 0.08);
	const lnOnlyRatio = Math.max(0, physRatio - coreRatio);

	const srRatio = (effSr > 0 && safeSr > 0)
		? (effSr / safeSr)
		: clamp(0.45 + (Number(avgPp || 0) / 460), 0.35, 1.12);

	// Slowing down (<1.0x) cuts physical wrist/finger strain; mid-high SR maps (>=0.46 safeSr) contribute real warmth
	const rateFactor = r < 1.0 ? Math.pow(r, 1.45) : (1 + (r - 1.0) * 0.38);
	const srLoad = clamp((srRatio - 0.46) / 0.56, 0, 1.18);

	// Core physical skills (speed/jacks/stamina) heat strongly; LN-only heats modestly only at full/fast speed;
	// pure non-physical maps (accuracy/focus/sv/memory/technical/independence) barely strain physical muscles.
	const lnFactor = r >= 0.95 ? 0.68 : 0.25 * rateFactor;
	const effPhysWeight = clamp(coreRatio * 1.05 + lnOnlyRatio * lnFactor + (1 - physRatio) * 0.16, 0.10, 1.05);

	// Execution/miss stress only adds physical strain on maps near the player's speed/SR band
	const stressBonus = (srRatio >= 0.72 && r >= 0.90) ? clamp(Number(avgMiss || 0) / 120, 0, 0.14) : 0;
	const strainShare = clamp(srLoad * rateFactor * (0.34 + 0.66 * effPhysWeight) + stressBonus, 0.04, 0.96);

	const sim = stepWarmupMinutes(100, strainShare, durMin, queueDelay()/60, SP_DEFAULT_SHAPE, {});
	const heatTag = sim.netPerMin <= -0.35
		? "强降温"
		: sim.netPerMin <= -0.10
			? "降温"
			: sim.netPerMin >= 0.30
				? "强升温"
				: sim.netPerMin >= 0.08
					? "升温"
					: "微稳态";
	// Legacy bar-scale proxy kept for backwards compatibility in CSV/summary columns
	const heatDelta = clamp(sim.deltaMin / 45, -0.16, 0.16);
	return {
		strainShare,
		strainPerMin: sim.netPerMin,
		strainDeltaMin: sim.deltaMin,
		heatDelta,
		heatTag,
	};
}

// Warm-up stage helper matching game's warmupStage.js (CC = [0.4, 0.6, 0.8])
function warmupStageOf(bar) {
	if (bar == null || !Number.isFinite(bar)) return { id: "peak", label: "Peak", cls: "wu-peak" };
	if (bar < 0.2) return { id: "cold", label: "Cold (过冷)", cls: "wu-cold" };
	if (bar < 0.4) return { id: "warming", label: "Warming (热身中)", cls: "wu-warm" };
	if (bar < 0.6) return { id: "peak", label: "Peak (巅峰)", cls: "wu-peak" };
	if (bar < 0.8) return { id: "pushing", label: "Pushing (偏热)", cls: "wu-push" };
	return { id: "fatigued", label: "Fatigued (疲劳)", cls: "wu-fat" };
}

function estimateHeatDelta(item) {
	return estimateMapStrainModel(item || {}).heatDelta;
}

// ─── Game SQLite Reader & Writer ────────────────────────────────────────────
async function dbReady(timeout = 20000) {
	const end = Date.now() + timeout;
	while (!(window.db && window.db.read)) {
		if (Date.now() > end) throw new Error("游戏数据库尚未就绪，请稍后再试。");
		await sleep(150);
	}
	return window.db;
}

function rowsOf(result) {
	const table = result?.[0];
	if (!table) return [];
	return table.values.map((v) => Object.fromEntries(table.columns.map((c, i) => [c, v[i]])));
}

async function selectSql(sql, params = []) {
	const db = await dbReady();
	return rowsOf(await db.read((d) => d.exec(sql, params)));
}

async function getPlaylistSchema() {
	const cols = async (table) =>
		new Set((await selectSql(`SELECT name FROM pragma_table_info('${table}')`)).map((r) => r.name));
	const [list, entry] = await Promise.all([cols("playlist"), cols("playlist_entry")]);
	if (!list.has("name") || !entry.has("beatmapId") || !entry.has("position")) {
		throw new Error("当前游戏版本的 playlist 表结构与插件不兼容。");
	}
	return {
		hasChar: list.has("characterId"),
		hasRuleset: list.has("ruleset"),
		hasRepeat: entry.has("repeat"),
		hasMods: entry.has("mods"),
	};
}

let currentHost;
async function currentSpeedSteps(characterId, scoredSkills) {
	if (!Number.isSafeInteger(characterId) || !characterId) throw new Error("请先选择角色，再刷新歌单。");
	if (characterId > 0) {
		let me;
		try { me = await (currentHost || globalThis.ossIdle)?.api?.me?.({ ruleset: "mania7k" }); } catch { /* use the universally available rate */ }
		if (me && Number(me.character_id) !== characterId) throw new Error("当前角色已切换，请刷新后重建歌单。");
		if (scoredSkills && me?.skills) {
			// A reset of a different skill can leave the rate legal but the map too hard.
			for (const k of SKILLS_7K) {
				const before = scoredSkills[k], now = me.skills[k];
				if (before && now && (Number(now.prestige) !== Number(before.prestige) ||
					Number(now.xp_level) < before.level || Number(now.upgrades) < before.upgrades)) {
					throw new Error("角色技能已重置，请刷新后重新筛选谱面。");
				}
			}
		}
		if (me?.skills?.speed) return speedSteps(me.skills.speed);
		// A cached online character can predate a reset. Only x1 is certain offline.
		return 0;
	}
	const [current] = await selectSql("SELECT id FROM character WHERE local = 1 ORDER BY current DESC, generation DESC LIMIT 1");
	if (Number(current?.id) !== characterId) throw new Error("本地角色已切换，请刷新后重建歌单。");
	const [row] = await selectSql("SELECT speedUpgrades AS upgrades, speedPrestige AS prestige FROM character_mania7k WHERE characterId = ?", [characterId]);
	return speedSteps(row);
}
async function saveNativePlaylist({ name, entries, characterId, ruleset, repair = false, scoredSkills }) {
	if (ruleset !== "mania7k" || !entries?.length) throw new Error("需要非空的 7K 歌单。");
	const db = await dbReady();
	const sc = await getPlaylistSchema();
	if (!db.write || !sc.hasChar || !sc.hasRuleset || !sc.hasRepeat || !sc.hasMods)
		throw new Error("当前客户端缺少歌单必需字段，请更新游戏。");
	const steps = await currentSpeedSteps(characterId, scoredSkills);
	const { rows, adjusted } = checkedEntries(entries, steps);
	if (!repair && adjusted) throw new Error("当前可用倍速为 " + rateRangeText(steps) + "。请刷新后重新编排，避免沿用旧预测。");
	const clean = String(name || "").trim().slice(0, 80) || "[SkillPilot] 7K";
	const result = await db.write(d => {
		const names = new Set(rowsOf(d.exec("SELECT name FROM playlist")).map(r => r.name));
		let finalName = clean, seq = 2;
		while (names.has(finalName)) {
			const suffix = " (" + seq++ + ")";
			finalName = clean.slice(0, 80 - suffix.length) + suffix;
		}
		d.run("SAVEPOINT skillpilot_create");
		try {
			d.run("INSERT INTO playlist (name, createdAt, characterId, ruleset) VALUES (?, ?, ?, ?)",
				[finalName, Date.now(), characterId, ruleset]);
			const id = Number(d.exec("SELECT last_insert_rowid()")[0].values[0][0]);
			if (!(id > 0)) throw new Error("无法获取歌单编号。");
			const q = d.prepare('INSERT INTO playlist_entry (playlistId,beatmapId,rate,position,"repeat",mods) VALUES (?,?,?,?,?,?)');
			try { rows.forEach((e, i) => q.run([id, e.bid, e.rate, i + 1, e.repeat, e.mods])); }
			finally { q.free(); }
			const n = Number(d.exec("SELECT COUNT(*) FROM playlist_entry WHERE playlistId = ?", [id])[0].values[0][0]);
			if (n !== rows.length) throw new Error("歌单行数不一致，取消创建。");
			d.run("RELEASE skillpilot_create");
			return { id, count: n, name: finalName, adjusted, steps, characterId, ruleset, updated: false };
		} catch (err) {
			d.run("ROLLBACK TO skillpilot_create");
			d.run("RELEASE skillpilot_create");
			throw err;
		}
	});
	if (typeof db.saved === "function") await db.saved();
	return result;
}


async function loadNativePlaylists(characterId, ruleset, host, recentBids = []) {
	const sc = await getPlaylistSchema();
	const extraCols = [
		sc.hasChar ? "characterId" : "0 AS characterId",
		sc.hasRuleset ? "ruleset" : "'' AS ruleset",
	].join(", ");
	// Fetch ALL playlists in SQLite (do NOT exclude characterId=0 or legacy ruleset='' playlists!)
	const lists = (await selectSql(
		`SELECT id, name, createdAt, ${extraCols} FROM playlist ORDER BY createdAt DESC, id DESC`,
		[],
	)).filter(x=>(!Number(x.characterId)||Number(x.characterId)===characterId)&&(!x.ruleset||x.ruleset===ruleset));
	if (!lists.length) return { playlists: [], activeId: null };

	const ids = lists.map((l) => Number(l.id));
	const inPh = ids.map(() => "?").join(", ");
	const entryRows = await selectSql(
		`SELECT playlistId, beatmapId, rate, position${sc.hasRepeat ? ', "repeat"' : ""}${sc.hasMods ? ", mods" : ""}
		 FROM playlist_entry WHERE playlistId IN (${inPh}) ORDER BY playlistId ASC, position ASC, rowid ASC`,
		ids,
	);

	const byPl = new Map(ids.map((id) => [id, []]));
	for (const r of entryRows) {
		const pid = Number(r.playlistId);
		const arr = byPl.get(pid);
		if (!arr) continue;
		const bid = Number(r.beatmapId);
		const rawRate = Number(r.rate || 0);
		const rate = rawRate > 0 ? Math.round(rawRate * 100) / 100 : 1.0;
		const mods = normalizeMods(r.mods || "", false);
		const repeat = Math.max(1, Number(r.repeat || 1));
		arr.push({ bid, rate:rawRate?rate:spReadClientGameSettings().rate, follow:!rawRate, mods:rawRate?mods:spReadClientGameSettings().mods, repeat, position: Number(r.position || arr.length + 1) });
	}

	const playlists = lists
		.map((l) => {
			const cid = Number(l.characterId || 0);
			const rs = String(l.ruleset || "");
			const rsMatch = !rs || rs === ruleset;
			const charMatch = !characterId || cid === 0 || cid === characterId;
			const entries = byPl.get(Number(l.id)) || [];
			const totalRuns = entries.reduce((sum, e) => sum + Math.max(1, Number(e.repeat || 1)), 0);
			const maxRepeat = entries.reduce((mx, e) => Math.max(mx, Math.max(1, Number(e.repeat || 1))), 1);
			return {
				id: Number(l.id),
				name: String(l.name || `Playlist #${l.id}`),
				createdAt: Number(l.createdAt || 0),
				characterId: cid,
				ruleset: rs || ruleset,
				rsMatch,
				charMatch,
				entries,
				totalRuns,
				maxRepeat,
			};
		})
		// Prioritize current ruleset + current/global character playlists at the top, keep all others accessible
		.sort((a, b) => {
			const sa = (a.rsMatch ? 2 : 0) + (a.charMatch ? 1 : 0);
			const sb = (b.rsMatch ? 2 : 0) + (b.charMatch ? 1 : 0);
			if (sb !== sa) return sb - sa;
			return (b.createdAt || 0) - (a.createdAt || 0) || b.id - a.id;
		});

	// Detect currently active playlist from live dock queue (groupKey "p{id}") first, then host state or recent play sequence
	let activeId = null;
	let activeSource = "none";
	try {
		const liveQ = readLiveQueueReadOnly(ruleset);
		const st = host?.state?.current?.();
		const liveQId = Number(liveQ?.playlistId || 0);
		const stateId = Number(st?.queue?.playlistId ?? st?.playlistId ?? st?.playlist?.id ?? 0);
		if (liveQId && playlists.some((p) => p.id === liveQId)) {
			activeId = liveQId;
			activeSource = "live-queue";
		} else if (stateId && playlists.some((p) => p.id === stateId)) {
			activeId = stateId;
			activeSource = "state";
		} else {
			const playBid = Number(st?.play?.beatmapId || 0);
			const probeBids = playBid ? [playBid, ...recentBids] : recentBids;
			if (probeBids.length) {
				let bestScore = 0;
				for (const pl of playlists) {
					if (!pl.entries.length) continue;
					const bidSet = new Set(pl.entries.map((e) => e.bid));
					let scVal = 0;
					if (playBid && bidSet.has(playBid)) scVal += 5;
					probeBids.slice(0, 8).forEach((b, idx) => {
						if (bidSet.has(b)) scVal += Math.max(1, 4 - idx * 0.4);
					});
					if (scVal > bestScore) {
						bestScore = scVal;
						activeId = pl.id;
						activeSource = "recent";
					}
				}
			}
		}
	} catch {
		// no active playlist detected
	}
	return { playlists, activeId, activeSource };
}

async function overwritePlaylistById({ playlistId, entries, characterId, ruleset, backupReason, scoredSkills, repair = false }) {
	if (!Array.isArray(entries) || !entries.length) throw new Error("歌单为空，无法覆盖写入。");
	const db = await dbReady();
	if (!db.write) throw new Error("当前数据库不支持写入操作。");
	const sc = await getPlaylistSchema();

	const steps=await currentSpeedSteps(characterId, scoredSkills);
	const checked=checkedEntries(entries,steps);
	if (!repair && checked.adjusted) throw new Error("角色倍速已改变，请刷新并重新编排。");
	const whereParts = ["id = ?"];
	const whereVals = [playlistId];
	if (sc.hasChar) { whereParts.push("(characterId = ? OR characterId = 0 OR characterId IS NULL)"); whereVals.push(characterId); }
	if (sc.hasRuleset) { whereParts.push("(ruleset = ? OR ruleset = '' OR ruleset IS NULL)"); whereVals.push(ruleset); }
	const plRows = await selectSql(`SELECT id, name FROM playlist WHERE ${whereParts.join(" AND ")} LIMIT 1`, whereVals);
	if (!plRows.length) throw new Error("找不到目标原生歌单，请先刷新后重试。");
	const origName = String(plRows[0].name || `Playlist #${playlistId}`);

	const origEntries = await selectSql(
		`SELECT beatmapId, rate${sc.hasRepeat ? ', "repeat"' : ""}${sc.hasMods ? ", mods" : ""}
		 FROM playlist_entry WHERE playlistId = ? ORDER BY position ASC, rowid ASC`,
		[playlistId],
	);
	const backupEntries = origEntries.map((r) => ({
		bid: Number(r.beatmapId),
		rate: Number(r.rate || 0),follow:!Number(r.rate),
		mods: normalizeMods(r.mods || "", false),
		repeat: Math.max(1, Number(r.repeat || 1)),
	}));

	const safeEntries = checked.rows;
	const entryCols = ["playlistId", "beatmapId", "rate", "position"];
	if (sc.hasRepeat) entryCols.push('"repeat"');
	if (sc.hasMods) entryCols.push("mods");
	const placeholders = entryCols.map(() => "?").join(", ");
	const now = Date.now();

	await db.write((d) => {
		const run = typeof d.run === "function" ? (s, p) => d.run(s, p) : (s, p) => d.exec(s, p);
		run("SAVEPOINT sp_update");
		try {
		run("DELETE FROM playlist_entry WHERE playlistId = ?", [playlistId]);
		const setParts = ["createdAt = ?"];
		const setVals = [now];
		if (sc.hasChar && characterId) { setParts.push("characterId = ?"); setVals.push(characterId); }
		if (sc.hasRuleset && ruleset) { setParts.push("ruleset = ?"); setVals.push(ruleset); }
		run(`UPDATE playlist SET ${setParts.join(", ")} WHERE id = ?`, [...setVals, playlistId]);
		safeEntries.forEach((e, idx) => {
			const vals = [playlistId, e.bid, e.rate, idx + 1];
			if (sc.hasRepeat) vals.push(Math.max(1, Math.round(Number(e.repeat || 1))));
			if (sc.hasMods) vals.push(normalizeMods(e.mods || "", false));
			run(`INSERT INTO playlist_entry (${entryCols.join(", ")}) VALUES (${placeholders})`, vals);
		});
		if(Number(d.exec("SELECT COUNT(*) FROM playlist_entry WHERE playlistId = ?",[playlistId])[0].values[0][0])!==safeEntries.length) throw new Error("写入不完整");
		run("RELEASE sp_update");
		} catch(e) {run("ROLLBACK TO sp_update");run("RELEASE sp_update");throw e;}
	});
	if(typeof db.saved==="function") await db.saved();

	let backupRec = null;
	if (backupEntries.length) {
		backupRec = addPlaylistBackup({
			name: origName,
			ruleset,
			entries: backupEntries,
			reason: backupReason || "覆盖前自动备份",
		});
	}
	
const vRows = await selectSql("SELECT COUNT(*) AS n FROM playlist_entry WHERE playlistId = ?", [playlistId]);
	const savedCount = Number(vRows?.[0]?.n ?? 0);
	if (savedCount === 0) throw new Error("覆盖写入后回读校验为 0 条，请重试。");

	return { id: playlistId, name: origName, count: savedCount, backupRec, characterId, ruleset };
}

function resolveLiveHotTarget(data) {
	const list = data?.nativePlaylists || [];
	const src = data?.activePlaylistSource || "";
	if ((src !== "live-queue" && src !== "state") || data?.activePlaylistId == null) return null;
	return list.find((p) => p.id === data.activePlaylistId) || null;
}

// ─── Beatmap Metadata Resolver, Dedicated IndexedDB .osu Physics Cache & #maps Scanner ───
const metaCache = new Map();
const estDurCache = new Map();
const chartCache = new Map();
const chartMetaIdx = new Map(); // bid -> { bytes, ts }
let chartCacheBytes = 0;
let ACTIVE_CACHE_CAP_MB = 64;
let chartIdbPromise = null;
let chartBuildRunning = false;
let chartBuildAborted = false;
let chartCacheVersion = 0;
let knownLibraryIds = null;
let newlyDetectedMaps = [];

function estimateObjBytes(obj) {
	try {
		return obj?.heads ? obj.heads.byteLength+(obj.tails?.byteLength||0)+JSON.stringify({...obj,heads:null,tails:null}).length+48 : JSON.stringify(obj).length+48;
	} catch {
		return 1024;
	}
}

function openChartIdb() {
	if (chartIdbPromise) return chartIdbPromise;
	if (typeof globalThis.indexedDB === "undefined") return Promise.resolve(null);
	chartIdbPromise = new Promise((resolve) => {
		try {
			const req = globalThis.indexedDB.open(CHART_IDB_NAME, 1);
			req.onupgradeneeded = () => {
				const db = req.result;
				if (!db.objectStoreNames.contains(CHART_IDB_STORE)) {
					db.createObjectStore(CHART_IDB_STORE, { keyPath: "bid" });
				}
			};
			req.onsuccess = () => {
				const db = req.result;
				db.onclose = () => { chartIdbPromise = null; };
				db.onversionchange = () => { try { db.close(); } catch { /* ignore */ } chartIdbPromise = null; };
				resolve(db);
			};
			req.onerror = () => { chartIdbPromise = null; resolve(null); };
		} catch {
			chartIdbPromise = null;
			resolve(null);
		}
	});
	return chartIdbPromise;
}

let chartCoverage=null;
function getChartCacheStats(targetKeys = 7) {
 const tag=[targetKeys,metaCache.size,chartCache.size,chartCacheVersion,chartCacheBytes,chartBuildRunning,ACTIVE_CACHE_CAP_MB].join('/');
 if(chartCoverage?.tag===tag)return chartCoverage;
	let totalLocal = 0;
	let modeledLocal = 0;
	for (const [bid, m] of metaCache.entries()) {
		if (!m || !m.folder || !m.osuFile) continue;
		if (m.keys && m.keys !== targetKeys) continue;
		totalLocal++;
		if (chartCache.get(bid)?.tails) modeledLocal++;
	}
	return chartCoverage={tag,
		count: chartCache.size,
		modeledLocal,
		totalLocal,
		bytes: chartCacheBytes,
		mb: chartCacheBytes / (1024 * 1024),
		capMb: ACTIVE_CACHE_CAP_MB,
		building: chartBuildRunning,
		version: chartCacheVersion,
	};
}

function putChartInMemory(bid, parsed, bytesHint = 0, tsHint = 0) {
	const id = Number(bid);
	if (!id || !parsed) return 0;
	const bytes = bytesHint > 0 ? bytesHint : estimateObjBytes(parsed);
	const ts = tsHint > 0 ? tsHint : Date.now();
	const prev = chartMetaIdx.get(id);
	if (prev) chartCacheBytes = Math.max(0, chartCacheBytes - prev.bytes);
	chartCache.set(id, parsed);
	chartMetaIdx.set(id, { bytes, ts });
	chartCacheBytes += bytes;
	return bytes;
}

async function enforceChartCacheCap() {
	const capBytes = Math.max(16, ACTIVE_CACHE_CAP_MB) * 1024 * 1024;
	if (chartCacheBytes <= capBytes) return 0;
	const entries = [...chartMetaIdx.entries()].sort((a, b) => a[1].ts - b[1].ts);
	const evicted = [];
	for (const [bid, info] of entries) {
		if (chartCacheBytes <= capBytes * 0.92) break;
		chartCache.delete(bid);
		chartMetaIdx.delete(bid);
		chartCacheBytes = Math.max(0, chartCacheBytes - info.bytes);
		evicted.push(bid);
	}
	if (evicted.length) {
		try {
			const db = await openChartIdb();
			if (db) {
				await new Promise((resolve) => {
					const tx = db.transaction(CHART_IDB_STORE, "readwrite");
					const store = tx.objectStore(CHART_IDB_STORE);
					for (const bid of evicted) store.delete(bid);
					tx.oncomplete = () => resolve();
					tx.onerror = () => resolve();
					tx.onabort = () => resolve();
				});
			}
		} catch {
			// ignore
		}
	}
	return evicted.length;
}

async function saveChartsToIdb(records,epoch=chartEpoch) {
	if (!records || !records.length) return;
	await enforceChartCacheCap();
	try {
		const db = await openChartIdb();
		if (!db || epoch!==chartEpoch) return;
		await new Promise((resolve) => {
			const tx = db.transaction(CHART_IDB_STORE, "readwrite");
			const store = tx.objectStore(CHART_IDB_STORE);
			for (const rec of records) {
				if (chartCache.has(rec.bid)) store.put(rec);
			}
			tx.oncomplete = () => resolve();
			tx.onerror = () => resolve();
			tx.onabort = () => resolve();
		});
	} catch {
		// ignore quota/idb error
	}
}

async function clearChartCacheIdb() {
	stopChartTasks();
	chartCache.clear();
	chartMetaIdx.clear();
	scoutCaches=new WeakMap();
	chartCacheBytes = 0;
	chartCacheVersion++;
	try { localStorage.removeItem(CHART_CACHE_KEY); } catch { /* ignore */ }
	try {
		const db = await openChartIdb();
		if (db) {
			await new Promise((resolve) => {
				const tx = db.transaction(CHART_IDB_STORE, "readwrite");
				tx.objectStore(CHART_IDB_STORE).clear();
				tx.oncomplete = () => resolve();
				tx.onerror = () => resolve();
				tx.onabort = () => resolve();
			});
		}
	} catch {
		// ignore
	}
}

function loadChartCache() {
	// Migrate legacy localStorage cache synchronously if present, then hydrate dedicated IndexedDB async
	try {
		const raw = localStorage.getItem(CHART_CACHE_KEY);
		if (raw) {
			const obj = JSON.parse(raw);
			const migrated = [];
			for (const [k, v] of Object.entries(obj)) {
				if (v && typeof v === "object" && Array.isArray(v.slices)) {
					const bid = Number(k);
					const bytes = putChartInMemory(bid, v);
					migrated.push({ bid, bytes, ts: Date.now(), data: v });
				}
			}
			if (migrated.length) saveChartsToIdb(migrated);
			localStorage.removeItem(CHART_CACHE_KEY);
		}
	} catch {
		// ignore
	}
}

async function loadChartCacheFromIdb(){
 const epoch=chartEpoch;
 let loaded=0;
 try{
  const db=await openChartIdb();
  if(!db)return 0;
  let last;
  while(epoch===chartEpoch){
   const rows=await new Promise(resolve=>{
    const tx=db.transaction(CHART_IDB_STORE,'readonly');
    const req=tx.objectStore(CHART_IDB_STORE).getAll(last===undefined?undefined:IDBKeyRange.lowerBound(last,true),32);
    req.onsuccess=()=>resolve(req.result||[]);
    tx.onabort=req.onerror=()=>resolve([]);
   });
   if(epoch!==chartEpoch)return 0;
   for(const rec of rows){
    if(rec?.bid&&Array.isArray(rec.data?.slices)&&!chartCache.get(rec.bid)?.tails){
     putChartInMemory(rec.bid,rec.data,Number(rec.bytes||0),Number(rec.ts||0));loaded++;
    }
   }
   if(rows.length<32)break;
   last=rows.at(-1).bid;await sleep(1);
  }
  if(epoch!==chartEpoch)return 0;
  await enforceChartCacheCap();
  if(loaded)chartCacheVersion++;
 }catch{}
 return loaded;
}

function saveChartCache() {
	// No-op legacy shim (writes now stream directly to dedicated IndexedDB via saveChartsToIdb)
}

function* chartSteps(osuText) {
	if (!osuText || typeof osuText !== "string") return null;
	let hp = 8, od = 8, keys = 7;
	let section = "";
	const objs = [];
	const svPoints = [], timingData=[];
	const lines = osuText.split(/\r?\n/);
	for (let i = 0; i < lines.length; i++) {
		if ((i & 511) === 0) yield;
		const line = lines[i].trim();
		if (!line || line.startsWith("//")) continue;
		if (line.startsWith("[")) { section = line; continue; }
		if (section === "[Difficulty]") {
			const idx = line.indexOf(":");
			if (idx < 0) continue;
			const k = line.slice(0, idx).trim();
			const v = Number(line.slice(idx + 1).trim());
			if (k === "HPDrainRate" && Number.isFinite(v)) hp = v;
			else if (k === "OverallDifficulty" && Number.isFinite(v)) od = v;
			else if (k === "CircleSize" && Number.isFinite(v)) keys = Math.max(1, Math.round(v));
		} else if (section === "[TimingPoints]") {
			const p = line.split(",");
			if (p.length >= 2) {
				const t = Number(p[0]);
				const bl = Number(p[1]);
				const uninh = p.length >= 7 ? Number(p[6]) : (bl > 0 ? 1 : 0);
				if (Number.isFinite(t) && Number.isFinite(bl) && (uninh ? bl>0 : bl<0)) timingData.push([t,bl,Number(p[2])||4,Number(p[7])&8]);
				if (uninh === 0 && bl < 0) {
					svPoints.push({ t, sv: clamp(-100 / bl, 0.1, 10) });
				}
			}
		} else if (section === "[HitObjects]") {
			const p = line.split(",");
			if (p.length >= 5) {
				const x = Number(p[0]);
				const t = Number(p[2]);
				const type = Number(p[3]);
				const col = clamp(Math.floor((x * keys) / 512), 0, keys - 1);
				const isHold = (type & 128) !== 0;
				let endT = t;
				if (isHold && p[5]) {
					const et = Number(p[5].split(":")[0]);
					if (et > t) endT = et;
				}
				objs.push({ col, t, endT, isHold });
			}
		}
	}
	if (!objs.length || keys!==7 || objs.some(x=>!Number.isFinite(x.t)||!Number.isFinite(x.col))) return null;
	yield;
	objs.sort((a, b) => a.t - b.t || a.col - b.col);
	const startMs = objs[0].t;
	let endMs = startMs;
	for (const o of objs) if (o.endT > endMs) endMs = o.endT;
	const durSec = Math.max(1, (endMs - startMs) / 1000);
	if(!Number.isFinite(durSec)||durSec>86400) return null;
	const heads=Uint32Array.from(objs,o=>Math.round(o.t-startMs)*16+o.col+(o.isHold?8:0));

	const binCount = Math.max(1, Math.ceil((endMs - startMs) / 500) + 1);
	const binNotes = new Uint16Array(binCount);
	const binJacks = new Uint16Array(binCount);
	const binHolds = new Uint8Array(binCount);
	const binColMax = new Uint16Array(binCount);
	const binColTmp = new Uint16Array(binCount * keys);
	const lastColT = new Float64Array(keys).fill(-1e9);

	let jackCount = 0, lnCount = 0, chord3Plus = 0, chord4Plus = 0;
	const chordMap = new Map();
	const holdEvents = []; // Exact sweep-line events for true simultaneous LN holds (<= keys!)

	let serial=0;
	for (const o of objs) {
		if ((serial++ & 1023) === 0) yield;
		const b = clamp(Math.floor((o.t - startMs) / 500), 0, binCount - 1);
		binNotes[b]++;
		const ck = b*keys+o.col;
		const cv = ++binColTmp[ck];
		if (cv > binColMax[b]) binColMax[b] = cv;

		if (o.isHold) {
			lnCount++;
			holdEvents.push([o.t, 1]);
			holdEvents.push([o.endT, -1]);
		}
		const dt = o.t - lastColT[o.col];
		if (dt > 15 && dt <= 185) {
			jackCount++;
			binJacks[b]++;
		}
		lastColT[o.col] = o.t;

		const b20 = Math.round(o.t / 20);
		chordMap.set(b20, (chordMap.get(b20) || 0) + 1);
	}
	// Exact millisecond sweep-line for true concurrent LN holds (populates ALL interior 500ms bins!)
	yield;
	holdEvents.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
	let curHold = 0, prevHb = -1;
	for (const [evT, delta] of holdEvents) {
		if ((serial++ & 1023) === 0) yield;
		const hb = clamp(Math.floor((evT - startMs) / 500), 0, binCount - 1);
		if (curHold > 0 && prevHb >= 0 && hb > prevHb) {
			for (let b = prevHb; b <= hb; b++) {
				if (curHold > binHolds[b]) binHolds[b] = curHold;
			}
		}
		curHold = clamp(curHold + delta, 0, keys);
		if (curHold > 0 && curHold > binHolds[hb]) binHolds[hb] = curHold;
		prevHb = hb;
	}
	for (const cnt of chordMap.values()) {
		if (cnt >= 3) chord3Plus += cnt;
		if (cnt >= 4) chord4Plus += cnt;
	}

	const nps1s = [];
	let peakNps1s = 0, peakNpsAtSec = 0, peakJack1s = 0, peakColNps = 0, maxSimulHold = 0;
	for (let i = 0; i < binCount; i++) {
		if ((i & 2047) === 0) yield;
		const n1 = binNotes[i] + (i + 1 < binCount ? binNotes[i + 1] : 0);
		const j1 = binJacks[i] + (i + 1 < binCount ? binJacks[i + 1] : 0);
		const c1 = binColMax[i] + (i + 1 < binCount ? binColMax[i + 1] : 0);
		nps1s.push(n1);
		if (n1 > peakNps1s) { peakNps1s = n1; peakNpsAtSec = Math.round((startMs + i * 500) / 1000); }
		if (j1 > peakJack1s) peakJack1s = j1;
		if (c1 > peakColNps) peakColNps = c1;
		if (binHolds[i] > maxSimulHold) maxSimulHold = binHolds[i];
	}
	nps1s.sort((a, b) => a - b);
	const p95Nps = nps1s[Math.min(nps1s.length - 1, Math.floor(nps1s.length * 0.95))] || 0;

	// Compact 2-second time slices: [notesIn2s, jacksIn2s, maxConcurrentHoldsIn2s, maxSingleColIn2s]
	const sliceCnt = Math.max(1, Math.ceil((endMs - startMs) / 2000));
	const slices = [];
	for (let s = 0; s < sliceCnt; s++) {
		if ((s & 2047) === 0) yield;
		const b0 = s * 4;
		let n = 0, jk = 0, hd = 0, cm = 0;
		for (let k = 0; k < 4 && b0 + k < binCount; k++) {
			n += binNotes[b0 + k];
			jk += binJacks[b0 + k];
			if (binHolds[b0 + k] > hd) hd = binHolds[b0 + k];
			cm += binColMax[b0 + k];
		}
		slices.push([n, jk, hd, cm]);
	}

	let svJumps = 0;
	for (let i = 1; i < svPoints.length; i++) {
		const ratio = Math.max(svPoints[i].sv / svPoints[i - 1].sv, svPoints[i - 1].sv / svPoints[i].sv);
		if (ratio >= 1.5) svJumps++;
	}

	return {
		hp: +hp.toFixed(1),
		od: +od.toFixed(1),
		keys,
		totalObjs: objs.length, heads, fullHP:hp,fullOD:od,firstTime:startMs,timingData,
		tails:Uint32Array.from(objs,o=>Math.max(0,Math.round(o.endT-o.t))),
		durSec:Math.max(1,endMs/1000),strainSec:Math.max(1,objs.at(-1).endT/1000),
		avgNps: +(objs.length / durSec).toFixed(1),
		p95Nps,
		peakNps1s,
		peakNpsAtSec,
		peakColNps,
		jackRatio: +(jackCount / objs.length).toFixed(3),
		peakJack1s,
		chord3Pct: +(chord3Plus / objs.length).toFixed(2),
		chord4Pct: +(chord4Plus / objs.length).toFixed(2),
		lnRatio: +(lnCount / objs.length).toFixed(2),
		maxSimulHold,
		svJumps,
		slices,
	};
}

// One worker and one in-flight disk read. Text is sent as data and never interpolated
// into the worker script. The build embeds only this add-on's own parser.
const chartParserScript="function clamp(v, lo, hi) {\n\tif (!Number.isFinite(v)) return lo;\n\treturn v < lo ? lo : v > hi ? hi : v;\n}\nfunction* chartSteps(osuText) {\n\tif (!osuText || typeof osuText !== \"string\") return null;\n\tlet hp = 8, od = 8, keys = 7;\n\tlet section = \"\";\n\tconst objs = [];\n\tconst svPoints = [], timingData=[];\n\tconst lines = osuText.split(/\\r?\\n/);\n\tfor (let i = 0; i < lines.length; i++) {\n\t\tif ((i & 511) === 0) yield;\n\t\tconst line = lines[i].trim();\n\t\tif (!line || line.startsWith(\"//\")) continue;\n\t\tif (line.startsWith(\"[\")) { section = line; continue; }\n\t\tif (section === \"[Difficulty]\") {\n\t\t\tconst idx = line.indexOf(\":\");\n\t\t\tif (idx < 0) continue;\n\t\t\tconst k = line.slice(0, idx).trim();\n\t\t\tconst v = Number(line.slice(idx + 1).trim());\n\t\t\tif (k === \"HPDrainRate\" && Number.isFinite(v)) hp = v;\n\t\t\telse if (k === \"OverallDifficulty\" && Number.isFinite(v)) od = v;\n\t\t\telse if (k === \"CircleSize\" && Number.isFinite(v)) keys = Math.max(1, Math.round(v));\n\t\t} else if (section === \"[TimingPoints]\") {\n\t\t\tconst p = line.split(\",\");\n\t\t\tif (p.length >= 2) {\n\t\t\t\tconst t = Number(p[0]);\n\t\t\t\tconst bl = Number(p[1]);\n\t\t\t\tconst uninh = p.length >= 7 ? Number(p[6]) : (bl > 0 ? 1 : 0);\n\t\t\t\tif (Number.isFinite(t) && Number.isFinite(bl) && (uninh ? bl>0 : bl<0)) timingData.push([t,bl,Number(p[2])||4,Number(p[7])&8]);\n\t\t\t\tif (uninh === 0 && bl < 0) {\n\t\t\t\t\tsvPoints.push({ t, sv: clamp(-100 / bl, 0.1, 10) });\n\t\t\t\t}\n\t\t\t}\n\t\t} else if (section === \"[HitObjects]\") {\n\t\t\tconst p = line.split(\",\");\n\t\t\tif (p.length >= 5) {\n\t\t\t\tconst x = Number(p[0]);\n\t\t\t\tconst t = Number(p[2]);\n\t\t\t\tconst type = Number(p[3]);\n\t\t\t\tconst col = clamp(Math.floor((x * keys) / 512), 0, keys - 1);\n\t\t\t\tconst isHold = (type & 128) !== 0;\n\t\t\t\tlet endT = t;\n\t\t\t\tif (isHold && p[5]) {\n\t\t\t\t\tconst et = Number(p[5].split(\":\")[0]);\n\t\t\t\t\tif (et > t) endT = et;\n\t\t\t\t}\n\t\t\t\tobjs.push({ col, t, endT, isHold });\n\t\t\t}\n\t\t}\n\t}\n\tif (!objs.length || keys!==7 || objs.some(x=>!Number.isFinite(x.t)||!Number.isFinite(x.col))) return null;\n\tyield;\n\tobjs.sort((a, b) => a.t - b.t || a.col - b.col);\n\tconst startMs = objs[0].t;\n\tlet endMs = startMs;\n\tfor (const o of objs) if (o.endT > endMs) endMs = o.endT;\n\tconst durSec = Math.max(1, (endMs - startMs) / 1000);\n\tif(!Number.isFinite(durSec)||durSec>86400) return null;\n\tconst heads=Uint32Array.from(objs,o=>Math.round(o.t-startMs)*16+o.col+(o.isHold?8:0));\n\n\tconst binCount = Math.max(1, Math.ceil((endMs - startMs) / 500) + 1);\n\tconst binNotes = new Uint16Array(binCount);\n\tconst binJacks = new Uint16Array(binCount);\n\tconst binHolds = new Uint8Array(binCount);\n\tconst binColMax = new Uint16Array(binCount);\n\tconst binColTmp = new Uint16Array(binCount * keys);\n\tconst lastColT = new Float64Array(keys).fill(-1e9);\n\n\tlet jackCount = 0, lnCount = 0, chord3Plus = 0, chord4Plus = 0;\n\tconst chordMap = new Map();\n\tconst holdEvents = []; // Exact sweep-line events for true simultaneous LN holds (<= keys!)\n\n\tlet serial=0;\n\tfor (const o of objs) {\n\t\tif ((serial++ & 1023) === 0) yield;\n\t\tconst b = clamp(Math.floor((o.t - startMs) / 500), 0, binCount - 1);\n\t\tbinNotes[b]++;\n\t\tconst ck = b*keys+o.col;\n\t\tconst cv = ++binColTmp[ck];\n\t\tif (cv > binColMax[b]) binColMax[b] = cv;\n\n\t\tif (o.isHold) {\n\t\t\tlnCount++;\n\t\t\tholdEvents.push([o.t, 1]);\n\t\t\tholdEvents.push([o.endT, -1]);\n\t\t}\n\t\tconst dt = o.t - lastColT[o.col];\n\t\tif (dt > 15 && dt <= 185) {\n\t\t\tjackCount++;\n\t\t\tbinJacks[b]++;\n\t\t}\n\t\tlastColT[o.col] = o.t;\n\n\t\tconst b20 = Math.round(o.t / 20);\n\t\tchordMap.set(b20, (chordMap.get(b20) || 0) + 1);\n\t}\n\t// Exact millisecond sweep-line for true concurrent LN holds (populates ALL interior 500ms bins!)\n\tyield;\n\tholdEvents.sort((a, b) => a[0] - b[0] || a[1] - b[1]);\n\tlet curHold = 0, prevHb = -1;\n\tfor (const [evT, delta] of holdEvents) {\n\t\tif ((serial++ & 1023) === 0) yield;\n\t\tconst hb = clamp(Math.floor((evT - startMs) / 500), 0, binCount - 1);\n\t\tif (curHold > 0 && prevHb >= 0 && hb > prevHb) {\n\t\t\tfor (let b = prevHb; b <= hb; b++) {\n\t\t\t\tif (curHold > binHolds[b]) binHolds[b] = curHold;\n\t\t\t}\n\t\t}\n\t\tcurHold = clamp(curHold + delta, 0, keys);\n\t\tif (curHold > 0 && curHold > binHolds[hb]) binHolds[hb] = curHold;\n\t\tprevHb = hb;\n\t}\n\tfor (const cnt of chordMap.values()) {\n\t\tif (cnt >= 3) chord3Plus += cnt;\n\t\tif (cnt >= 4) chord4Plus += cnt;\n\t}\n\n\tconst nps1s = [];\n\tlet peakNps1s = 0, peakNpsAtSec = 0, peakJack1s = 0, peakColNps = 0, maxSimulHold = 0;\n\tfor (let i = 0; i < binCount; i++) {\n\t\tif ((i & 2047) === 0) yield;\n\t\tconst n1 = binNotes[i] + (i + 1 < binCount ? binNotes[i + 1] : 0);\n\t\tconst j1 = binJacks[i] + (i + 1 < binCount ? binJacks[i + 1] : 0);\n\t\tconst c1 = binColMax[i] + (i + 1 < binCount ? binColMax[i + 1] : 0);\n\t\tnps1s.push(n1);\n\t\tif (n1 > peakNps1s) { peakNps1s = n1; peakNpsAtSec = Math.round((startMs + i * 500) / 1000); }\n\t\tif (j1 > peakJack1s) peakJack1s = j1;\n\t\tif (c1 > peakColNps) peakColNps = c1;\n\t\tif (binHolds[i] > maxSimulHold) maxSimulHold = binHolds[i];\n\t}\n\tnps1s.sort((a, b) => a - b);\n\tconst p95Nps = nps1s[Math.min(nps1s.length - 1, Math.floor(nps1s.length * 0.95))] || 0;\n\n\t// Compact 2-second time slices: [notesIn2s, jacksIn2s, maxConcurrentHoldsIn2s, maxSingleColIn2s]\n\tconst sliceCnt = Math.max(1, Math.ceil((endMs - startMs) / 2000));\n\tconst slices = [];\n\tfor (let s = 0; s < sliceCnt; s++) {\n\t\tif ((s & 2047) === 0) yield;\n\t\tconst b0 = s * 4;\n\t\tlet n = 0, jk = 0, hd = 0, cm = 0;\n\t\tfor (let k = 0; k < 4 && b0 + k < binCount; k++) {\n\t\t\tn += binNotes[b0 + k];\n\t\t\tjk += binJacks[b0 + k];\n\t\t\tif (binHolds[b0 + k] > hd) hd = binHolds[b0 + k];\n\t\t\tcm += binColMax[b0 + k];\n\t\t}\n\t\tslices.push([n, jk, hd, cm]);\n\t}\n\n\tlet svJumps = 0;\n\tfor (let i = 1; i < svPoints.length; i++) {\n\t\tconst ratio = Math.max(svPoints[i].sv / svPoints[i - 1].sv, svPoints[i - 1].sv / svPoints[i].sv);\n\t\tif (ratio >= 1.5) svJumps++;\n\t}\n\n\treturn {\n\t\thp: +hp.toFixed(1),\n\t\tod: +od.toFixed(1),\n\t\tkeys,\n\t\ttotalObjs: objs.length, heads, fullHP:hp,fullOD:od,firstTime:startMs,timingData,\n\t\ttails:Uint32Array.from(objs,o=>Math.max(0,Math.round(o.endT-o.t))),\n\t\tdurSec:Math.max(1,endMs/1000),strainSec:Math.max(1,objs.at(-1).endT/1000),\n\t\tavgNps: +(objs.length / durSec).toFixed(1),\n\t\tp95Nps,\n\t\tpeakNps1s,\n\t\tpeakNpsAtSec,\n\t\tpeakColNps,\n\t\tjackRatio: +(jackCount / objs.length).toFixed(3),\n\t\tpeakJack1s,\n\t\tchord3Pct: +(chord3Plus / objs.length).toFixed(2),\n\t\tchord4Pct: +(chord4Plus / objs.length).toFixed(2),\n\t\tlnRatio: +(lnCount / objs.length).toFixed(2),\n\t\tmaxSimulHold,\n\t\tsvJumps,\n\t\tslices,\n\t};\n}\n\n\nself.onmessage=({data})=>{\n try{\n  const text=typeof data==='string'?data:new TextDecoder().decode(data instanceof Uint8Array?data:new Uint8Array(data));\n  const it=chartSteps(text);let r;do{r=it.next()}while(!r.done);\n  const c=r.value;\n  self.postMessage(c,c?[c.heads.buffer,c.tails.buffer]:[]);\n }catch{self.postMessage(null)}\n};";
let chartWorker=null,workerBlocked=false,workerFailCount=0,workerIdleTimer=null,workerCancel=null;
let chartReadChain=Promise.resolve(),chartEpoch=0,backgroundEpoch=0,liveEndsAt=0;
const chartReads=new Map();
function stopChartWorker(){
 clearTimeout(workerIdleTimer);
 workerCancel?.();
 chartWorker?.terminate();chartWorker=null;
}
function stopChartTasks(){
 chartEpoch++;backgroundEpoch++;chartBuildAborted=true;chartBuildRunning=false;
 stopChartWorker();chartReads.clear();
 chartReadChain=Promise.resolve();
}
function chartWorkerRead(buf){
 if(workerBlocked||typeof Worker!=='function')return null;
 try{
  clearTimeout(workerIdleTimer);
  if(!chartWorker){
   const url=URL.createObjectURL(new Blob([chartParserScript],{type:'text/javascript'}));
   try{chartWorker=new Worker(url,{name:'SkillPilot 7K parser'})}finally{URL.revokeObjectURL(url)}
  }
  const w=chartWorker;
  return new Promise(resolve=>{
   const timer=setTimeout(()=>fail(null,true),12000);
   function end(x){
    clearTimeout(timer);w.onmessage=w.onerror=w.onmessageerror=null;workerCancel=null;
    resolve(x);
   }
   function fail(e,isTimeout=false){
    e?.preventDefault?.();
    if(!isTimeout || ++workerFailCount>=3) workerBlocked=true;
    w.terminate();chartWorker=null;
    end(undefined);
   }
   workerCancel=()=>end(null);
   w.onmessage=e=>{
    workerFailCount=0;
    end(e.data);
    workerIdleTimer=setTimeout(stopChartWorker,5000);
   };
   w.onerror=w.onmessageerror=e=>fail(e,false);
   // Do not detach bytes owned by the game or its web library.
   try{w.postMessage(buf)}catch{fail(null,false)}
  });
 }catch{workerBlocked=true;stopChartWorker();return null}
}
function parseOsuChartPhysics(text){
 const it=chartSteps(text);
 let r;do{r=it.next()}while(!r.done);
 return r.value;
}
async function parseLocalFile(buf,epoch){
 const response=chartWorkerRead(buf);
 if(response){
  const result=await response;
  if(result!==undefined)return result;
 }
 // Hosts without workers use the same parser, releasing the UI thread between slices.
 if(epoch!==chartEpoch)return null;
 const text=typeof buf==='string'?buf:new TextDecoder().decode(buf instanceof Uint8Array?buf:new Uint8Array(buf));
 const it=chartSteps(text);
 let until=performance.now()+3;
 for(;;){
  const step=it.next();if(step.done)return step.value;
  if(performance.now()>=until){
   await sleep(1);
   if(epoch!==chartEpoch)return null;
   until=performance.now()+3;
  }
 }
}
function readChartOnce(lib,bid,epoch){
 if(epoch!==chartEpoch||chartCache.get(bid)?.tails)return Promise.resolve(null);
 if(chartReads.has(bid))return chartReads.get(bid);
 const run=async()=>{
  const m=metaCache.get(bid);
  if(epoch!==chartEpoch||!m?.folder||!m?.osuFile||chartCache.get(bid)?.tails)return null;
  const buf=await lib.read('maps',m.folder,m.osuFile);
  if(!buf||epoch!==chartEpoch)return null;
  const data=await parseLocalFile(buf,epoch);
  if(!data||epoch!==chartEpoch||metaCache.get(bid)!==m||chartCache.get(bid)?.tails)return null;
  const bytes=putChartInMemory(bid,data);
  return {bid,bytes,ts:Date.now(),data};
 };
 const job=chartReadChain.then(run).catch(()=>null).finally(()=>{
  if(chartReads.get(bid)===job)chartReads.delete(bid);
 });
 chartReadChain=job;chartReads.set(bid,job);
 return job;
}
async function fillCharts(lib,ids,epoch,valid=()=>true,background=false){
 const records=[];let loaded=0;
 for(const bid of ids){
  if(epoch!==chartEpoch||!valid())break;
  if(chartCache.get(bid)?.tails)continue;
  const shared=chartReads.has(bid);
  const rec=await readChartOnce(lib,bid,epoch);
  if(epoch!==chartEpoch)return 0;
  if(rec){
   loaded++;
   if(!shared)records.push(rec);
  }
  if(records.length>=8){await saveChartsToIdb(records.splice(0),epoch)}
  if(background)await sleep(Date.now()<liveEndsAt?28:6);
  else if(!chartWorker||loaded%4===0)await sleep(1);
 }
 if(records.length&&epoch===chartEpoch)await saveChartsToIdb(records,epoch);
 if(epoch!==chartEpoch)return 0;
 if(loaded)chartCacheVersion++;
 return loaded;
}
async function ensureChartsLoaded(bids){
 const lib=localMapLibrary();
 if(typeof lib?.read!=='function')return 0;
 const ids=[...new Set((bids||[]).map(Number))].filter(id=>id>0&&!chartCache.get(id)?.tails);
 return fillCharts(lib,ids.slice(0,80),chartEpoch);
}
async function runBackgroundChartBuild(targetKeys=7,{onBatch,onDone}={}){
 if(chartBuildRunning)return 0;
 const lib=localMapLibrary();
 if(typeof lib?.read!=='function')return 0;
 const epoch=chartEpoch,run=++backgroundEpoch;
 const valid=()=>epoch===chartEpoch&&run===backgroundEpoch&&!chartBuildAborted;
 chartBuildRunning=true;chartBuildAborted=false;
 let total=0;
 try{
  const todo=[],legacy=[];
  let checked=0;
  for(const [bid,m] of metaCache){
   if(++checked%512===0){await sleep(1);if(!valid())return total}
   if(!m?.folder||!m.osuFile||(m.keys&&m.keys!==targetKeys)||chartCache.get(bid)?.tails)continue;
   (chartCache.has(bid)?legacy:todo).push(bid);
  }
  const ids=legacy.concat(todo),cap=Math.max(16,ACTIVE_CACHE_CAP_MB)*1024*1024;
  for(let i=0;i<ids.length&&valid();){
   if(globalThis.document?.hidden){await sleep(300);continue}
   if(chartCacheBytes>=cap*.96&&i>=legacy.length)break;
   const stop=Math.min(ids.length,i+8,i<legacy.length?legacy.length:Infinity);
   const n=await fillCharts(lib,ids.slice(i,stop),epoch,valid,true);
   total+=n;i=stop;
   if(n&&valid())onBatch?.(total,ids.length);
  }
 }finally{
  if(epoch===chartEpoch){chartBuildRunning=false;onDone?.(total)}
 }
 return total;
}


// Self-calibrate physical speed/jack/col ceilings from the player's own cleanly-passed .osu charts!
// Count rapid repetitions within each finger, not across all seven keys.
// A 7-lane chord jack is seven simultaneous single-finger actions.
const jackByRate=new WeakMap();
function laneJacks(c,rate){
	if(!c?.heads?.length || !c.slices?.length)return null;
	let cache=jackByRate.get(c);
	if(!cache)jackByRate.set(c,cache=new Map());
	if(cache.has(rate))return cache.get(rate);
	const n=c.slices.length,win=new Uint16Array(n*7),burst=new Uint16Array(n),bins=new Uint16Array(n);
	const lanes=Array.from({length:7},()=>[]),read=Array(7).fill(0);
	let peak=0,count=0;
	for(const packed of c.heads){
		const k=packed&7,t=packed>>>4;
		if(k>6)continue;
		const times=lanes[k],last=times.at(-1);
		times.push(t);
		while(read[k]<times.length && times[read[k]]<=t-1000*rate)read[k]++;
		const bin=Math.min(n-1,Math.floor((t-(c.heads[0]>>>4))/2000));
		const hits=times.length-read[k];
		if(hits>burst[bin])burst[bin]=hits;
		if(hits>peak)peak=hits;
		if(last!=null && t-last>15*rate && t-last<=185*rate){
			count++;
			bins[bin]=Math.max(bins[bin],++win[bin*7+k]);
		}
	}
	const v={peak,burst,bins,ratio:count/c.heads.length};
	cache.set(rate,v);
	return v;
}
function queueConflict(saved,active){
	if(!saved?.entries?.length || !active?.entries?.length)return false;
	const keys=new Set(saved.entries.map(e=>sampleKey(e.bid,e.rate,e.mods)));
	return !active.entries.some(e=>keys.has(sampleKey(e.bid,e.rate,e.mods)));
}

async function refreshCapsForCharts(state,valid){
 // Prepare costly lane calculations in small slices. The final percentile pass reuses them.
 let deadline=performance.now()+3;
 for(const [key,st] of state.comboPassStats||[]){
  if(performance.now()>=deadline){await sleep(1);if(!valid())return;deadline=performance.now()+3}
  if(st.count<2||st.pass/st.count<.85||st.accSum/st.count<93)continue;
  const [id,rate]=key.split('|'),c=chartCache.get(+id);
  if(c)laneJacks(c,Number(rate)||1);
 }
 if(valid())return calibratePhysicalCaps(state);
}
function calibratePhysicalCaps(passStats) {
	const pNps = [], pJack = [], pCol = [];
	const comboMap = passStats?.comboPassStats;
	if (comboMap) {
		for (const [ck, st] of comboMap.entries()) {
			if (st.count < 2 || st.pass / st.count < 0.85) continue;
			const avgAcc = st.accSum / st.count;
			if (avgAcc < 93) continue;
			const [bidStr, rateStr] = ck.split("|");
			const ch = chartCache.get(Number(bidStr));
			if (!ch) continue;
			const r = Number(rateStr) || 1;
			pNps.push(ch.peakNps1s * r);
			const lane=laneJacks(ch,r);
			if(lane)pJack.push(lane.peak);
			pCol.push(ch.peakColNps * r);
		}
	}
	const pct = (arr, q) => {
		if (arr.length < 4) return 0;
		arr.sort((a, b) => a - b);
		return arr[Math.min(arr.length - 1, Math.floor(arr.length * q))];
	};
	return {
		empPeakNps: pct(pNps, 0.90),
		empPeakJack: pct(pJack, 0.90),
		empPeakCol: pct(pCol, 0.90),
	};
}

// Calibrated Time-Series HP-Bar & Pattern-Strain Simulator (exact sweep-line LN holds + self-calibrated ceilings + scoring-CF1ndKTv HP)
function simulateChartPass(chart, rate, modsStr, charSkills, empCaps = null, trialCount = 15) {
	if (!chart || !Array.isArray(chart.slices) || !chart.slices.length) return null;
	const r = clamp(Number(rate || 1), 0.5, 2.0);
	const m = String(modsStr || "").toUpperCase();
	const isHR = m.includes("HR");
	const isEZ = m.includes("EZ");
	const isNF = m.includes("NF");
	const effHP = isHR ? Math.min(10, chart.hp * 1.4) : isEZ ? chart.hp * 0.5 : chart.hp;
	const effOD = isHR ? Math.min(10, chart.od * 1.4) : isEZ ? chart.od * 0.5 : chart.od;

	const sk = charSkills || {};
	const lvl = (k, fb = 65) => spNumSkillLv(sk[k], fb);
	const sSpeed = lvl("speed", 70);
	const sStam = lvl("stamina", 70);
	const sJack = lvl("jacks", lvl("jackspeed", 65));
	const sLn = lvl("ln", lvl("release", 65));
	const sIndep = lvl("independence", lvl("coordination", 65));
	const sTech = lvl("technical", lvl("reading", 65));
	const sAcc = lvl("accuracy", 75);
	const sSv = lvl("sv", lvl("speedjam", 60));

	// Formula ceilings (fallback) overridden by empirical self-calibration when >=4 cleanly-passed .osu charts exist!
	const keyScale = chart.keys >= 7 ? 1.38 : 1.0;
	const fSpeedCap = (4.5 + 25 * Math.min(1, sSpeed / 100) + Math.max(0, sSpeed - 100) * 1.6) * keyScale;
	const fStamColCap = 1.8 + 6.4 * Math.min(1, sStam / 100) + Math.max(0, sStam - 100) * 0.45;
	// Realistic 7K single-column jack cap (~12.3/s at Lv.100 7K) — prevents 11-15/s jack walls from hiding behind low SR!
	const fJackCap = (2.8 + 8.2 * Math.min(1, sJack / 100) + Math.max(0, sJack - 100) * 0.45) * (chart.keys >= 7 ? 1.12 : 1.0);
	const speedCapNps = empCaps?.empPeakNps > 0 ? Math.min(empCaps.empPeakNps * 1.02,fSpeedCap*1.1) : fSpeedCap;
	const stamCapColNps = empCaps?.empPeakCol > 0 ? Math.min(empCaps.empPeakCol * 1.04,fStamColCap*1.1) : fStamColCap;
	const jackCapPerSec = empCaps?.empPeakJack > 0 ? Math.min(empCaps.empPeakJack * 1.02, fJackCap * 1.32) : fJackCap;

	// True simultaneous hold capacity + LN-density compound ceiling (LN + Independence + Tech)
	const holdCap = Math.min(chart.keys, 2.4 + 3.4 * Math.min(1, (sLn * 0.55 + sIndep * 0.45) / 100));
	const lnEffSkill = sLn * 0.55 + sIndep * 0.30 + sTech * 0.15;
	const lnNpsCap = (5.2 + 12.8 * Math.min(1, lnEffSkill / 100) + Math.max(0, lnEffSkill - 100) * 0.50) * (chart.keys >= 7 ? 1.16 : 1.0);
	const lnRatioAmp = chart.lnRatio >= 0.22 ? clamp((chart.lnRatio - 0.18) / 0.30, 0, 1.35) : 0;
	const chordCap = 0.50 + 0.30 * Math.min(1, sTech / 100);
	const svPenalty = chart.svJumps > 4 ? Math.max(0, (Math.min(30, chart.svJumps) / 30) * (1 - Math.min(1, sSv / 120)) * 0.12) : 0;
	const lane=laneJacks(chart,r);
	const burstJackEff = lane?.peak ?? (Number(chart.peakColNps || 0) * r);
	const burstJackExcess = Math.max(0, (burstJackEff - jackCapPerSec * 0.80) / Math.max(2.5, jackCapPerSec * 0.32));
	const effDurSec = (chart.slices.length * 2) / r;
	const marathonFactor = effDurSec > 210 ? clamp((effDurSec - 210) / 180, 0, 1.0) * clamp(1.18 - sStam / 115, 0.12, 1.0) : 0;

	// Calibrated HP formula matching scoring-CF1ndKTv.js
	const missHpLoss = (effHP + 1) * 0.75;
	const baseHitHeal = Math.max(0.06, 0.52 - effHP * 0.05);
	const hpMult = clamp(1.02 + (chart.avgNps * r) * 0.012, 1.02, 1.45);
	const hitHpGain = baseHitHeal * hpMult;
	const odFactor = clamp((effOD - 8.0) * 0.035, -0.10, 0.16) + (r < 0.72 ? (0.72 - r) * 0.06 : 0);

	const sliceDurSec = 2 / r;
	const nSlices = chart.slices.length;

	const TRIALS = Math.max(3, Number(trialCount) || 15);
	const midTrial = Math.floor(TRIALS / 2);
	let passTrials = 0;
	let minHpSum = 0;
	let worstSliceIdx = 0;
	let worstHpEver = 100;
	let totalMissMean = 0;
	let peakStressType = "全段平稳";
	let peakStressVal = 0;

	for (let tr = 0; tr < TRIALS; tr++) {
		// Stochastic run variance: 0.78x (lucky/flow run) .. 1.24x (choke/bad-RNG run)
		const rngMult = 0.78 + (tr / Math.max(1, TRIALS - 1)) * 0.46;
		let hp = 100;
		let minHp = 100;
		let staminaFatigue = 0;
		let failed = false;
		let trialMisses = 0;

		for (let i = 0; i < nSlices; i++) {
			const [n2, jk2, hd, cm2] = chart.slices[i];
			const sliceNps = (n2 / 2) * r;
			const sliceJack = ((lane?.bins[i] ?? Math.min(cm2,jk2)) / 2) * r;
			const sliceColNps = (cm2 / 2) * r;

			// 1. Speed burst overload (only kicks in above 88% of calibrated cap)
			const spOver = Math.max(0, (sliceNps - speedCapNps * 0.88) / Math.max(6, speedCapNps * 0.35));
			// 2. Stamina cumulative fatigue (sustained per-column density + marathon slow-recovery drain on 4:00+ maps)
			const stamThresh = stamCapColNps * (marathonFactor > 0.25 ? 0.78 : 0.92);
			const stOver = Math.max(0, (sliceColNps - stamThresh) / Math.max(1.8, stamCapColNps * 0.35));
			const recovRate = 0.15 * (1 - marathonFactor * 0.45);
			staminaFatigue = stOver > 0
				? clamp(staminaFatigue + stOver * (0.12 + marathonFactor * 0.06) * sliceDurSec, 0, 1.65)
				: Math.max(marathonFactor * (i / Math.max(1, nSlices)) * 0.22, staminaFatigue - recovRate * sliceDurSec);
			// 3. Jack overload (2s sustained jack + 1s burst jack floor so 11-15/s jack walls are never diluted away!)
			const jkSustained = Math.max(0, (sliceJack - jackCapPerSec * 0.72) / Math.max(2.5, jackCapPerSec * 0.34));
			const peakHere=lane ? Math.max(0,(lane.burst[i]-jackCapPerSec*.8)/Math.max(2.5,jackCapPerSec*.32)) : burstJackExcess;
			const jkBurst = sliceJack >= jackCapPerSec*.48 ? peakHere*.65 : 0;
			const jkOver = Math.max(jkSustained, jkBurst);
			// 4. LN overload: simultaneous holds + high-LN% density compound + LN-shield jack clash
			const lnHoldOver = hd >= 3 ? Math.max(0, (hd - holdCap * 0.84) / Math.max(1.2, holdCap * 0.40)) * (0.45 + chart.lnRatio * 0.65) : 0;
			const lnDenseOver = lnRatioAmp > 0
				? Math.max(0, (sliceNps * (1 + lnRatioAmp * 0.42) - lnNpsCap * 0.76) / Math.max(4.0, lnNpsCap * 0.30)) * (0.55 + lnRatioAmp * 0.55)
				: 0;
			const lnJackClash = (lnRatioAmp > 0.15 && (sliceJack >= 4.2 || burstJackEff >= 9.0))
				? lnRatioAmp * Math.max(0, (Math.max(sliceJack, burstJackEff * 0.68) - jackCapPerSec * 0.50) / Math.max(2.4, jackCapPerSec * 0.32)) * 0.78
				: 0;
			const lnOver = lnHoldOver + lnDenseOver + lnJackClash;
			// 5. Dense multi-key chord overload
			const chOver = chart.chord3Pct > chordCap ? (chart.chord3Pct - chordCap) * (sliceNps / Math.max(14, speedCapNps)) * 0.75 : 0;

			if (tr === midTrial) {
				const candidates = [
					[spOver, `峰值 ${(chart.peakNps1s * r).toFixed(1)} NPS 爆发`],
					[staminaFatigue * 0.85, marathonFactor > 0.25 ? `长曲耐力持续过载 (${fmtTime(Math.round(effDurSec))})` : `耐力持续过载`],
					[jkOver, `高密度纵连 (${burstJackEff.toFixed(0)}/s)`],
					[lnOver, lnJackClash > 0.25 ? `LN+纵连复合 (${Math.round(chart.lnRatio * 100)}% LN)` : lnDenseOver > lnHoldOver ? `高密LN物量 (${Math.round(chart.lnRatio * 100)}% LN)` : `同时多押LN (${chart.maxSimulHold}押)`],
					[chOver, `多键叠键 (3K+ ${Math.round(chart.chord3Pct * 100)}%)`],
				];
				for (const [val, lbl] of candidates) {
					if (val > peakStressVal) { peakStressVal = val; peakStressType = lbl; }
				}
			}

			const stress = (spOver * 0.95 + staminaFatigue * 0.62 + jkOver * 0.94 + lnOver * 0.86 + chOver * 0.55 + svPenalty) * rngMult;
			let missProb = 0.002 + Math.max(0, 1.05 - sAcc / 105) * 0.006;
			if (stress > 0.30) {
				missProb += Math.pow(stress - 0.30, 1.85) * (0.042 + Math.max(0, odFactor) * 0.10);
			}
			missProb = clamp(missProb, 0, 0.55);

			const expMiss = n2 * missProb;
			const expHits = Math.max(0, n2 - expMiss);
			trialMisses += expMiss;

			hp = clamp(hp - expMiss * missHpLoss + expHits * hitHpGain, 0, 100);
			if (hp < minHp) {
				minHp = hp;
				if (hp < worstHpEver) {
					worstHpEver = hp;
					worstSliceIdx = i;
				}
			}
			if (hp <= 0.1 && !isNF) {
				failed = true;
				minHp = 0;
				break;
			}
		}
		if (!failed) passTrials++;
		minHpSum += minHp;
		totalMissMean += trialMisses;
	}

	const avgMinHp = Math.round(minHpSum / TRIALS);
	const avgMiss = totalMissMean / TRIALS;
	const dangerSec = Math.round((worstSliceIdx * 2) / r);
	let passPct = isNF ? 100 : Math.round((passTrials / TRIALS) * 100);
	if (!isNF) {
		if (passTrials === TRIALS) {
			passPct = avgMinHp >= 72 ? 98 : avgMinHp >= 48 ? 94 : avgMinHp >= 25 ? 90 : 86;
		} else {
			passPct = Math.min(passPct, avgMinHp < 20 ? 82 : 85);
		}
	}
	const hardFailMod = m.includes("JT") || m.includes("PF") || m.includes("SD");
	if (m.includes("JT")) passPct = 5;
	else if (m.includes("PF")) passPct = avgMiss < 0.2 ? 35 : 8;
	else if (m.includes("SD")) passPct = clamp(Math.round(Math.exp(-avgMiss) * 100), 5, 92);

	const status = passPct >= 88 ? "pass" : passPct >= 65 ? "risk" : passPct >= 35 ? "fluke" : "fail";
	const verdict = (isNF && !hardFailMod)
		? "NF 保底必过"
		: status === "pass"
			? "预计可过"
			: status === "risk"
				? "偏危/不稳定"
				: status === "fluke"
					? "偶发混过 (多数难过)"
					: "高危易炸";

	const peakEffNps = (chart.peakNps1s * r).toFixed(1);
	const reason = avgMinHp < 95
		? `最低血 ${avgMinHp}% @ ${fmtTime(dangerSec)} · 峰${peakEffNps}NPS · HP${effHP.toFixed(1)} · ${peakStressVal > 0.28 ? peakStressType : "轻度掉血"}`
		: `全程满血 (${avgMinHp}%) · 峰${peakEffNps}NPS · 纵连${Math.round((lane?.ratio??chart.jackRatio) * 100)}% · 3K+${Math.round(chart.chord3Pct * 100)}% · HP${effHP.toFixed(1)}`;

	return {
		status,
		verdict,
		passRatePct: passPct,
		minHp: avgMinHp,
		dangerSec,
		worstHp:worstHpEver, avgMiss: +avgMiss.toFixed(1),
		peakEffNps: Number(peakEffNps),
		effHP: +effHP.toFixed(1),
		effOD: +effOD.toFixed(1),
		bottleneck: peakStressVal > 0.28 ? peakStressType : "无明显短板",
		reason,
	};
}

function loadLocalMetaCache() {
	try {
		const raw = localStorage.getItem(CACHE_KEY);
		if (raw) {
			const obj = JSON.parse(raw);
			for (const [k, v] of Object.entries(obj)) {
				if (v && typeof v === "object") metaCache.set(Number(k), v);
			}
		}
	} catch {
		// ignore
	}
	try {
		const kRaw = localStorage.getItem(KNOWN_MAPS_KEY);
		if (kRaw) knownLibraryIds = new Set(JSON.parse(kRaw).map(Number));
	} catch {
		// ignore
	}
}

function saveLocalMetaCache() {
	try {
		const obj = {};
		let count = 0;
		for (const [k, v] of metaCache.entries()) {
			obj[k] = v;
			if (++count >= 4000) break;
		}
		localStorage.setItem(CACHE_KEY, JSON.stringify(obj));
	} catch {
		// ignore
	}
}

function saveKnownIds() {
	if (!knownLibraryIds) return;
	try {
		localStorage.setItem(KNOWN_MAPS_KEY, JSON.stringify([...knownLibraryIds]));
	} catch {
		// ignore
	}
}

// ─── Unified 6D Physics-Aware Passability & Final Accuracy Engine ───────────
function calcEffSr(sr, rate = 1, mods = "") {
	const base = Number(sr || 0);
	if (base <= 0) return 0;
	const r = clamp(Number(rate || 1), 0.5, 2.0);
	const m = String(mods || "").toUpperCase();
	const modMult = m.includes("HR") ? 1.08 : m.includes("EZ") ? 0.82 : 1.0;
	return base * Math.pow(r, 0.85) * modMult;
}

function buildFeatureVec({ sr, dur, bpm, objects, lnRatio, rate, mods }) {
	const r = clamp(Number(rate || 1), 0.5, 2.0);
	const m = String(mods || "").toUpperCase();
	const d = Math.max(15, normalizeDurSec(dur) || 150);
	const objs = Number(objects || 0);
	const effSr = calcEffSr(sr, r, m);
	const effNps = objs > 0 ? (objs / d) * r : (effSr > 0 ? effSr * 2.1 : 0);
	const effBpm = clamp(Number(bpm || 160) * r, 40, 420);
	const effDur = clamp(d / r, 15, 600);
	const hr = m.includes("HR") ? 1 : m.includes("EZ") ? -1 : 0;
	return { effSr, effNps, lnRatio: clamp(Number(lnRatio || 0), 0, 1), effBpm, effDur, hr };
}

function accToGrade(acc) {
	if (acc == null || !Number.isFinite(acc)) return "";
	if (acc >= 100) return "SS";
	if (acc >= 95) return "S";
	if (acc >= 90) return "A";
	if (acc >= 80) return "B";
	if (acc >= 70) return "C";
	return "D";
}

function predictPassAndAcc6D(feat, modsStr, passStats) {
	const { effSr } = feat; let neighbors=[];
	const m = String(modsStr || "").toUpperCase();
	if (!effSr || effSr <= 0) {
		return { status: "unknown", verdict: "暂无星数", reason: "未获取到谱面物理特征", passRatePct: null, predAcc: null, accStd: null };
	}

	const { featureSamples = [], safeSr = 0, limitSr = 0 } = passStats || {};
	let passProb = null;
	let predAcc = null;
	let accStd = null;
	let estMiss = null;
	let matchNote = "";

	if (featureSamples.length >= 6) {
		// Zero-sort O(N) bounded top-16 neighbor tracker (avoids allocating & sorting 1,500 objects per rate!)
		const top = [];
		let minW = 1e-4;
		for (let idx = 0; idx < featureSamples.length; idx++) {
			const s = featureSamples[idx];
			const dSr = (s.effSr - feat.effSr) / 0.65;
			if (dSr > 3.2 || dSr < -3.2) continue; // exp(-2.4 * 10.24 / 2) < 5e-6
			const dNps = (s.effNps - feat.effNps) / 2.8;
			const dLn = (s.lnRatio - feat.lnRatio) / 0.22;
			const dBpm = (s.effBpm - feat.effBpm) / 55;
			const dDur = (s.effDur - feat.effDur) / 140;
			const dHr = (s.hr - feat.hr) / 0.7;
			const d2 = dSr * dSr * 2.4 + dNps * dNps * 1.8 + dLn * dLn * 1.8 + dBpm * dBpm * 0.5 + dDur * dDur * 0.4 + dHr * dHr * 1.4;
			const w = Math.exp(-d2 / 2) * (s.recencyWeight || 1);
			if (w <= minW) continue;
			let pos = top.length;
			if (pos < 16) {
				top.push(null);
			} else {
				pos = 15;
			}
			while (pos > 0 && top[pos - 1].w < w) {
				top[pos] = top[pos - 1];
				pos--;
			}
			top[pos] = { s, w, d2 };
			if (top.length === 16) minW = top[15].w;
		}
		const wSum = top.reduce((a, x) => a + x.w, 0);
		const closeCnt = top.filter((x) => x.d2 <= 6.5).length;

		if (wSum > 0.08 && closeCnt >= 3) {
			passProb = top.reduce((a, x) => a + x.w * (x.s.passed ? 1 : 0), 0) / wSum;
			const accItems = top.filter((x) => x.s.acc > 0);
			const awSum = accItems.reduce((a, x) => a + x.w, 0);
			if (awSum > 0) {
				predAcc = accItems.reduce((a, x) => a + x.w * x.s.acc, 0) / awSum;
				const variance = accItems.reduce((a, x) => a + x.w * Math.pow(x.s.acc - predAcc, 2), 0) / awSum;
				accStd = clamp(Math.sqrt(variance), 0.3, 4.5);
				estMiss = accItems.reduce((a, x) => a + x.w * (x.s.miss || 0), 0) / awSum;
			}
			neighbors=top.filter(x=>x.d2<=6.5);
			const passedNear = top.filter((x) => x.s.passed).length;
			matchNote = `6D物理匹配 ${passedNear}/${top.length} 过 · ${feat.effNps.toFixed(1)} NPS · LN ${Math.round(feat.lnRatio * 100)}%`;
		}
	}

	// Fallback if target is far outside all historical feature neighborhoods
	if (passProb === null) {
		const sLine = safeSr > 0 ? safeSr : 4.5;
		const lLine = Math.max(limitSr, sLine * 1.12);
		if (effSr <= sLine) {
			const margin = (sLine - effSr) / Math.max(1, sLine);
			passProb = clamp(0.86 + margin * 0.13, 0.86, 0.99);
			predAcc = clamp(94.5 + margin * 4.5 - (feat.hr > 0 ? 1.0 : 0), 88, 99.2);
			accStd = 1.6;
			matchNote = `等效 ★${effSr.toFixed(2)} ≤ 稳过线 ★${sLine.toFixed(2)}`;
		} else if (effSr <= lLine) {
			const ratio = (effSr - sLine) / Math.max(0.1, lLine - sLine);
			passProb = clamp(0.80 - ratio * 0.30, 0.50, 0.80);
			predAcc = clamp(93.5 - ratio * 4.5 - (feat.hr > 0 ? 1.2 : 0), 82, 95);
			accStd = 2.2;
			matchNote = `等效 ★${effSr.toFixed(2)} 处于边界 (★${sLine.toFixed(2)}~★${lLine.toFixed(2)})`;
		} else {
			const over = (effSr - lLine) / Math.max(0.5, lLine);
			passProb = clamp(0.40 - over * 0.55, 0.05, 0.40);
			predAcc = clamp(88.0 - over * 14.0, 62, 88);
			accStd = 3.0;
			matchNote = `等效 ★${effSr.toFixed(2)} > 上限 ★${lLine.toFixed(2)}`;
		}
	}

	// Strict mod rules matching game's scoring-CF1ndKTv.js (worstAllowed: SD=BAD, PF=PERFECT, JT=MARVELOUS)
	if (m.includes("NF")) {
		return { status: "pass", verdict: "NF 保底必过", reason: `No Fail · ${matchNote}`, passRatePct: 100, predAcc, accStd };
	}
	if (m.includes("JT") && (predAcc == null || predAcc < 99.95)) {
		return { status: "fail", verdict: "JT 极易 Fail", reason: `Just Timing 容错极低 · ${matchNote}`, passRatePct: 5, predAcc, accStd };
	}
	if (m.includes("PF") && (predAcc == null || predAcc < 99.6)) {
		return { status: "fail", verdict: "PF 极易 Fail", reason: `Perfect 任何 200 即炸 · ${matchNote}`, passRatePct: 8, predAcc, accStd };
	}
	if (m.includes("SD") && estMiss != null && estMiss >= 0.8) {
		const sdProb = clamp(Math.round(Math.exp(-estMiss) * 100), 5, 65);
		return {
			status: sdProb >= 55 ? "risk" : "fail",
			verdict: sdProb >= 55 ? "SD 有断连风险" : "SD 高危易 Fail",
			reason: `Sudden Death (预计 ~${estMiss.toFixed(1)} miss) · ${matchNote}`,
			passRatePct: sdProb,
			predAcc,
			accStd,
		};
	}

	const pct = Math.round(passProb * 100);
	if (passProb >= 0.85) {
		return { status: "pass", verdict: "推算可过", neighbors, reason: matchNote, passRatePct: pct, predAcc, accStd };
	}
	if (passProb >= 0.55) {
		return { status: "risk", verdict: "临界风险", reason: matchNote, passRatePct: pct, predAcc, accStd };
	}
	return { status: "fail", verdict: "推算易 Fail", reason: matchNote, passRatePct: pct, predAcc, accStd };
}

function lengthMultiplier(effSec) {
	if (effSec <= 120) return 1.0;
	if (effSec >= 300) return 3.0;
	return +(1 + 2 * Math.pow((effSec - 120) / 180, 1.8)).toFixed(2);
}

// Skill-aware safe initial rate recommender for brand-new 7K maps (respects unlocked Speed rateBounds & fast=true 5-rate probe!)
function recommendNewMapRate(mapInfo, passStats, { fast = false, rateBounds = null, exploring=false } = {}) {
	const steps=passStats?.steps ?? rateBounds?.steps ?? speedSteps(passStats?.skillDetails?.speed);
	rateBounds ??= {restricted:true,minRate:legalRate(.5,steps),maxRate:legalRate(1.5,steps)};
	const history=passStats?.mapRateHistory?.get(+mapInfo.bid)||[];
 const bans=frontBans(passStats?.characterId);
	const played=new Set(history.map(x=>x.rate));
	const clean=history.filter(x=>!normalizeMods(x.mods));
	const wins=clean.filter(x=>x.passed && x.acc>=94);
	const anchor=wins.reduce((r,x)=>Math.max(r,x.rate),0);
	const fail=clean.filter(x=>!x.passed && !wins.some(y=>y.at>x.at && y.rate>=x.rate));
	const samples=scoutSamples(passStats);
	const stats={...passStats,featureSamples:samples};
	const d = normalizeDurSec(mapInfo.dur) || 150;
	const baseSr = Number(mapInfo.sr || 0);
	const chart = mapInfo.bid ? chartCache.get(Number(mapInfo.bid)) : null;
	const lnRatio = Number(chart?.lnRatio ?? mapInfo.lnRatio ?? 0);
	const isLnHeavy = lnRatio >= 0.35;
	const charSkills = passStats?.charSkills || null;
	const empCaps = passStats?.empCaps || null;
	const safeAnchor = Number(passStats?.safeSr || 0);
	const minR = rateBounds?.restricted ? rateBounds.minRate : 0.50;
	const maxR = rateBounds?.restricted ? rateBounds.maxRate : 1.50;
	let rates;
	if (fast) {
		const rCenter = (safeAnchor > 0 && baseSr > 0)
			? clamp(Math.round(Math.pow((safeAnchor * 0.90) / baseSr, 1 / 0.85) * 20) / 20, minR, maxR)
			: clamp(1.0, minR, maxR);
		const rSet = new Set();
		for (const cand of [rCenter - 0.15, rCenter - 0.05, rCenter, rCenter + 0.05, rCenter + 0.15, 1.0,minR,...(anchor?[anchor-.05,anchor+.05,anchor+.10]:[])]) {
			rSet.add(Math.round(clamp(cand, minR, maxR) * 20) / 20);
		}
		rates = [...rSet].sort((a, b) => a - b);
	} else {
		rates = [];
		for (let r = minR; r <= maxR + 0.001; r += 0.05) rates.push(Math.round(r * 100) / 100);
		if (!rates.length) rates.push(1.0);
	}
	const simTrials = fast ? 5 : 15;

	let best = null;
	let bestScore = -1e9;

	for (const rate of rates) {
		if(!chart?.heads?.length || !chart.slices?.length || chart.keys!==7 || !charSkills || !(safeAnchor>0) || samples.length<6) break;
		if(rate!==legalRate(rate,steps)||frontBanned(bans,+mapInfo.bid,rate,"")||frontWall(passStats,+mapInfo.bid,rate,""))continue;
		if(exploring && (played.has(rate) || (played.size && (!anchor || Math.abs(rate-anchor)>.1001)))) continue;
		if(fail.some(x=>rate>=x.rate-.049) || (fail.length>=2 && !wins.length)) continue;
		const effSec = d / rate;
		const speed=Number(charSkills.speed);
		const theoretical=3+29*speedEase(Math.min(1,speed/100))+4*clamp(speed-100,0,100);
		if(!(speed>=0) || chart.avgNps*rate>theoretical*1.55 || chart.p95Nps*rate>theoretical*2.1)continue;
		const lenMult = lengthMultiplier(effSec);
		const feat = buildFeatureVec({
			sr: baseSr,
			dur: d,
			bpm: mapInfo.bpm,
			objects: chart?.totalObjs || mapInfo.objects,
			lnRatio,
			rate,
			mods: "",
		});
		let pred = baseSr > 0
			? predictPassAndAcc6D(feat, "", stats)
			: { status: "unknown", verdict: "暂无星数", reason: "缺少星数", passRatePct: 80, predAcc: null, accStd: null };

		if(feat.effSr>safeAnchor*(exploring?1.025:1) || pred.status!=="pass" || pred.passRatePct<88 ||
			!(pred.predAcc-pred.accStd>=91) || pred.neighbors.filter(x=>x.s.passed&&x.s.acc>=93).length<3) continue;
		// Upgrade with real .osu HP-bar & pattern-strain simulation when cached in SkillPilotChartCacheDB!
		let physSim = null;
		if (chart) {
			physSim = simulateChartPass(chart, rate, "", charSkills, empCaps, simTrials);
			if (physSim) {
				const simP = Number.isFinite(Number(physSim.passProb))
					? Number(physSim.passProb)
					: Number.isFinite(Number(physSim.passRatePct))
						? Number(physSim.passRatePct)
						: Number.isFinite(Number(physSim.minHp))
							? clamp(Math.round(Number(physSim.minHp) * 0.85 + (physSim.status === "pass" ? 18 : physSim.status === "risk" ? 4 : -18)), 8, 98)
							: (physSim.status === "pass" ? 90 : physSim.status === "risk" ? 64 : 26);
				const baseP = Number.isFinite(Number(pred.passRatePct)) ? Number(pred.passRatePct) : 75;
				// Physical reality ceiling: low-SR trap maps with extreme LN/Jack/Stamina demand can NEVER hide behind low SR!
				const blendedP=Math.min(simP,baseP);
				
				const status = (physSim.status === "fail" || blendedP < 48)
					? "fail"
					: (physSim.status === "fluke" || blendedP < 65)
						? "fluke"
						: (physSim.status === "risk" || blendedP < 82)
							? "risk"
							: "pass";
				const verdict = status === "pass" ? "预计可过" : status === "risk" ? "物理偏危" : status === "fluke" ? "偶发混过" : "物理高危";
				pred = {
					...pred,
					status,
					verdict,
					passRatePct: blendedP,
					reason: `${physSim.reason || pred.reason || ""} (Peak ${Math.round(chart.peakNps1s * rate)} NPS · HP${chart.hp})`.trim(),
				};
			}
		}

		if(pred.status!=="pass" || physSim?.status!=="pass" || !(physSim.worstHp>=20) || !(physSim.minHp>=48)) continue;
		const pProb = pred.passRatePct / 100;
		const accBonus = pred.predAcc != null ? clamp((pred.predAcc - 90) / 10, -0.5, 1.0) * 3 : 0;
		const safetyScore = pred.status === "pass" ? 100 : pred.status === "unknown" ? 60 : pred.status === "risk" ? 15 : -80;
		const overLongPenalty = effSec > 340 ? (effSec - 340) / 160 : 0;
		const extremeSpeedPenalty = rate > 1.25 ? (rate - 1.25) * 2.5 : 0;
		// Prevent absurd 0.50x slowdown recommendations on maps well within the player's safeSr comfort zone!
		const targetComfortSr = safeAnchor > 0 ? safeAnchor * 0.90 : 0;
		const underSrPenalty = (targetComfortSr > 0 && feat.effSr < targetComfortSr)
			? Math.pow(targetComfortSr - feat.effSr, 1.35) * 8.5
			: (safeAnchor <= 0 && rate < 0.85 ? (0.85 - rate) * 28 : 0);
		const overSlowPenalty = (rate < 0.80 && (safeAnchor <= 0 || baseSr <= safeAnchor * 1.05)) ? (0.80 - rate) * 32 : 0;
		const totalScore = safetyScore + (exploring && anchor ? (rate>anchor?4:0)-Math.abs(rate-anchor)*25 : 0) + lenMult * 10 * pProb + accBonus - overLongPenalty * 4 - extremeSpeedPenalty - underSrPenalty - overSlowPenalty;

		if (totalScore > bestScore) {
			bestScore = totalScore;
			best = { rate, effSec, lenMult, effSr: feat.effSr, pred, physSim };
		}
	}

	const picked = best || { rate: 1.0, effSec: Math.round(d), lenMult: lengthMultiplier(d), effSr: baseSr, pred: { status: "unknown", verdict: "待测", reason: "", passRatePct: null, predAcc: null, accStd: null }, physSim: null };
	const physicsTag = chart
		? `Peak ${Math.round(chart.peakNps1s * picked.rate)} NPS · 纵连 ${Math.round((laneJacks(chart,picked.rate)?.ratio??chart.jackRatio)*100)}% · LN ${Math.round(chart.lnRatio * 100)}% · HP${chart.hp}`
		: "";
	const hint = picked.pred.status === "fail"
		? "超当前实力 (建议先提技或开 NF)"
		: chart && chart.svJumps >= 6
			? "SV 变速向首测"
			: chart && (laneJacks(chart,picked.rate)?.ratio??chart.jackRatio) >= 0.22
				? "Jacks 纵连向首测"
				: isLnHeavy
					? "LN 长条向首测"
					: picked.effSr >= 6.0
						? "高星物理/技术首测"
						: picked.effSr >= 4.2
							? "中星全能首测"
							: "低星 Acc/Focus 降温首测";

	return {
		eligible:!!best,physSim:picked.physSim,idealRate: picked.rate,
		effSec: picked.effSec,
		lenMult: picked.lenMult,
		effSr: picked.effSr,
		pred: picked.pred,
		physicsTag,
		physModeled: Boolean(chart),
		hint,
	};
}

let scoutCaches = new WeakMap();

function buildUnplayedGemPool(data,maxPlayCap=5,exploring=false) {
	const prefs=scoutPrefs(data?.characterId);
	if (!data?.passStats) return { rawEntries: [], candidates: [], maxPlayCap };
	const ruleset = "mania7k";
	const targetKeys = 7;
	const skills = SKILLS_7K;
	const playedCounts = data.playedBidCounts || {};
	const focusEff = spGetFocusEffLevel(ruleset, data.skillDetails);
	const focusDrift = focusEff != null ? spFocusDriftModel(focusEff) : null;
	const safeSr = Number(data.passStats?.safeSr || 0);
	const rateBounds = spUnlockedRateBounds(data);
	const safeKey = Math.round(safeSr * 50);
	const empC = data.passStats?.empCaps || {};
	const banCnt = frontBans(data?.characterId).length;
	const capKey = `${Math.round(Number(empC.empPeakNps || 0) * 5)}|${Math.round(Number(empC.empPeakCol || 0) * 5)}|${Math.round(Number(empC.empPeakJack || 0) * 5)}|${banCnt}`;
	let gemMapEvalCache=scoutCaches.get(data.passStats);
	if(!gemMapEvalCache) scoutCaches.set(data.passStats,gemMapEvalCache=new Map());
	const rateKey = `${rateBounds.minRate}|${rateBounds.maxRate}`;

	const rawEntries = [];
	const candidates = [];

	for (const [bid, meta] of metaCache.entries()) {
		if (!meta || !meta.folder || !meta.osuFile || !(bid>0) || meta.status==="unranked") continue;
		if (meta.keys && meta.keys !== targetKeys) continue;
		const playCnt = Number(playedCounts[bid] || 0);
		const chart = chartCache.get(bid);
		rawEntries.push({ bid, playCnt, hasChart: Boolean(chart?.heads) });
		if (!chart || (!exploring && playCnt > maxPlayCap) || !rateBounds.known || excluded(prefs,bid)) continue;
		const cacheId=exploring?-bid:bid;

		const dur=chart.durSec||normalizeDurSec(meta.dur)||150;
		const sr = Number(meta.sr || 0);
		let rec;
		const hit = gemMapEvalCache.get(cacheId);
		if (hit && hit.chart === chart && hit.sr === sr && hit.dur === dur && hit.safeKey === safeKey && hit.capKey === capKey && hit.rateKey === rateKey) {
			rec = hit.rec;
		} else {
			rec = recommendNewMapRate({
				bid,
				dur,
				sr,
				lnRatio: Number(chart.lnRatio ?? meta.lnRatio ?? 0),
				objects: Number(chart.totalObjs ?? meta.objects ?? 0),
				bpm: Number(meta.bpm || 0),
			}, data.passStats, { fast: true, rateBounds,exploring });
			if (gemMapEvalCache.size > 4500) gemMapEvalCache.clear();
			gemMapEvalCache.set(cacheId, { chart, sr, dur, safeKey, capKey, rateKey, rec });
		}

		const passRatePct = Number(rec.pred?.passRatePct ?? 0);
		if (!rec.eligible) continue;

		const r = Number(rec.idealRate || 1);
		const effSec = Number(rec.effSec || dur);
		const lenMult = Number(rec.lenMult || 1);
		const p95 = Number(chart.p95Nps || 0) * r;
		const avgNps = Number(chart.avgNps || 0) * r;
		const peakNps = Number(chart.peakNps1s || 0) * r;
		const lane=laneJacks(chart,r);
		const peakJack = lane?.peak ?? (Number(chart.peakColNps || 0) * r);
		const peakCol = Number(chart.peakColNps || 0) * r;
		const lnRatio = Number(chart.lnRatio || 0);
		const maxHold = Number(chart.maxSimulHold || 0);
		const svJumps = Number(chart.svJumps || 0);
		const spikeRatio = peakNps / Math.max(1, p95);
		const smoothness = 1 / (1 + Math.max(0, spikeRatio - 1.22));
		const predAcc = Number(rec.pred?.predAcc ?? 94);
		const driftFit = focusDrift
			? (effSec <= focusDrift.driftHoldSec * 1.15 ? 16 : -clamp((effSec - focusDrift.driftHoldSec) / 14, 0, 18))
			: 6;

		const phys={
			ln:lnRatio ? Math.min(95,lnRatio*122+maxHold*7) : 0,
			jacks:Math.min(96,(lane?.ratio??chart.jackRatio)*180+peakJack*2.5+peakCol),
			speed:Math.min(90,p95*2.3+Math.max(0,peakNps-avgNps)*2.4)*(1-lnRatio*.52),
			stamina:Math.min(94,(avgNps*2.4+peakCol*2.5)*clamp(effSec/190,.5,1.5)*smoothness),
			independence:Math.min(90,maxHold*10+chart.chord3Pct*45+lnRatio*36),
			technical:Math.min(85,chart.chord3Pct*90+chart.chord4Pct*86+Math.max(0,spikeRatio-1)*30),
			accuracy:clamp((predAcc-90)*5.6,0,48)*smoothness,
			focus:clamp((effSec-(focusDrift?.driftHoldSec||100))*.24+18,6,75)*smoothness,
			sv:svJumps>=2?Math.min(97,svJumps*5+22):0,
			memory:playCnt>0&&svJumps>0 ? Math.min(84,svJumps*4+20) : 0
		};
		const {scores,medGains,support}=skillForecast(data,rec,phys);
		const order=skills.slice().sort((a,b)=>scores[b]-scores[a]);
		const bestSkill=order[0], margin=scores[bestSkill]-scores[order[1]];
		if(scores[bestSkill]<25 || (exploring && (margin<2 || support<3 || !(medGains[bestSkill]>0))))continue;

		const srBonus = safeSr > 0 && rec.effSr > 0
			? clamp(1 - Math.abs(rec.effSr / safeSr - 0.88) * 0.45, 0.72, 1.08)
			: 0.92;
		const multFactor = (0.64 + 0.36 * clamp(lenMult / 3, 0.33, 1)) * clamp((passRatePct - 62) / 36, 0.45, 1.06) * srBonus;

		const tags = [];
		if (lnRatio >= 0.35) tags.push(`LN ${Math.round(lnRatio * 100)}%`);
		if (svJumps >= 5) tags.push(`SV ${svJumps}跳`);
		if (peakJack >= 7) tags.push(`纵连 ${peakJack.toFixed(0)}/s`);
		if (p95 >= 16 && lnRatio < 0.35) tags.push(`P95 ${p95.toFixed(0)} NPS`);
		if (lenMult >= 2.2) tags.push(`${lenMult}x黄金长曲`);
		if (!tags.length) tags.push(rec.physicsTag || `均速 ${avgNps.toFixed(1)} NPS`);

		candidates.push({
			bid,
			title: meta.title || `Beatmap #${bid}`,
			version: meta.version || "",
			sr,
			dur,
			playCnt,
			idealRate: r,
			effSr: rec.effSr,
			effSec,
			lenMult,
			pred: rec.pred,
			passRatePct,
			scores,
			bestSkill,margin,support,medGains,
			multFactor,
			reasonTag: tags.slice(0, 3).join(" · "),
			physicsTag: rec.physicsTag,
		});
	}
	return { rawEntries, candidates, maxPlayCap };
}

function mineUnplayedGems({ data, pool = null, targetSkill = "all", maxPlays = 0, minPassPct = 85, limit = 40 } = {}) {
	if (!data) return { items: [], totalUnplayed: 0, totalModeled: 0 };
	const skills = SKILLS_7K;
	const cap = Math.max(5, Number(maxPlays || 0));
	const activePool = (pool && pool.maxPlayCap >= maxPlays) ? pool : buildUnplayedGemPool(data, cap);

	let totalUnplayed = 0;
	let totalModeled = 0;
	for (const e of activePool.rawEntries) {
		if (e.playCnt <= maxPlays) {
			totalUnplayed++;
			if (e.hasChart) totalModeled++;
		}
	}

	const items = [];
	for (const c of activePool.candidates) {
		if (c.playCnt > maxPlays || c.passRatePct < minPassPct) continue;
		if(targetSkill!=="all" && (c.bestSkill!==targetSkill || c.margin<2))continue;
		const pickedSkill=c.bestSkill;
		const aff = c.scores[pickedSkill] || 0;
		if (targetSkill !== "all" && aff < 28) continue;
		const gemScore = Math.round(clamp(aff * c.multFactor, 1, 99));
		items.push({
			bid: c.bid,
			title: c.title,
			version: c.version,
			sr: c.sr,
			dur: c.dur,
			playCnt: c.playCnt,
			idealRate: c.idealRate,
			effSr: c.effSr,
			effSec: c.effSec,
			lenMult: c.lenMult,
			pred: c.pred,
			passRatePct: c.passRatePct,
			bestSkill: pickedSkill,margin:c.margin,support:c.support,
			gemScore,
			reasonTag: c.reasonTag,
			physicsTag: c.physicsTag,
		});
	}

	items.sort((a, b) => (b.gemScore - a.gemScore) || (b.passRatePct - a.passRatePct) || (b.lenMult - a.lenMult));
	return {
		items: items.slice(0, Math.max(1, Number(limit || 40))),
		totalUnplayed,
		totalModeled,
	};
}

function buildSessionChartData(recentPlayLog = [], scope = "session", launchAt = SP_LAUNCH_AT, now = Date.now()) {
	const arr = Array.isArray(recentPlayLog) ? recentPlayLog : [];
	let filtered;
	if (scope === "session") {
		filtered = arr.filter((p) => Number(p.playedAt || 0) >= launchAt);
	} else if (scope === "h24") {
		filtered = arr.filter((p) => Number(p.playedAt || 0) >= now - DAY_MS);
	} else {
		filtered = arr.slice(-50);
	}
	const bars = filtered.slice(-60);
	let plays = filtered.length;
	let fails = 0;
	let totalXp = 0;
	let bestXp = 0;
	let accSum = 0;
	let accCnt = 0;
	const positiveXps = [];
	for (const p of filtered) {
		const xp = Math.max(0, Number(p.totalXp || 0));
		totalXp += xp;
		if (xp > bestXp) bestXp = xp;
		if (!p.passed) fails++;
		if (xp > 0) positiveXps.push(xp);
		if (Number(p.acc || 0) > 0) {
			accSum += Number(p.acc);
			accCnt++;
		}
	}
	let latestVsFirstPct = null;
	if (positiveXps.length >= 6) {
		const firstAvg = (positiveXps[0] + positiveXps[1] + positiveXps[2]) / 3;
		const lastAvg = (positiveXps[positiveXps.length - 1] + positiveXps[positiveXps.length - 2] + positiveXps[positiveXps.length - 3]) / 3;
		if (firstAvg > 0) latestVsFirstPct = Math.round(((lastAvg - firstAvg) / firstAvg) * 100);
	} else if (positiveXps.length >= 2 && positiveXps[0] > 0) {
		latestVsFirstPct = Math.round(((positiveXps[positiveXps.length - 1] - positiveXps[0]) / positiveXps[0]) * 100);
	}
	return {
		bars,
		plays,
		fails,
		totalXp,
		avgXp: plays > 0 ? totalXp / plays : 0,
		bestXp,
		avgAcc: accCnt > 0 ? accSum / accCnt : 0,
		latestVsFirstPct,
	};
}

function evaluateSentinelAlerts({ data, host, liveWarmup, prefs, seenMap = {}, now = Date.now(), cooldownMs = 4 * 3600 * 1000 } = {}) {
	if (!data || !prefs?.sentinelEnabled) return { alerts: [], nextSeen: seenMap };
	const ruleset = data.ruleset || "mania7k";
	const alerts = [];
	const isCooling = (fp) => {
		const prev = Number(seenMap?.[fp] || 0);
		return prev > 0 && (now - prev) < cooldownMs;
	};

	// 1. Consecutive Fail Streak (>= 3 trailing fails)
	if (prefs.sentinelFailStreak) {
		const log = Array.isArray(data.recentPlayLog) ? data.recentPlayLog : [];
		let streak = 0;
		for (let i = log.length - 1; i >= 0; i--) {
			if (!log[i].passed) streak++;
			else break;
		}
		if (streak >= 3) {
			const last = log[log.length - 1];
			const fp = `fail:${ruleset}:${last?.bid || 0}:${Math.floor(streak / 3)}`;
			if (!isCooling(fp)) {
				alerts.push({
					id: fp,
					kind: "failStreak",
					severity: "danger",
					badge: "连败熔断",
					title: `已连续 ${streak} 局未能通关`,
					detail: `最近翻车曲：${last?.title || "未知曲目"} (${Number(last?.rate || 1).toFixed(2)}x) · 建议立即体检当前歌单或下调倍速`,
					jumpTab: "passcheck",
					cta: "前往歌单体检",
				});
			}
		}
	}

	// 2. Fatigue Overheat Warning (>= 285m or bar >= 76%)
	if (prefs.sentinelFatigue) {
		const wu = liveWarmup?.live ? liveWarmup : data.warmup;
		const bar = Number(wu?.bar ?? 0);
		const rawMins = Number(wu?.minutes ?? 0);
		const mins = rawMins > 0 ? rawMins : (bar > 0 && data.warmProfile?.shape ? data.warmProfile.shape.minutesAtBar(bar) : 0);
		if (wu?.live && (mins >= 285 || bar >= 0.76)) {
			const fp = `fatigue:${ruleset}`;
			if (!isCooling(fp)) {
				const xpKept = Math.round(spXpKept(spFatigueOf(mins || 300)) * 100);
				alerts.push({
					id: fp,
					kind: "fatigue",
					severity: "warn",
					badge: "热身过热预警",
					title: mins >= SP_FATIGUE_FROM ? `已进入 Fatigue 疲劳区 (${Math.round(bar * 100)}%)` : `热身逼近疲劳红线 (${Math.round(mins)}m / 300m)`,
					detail: `当前物理技能 XP 保留率 ${xpKept}% · 建议穿插慢速或非物理降温图，将热身压回 40%–60% 黄金 Peak`,
					jumpTab: "planner",
					cta: "打开 Peak 编排",
				});
			}
		}
	}

	// 3. Smart Prestige Ready (only for skills recommended to prestige — never nags Acc/Focus/Tech "非冲榜可转"!)
	if (prefs.sentinelPrestige) {
		const genetics = (() => { try { return host?.state?.current?.()?.genetics || data.liveProfile?.genetics || null; } catch { return null; } })();
		const stSkMap = spReadLiveStateSkillsMap(host);
		for (const sk of data.skills || []) {
			const merged = spMergeFresherSkill(sk, data.liveProfile?.skills?.[sk], stSkMap.get(sk), data.skillDetails?.[sk] || {}) || data.skillDetails?.[sk] || {};
			const obj = {
				level: Number(merged.level || 0),
				xp: Number(merged.xp || 0),
				upgrades: Number(merged.upgrades || 0),
				prestige: Number(merged.prestige || 0),
				lifetimeXp: Number(merged.lifetimeXp || 0),
			};
			if (obj.level < spPrestigeReqLevel(obj.prestige)) continue;
			const adv = spPrestigeAdvice(sk, obj, { ruleset, immuneSet: data.immuneSet, genetics });
			if (adv && (adv.tag === "建议转生" || adv.tag === "按基因可转")) {
				const fp = `prestige:${ruleset}:${sk}:${obj.prestige}`;
				if (!isCooling(fp)) {
					const en = SKILL_SHORT[sk]?.[0] || sk;
					alerts.push({
						id: fp,
						kind: "prestige",
						severity: "ok",
						badge: "转生就绪",
						title: `${en} 已达 Lv.${obj.level}（${adv.tag}）`,
						detail: adv.tip,
						jumpTab: "skills",
						cta: "查看技能与基因",
					});
					break;
				}
			}
		}
	}

	// 4. Affordable High-ROI Gene
	if (prefs.sentinelGene) {
		const st = (() => { try { return host?.state?.current?.() || null; } catch { return null; } })();
		const genes = Array.isArray(st?.genes) ? st.genes : [];
		if (genes.length && st?.genetics) {
			const ranked = genes
				.map((g) => ({ g, gain: spCalcGeneGain(st.genetics, g) }))
				.filter((x) => x.gain)
				.sort((a, b) => b.gain.perClimaxx - a.gain.perClimaxx);
			const top = ranked[0];
			if (top) {
				const fp = `gene:${ruleset}:${top.g.id}:${top.g.tier}`;
				if (!isCooling(fp)) {
					alerts.push({
						id: fp,
						kind: "gene",
						severity: "ok",
						badge: "高 ROI 基因可购",
						title: `${top.g.name || top.g.id} T${top.g.tier} (${top.g.price} λ)`,
						detail: `预计提升 +${top.gain.xpPct.toFixed(2)}% XP（每 100λ +${(top.gain.perClimaxx * 10000).toFixed(2)}%）· 所属树 ${SKILL_LABELS[top.g.skill] || top.g.skill}`,
						jumpTab: "skills",
						cta: "查看基因顾问",
					});
				}
			}
		}
	}

	return { alerts, nextSeen: seenMap };
}

function estimateNewMapPreview(dur, sr) {
	const d = normalizeDurSec(dur) || 150;
	const idealRate = clamp(Math.round((d / 280) * 20) / 20, 0.5, 1.2);
	const effSec = Math.round(d / idealRate);
	const lenMult = lengthMultiplier(effSec);
	const hint = sr > 6.5 ? "高星物理/技术试打" : sr > 4.2 ? "中星 LN/全能试打" : "低星 Acc/Focus 降温试打";
	return { idealRate, effSec, lenMult, hint };
}

let lastLibScanAt = 0;

let pendingLibraryScan=null,desktopWatching=false,libraryRevision=0;
const modifiedCharts=new Map();
function flagLibraryChange(change){
 if(change?.kind!=='maps')return false;
 lastLibScanAt=0;libraryRevision++;
 if(change.name){
  const paths=modifiedCharts.get(change.name)||new Set();
  for(const file of change.changed||[])if(/\.osu$/i.test(file))paths.add(file);
  if(paths.size)modifiedCharts.set(change.name,paths);
 }
 return true;
}
async function invalidateChanged(ids){
 if(!ids.size)return;
 for(const id of ids){
  const before=chartMetaIdx.get(id);
  if(before)chartCacheBytes=Math.max(0,chartCacheBytes-before.bytes);
  chartCache.delete(id);chartMetaIdx.delete(id);
 }
 scoutCaches=new WeakMap();chartCacheVersion++;
 try{
  const db=await openChartIdb();
  if(!db)return;
  const tx=db.transaction(CHART_IDB_STORE,'readwrite'),store=tx.objectStore(CHART_IDB_STORE);
  for(const id of ids)store.delete(id);
  await new Promise(ok=>{tx.oncomplete=tx.onerror=tx.onabort=ok});
 }catch{}
}
function scanDesktopLibrary(targetKeys=7,force=false){
 if(pendingLibraryScan)return pendingLibraryScan;
 const task=readDesktopLibrary(targetKeys,force).finally(()=>{if(pendingLibraryScan===task)pendingLibraryScan=null});
 pendingLibraryScan=task;return task;
}
async function readDesktopLibrary(targetKeys = 7, force = false) {
	const lib=localMapLibrary();
	if (!lib?.list) return { added: [], totalMatching: 0 };
	if (!force && lastLibScanAt > 0 && (desktopWatching || (metaCache.size > 0 && Date.now() - lastLibScanAt < 60000))) {
		return { added: [], totalMatching: metaCache.size, cached: true };
	}
	try {
		const rev=libraryRevision,invalid=new Set();
  const entries = await lib.list("maps");
		if (!Array.isArray(entries)) return { added: [], totalMatching: 0 };
		lastLibScanAt = rev===libraryRevision?Date.now():0;
		const isFirstInit = knownLibraryIds === null;
		if (isFirstInit) knownLibraryIds = new Set();

		const addedNow = [],installed=new Set();
		let totalMatching = 0;
		let metaChanged = false;

		let scanned=0;
  for (const entry of entries) {
   if(++scanned%256===0)await sleep(1);
   const info = entry?.info;
			if (!info || !Array.isArray(info.versions)) continue;
			const artist = info.artist || "";
			const title = info.title || "";
			const fullTitle = artist ? `${artist} - ${title}` : title;
			for (const ver of info.versions) {
				const id=Number(ver.id);
				if(!(id>0)|| (ver.mode!=null && Number(ver.mode)!==3 && !String(ver.mode).includes("mania")))continue;
				installed.add(id);
				const dur = normalizeDurSec(ver.total_length ?? ver.hit_length ?? ver.length ?? ver.duration ?? info.total_length ?? 0);
				const keys = Math.round(Number(ver.keys ?? ver.cs ?? ver.circleSize ?? info.keys ?? 0));
				const sr = Number(ver.difficulty ?? ver.difficulty_rating ?? ver.stars ?? ver.sr ?? 0);
				const objs = Number(ver.objects || 0);
				const lnCnt = Number(ver.ln || 0);
				const lnRatio = objs > 0 ? clamp(lnCnt / objs, 0, 1) : 0;
				const bpm = Number(ver.bpm || 0);
				const rawStatus = String(ver.status ?? info.status ?? "").toLowerCase();
				const isLoved = Boolean(info.loved || ver.loved || rawStatus === "loved");
				const rec = {
					title: fullTitle || `Beatmap #${id}`,
					version: ver.version || "",
					dur: dur > 0 ? dur : 0,
					keys: keys > 0 ? keys : 0,
					sr: sr > 0 ? sr : 0,
					objects: objs > 0 ? objs : 0,
					bpm: bpm > 0 ? bpm : 0,
					lnRatio,
					loved: isLoved,
					status: rawStatus || (isLoved ? "loved" : ""),
					folder: entry.name || "",
					osuFile: ver.file || "",
				};
				const prev = metaCache.get(id);
				const edited=modifiedCharts.get(rec.folder)?.has(rec.osuFile)||
     (prev?.folder&&(prev.osuFile!==rec.osuFile||prev.objects!==rec.objects||prev.keys!==rec.keys));
    if(edited)invalid.add(id);
    if (edited || !prev || prev.folder!==rec.folder || prev.sr !== rec.sr || prev.dur !== rec.dur || prev.objects !== rec.objects || prev.osuFile !== rec.osuFile || Boolean(prev.loved) !== rec.loved || (prev.status || "") !== rec.status) {
					metaCache.set(id, rec);
					metaChanged = true;
				}

				const matchesKey = rec.keys === targetKeys || (rec.keys === 0 && targetKeys === 7);
				if (matchesKey) totalMatching++;

				if (!knownLibraryIds.has(id)) {
					knownLibraryIds.add(id);
					metaChanged = true;
					if (!isFirstInit && matchesKey) {
						const preview = estimateNewMapPreview(rec.dur || 150, rec.sr);
						addedNow.push({
							bid: id,
							title: rec.title,
							version: rec.version,
							dur: rec.dur || 150,
							sr: rec.sr,
							objects: rec.objects,
							bpm: rec.bpm,
							lnRatio: rec.lnRatio,
							detectedAt: Date.now(),
							...preview,
						});
					}
				}
			}
		}

		for(const [id,m] of metaCache)if(m.folder&&!installed.has(id)){
			metaCache.set(id,{...m,folder:"",osuFile:""});
			knownLibraryIds.delete(id);
			invalid.add(id);
			metaChanged=true;
		}
		if(rev===libraryRevision)modifiedCharts.clear();
  await invalidateChanged(invalid);
  if (metaChanged || isFirstInit) {
   chartCoverage=null;
   await sleep(1);
			saveLocalMetaCache();
			saveKnownIds();
		}
		if (addedNow.length) {
			const existingBids = new Set(newlyDetectedMaps.map((x) => x.bid));
			newlyDetectedMaps = [...addedNow.filter(m=>!existingBids.has(m.bid)).slice(-30).reverse(),...newlyDetectedMaps].slice(0,30);
		}
		return { added: addedNow, totalMatching, edited:invalid.size };
	} catch {
		return { added: [], totalMatching: 0 };
	}
}

async function fetchMissingMeta(host, beatmapIds) {
	const get = host?.api?.getBeatmap ?? host?.api?.beatmap;
	if (typeof get !== "function") return false;
	const missing = beatmapIds.filter((id) => !metaCache.has(id)).slice(0, 15);
	if (!missing.length) return false;
	let changed = false;
	for (const id of missing) {
		try {
			const bm = await get.call(host.api, id);
			if (bm) {
				const artist = bm.beatmapset?.artist || "";
				const title = bm.beatmapset?.title || "";
				const dur = normalizeDurSec(bm.total_length ?? bm.hit_length ?? 0);
				const keys = Math.round(Number(bm.cs ?? bm.keys ?? 0));
				const rawSt = String(bm.status ?? bm.beatmapset?.status ?? "").toLowerCase();
				const isLoved = Boolean(bm.loved || bm.beatmapset?.loved || rawSt === "loved");
				metaCache.set(id, {
					title: artist ? `${artist} - ${title}` : (title || `Beatmap #${id}`),
					version: bm.version || "",
					dur: dur > 0 ? dur : 0,
					keys: keys > 0 ? keys : 0,
					sr: Number(bm.difficulty_rating ?? 0),
					loved: isLoved,
					status: rawSt || (isLoved ? "loved" : ""),
				});
				changed = true;
			}
		} catch {
			// skip
		}
	}
	if (changed) saveLocalMetaCache();
	return changed;
}

// ─── Core Analyzer (7K Mania Exclusive · Live DB + Warm-up Snapshot + 24h Mindblock) ───
function detectRuleset() {
	return "mania7k";
}

function readLiveWarmup(host, liveProfile = null) {
	// Priority 1: Live authenticated host.api.me({ ruleset }) warmup.bar + fatigue.minutes
	const pw = liveProfile?.warmup;
	if (pw && typeof pw.bar === "number" && Number.isFinite(pw.bar)) {
		return {
			bar: clamp(pw.bar, 0, 1),
			fatigue: Number(pw.fatigue) || 0,
			minutes: Number(pw.minutes) || 0,
			level: Number(pw.level ?? 0),
			trend: 0,
			live: true,
		};
	}
	// Priority 2: host.state.current() fallback (in case exposed)
	try {
		const st = host?.state?.current?.();
		const play = st?.play;
		const res = st?.result;
		const bar = st?.warmup?.bar ?? play?.warmupBar ?? res?.warmupBar ?? (res?.warmup?.after !== undefined ? res.warmup.after : null);
		const fatigue = st?.fatigue?.level ?? play?.fatigue ?? res?.fatigue ?? 0;
		const minutes = st?.fatigue?.minutes ?? 0;
		const trend = play?.warmupTrend ?? res?.warmup?.trend ?? 0;
		if (typeof bar === "number" && Number.isFinite(bar)) {
			return { bar: clamp(bar, 0, 1), fatigue: Number(fatigue) || 0, minutes: Number(minutes) || 0, trend: Number(trend) || 0, live: true };
		}
	} catch {
		// fallback
	}
	return { bar: 0.50, fatigue: 0, minutes: 0, trend: 0, live: false };
}

// Read-only Live Play Status (3.10: server shownEnd uses lastNoteEnd to mask fail time — never infer pass/fail from endsAt!)
function predictLivePlay(host) {
	try {
		const play = host?.state?.current?.()?.play;
		if (!play || !play.beatmapId || typeof play.startedAt !== "number" || typeof play.endsAt !== "number") {
			return null;
		}
		const bid = Number(play.beatmapId);
		const rate = Number(play.rate || 1);
		const plannedSec = Math.max(0, (play.endsAt - play.startedAt) / 1000);
		const elapsedSec = Math.max(0, (Date.now() - play.startedAt) / 1000);
		const meta = metaCache.get(bid);
		const origDur = normalizeDurSec(meta?.dur || 0) || Number(estDurCache.get(bid) || 0);
		const fullSec = origDur > 0 ? origDur / rate : plannedSec;
		const title = meta?.title || play.title || `Beatmap #${bid}`;
		const version = meta?.version || "";
		const pct = plannedSec > 1 ? clamp(Math.round((elapsedSec / plannedSec) * 100), 0, 100) : 0;
		return {
			bid, title, version, rate, mods: Array.isArray(play.mods) ? play.mods.join(",") : String(play.mods || ""),
			plannedSec, fullSec,
			status: "playing",
			pct,
			label: `进行中 (${fmtTime(plannedSec)})`,
		};
	} catch {
		return null;
	}
}

function rowMatchesRuleset(ruleset, bid, gains) {
	const meta = metaCache.get(bid);
	if (meta?.keys === 4 || meta?.keys === 7) {
		if (ruleset === "mania7k" && meta.keys !== 7) return false;
		if (ruleset === "mania4k" && meta.keys !== 4) return false;
	}
	const keys = Object.keys(gains || {});
	if (ruleset === "mania7k" && keys.some((k) => ONLY_4K_KEYS.has(k))) return false;
	if (ruleset === "mania4k" && keys.some((k) => ONLY_7K_KEYS.has(k))) return false;
	return true;
}

async function analyzeDatabase(host, offlineWindow = null, { forceProfile = false, profile = null } = {}) {
	const ruleset = "mania7k";
	const targetKeys = 7;
	await scanDesktopLibrary(targetKeys);

	let liveProfile = profile || await fetchCharacterFullSnapshot(host, 0, ruleset, forceProfile).catch(() => null);
	if (!liveProfile) { charApiCache.payload = null; charApiCache.at = 0; }
	let characterId = Number(liveProfile?.characterId || 0);
	let characterName = liveProfile?.name || "";
	const charSkills = {};
	const skillDetails = {};
	let localGenetics;
	try {
		if (!characterId) {
			const [guest] = await selectSql("SELECT id FROM character WHERE local = 1 ORDER BY current DESC, generation DESC LIMIT 1");
			characterId = Number(guest?.id || 0);
			if (!characterId) {
				const [recent] = await selectSql("SELECT characterId FROM score WHERE characterId > 0 ORDER BY playedAt DESC LIMIT 1");
				characterId = Number(recent?.characterId || 0);
			}
		}
		const chars = await selectSql("SELECT id, name, overallLevel FROM character").catch(() => []);
		const found = chars.find((c) => Number(c.id) === characterId)
			|| chars.find((c) => Number(c.id) > 0)
			|| chars[0];
		if (found) {
			if (!characterId) characterId = Number(found.id) || 0;
			characterName ||= found.name || `Character #${characterId}`;
		}
		// Read real character skill levels, XP, prestige, upgrades & overdrive for both .osu simulation and Skills/Genes ETA tab!
		if (characterId) {
			const skRows = await selectSql("SELECT * FROM character_mania7k WHERE characterId = ? LIMIT 1", [characterId]).catch(() => []);
			if (skRows.length) {
				const row = skRows[0];
				try { localGenetics = JSON.parse(row.geneticsJson || "null"); } catch { /* optional */ }
				for (const sk of SKILLS_7K) {
					const baseL = Number(row[`${sk}Level`] ?? row[sk] ?? 0);
					const prest = Number(row[`${sk}Prestige`] || 0);
					const xpCur = Number(row[`${sk}XP`] ?? row[`${sk}Xp`] ?? 0);
					const totXp = Number(row[`${sk}TotalXp`] || 0);
					const lifeXp = Number(row[`${sk}LifetimeXp`] || totXp || 0);
					const upg = Number(row[`${sk}Upgrades`] || 0);
					const ovd = Number(row[`${sk}Overdrive`] || 0);

					skillDetails[sk] = {
						skill: sk,
						level: baseL,
						xp: xpCur,
						totalXp: totXp,
						lifetimeXp: lifeXp,
						upgrades: upg,
						prestige: prest,
						overdrive: ovd,
					};
				}
			}
		}
	} catch {
		// ignore
	}

	// Offline accounts often have scores and no guest skill row. Never infer an
 // identity across multiple local accounts, or promote an old estimate to a new observation.
 if(!liveProfile && characterId && !skillDetails.speed){
  const owners=await LocalMania.query("SELECT DISTINCT characterId FROM score WHERE characterId>0 LIMIT 2");
  if(owners.length===1 && +owners[0].characterId===characterId){
   let stored; try{stored=JSON.parse(localStorage.getItem("skillpilot:sim:7:"+characterId))}catch{}
   const recent=loadPrefs().trackerHeat?(await trackerPoints(characterId,null,true)).sort((a,b)=>b.at-a.at)[0]:null;
   if(recent && (!stored||recent.at>=stored.at)){
    liveProfile={...normalizeLiveProfile(recent.me,null,ruleset),fetchedAt:recent.at,cached:true};
   }else if(stored?.skills?.speed && stored.at){
    const sh=spWarmShape(stored.skills.stamina?.upgrades||0,stored.genes||{});
    liveProfile={characterId,skills:stored.skills,cached:true,fetchedAt:stored.at,storedGenes:stored.genes,generation:stored.generation,
     warmup:{bar:sh.barAt(stored.minutes),minutes:stored.minutes,live:true}};
   }
  }
 }
 const whereChar = "WHERE s.characterId = ?";
	const params = [characterId];
	
const rows = await selectSql(
		`SELECT s.id, s.beatmapId, s.rate, s.mods, s.accuracy, s.MISS, s.pp, s.playedAt, x.gains
		 FROM score s
		 INNER JOIN score_xp x ON x.scoreId = s.id
		 ${whereChar} AND COALESCE(s.unranked,0)=0 AND UPPER(COALESCE(s.grade,'')) NOT IN ('F','FAIL') AND UPPER(COALESCE(s.mods,'')) NOT LIKE '%NF%' 
		 ORDER BY s.playedAt ASC`,
		params,
	);

	// Also read all score rows (including Failed grade='F' runs) with primary key s.id for exact score_xp foreign-key join & 7K isolation
	const countsAvailable=new Set((await selectSql("SELECT name FROM pragma_table_info('score')").catch(()=>[])).map(r=>r.name));
 const countsSql=["DIVINE","MARVELOUS","PERFECT","GREAT","GOOD","BAD"].filter(k=>countsAvailable.has(k)).map(k=>", s."+k).join("");
 const frontHistory=[];
 const allScoreRows = await selectSql(
		`SELECT s.id, s.unranked, s.beatmapId, s.rate, s.mods, s.grade, s.accuracy, s.MISS, s.pp, s.playedAt${countsSql}
		 FROM score s
		 ${whereChar}
		 ORDER BY s.playedAt ASC`,
		params,
	);
	const comboPassStats = new Map();
	const mapRateHistory = new Map();
	const playedBidCounts = {};
	const passedEffSrs = [];
	const rawFeatureRows = [];
	const recentBids = [];

	// Index 7K score_xp gains by scoreId (s.id) and quarantine any 4K / non-7K scoreIds & beatmapIds
	const xpRowById = new Map();
	const xpRowByKey = new Map();
	const foreignScoreIds = new Set();
	const foreignBids = new Set();
	const verified7kBids = new Set();
	for (const xr of rows) {
		const xId = Number(xr.id || 0);
		const xBid = Number(xr.beatmapId);
		const xMeta = metaCache.get(xBid);
		if (xMeta?.keys && xMeta.keys !== 7) {
			if (xId > 0) foreignScoreIds.add(xId);
			foreignBids.add(xBid);
			continue;
		}
		let gains = null;
		try {
			gains = typeof xr.gains === "string" ? JSON.parse(xr.gains) : xr.gains;
		} catch {
			continue;
		}
		if (!gains || typeof gains !== "object") continue;
		let has4kOnly = false;
		for (const [gk, gv] of Object.entries(gains)) {
			if (Number(gv || 0) > 0 && ONLY_4K_KEYS.has(gk)) {
				has4kOnly = true;
				break;
			}
		}
		if (has4kOnly || !rowMatchesRuleset("mania7k", xBid, gains)) {
			if (xId > 0) foreignScoreIds.add(xId);
			if (has4kOnly) foreignBids.add(xBid);
			continue;
		}
		verified7kBids.add(xBid);
		let tot = 0;
		let topSk = "";
		let topV = 0;
		for (const [k, v] of Object.entries(gains)) {
			const nv = Number(v || 0);
			if (nv > 0) {
				tot += nv;
				if (nv > topV) { topV = nv; topSk = k; }
			}
		}
		const xpSummary = { totalXp: tot, topSkill: topSk, topSkillXp: topV, gains };
		if (xId > 0) xpRowById.set(xId, xpSummary);
		xpRowByKey.set(`${Number(xr.playedAt || 0)}|${xBid}`, xpSummary);
	}
	const recentPlayBuf = [];
	const dailyAggMap = new Map();
	const cutoff30d = Date.now() - 30 * DAY_MS;
	const valid7kRecentBids = [], playedWindow=[], progressionRows=[], sampleFactors=new Map();
	const prefsForHeat=loadPrefs(),useHistory=prefsForHeat.personalCalibration;

	for (const r of allScoreRows) {
		const scoreId = Number(r.id || 0);
		const bid = Number(r.beatmapId);
		const meta = metaCache.get(bid);
		if ((scoreId > 0 && foreignScoreIds.has(scoreId)) || foreignBids.has(bid) || (meta?.keys && meta.keys !== 7)) {
			continue;
		}
		const rate = Math.round(Number(r.rate || 1) * 100) / 100;
		const mods = normalizeMods(r.mods || "", false);
		const grade = String(r.grade || "").toUpperCase();
		const passed = grade !== "F" && grade !== "FAIL";
		const acc = Number(r.accuracy || 0) * 100;
		const miss = Number(r.MISS || 0);
		const ppVal = Number(r.pp || 0);
		const playedAt = Number(r.playedAt || 0);
		const xpHit = (scoreId > 0 ? xpRowById.get(scoreId) : undefined) || xpRowByKey.get(`${playedAt}|${bid}`);
		const isVerified7k = meta?.keys === 7 || verified7kBids.has(bid) || Boolean(xpHit);
		if (!isVerified7k || r.unranked || mods.includes("NF")) continue;
  frontHistory.push({bid,rate,mods,acc,pp:ppVal,at:playedAt,fail:!passed,gains:xpHit?.gains,custom:hitQuality(r)});
		if (passed) {
			while (playedWindow.length && playedWindow[0].at < playedAt - DAY_MS) playedWindow.shift();
			const mind = mindFactor(playedWindow.reduce((n,x)=>n+Number(x.bid===bid),0));
			sampleFactors.set(scoreId,mind);
			if (playedAt>=cutoff30d && (meta?.keys===7 || Object.keys(xpHit?.gains||{}).some(sk=>ONLY_7K_KEYS.has(sk))))
				progressionRows.push({k:sampleKey(bid,rate,mods),at:playedAt,mind,gains:xpHit?.gains,acc,miss,pp:ppVal});
			playedWindow.push({bid,at:playedAt});
			if(playedWindow.length>50) playedWindow.shift();
		}

		valid7kRecentBids.push(bid);
		const ck = `${bid}|${rate}|${mods}`;

		let st = comboPassStats.get(ck);
		if (!st) {
			st = { pass: 0, fail: 0, recent: [], recentAccs: [], accSum: 0, missSum: 0, count: 0 };
			comboPassStats.set(ck, st);
		}
		if (passed) st.pass++; else st.fail++;
		st.count++;
		st.accSum += acc;
		st.missSum += miss;
		st.recent.push(passed);
		if (acc > 0) st.recentAccs.push(acc);
		if (st.recent.length > 6) st.recent.shift();
		if (st.recentAccs.length > 8) st.recentAccs.shift();

		let mh = mapRateHistory.get(bid);
		if (!mh) { mh = []; mapRateHistory.set(bid, mh); }
		mh.push({ rate, mods, passed, acc,at:playedAt });

		playedBidCounts[bid] = (playedBidCounts[bid] || 0) + 1;
		if (playedAt >= cutoff30d) {
			const dk = fmtLocalDayKey(playedAt);
			let da = dailyAggMap.get(dk);
			if (!da) {
				da = { date: dk, plays: 0, fails: 0, totalXp: 0, accSum: 0, accCnt: 0, bestPp: 0 };
				dailyAggMap.set(dk, da);
			}
			da.plays++;
			if (!passed) da.fails++;
			if (xpHit?.totalXp > 0) da.totalXp += xpHit.totalXp;
			if (acc > 0) { da.accSum += acc; da.accCnt++; }
			if (passed && ppVal > da.bestPp) da.bestPp = ppVal;
		}
		recentPlayBuf.push({
			playedAt,
			bid,
			title: meta?.title || `Beatmap #${bid}`,
			rate,
			mods: mods || "NM",
			acc,
			pp: ppVal,
			passed,
			totalXp: xpHit?.totalXp || 0,
			topSkill: xpHit?.topSkill || "",
			topSkillXp: xpHit?.topSkillXp || 0,
		});
		if (recentPlayBuf.length > 140) recentPlayBuf.shift();

		if (meta?.sr > 0 && !mods.includes("NF")) {
			const feat = buildFeatureVec({
				sr: meta.sr,
				dur: meta.dur,
				bpm: meta.bpm,
				objects: meta.objects,
				lnRatio: meta.lnRatio,
				rate,
				mods,
			});
			rawFeatureRows.push({ ...feat, bid, rate, mods, passed, acc, miss, playedAt });
			if (passed) passedEffSrs.push(feat.effSr);
		}
	}
	// Keep up to 1500 most recent plays, collapsed per (bid, rate, mods) with recency weights so 6D k-NN reflects CURRENT skill era!
	const recentEra = rawFeatureRows.slice(-1500);
	const maxEraTs = recentEra.length ? recentEra[recentEra.length - 1].playedAt : Date.now();
	const featureSamples = recentEra.map((x, idx) => {
		const ageDays = Math.max(0, (maxEraTs - x.playedAt) / DAY_MS);
		const recencyWeight = Math.max(0.25, Math.exp(-ageDays / 10)) * (0.6 + 0.4 * (idx / Math.max(1, recentEra.length)));
		return { ...x, recencyWeight };
	});
	for (let i = valid7kRecentBids.length - 1; i >= Math.max(0, valid7kRecentBids.length - 12); i--) {
		recentBids.push(valid7kRecentBids[i]);
	}
	passedEffSrs.sort((a, b) => a - b);
	const safeSr = passedEffSrs.length
		? passedEffSrs[Math.min(passedEffSrs.length - 1, Math.floor(passedEffSrs.length * 0.88))]
		: 0;
	const limitSr = passedEffSrs.length
		? passedEffSrs[Math.min(passedEffSrs.length - 1, Math.floor(passedEffSrs.length * 0.97))]
		: 0;
	const maxSafeSr = safeSr;

	const { playlists: nativePlaylists, activeId: activePlaylistId, activeSource: activePlaylistSource } = await loadNativePlaylists(
		characterId, "mania7k", host, recentBids,
	);

	const skills = SKILLS_7K;
	const immuneSet = MINDBLOCK_IMMUNE_7K;
	const now = Date.now();
	const cutoff24h = now - DAY_MS;

	// Prefer the freshest state between /me and live host.state.skills (captures instant SmartUpgrades & Prestige level drops!).
	const liveStMap=spReadLiveStateSkillsMap(host);
	for (const sk of skills) {
		const merged=spMergeFresherSkill(sk, liveProfile?.skills?.[sk], liveStMap.get(sk), skillDetails[sk]);
		if (merged) skillDetails[sk]=merged;
		if (skillDetails[sk]) charSkills[sk]=spEtMappedLevel(spEffectiveLevelOf(skillDetails[sk]));
	}
	const delaySec=queueDelay();
	
// Build Scheme A+B Real-Time XP Multiplier & Prestige Epoch Projector (O(N) once per DB refresh, zero render lag!)
	const isLiveVerified = Boolean(liveProfile && !liveProfile.cached && liveProfile.rawMe?.skills);
	const xpProj = spBuildLiveXpProjector(characterId, skillDetails, skills, rows, now, isLiveVerified);

	const estDurMap = new Map();
	for (let i = 1; i < rows.length; i++) {
		const prev = rows[i - 1];
		const curr = rows[i];
		const dt = (Number(curr.playedAt) - Number(prev.playedAt)) / 1000;
		if (dt >= 25 && dt <= 900 && Number(curr.beatmapId) === Number(prev.beatmapId) && Math.abs(Number(curr.rate) - Number(prev.rate)) < 0.01) {
			const estOrig = Math.max(15, (dt - delaySec - LEAD_SEC) * Number(curr.rate || 1));
			const arr = estDurMap.get(Number(curr.beatmapId)) || [];
			arr.push(estOrig);
			estDurMap.set(Number(curr.beatmapId), arr);
		}
	}

	for (const [bid, arr] of estDurMap.entries()) {
		if (arr.length) estDurCache.set(bid, median(arr));
	}

	const plays24hByMap = new Map();
	let todayCount = 0;
	let matchedPlays = 0;
	const uniqueMaps = new Set();
	const comboAllPlays = new Map();
	let latestPlay = null;

	for (const r of rows) {
		const scoreId = Number(r.id || 0);
		const bid = Number(r.beatmapId);
		const rate = Math.round(Number(r.rate || 1) * 100) / 100;
		const mods = normalizeMods(r.mods || "");
		const acc = Number(r.accuracy || 0) * 100;
		const miss = Number(r.MISS || 0);
		const pp = Number(r.pp || 0);
		const playedAt = Number(r.playedAt || 0);

		let gains = null;
		try {
			gains = typeof r.gains === "string" ? JSON.parse(r.gains) : r.gains;
		} catch {
			continue;
		}
		if (!gains || typeof gains !== "object") continue;
		if (!rowMatchesRuleset(ruleset, bid, gains)) continue;

		matchedPlays++;
		uniqueMaps.add(bid);
		if (playedAt >= cutoff24h) {
			todayCount++;
			plays24hByMap.set(bid, (plays24hByMap.get(bid) || 0) + 1);
		}

		latestPlay = { scoreId, bid, rate, mods, acc, miss, pp, playedAt, gains };

		const comboKey = `${bid}|${rate}|${mods}`;
		let arr = comboAllPlays.get(comboKey);
		if (!arr) {
			arr = [];
			comboAllPlays.set(comboKey, arr);
		}
		arr.push({ scoreId, bid, rate, mods, acc, miss, pp, playedAt, gains });
	}

	const rankings = {};
	const allTopBids = new Set();
	if (latestPlay) allTopBids.add(latestPlay.bid);

	// Cross-map empirical post-era vs unanchored pre-era ratio prevents unplayed pre-Prestige maps from outranking live plays.
	const empRatioBySkill = {};
	for (const sk of skills) {
		const bridgeRatios = [];
		for (const bPlays of comboAllPlays.values()) {
			const exNorm = [], legNorm = [];
			for (const bp of bPlays.slice(-14)) {
				const rv = Number(bp.gains?.[sk] || 0);
				if (!(rv > 0)) continue;
				const pr = xpProj.projectPlay(bp.scoreId, bp.playedAt, sk, rv);
				if (!(pr.xp > 0)) continue;
				const mf = sampleFactors.get(bp.scoreId) || 1;
				(pr.exact ? exNorm : legNorm).push(pr.xp / mf);
			}
			if (exNorm.length >= 1 && legNorm.length >= 1) {
				const lMed = median(legNorm);
				if (lMed > 0) bridgeRatios.push(median(exNorm) / lMed);
			}
		}
		empRatioBySkill[sk] = bridgeRatios.length ? clamp(median(bridgeRatios), 0.12, 1.15) : 1;
	}
	const projectEraPlay = (pObj, sKey) => {
		const pr = xpProj.projectPlay(pObj.scoreId, pObj.playedAt, sKey, pObj.gains?.[sKey]);
		const ratio = empRatioBySkill[sKey] ?? 1;
		return { xp: !pr.exact && ratio !== 1 && pr.xp > 0 ? pr.xp * ratio : pr.xp, exact: pr.exact };
	};

	for (const sk of skills) {
		const isImmune = immuneSet.has(sk);
		const skCal = xpProj.calibBySkill[sk] || { curMult: 1, mode: "hist", legacyScale: 1 };
		const list = [];

		for (const plays of comboAllPlays.values()) {
			let histPeakXp = 0;
			let peakXp = 0;
			let peakGains = null;
			let posCount = 0;
			for (const p of plays) {
				const rawV = Number(p.gains[sk] || 0);
				if (rawV > 0) {
					posCount++;
					if (rawV >= histPeakXp) {
						histPeakXp = rawV;
						peakGains = p.gains;
					}
					const pv = projectEraPlay(p, sk).xp;
					if (pv >= peakXp) peakXp = pv;
				}
			}
			if (posCount === 0) continue;

			const sample = plays[plays.length - 1];
			const bid = sample.bid;
			const rate = sample.rate;
			const mods = sample.mods;

			const recentPlays = plays.slice(-10);
			let exactRecentCnt = 0;
			const exactRecentXps = [];
			const recentXps = recentPlays.map((p) => {
				const pr = projectEraPlay(p, sk);
				if (pr.exact) {
					if (pr.xp > 0) exactRecentCnt++;
					exactRecentXps.push(pr.xp);
				}
				return pr.xp;
			});
			const eraXps = exactRecentCnt > 0 && exactRecentXps.length >= 1 ? exactRecentXps : recentXps;
			const last3 = eraXps.slice(-3);
			const last2 = eraXps.slice(-2);
			// Quarantine maps that already hit the level-up 0-XP floor cliff within the active era
			const outdated = (last3.length >= 3 && last3.every((v) => v <= 0))
				|| (eraXps.length >= 3 && last2.length >= 2 && last2.every((v) => v <= 0));

			const rawMedXp = median(eraXps);
			const tailMeanXp = last3.length ? (last3.reduce((a, b) => a + Math.max(0, b), 0) / last3.length) : rawMedXp;
			// Only flag map-outgrown decay within homogeneous-era plays, never across a Prestige buff drop boundary
			const tailDecaying = !outdated && eraXps.length >= 4 && rawMedXp > 0 && tailMeanXp < rawMedXp * 0.58;
			const medXp = tailDecaying ? Math.max(1, Math.round(tailMeanXp * 0.7 + rawMedXp * 0.3)) : Math.round(rawMedXp);
			const posRecent = eraXps.filter((v) => v > 0).sort((a, b) => a - b);
			const itemCalibMode = exactRecentCnt > 0 ? "live-exact" : skCal.mode;
			let liveXpLo = medXp;
			let liveXpHi = medXp;
			if (posRecent.length >= 3) {
				const q25 = spQuantileSorted(posRecent, 0.25);
				const q75 = spQuantileSorted(posRecent, 0.75);
				const pad = itemCalibMode === "epoch-est" ? 0.14 : 0.04;
				liveXpLo = Math.max(1, Math.round(Math.min(q25, medXp) * (1 - pad)));
				liveXpHi = Math.max(liveXpLo, Math.round(Math.max(q75, medXp) * (1 + pad)));
			} else if (medXp > 0) {
				const spread = itemCalibMode === "epoch-est" ? 0.18 : 0.10;
				liveXpLo = Math.max(1, Math.round(medXp * (1 - spread)));
				liveXpHi = Math.max(liveXpLo, Math.round(medXp * (1 + spread)));
			}
			const avgAcc = recentPlays.reduce((a, p) => a + p.acc, 0) / recentPlays.length;
			const avgMiss = recentPlays.reduce((a, p) => a + p.miss, 0) / recentPlays.length;
			const avgPp = recentPlays.reduce((a, p) => a + p.pp, 0) / recentPlays.length;

			const meta = metaCache.get(bid);
			const estDurs = estDurMap.get(bid);
			const metaDur = chartTimes(sampleKey(bid,1,""))?.dur||normalizeDurSec(meta?.dur || 0);
			const origDur = metaDur > 0 ? metaDur : (estDurs ? median(estDurs) : 180);
			const effDur = Math.max(15, origDur / (rate || 1));

			const medXpm = medXp / (effDur / 60);
			const peakXpm = peakXp / (effDur / 60);

			const c24 = plays24hByMap.get(bid) || 0;
			let mbLevel = "fresh";
			let mbLabel = isImmune ? "免疫" : `${c24}次/24h`;
			if (isImmune) {
				mbLevel = "immune";
			} else if (c24 >= 6) {
				mbLevel = "hot";
				mbLabel = `衰减高 (${c24}次)`;
			} else if (c24 >= 3) {
				mbLevel = "warm";
				mbLabel = `轻衰减 (${c24}次)`;
			} else {
				mbLevel = "fresh";
				mbLabel = c24 > 0 ? `健康 (${c24}次)` : "满状态 (0次)";
			}

			const cliffWarn = !outdated && recentXps.length >= 3 && medXp > 0 && peakXp > medXp * 2.2;
			// Compute real-time projected per-skill median gains across recentPlays so Planner & ETA reflect live Prestige/Upgrade multipliers!
			const medGains = {};
			for (const sKey of skills) {
				const eraArr = [];
				const allArr = recentPlays.map((p) => {
					const pr = projectEraPlay(p, sKey);
					if (pr.exact) eraArr.push(pr.xp);
					return pr.xp;
				});
				const mVal = median(eraArr.some((v) => v > 0) ? eraArr : allArr);
				if (mVal > 0) medGains[sKey] = Math.round(mVal);
			}
			const effSr = meta?.sr > 0 ? meta.sr * Math.pow(rate || 1, 0.85) : 0;
			const strainModel = estimateMapStrainModel({
				ruleset,
				rate,
				effSr,
				safeSr,
				avgPp,
				avgMiss,
				effDur,
				medGains,
				primarySkill: sk,
			});
			const heatDelta = strainModel.heatDelta;
			const heatTag = strainModel.heatTag;

			const others = Object.entries(medGains)
				.filter(([k, v]) => k !== sk && Number(v) > 0)
				.sort((a, b) => Number(b[1]) - Number(a[1]))
				.slice(0, 2)
				.map(([k, v]) => `${k}:${fmtXP(v)}`)
				.join(" · ");

			list.push({
				bid,
				title: meta?.title || `Beatmap #${bid}`,
				version: meta?.version || "",
				rate,
				mods: mods || "NM",
				rawMods: mods,
				plays: plays.length,
				medXp,
				liveXpLo,
				liveXpHi,
				peakXp: Math.round(peakXp),
				histPeakXp: Math.round(histPeakXp),
				xpCalibMode: itemCalibMode,
				curMult: skCal.curMult,
				medXpm,
				peakXpm,
				effDur,
				origDur,
				effSr,
				avgAcc,
				avgMiss,
				avgPp,
				strainShare: strainModel.strainShare,
				strainPerMin: strainModel.strainPerMin,
				strainDeltaMin: strainModel.strainDeltaMin,
				heatDelta,
				heatTag,
				c24,
				mbLevel,
				mbLabel,
				cliffWarn: cliffWarn || tailDecaying,
				tailDecaying,
				outdated,
				others: others || "-",
				medGains,
				peakGains: peakGains || {},
				lastAt: sample.playedAt, sampleMind: median(recentPlays.map(p=>sampleFactors.get(p.scoreId)||1)),
			});
		}

		// Keep up to top 40 unique maps per skill for rich playlist diversity
		const byMed = [...list].sort((a, b) => b.medXp - a.medXp).slice(0, 40);
		const byPeak = [...list].sort((a, b) => b.peakXp - a.peakXp).slice(0, 35);
		const byXpm = [...list].sort((a, b) => b.medXpm - a.medXpm).slice(0, 40);
		const merged = new Map();
		for (const item of [...byMed, ...byXpm, ...byPeak]) {
			const k = `${item.bid}|${item.rate}|${item.mods}`;
			if (!merged.has(k)) {
				merged.set(k, item);
				allTopBids.add(item.bid);
			}
		}
		rankings[sk] = list;
	}

	if (latestPlay) {
		const m = metaCache.get(latestPlay.bid);
		latestPlay.title = m?.title || `Beatmap #${latestPlay.bid}`;
		latestPlay.version = m?.version || "";
	}

	let offlineSummary = null;
	if (offlineWindow && offlineWindow.closedAt > 0) {
		offlineSummary = summarizeOfflineWindow(rows, {
			closedAt: offlineWindow.closedAt,
			openedAt: offlineWindow.openedAt,
			ruleset,
		});
	}

	// Fast-path BP200 query via native SQLite score_best_pp index (falls back seamlessly to allScoreRows if unavailable)
	let bestPpRows = null;
	try {
		const bpRes = await selectSql(
			`SELECT s.id, s.beatmapId, s.rate, s.mods, s.grade, s.accuracy, s.MISS, s.pp, s.playedAt, s.unranked
			 FROM score_best_pp b
			 INNER JOIN score s ON s.id = b.scoreId
			 ${whereChar ? "WHERE b.characterId = ?" : ""}
			 ORDER BY s.pp DESC`,
			params,
		);
		if (bpRes && bpRes.length > 0) bestPpRows = bpRes;
	} catch { /* fallback to allScoreRows */ }

	// Build BP100 / BP200 & Self-Calibrated Mania PP Model (uses score_best_pp fast-path + exact rosu-pp SR back-solver)
	const ppData = buildBpAndPpModel(allScoreRows, ruleset, targetKeys, bestPpRows, foreignScoreIds);

	// Calibrate physical ceilings from cached .osu charts for PP Push & New Maps Radar
	const empCaps = calibratePhysicalCaps({ comboPassStats });

	// Compute real-time multiplier-projected XP/h windows & per-(bid,rate,mods) XP lookup for Skills/Prestige/Genes ETA & HUD NEXT LEVEL
	const xpPace = buildSkillXpPace(rows, ruleset, skills, now, xpProj);

	// Exact player warm-up curve (stamina upgrades + live/v1 warm genes) for Peak playlist generator
	const stateGenes=(host?.clientLiveRuleset?.()??host?.ruleset?.current?.()??ruleset)==="mania7k"?host?.state?.current?.()?.genetics:null;
	const liveGenetics = stateGenes || liveProfile?.genetics || localGenetics || null;
	const warmGenes = liveProfile?.storedGenes || spExtractWarmGenes(liveGenetics);
	const staminaUpgrades = Number(skillDetails?.stamina?.upgrades ?? liveProfile?.skills?.stamina?.upgrades ?? 0);
	const warmShape = spWarmShape(staminaUpgrades, warmGenes);
	const warmupState = readLiveWarmup(host, liveProfile);
	if (warmupState.live && Number.isFinite(warmupState.bar)) {
		warmupState.minutes = warmShape.minutesAtBar(warmupState.bar);
	}

	// Latest score full breakdown (filtered to current ruleset; requires real non-MISS hit columns for hasCounts)
	let latestScoreDetail = null;
	try {
		const latestFullRows = await selectSql(
			`SELECT s.*, x.gains AS __xpGains
			 FROM score s
			 LEFT JOIN score_xp x ON x.scoreId = s.id
			 ${whereChar ? "WHERE s.characterId = ?" : ""}
			 ORDER BY s.playedAt DESC LIMIT 15`,
			params,
		);
		const lr = latestFullRows.find((cand) => {
			const bid = Number(cand.beatmapId || 0);
			let g = null;
			try { g = cand.__xpGains ? JSON.parse(cand.__xpGains) : null; } catch { /* ignore */ }
			if (g && typeof g === "object") return rowMatchesRuleset(ruleset, bid, g);
			const m = metaCache.get(bid);
			return !m?.keys || m.keys === targetKeys;
		}) || null;
		if (lr) {
			const bid = Number(lr.beatmapId || 0);
			const meta = metaCache.get(bid);
			const pickCount = (...keys) => {
				for (const k of keys) {
					const v = lr[k];
					if (v != null && Number.isFinite(Number(v))) return Math.max(0, Math.round(Number(v)));
				}
				return 0;
			};
			const counts = {
				DIVINE: pickCount("DIVINE", "divine"),
				MARVELOUS: pickCount("MARVELOUS", "marvelous", "MAX", "max", "nGeki"),
				PERFECT: pickCount("PERFECT", "perfect", "300", "n300"),
				GREAT: pickCount("GREAT", "great", "200", "nKatu", "n200"),
				GOOD: pickCount("GOOD", "good", "100", "n100"),
				BAD: pickCount("BAD", "bad", "50", "n50"),
				MISS: pickCount("MISS", "miss", "nMiss"),
			};
			const nonMissJudged = counts.DIVINE + counts.MARVELOUS + counts.PERFECT + counts.GREAT + counts.GOOD + counts.BAD;
			const hasHitCols = ("MARVELOUS" in lr) || ("PERFECT" in lr) || ("MAX" in lr) || ("marvelous" in lr);
			const rawAcc = Number(lr.accuracy || 0);
			latestScoreDetail = {
				bid,
				title: meta?.title || `Beatmap #${bid}`,
				version: meta?.version || "",
				rate: Math.round(Number(lr.rate || 1) * 100) / 100,
				mods: normalizeMods(lr.mods || "", false),
				grade: String(lr.grade || "").toUpperCase(),
				accuracy: rawAcc > 1.01 ? rawAcc : rawAcc * 100,
				maxCombo: pickCount("maxCombo", "max_combo", "combo"),
				pp: Number(lr.pp || 0),
				playedAt: Number(lr.playedAt || 0),
				counts,
				hasCounts: hasHitCols && nonMissJudged > 0,
			};
		}
	} catch {
		// ignore optional detail query
	}

	const dailyXpSeries = [...dailyAggMap.values()]
		.sort((a, b) => a.date.localeCompare(b.date))
		.map((d) => ({
			date: d.date,
			plays: d.plays,
			fails: d.fails,
			totalXp: Math.round(d.totalXp),
			avgAcc: d.accCnt > 0 ? +(d.accSum / d.accCnt).toFixed(2) : 0,
			bestPp: Math.round(d.bestPp),
		}));

	const todayKey = fmtLocalDayKey(now);
	const todayAgg = dailyAggMap.get(todayKey);
	const snapPp = Number(liveProfile?.pp || ppData?.estTotalPp || 0);
	const snapRank = Number(liveProfile?.rank || 0);
	const rawLiveAcc = Number(liveProfile?.accuracy || 0);
	const normLiveAcc = rawLiveAcc > 0 && rawLiveAcc <= 1.01 ? rawLiveAcc * 100 : rawLiveAcc;
	const snapAcc = Number(normLiveAcc || ppData?.wacc100 || (todayAgg?.accCnt ? todayAgg.accSum / todayAgg.accCnt : 0));
	const snapPrestigeSum = skills.reduce((s, sk) => s + Number(liveProfile?.skills?.[sk]?.prestige ?? skillDetails?.[sk]?.prestige ?? 0), 0);
	const progressSnapshots = upsertProgressSnapshot({
		date: todayKey,
		ruleset: "mania7k",
		pp: snapPp > 0 ? +snapPp.toFixed(1) : 0,
		rank: snapRank > 0 ? Math.round(snapRank) : 0,
		avgAcc: snapAcc > 0 ? +snapAcc.toFixed(2) : 0,
		plays: todayAgg?.plays || 0,
		totalXp: Math.round(todayAgg?.totalXp || 0),
		totalPrestige: snapPrestigeSum,
	});

	xpPace.strainByKey = strainIndex(characterId,skillDetails);
	xpPace.estimatedByKey=new Map();
	const output = {
		delaySec, recentScores:playedWindow.filter(x=>x.at>=cutoff24h),
		ruleset: "mania7k",
		skills,
		immuneSet,
		characterId,
		characterName,
		totalPlays: matchedPlays,
		uniqueMaps: uniqueMaps.size,
		todayCount,
		latestPlay,
		latestScoreDetail,
		playedBidCounts,
		recentPlayLog: recentPlayBuf,
		dailyXpSeries,
		progressSnapshots,
		livePred: predictLivePlay(host),
		warmup: warmupState,
		warmProfile: { staminaUpgrades, warmGenes, shape: warmShape, hasGenes:!!liveGenetics?.genes },
		strainByKey: xpPace.strainByKey,
		liveProfile,
		newMaps: [...newlyDetectedMaps],
		nativePlaylists,
		activePlaylistId,
		activePlaylistSource,
		clientSettings: spReadClientGameSettings("mania7k"),
		passStats: { comboPassStats, mapRateHistory, maxSafeSr, safeSr, limitSr, featureSamples, charSkills, empCaps },
		ppData, frontHistory, adaptiveOff:!useHistory,
		skillDetails,
		xpMultState: xpProj.summary,
		xpPace,
		offlineSummary,
		recentPreview: summarizeOfflineWindow(rows, {
			closedAt: now - 2 * 3600 * 1000,
			openedAt: now,
			ruleset,
		}),
		rankings,
		allTopBids: [...allTopBids],
		updatedAt: Date.now(),
	};
	// Sort rankings by recent medXpm descending FIRST so top-28 pre-estimation always covers the real top candidates!
	for (const sk of skills) {
		const arr = rankings[sk];
		arr.sort((a, b) => (Number(a.outdated) - Number(b.outdated)) || (b.medXpm - a.medXpm) || (b.medXp - a.medXp));
		for (let ri = 0; ri < arr.length; ri++) {
			const it = arr[ri];
			const key = sampleKey(it.bid, it.rate, it.rawMods);
			if (!xpPace.estimatedByKey.has(key) || (ri < 28 && !xpPace._physEstimatedKeys?.has(key))) {
				const estShare = ri < 28 ? (physicalEstimate(it.bid, it.rate, skillDetails, true)?.share ?? it.strainShare) : it.strainShare;
				xpPace.estimatedByKey.set(key, estShare);
				if (ri < 28) (xpPace._physEstimatedKeys ??= new Set()).add(key);
			}
			it.strainShare = xpPace.strainByKey.get(key) ?? xpPace.estimatedByKey.get(key);
			it.strainPerMin = heatRate(it.strainShare, warmGenes);
			it.heatTag = it.strainPerMin * it.effDur > delaySec + LEAD_SEC ? "升温" : "降温";
		}
	}
	output.timing=unattendedGap(progressionRows,delaySec);
	output.thermalRows=await readThermalHistory(output,progressionRows,liveProfile,prefsForHeat);
	let value=output;
	if(useHistory && characterId){
		try {
			const book=liveProfile?.cached?readBook(characterId):syncProgress(characterId,liveProfile,liveGenetics,progressionRows,xpPace);
			value=personalModel(output,{rankings,passStats:output.passStats,xpPace},matchedEvents(book,progressionRows),liveGenetics,book);
		} catch {output.personalError=true;}
	}
	applyThermalEstimates(value);
	publishSimSkills(value);
	value.passStats.skillDetails=skillDetails;
	value.passStats.characterId=characterId; value.passStats.steps=speedSteps(skillDetails.speed);
	value.passStats.warm=warmupState;value.passStats.jackInterval=frontInterval(value);
	value.passStats.historyRows=progressionRows.slice(-1600);output.passStats.historyRows=value.passStats.historyRows;
	return value;
}

// ─── BP100 / BP200 Engine, Calibrated Mania PP Estimator & Push Recommender ──
function calcManiaBasePp(sr, rate, acc01, objects) {
	if (!(sr > 0) || !(acc01 > 0.8)) return 0;
	const effSr = sr * Math.pow(Math.max(0.5, Number(rate || 1)), 0.90);
	const accFactor = Math.max(0, 5 * acc01 - 4);
	const lenMul = 1 + 0.1 * Math.min(1, Math.max(0, Number(objects || 1000)) / 1500);
	return 8.0 * Math.pow(Math.max(effSr - 0.15, 0.05), 2.2) * accFactor * lenMul;
}

function spReadClientGameSettings(ruleset = "mania7k") {
	const readKey = (name, fallback) => {
		const keys = ruleset && ruleset !== "mania4k" ? [`${name}:${ruleset}`, name] : [name];
		for (const k of keys) {
			try {
				const raw = localStorage.getItem(k);
				if (raw !== null) return JSON.parse(raw);
			} catch { /* ignore */ }
		}
		return fallback;
	};
	const autopilotDelay = queueDelay();
	const queuePlayOnce = readKey("queuePlayOnce", false) === true;
	const rate = Number(readKey("rate", 1)) || 1;
	const rawMods = readKey("mods", []);
	const mods = Array.isArray(rawMods) ? normalizeMods(rawMods.join(","), false) : normalizeMods(String(rawMods || ""), false);
	return { autopilotDelay, queuePlayOnce, rate, mods };
}

function buildBpAndPpModel(allScoreRows, ruleset, targetKeys, bestPpRows = null, foreignScoreIds = null) {
	const bestByBid = new Map();
	const bestComboByBid = new Map();
	const exactSrByCombo = new Map(); // Back-solved from recorded judgements, estimated on older databases.
	const lovedBids = new Set(); // Passed high-acc ranked plays with 0 PP -> Loved!
	const kNmArr = [];
	const kHrArr = [];
	const kEzArr = [];

	// Fast-path: seed PB map directly from native SQLite score_best_pp index when available
	const bpSource = (Array.isArray(bestPpRows) && bestPpRows.length > 0) ? bestPpRows : (allScoreRows || []);
	for (const r of bpSource) {
		if (r.unranked || (foreignScoreIds && foreignScoreIds.has(Number(r.id)))) continue;
		const bid = Number(r.beatmapId);
		const grade = String(r.grade || "").toUpperCase();
		if (grade === "F" || grade === "FAIL") continue;
		const pp = Number(r.pp || 0);
		if (!(pp > 0)) continue;
		const meta = metaCache.get(bid);
		if (meta?.keys && meta.keys !== targetKeys) continue;

		const rate = Math.round(Number(r.rate || 1) * 100) / 100;
		const mods = normalizeMods(r.mods || "", false);
		const acc01 = Number(r.accuracy || 0);
		const acc = acc01 * 100;
		const miss = Number(r.MISS || 0);
		const playedAt = Number(r.playedAt || 0);

		const cur = bestByBid.get(bid);
		if (!cur || pp > cur.pp) {
			bestByBid.set(bid, {
				bid,
				title: meta?.title || `Beatmap #${bid}`,
				version: meta?.version || "",
				sr: Number(meta?.sr || 0),
				objects: Number(meta?.objects || 0),
				lnRatio: Number(meta?.lnRatio || 0),
				dur: normalizeDurSec(meta?.dur || 0),
				rate,
				mods,
				acc,
				acc01,
				miss,
				pp,
				playedAt,
			});
		}
		const prevC = bestComboByBid.get(bid);
		if (!prevC || (pp > prevC.pp)) {
			bestComboByBid.set(bid, { bid, rate, mods, acc01, pp });
		}
	}

	// Back-solve exact rosu-pp Star Rating per (bid, rate, mods) & calibrate NM/HR/EZ ratios from passed scores
	for (const r of allScoreRows || []) {
		if (r.unranked || (foreignScoreIds && foreignScoreIds.has(Number(r.id)))) continue;
		const bid = Number(r.beatmapId);
		const grade = String(r.grade || "").toUpperCase();
		if (grade === "F" || grade === "FAIL") continue;
		const pp = Number(r.pp || 0);
		const acc01 = Number(r.accuracy || 0);
		const mods = normalizeMods(r.mods || "", false);
		if (pp === 0 && acc01 >= 0.86 && !mods.includes("NF") && !mods.includes("EZ") && !bestByBid.has(bid)) {
			lovedBids.add(bid);
			continue;
		}
		if (!(pp >= 10)) continue;
		const meta = metaCache.get(bid);
		if (meta?.keys && meta.keys !== targetKeys) continue;

		const rate = Math.round(Number(r.rate || 1) * 100) / 100;
		if (acc01 > 0.815) {
			// Convert oss!idle score.accuracy (PERF=1.0) -> rosu-pp Mania custom_accuracy (PERF=300/320) to avoid systematic SR underestimation!
			const estMaRatio = clamp(0.50 + (acc01 - 0.88) * 3.4, 0.42, 0.93);
			const rosuAcc01 = hitQuality(r) ?? clamp(acc01 - (1 - estMaRatio) * 0.0625 * acc01, 0.805, 1.0);
			const mul = 8 * (mods.includes("NF") ? 0.75 : 1) * (mods.includes("EZ") ? 0.5 : 1);
			const chart = chartCache.get(bid);
			const notes = Number(chart?.totalObjs || meta?.objects || 1500);
			const lenMul = 1 + 0.1 * Math.min(1, Math.max(1, notes) / 1500);
			const denom = mul * Math.max(0.01, 5 * rosuAcc01 - 4) * lenMul;
			const ratio = pp / denom;
			if (ratio > 0.01 && Number.isFinite(ratio)) {
				const solvedSr = Math.pow(ratio, 1 / 2.2) + 0.15;
				if (solvedSr > 0.3 && solvedSr < 25) {
					exactSrByCombo.set(`${bid}|${rate}|${mods}`, solvedSr);
				}
			}
		}

		// Calibrate NM/HR/EZ multipliers against player's real rosu-pp outputs
		if (pp >= 40 && acc01 >= 0.85 && meta && meta.sr > 0) {
			const base = calcManiaBasePp(meta.sr, rate, acc01, meta.objects);
			if (base > 10) {
				const k = pp / base;
				if (k > 0.25 && k < 2.5) {
					if (mods.includes("EZ")) kEzArr.push(k);
					else if (mods.includes("HR")) kHrArr.push(k);
					else if (!mods.includes("NF")) kNmArr.push(k);
				}
			}
		}
	}

	const bpList = [...bestByBid.values()].sort((a, b) => b.pp - a.pp);
	const calcWeighted = (list, limit) => {
		const slice = list.slice(0, limit);
		let wpp = 0;
		let waccNum = 0;
		let waccDen = 0;
		for (let i = 0; i < slice.length; i++) {
			const w = Math.pow(0.95, i);
			wpp += slice[i].pp * w;
			waccNum += slice[i].acc * w;
			waccDen += w;
		}
		return {
			wpp,
			wacc: waccDen > 0 ? waccNum / waccDen : 0,
			floorPp: slice.length >= limit ? slice[limit - 1].pp : 0,
		};
	};

	const s100 = calcWeighted(bpList, 100);
	const s200 = calcWeighted(bpList, 200);
	const bonusPp = 416.6667 * (1 - Math.pow(0.995, Math.min(1000, bpList.length)));

	const kNM = kNmArr.length >= 5 ? median(kNmArr) : 0.89;
	const kHR = kHrArr.length >= 5 ? median(kHrArr) : kNM * 1.15;
	const kEZ = kEzArr.length >= 3 ? median(kEzArr) : kNM * 0.50;

	return {
		ruleset,
		totalUniqueMaps: bpList.length,
		bpList,
		bestByBid,
		bestComboByBid,
		exactSrByCombo,
		lovedBids,
		usedBestPpIndex: Boolean(Array.isArray(bestPpRows) && bestPpRows.length > 0),
		wpp100: s100.wpp,
		wpp200: s200.wpp,
		bonusPp,
		estTotalPp: s200.wpp + bonusPp,
		wacc100: s100.wacc,
		wacc200: s200.wacc,
		bp100Floor: s100.floorPp,
		bp200Floor: s200.floorPp,
		calib: { kNM, kHR, kEZ, samples: kNmArr.length + kHrArr.length },
	};
}

function estimateSinglePlayPp({ bid, sr, objects, rate, mods, acc01, ppData }) {
	const cleanMods = normalizeMods(mods || "", false);
	const calib = ppData?.calib || { kNM: 0.89, kHR: 1.03, kEZ: 0.45 };
	const mul = cleanMods.includes("EZ")
		? calib.kEZ
		: cleanMods.includes("HR")
			? calib.kHR
			: cleanMods.includes("NF")
				? calib.kNM * 0.75
				: calib.kNM;

	const baseEst = mul * calcManiaBasePp(sr, rate, acc01, objects);

	// Anchor to real recorded score on the exact same beatmap when available for much tighter precision
	const ref = ppData?.bestComboByBid?.get(bid);
	if (ref && ref.pp > 20 && ref.acc01 > 0.82) {
		const refHR = ref.mods.includes("HR");
		const curHR = cleanMods.includes("HR");
		const refEZ = ref.mods.includes("EZ");
		const curEZ = cleanMods.includes("EZ");
		if (refEZ === curEZ) {
			const modRatio = refHR === curHR ? 1.0 : curHR ? (calib.kHR / Math.max(0.1, calib.kNM)) : (calib.kNM / Math.max(0.1, calib.kHR));
			const rateRatio = Math.pow(Math.max(0.5, rate) / Math.max(0.5, ref.rate), 0.90 * 2.2);
			const accRatio = Math.max(0.01, 5 * acc01 - 4) / Math.max(0.01, 5 * ref.acc01 - 4);
			const anchored = ref.pp * modRatio * rateRatio * accRatio;
			// Exact same rate+mods: trust 90% anchored; different rate: blend 65% anchored + 35% global model
			const sameCombo = Math.abs(ref.rate - rate) < 0.015 && refHR === curHR;
			if (baseEst > 0) {
				return sameCombo ? anchored * 0.90 + baseEst * 0.10 : anchored * 0.65 + baseEst * 0.35;
			}
			return anchored;
		}
	}
	return baseEst;
}

function simulateBpUpdate(bpList, bid, newPp, newAccPct, limit = 100) {
	const arr = bpList.slice(0, Math.max(limit + 25, 220)).map((x) => ({ bid: x.bid, pp: x.pp, acc: x.acc }));
	const calc = (list) => {
		const sl = list.slice(0, limit);
		let wpp = 0, waccN = 0, waccD = 0;
		for (let i = 0; i < sl.length; i++) {
			const w = Math.pow(0.95, i);
			wpp += sl[i].pp * w;
			waccN += sl[i].acc * w;
			waccD += w;
		}
		return { wpp, wacc: waccD > 0 ? waccN / waccD : 0 };
	};
	const before = calc(arr);
	const idx = arr.findIndex((x) => x.bid === bid);
	let changed = false;
	if (idx >= 0) {
		if (newPp > arr[idx].pp) {
			arr[idx] = { bid, pp: newPp, acc: newAccPct };
			changed = true;
		}
	} else {
		arr.push({ bid, pp: newPp, acc: newAccPct });
		changed = true;
	}
	if (!changed) return { deltaPp: 0, deltaAcc: 0, newRankInBp: idx >= 0 ? idx + 1 : 999, newWpp: before.wpp };
	arr.sort((a, b) => b.pp - a.pp);
	const after = calc(arr);
	const newRankInBp = arr.findIndex((x) => x.bid === bid) + 1;
	return {
		deltaPp: Math.max(0, after.wpp - before.wpp),
		deltaAcc: after.wacc - before.wacc,
		newRankInBp,
		newWpp: after.wpp,
	};
}

function buildSortedNmSamples(featureSamples) {
	if (!Array.isArray(featureSamples) || !featureSamples.length) return [];
	// Pre-sort compact samples by effSr once for O(log N + K) zero-allocation SR window lookup
	const arr = [];
	for (let i = 0; i < featureSamples.length; i++) {
		const s = featureSamples[i];
		if (!s || !(s.effSr > 0) || !(s.acc > 0) || s.passed === false || s.hr < 0) continue;
		arr.push({
			effSr: s.effSr,
			lnRatio: s.lnRatio || 0,
			rate: s.rate || 1,
			isHR: s.hr > 0 ? 1 : 0,
			logDur: Math.log(Math.max(30, s.effDur || s.dur || 150)),
			acc: s.acc,
			rw: s.recencyWeight || 1,
		});
	}
	arr.sort((a, b) => a.effSr - b.effSr);
	return arr;
}

// Skill / Prestige / Genetics-aware Bot Performance Profile for PP & Acc Push modeling
function spBuildBotSkillProfile(data) {
	const effSkills = {};
	const rawEffSkills = {};
	const geneStrength = {};
	const genetics = data?.liveProfile?.genetics || null;
	for (const sk of SKILLS_7K) {
		const merged = spMergeFresherSkill(sk, data?.liveProfile?.skills?.[sk], null, data?.skillDetails?.[sk] || {}) || data?.skillDetails?.[sk] || {};
		const effLv = spEffectiveLevelOf(merged);
		const gStr = genetics ? spGetGeneStrength(genetics, sk) : 0;
		geneStrength[sk] = gStr;
		rawEffSkills[sk] = Math.max(1, effLv + gStr * 2.4);
		// simulateChartPass expects Et-mapped levels (identical to passStats.charSkills), preventing Lv.110+ ceiling inflation!
		effSkills[sk] = Math.max(1, spEtMappedLevel(effLv) + gStr * 1.1);
	}
	const accLv = rawEffSkills.accuracy || 75;
	const focusLv = rawEffSkills.focus || 75;
	// Bot's theoretical accuracy ceiling scales smoothly with effective Accuracy + Focus + Gene strength
	const botAccCap = clamp(93.8 + Math.min(1, accLv / 100) * 4.0 + Math.max(0, accLv - 100) * 0.08 + (geneStrength.accuracy || 0) * 0.35, 92.5, 99.4);
	return { effSkills, rawEffSkills, geneStrength, accLv, focusLv, botAccCap };
}

function predictPushAccAndPass({ bid, sr, lnRatio, durSec, rate, mods, passStats, sortedSamples, botProfile = null }) {
	const isHR = String(mods || "").includes("HR");
	const effSr = calcEffSr(sr, rate, mods);
	const hrEff = effSr;
	const safeSr = Math.max(3.0, Number(passStats?.safeSr || 6.5));
	const limitSr = Math.max(safeSr + 0.5, Number(passStats?.limitSr || safeSr * 1.18));
	const chart = bid ? chartCache.get(Number(bid)) : null;
	const effLnRatio = chart ? chart.lnRatio : lnRatio;

	// O(log N + K) zero-allocation Gaussian kernel regression for both expected Acc AND local Acc dispersion (accStd)
	let predAcc = clamp(96.8 - Math.max(0, hrEff - safeSr * 0.78) * 1.65 - (isHR ? 0.55 : 0), 86.0, 99.1);
	let accStd = 1.35;
	const samples = sortedSamples || [];
	if (samples.length >= 8) {
		const loSr = effSr - 1.25;
		const hiSr = effSr + 1.25;
		let lo = 0, hi = samples.length;
		while (lo < hi) {
			const mid = (lo + hi) >>> 1;
			if (samples[mid].effSr < loSr) lo = mid + 1;
			else hi = mid;
		}
		const logDur = Math.log(Math.max(30, (durSec || 150) / Math.max(0.5, rate || 1)));
		const hrVal = isHR ? 1 : 0;
		let num = 0, num2 = 0, den = 0;
		for (let i = lo; i < samples.length; i++) {
			const s = samples[i];
			if (s.effSr > hiSr) break;
			if (s.isHR !== hrVal) continue;
			const dSr = (effSr - s.effSr) / 0.65;
			const dLn = (effLnRatio - s.lnRatio) / 0.25;
			const dRate = (rate - s.rate) / 0.22;
			const dDur = (logDur - s.logDur) / 0.6;
			const d2 = dSr * dSr * 2.4 + dLn * dLn * 0.9 + dRate * dRate * 0.7 + dDur * dDur * 0.35;
			if (d2 > 9) continue;
			const w = Math.exp(-d2 * 0.55) * s.rw;
			num += s.acc * w;
			num2 += s.acc * s.acc * w;
			den += w;
		}
		if (den > 0.05) {
			const knnAcc = num / den;
			const trust = clamp(den / 2.2, 0.25, 0.92);
			predAcc = knnAcc * trust + predAcc * (1 - trust);
			const variance = Math.max(0.25, (num2 / den) - knnAcc * knnAcc);
			accStd = clamp(Math.sqrt(variance), 0.75, 2.6);
		}
	}

	// Smooth continuous logistic pass probability curve
	const srSpan = Math.max(0.45, limitSr - safeSr);
	const z = (hrEff - safeSr) / srSpan;
	let passProb = 100 / (1 + Math.exp(1.85 * (z - 1.12)));
	passProb += clamp((predAcc - 93.8) * 1.45, -14, 6);
	if (effLnRatio >= 0.45 && z > 0.3) passProb -= 3.5;

	// Wire full-library .osu physics (Peak NPS, Jack density, simultaneous LN holds, HP drain, OD) + Skill/Prestige/Genetics!
	let physicsTag = "";
	let physModeled = false;
	const simSkills = botProfile?.effSkills || passStats?.charSkills;
	if (chart) {
		physModeled = true;
		const peakNps = Math.round(chart.peakNps1s * rate);
		physicsTag = `Peak ${peakNps} NPS · LN ${Math.round(chart.lnRatio * 100)}% · HP${chart.hp}`;
		const physSim = simulateChartPass(chart, rate, mods || "", simSkills, passStats?.empCaps);
		if (physSim) {
			const simP = Number.isFinite(Number(physSim.passProb))
				? Number(physSim.passProb)
				: Number.isFinite(Number(physSim.passRatePct))
					? Number(physSim.passRatePct)
					: Number.isFinite(Number(physSim.minHp))
						? clamp(Math.round(Number(physSim.minHp) * 0.85 + (physSim.status === "pass" ? 18 : physSim.status === "risk" ? 4 : -18)), 8, 98)
						: (physSim.status === "pass" ? 90 : physSim.status === "risk" ? 64 : 26);
			// Hard physical ceiling: unpassable high-LN/jack/stamina maps can NEVER be inflated by low SR!
			if (simP < passProb) {
				passProb = Math.min(passProb * 0.30 + simP * 0.70, simP + 6);
			} else {
				passProb = passProb * 0.65 + simP * 0.35;
			}
			// Modulate unplayed Acc for OD / jacks / SV AND lagging skill bottlenecks (LN / Jacks / Tech / Acc)
			const odDelta = clamp((chart.od - 8.0) * 0.28, -0.5, 0.9);
			const jackPenalty = chart.jackRatio >= 0.24 ? (chart.jackRatio - 0.20) * 3.4 : 0;
			const svPenalty = chart.svJumps >= 10 ? 0.45 : 0;
			let skillGapPenalty = 0;
			if (botProfile?.effSkills) {
				const es = botProfile.effSkills;
				const avgCore = (es.speed + es.stamina + es.jacks + es.ln + es.technical) / 5;
				if (chart.lnRatio >= 0.30 && es.ln < avgCore - 4) skillGapPenalty += clamp((avgCore - es.ln) * 0.08 * chart.lnRatio * 2.2, 0, 1.8);
				if ((laneJacks(chart,rate)?.peak??chart.peakColNps*rate) >= 9 && es.jacks < avgCore - 4) skillGapPenalty += clamp((avgCore - es.jacks) * 0.09, 0, 1.8);
				if (chart.chord3Pct >= 0.42 && es.technical < avgCore - 4) skillGapPenalty += clamp((avgCore - es.technical) * 0.07, 0, 1.4);
			}
			predAcc -= (odDelta + jackPenalty + svPenalty + skillGapPenalty);
		}
	}
	// Cap optimistic unplayed Acc by the bot's actual Accuracy + Prestige + Genetics ceiling
	if (botProfile?.botAccCap) {
		predAcc = Math.min(predAcc, botProfile.botAccCap);
	}

	// Blend with real historical combo pass/fail outcomes when available
	const ck = `${bid}|${rate}|${normalizeMods(mods || "", false)}`;
	const hist = passStats?.comboPassStats?.get(ck);
	if (hist && hist.count >= 2) {
		const empRate = (hist.pass / hist.count) * 100;
		const w = clamp(hist.count / 5, 0.35, 0.85);
		passProb = passProb * (1 - w) + empRate * w;
		const histAcc = hist.recentAccs?.length ? median(hist.recentAccs) : (hist.count > 0 ? hist.accSum / hist.count : 0);
		if (hist.pass >= 2 && histAcc > 0) {
			predAcc = predAcc * 0.35 + histAcc * 0.65;
		}
	}

	return {
		effSr,
		predAcc: clamp(predAcc, 84.0, 99.3),
		accStd,
		passProb: clamp(Math.round(passProb), 5, 99),
		tested: Boolean(hist && hist.count > 0),
		physicsTag,
		physModeled,
	};
}

// Fast standard normal survival approximation P(Z >= z) for Acc Push confidence
function normalHitProbPct(targetAcc, meanAcc, stdAcc) {
	const s = Math.max(0.55, Number(stdAcc || 1.25));
	const z = (targetAcc - meanAcc) / s;
	const prob = 1 / (1 + Math.exp(1.702 * z));
	return clamp(Math.round(prob * 100), 8, 96);
}

function buildPushRecommendations(data, { bpLimit = 100, minPassProb = 74, accTier = "normal" } = {}) {
	const ppData = data?.ppData;
	const passStats = data?.passStats;
	if (!ppData || !passStats) return { ppPush: [], accPush: [] };
	const targetKeys = data.ruleset === "mania4k" ? 4 : 7;
	const safeSr = Math.max(3.0, Number(passStats.safeSr || 6.5));
	const limitSr = Math.max(safeSr + 0.5, Number(passStats.limitSr || safeSr * 1.18));
	const isBp200 = bpLimit >= 200;
	const floorPp = isBp200 ? ppData.bp200Floor : ppData.bp100Floor;
	const sortedSamples = buildSortedNmSamples(passStats.featureSamples);
	const kNM = ppData.calib?.kNM || 0.89;

	// Tier-responsive parameters so 激进(58%) / 稳健(74%) / 极稳(86%) genuinely explore distinct risk/reward bands!
	const isAggressive = minPassProb <= 62;
	const isUltraSafe = minPassProb >= 84;
	const maxSrFactor = isAggressive ? 1.12 : isUltraSafe ? 0.96 : 1.03;
	const minAccGate = isAggressive ? 89.8 : isUltraSafe ? 93.0 : 91.2;
	const minDeltaGate = isBp200 ? 0.001 : (isUltraSafe ? 0.02 : 0.15);

	// Focus / Concentration long-song drift model + Skill/Prestige/Genetics Bot Profile
	const botProfile = spBuildBotSkillProfile(data);
	const focusEffLv = spGetFocusEffLevel(data.ruleset, data.skillDetails);
	const focusDrift = focusEffLv != null ? spFocusDriftModel(focusEffLv) : null;
	const isLovedOrUnranked = (bid, m) => {
		if (ppData.lovedBids?.has(bid)) return true;
		if (!m) return false;
		if (m.loved) return true;
		const st = String(m.status || "").toLowerCase();
		if (st && st !== "ranked" && st !== "approved") return true;
		return false;
	};

	// 1. PP Push Candidates (NM-only, NO HR, NO Loved/Unranked, strictly within unlocked Speed rate bounds!)
	const rateBounds = spUnlockedRateBounds(data);
	const ppCandidates = [];
	const allTestRates = unlockedRates(rateBounds.steps);
 const learned = isAggressive ? frontModel(data.frontHistory||[],data) : null;
 const bans = frontBans(data.characterId);
	const testRates = allTestRates.filter((r) => spIsRateUnlocked(r, rateBounds));
	if (!testRates.length) testRates.push(1.00);
	const minTestRatePow = Math.pow(testRates[0] || 1, 0.90);
	const maxTestRatePow = Math.pow(testRates[testRates.length - 1] || 1, 0.90);
	const minEffSrGate = safeSr * 0.62;
	const maxEffSrGate = limitSr * maxSrFactor;

	for (const [bid, m] of metaCache.entries()) {
		if (!m || !(m.sr > 0)) continue;
		if (m.keys && m.keys !== targetKeys) continue;
		// Fast O(1) outer star-range skip before entering 20-rate inner loop
		if (m.sr * maxTestRatePow < minEffSrGate || m.sr * minTestRatePow > maxEffSrGate) continue;
		if (isLovedOrUnranked(bid, m)) continue;
		const durSec = normalizeDurSec(m.dur || 0) || 150;
		const objects = Number(m.objects || 0);
		const lnRatio = clamp(Number(m.lnRatio || 0), 0, 1);
		const curBest = ppData.bestByBid.get(bid);

		// In BP200 mode, focus on maps not yet inside BP100 (pushing BP101-200 floor up cleanly!)
		if (isBp200 && curBest && curBest.pp >= ppData.bp100Floor * 1.02) continue;

		const minNeededPp = Math.max(floorPp * 0.99, (curBest?.pp || 0) + (isBp200 ? 6 : 8));
		let bestForMap = null;

		for (let ri = 0; ri < testRates.length; ri++) {
			const rate = testRates[ri];
   if(frontBanned(bans,bid,rate,"") || frontWall(passStats,bid,rate,"") || passStats.comboPassStats?.get(sampleKey(bid,rate,""))?.recent?.at(-1)===false)continue;
			const effSr = m.sr * Math.pow(rate, 0.90);
			if (effSr < safeSr * 0.62 || effSr > limitSr * maxSrFactor) continue;

			const maxPossiblePp = kNM * calcManiaBasePp(m.sr, rate, 0.988, objects);
			if (maxPossiblePp * 1.14 < minNeededPp) continue;

			const mods = ""; // Strictly exclude HR from PP Push
			const basePred = predictPushAccAndPass({
				bid, sr: m.sr, lnRatio, durSec, rate, mods, passStats, sortedSamples, botProfile,
			});
			const effPlaySec = Math.max(20, durSec / rate);
			const drift = focusDrift ? focusDrift.evalDuration(effPlaySec) : { hasRisk: false, accDrop: 0, passDropPct: 0 };
			const guess=learned?.estimate(bid,rate);
   const useEstimate=guess&&guess.dist<=2.65&&guess.eff<=learned.max*1.04&&!basePred.tested;
   const predAcc = useEstimate ? guess.acc : clamp(basePred.predAcc - (basePred.tested ? drift.accDrop * 0.35 : drift.accDrop), 84.0, 99.3);
			const passProb = clamp(Math.round(basePred.passProb - (basePred.tested ? drift.passDropPct * 0.35 : drift.passDropPct)), 5, 99);
			const { tested, physicsTag, physModeled } = basePred;
			const driftWarn = drift.hasRisk ? `长曲漂移(>${fmtTime(focusDrift.driftHoldSec)})` : "";
			if (passProb < minPassProb || predAcc < minAccGate) continue;

			const estPp = useEstimate ? guess.pp : estimateSinglePlayPp({
				bid, sr: m.sr, objects, rate, mods, acc01: predAcc / 100, ppData,
			});
			if (!(estPp > minNeededPp)) continue;

			const sim = simulateBpUpdate(ppData.bpList, bid, estPp, predAcc, bpLimit);
			if (sim.newRankInBp > bpLimit) continue;
			if (sim.deltaPp < minDeltaGate && (estPp - (curBest?.pp || floorPp)) < 12) continue;

			// In BP200 mode, prioritize scores landing in the #101-#200 band (or strong unranked upgrades)
			if (isBp200 && sim.newRankInBp <= 85 && ppData.bpList.length >= 150) continue;

			const tag = isBp200
				? (!curBest ? "BP200 新图补底" : `BP200 调速扩容 (${curBest.rate.toFixed(2)}x→${rate.toFixed(2)}x)`)
				: !curBest
					? (passProb >= 86 ? "新图入BP" : passProb <= 68 ? "破限新图冲榜" : "未入BP·新图冲榜")
					: Math.abs(curBest.rate - rate) >= 0.04
						? `NM 调速冲榜 (${curBest.rate.toFixed(2)}x→${rate.toFixed(2)}x)`
						: "同速提准度";

			// Tier-aligned scoring: ultra-safe prefers high passProb; aggressive prefers raw +ΔPP ceiling; gently favors drift-safe maps!
			const safetyExp = isUltraSafe ? 2.2 : isAggressive ? 0.35 : 1.0;
			const gainMetric = isBp200 ? (estPp - floorPp) * 0.25 + sim.deltaPp * 20 : sim.deltaPp;
			const driftScoreMult = drift.hasRisk ? 0.86 : 1.0;
			const score = gainMetric * Math.pow(passProb / 100, safetyExp) * driftScoreMult;

			if (!bestForMap || score > bestForMap._score) {
				bestForMap = {
					bid,
					title: m.title || `Beatmap #${bid}`,
					version: m.version || "",
					sr: m.sr,
					effSr,
					rate,
					mods: "NM",
					rawMods: "",
					durSec: effPlaySec,
					curPp: curBest?.pp || 0,
					curAcc: curBest?.acc || 0,
					predAcc,
					passProb,
					estPp,
					deltaPp: sim.deltaPp,
					deltaAcc: sim.deltaAcc,
					newRankInBp: sim.newRankInBp,
					tested,
					physicsTag,
					driftWarn,
					physModeled,
					tag,
					_score: score,
				};
			}
		}
		if (bestForMap) ppCandidates.push(bestForMap);
	}
	ppCandidates.sort((a, b) => (isBp200 ? (b.estPp - a.estPp) : (b._score - a._score)) || b.deltaPp - a.deltaPp);

	// 2. Accuracy Push Candidates with 3-tier dynamic Target Acc X% & Hit Confidence!
	const accCandidates = [];
	const startIdx = (isBp200 && ppData.bpList.length > 105) ? 100 : 0;
	const endIdx = Math.min(ppData.bpList.length, isBp200 ? 200 : 100);

	for (let idx = startIdx; idx < endIdx; idx++) {
		const bp = ppData.bpList[idx];
		if (String(bp.mods || "").includes("HR")||frontBanned(bans,bp.bid,bp.rate,bp.mods)||frontWall(passStats,bp.bid,bp.rate,bp.mods)) continue;
		if (!spIsRateUnlocked(bp.rate || 1, rateBounds)) continue; // Respect Speed Prestige rate unlock bounds!
		const maxCurAcc = accTier === "limit" ? 98.6 : accTier === "normal" ? 97.9 : 97.2;
		if (bp.acc >= maxCurAcc || bp.acc < 85.0) continue;

		const m = metaCache.get(bp.bid);
		if (isLovedOrUnranked(bp.bid, m)) continue;
		const sr = bp.sr || Number(m?.sr || 0);
		const objects = bp.objects || Number(m?.objects || 1200);
		const durSec = bp.dur || normalizeDurSec(m?.dur || 0) || 150;
		const lnRatio = clamp(Number(bp.lnRatio ?? m?.lnRatio ?? 0), 0, 1);

		const pred = sr > 0
			? predictPushAccAndPass({ bid: bp.bid, sr, lnRatio, durSec, rate: bp.rate, mods: bp.mods, passStats, sortedSamples, botProfile })
			: { predAcc: Math.min(98.0, bp.acc + 1.4), accStd: 1.3, passProb: 90, effSr: 0 };

		const std = clamp(Number(pred.accStd || 1.3), 0.75, 2.4);
		let targetAcc;
		if (accTier === "safe") {
			const baseT = pred.predAcc > bp.acc + 0.45 ? (bp.acc * 0.25 + pred.predAcc * 0.75) : (bp.acc + 0.55 * std);
			const hiT = Math.min(98.2, bp.acc + 1.6);
			targetAcc = clamp(baseT, Math.min(bp.acc + 0.45, hiT), hiT);
		} else if (accTier === "limit") {
			const baseT = Math.max(pred.predAcc + 1.25 * std, bp.acc + 1.65 * std);
			const hiT = Math.min(99.5, bp.acc + 4.2);
			targetAcc = clamp(baseT, Math.min(bp.acc + 1.35, hiT), hiT);
		} else {
			const baseT = Math.max(pred.predAcc + 0.45 * std, bp.acc + 1.0 * std);
			const hiT = Math.min(98.9, bp.acc + 2.8);
			targetAcc = clamp(baseT, Math.min(bp.acc + 0.8, hiT), hiT);
		}

		const accGap = targetAcc - bp.acc;
		if (accGap < 0.42) continue;

		const effPlaySec = Math.max(20, durSec / Math.max(0.5, bp.rate || 1));
		const drift = focusDrift ? focusDrift.evalDuration(effPlaySec) : { hasRisk: false, accDrop: 0, passDropPct: 0 };
		const effPassProb = clamp(Math.round((pred.passProb ?? 85) - drift.passDropPct * 0.5), 5, 99);
		if (effPassProb < Math.max(60, minPassProb - 10)) continue;
		const driftWarn = drift.hasRisk ? `长曲漂移(>${fmtTime(focusDrift.driftHoldSec)})` : "";
		const centerForProb = Math.max(pred.predAcc - drift.accDrop * 0.55, bp.acc + 0.20);
		const hitProb = normalHitProbPct(targetAcc, centerForProb, std);
		if (accTier === "safe" && hitProb < 55) continue;

		const estNewPp = estimateSinglePlayPp({
			bid: bp.bid, sr, objects, rate: bp.rate, mods: bp.mods, acc01: targetAcc / 100, ppData,
		});
		if (estNewPp <= bp.pp + 1.5) continue;

		const sim = simulateBpUpdate(ppData.bpList, bp.bid, estNewPp, targetAcc, bpLimit);
		const singleGainPp = estNewPp - bp.pp;
		if (!isBp200 && sim.deltaPp < 0.08 && sim.deltaAcc < 0.002) continue;
		if (isBp200 && singleGainPp < 6) continue;

		const rankScore = accTier === "safe"
			? (sim.deltaPp * 1.4 + singleGainPp * 0.08 + sim.deltaAcc * 40) * (hitProb / 100)
			: accTier === "limit"
				? (sim.deltaPp * 2.0 + singleGainPp * 0.14 + sim.deltaAcc * 30)
				: (sim.deltaPp * 1.6 + singleGainPp * 0.10 + sim.deltaAcc * 45) * (0.55 + 0.45 * (hitProb / 100));

		accCandidates.push({
			bid: bp.bid,
			bpIndex: idx + 1,
			title: bp.title,
			version: bp.version,
			rate: bp.rate,
			mods: bp.mods || "NM",
			rawMods: bp.mods,
			curAcc: bp.acc,
			targetAcc,
			accGap,
			hitProb,
			curPp: bp.pp,
			estPp: estNewPp,
			singleGainPp,
			deltaPp: sim.deltaPp,
			deltaAcc: sim.deltaAcc,
			newRankInBp: sim.newRankInBp,
			passProb: effPassProb,
			physicsTag: pred.physicsTag || "",
			driftWarn,
			physModeled: Boolean(pred.physModeled),
			miss: bp.miss,
			_score: rankScore * (drift.hasRisk ? 0.88 : 1.0),
		});
	}
	accCandidates.sort((a, b) => b._score - a._score);

	return {
		ppPush: ppCandidates.slice(0, 30),
		accPush: accCandidates.slice(0, 30),
	};
}

// ─── Official Skills, Prestige, Genes (Climaxx/Overdrive) & Read-Only Queue ETA Engine ───
function makeCubicEase(x1, y1, x2, y2) {
	const cx = 3 * x1;
	const bx = 3 * (x2 - x1) - cx;
	const ax = 1 - cx - bx;
	const cy = 3 * y1;
	const by = 3 * (y2 - y1) - cy;
	const ay = 1 - cy - by;
	const xAt = (t) => ((ax * t + bx) * t + cx) * t;
	const yAt = (t) => ((ay * t + by) * t + cy) * t;
	return (x) => {
		if (x <= 0) return 0;
		if (x >= 1) return 1;
		let t = x;
		for (let i = 0; i < 32; i++) {
			const off = xAt(t) - x;
			if (Math.abs(off) < 1e-5) return yAt(t);
			const slope = (3 * ax * t + 2 * bx) * t + cx;
			if (Math.abs(slope) < 1e-5) break;
			t -= off / slope;
		}
		let lo = 0, hi = 1;
		for (t = x; Math.abs(xAt(t) - x) >= 1e-5 && hi - lo > 1e-12; t = (lo + hi) / 2) {
			if (x > xAt(t)) lo = t;
			else hi = t;
		}
		return yAt(t);
	};
}
const SP_EASE_LOW = makeCubicEase(0.1, 0.4, 0.95, 0);
const SP_EASE_HIGH = makeCubicEase(0.5, 0, 1, 0.4);
const SP_XP_BELOW_CACHE = [0];

function spXpForLevel(level) {
	const lv = Math.max(0, Math.floor(Number(level) || 0));
	if (lv < 100) {
		return 100 + SP_EASE_LOW(lv / 100) * 9900 + SP_EASE_HIGH((lv - 60) / 40) * 90000;
	}
	return (1.25 ** Math.floor((lv - 100) / 10)) * (((lv - 99) * (lv - 98)) / 2) * 1e7 + 1e5;
}

function spXpBelow(level) {
	const top = clamp(Math.ceil(Number(level) || 0), 0, 5000);
	while (SP_XP_BELOW_CACHE.length <= top) {
		SP_XP_BELOW_CACHE.push(SP_XP_BELOW_CACHE[SP_XP_BELOW_CACHE.length - 1] + spXpForLevel(SP_XP_BELOW_CACHE.length - 1));
	}
	return SP_XP_BELOW_CACHE[top];
}

function spXpAtFloatLevel(lvlFloat) {
	const lv = Math.max(0, Number(lvlFloat) || 0);
	const fl = Math.floor(lv);
	const frac = lv - fl;
	if (frac <= 1e-13) return spXpBelow(fl);
	const xpIn = frac * spXpForLevel(fl);
	return spXpBelow(fl) + (xpIn <= 1.05 ? 1 : Math.ceil(xpIn));
}

// ─── SmartUpgrades Dual-Algorithm Engine (FarmHelper + Optimal Prestige Routes) ───
const SP_SU_LV_CB = makeCubicEase(0, 0.8, 0.4, 1);
const SP_SU_OPT_ROUTES_RAW = [[0,"8,19.3366,m,m,m,m,m,m,m;10,30,20.0005,30.0004,81.9107,89.4923,97.7444,88,80.0001,m;10,38,c,81.3564,89.9666,100.0567,100.2265,c,c,m;10,36.971,29.74,85.6075,95.921,100.1531,100.524,100.3164,c,m;10,39,c,90.9759,100.0893,100.4103,101.0792,100.3164,c,m;11,88.1752,c,91.3859,100.1733,100.646,101.2839,101.0089,c,m;12,89.2244,c,95.2725,100.2447,100.8973,101.5376,101.3902,c,m;12,90.6382,c,100.091,100.4417,101.1711,102.0525,101.3902,c,m;13,91.8372,82.2491,100.1226,100.5603,101.3062,102.2491,102.018,c,m;14,93.0621,85,100.1687,100.7407,101.517,102.5675,102.2615,c,m;14,94.5073,87,100.2193,100.9415,101.7524,102.9183,102.5583,c,m;14,96.6146,90,100.3108,101.1084,102.1059,103.3753,102.5583,c,m;16,100.0711,c,100.5601,101.4189,102.6287,104.0732,c,c,m;16,100.0711,c,100.6291,101.5209,102.8175,104.4018,101.0732,c,m;16,100.0711,c,100.6831,101.5999,102.9662,104.6123,103.0732,c,m;18,100.0987,c,100.7757,101.7197,103.1013,104.8436,103.7662,c,m;18,100.0987,c,100.8576,101.8457,103.2502,105.1325,103.7662,c,m;18,100.0831,100.1555,101.0188,102.0507,103.5079,105.4954,103.7662,c,m;18,100.0937,100.1928,101.0796,102.1776,103.7858,105.9077,103.7662,c,m;20,100.0885,100.1743,101.0493,102.114,103.6461,105.6999,105.552,c,m;20,100.0991,100.1873,101.0795,102.1817,103.8018,105.9346,106.0072,c,m;20,100.1093,100.2506,101.1749,102.3792,104.1545,106.4296,106.0072,c,m;20,100.1238,100.3067,101.2689,102.5802,104.4531,106.9339,106.0072,c,m;23,100.1446,100.3852,101.4033,102.8578,104.85,107.441,105.6809,c,m;23,100.1416,100.3739,101.3849,102.8256,104.8058,107.4056,106.96,c,m;23,100.1532,100.4286,101.4769,103.0192,105.0934,107.8443,106.96,c,m;23,100.1674,100.4906,101.5844,103.1612,105.3493,108.2568,106.96,c,m;25,100.173,100.5117,101.623,103.2063,105.4139,108.343,107.7599,c,m;25,100.1845,100.5681,101.7204,103.3422,105.6773,108.7472,107.7599,c,m;27,100.212,100.6932,101.9431,103.6252,106.1213,109.3527,106.8988,c,m;28,100.1924,100.6004,101.7853,103.4339,105.8458,109.0012,109.1958,c,m;28,100.2101,100.6891,101.9355,103.6316,106.154,109.4421,109.1958,c,m;28,100.2276,100.7752,102.0456,103.8417,106.443,109.9172,109.1958,c,m;28,100.2457,100.8666,102.1288,104.0459,106.7566,110.2654,109.1958,c,m;28,100.264,100.9615,102.2159,104.2056,107.0692,110.629,109.1958,c,m;30,100.2829,101.0214,102.3061,104.3488,107.2615,110.8694,109.7963,c,m"],[5,"8,19,m,m,m,m,m,m,m;10,29.9527,20.0005,30.0004,81.8441,89.4705,97.7868,88,80.0001,m;10,33.1978,26,81.2784,89.9407,100.0565,100.2265,c,c,m;10,33.5267,25.5304,85.5344,96.0411,100.1542,100.5301,100.3091,c,m;11,35,c,89.527,100.067,100.3292,100.9956,100.7157,c,m;11,88,c,91.3223,100.1714,100.6423,101.2843,101.0089,c,m;12,89.3019,c,96.1427,100.2598,100.9537,101.5957,101.3022,c,m;12,90.4046,80.5206,100.0899,100.4395,101.1701,102.0525,101.3902,c,m;13,91.4643,82.752,100.1227,100.5641,101.3133,102.2647,101.9943,c,m;14,93.0621,85,100.1687,100.7407,101.517,102.5675,102.2615,c,m;14,94.0692,87,100.2154,100.9322,101.7468,102.9186,102.5583,c,m;15,97.3617,91.4271,100.3548,101.1726,102.225,103.5984,101.3007,c,m;16,100.0607,c,100.5016,101.3497,102.5097,104.058,101.0732,c,m;16,94.4885,100.0728,100.4575,101.2945,102.4216,103.937,103.6952,c,m;16,95.8581,100.1008,100.5829,101.4667,102.7321,104.3405,103.7269,c,m;18,100.0886,c,100.7177,101.6475,103.0301,104.7264,103.7662,c,m;18,100.0987,c,100.8532,101.8423,103.2484,105.1319,103.7662,c,m;18,100.0794,100.1551,101.0166,102.048,103.5055,105.4951,103.7662,c,m;18,100.0898,100.192,101.0769,102.1744,103.7829,105.9074,103.7662,c,m;20,100.0885,100.1743,101.0493,102.114,103.6461,105.6999,105.552,c,m;20,100.0921,100.2004,101.0906,102.2034,103.8468,106.002,105.9102,c,m;20,100.1051,100.2492,101.1717,102.3752,104.1518,106.4287,106.0072,c,m;20,100.1192,100.3049,101.2651,102.5757,104.4501,106.933,106.0072,c,m;23,100.1338,100.3648,101.3671,102.7966,104.7812,107.3855,105.6809,c,m;23,100.1344,100.3675,101.3717,102.8067,104.7963,107.4055,106.96,c,m;23,100.148,100.4256,101.4718,103.0155,105.0904,107.8433,106.96,c,m;23,100.1619,100.487,101.5788,103.1572,105.346,108.2559,106.96,c,m;25,100.1649,100.5008,101.603,103.1893,105.4042,108.3429,107.7599,c,m;25,100.1787,100.5639,101.714,103.3376,105.6734,108.7461,107.7599,c,m;27,100.2006,100.6685,101.9005,103.5889,106.0992,109.3564,106.8988,c,m;28,100.1869,100.6028,101.7831,103.4304,105.8424,108.9997,109.1958,c,m;28,100.2038,100.6839,101.928,103.6262,106.1505,109.4407,109.1958,c,m;28,100.2209,100.7693,102.0415,103.8357,106.4391,109.9158,109.1958,c,m;28,100.2387,100.8599,102.1243,104.0415,106.7524,110.2645,109.1958,c,m;28,100.2566,100.9539,102.211,104.2008,107.0657,110.6281,109.1958,c,m;30,100.2631,100.9886,102.2431,104.26,107.162,110.7639,109.7963,c,m"],[10,"8,19,m,m,m,m,m,m,m;10,29,20.0005,30.0004,81.7732,89.4427,97.7997,88,80.0001,m;10,31,21.799,81.1902,89.9186,100.0562,100.2264,c,c,m;10,32.0387,c,85.3995,95.8984,100.1534,100.5302,100.3091,c,m;11,35,c,89.8464,100.072,100.3493,101.0196,100.6208,c,m;11,87.7113,c,91.3836,100.1701,100.6406,101.2845,101.0089,c,m;12,89.3019,c,95.9188,100.2587,100.953,101.5969,101.3009,c,m;12,90.0702,80.7958,100.0888,100.4372,101.169,102.0525,101.3902,c,m;13,91.1249,82.9913,100.1213,100.5613,101.3119,102.2647,101.9943,c,m;14,93.0621,85,100.1687,100.7407,101.517,102.5675,102.2615,c,m;14,93.769,87,100.2132,100.9275,101.7444,102.9182,102.5583,c,m;15,96.7908,91.914,100.3511,101.1701,102.2232,103.5986,101.3007,c,m;16,100.058,c,100.4977,101.3467,102.5076,104.0582,101.0732,c,m;16,94.2214,100.0716,100.4547,101.2927,102.4211,103.9393,103.6926,c,m;16,95.5773,100.0992,100.5785,101.4634,102.7294,104.3401,103.7269,c,m;18,100.0854,c,100.712,101.6431,103.028,104.726,103.7662,c,m;18,100.0987,c,100.849,101.839,103.2466,105.1313,103.7662,c,m;18,100.076,100.1546,101.0143,102.0453,103.503,105.4948,103.7662,c,m;18,100.0861,100.1912,101.0743,102.1713,103.7801,105.9071,103.7662,c,m;20,100.0885,100.1743,101.0493,102.114,103.6461,105.6999,105.552,c,m;20,100.0884,100.1995,101.0879,102.2002,103.8438,106.0017,105.9102,c,m;20,100.1011,100.2478,101.1684,102.3713,104.1491,106.428,106.0072,c,m;20,100.1149,100.3029,101.2613,102.5711,104.4471,106.9323,106.0072,c,m;23,100.1292,100.3623,101.3627,102.7914,104.7778,107.3849,105.6809,c,m;23,100.1298,100.3649,101.3673,102.8012,104.7927,107.4046,106.96,c,m;23,100.1431,100.4225,101.4668,103.0119,105.0875,107.8424,106.96,c,m;23,100.1567,100.4835,101.5732,103.1531,105.3428,108.2552,106.96,c,m;25,100.1597,100.4971,101.5972,103.1851,105.4008,108.3419,107.7599,c,m;25,100.1732,100.5596,101.7076,103.333,105.6697,108.745,107.7599,c,m;27,100.1947,100.6634,101.8932,103.5836,106.0961,109.3557,106.8988,c,m;28,100.1813,100.5981,101.7762,103.4253,105.8381,108.9982,109.1958,c,m;28,100.1978,100.6785,101.9204,103.6205,106.147,109.4394,109.1958,c,m;28,100.2146,100.7631,102.0373,103.8295,106.4353,109.9145,109.1958,c,m;30,100.2304,100.8442,102.1116,104.0223,106.7174,110.2299,109.2122,c,m;30,100.2469,100.9314,102.1921,104.1705,107.0209,110.5691,109.2122,c,m;30,100.256,100.9805,102.2378,104.2548,107.1582,110.7629,109.7963,c,m"],[15,"8,19,m,m,m,m,m,m,m;10,27.9894,20.0005,30.0004,81.6863,89.3921,97.784,88.1966,80.0001,m;10,29,20.0005,81.1024,89.8881,100.056,100.2264,c,c,m;10,32,c,85.3054,95.8437,100.1528,100.5301,100.3091,c,m;11,35,c,89.7762,100.0716,100.3489,101.02,100.6197,c,m;11,87.4236,c,91.4491,100.1689,100.639,101.2846,101.0089,c,m;12,89.0648,c,95.9172,100.257,100.9506,101.5968,101.3009,c,m;12,89.9355,80.7081,100.0878,100.4352,101.1681,102.0525,101.3902,c,m;13,90.9602,82.9435,100.1201,100.5587,101.3106,102.2645,101.9943,c,m;14,93.0621,85,100.1687,100.7407,101.517,102.5675,102.2615,c,m;14,93.4527,87.0814,100.2111,100.9231,101.7421,102.9178,102.5583,c,m;15,96.4743,92,100.348,101.1679,102.2217,103.5987,101.3007,c,m;16,100.0554,c,100.4941,101.3439,102.5057,104.0584,101.0732,c,m;16,93.9817,100.0703,100.4513,101.2902,102.419,103.9386,103.6926,c,m;16,95.3158,100.0976,100.5744,101.4603,102.7269,104.3397,103.7269,c,m;18,100.0823,c,100.7065,101.6389,103.0261,104.7257,103.7662,c,m;18,100.0987,c,100.845,101.8359,103.2449,105.1308,103.7662,c,m;18,100.0727,100.154,101.0121,102.0428,103.5006,105.4946,103.7662,c,m;18,100.0827,100.1903,101.0718,102.1684,103.7773,105.9069,103.7662,c,m;20,100.0792,100.1719,101.042,102.1045,103.6345,105.6922,105.5667,c,m;20,100.0849,100.1985,101.0853,102.1969,103.8405,106.001,105.9102,c,m;20,100.0974,100.2464,101.1653,102.3675,104.1466,106.4272,106.0072,c,m;22,100.1061,100.2815,101.2245,102.4948,104.3366,106.7488,106.3435,c,m;22,100.119,100.3345,101.3148,102.6907,104.6304,107.1931,106.3435,c,m;23,100.1255,100.3625,101.363,102.7961,104.7892,107.4037,106.96,c,m;23,100.1386,100.4196,101.462,103.0084,105.0847,107.8415,106.96,c,m;23,100.152,100.48,101.5679,103.1493,105.3398,108.2545,106.96,c,m;25,100.1549,100.4935,101.5917,103.1811,105.3975,108.341,107.7599,c,m;25,100.1681,100.5555,101.7015,103.3286,105.6661,108.7441,107.7599,c,m;27,100.1893,100.6584,101.8862,103.5786,106.0932,109.3551,106.8988,c,m;28,100.176,100.5936,101.7696,103.4204,105.8341,108.9968,109.1958,c,m;28,100.1922,100.6733,101.9131,103.6152,106.1436,109.4383,109.1958,c,m;28,100.2088,100.7572,102.0332,103.8236,106.4316,109.9133,109.1958,c,m;30,100.2242,100.8376,102.1071,104.0179,106.7134,110.2291,109.2122,c,m;30,100.2404,100.9241,102.1874,104.1658,107.0176,110.5683,109.2122,c,m;30,100.2494,100.9728,102.2327,104.2499,107.1547,110.762,109.7963,c,m"],[20,"8,19,m,m,m,m,m,m,m;10,26,20.0005,30.0004,81.5952,89.3407,97.7696,88.4533,80.0001,m;10,28.9068,20.0005,81.0208,89.846,100.0558,100.2264,c,c,m;10,31,c,85.2005,95.7907,100.1522,100.53,100.3091,c,m;11,34.9883,c,89.699,100.071,100.348,101.02,100.6197,c,m;11,87.1525,c,91.5083,100.1677,100.6375,101.2847,101.0089,c,m;12,88.9473,79,95.8571,100.2556,100.9485,101.5966,101.3009,c,m;12,89.6234,80.9425,100.0868,100.4332,101.1671,102.0526,101.3902,c,m;13,90.664,83,100.1188,100.5561,101.3093,102.2644,101.9943,c,m;14,93.0621,85,100.1687,100.7407,101.517,102.5675,102.2615,c,m;14,93.1469,87.2208,100.2091,100.919,101.74,102.9174,102.5583,c,m;15,96.1958,92,100.3451,101.1659,102.2202,103.5987,101.3007,c,m;16,100.053,c,100.4906,101.3412,102.5038,104.0586,101.0732,c,m;16,93.7222,100.0691,100.4481,101.2877,102.417,103.9381,103.6926,c,m;16,95.0719,100.0961,100.5705,101.4573,102.7245,104.3393,103.7269,c,m;18,100.0794,c,100.7013,101.6348,103.0242,104.7254,103.7662,c,m;18,100.0956,c,100.8388,101.8312,103.2428,105.1306,103.7662,c,m;18,100.0697,100.1535,101.0101,102.0403,103.4983,105.4943,103.7662,c,m;18,100.0795,100.1895,101.0694,102.1656,103.7748,105.9067,103.7662,c,m;20,100.0792,100.1719,101.042,102.1045,103.6345,105.6922,105.5667,c,m;20,100.0816,100.1975,101.0827,102.1938,103.8373,106.0003,105.9102,c,m;20,100.0939,100.245,101.1623,102.3639,104.1442,106.4265,106.0072,c,m;22,100.1025,100.2798,101.2212,102.4909,104.3338,106.748,106.3435,c,m;22,100.1151,100.3323,101.311,102.6862,104.6274,107.1924,106.3435,c,m;23,100.1216,100.3601,101.359,102.7912,104.7858,107.4029,106.96,c,m;23,100.1344,100.4168,101.4575,103.0052,105.0821,107.8407,106.96,c,m;23,100.1475,100.4767,101.5629,103.1457,105.3369,108.2538,106.96,c,m;25,100.1504,100.4901,101.5865,103.1773,105.3944,108.3401,107.7599,c,m;25,100.1634,100.5515,101.6958,103.3244,105.6627,108.7432,107.7599,c,m;27,100.1842,100.6537,101.8796,103.5739,106.0904,109.3545,106.8988,c,m;28,100.1711,100.5893,101.7635,103.4159,105.8303,108.9954,109.1958,c,m;28,100.1871,100.6684,101.9062,103.6101,106.1405,109.4371,109.1958,c,m;28,100.2033,100.7516,102.0294,103.8181,106.4282,109.9122,109.1958,c,m;30,100.2185,100.8313,102.103,104.0138,106.7096,110.2283,109.2122,c,m;30,100.2344,100.9172,102.1828,104.1614,107.0144,110.5675,109.2122,c,m;30,100.2432,100.9654,102.228,104.2452,107.1513,110.7611,109.7963,c,m"],[25,"8,18.9103,m,m,m,m,m,m,m;10,26,20.0005,30.0004,81.5132,89.2846,97.7432,88.6257,80.0001,m;10,28,20.0005,81,89.8053,100.0556,100.2264,c,c,m;10,30.6723,c,85.1112,95.741,100.1517,100.5299,100.3091,c,m;11,34,c,89.6108,100.0704,100.347,101.02,100.6197,c,m;11,87,c,91.4972,100.1667,100.6361,101.2847,101.0089,c,m;12,88.6455,79,95.8588,100.2541,100.9462,101.5966,101.3009,c,m;12,89.3476,81,100.0859,100.4312,101.1662,102.0526,101.3902,c,m;13,90.3951,83,100.1176,100.5535,101.308,102.2643,101.9943,c,m;14,93.0621,85,100.1687,100.7407,101.517,102.5675,102.2615,c,m;14,92.9279,87.2501,100.2073,100.9152,101.738,102.917,102.5583,c,m;15,100.0632,c,100.3802,101.1953,102.2337,103.5805,101.3007,c,m;16,100.0508,c,100.4873,101.3386,102.502,104.0588,101.0732,c,m;16,93.479,100.0679,100.4451,101.2854,102.4151,103.9375,103.6926,c,m;16,94.7923,100.0947,100.5667,101.4544,102.7222,104.3389,103.7269,c,m;18,100.0768,c,100.6964,101.631,103.0224,104.7251,103.7662,c,m;18,100.0926,c,100.8329,101.8267,103.2407,105.1304,103.7662,c,m;18,100.0669,100.1529,101.0081,102.038,103.4961,105.4941,103.7662,c,m;18,100.0765,100.1886,101.0672,102.1629,103.7723,105.9065,103.7662,c,m;20,100.0792,100.1719,101.042,102.1045,103.6345,105.6922,105.5667,c,m;20,100.0786,100.1965,101.0803,102.1909,103.8344,105.9995,105.9102,c,m;20,100.0906,100.2437,101.1595,102.3605,104.142,106.4259,106.0072,c,m;22,100.0991,100.2781,101.2181,102.4871,104.3313,106.7471,106.3435,c,m;22,100.1115,100.3303,101.3075,102.6819,104.6245,107.1918,106.3435,c,m;23,100.1179,100.3578,101.3552,102.7866,104.7827,107.4021,106.96,c,m;23,100.1305,100.4141,101.4532,103.0021,105.0796,107.8398,106.96,c,m;23,100.1434,100.4735,101.5581,103.1422,105.3341,108.2532,106.96,c,m;25,100.1462,100.4867,101.5815,103.1737,105.3915,108.3392,107.7599,c,m;26,100.1572,100.5396,101.6757,103.3006,105.6232,108.6877,107.8851,c,m;27,100.1794,100.6492,101.8734,103.5693,106.0877,109.354,106.8988,c,m;28,100.1666,100.5851,101.7575,103.4115,105.8266,108.9941,109.1958,c,m;28,100.1822,100.6636,101.8996,103.6053,106.1375,109.4361,109.1958,c,m;28,100.1982,100.7463,102.0258,103.8127,106.4249,109.9111,109.1958,c,m;30,100.2131,100.8253,102.099,104.0099,106.706,110.2275,109.2122,c,m;30,100.2288,100.9105,102.1785,104.1571,107.0114,110.5667,109.2122,c,m;30,100.2374,100.9584,102.2234,104.2407,107.1481,110.7602,109.7963,c,m"],[30,"8,18.5845,m,m,m,m,m,m,m;10,25.2963,20.0005,30.0004,81.4376,89.2389,97.7268,88.8038,80.0001,m;10,28,20.0005,81,89.7599,100.0553,100.2265,c,c,m;10,30,20.0005,85.02,95.6927,100.1511,100.5298,100.3091,c,m;11,33.1774,c,89.5283,100.0697,100.3462,101.0199,100.6197,c,m;11,86.827,c,91.4965,100.1657,100.6348,101.2848,101.0089,c,m;12,88.3623,79,95.8583,100.2525,100.9441,101.5965,101.3009,c,m;12,89.1009,81,100.0849,100.4293,101.1653,102.0526,101.3902,c,m;13,90.1426,83,100.1164,100.5511,101.3068,102.2642,101.9943,c,m;14,93.0621,85,100.1687,100.7407,101.517,102.5675,102.2615,c,m;14,92.6397,87.3646,100.2055,100.9114,101.736,102.9167,102.5583,c,m;15,100.0632,c,100.3783,101.194,102.2327,103.5803,101.3007,c,m;16,100.0487,c,100.4841,101.3362,102.5003,104.059,101.0732,c,m;16,93.2501,100.0669,100.4422,101.2832,102.4133,103.9369,103.6926,c,m;17,100.0782,c,100.7238,101.6665,103.0601,104.7559,101.373,c,m;18,100.0742,c,100.6916,101.6274,103.0207,104.7248,103.7662,c,m;18,100.0899,c,100.8272,101.8224,103.2387,105.1302,103.7662,c,m;18,100.0646,100.1521,101.0063,102.0359,103.4941,105.4939,103.7662,c,m;18,100.0738,100.1877,101.065,102.1604,103.7699,105.9063,103.7662,c,m;20,100.0792,100.1719,101.042,102.1045,103.6345,105.6922,105.5667,c,m;20,100.0758,100.1955,101.078,102.1881,103.8315,105.9987,105.9102,c,m;20,100.0876,100.2423,101.1568,102.3573,104.1398,106.4252,106.0072,c,m;22,100.096,100.2765,101.2151,102.4835,104.3288,106.7464,106.3435,c,m;22,100.1081,100.3283,101.3041,102.6778,104.6217,107.1912,106.3435,c,m;23,100.1144,100.3556,101.3515,102.7821,104.7797,107.4013,106.96,c,m;23,100.1268,100.4114,101.4491,102.998,105.0772,107.8391,106.96,c,m;23,100.1395,100.4705,101.5535,103.1389,105.3315,108.2526,106.96,c,m;25,100.1422,100.4836,101.5768,103.1702,105.3886,108.3384,107.7599,c,m;26,100.1531,100.536,101.6705,103.2968,105.6201,108.6868,107.8851,c,m;27,100.1749,100.6448,101.8674,103.565,106.0852,109.3535,106.8988,c,m;28,100.1623,100.5812,101.7519,103.4074,105.8231,108.9929,109.1958,c,m;28,100.1777,100.659,101.8934,103.6007,106.1346,109.435,109.1958,c,m;28,100.1934,100.7411,102.0223,103.8077,106.4218,109.9101,109.1958,c,m;30,100.2081,100.8196,102.0952,104.0062,106.7026,110.2268,109.2122,c,m;30,100.2235,100.9042,102.1744,104.1531,107.0085,110.566,109.2122,c,m;30,100.2319,100.9517,102.2191,104.2365,107.145,110.7594,109.7963,c,m"],[40,"8,16.1571,m,m,m,m,m,m,m;10,25,20.0005,30.0004,81.3071,89.1589,97.701,89,80.0001,m;10,27,20.0005,80.8611,89.69,100.0549,100.2266,c,c,m;10,29,20.0005,85,95.6068,100.1503,100.5295,100.3091,c,m;11,32,c,89.3792,100.0686,100.3445,101.0198,100.6197,c,m;11,86.3599,c,91.5769,100.1637,100.6321,101.285,101.0089,c,m;12,88,79,95.8001,100.25,100.9403,101.5962,101.3009,c,m;12,88.7856,81,100.0833,100.426,101.1637,102.0526,101.3902,c,m;13,89.8023,83,100.1144,100.5468,101.3047,102.2639,101.9943,c,m;14,93.0621,85,100.1687,100.7407,101.517,102.5675,102.2615,c,m;14,92.106,87.5743,100.2022,100.9044,101.7323,102.916,102.5583,c,m;15,94.956,92.4041,100.3345,101.1584,102.2148,103.5989,101.3007,c,m;16,100.0487,c,100.4799,101.3332,102.4979,104.0587,101.0732,c,m;16,92.872,100.0669,100.4376,101.2797,102.4103,103.9357,103.6926,c,m;17,100.0593,c,100.5954,101.4961,102.7986,104.4352,103.3088,c,m;18,100.0696,c,100.6827,101.6205,103.0175,104.7242,103.7662,c,m;18,100.0848,c,100.8166,101.8143,103.235,105.1298,103.7662,c,m;18,100.0646,100.1478,101.0034,102.0325,103.4907,105.4932,103.7662,c,m;18,100.0687,100.186,101.061,102.1557,103.7655,105.9059,103.7662,c,m;20,100.0792,100.1719,101.042,102.1045,103.6345,105.6922,105.5667,c,m;20,100.0706,100.1935,101.0737,102.1829,103.8262,105.9971,105.9102,c,m;20,100.0821,100.2397,101.1518,102.3512,104.1357,106.424,106.0072,c,m;22,100.0902,100.2734,101.2095,102.4767,104.3243,106.7449,106.3435,c,m;22,100.102,100.3245,101.2977,102.6701,104.6166,107.19,106.3435,c,m;23,100.108,100.3514,101.3447,102.7739,104.774,107.3999,106.96,c,m;24,100.1167,100.3909,101.4141,102.928,105.0063,107.7134,107.2459,c,m;24,100.1286,100.4467,101.513,103.0897,105.2479,108.1331,107.2459,c,m;25,100.135,100.4775,101.5679,103.1637,105.3834,108.3368,107.7599,c,m;26,100.1455,100.5291,101.6608,103.2897,105.6144,108.6852,107.8851,c,m;27,100.1667,100.6365,101.8562,103.557,106.0805,109.3525,106.8988,c,m;28,100.1544,100.5736,101.7414,103.3996,105.8166,108.9906,109.1958,c,m;28,100.1693,100.6504,101.8817,103.5921,106.1292,109.4331,109.1958,c,m;28,100.1846,100.7314,102.0159,103.7982,106.4159,109.9081,109.1958,c,m;30,100.1988,100.8087,102.088,103.9986,106.6961,110.2255,109.2122,c,m;30,100.2138,100.8922,102.1666,104.1456,107.0031,110.5647,109.2122,c,m;30,100.222,100.939,102.2109,104.2285,107.1392,110.7579,109.7963,c,m"],[50,"8,15.7613,m,m,m,m,m,m,m;10,24,20.0005,30.0004,81.1984,89.1038,97.6986,89.11,80.0001,m;10,26.3126,m,80.7067,89.6048,100.0543,100.2279,c,c,m;10,28.1794,20.0005,84.7041,95.3108,100.1452,100.5156,100.3419,c,m;11,31.2734,23,89.2616,100.0678,100.3431,101.0197,100.6197,c,m;11,86,c,91.608,100.1619,100.6297,101.2851,101.0089,c,m;12,87.5147,79.1283,95.7724,100.2475,100.9367,101.596,101.3009,c,m;12,88.3326,81.1039,100.0818,100.4228,101.1621,102.0526,101.3902,c,m;13,89.3319,83.1328,100.1124,100.5427,101.3026,102.2637,101.9943,c,m;14,90.4721,85.2919,100.1511,100.6987,101.4881,102.5456,102.3112,c,m;14,91.7328,87.6005,100.1993,100.8982,101.729,102.9154,102.5583,c,m;15,94.4622,92.5136,100.33,101.1553,102.2125,103.599,101.3007,c,m;16,100.0487,c,100.4761,101.3305,102.4957,104.0585,101.0732,c,m;16,92.4613,100.0669,100.4333,101.2764,102.4075,103.9347,103.6926,c,m;17,100.0554,c,100.5882,101.4906,102.7944,104.4349,103.3088,c,m;18,100.0654,c,100.6745,101.6142,103.0146,104.7237,103.7662,c,m;18,100.0802,c,100.8069,101.8069,103.2316,105.1295,103.7662,c,m;18,100.0646,100.1439,101.0008,102.0295,103.4877,105.4926,103.7662,c,m;18,100.0642,100.1843,101.0573,102.1513,103.7615,105.9056,103.7662,c,m;20,100.0792,100.1719,101.042,102.1045,103.6345,105.6922,105.5667,c,m;20,100.0661,100.1917,101.0698,102.1781,103.8213,105.9957,105.9102,c,m;20,100.0772,100.2372,101.1472,102.3457,104.132,106.4229,106.0072,c,m;22,100.085,100.2705,101.2044,102.4705,104.3201,106.7436,106.3435,c,m;22,100.0965,100.3208,101.2919,102.6631,104.6119,107.189,106.3435,c,m;23,100.1023,100.3474,101.3384,102.7663,104.7689,107.3986,106.96,c,m;24,100.1107,100.3864,101.4073,102.9196,105.0023,107.7119,107.2459,c,m;24,100.1223,100.4415,101.5054,103.0841,105.2435,108.1319,107.2459,c,m;25,100.1285,100.4718,101.5599,103.1578,105.3785,108.3354,107.7599,c,m;26,100.1388,100.5228,101.652,103.2833,105.6092,108.6837,107.8851,c,m;27,100.1593,100.6289,101.846,103.5496,106.0761,109.3516,106.8988,c,m;28,100.1474,100.5666,101.7318,103.3925,105.8106,108.9885,109.1958,c,m;28,100.1619,100.6425,101.871,103.5842,106.1243,109.4314,109.1958,c,m;28,100.1768,100.7224,102.0099,103.7895,106.4105,109.9063,109.1958,c,m;30,100.1906,100.7987,102.0816,103.9891,106.6902,110.2243,109.2122,c,m;30,100.2051,100.8811,102.1596,104.1387,106.9976,110.5635,109.2122,c,m;30,100.2131,100.9273,102.2035,104.2212,107.134,110.7565,109.7963,c,m"]];
let spSuParsedRoutes = null;
const spSuPlanCache = new Map();

const spSuMaxUpgrades = (prestige) => 10 + Math.max(0, Math.floor(prestige || 0));
const spSuUpgradeMinLv = (u) => (u < 10 ? (u + 1) * 10 : 100 + (u - 9));
const spSuUpgradeCost = (u) => (u < 10 ? 10 : 1);
const spSuUpgradeMinSpend = (u) => {
	const m = spSuUpgradeMinLv(u);
	return spXpBelow(m) - spXpBelow(m - spSuUpgradeCost(u));
};
const spSuLvFactor = (lv) => 1 + (1 - SP_SU_LV_CB(clamp(lv / 40, 0, 1))) * 2;
const spSuXpMult = (u, od, p) => {
	const odVal = Math.max(0, Number(od) || 0);
	const odMult = Math.max(1, Math.min(odVal, Math.pow(odVal, Math.log10(2)) * 2.5));
	return (1 + 0.1 * u * odMult) * Math.pow(1.1, p);
};

function spSuBuyUpgrade(s, bonus = 0) {
	const level = Math.max(0, s.level - spSuUpgradeCost(s.upgrades));
	const lvXp = spXpForLevel(s.level);
	const xp = lvXp > 0 ? (s.xp / lvXp) * spXpForLevel(level) : 0;
	const minSp = spSuUpgradeMinSpend(s.upgrades);
	const ratio = minSp > 0 ? (spXpBelow(s.level) + s.xp - spXpBelow(level) - xp) / minSp : 0;
	return {
		level,
		xp,
		upgrades: s.upgrades + 1,
		overdrive: s.overdrive + (ratio > 1 ? ratio * (1 + bonus) : 0),
		prestige: s.prestige,
	};
}

function spSuCycleCost(start, buyAt, target, bonus) {
	let s = start;
	let cost = 0;
	let mult = spSuXpMult(s.upgrades, s.overdrive, s.prestige);
	const grow = (lv) => {
		let at = s.level;
		let xp = s.xp;
		while (at < lv) {
			const left = spXpForLevel(at) - xp;
			cost += left / Math.max(1e-9, mult * spSuLvFactor(at));
			at++;
			xp = 0;
		}
		if (at !== s.level) s = { ...s, level: at, xp: 0 };
	};
	const bought = [];
	const maxU = spSuMaxUpgrades(s.prestige);
	for (const at of buyAt) {
		if (s.upgrades >= maxU) break;
		grow(Math.max(at, spSuUpgradeMinLv(s.upgrades)));
		if (s.xp === 0) {
			const extra = spXpForLevel(s.level) * 1e-3;
			cost += extra / Math.max(1e-9, mult * spSuLvFactor(s.level));
			s = { ...s, xp: extra };
		}
		bought.push({ upgrade: s.upgrades + 1, level: s.level });
		s = spSuBuyUpgrade(s, bonus);
		mult = spSuXpMult(s.upgrades, s.overdrive, s.prestige);
	}
	grow(target);
	return { cost, bought };
}

function spSuSearchFarmHelper(start, target, bonus) {
	const slots = spSuMaxUpgrades(start.prestige) - start.upgrades;
	let best = spSuCycleCost(start, [], target, bonus);
	for (let n = 1; n <= slots; n++) {
		const ks = Array.from({ length: n }, (_, i) => start.upgrades + i);
		const lo = ks.map((k) => spSuUpgradeMinLv(k));
		const hi = ks.map((k) => Math.max(target, spSuUpgradeMinLv(k)));
		for (const init of [lo, hi, ks.map((_, i) => (i < 2 ? lo[i] : hi[i]))]) {
			let at = [...init];
			let cost = spSuCycleCost(start, at, target, bonus).cost;
			for (let improved = true; improved;) {
				improved = false;
				for (let i = 0; i < n; i++) {
					for (const d of [-10, -3, -1, 1, 3, 10]) {
						const lv = clamp(at[i] + d, lo[i], hi[i]);
						if (lv === at[i]) continue;
						const tryAt = [...at];
						tryAt[i] = lv;
						const c = spSuCycleCost(start, tryAt, target, bonus).cost;
						if (c < cost - 1e-9) {
							at = tryAt;
							cost = c;
							improved = true;
						}
					}
				}
			}
			const r = spSuCycleCost(start, at, target, bonus);
			if (r.cost < best.cost) best = r;
		}
	}
	return best;
}

function spSuEnsureOptRoutes() {
	if (spSuParsedRoutes) return spSuParsedRoutes;
	spSuParsedRoutes = SP_SU_OPT_ROUTES_RAW.map(([od, raw]) => ({
		od,
		cols: raw.split(";").map((col) => {
			const toks = col.split(",");
			const n = parseInt(toks[0], 10);
			const targets = [];
			const chained = [];
			let prev = null;
			for (let k = 0; k < n; k++) {
				const minL = spSuUpgradeMinLv(k);
				if (k < 9) {
					const t = toks[k + 1];
					if (t === "c") {
						const val = prev - spSuUpgradeCost(k - 1);
						targets.push(val);
						chained.push(true);
						prev = val;
					} else if (t === "m") {
						const val = minL + 1 / spXpForLevel(minL);
						targets.push(val);
						chained.push(false);
						prev = val;
					} else {
						const val = parseFloat(t);
						targets.push(val);
						chained.push(false);
						prev = val;
					}
				} else {
					const val = minL + 1 / spXpForLevel(minL);
					targets.push(val);
					chained.push(false);
					prev = val;
				}
			}
			return { n, targets, chained };
		}),
	}));
	return spSuParsedRoutes;
}

function spSuSelectOptRoute(prestige, bonus = 0) {
	const sheets = spSuEnsureOptRoutes();
	if (!sheets.length || prestige < 0 || prestige >= (sheets[0]?.cols?.length || 0)) return null;
	const odPct = Math.max(0, bonus * 100);
	let bestSh = sheets[0];
	let bestDiff = Math.abs(sheets[0].od - odPct);
	for (const sh of sheets) {
		const diff = Math.abs(sh.od - odPct);
		if (diff < bestDiff) { bestDiff = diff; bestSh = sh; }
	}
	return bestSh.cols[prestige] || null;
}

function spSuFmtLv(lv) {
	const fl = Math.floor(lv);
	const frac = lv - fl;
	if (frac <= 1e-13) return String(fl);
	if (frac * spXpForLevel(fl) <= 1.5) return `${fl}+`;
	return lv.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

function spGetSkillOverdriveBonus(genetics, skill) {
	if (!genetics || !skill) return 0;
	const str = spGetGeneStrength(genetics, skill);
	if (str <= 0) return 0;
	const raw = genetics.genes;
	let bonus = 0;
	const check = (id, tier) => {
		if (!id || tier <= 0 || !SP_OVD_GENES.has(id)) return;
		const catList = Array.isArray(SP_7K_GENETICS_CATALOG?.[skill]) ? SP_7K_GENETICS_CATALOG[skill] : [];
		const cat = catList.find((n) => n.id === id);
		if (cat) bonus += Number(cat.perTier || 0.05) * tier * str;
	};
	if (Array.isArray(raw)) {
		for (const g of raw) check(g?.id, Number(g?.tier ?? g?.level ?? 0));
	} else if (raw && typeof raw === "object") {
		for (const [k, v] of Object.entries(raw)) check(k, Number(v || 0));
	}
	return clamp(bonus, 0, 1.5);
}

function spSmartUpgradeAdvise(skillState, bonus = 0, algo = "farmhelper") {
	const level = Math.max(0, Math.floor(Number(skillState?.level || 0)));
	const xp = Math.max(0, Number(skillState?.xp || 0));
	const upgrades = Math.max(0, Math.floor(Number(skillState?.upgrades || 0)));
	const overdrive = Math.max(0, Number(skillState?.overdrive || 0));
	const prestige = Math.max(0, Math.floor(Number(skillState?.prestige || 0)));
	const target = spPrestigeReqLevel(prestige);
	const mode = algo === "optimal_routes" ? "optimal_routes" : "farmhelper";

	if (level >= target) {
		return { mode, prestigeReady: true, buyNow: false, nextStep: null, plan: [], targetLevel: target };
	}

	const xpBucket = xp <= 0 ? "0" : xp < 1000 ? `lt_${Math.floor(xp)}` : `gt_${Math.floor(xp / 100)}`;
	const key = `${mode}|${level}|${xpBucket}|${upgrades}|${Math.round(overdrive * 10)}|${prestige}|${Math.round(bonus * 100)}`;
	const cached = spSuPlanCache.get(key);
	if (cached) return cached;

	const state = { level, xp, upgrades, overdrive, prestige };
	const curAbs = spXpBelow(level) + xp;
	const maxU = spSuMaxUpgrades(prestige);
	const canBuyAny = upgrades < maxU && level >= spSuUpgradeMinLv(upgrades);

	let res;
	if (mode === "optimal_routes") {
		const route = spSuSelectOptRoute(prestige, bonus);
		if (route) {
			const plan = [];
			for (let k = upgrades; k < route.targets.length; k++) {
				plan.push({ upgrade: k + 1, level: route.targets[k], chained: Boolean(route.chained[k]) });
			}
			const nextStep = plan[0] || null;
			let buyNow = false;
			if (canBuyAny && nextStep) {
				const reqAbs = spXpAtFloatLevel(nextStep.level);
				const tol = nextStep.chained ? Math.max(2, Math.ceil(0.0002 * spXpForLevel(Math.floor(nextStep.level)))) : 0;
				buyNow = curAbs + tol >= reqAbs;
			}
			res = {
				mode,
				prestigeReady: false,
				buyNow,
				nextStep,
				plan,
				targetLevel: nextStep ? nextStep.level : target,
			};
		}
	}

	if (!res) {
		const best = spSuSearchFarmHelper(state, target, bonus);
		const plan = best.bought || [];
		const nextStep = plan[0] || null;
		const reqLv = nextStep ? Math.floor(nextStep.level) : Infinity;
		const minLv = spSuUpgradeMinLv(upgrades);
		const buyNow = Boolean(canBuyAny && nextStep && (level > reqLv || (level === reqLv && (reqLv > minLv || xp > 0))));
		res = {
			mode,
			prestigeReady: false,
			buyNow,
			nextStep,
			plan,
			targetLevel: nextStep ? nextStep.level : target,
		};
	}

	if (spSuPlanCache.size > 400) spSuPlanCache.clear();
	spSuPlanCache.set(key, res);
	return res;
}

function spLevelFromLifetimeXp(totalXp) {
	const xp = Math.max(0, Number(totalXp) || 0);
	let lv = 0;
	let rem = xp;
	while (lv < 5000) {
		const need = spXpForLevel(lv);
		if (rem < need) return lv + rem / Math.max(1, need);
		rem -= need;
		lv++;
	}
	return lv;
}

function spPrestigeReqLevel(prestige) {
	return 100 + Math.max(0, Math.floor(Number(prestige) || 0));
}

function spLevelProgress(level, xp) {
	const lv = Math.max(0, Math.floor(Number(level) || 0));
	const need = spXpForLevel(lv);
	return need > 0 ? clamp((Number(xp) || 0) / need, 0, 1) : 0;
}

function spFmtLevel(level, xp) {
	const lv = Math.max(0, Math.floor(Number(level) || 0));
	const frac = spLevelProgress(lv, xp);
	if (lv < 100) return `${lv}`;
	const h2 = Math.floor(frac * 100);
	return h2 > 0 ? `${lv}.${String(h2).padStart(2, "0")}` : `${lv}`;
}

function spFmtEta(hours) {
	if (!Number.isFinite(hours) || hours <= 0) return "已达成";
	const totalMin = Math.round(hours * 60);
	if (totalMin < 1) return "<1m";
	if (totalMin < 60) return `${totalMin}m`;
	const totalH = Math.floor(totalMin / 60);
	const remM = totalMin % 60;
	if (totalH < 24) return `${totalH}h ${remM}m`;
	const d = Math.floor(totalH / 24);
	const remH = totalH % 24;
	if (d > 365) return ">1y";
	return `${d}d ${remH}h`;
}

// Official Genes / Climaxx formulas (shared/genetics.ts)
const SP_TIER_BASE = 100;
const SP_TIER_GROWTH = 1.08;
const SP_GENE_MILESTONES = [0, 10, 25, 50, 75, 90, 100];
const SP_XP_GENES = new Set([
	"talented", "tailChaser", "ambidextrous", "adrenaline", "marathoner",
	"iceVeins", "hammer", "sightReader", "waveRider", "thoroughLearner", "deepFocus",
]);
const SP_OVD_GENES = new Set([
	"perfectPitch", "holdout", "twoMinds", "rush", "longHaul",
	"coldBlood", "anvil", "secondGlance", "undertow", "prodigy", "inTheZone",
]);

function spTierPrice(n) {
	return Math.round(SP_TIER_BASE * (SP_TIER_GROWTH ** Math.max(0, n)));
}

function spOverdriveToClimaxx(sigma) {
	return Math.floor(100 * (Math.max(0, Number(sigma) || 0) ** 0.3));
}

function spClimaxxToOverdrive(climaxx) {
	return (Math.max(0, Number(climaxx) || 0) / 100) ** (1 / 0.3);
}

function spNormalizeHeldGenes(raw) {
	if (Array.isArray(raw)) return raw;
	if (!raw || typeof raw !== "object") return [];
	const out = [];
	for (const [id, val] of Object.entries(raw)) {
		if (val && typeof val === "object") {
			out.push({ id: val.id || id, skill: val.skill || "", tier: Number(val.tier ?? val.level ?? 0) });
		} else {
			const tier = Number(val || 0);
			if (tier > 0) {
				let sk = "";
				for (const [k, list] of Object.entries(SP_7K_GENETICS_CATALOG || {})) {
					if (Array.isArray(list) && list.some((n) => n?.id === id)) { sk = k; break; }
				}
				out.push({ id, skill: sk, tier });
			}
		}
	}
	return out;
}

function spCalcGeneGain(genetics, gene) {
	const ring = Array.isArray(genetics?.skills) ? genetics.skills.map((e) => (typeof e === "string" ? e : e?.skill)).filter(Boolean) : [];
	const picks = Array.isArray(genetics?.picks) ? genetics.picks.map((p) => (typeof p === "string" ? p : p?.skill)).filter(Boolean) : [];
	const held = spNormalizeHeldGenes(genetics?.genes);
	const skill = gene?.skill;
	const at = ring.indexOf(skill);
	if (at < 0 || typeof gene?.id !== "string" || !(Number(gene?.price) > 0)) return null;
	const beside = [ring[(at + 1) % ring.length], ring[(at + ring.length - 1) % ring.length]];
	const strength = picks.reduce((sum, p) => sum + (p === skill ? 1 : beside.includes(p) ? 0.5 : 0), 0);
	let tiers = 0;
	let xpTiers = 0;
	for (const g of held) {
		if (g?.skill !== skill) continue;
		const t = Number(g.tier || 0);
		tiers += t;
		if (SP_XP_GENES.has(g.id)) xpTiers += t;
	}
	const nowMult = 1 + 0.1 * strength + 0.05 * xpTiers * strength + 0.05 * tiers;
	const added = 0.05 + (SP_XP_GENES.has(gene.id) ? 0.05 * strength : 0);
	return {
		skill,
		strength,
		xpPct: (added / nowMult) * 100,
		perClimaxx: (added / nowMult) / Number(gene.price),
		overdrivePct: SP_OVD_GENES.has(gene.id) ? 5 * strength : 0,
	};
}

function spSimulateGeneticsRing(genetics, fallbackSkills = SKILLS_7K, simPicksInput = null, staminaUpgrades = 0, affordableGenes = []) {
	const rawRing = Array.isArray(genetics?.skills)
		? genetics.skills.map((e) => (typeof e === "string" ? e : e?.skill)).filter(Boolean)
		: [];
	const ring = rawRing.length >= 3 ? rawRing : (Array.isArray(fallbackSkills) ? fallbackSkills.slice() : SKILLS_7K.slice());
	const curPicks = Array.isArray(genetics?.picks)
		? genetics.picks.map((p) => (typeof p === "string" ? p : p?.skill)).filter((sk) => ring.includes(sk))
		: [];
	const simPicks = Array.isArray(simPicksInput)
		? simPicksInput.filter((sk) => ring.includes(sk))
		: curPicks.slice();
	const heldArr = spNormalizeHeldGenes(genetics?.genes);

	const strengthOf = (picksList, sk) => {
		const at = ring.indexOf(sk);
		if (at < 0 || !picksList.length) return 0;
		const beside = [ring[(at + 1) % ring.length], ring[(at + ring.length - 1) % ring.length]];
		return picksList.reduce((sum, p) => sum + (p === sk ? 1 : beside.includes(p) ? 0.5 : 0), 0);
	};

	const warmGenesForPicks = (picksList) => {
		const findTier = (id) => {
			const g = heldArr.find((e) => e?.id === id);
			return g && Number.isFinite(g.tier) ? { tier: Number(g.tier), skill: g.skill || "stamina" } : null;
		};
		const eff = (id, per) => {
			const hit = findTier(id);
			if (!hit || hit.tier <= 0) return 0;
			return per * hit.tier * strengthOf(picksList, hit.skill);
		};
		return {
			warmHold: eff("stayWarm", 10),
			warmRate: eff("quickWarmup", 0.1),
			restRate: eff("wellRested", 0.1),
			strainRate: eff("longSets", 0.05),
		};
	};

	const nodes = ring.map((sk, idx) => {
		const curStr = strengthOf(curPicks, sk);
		const simStr = strengthOf(simPicks, sk);
		let heldTiers = 0;
		let xpTiers = 0;
		let ovdTiers = 0;
		for (const g of heldArr) {
			if (g?.skill !== sk) continue;
			const t = Number(g.tier || 0);
			heldTiers += t;
			if (SP_XP_GENES.has(g.id)) xpTiers += t;
			if (SP_OVD_GENES.has(g.id)) ovdTiers += t;
		}
		const curXpMult = 1 + 0.1 * curStr + 0.05 * xpTiers * curStr + 0.05 * heldTiers;
		const simXpMult = 1 + 0.1 * simStr + 0.05 * xpTiers * simStr + 0.05 * heldTiers;
		const xpDeltaPct = curXpMult > 0 ? ((simXpMult - curXpMult) / curXpMult) * 100 : 0;
		const ovdDeltaPct = 5 * ovdTiers * (simStr - curStr);
		return {
			idx,
			skill: sk,
			isCurPick: curPicks.includes(sk),
			isSimPick: simPicks.includes(sk),
			curStr,
			simStr,
			strDelta: simStr - curStr,
			heldTiers,
			xpTiers,
			ovdTiers,
			curXpMult,
			simXpMult,
			xpDeltaPct,
			ovdDeltaPct,
		};
	});

	const curWarmGenes = warmGenesForPicks(curPicks);
	const simWarmGenes = warmGenesForPicks(simPicks);
	const curShape = spWarmShape(staminaUpgrades, curWarmGenes);
	const simShape = spWarmShape(staminaUpgrades, simWarmGenes);
	const curPeakSpan = Math.max(0, curShape.peakTo - curShape.peakFrom);
	const simPeakSpan = Math.max(0, simShape.peakTo - simShape.peakFrom);
	const warmImpact = {
		curPeakSpan,
		simPeakSpan,
		peakSpanDeltaMin: simPeakSpan - curPeakSpan,
		curWarmMin: curShape.curve.warm,
		simWarmMin: simShape.curve.warm,
		warmDeltaMin: simShape.curve.warm - curShape.curve.warm,
		curStrainSavePct: Math.round((curWarmGenes.strainRate || 0) * 100),
		simStrainSavePct: Math.round((simWarmGenes.strainRate || 0) * 100),
		changed: Math.abs(simPeakSpan - curPeakSpan) >= 0.5 || Math.abs(simShape.curve.warm - curShape.curve.warm) >= 0.3 || Math.abs((simWarmGenes.strainRate || 0) - (curWarmGenes.strainRate || 0)) >= 0.005,
	};

	const fakeGenetics = {
		...(genetics && typeof genetics === "object" ? genetics : {}),
		skills: ring.map((sk, i) => (genetics?.skills?.[i] && typeof genetics.skills[i] === "object" ? genetics.skills[i] : { skill: sk })),
		picks: simPicks,
		genes: heldArr,
	};
	const simAffordable = Array.isArray(affordableGenes)
		? affordableGenes
				.map((gene, idx) => ({ gene, idx, gain: spCalcGeneGain(fakeGenetics, gene) }))
				.filter((x) => x.gain)
				.sort((a, b) => (b.gain.perClimaxx - a.gain.perClimaxx) || (a.idx - b.idx))
		: [];

	const changedNodes = nodes.filter((n) => Math.abs(n.strDelta) > 0.01 || Math.abs(n.xpDeltaPct) > 0.05);
	const sameAsLive = curPicks.length === simPicks.length && curPicks.every((p) => simPicks.includes(p));
	return {
		ring,
		curPicks,
		simPicks,
		sameAsLive,
		nodes,
		changedNodes,
		warmImpact,
		topSimGene: simAffordable[0] || null,
		simAffordable,
	};
}

let SP_LAUNCH_AT = Date.now();

function buildSkillXpPace(rows, ruleset, skills, now, xpProj = null) {
	const win1h = now - 3600 * 1000;
	const win24h = now - DAY_MS;
	const g1h = {};
	const g24h = {};
	const gSess = {};
	let first1h = 0, first24h = 0, firstSess = 0;
	let plays1h = 0, plays24h = 0, playsSess = 0;
	const comboXp = new Map(); // "bid|rate|mods" -> { recent: { [sk]: number[] }, durSec }
	const mapXpFallback = new Map(); // bid -> { recent: { [sk]: number[] }, durSec }

	for (const sk of skills) {
		g1h[sk] = 0;
		g24h[sk] = 0;
		gSess[sk] = 0;
	}

	for (const r of rows) {
		let gains;
		try {
			gains = typeof r.gains === "string" ? JSON.parse(r.gains) : r.gains;
		} catch {
			continue;
		}
		if (!gains || typeof gains !== "object") continue;

		const sid = Number(r.id || 0);
		const ts = Number(r.playedAt || 0);
		const bid = Number(r.beatmapId);
		if (!rowMatchesRuleset(ruleset, bid, gains)) continue;
		const rate = Math.round(Number(r.rate || 1) * 100) / 100;
		const mods = normalizeMods(r.mods || "", false);
		const meta = metaCache.get(bid);
		const effDur = Math.max(20, (normalizeDurSec(meta?.dur || 0) || 150) / Math.max(0.5, rate));
		const getV = (sk) => {
			const raw = Number(gains[sk] || 0);
			if (!(raw > 0)) return 0;
			return xpProj ? xpProj.projectPlay(sid, ts, sk, raw).xp : raw;
		};

		if (ts >= win1h) {
			if (!first1h || ts < first1h) first1h = ts;
			plays1h++;
			for (const sk of skills) g1h[sk] += getV(sk);
		}
		if (ts >= win24h) {
			if (!first24h || ts < first24h) first24h = ts;
			plays24h++;
			for (const sk of skills) g24h[sk] += getV(sk);
		}
		if (ts >= SP_LAUNCH_AT) {
			if (!firstSess || ts < firstSess) firstSess = ts;
			playsSess++;
			for (const sk of skills) gSess[sk] += getV(sk);
		}

		// Track real-time projected per-combo & per-map XP for queue & saved-playlist ETA
		const ck = `${bid}|${rate}|${mods}`;
		let ce = comboXp.get(ck);
		if (!ce) { ce = { recent: {}, durSec: effDur }; comboXp.set(ck, ce); }
		let me = mapXpFallback.get(bid);
		if (!me) { me = { recent: {}, durSec: effDur }; mapXpFallback.set(bid, me); }
		for (const sk of skills) {
			const v = getV(sk);
			const current = xpProj?.stageOf?.(sid, ts, sk) === 2;
			for (const item of [ce, me]) {
				if (current && !(item.current?.[sk])) {
					(item.current ??= {})[sk] = true;
					item.recent[sk] = [];
				}
			}
			if (current || v > 0 || ce.recent[sk]?.length) {
				if (!ce.recent[sk]) ce.recent[sk] = [];
				ce.recent[sk].push(v);
				if (ce.recent[sk].length > 5) ce.recent[sk].shift();
			}
			if (xpMod7k(mods, sk) > 0 && (current || v > 0 || me.recent[sk]?.length)) {
				if (!me.recent[sk]) me.recent[sk] = [];
				me.recent[sk].push(v / (xpMod7k(mods, sk) || 1));
				if (me.recent[sk].length > 5) me.recent[sk].shift();
			}
		}
	}

	const toHourly = (sumMap, firstTs, minSpanHours, maxSpanHours) => {
		const out = {};
		const spanH = firstTs > 0 ? clamp((now - firstTs) / 3600000, minSpanHours, maxSpanHours) : maxSpanHours;
		for (const sk of skills) out[sk] = sumMap[sk] > 0 ? sumMap[sk] / spanH : 0;
		return { perHour: out, spanHours: spanH };
	};

	const p1h = toHourly(g1h, first1h, 0.15, 1.0);
	const p24h = toHourly(g24h, first24h, 0.5, 24.0);
	const pSess = toHourly(gSess, firstSess, 0.1, Math.max(0.1, (now - SP_LAUNCH_AT) / 3600000));

	return {
		h1: { ...p1h, gained: g1h, plays: plays1h },
		h24: { ...p24h, gained: g24h, plays: plays24h },
		session: { ...pSess, gained: gSess, plays: playsSess },
		comboXp,
		mapXpFallback,
	};
}

// Strictly read-only reader for the live play dock queue (never mutates DOM/state, identical read-only pattern to Idle Companion)
function readLiveQueueReadOnly(ruleset) {
	try {
		const dock = document.querySelector?.(".dock__transport");
		if (!dock) return null;
		const fiberKey = Object.keys(dock).find((k) => k.startsWith("__reactFiber$"));
		let fiber = fiberKey ? dock[fiberKey] : null;
		let queue = null;
		for (let up = 0; fiber && up < 6 && !queue; up++, fiber = fiber.return) {
			let hook = fiber.memoizedState;
			for (let n = 0; hook && typeof hook === "object" && "next" in hook && n < 30; n++, hook = hook.next) {
				const q = hook.memoizedState?.current;
				const entries = q?.entries;
				if (Array.isArray(entries) && entries.length > 0 && entries.every((e) => Number.isInteger(e?.beatmap?.metadata?.id))) {
					queue = q;
					break;
				}
			}
		}
		if (!queue) return null;
		const readSetting = (name) => {
			for (const k of ruleset && ruleset !== "mania4k" ? [`${name}:${ruleset}`, name] : [name]) {
				try {
					const raw = localStorage.getItem(k);
					if (raw !== null) return JSON.parse(raw);
				} catch { /* ignore */ }
			}
			return undefined;
		};
		const defRate = Number(readSetting("rate")) || 1;
		const defMods = readSetting("mods");
		const delaySec = queueDelay();
		const once = readSetting("queuePlayOnce") === true && String(queue.mode || "").toUpperCase() !== "LOOP";
		const entries = queue.entries.map(({ beatmap, repeat, played }) => {
			const rate = Math.round((Number(beatmap.lockedRate ?? defRate) || 1) * 100) / 100;
			const rawMods = beatmap.lockedMods ?? (Array.isArray(defMods) ? defMods : []);
			const mods = normalizeMods(Array.isArray(rawMods) ? rawMods.join(",") : String(rawMods || ""), false);
			const full = Number.isInteger(repeat) && repeat > 0 ? repeat : 1;
			const playedCnt = Number.isInteger(played) && played > 0 ? played : 0;
			const left = Math.max(0, full - playedCnt);
			const origSec = Math.max(20, normalizeDurSec(beatmap.metadata?.total_length || 150) || 150);
			return {
				bid: Number(beatmap.metadata.id),
				title: beatmap.metadata?.title || `Beatmap #${beatmap.metadata.id}`,
				rate,
				mods,
				repeat: full,
				played: playedCnt,
				left,
				effSec: Math.max(15, origSec / rate),
			};
		});
		const groupKey = typeof queue.groupKey === "string" ? queue.groupKey : "";
		const gm = groupKey.match(/^p(\d+)$/);
		const playlistId = gm ? Number(gm[1]) : null;
		const label = typeof queue.label === "string" ? queue.label : "";
		return { entries, delaySec, once, loopMode: once ? "ONCE" : String(queue.mode || "LOOP"), groupKey, playlistId, label };
	} catch {
		return null;
	}
}

function xpMod7k(mods, skill) {
	if (mods.includes("NF")) return 0;
	if (mods.includes("EZ")) return 0.5;
	return skill === "accuracy" && mods.includes("HR") ? 1.1 : 1;
}

function lookupMapSkillXp(bid, rate, mods, skill, xpPace) {
	if (!bid || !xpPace) return { xp: 0, known: false };
	const r = Math.round((Number(rate || 1)) * 100) / 100;
	const m = normalizeMods(mods || "", false);
	const ck = `${bid}|${r}|${m}`;
	const factor = xpMod7k(m, skill);
	if (!factor) return { xp: 0, known: true };
	const exact = xpPace.comboXp?.get(ck);
	if (exact) {
		const arr = exact.recent[skill];
		return { xp: arr && arr.length ? median(arr) : 0, known: true };
	}
	const fb = xpPace.mapXpFallback?.get(bid);
	if (fb) {
		const arr = fb.recent[skill];
		const base = arr && arr.length ? median(arr) : 0;
		return { xp: base * factor, known: true };
	}
	return { xp: 0, known: false };
}


// True sequential playlist-walk simulator with real Warm-up / Fatigue (0..420m) simulation!
// Mirrors exact map order, remaining repeats, currently playing song, gaps, Fatigue XP cut (down to 5% on physical skills),
// and Cold/Fatigue play-strength (fR) impact until reaching periodic thermal steady state, then O(1) skips full cycles.
function simulatePlaylistSequentialEta({ entries, currentPlay = null, delaySec = queueDelay(), loopOnce = false, skill, needXp, xpPace, thermalCtx = null }) {
	const MAX_MS = 365 * DAY_MS;
	const gapMs = Math.max(1, Number(delaySec || 3)) * 1000;
	const gapMin = gapMs / 60000;
	if (!entries || !entries.length || !xpPace) {
		return { status: "empty", ms: Infinity, perHour: 0, roundXp: 0, roundMs: 0, firstHitMs: null, rounds: 0, hitTitle: "", thermalRatio: 1 };
	}

	const useThermal = Boolean(thermalCtx && thermalCtx.shape);
	const shape = thermalCtx?.shape || spWarmShape(0, {});
	const warmGenes = thermalCtx?.warmGenes || {};
	const ruleset = thermalCtx?.ruleset || "mania7k";
	const playLevel = Number(thermalCtx?.playLevel || 100);
	const isPlayingNow = Boolean(currentPlay && typeof currentPlay.endsAt === "number" && currentPlay.endsAt > Date.now());

	const normEntries = entries.map((it, idx) => {
		const bid = Number(it.bid || it.beatmapId || 0);
		const rate = Math.round((Number(it.rate || 1)) * 100) / 100;
		const mods = normalizeMods(it.mods || "", false);
		const full = Math.max(1, Number(it.repeat || 1));
		let left = it.left != null ? Math.max(0, Number(it.left)) : full;
		if (idx === 0 && isPlayingNow && Number(currentPlay.beatmapId) === bid && Math.abs(Number(currentPlay.rate || 1) - rate) < 0.02 && Number(it.played || 0) === 0 && left === full) {
			left = Math.max(0, full - 1);
		}
		const meta = metaCache.get(bid);
		const effSec = chartTimes(sampleKey(bid,rate,mods))?.dur || Number(it.effSec || it.effDur || 0) || Math.max(20, (normalizeDurSec(meta?.dur || 0) || 150) / Math.max(0.5, rate));
		const { xp, known } = lookupMapSkillXp(bid, rate, mods, skill, xpPace);
		const st = useThermal
			? resolveEntryStrainForSim(bid, rate, mods, effSec, xpPace, thermalCtx)
			: { strainShare: 0.52, srRatio: 0.8 };
		return {
			bid,
			title: it.title || meta?.title || `Beatmap #${bid}`,
			rate,
			mods,
			full,
			left,
			durMin:(chartCache.get(bid)?.strainSec/rate||effSec)/60,
			offsetMin:Math.max(0,effSec-(chartCache.get(bid)?.strainSec/rate||effSec))/60,
			stepMs: (effSec + LEAD_SEC) * 1000 + gapMs,
			xp,
			known,
			strainShare: st.strainShare,
			srRatio: st.srRatio,
		};
	});

	let roundMs = 0;
	let rawRoundXp = 0;
	let knownEntries = 0;
	for (const e of normEntries) {
		roundMs += e.full * e.stepMs;
		rawRoundXp += e.full * e.xp;
		if (e.known) knownEntries++;
	}

	let simMin = useThermal && Number.isFinite(thermalCtx.startMin)
		? clamp(thermalCtx.startMin, 0, SP_STRAIN_CAP)
		: shape.minutesAtBar(0.5);

	const evalXp = (baseXp, strainShare, srRatio) => {
		if (!(baseXp > 0)) return { effXp: 0, fatXpMult: 1, strengthMult: 1 };
		if (!useThermal) return { effXp: baseXp, fatXpMult: 1, strengthMult: 1 };
		const th = spEffectiveThermalXpMult({ ruleset, skill, minutes: simMin, shape, strainShare, srRatio, playLevel });
		return { effXp: baseXp * th.xpMult, fatXpMult: th.fatXpMult, strengthMult: th.strengthMult };
	};

	// Pre-probe steady-state thermal cycle (up to 10 rounds) so perHour & thermal diagnostics are accurate even when needXp <= 0 or huge!
	const probeThermalSteady = () => {
		if (!useThermal || !(roundMs > 0)) {
			const bar = shape.barAt(simMin);
			return { steadyRoundXp: rawRoundXp, steadyMin: simMin, steadyBar: bar, minBar: bar, maxBar: bar, fatRuns: 0, coldRuns: 0, probeRuns: 0, avgFatXp: 1, avgStrength: 1 };
		}
		let pMin = simMin;
		let minB = shape.barAt(pMin);
		let maxB = minB;
		let lastRoundXp = rawRoundXp;
		let lastFatRuns = 0;
		let lastColdRuns = 0;
		let lastRuns = 0;
		let lastFatXpSum = 0;
		let lastStrSum = 0;
		const maxProbeRounds = Math.min(120, Math.max(16, Math.ceil((18 * 3600000) / Math.max(60000, roundMs))));
		for (let r = 0; r < maxProbeRounds; r++) {
			const rStart = pMin;
			let rXp = 0, rFat = 0, rCold = 0, rCnt = 0, fSum = 0, sSum = 0;
			for (const e of normEntries) {
				for (let k = 0; k < e.full; k++) {
					const th = spEffectiveThermalXpMult({ ruleset, skill, minutes: pMin, shape, strainShare: e.strainShare, srRatio: e.srRatio, playLevel });
					rXp += e.xp * th.xpMult;
					fSum += th.fatXpMult;
					sSum += th.strengthMult;
					if (pMin >= SP_FATIGUE_FROM) rFat++;
					else if (pMin < shape.peakFrom) rCold++;
					rCnt++;
					pMin = stepWarmupMinutes(restMinutes(pMin,e.offsetMin,shape,warmGenes),e.strainShare,e.durMin,gapMin,shape,warmGenes).nextMin;
					const b = shape.barAt(pMin);
					if (b < minB) minB = b;
					if (b > maxB) maxB = b;
				}
			}
			lastRoundXp = rXp;
			lastFatRuns = rFat;
			lastColdRuns = rCold;
			lastRuns = rCnt;
			lastFatXpSum = fSum;
			lastStrSum = sSum;
			const roundHours = Math.max(0.05, roundMs / 3600000);
			const driftPerHr = Math.abs(pMin - rStart) / roundHours;
			if (r >= 1 && (((r + 1) * roundHours >= 2.0 && driftPerHr < 1.5) || (pMin <= 0.05 && rStart <= 0.05) || (pMin >= SP_STRAIN_CAP - 0.05 && rStart >= SP_STRAIN_CAP - 0.05))) break;
		}
		return {
			steadyRoundXp: lastRoundXp,
			steadyMin: pMin,
			steadyBar: shape.barAt(pMin),
			minBar: minB,
			maxBar: maxB,
			fatRuns: lastFatRuns,
			coldRuns: lastColdRuns,
			probeRuns: Math.max(1, lastRuns),
			avgFatXp: lastRuns ? lastFatXpSum / lastRuns : 1,
			avgStrength: lastRuns ? lastStrSum / lastRuns : 1,
		};
	};

	const steady = probeThermalSteady();
	const roundXp = steady.steadyRoundXp;
	const perHour = roundMs > 0 ? (roundXp / (roundMs / 3600000)) : 0;
	const thermalRatio = rawRoundXp > 0 ? clamp(roundXp / rawRoundXp, 0, 1) : 1;
	const thermalMeta = {
		thermalRatio,
		rawRoundXp,
		steadyMin: steady.steadyMin,
		steadyBar: steady.steadyBar,
		steadyStage: warmupStageOf(steady.steadyBar),
		minBar: steady.minBar,
		maxBar: steady.maxBar,
		fatiguedPct: Math.round((steady.fatRuns / steady.probeRuns) * 100),
		coldPct: Math.round((steady.coldRuns / steady.probeRuns) * 100),
		avgFatXp: steady.avgFatXp,
		avgStrength: steady.avgStrength,
	};

	if (needXp <= 0) {
		return { status: "done", ms: 0, perHour, roundXp, roundMs, firstHitMs: 0, rounds: 0, hitTitle: "", knownEntries, totalEntries: normEntries.length, ...thermalMeta };
	}

	let t = 0;
	let got = 0;
	let mapsWalked = 0;
	let firstHitMs = null;

	// Step 0: Account for the currently playing map (if running)
	if (currentPlay && typeof currentPlay.endsAt === "number" && currentPlay.endsAt > Date.now()) {
		const leftMs = Math.max(0, currentPlay.endsAt - Date.now());
		const curMods = Array.isArray(currentPlay.mods) ? currentPlay.mods.join(",") : String(currentPlay.mods || "");
		const curBid = Number(currentPlay.beatmapId);
		const curRate = Number(currentPlay.rate || 1);
		const curInfo = lookupMapSkillXp(curBid, curRate, curMods, skill, xpPace);
		const curSt = useThermal ? resolveEntryStrainForSim(curBid, curRate, curMods, Math.max(20, leftMs / 1000), xpPace, thermalCtx) : { strainShare: 0.52, srRatio: 0.8 };
		const { effXp } = evalXp(curInfo.xp, curSt.strainShare, curSt.srRatio);
		if (effXp > 0) firstHitMs = 0;
		t += leftMs + gapMs;
		got += effXp;
		if (useThermal) {
			simMin = stepWarmupMinutes(simMin, curSt.strainShare, Math.max(0.2, leftMs / 60000), gapMin, shape, warmGenes).nextMin;
		}
		if (got >= needXp) {
			return {
				status: "ok",
				ms: Math.max(0, t - gapMs),
				perHour,
				roundXp,
				roundMs,
				firstHitMs: 0,
				rounds: 0,
				mapsWalked: 0,
				withCurrentMap: true,
				hitTitle: "当前进行中谱面",
				knownEntries,
				totalEntries: normEntries.length,
				...thermalMeta,
			};
		}
	}

	const walkPass = (useLeft, roundIdx) => {
		let passXp = 0;
		for (const e of normEntries) {
			const k = useLeft ? e.left : e.full;
			if (k <= 0) continue;
			for (let r = 0; r < k; r++) {
				const { effXp } = evalXp(e.xp, e.strainShare, e.srRatio);
				if (effXp > 0 && firstHitMs === null) firstHitMs = t;
				t += e.stepMs;
				got += effXp;
				passXp += effXp;
				mapsWalked++;
				if (useThermal) {
					simMin = stepWarmupMinutes(restMinutes(simMin,e.offsetMin,shape,warmGenes),e.strainShare,e.durMin,gapMin,shape,warmGenes).nextMin;
				}
				if (effXp > 0 && got >= needXp) {
					t -= gapMs; return { hit: true, hitTitle: e.title, roundIdx, passXp };
				}
				if (t > MAX_MS) return { hit: false, overflow: true, passXp };
			}
		}
		return { hit: false, passXp };
	};

	// Step 1: Remaining tail of the current loop (respecting remaining repeats `left`!)
	const p0 = walkPass(true, 0);
	if (p0.hit) {
		return { status: "ok", ms: t, perHour, roundXp, roundMs, firstHitMs, rounds: 0, mapsWalked, hitTitle: p0.hitTitle, knownEntries, totalEntries: normEntries.length, ...thermalMeta };
	}
	if (p0.overflow) {
		return { status: "overflow", ms: Infinity, perHour, roundXp, roundMs, firstHitMs, rounds: 0, hitTitle: "", knownEntries, totalEntries: normEntries.length, ...thermalMeta };
	}

	if (loopOnce) {
		return { status: "once_short", ms: Infinity, onceGained: got, perHour, roundXp, roundMs, firstHitMs, rounds: 1, hitTitle: "", knownEntries, totalEntries: normEntries.length, ...thermalMeta };
	}

	if (!(rawRoundXp > 0) || !(roundMs > 0)) {
		return { status: "no_output", ms: Infinity, perHour: 0, roundXp: 0, roundMs, firstHitMs: null, rounds: 0, hitTitle: "", knownEntries, totalEntries: normEntries.length, ...thermalMeta };
	}

	// Step 2: Walk transient thermal rounds (up to ~18h or convergence) until simMin reaches periodic steady state!
	let totalRounds = 1;
	let steadyPassXp = roundXp;
	if (useThermal) {
		const maxTransRounds = Math.min(120, Math.max(16, Math.ceil((18 * 3600000) / Math.max(60000, roundMs))));
		for (let tr = 0; tr < maxTransRounds; tr++) {
			const beforeMin = simMin;
			const res = walkPass(false, totalRounds);
			if (res.hit) {
				return { status: "ok", ms: t, perHour, roundXp, roundMs, firstHitMs, rounds: totalRounds, mapsWalked, hitTitle: res.hitTitle, knownEntries, totalEntries: normEntries.length, ...thermalMeta };
			}
			if (res.overflow) {
				return { status: "overflow", ms: Infinity, perHour, roundXp, roundMs, firstHitMs, rounds: totalRounds, hitTitle: "", knownEntries, totalEntries: normEntries.length, ...thermalMeta };
			}
			steadyPassXp = res.passXp > 0 ? res.passXp : roundXp;
			totalRounds++;
			const transRoundH = Math.max(0.05, roundMs / 3600000);
			const transDriftH = Math.abs(simMin - beforeMin) / transRoundH;
			if (((tr + 1) * transRoundH >= 2.0 && transDriftH < 1.5) || (simMin <= 0.05 && beforeMin <= 0.05) || (simMin >= SP_STRAIN_CAP - 0.05 && beforeMin >= SP_STRAIN_CAP - 0.05)) break;
		}
	}

	if (!(steadyPassXp > 0)) {
		return { status: "no_output", ms: Infinity, perHour: 0, roundXp: 0, roundMs, firstHitMs: null, rounds: totalRounds, hitTitle: "", knownEntries, totalEntries: normEntries.length, ...thermalMeta };
	}

	// Step 3: O(1) skip complete steady-state loop cycles, then walk final cycle map-by-map!
	const skipRounds = Math.max(0, Math.floor((needXp - got) / steadyPassXp) - 1);
	if (t + skipRounds * roundMs > MAX_MS) {
		return { status: "overflow", ms: Infinity, perHour, roundXp, roundMs, firstHitMs, rounds: totalRounds + skipRounds, hitTitle: "", knownEntries, totalEntries: normEntries.length, ...thermalMeta };
	}
	t += skipRounds * roundMs;
	got += skipRounds * steadyPassXp;
	totalRounds += skipRounds;

	for (let extra = 0; extra < 16; extra++) {
		const res = walkPass(false, totalRounds);
		if (res.hit) {
			return { status: "ok", ms: t, perHour, roundXp, roundMs, firstHitMs, rounds: totalRounds, mapsWalked, hitTitle: res.hitTitle, knownEntries, totalEntries: normEntries.length, ...thermalMeta };
		}
		if (res.overflow) break;
		totalRounds++;
	}
	return { status: "overflow", ms: Infinity, perHour, roundXp, roundMs, firstHitMs, rounds: totalRounds, hitTitle: "", knownEntries, totalEntries: normEntries.length, ...thermalMeta };
}

function projectPlaylistHourlyXp(entries, skills, xpPace, delaySec = queueDelay(), thermalCtx = null) {
	const perHour = {};
	let totalSec = 0;
	let matchedEntries = 0;
	let thermalSummary = null;
	for (const sk of skills) {
		const sim = simulatePlaylistSequentialEta({ entries, delaySec, skill: sk, needXp: 1e18, xpPace, thermalCtx });
		perHour[sk] = sim.perHour || 0;
		if (sim.roundMs > totalSec * 1000) totalSec = Math.round(sim.roundMs / 1000);
		if (sim.knownEntries > matchedEntries) matchedEntries = sim.knownEntries;
		if (!thermalSummary && sim.steadyStage) {
			thermalSummary = {
				steadyMin: sim.steadyMin,
				steadyBar: sim.steadyBar,
				steadyStage: sim.steadyStage,
				minBar: sim.minBar,
				maxBar: sim.maxBar,
				fatiguedPct: sim.fatiguedPct,
				coldPct: sim.coldPct,
				avgFatXp: sim.avgFatXp,
				avgStrength: sim.avgStrength,
			};
		}
	}
	return { perHour, totalSec, matchedEntries, totalEntries: entries?.length || 0, thermalSummary };
}

const charApiCache = { key: "", at: 0, payload: null };

function normalizeLiveProfile(me, v1Char, ruleset) {
	const skList = ruleset === "mania4k" ? SKILLS_4K : SKILLS_7K;
	const skillsOut = {};
	for (const sk of skList) {
		const ms = me?.skills?.[sk];
		const level = typeof ms?.xp_level === "number"
			? ms.xp_level
			: (v1Char && v1Char[`${sk}Level`] != null ? Number(v1Char[`${sk}Level`]) : 0);
		const xp = ms?.xp != null
			? Number(ms.xp)
			: (v1Char && v1Char[`${sk}Xp`] != null ? Number(v1Char[`${sk}Xp`]) : 0);
		const lifetimeXp = ms?.total_xp != null
			? Number(ms.total_xp)
			: (v1Char && v1Char[`${sk}LifetimeXp`] != null ? Number(v1Char[`${sk}LifetimeXp`]) : Number(v1Char?.[`${sk}TotalXp`] || 0));
		const prestige = typeof ms?.prestige === "number"
			? ms.prestige
			: (v1Char && v1Char[`${sk}Prestige`] != null ? Number(v1Char[`${sk}Prestige`]) : 0);
		const upgrades = typeof ms?.upgrades === "number"
			? ms.upgrades
			: (v1Char && v1Char[`${sk}Upgrades`] != null ? Number(v1Char[`${sk}Upgrades`]) : 0);
		if (!ms && v1Char?.[sk + "Level"] == null) continue;
		const overdrive = Number(ms?.overdrive ?? v1Char?.[sk + "Overdrive"] ?? 0);
		const playLevel = Number.isFinite(ms?.level) ? ms.level + Number(ms.progress || 0) / 100 : undefined;
		skillsOut[sk] = { skill: sk, level, xp, lifetimeXp, prestige, upgrades, overdrive, playLevel, xpMultiplier:Number(ms?.xp_multipliers?.total)||null };
	}

	let warmup = null;
	if (typeof me?.warmup?.bar === "number" && Number.isFinite(me.warmup.bar)) {
		warmup = {
			bar: clamp(me.warmup.bar, 0, 1),
			level: Number(me.warmup.level ?? 0),
			minutes: Number(me.fatigue?.minutes ?? 0),
			fatigue: Number(me.fatigue?.level ?? 0),
			at: me.fatigue?.at || null,
			live: true,
		};
	} else if (v1Char?.fatigue && typeof v1Char.fatigue.minutes === "number") {
		const atMs = typeof v1Char.fatigue.at === "number" ? v1Char.fatigue.at : Date.parse(String(v1Char.fatigue.at || ""));
		const restedMin = Number.isFinite(atMs) && atMs > 0 ? Math.max(0, (Date.now() - atMs) / 60000) : 0;

		const v1Genes = spExtractWarmGenes(v1Char?.genetics);
		const v1StamUpg = Number(skillsOut?.stamina?.upgrades ?? v1Char?.staminaUpgrades ?? 0);
		const v1Shape = spWarmShape(v1StamUpg, v1Genes);
		const mins = restMinutes(Number(v1Char.fatigue.minutes), restedMin, v1Shape, v1Genes);
		warmup = {
			bar: clamp(v1Shape.barAt(mins), 0, 1),
			level: spWarmthAt(mins, v1Shape.curve),
			minutes: mins,
			fatigue: spFatigueOf(mins),
			at: v1Char.fatigue.at || null,
			live: true,
		};
	}

	return {
		characterId: Number(me?.character_id ?? v1Char?.id ?? 0),
		name: me?.username || v1Char?.name || "",
		pp: Number(me?.pp ?? me?.total_pp ?? v1Char?.pp ?? 0) || 0,
		rank: Number(me?.rank ?? me?.global_rank ?? v1Char?.rank ?? 0) || 0,
		accuracy: Number(me?.accuracy ?? me?.avg_accuracy ?? v1Char?.accuracy ?? 0) || 0,
		skills: skillsOut,
		warmup,
		genetics: me?.genetics || v1Char?.genetics || null,
		rawMe: me || null,
		rawV1: v1Char || null,
		fetchedAt: Date.now(),
	};
}


async function fetchCharacterFullSnapshot(host, characterId, ruleset, force = false) {
	const rs = ruleset === "mania4k" ? "mania4k" : "mania7k";
	const cid = Number(characterId || 0);
	const key = `${cid || "me"}|${rs}`;
	const cacheHit = charApiCache.payload && Date.now() - charApiCache.at < 30000 && (
		charApiCache.key === key || (cid <= 0 && charApiCache.key.endsWith(`|${rs}`))
	);
	if (!force && cacheHit) {
		return charApiCache.payload;
	}

	let me = null;
	const api = host?.api || globalThis.ossIdle?.api;
	if (typeof api?.me === "function") {
		try {
			me = await api.me({ ruleset: rs });
		} catch {
			me = null;
		}
	}

	const effCid = Number(me?.character_id || cid || 0);
	let v1Char = null;
	if (effCid > 0 && !me?.genetics) {
		// Note: fetchJsonSafe returns parsed JSON directly (or null on error)!
		const raw = await fetchJsonSafe(`${PUBLIC_API_BASE}/v1/characters/${effCid}?ruleset=${encodeURIComponent(rs)}`);
		if (raw && typeof raw === "object" && (raw.id || raw.accuracyLevel != null || raw.speedLevel != null)) {
			v1Char = raw;
		}
	}

	if (!me && !v1Char) {
		throw new Error("联网同步失败：host.api.me 与公开角色接口均未返回数据，请确认已登录并联网");
	}

	const normalized = normalizeLiveProfile(me, v1Char, rs);
	charApiCache.key = `${effCid || "me"}|${rs}`;
	charApiCache.at = Date.now();
	charApiCache.payload = normalized;
	return normalized;
}

// Lightweight on-demand Online Rank Estimator using public oss!idle /v1/ API (no OAuth 401!)
const rankCache = { key: "", at: 0, info: null };
const PUBLIC_API_BASE = "https://api.oss.idle.rhythmgamers.net";

function extractRankAndPpFromChar(obj, ruleset) {
	if (!obj || typeof obj !== "object") return { rank: 0, pp: 0, accuracy: 0, bestPpRank: 0, countryRank: 0 };
	const root = obj.character || obj.user || obj;
	const sub = root?.[ruleset] || root?.stats?.[ruleset] || root?.rulesets?.[ruleset] || root?.statistics || root?.profile || root;
	const rank = Number(
		root?.globalRank ?? root?.global_rank ?? sub?.globalRank ?? sub?.global_rank
		?? sub?.rank ?? sub?.pp_rank ?? root?.rank ?? 0,
	);
	const pp = Number(
		root?.pp ?? sub?.pp ?? root?.profile?.pp ?? sub?.performance ?? root?.performance ?? 0,
	);
	const accuracy = Number(root?.accuracy ?? sub?.accuracy ?? root?.profile?.accuracy ?? 0);
	const bestPpRank = Number(root?.highestRanks?.pp?.rank ?? 0);
	const countryRank = Number(root?.highestRanks?.country?.rank ?? 0);
	return {
		rank: Number.isFinite(rank) && rank > 0 ? Math.round(rank) : 0,
		pp: Number.isFinite(pp) && pp > 0 ? pp : 0,
		accuracy: Number.isFinite(accuracy) ? (accuracy <= 1.5 ? accuracy * 100 : accuracy) : 0,
		bestPpRank: Number.isFinite(bestPpRank) && bestPpRank > 0 ? Math.round(bestPpRank) : 0,
		countryRank: Number.isFinite(countryRank) && countryRank > 0 ? Math.round(countryRank) : 0,
	};
}

function extractRankingRows(resp, page, pageSize = 50) {
	const rawList = Array.isArray(resp)
		? resp
		: (resp?.ranking || resp?.rankings || resp?.entries || resp?.characters || resp?.leaderboard || resp?.rows || resp?.data || resp?.items || []);
	const effPageSize = rawList.length >= 20 ? rawList.length : pageSize;
	const out = [];
	rawList.forEach((item, i) => {
		const pp = Number(item?.pp ?? item?.stats?.pp ?? item?.profile?.pp ?? item?.performance ?? 0);
		const rank = Number(
			item?.globalRank ?? item?.global_rank ?? item?.rank ?? item?.position
			?? ((Math.max(1, page) - 1) * effPageSize + i + 1),
		);
		if (pp > 0 && rank > 0) out.push({ rank, pp, id: Number(item?.id ?? item?.characterId ?? item?.character?.id ?? 0) });
	});
	return out;
}

async function fetchJsonSafe(url, timeoutMs = 8000) {
	const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
	const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
	try {
		const r = await fetch(url, { headers: { Accept: "application/json" }, signal: ctrl?.signal });
		if (!r.ok) return null;
		return await r.json();
	} catch {
		return null;
	} finally {
		if (timer) clearTimeout(timer);
	}
}

async function fetchOnlineRankAnchor(host, characterId, ruleset) {
	const cacheKey = `${characterId}|${ruleset}`;
	if (rankCache.key === cacheKey && Date.now() - rankCache.at < 10 * 60 * 1000 && rankCache.info) {
		return rankCache.info;
	}
	if (!(characterId > 0)) throw new Error("当前为本地游客角色，无法查询全服排名");

	let prof = { rank: 0, pp: 0, accuracy: 0, bestPpRank: 0, countryRank: 0 };
	const rsEnc = encodeURIComponent(ruleset || "mania7k");

	// 1. Primary path: official public /v1/characters/:id/stats?ruleset=... (no OAuth 401!)
	const v1Stats = await fetchJsonSafe(`${PUBLIC_API_BASE}/v1/characters/${characterId}/stats?ruleset=${rsEnc}`);
	if (v1Stats) prof = extractRankAndPpFromChar(v1Stats, ruleset);

	// 2. Fallback to host.api if v1 didn't return rank
	const api = host?.api || globalThis.ossIdle?.api;
	if (!prof.rank && api) {
		try {
			if (typeof api.character === "function") {
				const cRes = await api.character(characterId, { ruleset });
				prof = extractRankAndPpFromChar(cRes, ruleset);
			}
		} catch { /* fallback */ }
		if (!prof.rank && typeof api.me === "function") {
			try {
				const mRes = await api.me({ ruleset });
				prof = extractRankAndPpFromChar(mRes, ruleset);
			} catch { /* ignore */ }
		}
	}
	if (!prof.rank || !prof.pp) {
		throw new Error("联网请求未返回排名数据，请检查网络连接或确认角色已同步至线上榜单");
	}

	// 3. Fetch nearby global leaderboard pages via official /v1/ranking/global/:page?ruleset=... (max 2 lightweight requests)
	const pageSize = 50;
	const myPage = Math.max(1, Math.ceil(prof.rank / pageSize));
	const pagesToFetch = myPage > 1 ? [myPage, myPage - 1] : [1];
	const ladder = [];

	for (const p of pagesToFetch) {
		const v1Board = await fetchJsonSafe(`${PUBLIC_API_BASE}/v1/ranking/global/${p}?ruleset=${rsEnc}`);
		if (v1Board) {
			const parsed = extractRankingRows(v1Board, p, pageSize);
			if (parsed.length) ladder.push(...parsed);
		}
	}
	if (!ladder.length && typeof api?.rankings === "function") {
		for (const p of pagesToFetch) {
			try {
				const r = await api.rankings("performance", { ruleset, page: p });
				ladder.push(...extractRankingRows(r, p, pageSize));
			} catch { /* skip */ }
		}
	}

	ladder.sort((a, b) => a.rank - b.rank);
	const dedup = [];
	const seenR = new Set();
	for (const x of ladder) {
		if (!seenR.has(x.rank)) { seenR.add(x.rank); dedup.push(x); }
	}

	const info = {
		onlineRank: prof.rank,
		onlinePp: prof.pp,
		onlineAcc: prof.accuracy,
		bestPpRank: prof.bestPpRank,
		countryRank: prof.countryRank,
		ladder: dedup,
		fetchedAt: Date.now(),
	};
	rankCache.key = cacheKey;
	rankCache.at = Date.now();
	rankCache.info = info;
	return info;
}

function estimateNewRank(rankInfo, deltaPp) {
	if (!rankInfo || !(rankInfo.onlineRank > 0) || !(rankInfo.onlinePp > 0)) return null;
	if (!(deltaPp > 0.05)) return { newRank: rankInfo.onlineRank, gain: 0, approx: false };
	const targetPp = rankInfo.onlinePp + deltaPp;
	const ladder = rankInfo.ladder || [];
	if (ladder.length >= 2) {
		// Exact lookup if targetPp falls inside the fetched nearby leaderboard pages
		const top = ladder[0];
		const bot = ladder[ladder.length - 1];
		if (targetPp <= top.pp && targetPp >= bot.pp) {
			let bestRank = rankInfo.onlineRank;
			for (const row of ladder) {
				if (targetPp >= row.pp) {
					bestRank = Math.min(bestRank, row.rank);
					break;
				}
			}
			const gain = Math.max(0, rankInfo.onlineRank - bestRank);
			return { newRank: bestRank, gain, approx: false };
		}
		// Beyond fetched top page: smooth log-rank extrapolation from fetched page slope
		const dPp = Math.max(1, top.pp - bot.pp);
		const dLogR = Math.log(Math.max(1, bot.rank)) - Math.log(Math.max(1, top.rank));
		const slope = clamp(dLogR / dPp, 0.00015, 0.015);
		const estRank = Math.max(1, Math.round(top.rank * Math.exp(-slope * Math.max(0, targetPp - top.pp))));
		return { newRank: Math.min(rankInfo.onlineRank, estRank), gain: Math.max(0, rankInfo.onlineRank - estRank), approx: true };
	}
	return null;
}

function sanitizePlaylistCode(raw) {
	let s = String(raw || "").trim().replace(/^["'`]+|["'`]+$/g, "").replace(/[\s\u200B-\u200D\uFEFF]+/g, "");
	if (!s) return "";
	let payload = s;
	if (s.toUpperCase().startsWith("SPPL1:")) {
		payload = s.slice(6);
	}
	// Normalize URL-safe Base64 and ensure valid 4-char padding
	payload = payload.replace(/-/g, "+").replace(/_/g, "/");
	const rem = payload.length % 4;
	if (rem === 2) payload += "==";
	else if (rem === 3) payload += "=";
	return `SPPL1:${payload}`;
}

function getSortedTop10(items, sortMode, dedupeMap = true, hideOutdated = true) {
	const base = hideOutdated ? items.filter((it) => !it.outdated) : items;
	const cmp =
		sortMode === "peak" ? (a, b) => b.peakXp - a.peakXp
		: sortMode === "xpm" ? (a, b) => b.medXpm - a.medXpm
		: (a, b) => b.medXp - a.medXp;
	const sorted = [...base].sort(cmp);
	if (!dedupeMap) return sorted.slice(0, 10);
	const seen = new Set();
	const out = [];
	for (const it of sorted) {
		if (seen.has(it.bid)) continue;
		seen.add(it.bid);
		out.push(it);
		if (out.length >= 10) break;
	}
	return out;
}

// ─── Stage 2 (v2.10.0): Speed-Gated Anti-Pushing & Anti-Cold Peak Playlist Generator ──
// Compressed local note heads. Low bits encode lane and LN, high bits are the time since the first note.
const physicalCache = new WeakMap();
const staminaCurve=makeCubicEase(.44,.66,.9,.4), jackCurve=makeCubicEase(.83,.63,.9,.71);
const jackEase=makeCubicEase(.3125,.1875,.6875,.8125), releaseCurve=makeCubicEase(.5,1,.95,.8);
const pressureCurve=makeCubicEase(0,.8,1,.5);
function physicalEstimate(bid,rate,skills,fast=false) {
	const chart=chartCache.get(+bid);
	if (!chart?.heads?.length || chart.keys!==7 || !SP_PHYSICAL_SKILLS.mania7k.every(k=>Number.isFinite(skills?.[k]?.level))) return null;
	const levels=SP_PHYSICAL_SKILLS.mania7k.map(k=>spEtMappedLevel(spEffectiveLevelOf(skills[k])));
	const key=[fast?1:3,rate,...levels.map(x=>Math.round(x*2))].join('/');
	let cache=physicalCache.get(chart);
	if (!cache) physicalCache.set(chart,cache=new Map());
	if(cache.has(key)) return cache.get(key);
	const lv=Object.fromEntries(SP_PHYSICAL_SKILLS.mania7k.map((k,i)=>[k,levels[i]]));
	const seeds = fast ? [47] : [11,47,83];
	const runs=seeds.map(seed=>notePressure(chart.heads,rate,lv,seed));
	const mean=k=>runs.length===1 ? runs[0][k] : runs.reduce((n,v)=>n+v[k],0)/runs.length;
	const result={share:mean("share"),spread:runs.length===1?0:Math.max(...runs.map(x=>x.share))-Math.min(...runs.map(x=>x.share)),
		speed:mean("speed"),stamina:mean("stamina"),jacks:mean("jacks"),ln:mean("ln"),over:mean("over")};
	if(cache.size>120) cache.clear();
	cache.set(key,result);
	return result;
}
// The public 7K bot delegates to four physical skills. Recompute only the note strain union.
// A private generator keeps recommendation order stable and never changes the game's RNG.
function notePressure(notes,rate,lv,seed) {
	const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
	const speed= speedEase(lv.speed/100), bonus=clamp(lv.speed-100,0,100);
	const comfort=4+11*speed+2*bonus, limit=3+29*speed+4*bonus;
	const sta=staminaCurve(lv.stamina/100), extra=staminaCurve((lv.stamina-100)/100);
	const colLimit=1.2+6.6*sta+.6*clamp(lv.stamina-100,0,100);
	const fatigue=Math.max(.001,(.03-.015*sta)*(1-.6*extra)), recovery=.025+.015*(sta+extra);
	const jack=(lo,hi)=>jackCurve(jackEase((lv.jacks-lo)/(hi-lo)));
	const jb=jack(0,100), j0=3+4*jb+.5*jack(0,50)+.65*jack(70,100)+1.75*jack(90,100)+8*jack(100,200);
	const j1=j0+1+2*jb, interval=1000/j1;
	const rel=lv.ln-7*releaseCurve(lv.ln/100);
	const base=(1-rel/120+releaseCurve(1-rel/120)*(.1+.02*releaseCurve(1-rel/150)))*.65;
	const releaseDecay=Math.max(.0001,.005*(speedEase(rel/100)+speedEase((rel-100)/100)));
	const releaseGain=.0008*(1-speedEase((rel-100)/100));
	const lanes=new Int32Array(7), last=Array(7).fill(-1e6), debt=Array(7).fill(0), prevJump=Array(7).fill(false), jv=Array(7).fill(0);
	const groups=[], times=[], weights=[];
	let first=0,head=0,weight=0,group=-1,st=0,sp=0,ln=0,lastLn=0,prevTime=0;
	let hot=0,ss=0,ts=0,js=0,ls=0,over=0;
	for(let a=0,b=0;a<notes.length;a=b){
		const ms=notes[a]>>>4, time=ms/rate;
		let left=0;
		for(b=a;b<notes.length && (notes[b]>>>4)===ms;b++) if((notes[b]&7)<4)left++;
		while(first<a && (notes[first]>>>4)<ms-1000*rate) {
			lanes[notes[first]&7]--;
			if(groups[first]!==groups[first+1]||first+1===a)weight-=weights[groups[first]];
			first++;
		}
		// Recent windows exclude the whole current chord, including its other columns.
		const nps=Math.max(0,weight), dt=(time-prevTime)/1000;
		if(a){
			const busy=Math.max(lanes[0],lanes[1],lanes[2],lanes[3]);
			const target=(Math.max(0,busy/colLimit-1)*5)**1.6;
			st+=(target-st)*(1-Math.exp(-dt*(target>st?fatigue:recovery)));
		}
		prevTime=time;
		for(let i=a;i<b;i++){
			const col=notes[i]&7, hold=notes[i]&8, jump=(col<4?left:b-a-left)>1;
			let increment=0, loss=0;
			if(nps<=comfort) loss=.3-.15*nps/comfort;
			else if(nps<=limit){const t=(nps-comfort)/(limit-comfort);loss=.15-.11*t;increment=.02*t;}
			else if(nps<limit*1.1){const t=(nps/limit-1)*10;loss=.15-.1*t;increment=.015*t;}
			else if(nps<limit*1.3){const t=(nps/limit-1.1)*5;loss=.05-.04*t;increment=(.015+.035*t)*(1+Math.min(1,sp));}
			else {const t=clamp((nps/limit-1.3)/.26,0,1);loss=.01*(1-t);increment=.05*(1+Math.min(1,sp))*(1-t)+t;}
			sp=Math.min(3,sp*(1-loss)+pressureCurve(increment));
			const gap=time-last[col];
			if(gap>=80 || random()>=(80-gap)/60){
				const hz=1000/gap, relief=prevJump[col] && jump ? .6 : 1;
				let delta=interval-gap;
				if(delta>0) delta*=relief;
				jv[col]=0;
				if(hz>j1){
					jv[col]=Math.min(1,(debt[col]+delta)/interval);
					if(random()<.01+.14*jb)delta=-debt[col];
				}else if(hz>j0){
					const t=(hz-j0)/(j1-j0);
					jv[col]=(.1+.3*t)*relief;
					if(random()<.01+.14*jb)delta+=t*.5*interval*relief;
				}
				debt[col]=Math.max(0,debt[col]+delta);last[col]=time;prevJump[col]=jump;
			}
			let tail=0;
			if(hold){
				ln=clamp(ln*Math.exp(-releaseDecay*(time-lastLn)/1000)+releaseGain,base,1);
				lastLn=time;tail=(ln-base)/(1-base);
			}
			ss+=sp>.2; ts+=st>.2; js+=jv[col]>.2; ls+=tail>.2;
			hot+=Math.max(sp,st,jv[col],tail)>.2;
			over+=sp>1.6 || st>.9 || debt[col]>105;
		}
		// The public speed model caches each chord's weight at its first appearance.
		for(let i=a;i<b;i++){
			const col=notes[i]&7;
			lanes[col]++;
			if(i===a && (group<0 || first===a || time-times[group]>=80 || random()>=(80-time+times[group])/60)){
				group++;times.push(time);weights.push(0);
			}
			groups.push(group);
		}
		if(times[group]===time){
			let mask=0;
			for(let i=a;i<b;i++)mask|=(notes[i]&7)<2?1:2;
			const w=(b-a)/(mask===3?1:1.75)/(b-a===3?1.5:b-a===4?2:1);
			weights[group]=w;weight+=w;
		}
	}
	const n=notes.length;
	return {share:Math.min(1,hot/n/.4),speed:ss/n,stamina:ts/n,jacks:js/n,ln:ls/n,over:over/n};
}

// One chart, one vote. Keep failures and avoid treating a farmed chart as many independent neighbours.
const scoutTraining=new WeakMap();
function scoutSamples(stats){
	if(!stats)return [];
	if(scoutTraining.has(stats))return scoutTraining.get(stats);
	const unique=new Map();
	for(const s of stats.featureSamples||[]){
		if(!s.bid || (s.playedAt && s.playedAt<Date.now()-30*DAY_MS) || normalizeMods(s.mods).split(",").some(m=>m && m!=="RT") ||
			stats.quality?.get(sampleKey(s.bid,s.rate,s.mods))?.stage==="earlier")continue;
		unique.set(s.bid,s);
	}
	const rows=[...unique.values()];
	scoutTraining.set(stats,rows);
	return rows;
}
const xpReference=new WeakMap();
function skillForecast(data,rec,phys){
	const scores={}, medGains={}, pace=data.xpPace;
	let scale=xpReference.get(data);
	if(!scale){
		scale={};
		for(const sk of SKILLS_7K){
			const rates=(data.rankings?.[sk]||[]).filter(x=>!x.outdated&&x.effDur>0&&x.medXp>0)
				.map(x=>x.medXp/x.effDur).sort((a,b)=>a-b);
			scale[sk]=rates[Math.floor(.8*rates.length)]||0;
		}
		xpReference.set(data,scale);
	}
	const nearby=rec.pred.neighbors.filter(x=>x.s.passed&&x.s.acc>=93).map(({s,w})=>({
		w,sec:s.effDur,rec:pace?.comboXp?.get(sampleKey(s.bid,s.rate,s.mods))?.recent
	})).filter(x=>x.sec>0 && x.rec && Object.values(x.rec).some(a=>a?.some(v=>v>0)));
	const blend=Math.min(.63,nearby.length*.11);
	for(const sk of SKILLS_7K){
		const pts=nearby.map(x=>[(median(x.rec[sk]||[])||0)/x.sec,x.w]);
		const rate=pts.length?weightedMiddle(pts):0;
		const prior=Number(phys[sk])||0;
		const w=scale[sk] || !rate ? blend : 0;
		scores[sk]=prior>0 ? prior*(1-w)+w*clamp(85*rate/(scale[sk]||rate||1),0,100) : 0;
		medGains[sk]=Math.round(rate*rec.effSec);
	}
	return {scores,medGains,support:nearby.length};
}
const lnScans=new WeakMap();
function spHoldOverlapMult(count){
	if(count<=1)return 1;
	if(count===2)return 1.25;
	if(count===3)return 1.75;
	return 1.75+0.45*(count-3);
}
function releaseWall(c,rate,lv,independent=lv){
	if(!c?.heads?.length || !(rate>0) || !Number.isFinite(lv) || c.heads.length<72 || (c.lnRatio!=null && (c.lnRatio+.005)*c.heads.length<72))return null;
	let cache=lnScans.get(c);
	if(!cache){cache=new Map();lnScans.set(c,cache);}
	const id=rate+"/"+Math.round(lv*10)+"/"+Math.round((Number.isFinite(independent)?independent:lv)*10);
	if(cache.has(id))return cache.get(id);
	if(cache.size>=48)cache.clear();
	const rel=lv-7*releaseCurve(lv/100);
	const floor=(1-rel/120+releaseCurve(1-rel/120)*(.1+.02*releaseCurve(1-rel/150)))*.65;
	const decay=Math.max(.0001,.005*(speedEase(rel/100)+speedEase((rel-100)/100)));
	const gain=.0008*(1-speedEase((rel-100)/100));
	const bins=new Map();
	let q=floor,last=0,out=null;
	const until=new Float64Array(7);
	let occupancy=0,prev=-1;
	for(let i=0;i<c.heads.length;i++){
		const head=c.heads[i],ln=head&8,t=(head>>>4)/rate;
		if(ln){
			if(t!==prev){prev=t;occupancy=0;for(let k=0;k<7;k++)if(until[k]>t)occupancy++;}
			until[head&7]=t+(c.tails?.[i]||0)/rate;
			q=clamp(q*Math.exp(-decay*(t-last)/1000)+gain,floor,1);last=t;
		}
		const index=Math.floor((t+(c.tails?.[i]||0)/rate)/1000);
		if(!bins.has(index))bins.set(index,[0,0,0,0]);
		const v=bins.get(index);v[0]++;
		if(ln){v[1]++;v[2]+=q;v[3]+=Math.max(0,spHoldOverlapMult(occupancy)-1);}
	}
	const minDensity=clamp(12+(.8*(7-(c.fullHP??c.hp??7))),9,16);
	const groups=[];
	for(const i of [...bins.keys()].sort((a,b)=>a-b)){
		let count=0,ln=0,load=0,overlap=0;
		for(let j=i;j<i+8;j++){
			const b=bins.get(j);
			if(b){count+=b[0];ln+=b[1];load+=b[2];overlap+=b[3];}
		}
		if(ln<8*minDensity||ln<.70*count)continue;
		const indepVal=Number.isFinite(independent)?independent:lv;
		const compound=overlap/ln*clamp((115-indepVal)/20,0,1.4)*clamp((112-lv)/18,0,1.5);
		if(load/ln<.90 && !(compound>=.13 && ln/8>minDensity*1.2))continue;
		const when=i*1000+(c.firstTime||0)/rate;
		const lastGrp=groups.at(-1);
		if(!lastGrp||when-lastGrp.end>2000)groups.push({kind:"ln",when,end:when+8000,load,rate,peak:ln/8});
		else {lastGrp.end=Math.max(when+8000,lastGrp.end);lastGrp.load=Math.max(load,lastGrp.load);lastGrp.peak=Math.max(ln/8,lastGrp.peak);}
	}
	const high=groups.reduce((m,x)=>Math.max(x.load,m),0);
	out=groups.find(x=>x.load>=high*.90)??null;
	cache.set(id,out);return out;
}
function lnHazard(stats,bid,rate,mods){
	if(!stats||normalizeMods(mods).includes("NF"))return null;
	const k=sampleKey(bid,rate,mods),past=stats.comboPassStats?.get(k);
	if(stats.quality?.get(k)?.stage==="near"&&past?.recent?.length>=2&&past.recent.slice(-2).every(Boolean))return null;
	const lnLv=spNumSkillLv(stats.charSkills?.ln,NaN);
	const indLv=spNumSkillLv(stats.charSkills?.independence,lnLv);
	if(!Number.isFinite(lnLv))return null;
	return releaseWall(chartCache.get(+bid),rate,lnLv,indLv);
}
function coldSkills(d,shape,m){
	const out={};
	for(const [k,v] of Object.entries(d?.passStats?.charSkills||{}))out[k]=spNumSkillLv(v,70);
	const warm=spWarmthAt(m,shape.curve);
	const fat=spFatigueOf(m);
	for(const k of SP_PHYSICAL_SKILLS.mania7k){
		const s=d?.skillDetails?.[k];
		if(!Number.isFinite(s?.level))continue;
		const playLv=spPlayLevel(s),pr=Number(s.prestige||0);
		const keep=spPlayStrengthMult(playLv,fat,warm);
		const heldXp=spXpBelow(Math.max(0,Math.floor(Number(s.level))))+Math.max(0,Number(s.xp||0));
		out[k]=spEtMappedLevel(spLevelFromLifetimeXp(heldXp*keep)+pr);
	}
	return out;
}
function coolingHistory(data){
	const seen=new Map(data?.xpPace?.liveDirections||[]);
	for(const x of data?.thermalRows||[]){
		if(!Number.isFinite(x?.heat))continue;
		const prev=seen.get(x.k);
		if(!prev||(prev.at||0)<=(x.at||0))seen.set(x.k,x);
	}
	const cid=Number(data?.characterId||0);
	const gen=Number(data?.liveProfile?.rawMe?.generation??data?.liveProfile?.generation??0);
	const curGeneSig=skillGeneKey(data?.liveProfile?.genetics);
	if(cid>0&&passiveInsightHints.size>0){
		for(const h of passiveInsightHints.values()){
			if(h.cid===cid&&h.gen===gen&&(!curGeneSig||!h.geneSig||h.geneSig===curGeneSig)&&h.trend!=null&&h.trend<=0&&Date.now()-h.at<6*3600000){
				const prev=seen.get(h.k);
				if(!prev||(prev.at||0)<=h.at)seen.set(h.k,{k:h.k,heat:0,dir:"cool",at:h.at});
			}
		}
	}
	return seen;
}
function planWriteIssue(plan,keepPeak,targets){
	if(!plan?.entries?.length)return "没有可写入的曲目，请调整目标或曲库。";
	if(!targets?.some(k=>plan.expectedBySkill?.[k]>0))return "所选技能预计均为零 XP，请更换目标或调整每图上限。";
	if(keepPeak&&!plan.entered)return "循环 24h 仍未进入 Peak，请补充合适的升温或降温曲。";
	if(keepPeak&&plan.exitSec!=null)return "循环预计在 "+fmtTime(plan.exitSec)+" 后偏离恒温，可改编 24h 或调整技能组合。";
	return "";
}
function drainSteps(it){
	let step=it.next();
	while(!step.done)step=it.next();
	return step.value;
}
function runSliced(it,valid,sliceMs=6){
	return new Promise((resolve,reject)=>{
		const pump=()=>{
			if(valid && !valid()){resolve(null);return;}
			const deadline=(typeof performance!=="undefined"?performance.now():Date.now())+sliceMs;
			try{
				while(true){
					const step=it.next();
					if(step.done){resolve(step.value);return;}
					if((typeof performance!=="undefined"?performance.now():Date.now())>=deadline)break;
				}
			}catch(err){reject(err);return;}
			setTimeout(pump,0);
		};
		setTimeout(pump,0);
	});
}
const scoutKey=id=>"skillpilot:scout:v1:7k:"+id;
function scoutPrefs(id){
	let prefs={};
	try{prefs=JSON.parse(localStorage.getItem(scoutKey(id)))||{};}catch{}
	return {skip:prefs.skip||{},cool:prefs.cool||{},cold:prefs.cold||{},last:prefs.last||null,
		dismissedAt:Number(prefs.dismissedAt||0),
		dismissedKinds:Array.isArray(prefs.dismissedKinds)?prefs.dismissedKinds:null,
		strainLv:prefs.strainLv||{}};
}
function excluded(prefs,bid){return prefs.skip[bid]===true || prefs.cool[bid]>Date.now();}
function saveScout(id,prefs){
	for(const k in prefs.cool)if(prefs.cool[k]<=Date.now())delete prefs.cool[k];
	const keys=Object.keys(prefs.strainLv||{});
	if(keys.length>600){for(const k of keys.slice(0,keys.length-500))delete prefs.strainLv[k];}
	try{localStorage.setItem(scoutKey(id),JSON.stringify(prefs));return true;}catch{return false;}
}
function spSkillMultOf(skObj){
	if(!skObj)return 1;
	if(Number(skObj.xpMultiplier)>0)return Number(skObj.xpMultiplier);
	try{
		const d=LocalMania?.skillXPMultiplier?.(Number(skObj.upgrades||0),Number(skObj.overdrive||0),Number(skObj.prestige||0));
		const v=typeof d?.toNumber==="function"?d.toNumber():Number(d);
		if(v>0&&Number.isFinite(v))return v;
	}catch{}
	return 1;
}
function spPhysAvgMapped(skillDetails){
	const vals=SP_PHYSICAL_SKILLS.mania7k
		.map(k=>skillDetails?.[k]&&Number.isFinite(skillDetails[k].level)?spEtMappedLevel(spPlayLevel(skillDetails[k])):null)
		.filter(v=>v!=null);
	return vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:0;
}
function buildEraSnapshot(data,entries=[],planMeta=null){
	const sd=data?.skillDetails||{};
	const steps=speedSteps(sd.speed),minR=legalRate(0.1,steps),maxR=legalRate(3.0,steps);
	const prestige={},upgrades={},mult={},mapped={};
	for(const k of SKILLS_7K){
		prestige[k]=Number(sd[k]?.prestige||0);
		upgrades[k]=Number(sd[k]?.upgrades||0);
		mult[k]=+spSkillMultOf(sd[k]).toFixed(4);
		mapped[k]=sd[k]&&Number.isFinite(sd[k].level)?+spEtMappedLevel(spPlayLevel(sd[k])).toFixed(2):0;
	}
	const targets=planMeta?.targetSkills?.length
		?[...planMeta.targetSkills]
		:[...new Set(entries.filter(e=>!e.explore&&e.source&&(!e.skill||e.skill===e.source)).map(e=>e.source))];
	const durMin=Math.max(1,(Number(planMeta?.totalSec)||entries.reduce((s,e)=>s+(Number(e.totalDur)||Number(e.effDur||120)*Number(e.repeat||1)),0))/60);
	const expXpm={};
	for(const sk of targets){
		const tot=planMeta?.expectedBySkill?.[sk]??entries.filter(e=>e.source===sk).reduce((s,e)=>s+Number(e.expXp||0),0);
		if(tot>0)expXpm[sk]=+(tot/durMin).toFixed(2);
	}
	const wg=data?.warmProfile?.warmGenes||{};
	const genesSig=Object.entries(wg).filter(([,v])=>Number(v)>0).map(([k,v])=>`${k}:${+Number(v).toFixed(2)}`).sort().join(",");
	const gen=Number(data?.generation??data?.liveProfile?.rawMe?.generation??data?.liveProfile?.rawV1?.generation??data?.liveProfile?.generation??0)||0;
	return {generation:gen,genesSig,staminaGear:Number(sd.stamina?.upgrades||0),minRate:minR,maxRate:maxR,
		stepsCnt:Number.isFinite(steps)?steps:0,physAvg:+spPhysAvgMapped(sd).toFixed(2),memLv:mapped.memory||0,
		prestige,upgrades,mult,mapped,targets,expXpm};
}
function resolveStrengthAdjustedStrain(data,k,known,modeled,prior,curPhysAvg,prefs){
	if(known==null||!Number.isFinite(known))return null;
	const bag=prefs?.strainLv;
	const obsLv=bag&&Number.isFinite(bag[k])?Number(bag[k]):null;
	if(obsLv==null){
		if(bag&&curPhysAvg>0)bag[k]=+curPhysAvg.toFixed(2);
		return known;
	}
	const dLv=curPhysAvg-obsLv;
	if(dLv<2.0)return known;
	const parts=String(k).split("|"),bid=Number(parts[0]),rate=Number(parts[1]||1);
	const curMod=modeled||(chartCache.get(bid)?.heads&&data?.skillDetails?physicalEstimate(bid,rate,data.skillDetails,true):null);
	if(curMod&&data?.skillDetails){
		const obsSkills=Object.fromEntries(Object.entries(data.skillDetails).map(([sk,v])=>{
			if(!v||!spIsPhysicalSkill("mania7k",sk))return [sk,v];
			const baseLv=Number(v.xp_level??v.level??1),oldLv=Math.max(1,baseLv-dLv);
			return [sk,{...v,level:Math.round(oldLv),xp_level:Math.round(oldLv)}];
		}));
		const oldMod=physicalEstimate(bid,rate,obsSkills,true);
		if(oldMod&&oldMod.share>0.08){
			const drop=Math.min(curMod.share-oldMod.share,-0.012*dLv*known);
			return clamp(known+drop,0,1);
		}
	}
	const w=Math.exp(-dLv/6);
	return clamp(known*w+(Number.isFinite(prior)?prior:known*0.6)*(1-w),0,1);
}
function dismissPlaylistWatchdog(characterId,report=null){
	const prefs=scoutPrefs(characterId);
	if(!prefs.last?.at)return false;
	if(report?.active&&Array.isArray(report.alerts)){
		if(report.builtAt&&prefs.last.at!==report.builtAt)return false;
		const prior=prefs.dismissedAt===prefs.last.at&&Array.isArray(prefs.dismissedKinds)?prefs.dismissedKinds:[];
		prefs.dismissedAt=prefs.last.at;
		prefs.dismissedKinds=[...new Set([...prior,...report.alerts.map(a=>a.key||a.kind)])].slice(-100);
		return saveScout(characterId,prefs);
	}
	prefs.dismissedAt=prefs.last.at;
	prefs.dismissedKinds=null;
	return saveScout(characterId,prefs);
}
function evaluatePlaylistWatchdog(data,prefsArg=null){
	const empty={active:false,severity:"ok",alerts:[],thermalShift:0,playlistId:null,builtAt:0};
	if(!data?.characterId||!data?.skillDetails)return empty;
	const prefs=prefsArg||scoutPrefs(data.characterId),last=prefs.last;
	if(!last?.entries?.length||!last?.era)return empty;
	if(prefs.dismissedAt===last.at&&!Array.isArray(prefs.dismissedKinds))return empty;
	const era=last.era,sd=data.skillDetails,genes=data.warmProfile?.warmGenes||{};
	const shape=data.warmProfile?.shape||spWarmShape(Number(sd.stamina?.upgrades||0),genes);
	const steps=speedSteps(sd.speed),curMinR=legalRate(0.1,steps),curMaxR=legalRate(3.0,steps);
	const curGear=Number(sd.stamina?.upgrades||0),curPhysAvg=spPhysAvgMapped(sd);
	const curMemLv=sd.memory&&Number.isFinite(sd.memory.level)?spEtMappedLevel(spPlayLevel(sd.memory)):0;
	const alerts=[];
	let severity="ok",thermalShift=0;
	const bump=lv=>{if(lv==="danger")severity="danger";else if(lv==="warn"&&severity!=="danger")severity="warn";else if(lv==="info"&&severity==="ok")severity="info";};
	const pushAlert=(kind,level,text,detail="")=>{
		const key=`${kind}|${detail}`;
		if(prefs.dismissedAt===last.at&&Array.isArray(prefs.dismissedKinds)&&prefs.dismissedKinds.includes(key))return false;
		alerts.push({kind,key,level,text});
		bump(level);
		return true;
	};
	const watchSkills=[...new Set([...(era.targets||[]),"speed","stamina"])];
	const prestiged=watchSkills.filter(k=>Number(sd[k]?.prestige||0)!==Number(era.prestige?.[k]||0));
	const illegalCnt=last.entries.filter(e=>Math.abs(legalRate(Number(e[1]||1),steps)-Number(e[1]||1))>0.001).length;
	const gearChanged=curGear!==Number(era.staminaGear||0);
	const curGen=Number(data?.generation??data?.liveProfile?.rawMe?.generation??data?.liveProfile?.rawV1?.generation??data?.liveProfile?.generation??0)||0;
	const genChanged=Number(era.generation||0)>0&&curGen>0&&curGen!==Number(era.generation);
	const curGenesSig=Object.entries(genes).filter(([,v])=>Number(v)>0).map(([k,v])=>`${k}:${+Number(v).toFixed(2)}`).sort().join(",");
	const genesChanged=typeof era.genesSig==="string"&&era.genesSig!==curGenesSig;
	if(genChanged||genesChanged||prestiged.length||illegalCnt>0||gearChanged){
		const parts=[];
		if(genChanged)parts.push(`世代更迭 (Gen ${era.generation}→${curGen})`);
		if(genesChanged)parts.push("热身基因已变更");
		if(prestiged.length)parts.push(`${prestiged.map(k=>SKILL_SHORT[k]?.[0]||k).join("/")} 已转生`);
		if(illegalCnt>0)parts.push(`${illegalCnt} 首倍速超出当前解锁范围 (${curMinR.toFixed(2)}x–${curMaxR.toFixed(2)}x)`);
		if(gearChanged)parts.push(`Stamina 档位变更 (U${era.staminaGear}→U${curGear}) 致温区位移`);
		pushAlert("era-shift","danger",`结构换代：${parts.join(" · ")}，建议立即重编覆盖`,parts.join("|"));
	}
	const dPhys=curPhysAvg-Number(era.physAvg||curPhysAvg),dMem=curMemLv-Number(era.memLv||curMemLv);
	const gapMin=(Number(last.delay??10)+LEAD_SEC)/60;
	let warmersTotal=0,warmersCooled=0;
	for(const e of last.entries){
		const oldSh=Number(e[4]);
		if(!Number.isFinite(oldSh)||heatRate(oldSh,genes)*2<=gapMin)continue;
		warmersTotal++;
		const mod=chartCache.get(Number(e[0]))?.heads?physicalEstimate(Number(e[0]),Number(e[1]||1),sd,true):null;
		const estSh=mod?clamp(mod.share+(oldSh-mod.share)*Math.exp(-Math.max(0,dPhys)/4),0,1):clamp(oldSh-Math.max(0,dPhys)*0.014-Math.max(0,dMem)*0.003,0,1);
		if(heatRate(estSh,genes)*2<=gapMin||oldSh-estSh>=0.065)warmersCooled++;
	}
	let driftPerHr=0;
	const wu=data.warmup;
	if(wu?.live&&Number.isFinite(wu.minutes)){
		const barNow=Number.isFinite(wu.bar)?wu.bar:shape.barAt(wu.minutes);
		const planMap=new Map(last.entries.map(e=>[sampleKey(e[0],e[1],e[2]||""),Number(e[4])]));
		const rawRecent=(data.recentPlayLog||data.passStats?.historyRows||[]).filter(r=>Number(r.playedAt||r.at||0)>last.at);
		const matched=rawRecent.filter(r=>planMap.has(r.k||sampleKey(r.bid,r.rate,r.mods||"")));
		if(Number.isFinite(last.start)&&rawRecent.length>=4&&matched.length>=Math.ceil(rawRecent.length*0.6)&&(Date.now()-last.at)<18*3600000){
			let simM=Number(last.start);
			const asc=[...rawRecent].sort((a,b)=>Number(a.playedAt||a.at)-Number(b.playedAt||b.at));
			if(asc.length<=35&&(Date.now()-last.at)<asc.length*380000){
				for(const r of asc){
					const rk=r.k||sampleKey(r.bid,r.rate,r.mods||"");
					const sh=planMap.get(rk)??0.25;
					const ct=chartTimes(rk);
					const durS=ct?.active || (Number(r.effDur)>0 ? Number(r.effDur) : (Number(metaCache.get(Number(r.bid))?.dur)||135)/Math.max(0.5,Number(r.rate||1)));
					const settled=clamp(restMinutes(simM,LEAD_SEC/60,shape,genes)+heatRate(sh,genes)*Math.max(15,durS)/60,0,SP_STRAIN_CAP);
					simM=restMinutes(settled,Number(last.delay??10)/60,shape,genes);
				}
				const elHr=Math.max(0.25,(Date.now()-last.at)/3600000);
				driftPerHr=(wu.minutes-simM)/elHr;
			}
		}
		if(barNow<0.43&&(matched.length>=2||(Date.now()-last.at)<12*3600000)){
			pushAlert("thermal-low","danger",`失温告警：当前热身已跌至 ${Math.round(barNow*100)}%（低于 43% 护栏），产热已不足维持 Peak`,String(Math.floor(barNow*50)));
			thermalShift=Math.min(thermalShift,-0.035);
		}else if(barNow>0.57&&(matched.length>=2||(Date.now()-last.at)<12*3600000)){
			pushAlert("thermal-high","warn",`过热告警：当前热身已升至 ${Math.round(barNow*100)}%（高于 57% 护栏），建议补充降温曲防冲出 Peak`,String(Math.floor(barNow*50)));
			thermalShift=Math.max(thermalShift,0.030);
		}
	}
	if(dPhys>=3.0||(warmersTotal>0&&warmersCooled>=Math.max(1,Math.ceil(warmersTotal*0.35)))||driftPerHr<-6.0){
		const why=driftPerHr<-6.0?`实测温差偏冷 ${driftPerHr.toFixed(1)} min/h`:`物理均级提升 +${Math.max(0,dPhys).toFixed(1)} 致 ${warmersCooled}/${Math.max(1,warmersTotal)} 首暖手曲产热下移`;
		pushAlert("strength-cool","warn",`产热衰减：${why}，重编可自动补足升温曲`,`${Math.floor(dPhys)}:${warmersCooled}`);
		thermalShift=clamp(Math.min(thermalShift,(driftPerHr<-4?driftPerHr/180:0)-Math.max(0,dPhys)*0.007),-0.06,-0.015);
	}
	for(const sk of (era.targets||[])){
		const oldM=Number(era.mult?.[sk]||1),curM=spSkillMultOf(sd[sk]);
		const ratio=oldM>0?curM/oldM:1;
		const rMap=new Map((data.rankings?.[sk]||[]).map(it=>[sampleKey(it.bid,it.rate,it.rawMods??it.mods),it]));
		let decayedCnt=0;
		for(const e of last.entries){
			const hit=rMap.get(sampleKey(e[0],e[1],e[2]||""));
			if(hit&&(hit.outdated||hit.tailDecaying))decayedCnt++;
		}
		if(ratio<0.82){
			pushAlert("xp-buff-drop","info",`${SKILL_SHORT[sk]?.[0]||sk} XP 倍率回落（建单 ${oldM.toFixed(2)}x → 当前 ${curM.toFixed(2)}x，约 ${Math.round(ratio*100)}%）：系转生/重置后 Upgrade 与 Overdrive 未点满，榜单已按实时倍率折算`,sk);
		}else if(decayedCnt>0&&ratio>=0.90){
			pushAlert("map-outgrown","warn",`${SKILL_SHORT[sk]?.[0]||sk} 倍率未降，但歌单内 ${decayedCnt} 首旧图因等级提升出现基础 XP 衰减/触底，建议重编提星换图`,`${sk}:${decayedCnt}`);
		}
	}
	return {active:alerts.length>0,severity,alerts,thermalShift,builtAt:last.at,playlistId:last.playlistId??null};
}
function notePlaylist(data,entries,delay,scout=false,planMeta=null,playlistId=null){
	const prefs=scoutPrefs(data.characterId);
	for(const e of entries)if(scout||e.explore)prefs.cool[e.bid]=Date.now()+3*DAY_MS;
	prefs.last={at:Date.now(),delay,start:data.warmup?.minutes,playlistId:playlistId??null,era:buildEraSnapshot(data,entries,planMeta),
		entries:entries.map(e=>[e.bid,e.rate,e.mods,e.repeat,e.strainShare,e.explore])};
	prefs.dismissedAt=0;
	prefs.dismissedKinds=null;
	return saveScout(data.characterId,prefs);
}
function rotation(bid,day){
	const v=Math.sin(Number(bid)*12.9898+day*78.233)*43758.5453;
	return v-Math.floor(v);
}
function discoveryRows(data,chosen,day){
	const out=new Map(), cnt=new Map();
	const charts=buildUnplayedGemPool(data,5,true).candidates
		.filter(g=>chosen.includes(g.bestSkill) && g.passRatePct>=92 && g.pred.predAcc-g.pred.accStd>=93)
		.map(g=>({...g,rank:g.multFactor*g.scores[g.bestSkill]*(.67+.33*rotation(g.bid,day))}))
		.sort((a,b)=>b.rank-a.rank);
	for(const g of charts){
		const sk=g.bestSkill, explore=g.playCnt?"试速":"新图", group=sk+explore;
		if((cnt.get(group)||0)>=16)continue;
		const physical=physicalEstimate(g.bid,g.idealRate,data.skillDetails);
		if(!physical || physical.over>.035 || physical.spread>.2)continue;
		cnt.set(group,(cnt.get(group)||0)+1);
		if(!out.has(sk))out.set(sk,[]);
		const xp=g.medGains[sk];
		out.get(sk).push({bid:g.bid,title:g.title,version:g.version,rate:g.idealRate,rawMods:"",
			explore,plays:0,medXp:xp,peakXp:xp,medGains:g.medGains,effDur:g.effSec,effSr:g.effSr,
			avgAcc:g.pred.predAcc,avgMiss:0,strainShare:physical.share});
	}
	return out;
}
function calibrationData(data,shown=[]){
	const now=Date.now(), age=t=>Math.round((now-t)/1000), p=scoutPrefs(data.characterId);
	const last=p.last?{age:age(p.last.at),start:p.last.start,delay:p.last.delay,entries:p.last.entries}:null;
	const gains=x=>Object.fromEntries(SKILLS_7K.filter(k=>x?.[k]!=null).map(k=>[k,Number(x[k])]));
	const scores=(data.passStats?.historyRows||[]).map(x=>[age(x.at),x.k,x.acc,x.miss,gains(x.gains),x.mind]);
	const samples=readSamples(data.characterId).map(x=>[age(x.at),x.key,x.share,x.band]);
	const observed=readBook(data.characterId).rows.map(x=>[age(x.at),x.k,x.src,x.v,x.fail,x.start,x.shift]);
	const ids=new Set([...Object.keys(data.playedBidCounts||{}).map(Number),...shown.map(x=>x.bid),...Object.keys(p.skip).map(Number),...(last?.entries||[]).map(e=>e[0]),...scores.map(x=>+x[1].split("|")[0])]);
	const maps={};
	for(const bid of ids){
		const meta=metaCache.get(bid), chart=chartCache.get(bid);
		maps[bid]=[meta?.sr,meta?.dur,meta?.bpm,meta?.objects,chart?.p95Nps,chart?.peakColNps,chart?.peakJack1s,
			chart?.lnRatio,chart?.maxSimulHold,chart?.svJumps,chart?.chord3Pct,chart?.chord4Pct,chart?.hp,chart?.od];
	}
	return {version:"3.4.0",mode:"mania7k",order:SKILLS_7K,skills:skillVector(data.skillDetails),
		held:SKILLS_7K.map(k=>{const v=data.skillDetails[k];return [v?.level,v?.xp,v?.lifetimeXp];}),
		delay:queueDelay(),timing:data.timing,thermal:(data.thermalRows||[]).map(x=>[age(x.at),x.k,x.heat,x.lv]),warm:[data.warmup?.live,data.warmup?.bar,data.warmup?.minutes],
		genes:data.warmProfile?.warmGenes,scores,observed,samples,maps,last,skip:Object.keys(p.skip).map(Number),
		shown:shown.map(x=>[x.bid,x.idealRate,x.bestSkill,x.pred?.passRatePct,x.pred?.predAcc])};
}
// The browser stores the 7K library separately from the save. Open only an existing
// database, never migrate it, and read only the chart text and the set metadata.
function localMapLibrary(){
	if(globalThis.ossIdleDesktop?.library)return globalThis.ossIdleDesktop.library;
	if(!globalThis.indexedDB)return null;
	const read=async(store,key)=>new Promise((resolve,reject)=>{
		const op=indexedDB.open("beatmaps");
		op.onupgradeneeded=()=>op.transaction.abort();
		op.onerror=()=>reject(op.error);
		op.onsuccess=()=>{
			const db=op.result;
			try{
				const src=db.transaction(store,"readonly").objectStore(store);
				const req=key===undefined?src.getAll():src.get(key);
				req.onerror=()=>reject(req.error);
				req.onsuccess=()=>resolve(req.result);
			} catch(err){reject(err);} finally{db.close();}
		};
	});
	let lastId, charts;
	return {
		async list(){
			const meta=await read("meta");
			return meta.filter(x=>x?.id&&Array.isArray(x.versions)).map(x=>({name:"idb:"+x.id,
				info:{...x,versions:x.versions.map(v=>({...v,file:String(v.id)}))}}));
		},
		async read(kind,folder,bid){
			if(kind!=="maps" || !String(folder).startsWith("idb:"))return;
			const id=Number(folder.slice(4));
			if(!(id>0))return;
			if(id!==lastId){charts=await read("charts",id);lastId=id;}
			const text=charts?.[Number(bid)];
			return typeof text==="string"?text:undefined;
		}
	};
}
// Estimate the four held skills independently, without ever granting a future rate unlock.
// Only rescore local charts whose projected mapped levels have changed materially.
function thermalProgress(data,shape,genes){
	const keys=SP_PHYSICAL_SKILLS.mania7k, initial=data.skillDetails||{};
	if(!keys.every(k=>Number.isFinite(initial[k]?.level)))return null;
	const state=Object.fromEntries(keys.map(k=>[k,[initial[k].level,Number(initial[k].xp)||0,0]]));
	const active=Object.fromEntries(keys.map(k=>[k,{...initial[k]}]));
	const first=keys.map(k=>spEtMappedLevel(spEffectiveLevelOf(initial[k])));
	const topFirst=Math.max(...first,1);
	// Estimate fallback XP/sec for freshly-Prestiged lagging physical skills (e.g. Stamina P4·U0) whose pre-Prestige medGains were 0.
	const reboundXps={};
	for(let i=0;i<keys.length;i++){
		const k=keys[i],skObj=initial[k];
		if((Number(skObj?.prestige||0)>0 || topFirst>=75) && first[i]<topFirst-15){
			const rates=(data.rankings?.[k]||[]).filter(x=>!x.outdated&&x.medXp>0&&x.effDur>0).map(x=>x.medXp/x.effDur);
			reboundXps[k]=rates.length ? median(rates)*0.45 : (spXpForLevel(Math.max(12,Number(skObj?.level||1)))*0.07)/120;
		}
	}
	let signature="",revision=0,drift=0;
	function update(minutes){
		const warm=spWarmthAt(minutes,shape.curve), fatigue=spFatigueOf(minutes);
		let delta=0;
		const values=keys.map((k,i)=>{
			const a=state[k],s=active[k];
			// Match LocalMania.tireSkill: spPlayLevel chooses kept fraction, applied to held XP (never lifetimeXp).
			const kept=spPlayStrengthMult(spPlayLevel(initial[k]),fatigue,warm);
			if(kept<.9999){
				const lv=spLevelFromLifetimeXp((spXpBelow(a[0])+a[1])*kept);
				s.level=Math.floor(lv);s.xp=(lv-s.level)*spXpForLevel(s.level);
			}else {s.level=a[0];s.xp=a[1];}
			const mapped=spEtMappedLevel(spEffectiveLevelOf(s));
			delta=Math.max(delta,Math.abs(mapped-first[i]));
			return Math.round(mapped*2);
		});
		const sig=values.join("/");
		if(sig!==signature){revision++;signature=sig;drift=delta;}
	}
	function advance(c,minutes){
		const factor=spXpKept(spFatigueOf(minutes));
		for(const k of keys){
			let rawAmt=k===c.sk?c.xp:Number(c.it.medGains?.[k]||0);
			if(!(rawAmt>0) && reboundXps[k]>0 && state[k][0]<85 && (c.share>0.18 || c.rate>=0.90)){
				rawAmt=reboundXps[k]*c.sec;
			}
			const amount=rawAmt*factor;
			if(amount>0&&Number.isFinite(amount))advanceHeld(state[k],amount);
		}
	}
	function refresh(c){
		if(!c.model || c.revision===revision)return false;
		c.revision=revision;
		const next=drift<.35 ? c.model : physicalEstimate(c.it.bid,c.rate,active,true);
		if(!next)return false;
		const adjusted=c.learnedFit ? c.forecastHeat?.(c.k,next.share,keys.map(k=>spEtMappedLevel(spEffectiveLevelOf(active[k])))) : null;
		if(c.learnedFit){
			c.measured=!!adjusted?.direct;
			c.uncertain=!adjusted || !!adjusted.uncertain;
		}
		const share=adjusted?.share ?? (c.learnedFit?next.share:clamp(next.share+(c.origin-c.model.share)*Math.max(0,1-drift/5),0,1));
		if(Math.abs(share-c.share)<.00001)return false;
		c.share=share;
		c.change=heatRate(share,genes)*c.active/60;
		c.drift=c.change-(c.dur-c.active)/60;
		return true;
	}
	return {update,advance,refresh};
}
// The public mania bot reads the mapped effective level.
const speedEase = makeCubicEase(0, 0.65, 1, 0.45);
function speedCapacity(skill) {
	if (!skill || !Number.isFinite(skill.level)) return null;
	const mapped = spEtMappedLevel(spEffectiveLevelOf(skill));
	return 3 + 29 * speedEase(Math.min(1, mapped / 100)) + 4 * clamp(mapped - 100, 0, 100);
}

// Raw density approximates weighted note groups. Never use it to grant rates.
function densityWeight(it, rate, sec, cap) {
	if (!cap) return 1;
	const chart = chartCache.get(Number(it.bid));
	const density = chart?.p95Nps > 0 ? chart.p95Nps * rate : Number(metaCache.get(Number(it.bid))?.objects || 0) / sec;
	if (!(density > 0)) return 1;
	const excess = Math.max(0, density / cap - 1.1);
	return 1 / (1 + 2 * excess ** 2);
}

// One decision per play. Compress consecutive copies only after the trajectory is known.
function choosePlay(pool,m,left,target,tail,least,spent,reachableCount,index,novel,
	guard,start,lo,hi,typical,shape,genes,gap,projectedCap,capNps,mindMultipliers,finals,quota,
	bandLo=lo,bandHi=hi,seamAim=start,coldRecover=false,relaxCap=false) {
	let best, bestScore = -Infinity;
	const endgame = finals !== null;
	const lead=restMinutes(m, LEAD_SEC/60,shape,genes);
	const inBand=m>=bandLo && m<=bandHi, seam=seamAim>=bandLo && seamAim<=bandHi;
	const bandSpan=Math.max(1,bandHi-bandLo);
	const loWallBuf=Math.min(16,bandSpan*0.26), hiWallBuf=Math.min(9,bandSpan*0.15);
	const deadRadius=inBand ? Math.max(0,(1-0.75*tail)*bandSpan*0.32) : 0;
	// Allow free fluctuation inside the [43%, 57%] deadzone so more maps compete on XP & variety; tighten only near walls/seam or outside band.
	const coef=inBand ? (0.004 + tail * 0.09) : 0.42;
	const same=reachableCount===1;
	const wantWarm=m<bandLo || (m<=bandHi && m<target);
	for (const c of pool) {
		const capHit = !relaxCap
			? c.slot.used>=c.slot.cap
			: ((wantWarm ? c.drift<=0 : c.drift>=0) || c.slot.used>=Math.max(c.slot.cap*3, 24));
		if (capHit || c.slot.tried || (index && c.dur>left*2)) continue;
		if (guard && c.noWarm && ((m < bandLo && c.drift > 0) || (c.drift <= 0 && m - c.dur / 60 < bandLo + (c.measured ? 3 : 10)))) continue;
		if(c.it.explore && (endgame || c.slot.used || !inBand || c.dur>quota.seconds ||
			quota.last>=index-1 || quota.n+1>.15*(index+1)))continue;
		const settled=clamp((c.intro===LEAD_SEC?lead:restMinutes(m,c.intro/60,shape,genes))+c.change,0,SP_STRAIN_CAP);
		const nextMin=genes.restRate?restMinutes(settled,gap,shape,genes):Math.max(0,settled-gap);
		if (guard) {
			if (inBand) {
				if (nextMin<bandLo || settled>bandHi || settled>=hi) continue;
			} else if (m<bandLo) {
				if (nextMin<=m || settled>bandHi || settled>=hi || (coldRecover && !c.coldSafe)) continue;
			} else {
				if (nextMin>=m || nextMin<bandLo) continue;
			}
		}
		if(c.it.explore && (nextMin<bandLo+4 || settled>bandHi-4))continue;
		const freeDist = Math.max(0, Math.abs(nextMin-target) - deadRadius);
		const age = index-c.slot.last;
		const spacing = age === 1 ? (c.immune ? 0.36 : 0.20) : age === 2 ? (c.immune ? 0.72 : 0.55) : age === 3 ? (c.immune ? 0.88 : 0.80) : 1;
		const novelty = !c.slot.used && novel ? 1.28 : 1;
		const helperBoost = !inBand && ((m<bandLo && c.drift>0) || (m>bandHi && c.drift<0)) ? 0.58 : (c.coHelp ? 0.26 : 0.17);
		const balance = c.primary ? same ? 1 : 1 / (1 + (spent[c.sk] - least) / 900) : helperBoost * (c.drift > 0 && !c.coldSafe ? 0.45 : 1);
		const xpWeight = c.immune ? 1 : mindMultipliers[c.slot.freq];
		const unlockedLoad = c.load && projectedCap>capNps ?
			1/(1+2*Math.max(0,c.load/projectedCap-1.1)**2)/c.density : 1;
		let score = c.utility * (c.coYield || 1) * unlockedLoad * balance * spacing * novelty * xpWeight + (c.measured ? 0.06 : 0);
		if(c.uncertain)score/=1+.20*c.slot.used;
		if(guard && c.measured)score+=.08/(1+c.slot.used);
		if(c.it.explore)score+=balance*(c.it.explore===quota.type?1.9:1.2);
		else score/=1+(c.immune?.022:.048)*c.slot.used;
		if (guard) {
			const loEdge = Math.max(0, bandLo + loWallBuf - nextMin);
			const hiEdge = Math.max(0, settled - (bandHi - hiWallBuf));
			const wallEdge = loEdge + hiEdge;
			// Prevent multi-lap downward cold drift near the loop seam while leaving a comfortable seam tolerance window.
			const remainingPlays = Math.max(0, (left - c.dur) / typical);
			if (seam && remainingPlays < 12) {
				const coldErr = Math.max(0, seamAim - 2.5 - nextMin);
				const hotErr = Math.max(0, nextMin - (seamAim + 3.5));
				score -= (coldErr * 0.58 + hotErr * 0.36) / (1 + remainingPlays * 0.22);
			}
			score -= freeDist * coef + loEdge * 0.065 + hiEdge * 0.050;
			if (inBand && c.dur < left && wallEdge > 0 && Math.abs(nextMin - m) > 0.5) {
				if ((loEdge > 0 && nextMin < m) || (hiEdge > 0 && nextMin > m)) score -= 0.10;
			}
		}
		if (score > bestScore) { best = c; bestScore = score; }
		if (endgame) finals.push({ c,t:{nextMin,settled,deltaMin:nextMin-m},score });
	}
	return best;
}

function buildOptimalSchedule(data, config) {
	return drainSteps(scheduleSteps(data, config));
}

function* scheduleSteps(data, config) {
	const { hours = 12, targetSkills = [], keepPeakWarmup: guard = true, autoRT = false,
		maxPerMapImmune = 10, maxPerMapNonImmune = 6, maxPerMapMemory = 6,
		minUniqueMaps = 10, useMedian = true } = config;
	const aggressive = config.planMode === "aggressive";
	const mbPauseFloor = clamp(Number(config.mbPausePct ?? 50) / 100, 0.25, 0.90);
	const mbResumeFloor = clamp(Number(config.mbResumePct ?? 85) / 100, Math.max(0.50, mbPauseFloor + 0.10), 1.0);
	const chosen = [...new Set(targetSkills.filter(s => data.skills.includes(s)))];
	const budget = Math.max(1800, Number(hours) * 3600);
	const delay = clamp(Number(config.gapSec ?? data.timing?.gap ?? data.delaySec ?? queueDelay()), 0, 130);
	const forecastHeat=calibrationFor(data);
	const gap = delay / 60;
	const steps = speedSteps(data.skillDetails?.speed);
	const capNps = speedCapacity(data.skillDetails?.speed);
	const speed=data.skillDetails?.speed;
	const forecast=Boolean(data.personal && capNps && speed?.level<110);
	const projected=[speed?.level||0,Number(speed?.xp)||0,0];
	let projectedCap=capNps;
	const genes = data.warmProfile?.warmGenes || {};
	const stamObj = data.skillDetails?.stamina;
	const stamU = Math.max(0, Number(stamObj?.upgrades ?? data.warmProfile?.staminaUpgrades ?? 0));
	const stamP = Math.max(0, Number(stamObj?.prestige ?? 0));
	const stamLv = Number(stamObj?.level ?? 100);
	// High-P + low-U (freshly Prestiged Stamina) has a narrow [lo, hi] minute window AND rebounds levels rapidly mid-session.
	const stamRebounding = stamP > 0 && (stamU <= Math.min(3, stamP) || stamLv < 78);
	const shape = data.warmProfile?.shape || spWarmShape(stamU, genes);
	const { peakFrom: lo, peakTo: hi } = shape;
	const peakSpan = Math.max(1, hi - lo);
	// Exact bar-based [43%, 57%] rails (raised slightly to 43.6%–44.4% for narrow U0–U2 / rebounding Stamina).
	const targetLoBar = stamRebounding ? 0.444 : (stamU <= 2 ? 0.436 : 0.430);
	const rawGuardLo = typeof shape.minutesAtBar === "function" ? shape.minutesAtBar(targetLoBar) : lo + 0.15 * peakSpan;
	const rawGuardHi = typeof shape.minutesAtBar === "function" ? shape.minutesAtBar(0.570) : hi - 0.15 * peakSpan;
	const guardLo = clamp(rawGuardLo, lo, Math.max(lo, hi - 16));
	const guardHi = clamp(rawGuardHi, Math.min(hi, guardLo + 16), hi);
	const guardSpan = Math.max(1, guardHi - guardLo);
	const live = data.warmup?.live && Number.isFinite(data.warmup.minutes);
	const center = (shape.curve.warm + shape.curve.peakEnd) / 2;
	const start = live ? clamp(data.warmup.minutes, 0, SP_STRAIN_CAP) : center;
	const inside = m => m >= lo && m < hi;
	const inLock = m => m >= guardLo && m <= guardHi;
	const laps = Math.ceil(86400 / budget);
	const effLaps = Math.min(Math.max(1, laps), 6);
	const outDir = start > guardHi ? 1 : start < guardLo ? -1 : 0;
	const recovering = Boolean(guard && outDir);
	const safeLo = guardLo + 0.16 * guardSpan, safeHi = guardHi - 0.16 * guardSpan;
	const minOpenSpan = Math.max(24, 0.58 * guardSpan);
	let aim, lapFloor = guardLo, lapCeiling = guardHi, cruise = center + (stamRebounding ? 0.08 * guardSpan : 0);
	if (outDir < 0) {
		if (start < lo) {
			// True Cold / Warming-Up start (<40%): never crush lapCeiling down to 44.5%! Climb decisively into Peak belly [48%–55%].
			aim = clamp(cruise, safeLo, safeHi);
			lapCeiling = guardHi;
		} else {
			// Mild low-Peak start (40%–43%): gentle multi-lap step while guaranteeing >=58% of [guardLo, guardHi] remains open.
			const recLaps = Math.min(Math.max(1, laps), 3);
			const maxStep = Math.max(4, (guardHi - 4 - start) / recLaps);
			aim = laps === 1 ? cruise : clamp(start + maxStep, safeLo, cruise);
			lapCeiling = laps === 1 ? guardHi : clamp(guardHi - (recLaps - 1) * Math.max(0, aim - start), Math.min(guardHi, guardLo + minOpenSpan), guardHi);
			cruise = (Math.max(safeLo, aim) + lapCeiling) / 2;
		}
	} else if (outDir > 0) {
		if (start >= hi) {
			aim = clamp(center, safeLo, safeHi);
			lapFloor = guardLo;
		} else {
			const recLaps = Math.min(Math.max(1, laps), 3);
			const maxDrop = Math.max(4, (start - (guardLo + 4)) / recLaps);
			aim = laps === 1 ? center : clamp(start - maxDrop, center, safeHi);
			lapFloor = laps === 1 ? guardLo : clamp(guardLo + (recLaps - 1) * Math.max(0, start - aim), guardLo, Math.max(guardLo, guardHi - minOpenSpan));
			cruise = (lapFloor + Math.min(safeHi, aim)) / 2;
		}
	} else {
		const maxNudge = 6 / effLaps;
		aim = laps === 1 ? clamp(start, safeLo, safeHi)
			: start < safeLo ? Math.min(safeLo, start + maxNudge)
			: start > safeHi ? Math.max(safeHi, start - maxNudge)
			: start;
	}
	const focusDrift = spFocusDriftModel(spGetFocusEffLevel("mania7k", data.skillDetails) ?? 0);
	const focusHoldSec = focusDrift.driftHoldSec;
	const skillMechMult = (sk, it, sec, mods) => {
		let m = 1;
		const acc = Number(it.avgAcc || 0);
		if (sk === "focus") {
			if (sec <= focusHoldSec + 10) m *= 0.24;
			else if (sec <= focusHoldSec + 26) m *= 0.78;
			else m *= clamp(1.04 + Math.min(150, sec - focusHoldSec) / 420, 1.04, 1.38);
			if (acc >= 97.2) m *= 1.12;
			else if (acc > 0 && acc < 95.2) m *= 0.45;
		} else if (sk === "accuracy") {
			if (acc >= 99.4) m *= 1.44;
			else if (acc >= 98.8) m *= 1.28;
			else if (acc >= 97.8) m *= 1.12;
			else if (acc > 0 && acc < 96.5) m *= 0.45;
			if (mods.includes("HR") && acc >= 97.5) m *= 1.10;
			if (focusDrift.driftFocus > 0.08 && sec > focusHoldSec + 12 && acc < 99.3) m *= 0.72;
			else if (sec >= 140) m *= clamp(1 + (Math.min(260, sec) - 140) / 900, 1.0, 1.13);
		}
		return m;
	};
	const pool = [], seen = new Set(), locked = new Set(), trimmed = new Set();
	const bySkill = new Map(), skillMaxXpm = {}, recent = (data.recentScores || []).slice(-50);
	const counts = new Map();
	const spent = Object.fromEntries(chosen.map(s => [s, 0]));
	const expectedBySkill = { ...spent };
	const entries = [], path = [];
	const scale = Math.max(1, hours / 12);
	const hasNonImmuneChosen = chosen.some(s => !data.immuneSet.has(s));
	const day=Math.floor((data.updatedAt||Date.now())/DAY_MS);
	const discoveries=config.explore && chosen.length ? discoveryRows(data,chosen,day):new Map();
	if (!config.skipInsight && config.localReview) {
		for (const f of config.localReview.values()) {
			const off = f?.offer;
			if (off && chosen.includes(off.skill) && off.playsAt === data.totalPlays) {
				const arr = discoveries.get(off.skill) || [];
				if (!arr.some(x => +x.bid === +off.bid && x.rate === off.rate)) {
					arr.unshift(off);
					discoveries.set(off.skill, arr);
				}
			}
		}
	}
	const quota={n:0,sec:0,last:-2,type:"新图",seconds:0};
	const prefs=scoutPrefs(data.characterId);
	let prefsDirty = false;
	const curPhysAvg = spPhysAvgMapped(data.skillDetails);
	const wdShift = guard ? (evaluatePlaylistWatchdog(data).thermalShift || 0) : 0;
	const initial = new Map();
	for (const x of recent) initial.set(x.bid, (initial.get(x.bid) || 0) + 1);

	const banLookup = frontBanLookup(data.characterId);
	const memEffLv = spEffectiveLevelOf(data.skillDetails?.memory) || 0;
	const cooledHist = coolingHistory(data);
	// Normalize charSkills to numeric mapped levels (handles both real numeric passStats.charSkills & mock skill objects!).
	const normCharSkills = data.passStats?.charSkills ? Object.fromEntries(
		Object.entries(data.passStats.charSkills).map(([k2, v]) => [k2, spNumSkillLv(v, 70)])
	) : null;
	const coldCharSkills = normCharSkills ? coldSkills(data, shape, Math.min(start, lo)) : null;
	const physMappedNow = SP_PHYSICAL_SKILLS.mania7k.map(k2 => normCharSkills?.[k2] ?? (Number.isFinite(data.skillDetails?.[k2]?.level) ? spEtMappedLevel(spEffectiveLevelOf(data.skillDetails[k2])) : 0));
	const topPhysMapped = Math.max(...physMappedNow, 0);
	const hasLaggingPhys = SP_PHYSICAL_SKILLS.mania7k.some((k2, idx) => (Number(data.skillDetails?.[k2]?.prestige || 0) > 0 || topPhysMapped >= 75) && physMappedNow[idx] > 0 && physMappedNow[idx] < topPhysMapped - 18);
	const reboundedSkills = hasLaggingPhys && data.skillDetails ? Object.fromEntries(
		Object.entries(data.skillDetails).map(([k2, v]) => {
			if (!v || !spIsPhysicalSkill("mania7k", k2) || !Number.isFinite(v.level)) return [k2, v];
			const mLv = spEtMappedLevel(spEffectiveLevelOf(v));
			if (mLv >= topPhysMapped - 18) return [k2, v];
			const midLv = Math.min(92, Math.round((Number(v.level) + Math.min(95, topPhysMapped - 8)) * 0.5));
			return [k2, { ...v, level: Math.max(Number(v.level), midLv), xp_level: Math.max(Number(v.xp_level ?? v.level), midLv) }];
		})
	) : null;
	const allowHrInPlan = chosen.includes("accuracy");
	const simGateCache = new Map(), coldSimCache = new Map();
	const evalSimPass = (bid, chart, r, mStr, coldMode = false) => {
		if (!chart?.slices?.length || !(coldMode ? coldCharSkills : normCharSkills)) return null;
		const bag = coldMode ? coldSimCache : simGateCache;
		const key = `${bid}|${r}|${mStr}|${chart.heads?.length || 0}|${chart.slices.length}|${chart.hp}|${chart.maxSimulHold}`;
		if (bag.has(key)) return bag.get(key);
		const res = simulateChartPass(chart, r, mStr, coldMode ? coldCharSkills : normCharSkills, data.passStats?.empCaps, coldMode ? 5 : 7);
		bag.set(key, res);
		return res;
	};
	let yieldTicks = 0;
	// Filter BEFORE deduplicating maps. A legal run of the same map must survive.
	for (const sk of [...chosen, ...data.skills.filter(k => !chosen.includes(k))]) {
		const primary = chosen.includes(sk);
		const immune = data.immuneSet.has(sk);
		if (!chosen.length || (!guard && !primary && !(hasNonImmuneChosen && immune))) continue;
		const valid = [], fallback = [];
		const existingNmCombos = new Set();
		for (const rawIt of (data.rankings[sk] || [])) {
			const rm = normalizeMods(rawIt.rawMods ?? rawIt.mods);
			if (!rm.includes("HR")) existingNmCombos.add(sampleKey(rawIt.bid, legalRate(rawIt.rate, steps), rm));
		}
		for (const baseIt of [...(data.rankings[sk]||[]),...(discoveries.get(sk)||[])]) {
			if ((++yieldTicks & 15) === 0) yield;
			if(prefs.skip[baseIt.bid])continue;
			let it = baseIt;
			const xp = useMedian ? it.medXp : it.peakXp;
			let mods = normalizeMods(it.rawMods ?? it.mods);
			if (it.outdated || !((it.plays >= 1 || it.explore) && xp > 0 && Number.isFinite(xp) && it.effDur > 0)
				|| mods.includes("NF") || !(it.rate > 0)) continue;
			// HR gives +10% XP ONLY to Accuracy in 7K while multiplying HP×1.4 & OD×1.4.
			// When Accuracy is NOT chosen, safely derive an NM candidate for low-rate (<=0.90x) HR-only maps verified by .osu survival sim!
			if (guard && mods.includes("HR") && (!allowHrInPlan || sk !== "accuracy" || (Number(it.avgAcc) > 0 && Number(it.avgAcc) < 97.6))) {
				if (!allowHrInPlan && sk !== "accuracy" && !it.explore && it.rate <= 0.90 && it.plays >= 2 && Number(it.avgAcc) >= 94.0) {
					const stripped = normalizeMods(mods.split(",").filter(m2 => m2 !== "HR").join(","));
					const candRate = legalRate(it.rate, steps);
					const nmKey = sampleKey(it.bid, candRate, stripped);
					const chForNm = chartCache.get(+it.bid);
					if (!existingNmCombos.has(nmKey) && chForNm?.slices?.length && normCharSkills) {
						const nmSim = evalSimPass(+it.bid, chForNm, candRate, stripped, false);
						if (nmSim && nmSim.passRatePct >= 88) {
							existingNmCombos.add(nmKey);
							mods = stripped;
							const nmGains = { ...it.medGains };
							if (nmGains.accuracy > 0) nmGains.accuracy = Math.round(nmGains.accuracy / 1.1);
							it = { ...it, mods: stripped || "NM", rawMods: stripped, medGains: nmGains };
						} else {
							continue;
						}
					} else {
						continue;
					}
				} else {
					continue;
				}
			}
			const rate = legalRate(it.rate, steps);
			const changed = rate !== it.rate;
			if (changed) locked.add(sampleKey(it.bid, it.rate, mods));
			const parsed=chartCache.get(+it.bid);
			const sec=parsed?.strainSec ? parsed.durSec/rate : Math.max(15,it.effDur*it.rate/rate);
			const active=(parsed?.strainSec||0)/rate||sec;
			const intro=LEAD_SEC+Math.max(0,sec-active);
			const dur = sec + delay + LEAD_SEC;
			const k = sampleKey(it.bid, rate, mods);
			const simulated = config.localReview?.get(k);
			if(simulated?.avoid||frontBanned(banLookup,+it.bid,rate,mods))continue;
   if((it.explore||changed)&&frontWall(data.passStats,+it.bid,rate,mods))continue;
			const rawKnown = data.xpPace?.strainByKey?.get(k);
			const estimate = changed || !Number.isFinite(it.strainShare)
				? estimateMapStrainModel({ rate, effSr: (it.effSr || 0) * (rate / it.rate) ** 0.85,
					safeSr: data.passStats?.safeSr, effDur: sec, medGains: it.medGains,
					avgPp: it.avgPp, avgMiss: it.avgMiss, primarySkill: sk }).strainShare
				: it.strainShare;
			const chart=chartCache.get(+it.bid);
			const modeled=chart?.heads ? physicalEstimate(it.bid,rate,data.skillDetails,true):null;
			// Discount transitory heat coming solely from a freshly-Prestiged low-level skill (e.g. Stamina U0 vs Speed 104).
			const rebModeled = modeled && reboundedSkills ? physicalEstimate(it.bid, rate, reboundedSkills, true) : null;
			const effModelShare = modeled ? (rebModeled && rebModeled.share < modeled.share ? modeled.share * 0.62 + rebModeled.share * 0.38 : modeled.share) : null;
			const prior=modeled ? clamp(effModelShare+(changed?0:it.shift||0),0,1):estimate;
			const hadAnchor = rawKnown != null && Number.isFinite(prefs.strainLv?.[k]);
			const known = rawKnown != null ? resolveStrengthAdjustedStrain(data, k, rawKnown, modeled, prior, curPhysAvg, prefs) : null;
			if (rawKnown != null && !hadAnchor && curPhysAvg > 0) prefsDirty = true;
			const fit=known==null ? forecastHeat?.(k,prior):null;
			const rawShare=known ?? (fit?.direct?fit.share:simulated?.share) ?? fit?.share ?? prior;
			const isMeasured = (known != null && Math.abs(known - rawKnown) < 0.005) || !!fit?.direct;
			// Unmeasured priors omit Memory familiarity relief & private-sim differences; apply conservative cold-bias discount + live watchdog shift.
			const fam = isMeasured ? 0 : clamp(Math.log2(1 + (Number(it.plays) || 0)) / 5, 0, 1) * clamp(memEffLv / 95, 0.25, 1.15);
			const comfort = isMeasured || !(Number(it.avgAcc) > 97.5) ? 0 : clamp((Number(it.avgAcc) - 97.5) * 0.012, 0, 0.024);
			const coldMargin = isMeasured ? 0 : (fit ? 0.010 : 0.022) + (fit ? 0.014 : 0.030) * fam + (fit ? 0.4 : 1) * comfort - wdShift;
			const share = isMeasured ? rawShare : clamp(rawShare - coldMargin, 0, 1);
			const quality=data.passStats?.quality?.get(k);
			const past=data.passStats?.comboPassStats?.get(k);
			const recentFails2 = past?.recent?.length >= 2 && past.recent.slice(-2).every(x => x === false);
			const onlyFail = past?.recent?.length === 1 && past.recent[0] === false && !(past.pass > 0);
			const highFailRatio = past?.fail >= 1 && (past.pass || 0) < past.fail * (guard ? 3 : 1);
			const scrapedRisky = guard && Number(it.avgAcc) > 0 && Number(it.avgAcc) < 91.2 && Number(it.avgMiss) >= 38;
			if (recentFails2 || onlyFail || highFailRatio || scrapedRisky) continue;
			// Always run full .osu survival check (covering Independence multi-hold, 3K+ chords, Jack bursts & HR HP×1.4) so 9/100 traps never enter!
			if (chart?.slices?.length && normCharSkills && !it.explore) {
				const sim = evalSimPass(+it.bid, chart, rate, mods, false);
				const provenClean = !changed && past?.pass >= 5 && !(past?.fail > 0) && Number(it.avgAcc) >= 96.0 && !mods.includes("HR");
				const minPassPct = mods.includes("HR") ? 90 : (provenClean ? 68 : 80);
				if (sim && sim.passRatePct < minPassPct) continue;
			}
			const change = heatRate(share,genes)*active/60;
			const drift = change - (delay + intro) / 60;
			const dirRec = cooledHist.get(k);
			const noWarm = Boolean(simulated?.noWarm || (dirRec && (dirRec.heat === 0 || dirRec.dir === "cool" || dirRec.delta < -0.05)));
			// Mindblock only affects XP, never strain heat; give pure off-target thermal helpers enough headroom so Acc/Focus runs never starve of warmers.
			const baseMapCap = aggressive ? 9999 : (!primary && guard ? Math.max(18, maxPerMapImmune * 2)
				: (sk === "memory" ? maxPerMapMemory : immune ? maxPerMapImmune : maxPerMapNonImmune));
			const cap = aggressive ? 9999 : Math.max(1, Math.round(scale * baseMapCap));
			
			if (quality?.fails>=2 && !quality.pass) continue;
			const confidence=quality?.weight??1;
			const density = densityWeight(it,rate,sec,capNps);
			const variety = aggressive ? (1 + 0.015 * rotation(it.bid, day)) : (1-.12*Math.min(1,(initial.get(it.bid)||0)/4)+.1*rotation(it.bid,day));
			const mech = primary ? skillMechMult(sk, it, sec, mods) : 1;
			const affinity = variety * confidence * density * (it.tailDecaying ? 0.58 : 1) * (autoRT && mods.includes("RT") ? 1.04 : 1) * mech;
			const sampleMind = Number(it.sampleMind) > 0 ? Number(it.sampleMind) : 1;
			const baseBySkill = {};
			for (const s2 of SKILLS_7K) {
				const rawG = s2 === sk ? xp : Number(it.medGains?.[s2] || 0);
				if (rawG > 0) baseBySkill[s2] = rawG / (data.immuneSet.has(s2) ? 1 : sampleMind);
			}
			const c = { it, sk, primary, immune, k, xp, baseBySkill, cap, sec, dur,active,intro, model:modeled,origin:share,share, rate, mods, drift, change,density, noWarm,
				load:forecast && density<1 ? capNps*(1.1+Math.sqrt((1/density-1)/2)) : 0,
				measured: isMeasured, fitted: !!fit || (!changed&&it.fitted), learnedFit:!!fit && (!simulated||!!fit.direct),
				uncertain:fit?.uncertain,forecastHeat, changed, value: xp * affinity * (fit?.uncertain ? .78:1) / dur };
			(changed ? fallback : valid).push(c);
		}
		// Extrapolate only when no legal historical result exists for this target.
		const tested=valid.filter(c=>!c.it.explore);
		const choices = tested.length || !primary ? tested : fallback;
		if (!choices.length) continue;
		choices.sort((a, b) => b.value - a.value);
		const shortlist = [...choices.slice(0, primary ? 48 : 12), ...valid.filter(c=>c.it.explore),
			...(forecast && primary && choices.length>48 && choices.some(c=>c.density<1) ? choices.slice(48).sort((a,b)=>b.value/b.density-a.value/a.density).slice(0,8) : []),
			...choices.filter(c=>c.drift>0).slice(0,primary?32:14),...choices.filter(c=>c.drift<0).slice(0,primary?32:10),
			...choices.slice().sort((a,b)=>a.drift/a.dur-b.drift/b.dur).slice(0,8),
			...choices.slice().sort((a,b)=>b.drift/b.dur-a.drift/a.dur).slice(0,8)];
		for (const c of shortlist) {
			const id = aggressive ? c.k : (sk + "|" + c.k);
			if (seen.has(id)) {
				if (aggressive && primary) {
					const ex = pool.find(p2 => p2.k === c.k);
					if (ex) {
						ex.primary = true;
						if ((c.baseBySkill?.[sk] || 0) > (ex.baseBySkill?.[sk] || 0)) ex.baseBySkill[sk] = c.baseBySkill[sk];
						bySkill.set(sk, true);
					}
				}
				continue;
			}
			seen.add(id);
			if (c.drift > 0) {
				const chart = chartCache.get(+c.it.bid);
				const past = data.passStats?.comboPassStats?.get(c.k);
				const cleanHist = !(past?.fail > 0 && (past.pass || 0) < past.fail * 4) && (!(Number(c.it.avgAcc) > 0) || Number(c.it.avgAcc) >= 94.0) && !c.mods.includes("HR");
				const overOk = !(c.model && c.model.over > 0.045);
				const coldSim = chart?.slices?.length && coldCharSkills && !c.it.explore ? evalSimPass(+c.it.bid, chart, c.rate, c.mods, true) : null;
				const simOk = !coldSim || coldSim.passRatePct >= 86;
				c.coldSafe = Boolean(cleanHist && overOk && simOk && !c.noWarm);
			} else {
				c.coldSafe = true;
			}
			c.utility = Math.min(c.it.explore ? .92:1,c.value / choices[0].value);
			pool.push(c);
			if (primary) {
				bySkill.set(sk, true);
				skillMaxXpm[sk] = Math.max(skillMaxXpm[sk] || 1, c.xp / (c.dur / 60));
			}
		}
	}
	if (prefsDirty && data.characterId) saveScout(data.characterId, prefs);
	// Multi-skill co-yield synergy (e.g. Acc+Focus double-dippers) + immune co-farm helper boost
	if (chosen.length > 1) {
		for (const c of pool) {
			if (c.primary) {
				let coNorm = 0;
				for (const oSk of chosen) {
					if (oSk === c.sk) continue;
					const coBase = Number(c.it.medGains?.[oSk] || 0);
					if (coBase > 0) coNorm += clamp((coBase / (c.dur / 60)) / (skillMaxXpm[oSk] || 1), 0, 1.2);
				}
				c.coYield = 1 + Math.min(0.65, coNorm * 0.55);
			} else if (c.immune) {
				c.coHelp = chosen.some(oSk => Number(c.it.medGains?.[oSk] || 0) > 0);
			}
		}
	} else if (chosen.length === 1) {
		const targetSk = chosen[0];
		for (const c of pool) {
			if (!c.primary && c.immune) c.coHelp = Number(c.it.medGains?.[targetSk] || 0) > 0;
		}
	}

	let m = start, total = 0, min = start, max = start, cold = 0, hot = 0;
	let adjusted = 0, learned = 0, paddedImmuneSec = 0, paddedImmuneRuns = 0;
	const bellyEntry = clamp(center, guardLo + 0.35 * guardSpan, guardHi - 0.25 * guardSpan);
	let reachedBelly = !guard || start >= guardLo;
	// Constant chart contribution is computed once per candidate, not once per trial.
	const transition = (from,c) => {
		const settled=clamp(restMinutes(from,c.intro/60,shape,genes)+c.change,0,SP_STRAIN_CAP);
		const nextMin=restMinutes(settled,gap,shape,genes);
		return {settled,nextMin,deltaMin:nextMin-from};
	};
	const allowed = (from, t, bLo = lapFloor, bHi = lapCeiling) => {
		if (!guard) return true;
		if (from < bLo) return t.nextMin > from && t.settled <= bHi && t.settled < hi;
		if (from > bHi) return t.nextMin < from && t.nextMin >= bLo;
		return t.nextMin >= bLo && t.settled <= bHi && t.settled < hi;
	};
	const limits = new Map();
	// A helper may not evade the selected skill's per-map limit.
	for (const c of pool) {
		const prev = limits.get(c.it.bid);
		if (!prev || (c.primary && !prev.primary) || (prev.primary === c.primary && c.cap < prev.cap))
			limits.set(c.it.bid, c);
	}
	const windows=new Map();
	for (const [bid,limit] of limits) {
		const initFreq = initial.get(bid) || 0;
		const past = (aggressive || limit.immune) ? 0 : Math.max(initFreq, limit.it.c24 || 0);
		if (past) trimmed.add(bid);
		const initPaused = aggressive && mindFactor(initFreq) < mbPauseFloor;
		windows.set(bid,{freq:initFreq,used:0,last:-20,cap:aggressive?9999:(limit.cap-past),paused:initPaused});
	}
	const dropOldest=()=>{
		const slot=windows.get(recent.shift().bid);
		if(slot) slot.freq--;
	};
	for (const c of pool) c.slot=windows.get(c.it.bid);
	const canAdd=(c,extra=0)=>c.slot.used+extra<c.slot.cap;
	const models=pool.some(c=>c.model);
	let progress=models?thermalProgress(data,shape,genes):null;
	const record = (c, t, domSk = null) => {
		const { it, rate, mods, dur, sec, share } = c;
		const sk = domSk && c.primary ? domSk : c.sk;
		const effImmune = data.immuneSet.has(sk);
		const bid = it.bid;
		if(it.explore){
			quota.n++;quota.sec+=dur;quota.last=path.length;quota.type=it.explore==="新图"?"试速":"新图";
			c.slot.tried=true;
		}
		const n = c.slot.freq;
		const gain = (s, x) => {
			// Historical payouts already include their original Mindblock multiplier.
			const ratio = data.immuneSet.has(s) ? 1 : mindFactor(n) / (it.sampleMind || 1);
			return x * ratio * (spIsPhysicalSkill("mania7k", s) ? spXpKept(spFatigueOf(m)) : 1);
		};
		const basePrimaryRaw = sk === c.sk ? c.xp : Number(it.medGains?.[sk] || 0);
		const xp = gain(sk, basePrimaryRaw);
		progress?.advance(c,m);
		if (forecast) {
			const dx=sk==="speed"?xp:gain("speed",Number(it.medGains?.speed || 0));
			if (dx>0 && Number.isFinite(dx)) {
				advanceHeld(projected,dx);
				projectedCap=speedCapacity({level:projected[0],xp:projected[1],prestige:speed.prestige});
			}
		}
		let chosenPlayXp = 0;
		for (const s of chosen) {
			const sGain = s === sk ? xp : gain(s, Number(it.medGains?.[s] || 0));
			expectedBySkill[s] += sGain;
			chosenPlayXp += sGain;
		}
		if (c.primary) spent[sk] += reachedBelly ? dur : dur * 0.25;
		else {
			expectedBySkill[sk] = (expectedBySkill[sk] || 0) + xp;
			if (effImmune) { paddedImmuneSec += dur; paddedImmuneRuns++; }
		}
		if (m < lo) cold++;
		if (m >= hi) hot++;
		if (c.changed) adjusted++;
		if (c.measured) learned++;
		const previous = entries.at(-1);
		let e = previous;
		if (!e || e.bid !== bid || e.rate !== rate || e.mods !== mods || e.source !== sk || e.strainShare!==share || e.repeat >= 100) {
			e = { bid, rate, mods, title: it.title, version: it.version, source: sk,explore:it.explore,
				skill: c.primary ? sk : (c.drift > 0 ? "升温" : "降温") + "(" + sk + ")",
				repeat: 0, effDur: sec, totalDur: 0, expXp: 0, avgAcc: it.avgAcc, medGains:it.medGains,
				deltaMin: 0, strainShare: share, mbLabel: effImmune ? "免疫" : "近50局内 " + n + " 次",
				heatTag: (c.measured ? "校准" : c.changed ? "换速估计" : c.learnedFit ? "相似谱面" : c.fitted ? "整段修正" : "估计") + (c.drift > 0 ? "升温" : "降温") };
			entries.push(e);
		}
		e.repeat++;
		e.totalDur += dur;
		e.expXp += (aggressive && c.primary && chosen.length > 1) ? chosenPlayXp : xp;
		const playRet = (effImmune ? 1 : mindFactor(n)) * (spIsPhysicalSkill("mania7k", sk) ? spXpKept(spFatigueOf(m)) : 1);
		e._retSum = (e._retSum || 0) + playRet;
		e.decay = clamp(e._retSum / e.repeat, 0, 1);
		e.deltaMin += t.deltaMin;
		e.simMin = m = t.nextMin;
		if (!reachedBelly && m >= bellyEntry) reachedBelly = true;
		e.simBar = shape.barAt(m);
		min = Math.min(min, m);
		max = Math.max(max, t.settled);
		total += dur;
		recent.push({ bid, at: (data.updatedAt || Date.now()) + (total - delay) * 1000 });
		c.slot.freq++;
		if (recent.length > 50) dropOldest();
		if (aggressive && mindFactor(c.slot.freq) < mbPauseFloor) c.slot.paused = true;
		c.slot.last=path.length;
		if (!c.slot.used++) counts.set(bid,1);
		path.push(c.model?{...c}:c);
	};

	// Centre the interior and return towards the initial minutes near the seam.
	// In the final two plays prefer a feasible pair with small loop residual.
	const mindMultipliers=MIND_RECENT_TABLE;
	const typical = median(pool.map(c => c.dur)) || 180;
	const reachable = chosen.filter(s => bySkill.has(s));
	const now = data.updatedAt || Date.now();
	// 3.10 Aggressive Total-XP Block Selector: evaluates 1..8 feasible play prefixes step-by-step on rolling 50-play/24h window
	const evalAggressiveStepXp = (c, freq, paused, curMin, allowPaused = false) => {
		const f = mindMultipliers[Math.min(50, Math.max(0, freq))] ?? mindFactor(freq);
		const affActive = allowPaused || (!paused && f >= mbPauseFloor);
		const fatKept = spXpKept(spFatigueOf(curMin));
		let sum = 0, hasImm = false, hasAff = false;
		for (const s of chosen) {
			const b = c.baseBySkill?.[s] || 0;
			if (!(b > 0)) continue;
			const imm = data.immuneSet.has(s);
			if (imm) {
				hasImm = true;
				sum += b * (spIsPhysicalSkill("mania7k", s) ? fatKept : 1);
			} else if (affActive) {
				hasAff = true;
				sum += b * f * (spIsPhysicalSkill("mania7k", s) ? fatKept : 1);
			}
		}
		return { xp: sum, xps: sum / Math.max(15, c.dur), hasImm, hasAff, f };
	};
	let refTopXps = 1;
	if (aggressive && pool.length) {
		for (const c of pool) {
			const r0 = evalAggressiveStepXp(c, 0, false, center, false);
			if (r0.xps > refTopXps) refTopXps = r0.xps;
		}
	}
	const chooseAggressiveBlock = (curM, left, target, effTail, bLo, bHi, needColdSafe, allowPaused = false) => {
		const inBand = curM >= bLo && curM <= bHi;
		const seam = aim >= bLo && aim <= bHi;
		const bandSpan = Math.max(1, bHi - bLo);
		const loWallBuf = Math.min(15, bandSpan * 0.24), hiWallBuf = Math.min(9, bandSpan * 0.15);
		const deadRadius = inBand ? Math.max(0, (1 - 0.75 * effTail) * bandSpan * 0.34) : 0;
		const coef = inBand ? (0.003 + effTail * 0.08) : 0.40;
		const inComfortInterior = inBand && curM >= bLo + loWallBuf && curM <= bHi - hiWallBuf;
		let bestCand = null, bestK = 1, bestScore = -Infinity;
		for (const c of pool) {
			if (c.slot.tried || (path.length && c.dur > left * 2)) continue;
			if (guard && c.noWarm && ((curM < bLo && c.drift > 0) || (c.drift <= 0 && curM - c.dur / 60 < bLo + (c.measured ? 3 : 10)))) continue;
			if (c.it.explore && (left <= 2 * typical + 1 || c.slot.used || !inBand || c.dur > quota.seconds ||
				quota.last >= path.length - 1 || quota.n + 1 > 0.15 * (path.length + 1))) continue;
			const maxK = (c.it.explore || left <= 3 * typical || allowPaused) ? 1 : 8;
			let simM = curM, simFreq = c.slot.freq, simPaused = Boolean(c.slot.paused);
			let evictPtr = 0;
			let totXp = 0, totDur = 0, validK = 0, lastSettled = curM, lastNext = curM;
			for (let step = 1; step <= maxK; step++) {
				if (step > 1 && totDur + c.dur > Math.max(c.dur, left - typical * 1.5)) break;
				// Exact 24h & 50-play window eviction lookahead across block prefix steps
				const stepTime = now + (total + totDur) * 1000;
				while (evictPtr < recent.length && recent[evictPtr].at < stepTime - DAY_MS) {
					if (recent[evictPtr].bid === c.it.bid && simFreq > 0) simFreq--;
					evictPtr++;
				}
				if (simPaused && mindFactor(simFreq) >= mbResumeFloor) simPaused = false;
				const t = transition(simM, c);
				if (guard) {
					if (simM >= bLo && simM <= bHi) {
						if (t.nextMin < bLo || t.settled > bHi || t.settled >= hi) break;
					} else if (simM < bLo) {
						if (t.nextMin <= simM || t.settled > bHi || t.settled >= hi || (needColdSafe && !c.coldSafe)) break;
					} else {
						if (t.nextMin >= simM || t.nextMin < bLo) break;
					}
				}
				if (c.it.explore && (t.nextMin < bLo + 4 || t.settled > bHi - 4)) break;
				const ev = evalAggressiveStepXp(c, simFreq, simPaused, simM, allowPaused);
				// Pure affected-skill map stops extending once its affected contribution is paused (<50%),
				// and 0-XP off-target helpers do not preempt inside the comfort interior unless needed near walls!
				if (!allowPaused && !ev.hasImm && !ev.hasAff && (c.primary ? inBand : inComfortInterior)) break;
				totXp += ev.xp;
				totDur += c.dur;
				validK = step;
				lastSettled = t.settled;
				lastNext = t.nextMin;
				simM = t.nextMin;
				simFreq++;
				if ((recent.length - evictPtr + step) > 50 && evictPtr < recent.length) {
					if (recent[evictPtr].bid === c.it.bid && simFreq > 0) simFreq--;
					evictPtr++;
				}
				if (mindFactor(simFreq) < mbPauseFloor) simPaused = true;
				if ((!inBand || curM < bLo + loWallBuf || curM > bHi - hiWallBuf) && c.xp < refTopXps * c.dur * 0.65) {
					if ((curM < target && simM >= target) || (curM > target && simM <= target)) break;
				}
			}
			if (!validK) continue;
			const avgXps = totXp / Math.max(15, totDur);
			const normXp = avgXps / refTopXps;
			const unlockedLoad = c.load && projectedCap > capNps
				? 1 / (1 + 2 * Math.max(0, c.load / projectedCap - 1.1) ** 2) / c.density : 1;
			let score = normXp * unlockedLoad * (c.uncertain ? 0.85 / (1 + 0.06 * c.slot.used) : 1);
			// Small block batching cohesion bonus (+2.5% for >=3 consecutive runs) & measured heat bonus
			if (validK >= 3 && normXp > 0.35) score *= 1 + Math.min(0.035, (validK - 1) * 0.005);
			if (c.measured) score += 0.035;
			if (!inBand) {
				// Jointly optimize time to return to safe zone + preserved target XP (3.10 §B.3)
				const progressMin = curM < bLo ? (lastNext - curM) : (curM - lastNext);
				const speedToSafe = progressMin / Math.max(0.5, totDur / 60);
				score = speedToSafe * 0.52 + normXp * 0.55 - (!c.measured ? 0.012 * c.slot.used : 0);
			} else if (guard) {
				const freeDist = Math.max(0, Math.abs(lastNext - target) - deadRadius);
				const loEdge = Math.max(0, bLo + loWallBuf - lastNext);
				const hiEdge = Math.max(0, lastSettled - (bHi - hiWallBuf));
				// Disperse unmeasured thermal helper risk slightly without capping top measured anchors
				if (normXp < 0.35 && !c.measured) score /= 1 + 0.025 * c.slot.used;
				const remainingPlays = Math.max(0, (left - totDur) / typical);
				if (seam && remainingPlays < 12) {
					const coldErr = Math.max(0, aim - 2.5 - lastNext);
					const hotErr = Math.max(0, lastNext - (aim + 3.5));
					score -= (coldErr * 0.58 + hotErr * 0.36) / (1 + remainingPlays * 0.22);
				}
				score -= freeDist * coef + loEdge * 0.068 + hiEdge * 0.052;
			}
			if (c.it.explore) score += c.it.explore === quota.type ? 1.4 : 0.9;
			if (score > bestScore) { bestScore = score; bestCand = c; bestK = validK; }
		}
		return bestCand ? { c: bestCand, k: bestK, hasXp: Boolean(bestCand.primary) } : null;
	};
	while (total < budget && path.length < 4096 && reachable.length) {
		if ((path.length & 3) === 0) yield;
		while (recent.length && recent[0].at < now + total * 1000 - DAY_MS) dropOldest();
		if (aggressive) {
			for (const w of windows.values()) {
				if (w.paused && mindFactor(w.freq) >= mbResumeFloor) w.paused = false;
			}
		}
		const left = budget - total;
		const tail = clamp(1 - left / Math.min(3600, budget * 0.25), 0, 1);
		const effTail = laps > 1 ? tail : tail * 0.35;
		const target = cruise + effTail * (aim - cruise);
		let least=Infinity;
		for (const skill of reachable) least=Math.min(least,spent[skill]);
		const endgame = guard && left <= 2 * typical + 1 && inside(m) && (inLock(start) || inside(start) || recovering);
		const finals=endgame?[]:null;
		quota.seconds=(.15*total-quota.sec)/.85;
		progress?.update(m);
		const stepFloor = !reachedBelly ? bellyEntry : lapFloor;
		const needColdSafe = guard && (!reachedBelly || m < guardLo);
		if (aggressive && !endgame) {
			const primaryBlk = chooseAggressiveBlock(m, left, target, effTail, stepFloor, lapCeiling, needColdSafe, false);
			const pausedBlk = (!primaryBlk || (!primaryBlk.hasXp && m >= stepFloor && m <= lapCeiling))
				? chooseAggressiveBlock(m, left, target, effTail, stepFloor, lapCeiling, needColdSafe, true)
				: null;
			const blk = (pausedBlk && pausedBlk.hasXp ? pausedBlk : primaryBlk)
				|| pausedBlk
				|| (needColdSafe ? chooseAggressiveBlock(m, left, target, effTail, lapFloor, lapCeiling, false, true) : null)
				|| (guard ? chooseAggressiveBlock(m, left, target, effTail, lo, hi - 0.05, false, true) : null);
			if (!blk) break;
			let ranAny = false;
			for (let sIdx = 0; sIdx < blk.k && total < budget && path.length < 4096; sIdx++) {
				while (recent.length && recent[0].at < now + total * 1000 - DAY_MS) dropOldest();
				if (blk.c.slot.paused && mindFactor(blk.c.slot.freq) >= mbResumeFloor) blk.c.slot.paused = false;
				progress?.update(m);
				progress?.refresh(blk.c);
				const stepT = transition(m, blk.c);
				if (sIdx > 0 && guard && !allowed(m, stepT, !reachedBelly ? bellyEntry : lapFloor, lapCeiling)) break;
				// Compute dominant target skill label without mutating shared candidate blk.c!
				let domSk = blk.c.sk;
				if (blk.c.primary && chosen.length > 1) {
					let bestVal = -1;
					const curF = mindFactor(blk.c.slot.freq);
					for (const cs of chosen) {
						const v = (blk.c.baseBySkill?.[cs] || 0) * (data.immuneSet.has(cs) ? 1 : curF);
						if (v > bestVal) { bestVal = v; domSk = cs; }
					}
				}
				record(blk.c, stepT, domSk);
				ranAny = true;
			}
			if (!ranAny) break;
			continue;
		}
		const selectNext=()=>
			choosePlay(pool,m,left,target,effTail,least,spent,reachable.length,path.length,counts.size<minUniqueMaps,
				guard,start,lo,hi,typical,shape,genes,gap,projectedCap,capNps,mindMultipliers,finals,quota,
				stepFloor,lapCeiling,aim,needColdSafe,false) ||
			(guard ? choosePlay(pool,m,left,target,effTail,least,spent,reachable.length,path.length,counts.size<minUniqueMaps,
				guard,start,lo,hi,typical,shape,genes,gap,projectedCap,capNps,mindMultipliers,finals,quota,
				stepFloor,lapCeiling,aim,needColdSafe,true) : null) ||
			(needColdSafe ? choosePlay(pool,m,left,target,effTail,least,spent,reachable.length,path.length,counts.size<minUniqueMaps,
				guard,start,lo,hi,typical,shape,genes,gap,projectedCap,capNps,mindMultipliers,finals,quota,
				lapFloor,lapCeiling,aim,false,true) : null) ||
			(guard ? choosePlay(pool,m,left,target,effTail,least,spent,reachable.length,path.length,counts.size<minUniqueMaps,
				guard,start,lo,hi,typical,shape,genes,gap,projectedCap,capNps,mindMultipliers,finals,quota,
				lo,hi-0.05,aim,false,true) : null);
		// Re-evaluate the best option and retry if its thermal contribution changed.
		if(endgame && progress)for(const c of pool)if(canAdd(c))progress.refresh(c);
		let candidate=selectNext();
		if(progress && !endgame){
			while(candidate && progress.refresh(candidate))candidate=selectNext();
			if(!candidate){
				for(const c of pool)if(canAdd(c))progress.refresh(c);
				candidate=selectNext();
			}
		}
		const best=candidate && {c:candidate,t:transition(m,candidate)};
		if (!best) break;
		if (endgame && left <= 2 * typical + 1) {
			let win, cost = Infinity;
			const consider = (a, b, end, duration) => {
				if (Math.abs(left - duration) > 0.52 * typical) return;
				const seamErr = Math.max(0, aim - 2 - end) * 1.35 + Math.max(0, end - (aim + 3)) * 0.85;
				const loss = seamErr + Math.abs(left - duration) / typical
					- 0.08 * (a.score + (b?.score || 0));
				if (loss < cost) { cost = loss; win = [a, b]; }
			};
			for (const a of finals) {
				consider(a, null, a.t.nextMin, a.c.dur);
				if (a.c.dur >= left) continue;
				for (const b of finals) {
					if (a.c.it.bid === b.c.it.bid && !canAdd(b.c, 1)) continue;
					const bt = transition(a.t.nextMin, b.c);
					if (allowed(a.t.nextMin, bt)) consider(a, b, bt.nextMin, a.c.dur + b.c.dur);
				}
			}
			if (win) {
				record(win[0].c, win[0].t);
				if (win[1]) record(win[1].c, transition(m, win[1].c));
				break;
			}
		}
		record(best.c, best.t);
	}

	// Check every settlement and next start, including the transition between loops.
	const inspectLoop = (seq, limit = seq.length, bandCheck = inside) => {
		let loopMin = start, elapsed = 0, exitSec = null, entered = bandCheck(start);
		for (let i = 0; limit && elapsed < DAY_MS / 1000 && i < 30000; i++) {
			const c = seq[i % limit], t = transition(loopMin, c);
			const at = elapsed + c.sec + LEAD_SEC;
			if (at > DAY_MS / 1000) break;
			if (entered && !bandCheck(t.settled)) { exitSec = at; break; }
			if (entered && !bandCheck(t.nextMin) && at + delay <= DAY_MS / 1000) { exitSec = at + delay; break; }
			entered ||= bandCheck(t.nextMin);
			loopMin = t.nextMin;
			elapsed += c.dur;
		}
		return { exitSec, entered };
	};
	const targetBand = inLock(start) ? inLock : inside;
	let bandRes = inspectLoop(path, path.length, targetBand);
	let loopTrimmed = 0;
	if (guard && inside(start) && bandRes.exitSec != null && path.length > 1) {
		// Keep every represented target and at least 97% of a full plan.
		const floor = total >= budget * 0.97 ? budget * 0.97 : total * 0.7;
		const required = new Set(path.filter(c => c.primary).map(c => c.sk));
		let duration = total;
		let selected = null;
		let bestDuration = floor;
		for (let cut = path.length - 1; cut > 0 && cut >= path.length - 180; cut--) {
			duration -= path[cut].dur;
			if (duration < floor || !required.size) break;
			if (inspectLoop(path, cut, targetBand).exitSec != null) continue;
			const prefix = path.slice(0, cut);
			if (new Set(prefix.filter(c => c.primary).map(c => c.sk)).size !== required.size) break;
			selected = prefix;
			bestDuration = duration;
			break;
		}
		// Try removing the fewest seconds of excess heat or cooling from the interior.
		// Deltas guide the search only. Replay the actual rest curve before accepting.
		const trial = path.slice();
		duration = total;
		const multiplicity = new Map();
		for (const c of trial) if (c.primary) multiplicity.set(c.sk, (multiplicity.get(c.sk) || 0) + 1);
		for (let k = 0; k < 60 && trial.length > 1 && duration > bestDuration; k++) {
			let x = start;
			const deltas = trial.map(c => {
				const t = transition(x, c);
				x = t.nextMin;
				return t.deltaMin;
			});
			const error = x - aim;
			let best = -1, cost = Infinity;
			for (let i = trial.length - 1; i >= 0; i--) {
				const c = trial[i];
				if (c.primary && multiplicity.get(c.sk) === 1) continue;
				if (duration - c.dur < bestDuration) continue;
				const gain = Math.abs(error) - Math.abs(error - deltas[i]);
				if (gain <= 1e-5) continue;
				const loss = c.dur * (1 + 0.15 * c.utility) / gain;
				if (loss < cost) { cost = loss; best = i; }
			}
			if (best < 0) break;
			const [c] = trial.splice(best, 1);
			duration -= c.dur;
			if (c.primary) multiplicity.set(c.sk, multiplicity.get(c.sk) - 1);
			if (inspectLoop(trial, trial.length, targetBand).exitSec == null) { selected = trial; break; }
		}
		if (selected) {
			progress=models?thermalProgress(data,shape,genes):null;
			loopTrimmed = path.length - selected.length;
			projected[0]=speed?.level||0; projected[1]=Number(speed?.xp)||0; projected[2]=0; projectedCap=capNps;
			entries.length = path.length = recent.length = 0;
			recent.push(...(data.recentScores || []).slice(-50));
			counts.clear();
			quota.n=quota.sec=0;quota.last=-2;
			for (const [bid,w] of windows) {w.tried=false;w.used=0;w.last=-20;w.freq=initial.get(bid)||0;}
			for (const sk of Object.keys(expectedBySkill)) expectedBySkill[sk] = 0;
			for (const sk of chosen) spent[sk] = 0;
			m = min = max = start;
			reachedBelly = !guard || start >= guardLo;
			total = cold = hot = adjusted = learned = paddedImmuneSec = paddedImmuneRuns = 0;
			for (const c of selected) {
				while (recent.length && recent[0].at < now + total * 1000 - DAY_MS) dropOldest();
				progress?.update(m);c.revision=-1;progress?.refresh(c);
				record(c, transition(m,c));
			}
		}
	}
	let { exitSec, entered } = inspectLoop(path, path.length, inside);
	// Repetition after a Prestige recovery can differ from the first pass. Walk the
	// remaining day with the resulting held levels, even for a very short queue.
	if(progress && path.length && total<86400 && exitSec==null){
		let at=total,x=m;
		for(let i=0;at<86400 && i<30000;i++){
			const c={...path[i%path.length],revision:-1};
			progress.update(x);progress.refresh(c);
			const t=transition(x,c);
			at+=c.sec+LEAD_SEC;
			if(at>86400)break;
			if(entered && !inside(t.settled)){exitSec=at;break;}
			if(entered && !inside(t.nextMin) && at+delay<=86400){exitSec=at+delay;break;}
			progress.advance(c,x);x=t.nextMin;entered ||= inside(x);at+=delay;
		}
	}
	if(quota.n && (quota.n>path.length*.15 || quota.sec>total*.15 || path.some((c,i)=>c.it.explore && path[i-1]?.it.explore) ||
		(guard && exitSec!=null)))return yield* scheduleSteps(data,{...config,explore:false,skipInsight:true});
	const stress=(perHour)=>{
		let x=start,t=0,entered=inside(x);
		for(let i=0;path.length && i<30000 && t<86400;i++){
			const c=path[i%path.length];
			t+=c.sec+LEAD_SEC;
			if(t>86400)break;
			const settled=clamp(restMinutes(x,c.intro/60,shape,genes)+c.change+perHour*c.sec/3600,0,420);
			x=restMinutes(settled,gap,shape,genes);
			if(entered && (!inside(settled) || (t+delay<=86400 && !inside(x))))return t;
			entered ||= inside(x);
			t+=delay;
		}
		return entered?null:0;
	};
	return { entries,expectedBySkill,targetSkills:chosen,totalSec:total,explored:quota.n,exploredSec:quota.sec,
		sensitivity:[stress(-1),stress(1)],
		projectedSpeed:forecast?spEffectiveLevelOf({level:projected[0],xp:projected[1],prestige:speed.prestige}):null, totalRuns: path.length,
		mapCount: counts.size, peakRatio: path.length ? 1 - (cold + hot) / path.length : 0,
		coldRuns: cold, hotRuns: hot, startBar: shape.barAt(start), endBar: shape.barAt(m),
		minBar: shape.barAt(min), maxBar: shape.barAt(max), startMin: start, endMin: m,
		peakRange: [Math.round(lo), Math.round(hi)], focusHoldSec: Math.round(focusHoldSec),
		hasWarmers: pool.some(c => c.drift > 0), hasCoolers: pool.some(c => c.drift < 0),
		paddedImmuneSec, paddedImmuneRuns, c24TrimmedMaps: trimmed.size, delay, steps, live,
		locked: locked.size, adjusted, learned, loopTrimmed, exitSec, entered, short: total < budget * 0.97,
		missing: chosen.filter(s => !spent[s]) };
}

function evaluatePlaylistPassFail(playlist, passStats, livePred, thermalCtx = null) {
	return drainSteps(evaluationSteps(playlist, passStats, livePred, thermalCtx));
}

function* evaluationSteps(playlist, passStats, livePred, thermalCtx = null) {
	if (!playlist || !Array.isArray(playlist.entries)) {
		return { rows: [], counts: { pass: 0, risk: 0, fluke: 0, fail: 0, unknown: 0 }, avgPredAcc: null, thermalTrace: null };
	}
	const { comboPassStats, mapRateHistory } = passStats || {};
	const empCaps = passStats?.empCaps || calibratePhysicalCaps(passStats);
	const banLookup = frontBanLookup(passStats?.characterId);
	const simMemo = new Map();
	const physMemo = new Map();
	const wallMemo = new Map();
	const counts = { pass: 0, risk: 0, fluke: 0, fail: 0, unknown: 0 };
	let accSum = 0;
	let accCnt = 0;
	const thermalTrace = thermalCtx?.shape ? simulatePlaylistThermalTrace(playlist.entries, thermalCtx, thermalCtx.delay ?? queueDelay()) : null;
	const physList = SP_PHYSICAL_SKILLS[thermalCtx?.ruleset || "mania7k"] || SP_PHYSICAL_SKILLS.mania7k;

	const rows = [];
	for (let idx = 0; idx < playlist.entries.length; idx++) {
		if ((idx & 7) === 0) yield;
		const e = playlist.entries[idx];
		const bid = Number(e.bid);
		const rate = Math.round(Number(e.rate || 1) * 100) / 100;
		const mods = normalizeMods(e.mods || "", false);
		const repeat = Math.max(1, Number(e.repeat || 1));
		const meta = metaCache.get(bid);
		const title = meta?.title || `Beatmap #${bid}`;
		const version = meta?.version || "";
		const sr = Number(meta?.sr || 0);
		const feat = buildFeatureVec({
			sr,
			dur: meta?.dur,
			bpm: meta?.bpm,
			objects: meta?.objects,
			lnRatio: meta?.lnRatio,
			rate,
			mods,
		});
		const effSr = feat.effSr;

		// Apply official fR play-strength debuff to physical charSkills if this slot runs Cold or Fatigued!
		const slotTh = thermalTrace?.perEntry?.[idx] || null;
		const slotStrength = slotTh ? slotTh.avgStrength : 1.0;
		const slotFatXp = slotTh ? slotTh.avgFatXpKept : 1.0;
		const thermalDemanding = Boolean(slotTh && slotStrength < 0.94 && (slotTh.srRatio >= 0.76 || slotTh.strainShare >= 0.44));
		const entryEffSec = Number(e.effSec || e.effDur || 0) || Math.max(20, (normalizeDurSec(meta?.dur || 0) || 150) / Math.max(0.5, rate));
		const focusDrift = thermalCtx?.focusDrift || null;
		const driftEval = focusDrift ? focusDrift.evalDuration(entryEffSec) : { hasRisk: false, accDrop: 0, passDropPct: 0 };
		let effCharSkills = passStats?.charSkills;
		if (thermalDemanding && effCharSkills) {
			const lvScale = 0.72 + 0.28 * slotStrength; // smooth equivalent playLevel drop from fR XP scaling
			effCharSkills = { ...effCharSkills };
			for (const pSk of physList) {
				const baseLv = spNumSkillLv(effCharSkills[pSk], 0);
				if (baseLv > 0) effCharSkills[pSk] = baseLv * lvScale;
			}
		}

		// Precompute self-calibrated real .osu HP-Bar simulation & 6D Acc baseline (memoized per unique chart+rate+mods+thermal bucket)
		const chart = chartCache.get(bid) || null;
		const baseKey = `${bid}|${rate}|${mods}`;
		const simKey = `${baseKey}|${thermalDemanding ? Math.round(slotStrength * 20) : 20}`;
		let simPred = null;
		if (chart) {
			if (simMemo.has(simKey)) simPred = simMemo.get(simKey);
			else {
				simPred = simulateChartPass(chart, rate, mods, effCharSkills, empCaps);
				simMemo.set(simKey, simPred);
			}
		}
		let physPred = null;
		if (effSr > 0) {
			if (physMemo.has(baseKey)) physPred = physMemo.get(baseKey);
			else {
				physPred = predictPassAndAcc6D(feat, mods, passStats);
				physMemo.set(baseKey, physPred);
			}
		}
		const driftNote = driftEval.hasRisk ? ` · 长曲漂移(>${fmtTime(focusDrift.driftHoldSec)})` : "";
		const rateLockNote = thermalCtx?.rateBounds?.restricted && !spIsRateUnlocked(rate, thermalCtx.rateBounds)
			? ` · ⚠️倍速未解锁(当前${thermalCtx.rateBounds.minRate.toFixed(2)}x–${thermalCtx.rateBounds.maxRate.toFixed(2)}x)`
			: "";
		const thNote = (thermalDemanding
			? (slotFatXp < 0.98
				? ` · 疲劳发挥${Math.round(slotStrength * 100)}%/物理XP×${Math.round(slotFatXp * 100)}%`
				: ` · 冷手发挥${Math.round(slotStrength * 100)}%`)
			: "") + driftNote + rateLockNote;

		let status = "unknown";
		let verdict = "暂无实测数据";
		let reason = "未打过且未解析 .osu 谱面";
		let passRatePct = null;
		let predAcc = physPred?.predAcc ?? null;
		let accStd = physPred?.accStd ?? null;
		let isLive = false;
		const chartSummary = chart
			? `峰${(chart.peakNps1s * rate).toFixed(1)}NPS · 纵连${Math.round((laneJacks(chart,rate)?.ratio??chart.jackRatio)*100)}% · 3K+${Math.round(chart.chord3Pct * 100)}% · LN${chart.maxSimulHold}押 · HP${(mods.includes("HR") ? Math.min(10, chart.hp * 1.4) : mods.includes("EZ") ? chart.hp * 0.5 : chart.hp).toFixed(1)}`
			: "";

		// Highlight currently playing song without inferring pass/fail from server-masked shownEnd
		if (livePred && livePred.bid === bid && normalizeMods(livePred.mods)===mods && Math.abs(livePred.rate - rate) < 0.02) {
			isLive = true;
		}

		// Tier 2: Exact (bid, rate, mods) history with Bayesian Fluke-Pass Guard + fR Thermal Penalty!
		const exactSt = comboPassStats?.get(`${bid}|${rate}|${mods}`);
		if (exactSt && exactSt.count > 0) {
			const recAccs = exactSt.recentAccs?.length ? exactSt.recentAccs : [exactSt.accSum / exactSt.count];
			const meanAcc = recAccs.reduce((a, b) => a + b, 0) / recAccs.length;
			const avgMiss = exactSt.missSum / exactSt.count;
			const stdAcc = Math.sqrt(recAccs.reduce((a, b) => a + Math.pow(b - meanAcc, 2), 0) / recAccs.length);
			const thAccDrop = thermalDemanding ? clamp((0.94 - slotStrength) * 3.8, 0, 3.2) : 0;
			predAcc = clamp(meanAcc - thAccDrop, 50, 100);
			accStd = clamp(stdAcc, 0.2, 4.0);

			if (status === "unknown") {
				if (mods.includes("NF")) {
					status = "pass";
					verdict = "NF 保底必过";
					reason = `已开启 NF · 历史均准 ${meanAcc.toFixed(2)}%${thNote}`;
					passRatePct = 100;
				} else {
					const rawPr = exactSt.pass / exactSt.count;
					const recPr = exactSt.recent?.length ? exactSt.recent.filter(Boolean).length / exactSt.recent.length : rawPr;
					const obsPr = rawPr * 0.45 + recPr * 0.55;
					const priorPr = simPred ? simPred.passRatePct / 100 : (physPred?.passRatePct != null ? physPred.passRatePct / 100 : 0.75);
					const scrapedPenalty = (exactSt.count <= 4 && (avgMiss >= 45 || meanAcc < 90.5)) ? 0.22 : (exactSt.count <= 2 && (avgMiss >= 30 || meanAcc < 92.5)) ? 0.10 : 0;
					const thermalPenalty = thermalDemanding ? clamp((0.94 - slotStrength) * 0.36, 0, 0.28) : 0;
					const priorW = exactSt.count >= 6 ? 1.2 : 2.8;
					const obsN=exactSt.fail?exactSt.count:Math.min(2,exactSt.count);
     const postPr = clamp(((obsPr * obsN + priorPr * priorW) / (obsN + priorW)) - scrapedPenalty - thermalPenalty, 0.02, 0.99);
					passRatePct = Math.round(postPr * 100);

					if (postPr >= 0.88) {
						status = "pass";
						verdict = "已有通关记录";
						reason = `实测 ${exactSt.pass}/${exactSt.count} 过 · 均准 ${meanAcc.toFixed(1)}% · 均${avgMiss.toFixed(0)}m${thNote}`;
					} else if (postPr >= 0.65) {
						status = "risk";
						verdict = "偏危/不稳定";
						reason = `实测 ${exactSt.pass}/${exactSt.count} 过 · 均准 ${meanAcc.toFixed(1)}% · 均${avgMiss.toFixed(0)}m${scrapedPenalty > 0 ? " (样本少/险过)" : ""}${thNote}`;
					} else if (postPr >= 0.35) {
						status = "fluke";
						verdict = "偶发混过 (多数难过)";
						reason = `实测 ${exactSt.pass}/${exactSt.count} 过 · 均${avgMiss.toFixed(0)}m · 仅少数能混过${thNote}`;
					} else {
						status = "fail";
						verdict = "高危易炸";
						reason = `实测仅 ${exactSt.pass}/${exactSt.count} 过 · 均${avgMiss.toFixed(0)}m${thNote}`;
					}
				}
			}
		}

		// Tier 3: Cross-rate same-map history (only trusts reliable >=2 passes, never a single fluke!)
		const thAccDropAny = (thermalDemanding ? clamp((0.94 - slotStrength) * 3.8, 0, 3.2) : 0) + (driftEval.hasRisk ? driftEval.accDrop : 0);
		const thermalPenaltyAny = (thermalDemanding ? clamp((0.94 - slotStrength) * 0.36, 0, 0.28) : 0) + (driftEval.hasRisk ? driftEval.passDropPct / 100 : 0);
		if (status === "unknown" && mapRateHistory) {
			const mh = (mapRateHistory.get(bid) || []).filter(x=>normalizeMods(x.mods)===mods);
			if (mh.length) {
				const closest = [...mh].sort((a, b) => Math.abs(a.rate - rate) - Math.abs(b.rate - rate))[0];
				if (closest?.acc > 0) {
					const rateDelta = rate - closest.rate;
					const transferred = clamp(closest.acc - rateDelta * 4.2 - (mods.includes("HR") && !closest.mods.includes("HR") ? 1.1 : 0) - thAccDropAny, 60, 99.8);
					predAcc = predAcc != null ? clamp(predAcc * 0.35 + transferred * 0.65, 50, 100) : transferred;
					accStd = 1.1;
				}
				const cleanFasterPasses = mh.filter((x) => x.passed && x.acc >= 93 && x.rate >= rate - 0.02);
				const slowerFails = mh.filter((x) => !x.passed && x.rate <= rate + 0.02);
				if (mods.includes("NF")) {
					status = "pass";
					verdict = "NF 保底必过";
					reason = `已开启 No Fail${thNote}`;
					passRatePct = 100;
				} else if (cleanFasterPasses.length >= 2 && !slowerFails.length && !mods.includes("SD") && !mods.includes("PF") && !mods.includes("JT")) {
					const bestR = Math.max(...cleanFasterPasses.map((x) => x.rate));
					const adjPct = Math.round(clamp(0.93 - thermalPenaltyAny, 0.05, 0.99) * 100);
					passRatePct = adjPct;
					status = adjPct >= 88 ? "pass" : adjPct >= 65 ? "risk" : adjPct >= 35 ? "fluke" : "fail";
					verdict = adjPct >= 88 ? "推算可过" : adjPct >= 65 ? "推算偏危 (受热身影响)" : "推算存疑";
					reason = `同图更高倍速 (${bestR.toFixed(2)}x) 多次通关${thNote}`;
				} else if (slowerFails.length >= 2 && !cleanFasterPasses.length) {
					const minR = Math.min(...slowerFails.map((x) => x.rate));
					status = "fail";
					verdict = "推算易炸";
					reason = `同图更低倍速 (${minR.toFixed(2)}x) 多次 Fail${thNote}`;
					passRatePct = 15;
				}
			}
		}

		// Tier 4: Self-Calibrated Real .osu Chart Physics Time-Series HP-Bar Simulation & 6D Fallback
		if (status === "unknown" && simPred) {
			status = simPred.status;
			verdict = simPred.verdict;
			reason = `${simPred.reason}${thNote}`;
			passRatePct = simPred.passRatePct;
			if (predAcc != null && thAccDropAny > 0) predAcc = clamp(predAcc - thAccDropAny, 50, 100);
		} else if (status === "unknown" && physPred) {
			const adjPct = mods.includes("NF") ? 100 : Math.round(clamp((physPred.passRatePct / 100) - thermalPenaltyAny, 0.02, 0.99) * 100);
			passRatePct = adjPct;
			status = adjPct >= 88 ? "pass" : adjPct >= 65 ? "risk" : adjPct >= 35 ? "fluke" : "fail";
			verdict = adjPct >= 88 ? physPred.verdict : adjPct >= 65 ? "偏危/不稳定" : adjPct >= 35 ? "偶发混过" : "高危易炸";
			reason = `${physPred.reason}${thNote}`;
			if (predAcc != null && thAccDropAny > 0) predAcc = clamp(predAcc - thAccDropAny, 50, 100);
		} else if (status === "unknown") {
			// Ensure every row still carries a reasonable estimated Pass % even before .osu or SR metadata arrives
			const safeLine = Number(passStats?.safeSr || 6.5);
			const baseEst = mods.includes("NF")
				? 100
				: effSr > 0
					? clamp(Math.round(92 - Math.max(0, effSr - safeLine) * 26), 15, 95)
					: (rate <= 0.85 ? 86 : rate >= 1.25 ? 58 : 74);
			const estPct = mods.includes("NF") ? 100 : clamp(Math.round(baseEst - thermalPenaltyAny * 100), 5, 98);
			passRatePct = estPct;
			status = estPct >= 88 ? "pass" : estPct >= 65 ? "risk" : estPct >= 35 ? "fluke" : "fail";
			verdict = estPct >= 88 ? "初估可过" : estPct >= 65 ? "待建模·偏危" : estPct >= 35 ? "待建模·存疑" : "待建模·高危";
			reason = `缺少历史与星数，按倍速保守初估（后台建模后自动精确化）${thNote}`;
		}

		let late;
		if (wallMemo.has(baseKey)) late = wallMemo.get(baseKey);
		else { late = frontWall(passStats, bid, rate, mods); wallMemo.set(baseKey, late); }
  if(frontBanned(banLookup,bid,rate,mods)){
   status="fail";verdict="实战限制";reason="此角色已标记同速或更低倍率打不过";passRatePct=0;
  }else if(late && status!=="fail"){
   status="risk";
   verdict=late.kind==="ln"?"长条密集高风险":"纵连高风险";
   passRatePct=Math.min(passRatePct??60,60);
   reason="约 "+fmtTime(Math.round(late.when/1000))+(late.kind==="ln"?" 附近出现密集长条放手压力，建议逐局模拟。":" 附近出现连续同列延迟，建议逐局模拟。")+reason;
  }
  if (passRatePct == null) {
   passRatePct = status === "pass" ? 92 : status === "risk" ? 72 : status === "fluke" ? 48 : status === "fail" ? 20 : 75;
		}

		if (predAcc != null) {
			accSum += predAcc;
			accCnt++;
		}
		counts[status]++;
		rows.push({
			idx: idx + 1, bid, title, version, rate, mods: mods || "NM", repeat,
			effSr, status, verdict, reason, passRatePct, predAcc, accStd,
			predGrade: accToGrade(predAcc), isLive, hasChart: !!chart, chartSummary,
			minHp: simPred?.minHp ?? null,
		});
	}

	return { rows, counts, avgPredAcc: accCnt ? accSum / accCnt : null, thermalTrace };
}

// ─── CSV Exporter ───────────────────────────────────────────────────────────
function exportCsv(data, sortMode) {
	const header = [
		"Skill", "Rank", "BeatmapID", "Title", "Difficulty",
		"Rate", "Mods", "Plays", "RecentMedianXP", "PeakXP",
		"MedianXP_PerMin", "EffLengthSec", "AvgAcc%", "AvgMiss",
		"WarmupEffect", "Mindblock24h", "CliffWarning", "Outdated", "OtherGains",
	];
	const lines = [header.map(csvCell).join(",")];
	for (const sk of data.skills) {
		const rows = getSortedTop10(data.rankings[sk] || [], sortMode, true, true);
		rows.forEach((it, idx) => {
			lines.push([
				sk, idx + 1, it.bid, it.title, it.version,
				`${it.rate.toFixed(2)}x`, it.mods, it.plays,
				Math.round(it.medXp), Math.round(it.peakXp), Math.round(it.medXpm),
				Math.round(it.effDur), it.avgAcc.toFixed(2), it.avgMiss.toFixed(1),
				it.heatTag, it.mbLabel, it.cliffWarn ? "YES" : "NO", it.outdated ? "YES" : "NO", it.others,
			].map(csvCell).join(","));
		});
	}
	const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = `skillpilot_${data.ruleset}_top10_${new Date().toISOString().slice(0, 10)}.csv`;
	document.body.appendChild(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ─── Shadow DOM Styles (v2.0.0 Native oss!idle Obsidian-Rose Tactical Console) ─
const CSS = `
:host { all: initial; }
*, *::before, *::after { box-sizing: border-box; }
::selection { background: rgb(56 232 214 / 28%); color: #fff; }
::-webkit-scrollbar { width: 5px; height: 5px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: rgb(170 198 230 / 16%); border-radius: 999px; }
::-webkit-scrollbar-thumb:hover { background: rgb(56 232 214 / 42%); }

.root {
	--bg-canvas: #11161f;
	--bg-rail: #161c27;
	--bg-elev: #1c2432;
	--bg-ctrl: #232d3e;
	--bg-hover: #2b374b;
	--line: rgb(186 208 236 / 9%);
	--line-strong: rgb(186 208 236 / 17%);
	--fg-1: #dce4ee;
	--fg-2: #9aa8bc;
	--fg-3: #6e7f96;
	--ice: #4cc9be;
	--ice-soft: rgb(76 201 190 / 12%);
	--ice-line: rgb(76 201 190 / 38%);
	--rose: #4cc9be;
	--rose-soft: rgb(76 201 190 / 12%);
	--gold: #e5a445;
	--gold-soft: rgb(229 164 69 / 14%);
	--mint: #45bf99;
	--mint-soft: rgb(69 191 153 / 14%);
	--cyan: #5d94e8;
	--cyan-soft: rgb(93 148 232 / 14%);
	--danger: #e06666;
	--warn: #e28d48;
	--mono: "Bahnschrift", "JetBrains Mono", "Cascadia Mono", ui-monospace, Consolas, monospace;
	position: absolute; inset: 0;
	font: 12.5px/1.45 "Segoe UI", system-ui, -apple-system, "Microsoft YaHei", sans-serif;
	color: var(--fg-1); -webkit-font-smoothing: antialiased;
}

.backdrop {
	position: absolute; inset: 0;
	background: rgb(4 6 10 / 76%);
	backdrop-filter: blur(7px);
	pointer-events: auto;
}

/* CHRONO-7 Top-Bar 4-Deck Flight Shell */
.panel {
	position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);
	width: min(1240px, 95vw); height: min(88vh, 850px); max-height: 92vh;
	display: flex; flex-direction: column;
	overflow: hidden; pointer-events: auto;
	background: var(--bg-canvas);
	border: 1px solid var(--line-strong);
	border-radius: 10px;
	box-shadow: 0 32px 90px rgb(0 0 0 / 85%), inset 0 1px 0 rgb(255 255 255 / 5%);
}
.panel:focus { outline: none; }

/* 7-Key Signature Emblem (3 white + 1 ice-cyan center + 3 white) */
.k7-logo {
	display: inline-flex; align-items: flex-end; gap: 2px; height: 15px; flex-shrink: 0;
}
.k7-bar { width: 2px; border-radius: 1px; background: rgb(225 236 250 / 72%); }
.k7-bar.b1, .k7-bar.b7 { height: 8px; }
.k7-bar.b2, .k7-bar.b6 { height: 11px; }
.k7-bar.b3, .k7-bar.b5 { height: 13px; }
.k7-bar.b4 {
	width: 2.5px; height: 15px; background: var(--ice);
	box-shadow: 0 0 8px rgb(56 232 214 / 75%);
}
.brand-pip {
	width: 6px; height: 6px; border-radius: 1px; background: var(--ice);
	transform: rotate(45deg); flex-shrink: 0; box-shadow: 0 0 6px rgb(56 232 214 / 55%);
}

/* Top Flight Bar */
.c7-topbar {
	height: 52px; flex-shrink: 0; padding: 0 16px;
	background: var(--bg-rail); border-bottom: 1px solid var(--line-strong);
	display: flex; align-items: center; gap: 14px;
}
.c7-brand { display: flex; align-items: center; gap: 10px; flex-shrink: 0; }
.c7-brand-title { font-family: var(--mono); font-size: 15px; font-weight: 800; letter-spacing: 0.06em; color: var(--fg-1); }
.c7-brand-ver {
	font-family: var(--mono); font-size: 10.5px; font-weight: 700; padding: 1px 6px; border-radius: 4px;
	color: var(--ice); background: var(--ice-soft); border: 1px solid var(--ice-line);
}
.c7-char-tag {
	font-size: 11px; color: var(--fg-3); font-variant-numeric: tabular-nums;
	padding-left: 10px; border-left: 1px solid var(--line); white-space: nowrap;
}

/* 4-Deck Switcher */
.c7-decks {
	display: inline-flex; align-items: center; gap: 4px;
	background: #070a0f; border: 1px solid var(--line); border-radius: 7px; padding: 3px;
}
.c7-deck-btn {
	position: relative; padding: 6px 14px; border-radius: 5px; border: 1px solid transparent;
	background: transparent; color: var(--fg-2); font-size: 12.5px; font-weight: 650;
	display: inline-flex; align-items: center; gap: 7px; cursor: pointer; transition: all 140ms ease;
}
.c7-deck-btn:hover:not(.on) { color: var(--fg-1); background: rgb(255 255 255 / 3.5%); }
.c7-deck-btn.on {
	background: var(--bg-elev); color: var(--ice); border-color: var(--ice-line);
	box-shadow: inset 0 -2px 0 var(--ice);
}
.c7-deck-badge {
	font-family: var(--mono); font-size: 10px; font-weight: 700; padding: 0 5px; border-radius: 999px;
	background: rgb(255 255 255 / 8%); color: var(--fg-2);
}
.c7-deck-badge.hot { background: var(--gold-soft); color: var(--gold); border: 1px solid rgb(245 165 36 / 40%); }

/* Top-Right Live Thermal Pulse */
.c7-top-wu {
	display: inline-flex; align-items: center; gap: 9px;
	padding: 4px 10px; border-radius: 6px; background: #070a0f; border: 1px solid var(--line);
	font-family: var(--mono); font-size: 11.5px; font-variant-numeric: tabular-nums;
}
.c7-wu-mini-bar {
	position: relative; width: 64px; height: 5px; border-radius: 999px;
	background: linear-gradient(90deg, #4c8bf5 0%, #38e8d6 36%, #f5a524 52%, #f2554b 100%);
}
.c7-wu-mini-zone {
	position: absolute; top: -2px; bottom: -2px; left: 40%; width: 20%;
	border-left: 1px solid rgb(255 255 255 / 50%); border-right: 1px solid rgb(255 255 255 / 50%);
}
.c7-wu-mini-pin {
	position: absolute; top: -3px; width: 3px; height: 11px; border-radius: 1px;
	background: #fff; transform: translateX(-50%); box-shadow: 0 0 5px #000;
}

.workspace {
	display: flex; flex-direction: column; flex: 1; min-width: 0; min-height: 0; overflow: hidden;
	background: var(--bg-canvas); position: relative;
}

.c7-subbar {
	height: 42px; flex-shrink: 0; padding: 0 18px;
	background: rgb(15 20 29 / 76%); border-bottom: 1px solid var(--line);
	display: flex; align-items: center; gap: 10px;
}

/* Dual-Pane Split Workspace */
.c7-split {
	display: grid; grid-template-columns: minmax(0, 1fr) 328px;
	flex: 1; min-height: 0; overflow: hidden;
}
.c7-main { display: flex; flex-direction: column; min-width: 0; min-height: 0; overflow: hidden; }
.c7-side {
	background: var(--bg-rail); border-left: 1px solid var(--line);
	display: flex; flex-direction: column; min-height: 0; overflow-y: auto;
	padding: 14px; gap: 12px;
}
.c7-pod {
	background: var(--bg-elev); border: 1px solid var(--line); border-radius: 8px;
	padding: 11px 12px; display: flex; flex-direction: column; gap: 9px;
}
.c7-pod-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 11px; font-weight: 700; color: var(--fg-3); }
.c7-pod-title { color: var(--fg-2); font-weight: 700; font-size: 11.5px; display: inline-flex; align-items: center; gap: 6px; }

/* Autopilot Thermal Wave Banner */
.c7-wave-box {
	padding: 12px 18px 10px; border-bottom: 1px solid var(--line);
	background: linear-gradient(180deg, rgb(16 22 32 / 90%), rgb(10 13 19 / 90%));
	display: flex; flex-direction: column; gap: 8px; flex-shrink: 0;
}
.c7-hero-kpis { display: flex; align-items: baseline; gap: 20px; flex-wrap: wrap; }
.c7-hkpi { display: inline-flex; align-items: baseline; gap: 6px; }
.c7-hkpi-v { font-family: var(--mono); font-size: 18px; font-weight: 800; color: var(--fg-1); font-variant-numeric: tabular-nums; }
.c7-hkpi-v.ice { color: var(--ice); }
.c7-hkpi-v.gold { color: var(--gold); }
.c7-hkpi-v.mint { color: var(--mint); }
.c7-hkpi-v.danger { color: var(--danger); }
.c7-hkpi-k { font-size: 11px; color: var(--fg-3); }
.c7-wave-svg { width: 100%; height: 56px; display: block; overflow: visible; }

/* 2x5 Piano-Key Skill Paddles */
.c7-key-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; }
.c7-key {
	display: flex; align-items: center; justify-content: space-between; gap: 6px;
	padding: 6.5px 9px; border-radius: 6px;
	background: var(--bg-canvas); border: 1px solid var(--line); color: var(--fg-2);
	cursor: pointer; text-align: left; transition: all 130ms ease;
}
.c7-key:hover { border-color: var(--line-strong); color: var(--fg-1); }
.c7-key.on {
	background: var(--ice-soft); border-color: var(--ice-line); color: #fff;
	box-shadow: inset 2px 0 0 var(--ice);
}
.c7-key-name { font-size: 12px; font-weight: 700; display: inline-flex; align-items: baseline; gap: 4px; }
.c7-key-sub { font-size: 10px; color: var(--fg-3); font-weight: 500; }
.c7-key.on .c7-key-sub { color: var(--ice); }
.c7-key-val { font-family: var(--mono); font-size: 11px; color: var(--fg-3); font-variant-numeric: tabular-nums; display: inline-flex; align-items: center; gap: 5px; }
.c7-key.on .c7-key-val { color: var(--gold); font-weight: 700; }

/* Progression Deck: 2x5 Skill Instrument Cards */
.c7-sk-cards {
	display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px;
	padding: 14px 18px; overflow-y: auto; align-content: start; flex: 1;
}
.c7-sk-card {
	background: var(--bg-rail); border: 1px solid var(--line); border-radius: 8px;
	padding: 12px 14px; display: flex; flex-direction: column; gap: 8px;
	cursor: pointer; transition: border-color 140ms ease, background 140ms ease;
}
.c7-sk-card:hover { border-color: var(--line-strong); background: var(--bg-elev); }
.c7-sk-card.sel { border-color: var(--ice-line); background: rgb(56 232 214 / 6%); box-shadow: inset 2px 0 0 var(--ice); }
.c7-sk-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.c7-sk-title { font-size: 13.5px; font-weight: 750; color: var(--fg-1); display: inline-flex; align-items: center; gap: 6px; }
.c7-sk-lv { font-family: var(--mono); font-size: 19px; font-weight: 800; color: var(--fg-1); font-variant-numeric: tabular-nums; }
.c7-sk-mid { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.c7-sk-eta { font-family: var(--mono); font-size: 13px; font-weight: 700; color: var(--ice); font-variant-numeric: tabular-nums; }
.c7-sk-track { width: 100%; height: 4px; border-radius: 999px; background: rgb(255 255 255 / 7%); overflow: hidden; }
.c7-sk-fill { height: 100%; border-radius: 999px; background: var(--ice); transition: width 200ms ease; }
.c7-sk-fill.ready { background: var(--mint); }

/* Circular 10-Node SVG 7K Gene Astrolabe */
.c7-astro-layout {
	display: grid; grid-template-columns: 348px minmax(0, 1fr); flex: 1; min-height: 0; overflow: hidden;
}
.c7-astro-pane {
	background: var(--bg-rail); border-right: 1px solid var(--line);
	padding: 14px; display: flex; flex-direction: column; align-items: center; gap: 10px; overflow-y: auto;
}
.c7-astro-svg { width: 300px; height: 300px; display: block; overflow: visible; flex-shrink: 0; }

/* Single-Strip Magnetic Telemetry HUD */
.c7-hud {
	position: fixed; z-index: 25; pointer-events: auto; user-select: none;
	background: rgb(18 23 33 / 92%);
	border: 1px solid var(--line-strong); border-left: 2.5px solid var(--ice);
	border-radius: 7px;
	box-shadow: 0 12px 30px rgb(0 0 0 / 68%);
	backdrop-filter: blur(10px);
	color: var(--fg-1); transform-origin: top left;
}
.c7-hud.dragging { border-color: var(--ice); box-shadow: 0 18px 42px rgb(0 0 0 / 85%), 0 0 0 1px var(--ice); transition: none; }
.c7-hud.snapped { border-left-color: var(--mint); }
.c7-hud-bar {
	height: 32px; padding: 0 11px;
	display: flex; align-items: center; gap: 9px;
	cursor: grab; white-space: nowrap; font-family: var(--mono); font-size: 12px; font-variant-numeric: tabular-nums;
	touch-action: none;
}
.c7-hud-bar:active:not(.locked) { cursor: grabbing; }
.c7-hud-bar.locked { cursor: default; }
.c7-hud-sep { width: 1px; height: 12px; background: var(--line-strong); flex-shrink: 0; }
.c7-hud-drawer {
	border-top: 1px solid var(--line);
	padding: 8px 10px; display: grid; grid-template-columns: repeat(auto-fit, minmax(136px, 1fr)); gap: 10px;
	min-width: 176px; max-width: 480px; font-size: 11.5px;
}

/* Shared Buttons, Inputs & Clean Tables */
button {
	font: inherit; color: inherit; cursor: pointer;
	border: 1px solid transparent; border-radius: 6px; background: none;
	padding: 5px 10px; display: inline-flex; align-items: center; gap: 5px;
	transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
}
button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible {
	outline: 1.5px solid var(--ice); outline-offset: 1px;
}
button:disabled { opacity: 0.38; cursor: default; }
.ico { flex-shrink: 0; display: inline-block; vertical-align: middle; }

.btn { background: var(--bg-ctrl); border-color: var(--line-strong); color: var(--fg-1); font-size: 11.5px; font-weight: 600; white-space: nowrap; }
.btn:hover:not(:disabled) { background: var(--bg-hover); border-color: rgb(180 208 240 / 28%); }
.btn-xs { padding: 3px 8px; font-size: 11px; border-radius: 5px; }
.btn-active { background: var(--ice-soft); border-color: var(--ice-line); color: var(--ice); }
.btn-accent { background: var(--ice-soft); border-color: var(--ice-line); color: var(--ice); font-weight: 650; }
.btn-accent:hover:not(:disabled) { background: var(--ice); color: #041014; }
.btn-primary { background: var(--ice); border-color: transparent; color: #041214; font-weight: 800; }
.btn-primary:hover:not(:disabled) { background: #5cf2e2; }
.btn-green { background: #169c74; border-color: rgb(44 212 164 / 45%); color: #fff; font-weight: 700; }
.btn-green:hover:not(:disabled) { background: #1cb386; }
.btn-ghost { background: transparent; border-color: transparent; color: var(--fg-2); padding: 4px 8px; }
.btn-ghost:hover:not(:disabled) { background: rgb(255 255 255 / 6%); color: var(--fg-1); }
.close-btn { padding: 5px 7px; color: var(--fg-3); border-radius: 6px; }
.close-btn:hover { background: rgb(242 85 75 / 16%); color: #fca5a5; }

.seg {
	display: inline-flex; align-items: center;
	background: #070a0f; border: 1px solid var(--line-strong);
	border-radius: 6px; padding: 2px; gap: 2px;
}
.seg button { padding: 3px 9px; font-size: 11.5px; color: var(--fg-3); border-radius: 4px; font-weight: 650; }
.seg button:hover:not(.on) { color: var(--fg-1); }
.seg button.on { background: var(--bg-ctrl); color: var(--ice); border-color: rgb(56 232 214 / 28%); }

input[type="text"], input[type="number"], .inp, select {
	font: inherit; font-size: 12px; color: var(--fg-1);
	background: #070a0f; border: 1px solid var(--line-strong);
	border-radius: 6px; padding: 5px 9px;
}
input:focus, select:focus, textarea:focus { outline: none; border-color: var(--ice); }
select { max-width: 310px; }
textarea.code-box, .cfg-import-area {
	width: 100%; min-height: 86px; max-height: 170px; resize: vertical;
	font: 11.5px/1.45 var(--mono); color: var(--fg-1);
	background: #070a0f; border: 1px solid var(--line-strong); border-radius: 6px; padding: 8px 10px;
}

.badge {
	display: inline-flex; align-items: center; gap: 4px;
	font-family: var(--mono); font-size: 10.5px; font-weight: 700; padding: 1px 7px; border-radius: 4px;
	background: var(--ice-soft); color: var(--ice); border: 1px solid var(--ice-line);
	font-variant-numeric: tabular-nums;
}
.badge-new { background: var(--mint-soft); color: #6ee7b7; border-color: rgb(44 212 164 / 38%); }
.pill {
	display: inline-flex; align-items: center; gap: 4px;
	padding: 1.5px 6.5px; border-radius: 4px; font-size: 11px; font-weight: 600;
	background: rgb(22 30 43 / 80%); border: 1px solid var(--line); color: var(--fg-2);
	white-space: nowrap; font-variant-numeric: tabular-nums;
}
.pill-xp { color: var(--gold); border-color: rgb(245 165 36 / 34%); background: var(--gold-soft); }
.pill-rose { color: var(--ice); border-color: var(--ice-line); background: var(--ice-soft); }
.pill-pass { color: #6ee7b7; border-color: rgb(44 212 164 / 38%); background: var(--mint-soft); }
.pill-risk { color: #fde047; border-color: rgb(234 179 8 / 38%); background: rgb(234 179 8 / 12%); }
.pill-fluke { color: #fdba74; border-color: rgb(245 132 38 / 40%); background: rgb(245 132 38 / 14%); }
.pill-fail { color: #fca5a5; border-color: rgb(242 85 75 / 40%); background: rgb(242 85 75 / 14%); }
.pill-unk { color: var(--fg-3); border-color: var(--line); background: var(--bg-rail); }
.pill-ovd { color: #8fd3ff; border-color: rgb(76 139 245 / 34%); background: var(--cyan-soft); }

.sdot { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; display: inline-block; }
.sdot-imm { background: var(--ice); }
.sdot-mb { background: var(--gold); }
.sdot-pass { background: var(--mint); }
.sdot-risk { background: #fde047; }
.sdot-fluke { background: var(--warn); }
.sdot-fail { background: var(--danger); }

.metric-bar {
	display: flex; align-items: center; gap: 0; flex-wrap: nowrap;
	overflow-x: auto; scrollbar-width: none;
	padding: 7px 18px; background: #0c1018; border-bottom: 1px solid var(--line);
}
.metric-bar::-webkit-scrollbar { display: none; }
.metric-item {
	display: flex; align-items: baseline; gap: 6px; flex-shrink: 0;
	padding: 2px 14px 2px 0; margin-right: 14px; border-right: 1px solid var(--line);
}
.metric-item:last-of-type { border-right: none; }
.metric-k { font-size: 11px; color: var(--fg-3); white-space: nowrap; }
.metric-v { font-family: var(--mono); font-size: 14px; font-weight: 800; color: var(--fg-1); font-variant-numeric: tabular-nums; white-space: nowrap; }
.metric-v.v-gold { color: var(--gold); }
.metric-v.v-mint { color: var(--mint); }
.metric-v.v-rose { color: var(--ice); }

.hint-chip {
	display: inline-flex; align-items: center; gap: 5px; flex-shrink: 0;
	padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: 600;
	background: var(--gold-soft); border: 1px solid rgb(245 165 36 / 30%); color: #fcd34d;
	cursor: help; white-space: nowrap;
}
.hint-chip.is-ok { background: var(--mint-soft); border-color: rgb(44 212 164 / 30%); color: #6ee7b7; }
.stat-plain { font-family: var(--mono); font-size: 11.5px; color: var(--fg-2); font-variant-numeric: tabular-nums; white-space: nowrap; }
.stat-mult { font-family: var(--mono); font-size: 11.5px; font-weight: 700; color: var(--gold); font-variant-numeric: tabular-nums; white-space: nowrap; }
.heat-txt { font-size: 11px; color: var(--fg-2); white-space: nowrap; }
.reason-cell { max-width: 240px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; color: var(--fg-3); }

.ctrl-bar { padding: 9px 18px; background: var(--bg-rail); border-bottom: 1px solid var(--line); display: flex; flex-direction: column; gap: 8px; }
.ctrl-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.ctrl-label { font-size: 11px; font-weight: 700; color: var(--fg-3); }
.spacer { flex: 1; }
.pane-title { font-size: 11.5px; font-weight: 700; color: var(--fg-2); display: inline-flex; align-items: center; gap: 8px; }
.legend-row { display: inline-flex; align-items: center; gap: 8px; font-size: 10.5px; color: var(--fg-3); }
.legend-item { display: inline-flex; align-items: center; gap: 4px; }

.skill-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 5px; width: 100%; }
.skill-chip {
	display: flex; align-items: center; justify-content: space-between; gap: 4px;
	padding: 5px 8px; border-radius: 6px; text-align: left;
	background: var(--bg-elev); border: 1px solid var(--line); color: var(--fg-2);
}
.skill-chip:hover { background: var(--bg-ctrl); border-color: var(--line-strong); color: var(--fg-1); }
.skill-chip.on { background: var(--ice-soft); border-color: var(--ice-line); color: #fff; }
.skill-chip-main { display: flex; align-items: baseline; gap: 4px; min-width: 0; overflow: hidden; }
.skill-en { font-size: 11.5px; font-weight: 700; white-space: nowrap; }
.skill-zh { font-size: 10px; color: var(--fg-3); white-space: nowrap; }
.skill-chip.on .skill-zh { color: var(--ice); }
.skill-meta { display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0; }
.skill-cnt { font-family: var(--mono); font-size: 10px; color: var(--fg-3); }

.notice-strip {
	padding: 6px 18px; background: rgb(44 212 164 / 9%); border-bottom: 1px solid rgb(44 212 164 / 26%);
	display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 11.5px;
}
.notice-strip.err { background: rgb(242 85 75 / 11%); border-bottom-color: rgb(242 85 75 / 30%); }
.status-ok { color: #6ee7b7; font-weight: 600; }
.status-err { color: #fca5a5; font-weight: 600; }

.table-wrap { overflow: auto; flex: 1; min-height: 0; padding: 0 18px 16px; background: var(--bg-canvas); }
table { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 12px; }
th {
	position: sticky; top: 0; z-index: 2;
	background: rgb(10 13 19 / 96%); backdrop-filter: blur(6px);
	color: var(--fg-3); font-size: 10.5px; font-weight: 700; letter-spacing: 0.03em;
	text-align: left; padding: 10px 10px 8px;
	border-bottom: 1px solid var(--line-strong); white-space: nowrap;
}
td { padding: 9.5px 10px; border-bottom: 1px solid rgb(180 208 240 / 4.5%); vertical-align: middle; }
tbody tr { transition: background 100ms ease; }
tbody tr:hover td { background: rgb(56 232 214 / 3.5%); }
tbody tr.row-sel td { background: rgb(56 232 214 / 8%); }
tbody tr.row-live td { background: rgb(56 232 214 / 10%); }
.table-wrap td.num, .plan-status, .table-wrap .map-ver, .table-wrap .xp-sub, .table-wrap th {color:#bdcadb;}
.table-wrap td .btn {margin-left:5px;}
.sp-front, .sp-front table, .sp-front td {color:#e5edf7; font-variant-numeric: tabular-nums; line-height:1.55}
.sp-front .xp-sub, .sp-front th, .sp-front .seg button:not(.on) {color:#bdcadb; font-size:12px}
.sp-front input:not([type=checkbox]) {color:#e5edf7; background:#0a1019; border:1px solid #61738a; border-radius:4px; padding:5px 8px; font:inherit}
.sp-front input::placeholder {color:#b4c3d7}
.sp-front table {min-width:770px; width:100%;font-size:12px}
.sp-front td button {margin:2px 0 2px 5px}
.sp-front td:nth-child(3) {min-width:265px}
.sp-front td:last-child {width:185px}
.sp-front table tr:has(.front-good) {background:#162832}
.sp-front .front-good {color:#8ee6d5}
.sp-front .front-risk {color:#ffcc98}
.sp-front button:focus-visible,.sp-front input:focus-visible,.sp-front select:focus-visible {outline:2px solid #8fd7ff;outline-offset:1px}
.sp-front button:not(:disabled):hover {border-color:#8fd7ff}
.sp-front button:disabled {cursor:not-allowed;opacity:.6}
.sp-front summary {cursor:pointer;color:#b2d7ff}
.sp-front label {display:flex;align-items:center;gap:4px}
.sp-front .ctrl-row {line-height:1.4}
.sp-front [role=status] {color:#d8eaff}
.sp-local-preview table,.sp-local-preview td,.sp-local-preview .xp-sub {color:#d0deef}
.table-wrap .phys-tag {margin-left:5px;}
.num { text-align: right; font-family: var(--mono); font-variant-numeric: tabular-nums; white-space: nowrap; }
.ctr { text-align: center; white-space: nowrap; }
.rank { font-family: var(--mono); font-weight: 800; color: var(--fg-3); width: 34px; }
.rank-1 { color: var(--gold); }
.rank-2 { color: var(--ice); }
.rank-3 { color: #93c5fd; }
.map-name { font-size: 12.5px; font-weight: 650; line-height: 1.35; color: var(--fg-1); max-width: 360px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.map-ver { margin-top: 2px; font-size: 11px; color: var(--fg-3); max-width: 360px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-variant-numeric: tabular-nums; }
.xp-main { font-family: var(--mono); font-size: 13.5px; font-weight: 750; color: var(--gold); font-variant-numeric: tabular-nums; }
.pp-main { font-family: var(--mono); font-size: 13.5px; font-weight: 750; color: var(--ice); font-variant-numeric: tabular-nums; }
.mint-main { font-family: var(--mono); font-size: 13.5px; font-weight: 750; color: var(--mint); font-variant-numeric: tabular-nums; }
.xp-sub { font-size: 11px; color: var(--fg-3); font-variant-numeric: tabular-nums; }

.tag-mb { display: inline-flex; align-items: center; gap: 4px; padding: 1.5px 7px; border-radius: 4px; font-size: 10.5px; font-weight: 600; white-space: nowrap; }
.mb-immune { background: var(--cyan-soft); color: #93c5fd; border: 1px solid rgb(76 139 245 / 35%); }
.mb-fresh { background: var(--mint-soft); color: #6ee7b7; border: 1px solid rgb(44 212 164 / 35%); }
.mb-warm { background: var(--gold-soft); color: #fcd34d; border: 1px solid rgb(245 165 36 / 35%); }
.mb-hot { background: rgb(242 85 75 / 14%); color: #fca5a5; border: 1px solid rgb(242 85 75 / 35%); }
.cliff { display: inline-block; margin-left: 5px; font-size: 10px; padding: 0 5px; border-radius: 3px; background: var(--gold-soft); color: var(--gold); }
.outdated { display: inline-block; margin-left: 5px; font-size: 10px; padding: 0 5px; border-radius: 3px; background: rgb(242 85 75 / 15%); color: #fca5a5; }

.mini-meter { width: 56px; height: 3.5px; border-radius: 999px; background: rgb(255 255 255 / 8%); overflow: hidden; margin-left: auto; margin-top: 3px; }
.mini-fill { height: 100%; border-radius: 999px; }

.io-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; padding: 14px 18px; overflow: auto; flex: 1; }
.io-pane, .gene-card, .settings-card, .svg-card {
	background: var(--bg-rail); border: 1px solid var(--line); border-radius: 8px; overflow: hidden;
}
.io-pane { padding: 13px 14px; display: flex; flex-direction: column; gap: 10px; align-self: start; }
.io-title { font-size: 12.5px; font-weight: 700; color: var(--fg-1); display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.gene-card-head, .settings-card-head {
	padding: 9px 14px; background: rgb(255 255 255 / 2%); border-bottom: 1px solid var(--line);
	display: flex; align-items: center; justify-content: space-between; gap: 10px;
}
.gene-card-title, .settings-card-title { font-size: 12px; font-weight: 700; color: var(--fg-1); display: inline-flex; align-items: center; gap: 7px; }
.gene-card-sub, .settings-card-sub { font-size: 11px; color: var(--fg-3); }

.empty { padding: 48px 24px; text-align: center; color: var(--fg-3); display: flex; flex-direction: column; align-items: center; gap: 8px; max-width: 440px; margin: 0 auto; }
.empty-title { font-size: 13.5px; font-weight: 700; color: var(--fg-2); }
.empty-desc { font-size: 12px; line-height: 1.55; color: var(--fg-3); }

/* Floating Edge Launcher with 7-Key Signature */
.launcher {
	position: fixed; pointer-events: auto; z-index: 50020;
	height: 30px; padding: 0 11px; font-size: 12px; font-weight: 700; color: var(--fg-1);
	background: rgb(12 16 24 / 95%);
	border: 1px solid var(--line-strong);
	box-shadow: 0 10px 28px rgb(0 0 0 / 70%);
	backdrop-filter: blur(8px);
	display: inline-flex; align-items: center; gap: 8px;
	cursor: grab; user-select: none; touch-action: none; white-space: nowrap;
	font-family: var(--mono); font-variant-numeric: tabular-nums;
	transition: transform 0.22s cubic-bezier(0.2, 0.9, 0.3, 1.08), opacity 0.18s ease, border-color 0.15s ease;
}
.launcher.side-left {
	left: 0; border-left: none; border-radius: 0 6px 6px 0;
	flex-direction: row-reverse; transform: translateX(calc(-100% + 34px)); opacity: 0.88;
}
.launcher.side-right {
	right: 0; border-right: none; border-radius: 6px 0 0 6px;
	flex-direction: row; transform: translateX(calc(100% - 34px)); opacity: 0.88;
}
.launcher.side-left:hover, .launcher.side-right:hover, .launcher.expanded, .launcher.dragging {
	transform: translateX(0); opacity: 1; border-color: var(--ice-line); color: #fff;
}
.launcher.dragging { cursor: grabbing; transition: none; }
.launcher-time { font-size: 12.5px; font-weight: 800; color: var(--ice); }
.launcher-sep { width: 3px; height: 3px; border-radius: 999px; background: var(--line-strong); }
.launcher-sub { font-size: 11px; font-weight: 700; color: var(--fg-2); }
.sentinel-dot { width: 7px; height: 7px; border-radius: 999px; background: var(--gold); box-shadow: 0 0 8px var(--gold); flex-shrink: 0; }

/* Toasts, Guide & Settings */
.offline-toast {
	position: absolute; z-index: 30; pointer-events: auto;
	width: min(380px, 92vw); padding: 14px 16px;
	background: rgb(14 19 28 / 97%); border: 1px solid var(--line-strong); border-left: 3px solid var(--ice);
	border-radius: 8px; box-shadow: 0 22px 54px rgb(0 0 0 / 82%); backdrop-filter: blur(10px);
}
.offline-toast.pos-top-right { top: 18px; right: 18px; }
.offline-toast.pos-center { top: 50%; left: 50%; transform: translate(-50%, -50%); width: min(430px, 92vw); }
.toast-head { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
.toast-title { font-size: 13.5px; font-weight: 700; color: #fff; }
.toast-hero { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; padding: 9px 12px; margin: 7px 0 9px; border-radius: 6px; background: var(--bg-canvas); border: 1px solid var(--line); }
.toast-xp { font-family: var(--mono); font-size: 20px; font-weight: 800; color: var(--gold); }
.toast-sub { font-size: 11.5px; color: var(--fg-2); }
.toast-skills { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 9px; }
.toast-actions { display: flex; align-items: center; justify-content: flex-end; gap: 7px; }
.sentinel-toast-badge-danger { background: rgb(242 85 75 / 18%); border-color: rgb(242 85 75 / 45%); color: #fca5a5; }
.sentinel-toast-badge-warn { background: var(--gold-soft); border-color: rgb(245 165 36 / 45%); color: var(--gold); }
.sentinel-toast-badge-ok { background: var(--mint-soft); border-color: rgb(44 212 164 / 45%); color: var(--mint); }

.guide-overlay { position: absolute; inset: 0; z-index: 40; display: flex; align-items: center; justify-content: center; background: rgb(4 6 10 / 78%); backdrop-filter: blur(5px); pointer-events: auto; }
.guide-modal { width: min(720px, 92vw); max-height: 84vh; display: flex; flex-direction: column; overflow: hidden; background: var(--bg-rail); border: 1px solid var(--line-strong); border-radius: 10px; box-shadow: 0 28px 72px rgb(0 0 0 / 85%); }
.guide-head { padding: 12px 16px; border-bottom: 1px solid var(--line); display: flex; align-items: center; gap: 9px; }
.guide-body { overflow: auto; padding: 14px 16px; display: flex; flex-direction: column; gap: 12px; }
.guide-steps { background: var(--bg-canvas); border: 1px solid var(--ice-line); border-radius: 8px; padding: 10px 13px; display: flex; flex-direction: column; gap: 5px; font-size: 11.5px; color: var(--fg-2); }
.guide-steps b { color: var(--ice); font-size: 12px; }
.guide-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 9px; }
.guide-item { background: var(--bg-elev); border: 1px solid var(--line); border-radius: 7px; padding: 10px 12px; display: flex; flex-direction: column; gap: 4px; }
.guide-item b { font-size: 12px; color: var(--fg-1); }
.guide-item span { font-size: 11.5px; color: var(--fg-3); line-height: 1.45; }

.chart-wrap, .settings-page { padding: 14px 18px 20px; display: flex; flex-direction: column; gap: 12px; overflow-y: auto; flex: 1; min-height: 0; }
.kpi-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.kpi-box { background: var(--bg-rail); border: 1px solid var(--line); border-radius: 7px; padding: 10px 12px; display: flex; flex-direction: column; gap: 3px; }
.kpi-k { font-size: 10.5px; color: var(--fg-3); }
.kpi-v { font-family: var(--mono); font-size: 17px; font-weight: 800; color: var(--fg-1); }
.kpi-v.rose { color: var(--ice); }
.kpi-v.mint { color: var(--mint); }
.kpi-v.gold { color: var(--gold); }
.svg-card { padding: 10px 14px 12px; display: flex; flex-direction: column; gap: 8px; }
.svg-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.svg-title { font-size: 12px; font-weight: 700; color: var(--fg-1); display: inline-flex; align-items: center; gap: 6px; }
.svg-readout { font-family: var(--mono); font-size: 11px; color: var(--fg-2); background: var(--bg-canvas); border: 1px solid var(--line); border-radius: 5px; padding: 3px 9px; }
.svg-canvas { width: 100%; height: 172px; display: block; overflow: visible; }

.settings-toast { padding: 7px 12px; border-radius: 6px; font-size: 11.5px; font-weight: 600; background: var(--mint-soft); border: 1px solid rgb(44 212 164 / 35%); color: #6ee7b7; display: flex; align-items: center; gap: 7px; }
.settings-banner { padding: 10px 14px; border-radius: 8px; background: var(--bg-rail); border: 1px solid var(--ice-line); display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.settings-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; align-items: start; }
.settings-card-body { padding: 10px 14px 12px; display: flex; flex-direction: column; gap: 10px; }
.setting-item { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-bottom: 8px; border-bottom: 1px solid rgb(180 208 240 / 5%); }
.setting-item:last-child { padding-bottom: 0; border-bottom: none; }
.setting-info { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.setting-title { font-size: 12px; font-weight: 600; color: var(--fg-1); }
.setting-desc { font-size: 11px; color: var(--fg-3); line-height: 1.4; }
.switch-btn { min-width: 54px; padding: 3px 10px; border-radius: 4px; font-size: 11px; font-weight: 700; border: 1px solid var(--line-strong); background: var(--bg-ctrl); color: var(--fg-3); }
.switch-btn.on { background: var(--ice-soft); border-color: var(--ice-line); color: var(--ice); }
.cfg-import-box { display: flex; flex-direction: column; gap: 7px; padding: 9px 10px; border-radius: 6px; background: var(--bg-canvas); border: 1px solid var(--line-strong); }

@media (max-width: 920px) {
	.c7-split, .c7-astro-layout, .io-grid, .guide-grid, .settings-grid { grid-template-columns: 1fr; }
	.c7-side { border-left: none; border-top: 1px solid var(--line); }
	.c7-sk-cards { grid-template-columns: 1fr; }
	.c7-char-tag { display: none; }
}
`;

// ─── React UI & Unified Geometric SVG Icons ─────────────────────────────────
let React;
const h = (type, props, ...kids) => React.createElement(type, props, ...kids);
const grabFocus = (e) => e.currentTarget.focus({ preventScroll: true });

function Brand7Key() {
	return h("span", { className: "k7-logo", "aria-hidden": "true" }, [1, 2, 3, 4, 5, 6, 7].map((n) => h("span", { key: n, className: `k7-bar b${n}` })));
}

function Icon({ name, size = 14 }) {
	const p = {
		viewBox: "0 0 16 16", width: size, height: size,
		fill: "none", stroke: "currentColor", strokeWidth: 1.6,
		strokeLinecap: "round", strokeLinejoin: "round", className: "ico",
	};
	if (name === "planner") return h("svg", p, h("path", { d: "M2.5 4.5h11M2.5 8h7.5M2.5 11.5h5" }), h("circle", { cx: 12.5, cy: 10.5, r: 2.2 }), h("path", { d: "M12.5 9.3v1.3l.9.6" }));
	if (name === "passcheck") return h("svg", p, h("path", { d: "M8 2L3 4.2v3.6c0 3.2 2.1 5.4 5 6.2 2.9-.8 5-3 5-6.2V4.2L8 2z" }), h("path", { d: "M5.8 8.1l1.5 1.5 3-3.1" }));
	if (name === "share") return h("svg", p, h("rect", { x: 2.5, y: 3, width: 11, height: 10, rx: 1.8 }), h("path", { d: "M5.5 6.5h5M5.5 9.5h3" }));
	if (name === "top10") return h("svg", p, h("path", { d: "M3 13V8.5M8 13V3.5M13 13V6" }));
	if (name === "skills") return h("svg", p, h("path", { d: "M4.5 2.5c0 3 7 3.5 7 5.5s-7 2.5-7 5.5" }), h("path", { d: "M11.5 2.5c0 3-7 3.5-7 5.5s7 2.5 7 5.5" }), h("path", { d: "M5.5 5h5M5.5 11h5" }));
	if (name === "bppush") return h("svg", p, h("path", { d: "M2.5 11.5l3.5-3.5 2.5 2.2 5-5.2" }), h("path", { d: "M10 5h3.5v3.5" }));
	if (name === "newmaps") return h("svg", p, h("circle", { cx: 8, cy: 8, r: 5.5 }), h("circle", { cx: 8, cy: 8, r: 2 }), h("path", { d: "M8 2.5V1.5M13.5 8h1M8 14.5v-1M1.5 8h1" }));
	if (name === "offline") return h("svg", p, h("path", { d: "M12.5 10.3A5.2 5.2 0 0 1 5.7 3.5a5.3 5.3 0 1 0 6.8 6.8z" }));
	if (name === "refresh") return h("svg", p, h("path", { d: "M13.2 8a5.2 5.2 0 1 1-1.4-3.6" }), h("path", { d: "M13.2 2.6v2.6h-2.6" }));
	if (name === "gear") return h("svg", p, h("circle", { cx: 8, cy: 8, r: 2.3 }), h("path", { d: "M8 2v1.4M8 12.6V14M2 8h1.4M12.6 8H14M3.8 3.8l1 1M11.2 11.2l1 1M12.2 3.8l-1 1M4.8 11.2l-1 1" }));
	if (name === "help") return h("svg", p, h("circle", { cx: 8, cy: 8, r: 5.8 }), h("path", { d: "M6.5 6.3a1.6 1.6 0 0 1 3 .6c0 1.1-1.5 1.4-1.5 2.4" }), h("circle", { cx: 8, cy: 11.6, r: 0.5, fill: "currentColor" }));
	if (name === "close") return h("svg", p, h("path", { d: "M4 4l8 8M12 4l-8 8" }));
	if (name === "download") return h("svg", p, h("path", { d: "M8 2.5v7.5M5.2 7.5L8 10.3l2.8-2.8M3 13h10" }));
	if (name === "hud") return h("svg", p, h("rect", { x: 2, y: 2.5, width: 12, height: 11, rx: 1.8 }), h("path", { d: "M9.5 2.5v11M2 6.5h7.5" }));
	return null;
}

// Lazily memoized Planner table body (avoids top-level React access in headless Node tests)
let _PlannerStreamTbody = null;
function getPlannerStreamTbody() {
	if (_PlannerStreamTbody) return _PlannerStreamTbody;
	const Raw = function PlannerStreamTbody({ rows, viewSrc, selIdx, onSelectRow }) {
		return h(
			"tbody",
			null,
			rows.map((r) => {
				const pPct = r.ev?.passRatePct;
				const pColor = pPct == null ? "var(--fg-3)" : pPct >= 88 ? "var(--mint)" : pPct >= 65 ? "var(--gold)" : "var(--danger)";
				return h(
					"tr",
					{
						key: `${r.idx}-${r.bid}-${r.rate}`,
						className: selIdx === r.idx ? "row-sel" : (r.ev?.isLive ? "row-live" : undefined),
						style: { cursor: "pointer" },
						onClick: () => onSelectRow((prev) => (prev === r.idx ? null : r.idx)),
					},
					h("td", { className: "ctr rank" }, r.idx + 1),
					h(
						"td",
						null,
						h("div", { className: "map-name", title: r.title }, r.title),
						h("div", { className: "map-ver" }, `${r.version || `ID:${r.bid}`} · ${r.skill}`),
					),
					h("td", { className: "ctr" }, h("span", { className: "pill" }, `${r.rate.toFixed(2)}x ${r.mods || "NM"}${r.repeat > 1 ? ` ×${r.repeat}` : ""}`)),
					viewSrc === "plan"
						? h(
								"td",
								{ className: "num" },
								h("div", { className: "xp-main" }, r.expXp > 0 ? `+${fmtXP(r.expXp)}` : "控温"),
								h("div", { className: "xp-sub" }, `${Math.round((r.simBar ?? 0.5) * 100)}% · 留${Math.round((r.decay ?? 1) * 100)}%`),
						  )
						: h(
								"td",
								{ className: "num" },
								h("div", { className: "xp-main" }, r.ev?.predAcc != null ? `${r.ev.predAcc.toFixed(1)}%` : "-"),
								h("div", { className: "xp-sub" }, r.ev?.verdict || "-"),
						  ),
					h(
						"td",
						{ className: "num" },
						h("div", { style: { color: pColor, fontWeight: 800 } }, pPct != null ? `${pPct}/100` : "-"),
						pPct != null && h("div", { className: "mini-meter" }, h("div", { className: "mini-fill", style: { width: `${clamp(pPct, 5, 100)}%`, background: pColor } })),
					),
				);
			}),
		);
	};
	_PlannerStreamTbody = typeof React?.memo === "function" ? React.memo(Raw) : Raw;
	return _PlannerStreamTbody;
}

const EMPTY_PLAN_VIEW = {
	entries: [], expectedBySkill: {}, targetSkills: [], totalSec: 0, explored: 0, exploredSec: 0,
	sensitivity: [null, null], projectedSpeed: null, totalRuns: 0, mapCount: 0, peakRatio: 0,
	coldRuns: 0, hotRuns: 0, startBar: 0.5, endBar: 0.5, minBar: 0.5, maxBar: 0.5, startMin: 0, endMin: 0,
	peakRange: [0, 0], focusHoldSec: 0, hasWarmers: false, hasCoolers: false, paddedImmuneSec: 0,
	paddedImmuneRuns: 0, c24TrimmedMaps: 0, delay: 3, steps: 0, live: false, locked: 0, adjusted: 0,
	learned: 0, loopTrimmed: 0, exitSec: null, entered: false, short: false, missing: [],
};
const EMPTY_EVAL_VIEW = {
	rows: [], counts: { pass: 0, risk: 0, fluke: 0, fail: 0, unknown: 0 }, avgPredAcc: null, thermalTrace: null,
};

function PlannerTab({ data, onProfileSynced, refreshCfg, chartVersion, focusSkillReq, onClearFocusSkill, autopilotSubReq, onClearAutopilotSub, onPlaylistsChanged, onNotifyAction }) {
	const defaultTargets = ["focus", "sv", "memory", "accuracy"];
	const [targets, setTargets] = React.useState(() => defaultTargets.filter((s) => data.skills.includes(s)));
	const initHours = [4, 8, 12, 24].includes(Number(refreshCfg?.defaultPlanHours)) ? Number(refreshCfg.defaultPlanHours) : 12;
	const [hours, setHours] = React.useState(initHours);
	const [keepPeak, setKeepPeak] = React.useState(refreshCfg?.defaultKeepPeak !== false);
	const [planMode, setPlanMode] = React.useState(refreshCfg?.defaultPlanMode === "balanced" ? "balanced" : "aggressive");
	const [mbPausePct, setMbPausePct] = React.useState([25, 35, 50, 65].includes(Number(refreshCfg?.defaultMbPausePct)) ? Number(refreshCfg.defaultMbPausePct) : 50);
	const [mbResumePct, setMbResumePct] = React.useState([75, 85, 95, 100].includes(Number(refreshCfg?.defaultMbResumePct)) ? Number(refreshCfg.defaultMbResumePct) : 85);
	const [minMaps, setMinMaps] = React.useState(10);
	const [maxNonImm, setMaxNonImm] = React.useState([3, 6, 8].includes(Number(refreshCfg?.defaultMaxNonImm)) ? Number(refreshCfg.defaultMaxNonImm) : 6);
	const [maxImm, setMaxImm] = React.useState([5, 10, 15, 20].includes(Number(refreshCfg?.defaultMaxImm)) ? Number(refreshCfg.defaultMaxImm) : 10);
	const [showMore, setShowMore] = React.useState(false);
	const [plName, setPlName] = React.useState(`[SkillPilot] ${initHours}h Peak Optimal`);
	const [saving, setSaving] = React.useState(false);
	const [note, setNote] = React.useState(null);
	const [lastBackupCode, setLastBackupCode] = React.useState("");
	const [copied, setCopied] = React.useState(false);
	const [viewSrc, setViewSrc] = React.useState("plan"); // plan | check
	const [checkPlId, setCheckPlId] = React.useState("__live_queue__");
	const [selIdx, setSelIdx] = React.useState(null);
	const [showAllRows, setShowAllRows] = React.useState(false);
	const [chartVer, setChartVer] = React.useState(0);
	const [wdVer, setWdVer] = React.useState(0);
	const watchdog = React.useMemo(() => evaluatePlaylistWatchdog(data), [data, wdVer]);
	React.useEffect(() => { setShowAllRows(false); setSelIdx(null); }, [viewSrc, hours, targets.join(",")]);

	React.useEffect(() => {
		if (autopilotSubReq?.sub === "check" || autopilotSubReq?.sub === "plan") {
			setViewSrc(autopilotSubReq.sub);
			setSelIdx(null);
			onClearAutopilotSub?.();
		}
	}, [autopilotSubReq?.ts]);

	React.useEffect(() => {
		if (focusSkillReq?.skill && data.skills.includes(focusSkillReq.skill)) {
			const sk = focusSkillReq.skill;
			setTargets([sk]);
			setViewSrc("plan");
			setPlName(`[SkillPilot] ${SKILL_SHORT[sk]?.[0] || sk} Rush`);
			onClearFocusSkill?.();
		}
	}, [focusSkillReq?.ts]);

	const dynamicWeakSkills = React.useMemo(() => spComputeWeakSkillPreset(data), [data]);
	const rateBounds = React.useMemo(() => spUnlockedRateBounds(data), [data]);
	const [watch,setWatch]=React.useState(false);
	const [explore,setExplore]=React.useState(false);
	const delay=Number(data?.delaySec ?? queueDelay());
	const nativeGapSec=watch?Math.max(5,delay):data.timing?.gap??delay;
	const [review,setReview]=React.useState(null);
	const reviewed=d=>review?.signature===reviewSignature(d)?review.filters:null;
	React.useEffect(()=>{if(review&&!reviewed(data))setReview(null)},[data,review]);
	const makePlanConfig=d=>({localReview:reviewed(d),targetSkills:targets,hours,keepPeakWarmup:keepPeak,
		planMode,mbPausePct,mbResumePct,
		minUniqueMaps:minMaps,maxPerMapNonImmune:maxNonImm,maxPerMapImmune:maxImm,useMedian:true,
		gapSec:watch?Math.max(5,d.delaySec??delay):d.timing?.gap??d.delaySec??delay,explore});
	const makePlan=d=>buildOptimalSchedule(d,makePlanConfig(d));
	const [planState, setPlanState] = React.useState({ plan: EMPTY_PLAN_VIEW, busy: true });
	React.useEffect(() => {
		let alive = true;
		setPlanState((prev) => ({ ...prev, busy: true }));
		const cfg = makePlanConfig(data);
		runSliced(scheduleSteps(data, cfg), () => alive, 6)
			.then((res) => { if (alive && res) setPlanState({ plan: res, busy: false }); })
			.catch(() => { if (alive) setPlanState((prev) => ({ ...prev, busy: false })); });
		return () => { alive = false; };
	}, [data, targets, hours, keepPeak, planMode, mbPausePct, mbResumePct, minMaps, maxNonImm, maxImm, nativeGapSec, explore, chartVer, chartVersion, review]);
	const plan = planState.plan;
	const planBusy = planState.busy;
	const freshPlan=async()=>{
		const updated=await analyzeDatabase(currentHost,null,{forceProfile:true});
		if(updated.characterId!==data.characterId)throw Error("当前角色已切换，请刷新。");
		if(review && !reviewed(updated)){
			setReview(null);if(updated.liveProfile)onProfileSynced?.(updated.liveProfile,updated);
			throw Error("等级或热身已变化，旧筛选已取消，请按当前实力重新模拟。");
		}
		const next=makePlan(updated);
		const issue=planWriteIssue(next,keepPeak,targets);
		if(issue)throw Error(issue);
		if(updated.liveProfile)onProfileSynced?.(updated.liveProfile,updated);
		return {updated,next};
	};
	
	const liveQueue = React.useMemo(() => readLiveQueueReadOnly(data?.ruleset), [data?.ruleset, data?.updatedAt]);
	const savedAndLiveList = React.useMemo(() => {
		const base = data?.nativePlaylists || [];
		if (liveQueue?.entries?.length) {
			return [{ id: "__live_queue__", name: `实时队列 (${liveQueue.loopMode})`, entries: liveQueue.entries }, ...base];
		}
		return base;
	}, [data?.nativePlaylists, liveQueue]);

	const targetPlaylistForEval = React.useMemo(() => {
		if (viewSrc === "plan") return { id: "__plan__", name: plName, entries: plan.entries };
		return savedAndLiveList.find((p) => String(p.id) === String(checkPlId)) || savedAndLiveList[0] || { id: "__empty__", name: "", entries: [] };
	}, [viewSrc, plName, plan.entries, savedAndLiveList, checkPlId]);

	const targetEntriesSig = React.useMemo(() => {
		const list = targetPlaylistForEval?.entries || [];
		return `${targetPlaylistForEval?.id || ""}|${list.length}|${list[0]?.bid || 0}|${list.at(-1)?.bid || 0}`;
	}, [targetPlaylistForEval]);

	React.useEffect(() => {
		const list = targetPlaylistForEval?.entries || [];
		if (!list.length) return;
		const seenMiss = new Set();
		const missing = [];
		for (const e of list) {
			const id = Number(e.bid);
			if (id && !seenMiss.has(id) && !chartCache.get(id)?.tails) {
				seenMiss.add(id);
				missing.push(id);
				if (missing.length >= 40) break;
			}
		}
		if (!missing.length) return;
		let alive = true;
		ensureChartsLoaded(missing).then((n) => {
			if (alive && n > 0) setChartVer((v) => v + 1);
		}).catch(() => {});
		return () => { alive = false; };
	}, [targetEntriesSig]);

	const passThermalCtx = React.useMemo(() => {
		const shape = data?.warmProfile?.shape || spWarmShape(Number(data?.skillDetails?.stamina?.upgrades || 0), data?.warmProfile?.warmGenes || {});
		const startMin = data?.warmup?.live && Number.isFinite(data?.warmup?.minutes) ? Number(data.warmup.minutes) : shape.minutesAtBar(0.5);
		const physKeys = SP_PHYSICAL_SKILLS.mania7k;
		const physLvs = physKeys.map((k) => Number(data?.skillDetails?.[k]?.level || 0)).filter((v) => v > 0);
		const avgPhysLv = physLvs.length ? physLvs.reduce((a, b) => a + b, 0) / physLvs.length : 100;
		const focusEffLv = spGetFocusEffLevel("mania7k", data?.skillDetails);
		return {
			ruleset: "mania7k", shape, warmGenes: data?.warmProfile?.warmGenes || {}, startMin,
			safeSr: data?.passStats?.safeSr || 0, xpPace: data?.xpPace || null, avgPhysLv,
			focusDrift: focusEffLv != null ? spFocusDriftModel(focusEffLv) : null,
			rateBounds,delay:nativeGapSec,
		};
	}, [data, rateBounds,nativeGapSec]);

	const [evalState, setEvalState] = React.useState({ res: EMPTY_EVAL_VIEW, sig: "", busy: false });
	React.useEffect(() => {
		let alive = true;
		const sig = targetEntriesSig;
		setEvalState((prev) => ({ ...prev, busy: true }));
		runSliced(evaluationSteps(targetPlaylistForEval, data?.passStats, data?.livePred, passThermalCtx), () => alive, 6)
			.then((res) => { if (alive && res) setEvalState({ res, sig, busy: false }); })
			.catch(() => { if (alive) setEvalState((prev) => ({ ...prev, busy: false })); });
		return () => { alive = false; };
	}, [targetPlaylistForEval, targetEntriesSig, data?.passStats, data?.livePred, passThermalCtx, chartVer, chartVersion]);
	const evalRes = evalState.res;
	const evalMatches = evalState.sig === targetEntriesSig;
	const evalBusy = evalState.busy;

	const livePl = React.useMemo(() => resolveLiveHotTarget(data), [data?.nativePlaylists, data?.activePlaylistId, data?.activePlaylistSource]);
	const [targetPlId, setTargetPlId] = React.useState(() => (livePl ? String(livePl.id) : ""));

	React.useEffect(() => {
		if (livePl) {
			setTargetPlId(String(livePl.id));
		} else {
			setTargetPlId((prev) => {
				if (!prev) return "";
				const exists = (data?.nativePlaylists || []).some((p) => String(p.id) === String(prev));
				return exists ? prev : "";
			});
		}
	}, [livePl?.id, data?.nativePlaylists]);

	const selectedPl = React.useMemo(() => {
		if (!targetPlId) return null;
		return (data?.nativePlaylists || []).find((p) => String(p.id) === String(targetPlId)) || null;
	}, [data?.nativePlaylists, targetPlId]);
	const isTargetLive = Boolean(livePl && selectedPl && selectedPl.id === livePl.id);

	const doOverwriteActive = async () => {
		if (!plan.entries.length) return;
		if (!selectedPl) {
			await doSaveNew();
			return;
		}
		setSaving(true);
		setNote(null);
		try {
			const {updated,next}=await freshPlan();
			const res = await overwritePlaylistById({
				playlistId: selectedPl.id,
				entries: next.entries,
				characterId: data.characterId,
				ruleset: data.ruleset,
				backupReason: `Peak ${hours}h 覆盖备份`,
			});
			const bCode = res.backupRec?.code || "";
			if (bCode) { setLastBackupCode(bCode); setCopied(false); }
			setNote({
				ok: true,
				text: isTargetLive
					? `已热覆盖当前「${res.name}」(${res.count}条)· 约 2 秒后点底部播放条 ↻ 即刻生效`
					: `已覆盖选定歌单「${res.name}」(${res.count}条)· 切换至该歌单或重启后生效`,
			});
			if(!notePlaylist(updated,next.entries,next.delay,false,next,selectedPl.id))setNote({ok:false,text:"已写入歌单，但本地空间不足，无法记录探索冷却。"});
			setWdVer((v) => v + 1);
			onPlaylistsChanged?.();
		} catch (e) {
			setNote({ ok: false, text: e instanceof Error ? e.message : String(e) });
		} finally {
			setSaving(false);
		}
	};

	const doSaveNew = async () => {
		if (!plan.entries.length) return;
		setSaving(true);
		setNote(null);
		try {
			const {updated,next}=await freshPlan();
			const res = await saveNativePlaylist({
				name: plName, entries: next.entries, characterId: data.characterId, ruleset: data.ruleset, overwrite: false,
			});
			setNote({ ok: true, text: `已新建「${res.name}」· 重启游戏后在 By Playlist 加载` });
			onNotifyAction?.({ title: `已新建「${res.name}」`, body: `共 ${res.count} 条排布已落盘，重启游戏生效。`, backupCode: "" });
			if(!notePlaylist(updated,next.entries,next.delay,false,next,res.id))setNote({ok:false,text:"已写入歌单，但本地空间不足，无法记录探索冷却。"});
			setWdVer((v) => v + 1);
			onPlaylistsChanged?.();
		} catch (e) {
			setNote({ ok: false, text: e instanceof Error ? e.message : String(e) });
		} finally {
			setSaving(false);
		}
	};

	const doCopyCode = async () => {
		if (!plan.entries.length) return;
		const codeStr = encodePlaylistCode({ name: (plName || "").trim() || `[SkillPilot] ${hours}h Peak`, ruleset: data.ruleset, entries: plan.entries });
		setLastBackupCode(codeStr);
		const ok = await copyText(codeStr);
		setCopied(ok);
		setNote({ ok: true, text: ok ? "已复制 SPPL1 分享码" : "已生成分享码" });
	};

	const wavePts = React.useMemo(() => {
		if (viewSrc === "plan") {
			if (!plan.entries.length) return [];
			return [{ bar: plan.startBar ?? 0.5 }, ...plan.entries.map((e) => ({ bar: clamp(e.simBar ?? 0.5, 0.02, 0.98) }))];
		}
		const tr = evalRes.thermalTrace;
		if (tr?.perEntry?.length) {
			return [{ bar: clamp(tr.startBar ?? 0.5, 0.02, 0.98) }, ...tr.perEntry.map((p) => ({ bar: clamp(p.endBar ?? 0.5, 0.02, 0.98) }))];
		}
		return [{ bar: tr?.startBar ?? 0.5 }, { bar: tr?.endBar ?? 0.5 }];
	}, [viewSrc, plan, evalRes]);

	const knownCnt = evalRes.counts.pass + evalRes.counts.risk + evalRes.counts.fluke + evalRes.counts.fail;
	const passPct = knownCnt ? Math.round((evalRes.counts.pass / Math.max(1,evalRes.rows.length)) * 100) : 0;
	const totalPrimaryXp = targets.reduce((s, sk) => s + Number(plan.expectedBySkill?.[sk] || 0), 0);
	const inspectedRow = selIdx != null && evalMatches ? (evalRes.rows[selIdx] || null) : null;
	const inspectedPlanEntry = selIdx != null && viewSrc === "plan" ? (plan.entries[selIdx] || null) : null;

	const renderWaveSvg = () => {
		const W = 680, H = 54;
		const yOf = (b) => Math.round((1 - clamp(b, 0, 1)) * (H - 8) + 4);
		const y60 = yOf(0.60), y57 = yOf(0.57), y43 = yOf(0.43), y40 = yOf(0.40);
		if (wavePts.length < 2) {
			return h("svg", { viewBox: `0 0 ${W} ${H}`, className: "c7-wave-svg", preserveAspectRatio: "none" },
				h("rect", { x: 0, y: y60, width: W, height: Math.max(4, y40 - y60), fill: "rgba(245, 165, 36, 0.08)" }),
				h("rect", { x: 0, y: y57, width: W, height: Math.max(4, y43 - y57), fill: "rgba(56, 232, 214, 0.10)" }),
			);
		}
		const dPath = wavePts.map((p, idx) => {
			const x = ((idx / (wavePts.length - 1)) * W).toFixed(1);
			const y = yOf(p.bar).toFixed(1);
			return `${idx === 0 ? "M" : "L"}${x},${y}`;
		}).join(" ");
		const endPt = wavePts[wavePts.length - 1];
		return h(
			"svg",
			{ viewBox: `0 0 ${W} ${H}`, className: "c7-wave-svg", preserveAspectRatio: "none" },
			h("rect", { x: 0, y: y60, width: W, height: Math.max(4, y40 - y60), fill: "rgba(245, 165, 36, 0.08)" }),
			h("rect", { x: 0, y: y57, width: W, height: Math.max(4, y43 - y57), fill: "rgba(56, 232, 214, 0.11)" }),
			h("line", { x1: 0, y1: y60, x2: W, y2: y60, stroke: "rgba(245, 165, 36, 0.30)", strokeDasharray: "3 3", strokeWidth: 1 }),
			h("line", { x1: 0, y1: y57, x2: W, y2: y57, stroke: "rgba(56, 232, 214, 0.36)", strokeDasharray: "2 3", strokeWidth: 0.9 }),
			h("line", { x1: 0, y1: y43, x2: W, y2: y43, stroke: "rgba(56, 232, 214, 0.36)", strokeDasharray: "2 3", strokeWidth: 0.9 }),
			h("line", { x1: 0, y1: y40, x2: W, y2: y40, stroke: "rgba(245, 165, 36, 0.26)", strokeDasharray: "3 3", strokeWidth: 1 }),
			h("path", { d: dPath, fill: "none", stroke: "#38e8d6", strokeWidth: 2, strokeLinejoin: "round", strokeLinecap: "round" }),
			h("circle", { cx: 3, cy: yOf(wavePts[0].bar), r: 3, fill: "#f5a524" }),
			h("circle", { cx: W - 3, cy: yOf(endPt.bar), r: 3, fill: "#38e8d6" }),
		);
	};

	const streamRows = viewSrc === "plan"
		? plan.entries.map((e, i) => ({
				idx: i, bid: e.bid, title: e.title, version: e.version, skill: e.explore?e.explore+" · "+e.skill:e.skill,
				rate: e.rate, mods: e.mods, repeat: e.repeat, expXp: e.expXp, simBar: e.simBar, decay: e.decay,
				ev: evalMatches ? (evalRes.rows[i] || null) : null,
		  }))
		: (evalMatches ? evalRes.rows : []).map((r, i) => ({
				idx: i, bid: r.bid, title: r.title, version: r.version, skill: r.effSr > 0 ? `★${r.effSr.toFixed(2)}` : `#${r.idx}`,
				rate: r.rate, mods: r.mods, repeat: r.repeat, expXp: 0, simBar: null, decay: null,
				ev: r,
		  }));

	return h(
		"div",
		{ className: "c7-split" },
		h(
			"div",
			{ className: "c7-main" },
			watchdog.active &&
				h(
					"div",
					{
						className: "c7-wd-banner",
						style: {
							display: "flex", alignItems: "center", gap: "10px", padding: "8px 12px", marginBottom: "8px",
							borderRadius: "8px", fontSize: "12px", lineHeight: 1.45,
							background: watchdog.severity === "danger" ? "rgba(244, 63, 94, 0.13)" : watchdog.severity === "warn" ? "rgba(245, 165, 36, 0.12)" : "rgba(56, 232, 214, 0.10)",
							border: `1px solid ${watchdog.severity === "danger" ? "rgba(244, 63, 94, 0.42)" : watchdog.severity === "warn" ? "rgba(245, 165, 36, 0.38)" : "rgba(56, 232, 214, 0.32)"}`,
						},
					},
					h("div", { style: { flex: 1, minWidth: 0 } },
						watchdog.alerts.map((a, idx) =>
							h("div", { key: `${a.kind}-${idx}`, style: { color: a.level === "danger" ? "#fda4af" : a.level === "warn" ? "#fcd34d" : "#99f6e4" } },
								`${a.level === "danger" ? "⚠️ " : a.level === "warn" ? "❄️ " : "✦ "}${a.text}`
							)
						),
					),
					plan.entries.length > 0 && (() => {
						const canDirectOverwrite = Boolean(selectedPl && (watchdog.playlistId == null || String(selectedPl.id) === String(watchdog.playlistId)));
						return h("button", {
							className: "btn btn-xs btn-primary",
							disabled: saving || planBusy,
							onClick: canDirectOverwrite ? doOverwriteActive : doSaveNew,
						},
							saving ? "重编中..." : (canDirectOverwrite ? (isTargetLive ? "⚡ 一键重编热覆盖" : "⚡ 重编覆盖") : "⚡ 重编新建")
						);
					})(),
					h("button", { className: "btn btn-xs", onClick: () => { dismissPlaylistWatchdog(data.characterId, watchdog); setWdVer((v) => v + 1); } }, "忽略"),
				),
			h(
				"div",
				{ className: "c7-wave-box" },
				h(
					"div",
					{ className: "ctrl-row" },
					h(
						"div",
						{ className: "seg" },
						h("button", { className: viewSrc === "plan" ? "on" : "", onClick: () => { setViewSrc("plan"); setSelIdx(null); } }, "智能编排"),
						h("button", { className: viewSrc === "check" ? "on" : "", onClick: () => { setViewSrc("check"); setSelIdx(null); } }, `队列体检 (${savedAndLiveList.length})`),
					),
					viewSrc === "check" &&
						h(
							"select",
							{
								value: String(targetPlaylistForEval?.id || ""),
								onMouseDown: grabFocus,
								onChange: (e) => { setCheckPlId(e.target.value); setSelIdx(null); },
							},
							savedAndLiveList.map((p) => h("option", { key: String(p.id), value: String(p.id) }, `${p.name} (${p.entries.length})`)),
						),
					h("span", { className: "spacer" }),
					h(
						"div",
						{ className: "c7-hero-kpis" },
						viewSrc === "plan" && h("div", { className: "c7-hkpi" }, h("span", { className: "c7-hkpi-v ice" }, fmtTime(plan.totalSec)), h("span", { className: "c7-hkpi-k" }, `${plan.entries.length}曲/${plan.totalRuns || 0}局`)),
						viewSrc === "plan" && h("div", { className: "c7-hkpi" }, h("span", { className: `c7-hkpi-v ${(plan.coldRuns || 0) + (plan.hotRuns || 0) > 0 ? "danger" : "gold"}` }, `${Math.round(plan.peakRatio * 100)}%`), h("span", { className: "c7-hkpi-k" }, "Peak恒温")),
						viewSrc === "plan" && totalPrimaryXp > 0 && h("div", { className: "c7-hkpi" }, h("span", { className: "c7-hkpi-v gold" }, `+${fmtXP(totalPrimaryXp)}`), h("span", { className: "c7-hkpi-k" }, "主攻XP")),
						h("div", { className: "c7-hkpi" }, h("span", { className: `c7-hkpi-v ${passPct >= 90 ? "mint" : passPct >= 70 ? "gold" : "danger"}` }, `${passPct}%`), h("span", { className: "c7-hkpi-k" }, "通过项占比")),
					),
				),
				renderWaveSvg(),
				viewSrc==="plan" && h("div",{className:"xp-sub plan-status",style:{lineHeight:1.5,whiteSpace:"normal"}},
					(planBusy || evalBusy) ? "⏳ 后台分片推演中 · " : "",
					"Speed 有效等级 "+spEffectiveLevelOf(data.skillDetails?.speed).toFixed(2)+" · "+rateRangeText(plan.steps)+" · ",
					data.personal ? "回推 "+data.personal.sync+" 局 · 现场 "+data.personal.live+" 局"+(data.personal.waiting?" · 等待同步":"") : data.personalError?"校准不可用":"历史估计",
					plan.live?"":" · 未读到起始热身",
     data.liveProfile?.cached?" · 采用本机缓存 "+new Date(data.liveProfile.fetchedAt).toLocaleString():"",
					h("span",{title:"按 Stamina Upgrades 和热身基因计算。条形图 40% 至不足 60% 为 Peak。热身效果 100% 的区间为 "+passThermalCtx.shape.curve.warm.toFixed(2)+"–"+passThermalCtx.shape.curve.peakEnd.toFixed(2)+" 疲劳分钟。"},peakCaption(data.warmProfile)),
					!watch && data.timing?" · 设定 "+delay+"s，预计总间隔 "+Number((nativeGapSec+LEAD_SEC).toFixed(1))+"s"+(data.timing.count?"（近期 "+data.timing.count+" 局）":"（估算）"):"",
					data.thermalRows?.length?" · 热身样本 "+data.thermalRows.length+" 局":"",
					data.personal?.stored===false?" · 无法保存校准":"",
					plan.totalRuns?" · 热身实测 "+plan.learned+"/"+plan.totalRuns:"",
					queueConflict(livePl,liveQueue)?" · 当前队列与已保存歌单无交集，先核对播放条 ↻":"",
					plan.short?" · 时长不足":"",
					!plan.totalRuns?" · 无可用曲目":!plan.entered?" · 未进入 Peak":plan.exitSec!=null?" · 预计 "+fmtTime(plan.exitSec)+" 后离开 Peak":" · 24h 预计进入 Peak 后未越界",
					plan.entered&&plan.exitSec==null&&plan.sensitivity.some(v=>v!=null)?" · 对负荷误差敏感":"",
					plan.exitSec!=null && hours<24 && (plan.startBar<.4||plan.startBar>=.6)?" · 恢复段会随歌单重复，可改编 24h":""),
			),
			note &&
				h(
					"div",
					{ className: `notice-strip ${note.ok ? "" : "err"}` },
					h("span", { className: note.ok ? "status-ok" : "status-err" }, note.text),
					h("span", { className: "spacer" }),
					lastBackupCode && h("button", { className: "btn btn-xs", onClick: async () => { await copyText(lastBackupCode); setCopied(true); } }, copied ? "已复制" : "备份码"),
				),
			h(
				"div",
				{ className: "table-wrap" },
				!streamRows.length
					? h("div", { className: "empty" }, h("div", { className: "empty-title" }, viewSrc === "plan" ? "在右侧点选目标技能" : "暂无可检测队列"), h("div", { className: "empty-desc" }, viewSrc === "plan" ? "选择至少 1 项已实测过的 7K 技能即可生成 40%–60% 恒温歌单。" : "请先在游戏内开启队列或保存歌单。"))
					: h(
							React.Fragment,
							null,
							h(
								"table",
								null,
								h(
									"thead",
									null,
									h(
										"tr",
										null,
										h("th", { className: "ctr" }, "#"),
										h("th", null, "谱面"),
										h("th", { className: "ctr" }, "配置"),
										h("th", { className: "num" }, viewSrc === "plan" ? "收益 / 温度" : "预计准度"),
										h("th", { className: "num" }, "生存评分"),
									),
								),
								h(getPlannerStreamTbody(), {
									rows: showAllRows ? streamRows : streamRows.slice(0, 80),
									viewSrc,
									selIdx,
									onSelectRow: setSelIdx,
								}),
							),
							streamRows.length > 80 &&
								h(
									"div",
									{ style: { display: "flex", justifyContent: "center", padding: "10px 0 6px" } },
									h(
										"button",
										{ className: "btn btn-xs", onClick: () => setShowAllRows((v) => !v) },
										showAllRows
											? `收起长列表（当前已展开全部 ${streamRows.length} 条）`
											: `展开剩余 ${streamRows.length - 80} 条（共 ${streamRows.length} 条，默认折叠以保持流畅）`,
									),
								),
						),
			),
		),
		h(
			"aside",
			{ className: "c7-side" },
			h(
				"div",
				{ className: "c7-pod" },
				h(
					"div",
					{ className: "c7-pod-head" },
					h("span", { className: "c7-pod-title" }, h("span", { className: "brand-pip" }), `7K 目标 (${targets.length})`),
					h(
						"div",
						{ style: { display: "flex", gap: "4px" } },
						h("button", { className: "btn btn-xs", onClick: () => setTargets(dynamicWeakSkills) }, "短板"),
						h("button", { className: "btn btn-xs", onClick: () => setTargets(["accuracy", "focus"].filter((s) => data.skills.includes(s))) }, "准+专"),
						h("button", { className: "btn btn-xs", onClick: () => setTargets(data.skills.filter((s) => data.immuneSet.has(s))) }, "免疫"),
						h("button", { className: "btn btn-xs", onClick: () => setTargets(targets.length === data.skills.length ? [] : [...data.skills]) }, targets.length === data.skills.length ? "清" : "全"),
					),
				),
				h(
					"div",
					{ className: "c7-key-grid" },
					data.skills.map((sk) => {
						const isOn = targets.includes(sk);
						const isImm = data.immuneSet.has(sk);
						const [en, zh] = SKILL_SHORT[sk] || [sk, ""];
						const gain = Number(plan.expectedBySkill?.[sk] || 0);
						return h(
							"button",
							{
								key: sk,
								className: `c7-key ${isOn ? "on" : ""}`,
								onClick: () => {
									setViewSrc("plan");
									setTargets((prev) => (prev.includes(sk) ? prev.filter((x) => x !== sk) : [...prev, sk]));
								},
							},
							h("span", { className: "c7-key-name" }, en, h("span", { className: "c7-key-sub" }, zh)),
							h("span", { className: "c7-key-val" }, gain > 0 ? `+${fmtXP(gain)}` : "", h("span", { className: `sdot ${isImm ? "sdot-imm" : "sdot-mb"}` })),
						);
					}),
				),
			),
			h(
				"div",
				{ className: "c7-pod" },
				h(
					"div",
					{ className: "c7-pod-head" },
					h("span", { className: "c7-pod-title" }, "时长与投放"),
					rateBounds.restricted && h("span", { className: "pill pill-risk" }, `${rateBounds.minRate.toFixed(2)}–${rateBounds.maxRate.toFixed(2)}x`),
				),
				h(
					"div",
					{ className: "ctrl-row" },
					h(
						"div",
						{ className: "seg", style: { flex: 1, display: "grid", gridTemplateColumns: "repeat(4, 1fr)" } },
						[4, 8, 12, 24].map((hr) =>
							h("button", {
								key: hr,
								style: { justifyContent: "center" },
								className: hours === hr ? "on" : "",
								onClick: () => { setViewSrc("plan"); setHours(hr); setPlName(`[SkillPilot] ${hr}h Peak Optimal`); },
							}, `${hr}h`),
						),
					),
					h("button", { className: `btn btn-xs ${keepPeak ? "btn-active" : ""}`, onClick: () => setKeepPeak((v) => !v) }, keepPeak ? "恒温" : "自由"),
				),
				h("div",{className:"ctrl-row",style:{flexWrap:"wrap",gap:"5px"}},
					h("button",{
						className:"btn btn-xs "+(planMode==="aggressive"?"btn-active":""),
						title:"激进总XP：按所选技能合计边际 XP/秒竞价，支持 1-8 局连刷与 50 局/24h 滑动窗口 Mindblock 暂停("+mbPausePct+"%)与恢复("+mbResumePct+"%)，解除固定每图次数封顶；均衡轮换：按各技能时长均衡分配并限制单图重复。",
						onClick:()=>{setViewSrc("plan");setPlanMode(m=>m==="aggressive"?"balanced":"aggressive");},
					},planMode==="aggressive"?`⚡ 激进总XP (MB≥${mbPausePct}%)`:"均衡轮换"),
					h("button",{className:"btn btn-xs "+(explore?"btn-active":""),"aria-pressed":explore,
						title:"最多 15% 局数和时长。只在 Peak 内尝试未打图或相邻倍速，候选不足时保留熟图。",
						onClick:()=>{setViewSrc("plan");setExplore(v=>!v);}},explore?"探索开 · "+plan.explored+" 局":"激进探索"),
					h("button",{className:"btn btn-xs "+(watch?"btn-active":""),onClick:()=>setWatch(v=>!v),
						title:"离线自动结算另含等待，按近期完曲间隔估计。仅改变预测，不改游戏设置。"},(watch?"观看结算 ":"离线挂机 ")+(watch?nativeGapSec:delay)+"s")),
				h(LocalPreview,{data,entries:targetPlaylistForEval?.entries||[],gap:nativeGapSec,review:reviewed(data),apply:viewSrc==="plan"?setReview:null,targets}),
    !livePl && (data?.nativePlaylists || []).length > 0 &&
					h(
						"select",
						{
							value: targetPlId,
							onChange: (e) => setTargetPlId(e.target.value),
							style: { width: "100%", fontSize: "11.5px", padding: "5px 8px" },
							title: "当前未在 By Playlist 挂机：默认新建不重名歌单，也可手动指定要覆盖的已有歌单",
						},
						h("option", { value: "" }, "未在挂机歌单 · 默认新建不重名歌单"),
						(data?.nativePlaylists || []).map((p) =>
							h("option", { key: p.id, value: String(p.id) }, `手动覆盖：${p.name} (${p.entries.length}条)`),
						),
					),
				h(
					"button",
					{
						className: "btn btn-primary",
						style: { width: "100%", justifyContent: "center", padding: "8px 12px", fontSize: "12.5px" },
						disabled: saving || planBusy || !plan.entries.length,
						onClick: doOverwriteActive,
						title: isTargetLive
							? `原位热覆盖当前活跃歌单「${selectedPl.name}」(#${selectedPl.id})，自动备份原单；约 2 秒后点底部 ↻ 热刷新`
							: selectedPl
								? `原位覆盖选定歌单「${selectedPl.name}」(#${selectedPl.id})，自动备份原单（非当前挂机队列，需切换或重启生效）`
								: "当前未检测到活跃 By Playlist 队列，点击将新建一个不重名歌单并落盘",
					},
					saving
						? "写入中..."
						: planBusy
							? "推演中..."
							: isTargetLive
								? `🟢 热覆盖「${selectedPl.name.slice(0, 14)}」`
								: selectedPl
									? `覆盖选定「${selectedPl.name.slice(0, 14)}」`
									: "＋ 新建歌单（无活跃队列）",
				),
				h(
					"div",
					{ className: "ctrl-row" },
					h("button", { className: "btn btn-xs", style: { flex: 1, justifyContent: "center" }, disabled: saving || planBusy || !plan.entries.length, onClick: doSaveNew }, "新建歌单"),
					h("button", { className: "btn btn-xs", style: { flex: 1, justifyContent: "center" }, disabled: planBusy || !plan.entries.length, onClick: doCopyCode }, "分享码"),
					h("button", { className: `btn btn-xs ${showMore ? "btn-active" : ""}`, onClick: () => setShowMore((v) => !v) }, "配额 ▾"),
				),
				showMore &&
					h(
						"div",
						{ style: { display: "flex", flexDirection: "column", gap: "6px", paddingTop: "6px", borderTop: "1px solid var(--line)" } },
						h("input", { type: "text", value: plName, onMouseDown: grabFocus, onChange: (e) => setPlName(e.target.value), placeholder: "新歌单名称" }),
						planMode === "aggressive"
							? h(
									React.Fragment,
									null,
									h(
										"div",
										{ className: "ctrl-row", style: { justifyContent: "space-between" } },
										h("span", { className: "xp-sub", title: "仅作用于受 Mindblock 影响的技能；混合神图的免疫技能不受此下限暂停" }, "MB 暂停线"),
										h("div", { className: "seg" }, [[25, "不限"], [35, "35%"], [50, "50%"], [65, "65%"]].map(([v, lbl]) => h("button", { key: v, className: mbPausePct === v ? "on" : "", onClick: () => setMbPausePct(v) }, lbl))),
									),
									h(
										"div",
										{ className: "ctrl-row", style: { justifyContent: "space-between" } },
										h("span", { className: "xp-sub", title: "暂停后需 50 局滑动窗口滑出旧局、保留率回升至该线才重新激活受影响收益" }, "MB 恢复线"),
										h("div", { className: "seg" }, [75, 85, 95, 100].map((v) => h("button", { key: v, className: mbResumePct === v ? "on" : "", onClick: () => setMbResumePct(v) }, `${v}%`))),
									),
							  )
							: h(
									React.Fragment,
									null,
									h(
										"div",
										{ className: "ctrl-row", style: { justifyContent: "space-between" } },
										h("span", { className: "xp-sub" }, "非免疫上限"),
										h("div", { className: "seg" }, [3, 6, 8].map((c) => h("button", { key: c, className: maxNonImm === c ? "on" : "", onClick: () => setMaxNonImm(c) }, `≤${c}`))),
									),
									h(
										"div",
										{ className: "ctrl-row", style: { justifyContent: "space-between" } },
										h("span", { className: "xp-sub" }, "免疫曲上限"),
										h("div", { className: "seg" }, [5, 10, 15, 20].map((c) => h("button", { key: c, className: maxImm === c ? "on" : "", onClick: () => setMaxImm(c) }, `≤${c}`))),
									),
							  ),
					),
			),
			inspectedRow
				? h(
						"div",
						{ className: "c7-pod" },
						h(
							"div",
							{ className: "c7-pod-head" },
							h("span", { className: "c7-pod-title" }, "单曲检视"),
							h("button", { className: "btn btn-xs", onClick: () => setSelIdx(null) }, "收起"),
						),
						h("div", { className: "map-name", style: { maxWidth: "100%" } }, inspectedRow.title),
						h("div", { className: "xp-sub" }, `${inspectedRow.version || `ID:${inspectedRow.bid}`} · ${inspectedRow.rate.toFixed(2)}x ${inspectedRow.mods || "NM"}`),
						h(
							"div",
							{ className: "ctrl-row", style: { justifyContent: "space-between" } },
							h("span", { className: "pill pill-pass" }, `生存评分 ${inspectedRow.passRatePct ?? "-"}/100`),
							inspectedRow.minHp != null && h("span", { className: "pill" }, `低血 ${inspectedRow.minHp}%`),
							inspectedRow.predAcc != null && h("span", { className: "pill pill-xp" }, `准 ${inspectedRow.predAcc.toFixed(1)}%`),
						),
						inspectedRow.chartSummary && h("div", { className: "xp-sub", style: { lineHeight: 1.5 } }, inspectedRow.chartSummary),
						inspectedRow.reason && h("div", { style: { fontSize: "11.5px", color: "var(--fg-2)", lineHeight: 1.45 } }, inspectedRow.reason),
						inspectedPlanEntry && h("div", { className: "xp-sub" }, `热身位移 ${inspectedPlanEntry.deltaMin >= 0 ? "+" : ""}${(inspectedPlanEntry.deltaMin || 0).toFixed(1)}m · ${inspectedPlanEntry.heatTag}`),
				  )
				: h(
						"div",
						{ className: "c7-pod" },
						h("div", { className: "c7-pod-head" }, h("span", { className: "c7-pod-title" }, "物理检视")),
						h("div", { className: "xp-sub", style: { lineHeight: 1.5 } }, "点击左侧任意谱面查看 .osu 峰值密度与血条归因。"),
				  ),
		),
	);
}

function NewMapsTab({ data, chartVersion, onPlaylistsChanged, onNotifyAction }) {
	const rawList = data?.newMaps || [];
	const [subView, setSubView] = React.useState(() => (rawList.length > 0 ? "new" : "gems"));
	const [gemSkill, setGemSkill] = React.useState("all");
	const [gemMaxPlays, setGemMaxPlays] = React.useState(0);
	const [gemMinPass, setGemMinPass] = React.useState(88);
	const [batch,setBatch]=React.useState(25);
	const [page,setPage]=React.useState(0);
	const [revision,revise]=React.useState(0);
	const prefs=React.useMemo(()=>scoutPrefs(data.characterId),[data,revision]);
	const updatePrefs=p=>{
		if(!saveScout(data.characterId,p)){onNotifyAction?.({title:"无法保存跳过记录",body:"请检查本地存储空间。"});return;}
		revise(x=>x+1);
	};
	const skip=bid=>updatePrefs({...prefs,skip:{...prefs.skip,[bid]:true}});
	const skipButton=bid=>h("button",{className:"btn btn-xs",onClick:()=>skip(bid),title:"此角色不再自动选择这张图，可恢复"},"跳过");
	React.useEffect(()=>setPage(0),[gemSkill,gemMaxPlays,gemMinPass,batch,data.characterId]);
	const [savingScout, setSavingScout] = React.useState(false);

	React.useEffect(() => {
		if (gemSkill !== "all" && !(data?.skills || []).includes(gemSkill)) setGemSkill("all");
	}, [data?.ruleset, data?.skills, gemSkill]);

	const rateBounds = React.useMemo(() => spUnlockedRateBounds(data), [data?.liveProfile?.skills?.speed, data?.skillDetails?.speed]);

	const [rejected,reject]=React.useState(null);
 const veto=rejected?.signature===reviewSignature(data)?rejected.filters:null;
 const list = React.useMemo(
		() => rawList.map((m) => {
			const meta = metaCache.get(m.bid);
			const sr = Number(meta?.sr || m.sr || 0);
			const dur=chartTimes(sampleKey(m.bid,1,""))?.dur||normalizeDurSec(meta?.dur||m.dur||150)||150;
			const lnRatio = Number(meta?.lnRatio ?? m.lnRatio ?? 0);
			const objects = Number(meta?.objects ?? m.objects ?? 0);
			const bpm = Number(meta?.bpm ?? m.bpm ?? 0);
			const rec = recommendNewMapRate({ bid: m.bid, dur, sr, lnRatio, objects, bpm }, data?.passStats, { rateBounds });
			return { ...m, sr, dur, lnRatio, objects, bpm, ...rec,eligible:rec.eligible && !!meta?.folder && meta.status!=="unranked" };
		}).filter(m=>rateBounds.known && m.eligible && !excluded(prefs,m.bid) && !veto?.get(sampleKey(m.bid,m.idealRate,""))?.avoid),
		[rawList,data?.passStats,rateBounds,chartVersion,prefs,veto],
	);

	const isGemsView = subView === "gems";
	const gemPool = React.useMemo(() => {
		if (!isGemsView || !data) return null;
		return buildUnplayedGemPool(data, 5);
	}, [isGemsView, data?.passStats, data?.playedBidCounts, data?.skillDetails, rateBounds, chartVersion,prefs]);

	const gemsRes = React.useMemo(() => {
		if (!isGemsView) return { items: [], totalUnplayed: 0, totalModeled: 0 };
		return mineUnplayedGems({
			data,
			pool: gemPool,
			targetSkill: gemSkill,
			maxPlays: gemMaxPlays,
			minPassPct: gemMinPass,
			limit: Infinity,
		});
	}, [isGemsView, data, gemPool, gemSkill, gemMaxPlays, gemMinPass]);

	const safeLine = data?.passStats?.safeSr || 0;
	const modeledCnt = list.filter((x) => x.physModeled).length;

	const activePl = React.useMemo(() => resolveLiveHotTarget(data), [data?.nativePlaylists, data?.activePlaylistId, data?.activePlaylistSource]);

	const pageCount=Math.max(1,Math.ceil(gemsRes.items.length/batch));
	const current=page%pageCount;
	const pageItems=gemsRes.items.slice(current*batch,(current+1)*batch);
 const shown=pageItems.filter(g=>!veto?.get(sampleKey(g.bid,g.idealRate,""))?.avoid);
	const writeScoutPlaylist = async (overwriteActive = false) => {
		const top = shown;
		if (!top.length || savingScout) return;
		if (overwriteActive && !activePl) return;
		setSavingScout(true);
		try {
			const skTag = gemSkill === "all" ? "全技能" : (SKILL_SHORT[gemSkill]?.[0] || gemSkill);
			const entries = top.map((g) => ({ bid: g.bid, rate: g.idealRate, mods: "", repeat: 1 }));
			if (overwriteActive) {
				const res = await overwritePlaylistById({
					playlistId: activePl.id,
					entries,
					characterId: data.characterId,
					ruleset: "mania7k",
					scoredSkills: data.skillDetails,
					backupReason: `未打宝藏 Top${top.length} (${skTag}) 覆盖前自动备份`,
				});
				onNotifyAction?.({
					title: `已热覆盖当前歌单「${res.name}」· 2秒热刷新队列`,
					body: `已将 ${res.count} 首高潜力未打宝藏谱原位覆盖到当前歌单并自动备份原单。By Playlist 挂机中约 2 秒后点底部播放条官方 ↻ 按钮即可热刷新队列！`,
					backupCode: res.backupRec?.code || "",
				});
			} else {
				const res = await saveNativePlaylist({
					name: `[SkillPilot] 未打宝藏摸底 (${skTag})`,
					entries,
					characterId: data.characterId,
					ruleset: "mania7k",
					scoredSkills: data.skillDetails,
					overwrite: false,
				});
				onNotifyAction?.({
					title: `已生成宝藏摸底歌单「${res.name}」· 重启游戏生效`,
					body: `已从本地未打曲库中精选 ${res.count} 首候选谱面（每首按建议倍速试打 1 局）。重启一次 oss!idle 后在 By Playlist 点开即可首测并录入真实 XP 榜单！`,
					backupCode: "",
				});
			}
			if(!notePlaylist(data,entries,queueDelay(),true))onNotifyAction?.({title:"歌单已写入",body:"本地存储不足，冷却未保存。"});
			setPage(0);revise(x=>x+1);
			onPlaylistsChanged?.();
		} catch (e) {
			onNotifyAction?.({
				title: "写入宝藏摸底歌单失败",
				body: e instanceof Error ? e.message : String(e),
				backupCode: "",
			});
		} finally {
			setSavingScout(false);
		}
	};

	return h(
		"div",
		{ style: { display: "flex", flexDirection: "column", flex: 1, minHeight: 0, overflow: "hidden" } },
		h(LocalPreview,{data,entries:(isGemsView?shown:list).map(g=>({...g,rate:g.idealRate,mods:"",source:g.bestSkill})),independent:true,review:veto,apply:reject}),
  h(
			"div",
			{ className: "metric-bar" },
			h(
				"div",
				{ className: "seg", style: { marginRight: "8px" } },
				[
					["new", `本轮新图雷达 (${list.length})`],
					["gems", `未打曲库宝藏挖掘${subView === "gems" ? ` (${gemsRes.items.length})` : ""}`],
				].map(([id, lbl]) => h("button", { key: id, className: subView === id ? "on" : "", onClick: () => setSubView(id) }, lbl)),
			),
			h("div", { className: "metric-item" }, h("span", { className: "metric-k" }, "历史通过参考"), h("span", { className: "metric-v v-gold" }, safeLine > 0 ? `★${safeLine.toFixed(2)}` : "待建立")),
			subView === "new"
				? h("div", { className: "metric-item" }, h("span", { className: "metric-k" }, ".osu 物理建模"), h("span", { className: "metric-v v-mint" }, `${modeledCnt}/${list.length} 首`))
				: h("div", { className: "metric-item" }, h("span", { className: "metric-k" }, "已建模未打曲库"), h("span", { className: "metric-v v-mint" }, `${gemsRes.totalModeled}/${gemsRes.totalUnplayed} 首`)),
			h("span", { className: "spacer" }),
			h("button",{className:"btn btn-xs",title:"只下载到本机。含成绩、谱面编号、技能和最后一次写入的顺序，不含账号、路径和令牌。",
				onClick:()=>downloadJsonFile("SkillPilot-calibration.json",JSON.stringify(calibrationData(data,isGemsView?shown:list)))},"导出校准"),
			Object.keys(prefs.skip).length>0&&h("button",{className:"btn btn-xs",onClick:()=>updatePrefs({...prefs,skip:{}})},"恢复跳过 "+Object.keys(prefs.skip).length),
			Object.values(prefs.cool).some(t=>t>Date.now())&&h("button",{className:"btn btn-xs",onClick:()=>updatePrefs({...prefs,cool:{}})},"解除冷却"),
			subView === "gems" &&
				h(
					"button",
					{
						className: "btn btn-xs btn-green",
						disabled: savingScout || !shown.length,
						onClick: () => writeScoutPlaylist(false),
						title: "仅将当前页的谱面写成新歌单。已写入的谱面冷却 72 小时。",
					},
					savingScout ? "写入中..." : "新建 "+shown.length+" 首",
				),
			subView === "gems" && activePl &&
				h(
					"button",
					{
						className: "btn btn-xs btn-primary",
						style: { marginLeft: "6px" },
						disabled: savingScout || !shown.length,
						onClick: () => writeScoutPlaylist(true),
						title: `用当前页的 ${shown.length} 首宝藏谱热覆盖当前歌单「${activePl.name}」(#${activePl.id})，自动先备份原单`,
					},
					savingScout ? "写入中..." : "热覆盖",
				),
		),
		subView === "gems" &&
			h(
				"div",
				{ className: "ctrl-bar" },
				h(
					"div",
					{ className: "ctrl-row" },
					h("span", { className: "ctrl-label" }, "游玩门槛"),
					h(
						"div",
						{ className: "seg" },
						[[0, "完全未打 (0次)"], [1, "浅尝 (≤1次)"]].map(([n, lbl]) =>
							h("button", { key: n, className: gemMaxPlays === n ? "on" : "", onClick: () => setGemMaxPlays(n) }, lbl),
						),
					),
					h("span", { className: "ctrl-label", style: { marginLeft: "6px" } }, "安全底线"),
					h(
						"div",
						{ className: "seg" },
						[[88,"≥88"],[92,"≥92"],[94,"≥94"]].map(([p, lbl]) =>
							h("button", { key: p, className: gemMinPass === p ? "on" : "", onClick: () => setGemMinPass(p) }, lbl),
						),
					),
					h("span", { className: "spacer" }),
					h("select",{value:batch,"aria-label":"宝藏每批数量",onChange:e=>setBatch(Number(e.target.value))},
						[10,25,50,100].map(n=>h("option",{value:n,key:n},"每批 "+n+" 首"))),
					h("button",{className:"btn btn-xs",disabled:pageCount<=1,onClick:()=>setPage((current+1)%pageCount)},"换一批 "+(current+1)+"/"+pageCount),
				),
				h(
					"div",
					{ className: "ctrl-row", style: { flexWrap: "wrap", gap: "4px" } },
					h("button", { className: `btn btn-xs ${gemSkill === "all" ? "btn-active" : ""}`, onClick: () => setGemSkill("all") }, "全部潜力图"),
					(data?.skills || []).map((sk) =>
						h("button", { key: sk, className: `btn btn-xs ${gemSkill === sk ? "btn-active" : ""}`, onClick: () => setGemSkill(sk) }, SKILL_SHORT[sk]?.[0] || sk),
					),
				),
			),
		h(
			"div",
			{ className: "table-wrap" },
			subView === "new"
				? (!list.length
						? h(
								"div",
								{ className: "empty" },
								h("div", { className: "empty-title" }, "当前没有符合条件的新谱面"),
								h("div", { className: "empty-desc" }, "在游戏 #maps 下载新的 7K 谱面后可点右上角「扫描新图」，或切换到上方「未打曲库宝藏挖掘」直接淘本地未打过的 7K 粮图！"),
							)
						: h(
								"table",
								null,
								h(
									"thead",
									null,
									h(
										"tr",
										null,
										h("th", { className: "ctr" }, "捕获时间"),
										h("th", null, "新谱面 / 难度"),
										h("th", { className: "num" }, "原曲长"),
										h("th", { className: "ctr" }, "推荐首测 Rate"),
										h("th", { className: "ctr" }, "首测通关与准度预测"),
										h("th", { className: "num" }, "有效时长 (倍率)"),
										h("th", null, "试打定位"),
									),
								),
								h(
									"tbody",
									null,
									list.map((m) => {
										const st = m.pred?.status;
										const pCls = st === "pass" ? "pill-pass" : st === "fail" ? "pill-fail" : st === "risk" ? "pill-risk" : "pill-unk";
										const dCls = st === "pass" ? "sdot-pass" : st === "fail" ? "sdot-fail" : st === "risk" ? "sdot-risk" : "";
										return h(
											"tr",
											{ key: m.bid },
											h("td", { className: "ctr xp-sub" }, fmtAgo(m.detectedAt),skipButton(m.bid)),
											h(
												"td",
												null,
												h("div", { className: "map-name", title: m.title }, m.title),
												h(
													"div",
													{ className: "map-ver" },
													`${m.version || `ID:${m.bid}`}${m.sr ? ` · 原★${m.sr.toFixed(2)}` : ""}${!m.physicsTag && m.lnRatio >= 0.35 ? ` · LN ${Math.round(m.lnRatio * 100)}%` : ""}`,
													m.physicsTag && h("span", { className: "phys-tag" }, m.physicsTag),
												),
											),
											h("td", { className: "num" }, fmtTime(m.dur)),
											h(
												"td",
												{ className: "ctr" },
												h("span", { className: "pill pill-xp" }, `${m.idealRate.toFixed(2)}x`),
												m.effSr > 0 && h("div", { className: "xp-sub" }, `等效 ★${m.effSr.toFixed(2)}`),
											),
											h(
												"td",
												{ className: "ctr" },
												h("span", { className: `pill ${pCls}`, title: m.pred?.reason || "" }, dCls && h("span", { className: `sdot ${dCls}` }), `${m.pred?.verdict || "待测"}${m.pred?.passRatePct != null ? ` ${m.pred.passRatePct}/100` : ""}`),
												m.pred?.predAcc != null && h("div", { className: "xp-sub" }, `预计 ${m.pred.predAcc.toFixed(1)}% ±${(m.pred.accStd || 1).toFixed(1)}%`),
											),
											h("td", { className: "num" }, `${fmtTime(m.effSec)} (${m.lenMult}x)`),
											h("td", { className: "xp-sub" }, m.hint),
										);
									}),
								),
							))
				: (!gemsRes.items.length
						? h(
								"div",
								{ className: "empty" },
								h("div", { className: "empty-title" }, gemsRes.totalModeled === 0 ? "本地未打曲库尚未完成 .osu 物理建模" : "当前没有符合条件的推荐"),
								h("div", { className: "empty-desc" }, gemsRes.totalModeled === 0 ? "先点「扫描新图」，或在「档案库 → 系统设置」中重新建模。请确认本地有已下载的 7K 谱面。" : "需要至少 6 张不同的参考图和 3 张相近的高准度通关图。也可检查已跳过与冷却中的谱面。"),
							)
						: h(
								"table",
								null,
								h(
									"thead",
									null,
									h(
										"tr",
										null,
										h("th", { className: "ctr" }, "#"),
										h("th", null, "未打潜力谱面 / 物理特征"),
										h("th", { className: "ctr" }, "主匹配技能"),
										h("th", { className: "ctr" }, "建议 Rate"),
										h("th", { className: "ctr" }, "通关与准度预测"),
										h("th", { className: "num" }, "有效时长 (倍率)"),
										h("th", { className: "ctr" }, "潜力分"),
									),
								),
								h(
									"tbody",
									null,
									shown.map((g, idx) =>
										h(
											"tr",
											{ key: g.bid },
											h("td", { className: `ctr rank ${idx < 3 ? `rank-${idx + 1}` : ""}` }, idx + 1),
											h(
												"td",
												null,
												h("div", { className: "map-name", title: g.title }, g.title, g.playCnt === 0 && h("span", { className: "badge badge-new", style: { marginLeft: "6px" } }, "未打")),
												h(
													"div",
													{ className: "map-ver" },
													`${g.version || `ID:${g.bid}`}${g.sr ? ` · 原★${g.sr.toFixed(2)}` : ""}`,
													g.reasonTag && h("span", { className: "phys-tag" }, g.reasonTag),
												),
											),
											h("td", { className: "ctr" }, h("span", { className: "pill pill-xp" }, (SKILL_SHORT[g.bestSkill]?.[0] || g.bestSkill)+(g.margin<2?" ≈":""))),
											h(
												"td",
												{ className: "ctr" },
												h("span", { className: "pill" }, `${g.idealRate.toFixed(2)}x NM`),
												g.effSr > 0 && h("div", { className: "xp-sub" }, `等效 ★${g.effSr.toFixed(2)}`),
											),
											h(
												"td",
												{ className: "ctr" },
												h("span", { className: `pill ${g.passRatePct >= 92 ? "pill-pass" : "pill-risk"}`, title: g.pred?.reason || "" }, `评分 ${g.passRatePct}/100`),
												g.pred?.predAcc != null && h("div", { className: "xp-sub" }, `预计 ${g.pred.predAcc.toFixed(1)}%`),
											),
											h("td", { className: "num" }, `${fmtTime(g.effSec)} (${g.lenMult}x)`),
											h("td", { className: "ctr" }, h("span", { className: `pill ${g.gemScore >= 75 ? "pill-pass" : "pill-xp"}` }, `${g.gemScore}`),skipButton(g.bid)),
										),
									),
								),
							)),
		),
	);
}

function SentinelToast({ alert, pos, onJump, onDismiss }) {
	if (!alert) return null;
	const badgeCls = alert.severity === "danger" ? "sentinel-toast-badge-danger" : alert.severity === "warn" ? "sentinel-toast-badge-warn" : "sentinel-toast-badge-ok";
	return h(
		"div",
		{ className: `offline-toast ${pos === "center" ? "pos-center" : "pos-top-right"}`, role: "status", "aria-label": "挂机哨兵提醒" },
		h(
			"div",
			{ className: "toast-head" },
			h("span", { className: `badge ${badgeCls}` }, alert.badge || "哨兵提醒"),
			h("span", { className: "toast-title" }, alert.title),
			h("span", { className: "spacer" }),
			h("button", { className: "close-btn", onClick: () => onDismiss?.(alert.id), title: "关闭（4小时内不再重复提醒）" }, h(Icon, { name: "close", size: 13 })),
		),
		h("div", { className: "toast-sub", style: { margin: "6px 0 10px", lineHeight: 1.5 } }, alert.detail),
		h(
			"div",
			{ className: "toast-actions" },
			h("button", { className: "btn", onClick: () => onDismiss?.(alert.id) }, "4h 内静音"),
			alert.jumpTab && h("button", { className: "btn btn-primary", onClick: () => onJump?.(alert.jumpTab, alert.id) }, alert.cta || "前往处理"),
		),
	);
}

function OfflineToast({ summary, pos, onOpenHistory, onDismiss }) {
	if (!summary) return null;
	const skillPairs = Object.entries(summary.bySkill || {}).slice(0, 6);
	const xph = summary.durationSec >= 60 ? (summary.totalXp / (summary.durationSec / 3600)) : 0;
	return h(
		"div",
		{ className: `offline-toast ${pos === "center" ? "pos-center" : "pos-top-right"}`, role: "status", "aria-label": "离线挂机战报" },
		h(
			"div",
			{ className: "toast-head" },
			h("span", { className: "badge badge-new" }, "离线战报"),
			h("span", { className: "toast-title" }, "离开期间挂机收益结算"),
			h("span", { className: "spacer" }),
			h("button", { className: "close-btn", onClick: onDismiss, title: "关闭" }, h(Icon, { name: "close", size: 13 })),
		),
		h(
			"div",
			{ className: "toast-sub" },
			`离线 ${fmtDurationLong(summary.durationSec)} (${fmtDateTime(summary.closedAt)} → ${fmtDateTime(summary.openedAt)})`,
		),
		h(
			"div",
			{ className: "toast-hero" },
			h("span", { className: "toast-xp" }, `+${fmtXP(summary.totalXp)} XP`),
			h("span", { className: "toast-sub" }, `${summary.plays} 局${xph > 0 ? ` · ${fmtXP(xph)}/h` : ""}`),
		),
		skillPairs.length > 0 &&
			h(
				"div",
				{ className: "toast-skills" },
				skillPairs.map(([sk, v]) =>
					h("span", { key: sk, className: "pill pill-xp" }, `${sk} +${fmtXP(v)}`),
				),
			),
		h(
			"div",
			{ className: "toast-actions" },
			h("button", { className: "btn", onClick: onOpenHistory }, "查看战报记录"),
			h("button", { className: "btn btn-primary", onClick: onDismiss }, "知道了"),
		),
	);
}

function OfflineHistoryTab({ history, data, refreshCfg, onUpdateRefreshCfg, onPreviewPopup, onClearHistory }) {
	const [subView, setSubView] = React.useState("session");
	const [chartScope, setChartScope] = React.useState("last50");
	const [hoverBarIdx, setHoverBarIdx] = React.useState(-1);
	const [hoverDayIdx, setHoverDayIdx] = React.useState(-1);

	const totalSessions = history.length;
	const totalDur = history.reduce((a, x) => a + (x.durationSec || 0), 0);
	const totalPlays = history.reduce((a, x) => a + (x.plays || 0), 0);
	const totalXp = history.reduce((a, x) => a + (x.totalXp || 0), 0);

	const sessionChart = React.useMemo(
		() => buildSessionChartData(data?.recentPlayLog || [], chartScope, SP_LAUNCH_AT),
		[data?.recentPlayLog, chartScope],
	);

	// Merge SQLite 30-day daily XP with saved daily character snapshots for rich Progress Timeline
	const timelinePoints = React.useMemo(() => {
		const ruleset = data?.ruleset || "mania7k";
		const byDate = new Map();
		for (const d of data?.dailyXpSeries || []) {
			byDate.set(d.date, {
				date: d.date,
				plays: d.plays,
				fails: d.fails,
				totalXp: d.totalXp,
				avgAcc: d.avgAcc,
				pp: 0,
				rank: 0,
				totalPrestige: 0,
			});
		}
		const snaps = (data?.progressSnapshots || loadProgressSnapshots()).filter((s) => s.ruleset === ruleset);
		for (const s of snaps) {
			const cur = byDate.get(s.date) || { date: s.date, plays: s.plays || 0, fails: 0, totalXp: s.totalXp || 0, avgAcc: s.avgAcc || 0, pp: 0, rank: 0, totalPrestige: 0 };
			byDate.set(s.date, {
				...cur,
				pp: Number(s.pp || cur.pp || 0),
				rank: Number(s.rank || cur.rank || 0),
				avgAcc: Number(s.avgAcc || cur.avgAcc || 0),
				totalPrestige: Number(s.totalPrestige || cur.totalPrestige || 0),
				plays: Math.max(cur.plays, Number(s.plays || 0)),
				totalXp: Math.max(cur.totalXp, Number(s.totalXp || 0)),
			});
		}
		return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-30);
	}, [data?.dailyXpSeries, data?.progressSnapshots, data?.ruleset]);

	const activeBar = hoverBarIdx >= 0 && hoverBarIdx < sessionChart.bars.length
		? sessionChart.bars[hoverBarIdx]
		: sessionChart.bars[sessionChart.bars.length - 1] || null;
	const activeDay = hoverDayIdx >= 0 && hoverDayIdx < timelinePoints.length
		? timelinePoints[hoverDayIdx]
		: timelinePoints[timelinePoints.length - 1] || null;

	const svgW = 760;
	const svgH = 166;
	const padX = 12;
	const padY = 14;
	const innerW = svgW - padX * 2;
	const innerH = svgH - padY * 2;

	const { maxBarXp, maxDayXp, usePpLine, lineMin, lineSpan, timelinePolyline } = React.useMemo(() => {
		const mBar = Math.max(1, ...sessionChart.bars.map((b) => Number(b.totalXp || 0)));
		const mDay = Math.max(1, ...timelinePoints.map((d) => Number(d.totalXp || 0)));
		const pVals = timelinePoints.map((d) => d.pp).filter((v) => v > 0);
		const aVals = timelinePoints.map((d) => d.avgAcc).filter((v) => v > 0);
		const isPp = pVals.length >= 2;
		const lMin = isPp ? Math.min(...pVals) * 0.985 : (aVals.length ? Math.max(70, Math.min(...aVals) - 1.5) : 85);
		const lMax = isPp ? Math.max(...pVals) * 1.015 : (aVals.length ? Math.min(100, Math.max(...aVals) + 1) : 100);
		const lSpan = Math.max(0.5, lMax - lMin);
		const poly = timelinePoints
			.map((pt, i) => {
				const val = isPp ? pt.pp : pt.avgAcc;
				if (!(val > 0)) return null;
				const x = padX + (timelinePoints.length <= 1 ? innerW / 2 : (i / (timelinePoints.length - 1)) * innerW);
				const y = padY + innerH - clamp((val - lMin) / lSpan, 0, 1) * innerH;
				return `${x.toFixed(1)},${y.toFixed(1)}`;
			})
			.filter(Boolean)
			.join(" ");
		return { maxBarXp: mBar, maxDayXp: mDay, usePpLine: isPp, lineMin: lMin, lineSpan: lSpan, timelinePolyline: poly };
	}, [sessionChart.bars, timelinePoints]);

	return h(
		"div",
		{ style: { display: "flex", flexDirection: "column", flex: 1, minHeight: 0, overflow: "hidden" } },
		h(
			"div",
			{ className: "metric-bar" },
			h(
				"div",
				{ className: "seg", style: { marginRight: "8px" } },
				[
					["session", "单局 XP 柱图"],
					["timeline", `演进时间轴 (${timelinePoints.length}天)`],
					["offline", `离线战报 (${totalSessions})`],
				].map(([id, lbl]) => h("button", { key: id, className: subView === id ? "on" : "", onClick: () => setSubView(id) }, lbl)),
			),
			subView === "session" &&
				h(
					"div",
					{ className: "seg" },
					[
						["session", "本次启动"],
						["last50", "最近 50 局"],
						["h24", "近 24h"],
					].map(([sc, lbl]) => h("button", { key: sc, className: chartScope === sc ? "on" : "", onClick: () => { setChartScope(sc); setHoverBarIdx(-1); } }, lbl)),
				),
			subView === "offline" &&
				h(
					React.Fragment,
					null,
					h("div", { className: "metric-item" }, h("span", { className: "metric-k" }, "累计离线"), h("span", { className: "metric-v" }, fmtDurationLong(totalDur))),
					h("div", { className: "metric-item" }, h("span", { className: "metric-k" }, "累计局数"), h("span", { className: "metric-v" }, `${totalPlays} 局`)),
					h("div", { className: "metric-item" }, h("span", { className: "metric-k" }, "累计总 XP"), h("span", { className: "metric-v v-gold" }, `+${fmtXP(totalXp)}`)),
				),
			h("span", { className: "spacer" }),
			subView === "offline" &&
				h(
					React.Fragment,
					null,
					h(
						"button",
						{ className: `btn btn-xs ${refreshCfg.offlinePopup ? "btn-active" : ""}`, onClick: () => onUpdateRefreshCfg({ offlinePopup: !refreshCfg.offlinePopup }) },
						refreshCfg.offlinePopup ? "进游弹窗: 开" : "进游弹窗: 关",
					),
					h("button", { className: "btn btn-xs", style: { marginLeft: "6px" }, onClick: () => onPreviewPopup(history[0] || data?.recentPreview || null) }, "预览弹窗"),
					h("button", { className: "btn btn-xs", style: { marginLeft: "4px" }, disabled: !history.length, onClick: onClearHistory }, "清空记录"),
				),
		),
		subView === "session"
			? h(
					"div",
					{ className: "chart-wrap" },
					h(
						"div",
						{ className: "kpi-row" },
						h("div", { className: "kpi-box" }, h("span", { className: "kpi-k" }, "统计局数 (含 Fail)"), h("span", { className: "kpi-v" }, `${sessionChart.plays}${sessionChart.fails > 0 ? ` (${sessionChart.fails}F)` : ""}`)),
						h("div", { className: "kpi-box" }, h("span", { className: "kpi-k" }, "局均产出 / 峰值 XP"), h("span", { className: "kpi-v rose" }, `${fmtXP(sessionChart.avgXp)} · 峰 ${fmtXP(sessionChart.bestXp)}`)),
						h("div", { className: "kpi-box" }, h("span", { className: "kpi-k" }, "平均准度"), h("span", { className: "kpi-v mint" }, sessionChart.avgAcc > 0 ? `${sessionChart.avgAcc.toFixed(2)}%` : "--%")),
						h(
							"div",
							{ className: "kpi-box" },
							h("span", { className: "kpi-k" }, "末段 vs 初期效率"),
							h(
								"span",
								{ className: `kpi-v ${sessionChart.latestVsFirstPct == null ? "" : sessionChart.latestVsFirstPct >= 0 ? "mint" : "rose"}` },
								sessionChart.latestVsFirstPct == null ? "-" : `${sessionChart.latestVsFirstPct >= 0 ? "+" : ""}${sessionChart.latestVsFirstPct}%`,
							),
						),
					),
					h(
						"div",
						{ className: "svg-card" },
						h(
							"div",
							{ className: "svg-head" },
							h("span", { className: "svg-title" }, h("span", { className: "brand-pip" }), "单局总 XP 波动柱状图（冰青=Pass · 暗红底线=Fail）"),
							h(
								"span",
								{ className: "svg-readout" },
								activeBar
									? `${fmtDateTime(activeBar.playedAt)} · ${activeBar.title} (${activeBar.rate.toFixed(2)}x) · ${activeBar.passed ? `+${fmtXP(activeBar.totalXp)} XP` : "FAIL"} · ${activeBar.acc.toFixed(1)}%${activeBar.topSkill ? ` · 主 ${SKILL_SHORT[activeBar.topSkill]?.[0] || activeBar.topSkill}` : ""}`
									: "悬停任意柱体查看单局详情",
							),
						),
						!sessionChart.bars.length
							? h("div", { className: "empty", style: { padding: "28px 12px" } }, h("div", { className: "empty-desc" }, chartScope === "session" ? "本次启动后尚未产生新局，可切换上方「最近 50 局」或「近 24h」查看历史波动。" : "当前时间窗口暂无游玩记录。"))
							: h(
									"svg",
									{ className: "svg-canvas", viewBox: `0 0 ${svgW} ${svgH}`, preserveAspectRatio: "xMidYMid meet", style: { width: "100%", height: "auto", maxHeight: "184px", display: "block" } },
									h(
										"defs",
										null,
										h(
											"linearGradient",
											{ id: "spBarGrad", x1: "0", y1: "0", x2: "0", y2: "1" },
											h("stop", { offset: "0%", stopColor: "#38e8d6" }),
											h("stop", { offset: "100%", stopColor: "#169c90", stopOpacity: "0.78" }),
										),
									),
									[0.25, 0.5, 0.75, 1].map((g) => {
										const gy = padY + innerH * (1 - g);
										return h("line", { key: g, x1: padX, y1: gy, x2: svgW - padX, y2: gy, stroke: "rgba(255,255,255,0.06)", strokeDasharray: "3 4" });
									}),
									sessionChart.bars.map((b, i) => {
										const n = sessionChart.bars.length;
										const slotW = innerW / Math.max(1, n);
										const barW = Math.max(4, Math.min(22, slotW - 3));
										const bx = padX + i * slotW + (slotW - barW) / 2;
										const bh = b.passed ? Math.max(4, (Number(b.totalXp || 0) / maxBarXp) * innerH) : 10;
										const by = padY + innerH - bh;
										const isHot = i === hoverBarIdx;
										return h("rect", {
											key: `${b.playedAt}-${i}`,
											x: bx.toFixed(1),
											y: by.toFixed(1),
											width: barW.toFixed(1),
											height: bh.toFixed(1),
											rx: 2,
											fill: !b.passed ? "rgba(248,113,113,0.48)" : "url(#spBarGrad)",
											stroke: isHot ? "#ffffff" : (!b.passed ? "#f87171" : "none"),
											strokeWidth: isHot ? 1.4 : 0.8,
											opacity: hoverBarIdx >= 0 && !isHot ? 0.52 : 1,
											style: { cursor: "pointer" },
											onMouseEnter: () => setHoverBarIdx((prev) => (prev === i ? prev : i)),
										});
									}),
								),
					),
				)
			: subView === "timeline"
				? h(
						"div",
						{ className: "chart-wrap" },
						h(
							"div",
							{ className: "svg-card" },
							h(
								"div",
								{ className: "svg-head" },
								h("span", { className: "svg-title" }, h("span", { className: "brand-pip" }), `近 ${timelinePoints.length} 天实力演进双轨图（冰青柱=日总 XP · 翡翠折线=${usePpLine ? "总 PP" : "日均准度 %"}）`),
								h(
									"span",
									{ className: "svg-readout" },
									activeDay
										? `${activeDay.date} · ${activeDay.plays}局 · +${fmtXP(activeDay.totalXp)} XP${activeDay.pp > 0 ? ` · ${Math.round(activeDay.pp)}pp` : ""}${activeDay.avgAcc > 0 ? ` · 均准 ${activeDay.avgAcc.toFixed(2)}%` : ""}${activeDay.rank > 0 ? ` · #${activeDay.rank}` : ""}`
										: "每日自动落盘快照，换机可通过 JSON 迁移包完整保留",
								),
							),
							!timelinePoints.length
								? h("div", { className: "empty", style: { padding: "24px 12px" } }, h("div", { className: "empty-desc" }, "近 30 天暂无 SQLite 战绩或每日快照数据。"))
								: h(
										"svg",
										{ className: "svg-canvas", viewBox: `0 0 ${svgW} ${svgH}`, preserveAspectRatio: "xMidYMid meet", style: { width: "100%", height: "auto", maxHeight: "184px", display: "block" } },
										[0.25, 0.5, 0.75, 1].map((g) => {
											const gy = padY + innerH * (1 - g);
											return h("line", { key: g, x1: padX, y1: gy, x2: svgW - padX, y2: gy, stroke: "rgba(255,255,255,0.06)", strokeDasharray: "3 4" });
										}),
										timelinePoints.map((pt, i) => {
											const n = timelinePoints.length;
											const slotW = innerW / Math.max(1, n);
											const barW = Math.max(6, Math.min(26, slotW - 5));
											const bx = padX + i * slotW + (slotW - barW) / 2;
											const bh = Math.max(3, (Number(pt.totalXp || 0) / maxDayXp) * innerH * 0.85);
											const by = padY + innerH - bh;
											const isHot = i === hoverDayIdx;
											return h("rect", {
												key: pt.date,
												x: bx.toFixed(1),
												y: by.toFixed(1),
												width: barW.toFixed(1),
												height: bh.toFixed(1),
												rx: 2,
												fill: isHot ? "rgba(56, 232, 214, 0.76)" : "rgba(56, 232, 214, 0.34)",
												style: { cursor: "pointer" },
												onMouseEnter: () => setHoverDayIdx((prev) => (prev === i ? prev : i)),
											});
										}),
										timelinePolyline &&
											h("polyline", {
												fill: "none",
												stroke: "#2dd4a0",
												strokeWidth: 2.2,
												strokeLinecap: "round",
												strokeLinejoin: "round",
												points: timelinePolyline,
											}),
										timelinePoints.map((pt, i) => {
											const val = usePpLine ? pt.pp : pt.avgAcc;
											if (!(val > 0)) return null;
											const cx = padX + (timelinePoints.length <= 1 ? innerW / 2 : (i / (timelinePoints.length - 1)) * innerW);
											const cy = padY + innerH - clamp((val - lineMin) / lineSpan, 0, 1) * innerH;
											return h("circle", {
												key: `pt-${pt.date}`,
												cx: cx.toFixed(1),
												cy: cy.toFixed(1),
												r: i === hoverDayIdx ? 4.5 : 2.8,
												fill: i === hoverDayIdx ? "#fff" : "#2dd4a0",
												stroke: "#0d0d12",
												strokeWidth: 1.2,
												style: { cursor: "pointer" },
												onMouseEnter: () => setHoverDayIdx((prev) => (prev === i ? prev : i)),
											});
										}),
									),
						),
						timelinePoints.length > 0 &&
							h(
								"div",
								{ className: "gene-card" },
								h(
									"table",
									null,
									h(
										"thead",
										null,
										h(
											"tr",
											null,
											h("th", null, "日期"),
											h("th", { className: "num" }, "当日局数"),
											h("th", { className: "num" }, "当日总 XP"),
											h("th", { className: "num" }, "均准度"),
											h("th", { className: "num" }, "快照总 PP"),
											h("th", { className: "ctr" }, "全服排名 / 总转生"),
										),
									),
									h(
										"tbody",
										null,
										timelinePoints.slice().reverse().slice(0, 14).map((pt) =>
											h(
												"tr",
												{ key: pt.date },
												h("td", { className: "map-name" }, pt.date),
												h("td", { className: "num" }, `${pt.plays} 局${pt.fails > 0 ? ` (${pt.fails}F)` : ""}`),
												h("td", { className: "num xp-main" }, `+${fmtXP(pt.totalXp)}`),
												h("td", { className: "num mint-main" }, pt.avgAcc > 0 ? `${pt.avgAcc.toFixed(2)}%` : "-"),
												h("td", { className: "num" }, pt.pp > 0 ? `${Math.round(pt.pp).toLocaleString()}pp` : "-"),
												h("td", { className: "ctr xp-sub" }, `${pt.rank > 0 ? `#${pt.rank}` : "-"}${pt.totalPrestige > 0 ? ` · P总 ${pt.totalPrestige}` : ""}`),
											),
										),
									),
								),
							),
					)
				: h(
						"div",
						{ className: "table-wrap" },
						!history.length
							? h(
									"div",
									{ className: "empty" },
									h("div", { className: "empty-title" }, "暂无离线挂机结算记录"),
									h("div", { className: "empty-desc" }, "插件每 20 秒自动记录在线心跳。下次关闭游戏超过 1 分钟再重新打开时，将自动汇总期间结算的局数与 XP 并弹出战报。"),
								)
							: h(
									"table",
									null,
									h(
										"thead",
										null,
										h(
											"tr",
											null,
											h("th", null, "离线时段"),
											h("th", { className: "num" }, "离开时长"),
											h("th", { className: "num" }, "完成局数"),
											h("th", { className: "num" }, "离线总 XP"),
											h("th", { className: "num" }, "时均效率"),
											h("th", null, "主要技能收益"),
											h("th", { className: "ctr" }, "回看"),
										),
									),
									h(
										"tbody",
										null,
										history.map((rec) => {
											const xph = rec.durationSec >= 60 ? (rec.totalXp / (rec.durationSec / 3600)) : 0;
											const topSkills = Object.entries(rec.bySkill || {}).slice(0, 5);
											return h(
												"tr",
												{ key: rec.id },
												h(
													"td",
													null,
													h("div", { className: "map-name" }, `${fmtDateTime(rec.closedAt)} → ${fmtDateTime(rec.openedAt)}`),
													rec.topMaps?.length
														? h("div", { className: "map-ver" }, `主力谱面: ${rec.topMaps[0].title} (${rec.topMaps[0].plays}局)`)
														: h("div", { className: "map-ver" }, rec.ruleset ? rec.ruleset.toUpperCase() : ""),
												),
												h("td", { className: "num" }, fmtDurationLong(rec.durationSec)),
												h("td", { className: "num" }, `${rec.plays} 局`),
												h("td", { className: "num xp-main" }, `+${fmtXP(rec.totalXp)}`),
												h("td", { className: "num" }, xph > 0 ? `${fmtXP(xph)}/h` : "-"),
												h(
													"td",
													null,
													h(
														"div",
														{ className: "ctrl-row", style: { gap: "4px" } },
														topSkills.length
															? topSkills.map(([sk, v]) => h("span", { key: sk, className: "pill pill-xp" }, `${sk} +${fmtXP(v)}`))
															: h("span", { className: "xp-sub" }, "无正 XP"),
													),
												),
												h("td", { className: "ctr" }, h("button", { className: "btn btn-xs", onClick: () => onPreviewPopup(rec) }, "重放弹窗")),
											);
										}),
									),
								),
					),
	);
}

function GuideModal({ onClose }) {
	return h(
		"div",
		{ className: "guide-overlay", onClick: onClose },
		h(
			"div",
			{ className: "guide-modal", onClick: (e) => e.stopPropagation(), role: "dialog", "aria-label": "SkillPilot 使用说明" },
			h(
				"div",
				{ className: "guide-head" },
				h(Brand7Key, null),
				h("strong", { style: { fontSize: "14px" } }, "SKILLPILOT · CHRONO-7 战术航电指南"),
				h("span", { className: "badge badge-new" }, "v3.4.0"),
				h("span", { className: "spacer" }),
				h("button", { className: "close-btn", onClick: onClose, title: "关闭" }, h(Icon, { name: "close", size: 13 })),
			),
			h(
				"div",
				{ className: "guide-body" },
				h(
					"div",
					{ className: "guide-steps" },
					h("b", null, "2 秒热切换歌单（无需重启 · 无需手动加队列）"),
					h("div", null, "1. 在「编排舱」点选右侧 7K 目标技能拨片，确认顶部 24h 热身波形处于 40%–60% 黄金带。"),
					h("div", null, "2. 点击「🟢 热覆盖」，若游戏正处于 By Playlist 模式，约 2 秒后点底部播放条弹出的官方 ↻ 按钮即刻生效！"),
				),
				h(
					"div",
					{ className: "guide-grid" },
					h("div", { className: "guide-item" }, h("b", null, "1 · 编排舱"), h("span", null, "默认按离线局间时间推算 24 小时热身。打开激进探索后，可用至多 15% 的局数和时长试新图、新倍速。")),
					h("div", { className: "guide-item" }, h("b", null, "2 · 成长舱"), h("span", null, "2×5 技能仪表卡直读升级/转生 ETA，配 10 节点环形「7K 基因星盘」与 115 基因实效图鉴。")),
					h("div", { className: "guide-item" }, h("b", null, "3 · 冲榜舱"), h("span", null, "新图与宝藏可换批、跳过或导出校准。每次写入的探索图冷却 72 小时，主技能旁的 ≈ 表示前两项接近。")),
					h("div", { className: "guide-item" }, h("b", null, "4 · 档案库 & 遥测条"), h("span", null, "收纳 SPPL1 分享码/备份箱、离线收益时间轴与单行磁吸微遥测条（单击展开三格明细）。")),
				),
				h("div", { className: "toast-actions" }, h("button", { className: "btn btn-primary", onClick: onClose }, "进入控制台")),
			),
		),
	);
}

function ActionNoticeToast({ notice, pos, onDismiss }) {
	const [copied, setCopied] = React.useState(false);
	React.useEffect(() => { setCopied(false); }, [notice?.title, notice?.body, notice?.backupCode]);
	if (!notice) return null;
	return h(
		"div",
		{ className: `offline-toast ${pos === "center" ? "pos-center" : "pos-top-right"}`, role: "alert", "aria-label": "操作完成提醒" },
		h(
			"div",
			{ className: "toast-head" },
			h("span", { className: "badge badge-new" }, "冷启动已落盘"),
			h("span", { className: "toast-title" }, notice.title),
			h("span", { className: "spacer" }),
			h("button", { className: "close-btn", onClick: onDismiss, title: "关闭" }, h(Icon, { name: "close", size: 13 })),
		),
		h("div", { className: "toast-sub", style: { margin: "6px 0 10px", lineHeight: 1.5 } }, notice.body),
		h(
			"div",
			{ className: "toast-actions" },
			notice.backupCode &&
				h(
					"button",
					{
						className: "btn",
						onClick: async () => {
							await copyText(notice.backupCode);
							setCopied(true);
						},
					},
					copied ? "已复制分享码" : "复制分享码",
				),
			h("button", { className: "btn btn-primary", onClick: onDismiss }, "知道了，稍后重启游戏"),
		),
	);
}

const _bpPushRecsCache = new Map();
function spPushRecsSignature(data, bpLimit, minPassProb, accTier, chartVersion, frontRev) {
	if (!data?.ppData || !data?.passStats) return "";
	const skSig = (data.skills || SKILLS_7K).map((k) => {
		const s = data.skillDetails?.[k];
		return s ? `${s.prestige || 0}.${s.upgrades || 0}.${s.level || 0}` : "0";
	}).join(",");
	const ec = data.passStats.empCaps || {};
	const empSig = `${Math.round((ec.empPeakNps || 0) * 10)}.${Math.round((ec.empPeakCol || 0) * 10)}.${Math.round((ec.empPeakJack || 0) * 10)}`;
	const gSig = data.liveProfile?.genetics ? skillGeneKey(data.liveProfile.genetics) : "";
	const banSig = frontBans(data.characterId).length;
	return [
		data.characterId || 0,
		data.totalPlays || 0,
		Math.round((data.ppData.wpp200 || 0) * 100),
		Math.round((data.passStats.safeSr || 0) * 100),
		empSig,
		gSig,
		banSig,
		data.frontHistory?.length || 0,
		bpLimit,
		minPassProb,
		accTier,
		chartVersion || 0,
		frontRev || 0,
		skSig,
	].join("|");
}
function spGetCachedPushRecs(sig) {
	return sig ? (_bpPushRecsCache.get(sig) || null) : null;
}
function spComputeAndCachePushRecs(sig, data, opts) {
	const res = buildPushRecommendations(data, opts);
	if (sig) {
		if (_bpPushRecsCache.size >= 16) {
			const oldest = _bpPushRecsCache.keys().next().value;
			_bpPushRecsCache.delete(oldest);
		}
		_bpPushRecsCache.set(sig, res);
	}
	return res;
}

function BpPushTab({ data, host, chartVersion, chartStats, onPlaylistsChanged, onNotifyAction, onJumpTab }) {
	const ppData = data?.ppData;
	const [bpLimit, setBpLimit] = React.useState(100);
	const [frontRev,frontRefresh]=React.useState(0);
 const [viewMode, setViewMode] = React.useState("pp_push");
	const [minPassProb, setMinPassProb] = React.useState(74);
	const [accTier, setAccTier] = React.useState("normal"); // safe | normal | limit
	const [rankInfo, setRankInfo] = React.useState(() => (rankCache.key === `${data?.characterId}|${data?.ruleset}` ? rankCache.info : null));
	const [rankLoading, setRankLoading] = React.useState(false);
	const [rankErr, setRankErr] = React.useState("");
	const [savingPl, setSavingPl] = React.useState(false);
	const [saveNote, setSaveNote] = React.useState(null);

	const pushSig = spPushRecsSignature(data, bpLimit, minPassProb, accTier, chartVersion, frontRev);
	const cachedRecs = spGetCachedPushRecs(pushSig);
	const [asyncRecs, setAsyncRecs] = React.useState(() => cachedRecs || { ppPush: [], accPush: [] });

	React.useEffect(() => {
		setRankInfo(rankCache.key === `${data?.characterId}|${data?.ruleset}` ? rankCache.info : null);
		setRankErr("");
	}, [data?.characterId, data?.ruleset]);

	React.useEffect(() => {
		if (!pushSig) {
			setAsyncRecs({ ppPush: [], accPush: [] });
			return undefined;
		}
		const hit = spGetCachedPushRecs(pushSig);
		if (hit) {
			setAsyncRecs(hit);
			return undefined;
		}
		let alive = true;
		const timer = setTimeout(() => {
			if (!alive) return;
			const next = spComputeAndCachePushRecs(pushSig, data, { bpLimit, minPassProb, accTier });
			if (alive) setAsyncRecs(next);
		}, 12);
		return () => { alive = false; clearTimeout(timer); };
	}, [pushSig]);

	const recs = cachedRecs || asyncRecs;

	const batchSim = React.useMemo(() => {
		if (!ppData?.bpList?.length) return { top5Delta: 0, top10Delta: 0, top5AccDelta: 0 };
		const list = viewMode === "acc_push" ? recs.accPush : recs.ppPush;
		const runBatch = (n) => {
			let cur = ppData.bpList.map((x) => ({ bid: x.bid, pp: x.pp, acc: x.acc }));
			const calcW = (arr) => {
				const sl = arr.slice(0, bpLimit);
				let wpp = 0, wn = 0, wd = 0;
				for (let i = 0; i < sl.length; i++) {
					const w = Math.pow(0.95, i);
					wpp += sl[i].pp * w;
					wn += sl[i].acc * w;
					wd += w;
				}
				return { wpp, wacc: wd > 0 ? wn / wd : 0 };
			};
			const base = calcW(cur);
			for (const item of list.slice(0, n)) {
				const accVal = item.targetAcc ?? item.predAcc ?? 96;
				const idx = cur.findIndex((x) => x.bid === item.bid);
				if (idx >= 0) {
					if (item.estPp > cur[idx].pp) cur[idx] = { bid: item.bid, pp: item.estPp, acc: accVal };
				} else {
					cur.push({ bid: item.bid, pp: item.estPp, acc: accVal });
				}
			}
			cur.sort((a, b) => b.pp - a.pp);
			const after = calcW(cur);
			return { dpp: Math.max(0, after.wpp - base.wpp), dacc: after.wacc - base.wacc };
		};
		const b5 = runBatch(5);
		const b10 = runBatch(10);
		return { top5Delta: b5.dpp, top10Delta: b10.dpp, top5AccDelta: b5.dacc };
	}, [ppData, recs, viewMode, bpLimit]);

	const doFetchRank = async () => {
		setRankLoading(true);
		setRankErr("");
		try {
			const info = await fetchOnlineRankAnchor(host, data.characterId, data.ruleset);
			setRankInfo(info);
		} catch (e) {
			setRankErr(e instanceof Error ? e.message : String(e));
		} finally {
			setRankLoading(false);
		}
	};

	const activePl = React.useMemo(() => resolveLiveHotTarget(data), [data?.nativePlaylists, data?.activePlaylistId, data?.activePlaylistSource]);

	const doSavePushPlaylist = async (overwriteActive = false) => {
		const list = (viewMode === "acc_push" ? recs.accPush : recs.ppPush).slice(0, 15);
		if (!list.length) return;
		if (overwriteActive && !activePl) return;
		setSavingPl(true);
		setSaveNote(null);
		try {
			const entries = list.map((it) => ({
				bid: it.bid,
				rate: it.rate,
				mods: it.rawMods || "",
				repeat: viewMode === "acc_push" ? 2 : 1,
			}));
			const label = viewMode === "acc_push" ? `Acc Push Top${entries.length}` : `PP Push Top${entries.length}`;
			if (overwriteActive) {
				const res = await overwritePlaylistById({
					playlistId: activePl.id,
					entries,
					characterId: data.characterId,
					ruleset: data.ruleset,scoredSkills:data.skillDetails,
					backupReason: `${label} 覆盖前自动备份`,
				});
				setSaveNote({ ok: true, text: `已热覆盖当前歌单「${res.name}」（${res.count} 首，原单已备份）。By Playlist 挂机中约 2 秒后点底部 ↻ 即热刷新队列！` });
				onNotifyAction?.({
					title: `已热覆盖当前歌单「${res.name}」· 2秒热刷新队列`,
					body: `已写入 ${res.count} 首纯 NM 高收益 ${viewMode === "acc_push" ? "Acc Push" : "PP Push"} 谱面并备份原单。约 2 秒后点底部播放条官方 ↻ 图标即可一键热刷新实时队列！`,
					backupCode: res.backupRec?.code || "",
				});
			} else {
				const res = await saveNativePlaylist({
					name: `[SkillPilot] ${label} (BP${bpLimit})`,
					entries,
					characterId: data.characterId,
					ruleset: data.ruleset,scoredSkills:data.skillDetails,
					overwrite: false,
				});
				setSaveNote({ ok: true, text: `已新建冲榜歌单「${res.name}」（${res.count} 首，已落盘）。重启游戏后即可在 By Playlist 加载。` });
				onNotifyAction?.({
					title: `已新建冲榜歌单「${res.name}」· 重启游戏生效`,
					body: `已写入 ${res.count} 首纯 NM 高收益 ${viewMode === "acc_push" ? "Acc Push" : "PP Push"} 推荐谱面（完整保留倍速与重复次数并强制落盘 IndexedDB）。重启一次 oss!idle 即可在 By Playlist 直接开冲！`,
					backupCode: "",
				});
			}
			onPlaylistsChanged?.();
		} catch (e) {
			setSaveNote({ ok: false, text: e instanceof Error ? e.message : String(e) });
		} finally {
			setSavingPl(false);
		}
	};

	if(viewMode==="front")return h(FrontPanel,{key:reviewSignature(data)+"|"+data.totalPlays,data,onPlaylistsChanged,back:()=>{frontRefresh(v=>v+1);setViewMode("pp_push")}});
 if (!ppData) return h("div", { className: "empty" }, h("div", { className: "empty-title" }, "正在构建 BP100 / BP200 模型..."));

	const curWpp = bpLimit >= 200 ? ppData.wpp200 : ppData.wpp100;
	const curWacc = bpLimit >= 200 ? ppData.wacc200 : ppData.wacc100;
	const curFloor = bpLimit >= 200 ? ppData.bp200Floor : ppData.bp100Floor;
	const top5Rank = estimateNewRank(rankInfo, batchSim.top5Delta);
	const top10Rank = estimateNewRank(rankInfo, batchSim.top10Delta);
	const bpSlice = ppData.bpList.slice(0, bpLimit);
	const accDiag = spDiagnoseAccBottleneck({
		ruleset: data?.ruleset || "mania7k",
		skills: data?.skills || SKILLS_7K,
		mergedSkills: data?.skillDetails || {},
		warmup: data?.warmup,
		warmProfile: data?.warmProfile,
	});
	const showDiagBanner = Boolean(accDiag.text && (accDiag.severity === "warn" || accDiag.severity === "info"));

	return h(
		"div",
		{ style: { display: "flex", flexDirection: "column", flex: 1, minHeight: 0, overflow: "hidden" } },
		h(
			"div",
			{ className: "metric-bar" },
			h("div", { className: "metric-item" }, h("span", { className: "metric-k" }, `BP${bpLimit} 加权`), h("span", { className: "metric-v v-rose" }, `${curWpp.toFixed(1)} pp`)),
			h("div", { className: "metric-item" }, h("span", { className: "metric-k" }, `门槛 / Top1`), h("span", { className: "metric-v" }, `${curFloor.toFixed(0)} / ${(ppData.bpList[0]?.pp || 0).toFixed(0)} pp`)),
			h("div", { className: "metric-item" }, h("span", { className: "metric-k" }, "加权准度"), h("span", { className: "metric-v v-gold" }, `${curWacc.toFixed(2)}%`)),
			h("div", { className: "metric-item" }, h("span", { className: "metric-k" }, "达成前5 / 前10"), h("span", { className: "metric-v v-mint" }, `+${batchSim.top5Delta.toFixed(1)} / +${batchSim.top10Delta.toFixed(1)} pp`)),
			accDiag.focusDrift && accDiag.focusDrift.driftFocus > 0.05 &&
				h(
					"div",
					{ className: "metric-item", title: "当前 Focus/Concentration 有效等级下的无漂移稳态歌长，超长曲已自动扣减权重并标记" },
					h("span", { className: "metric-k" }, "稳态歌长"),
					h("span", { className: "metric-v v-gold" }, `≤${fmtTime(accDiag.focusDrift.driftHoldSec)}`),
				),
			rankInfo
				? h(
						"div",
						{ className: "metric-item" },
						h("span", { className: "metric-k" }, `全服 #${rankInfo.onlineRank}`),
						h(
							"span",
							{ className: "metric-v v-mint" },
							top10Rank && top10Rank.gain > 0
								? `前10 → ${top10Rank.approx ? "≈" : ""}#${top10Rank.newRank} (↑${top10Rank.gain})`
								: top5Rank && top5Rank.gain > 0
									? `前5 → ${top5Rank.approx ? "≈" : ""}#${top5Rank.newRank} (↑${top5Rank.gain})`
									: `${rankInfo.onlinePp.toFixed(0)} pp`,
						),
					)
				: h("span", { className: "meta-bar", title: `自校准 NM×${(ppData.calib?.kNM ?? 1).toFixed(2)} · 已剔除 HR 与 Loved/未上架谱 · 结合当前 Skill/Prestige/Genetics 建模` }, `物理库 ${chartStats?.modeledLocal || 0}/${chartStats?.totalLocal || 0} · 已滤Loved`),
			h("span", { className: "spacer" }),
			showDiagBanner &&
				h(
					"span",
					{ className: `hint-chip ${accDiag.severity === "warn" ? "" : "is-ok"}`, title: accDiag.text },
					"准度诊断 ⓘ",
				),
		),
		h(
			"div",
			{ className: "ctrl-bar" },
			h(
				"div",
				{ className: "ctrl-row" },
				h(
					"div",
					{ className: "seg" },
					[
						["front","实测冲分 / 极限试打"],
      ["pp_push", `PP Push 推荐 (${recs.ppPush.length})`],
						["acc_push", `Acc Push 推荐 (${recs.accPush.length})`],
						["bp_list", `当前 BP${bpLimit} 明细 (${bpSlice.length})`],
					].map(([id, lbl]) => h("button", { key: id, className: viewMode === id ? "on" : "", onClick: () => setViewMode(id) }, lbl)),
				),
				h(
					"div",
					{ className: "seg", title: "切换 BP100 / BP200 权重基准" },
					[100, 200].map((lim) => h("button", { key: lim, className: bpLimit === lim ? "on" : "", onClick: () => setBpLimit(lim) }, `BP${lim}`)),
				),
				viewMode === "pp_push" &&
					h(
						"div",
						{ className: "seg", title: "快速估算筛选阈值，数值不代表实测存活率" },
						[[58, "激进 ≥58"], [74, "稳健 ≥74"], [86, "极稳 ≥86"]].map(([p, lbl]) =>
							h("button", { key: p, className: minPassProb === p ? "on" : "", onClick: () => setMinPassProb(p) }, lbl),
						),
					),
				viewMode === "acc_push" &&
					h(
						"div",
						{ className: "seg", title: "按本地准度分布切换目标 Acc X% 与达成置信度" },
						[["safe", "稳妥保底"], ["normal", "常规提准"], ["limit", "极限冲准"]].map(([id, lbl]) =>
							h("button", { key: id, className: accTier === id ? "on" : "", onClick: () => setAccTier(id) }, lbl),
						),
					),
				h("span", { className: "spacer" }),
				h(
					"button",
					{ className: "btn", disabled: rankLoading, onClick: doFetchRank, title: "最多 2 次轻量请求拉取当前全服排名与邻近分段梯队" },
					rankLoading ? "查询中..." : rankInfo ? "刷新排名" : "查排名",
				),
				viewMode !== "bp_list" &&
					h(
						"button",
						{
							className: "btn btn-green",
							disabled: savingPl || !(viewMode === "acc_push" ? recs.accPush.length : recs.ppPush.length),
							onClick: () => doSavePushPlaylist(false),
						},
						savingPl ? "写入中..." : "建单 Top15",
					),
				viewMode !== "bp_list" && activePl &&
					h(
						"button",
						{
							className: "btn btn-primary",
							disabled: savingPl || !(viewMode === "acc_push" ? recs.accPush.length : recs.ppPush.length),
							onClick: () => doSavePushPlaylist(true),
							title: `用 Top15 冲榜谱热覆盖当前歌单「${activePl.name}」(#${activePl.id})，自动先备份原单`,
						},
						savingPl ? "写入中..." : "热覆盖当前",
					),
			),
		),
		(rankErr || saveNote) &&
			h(
				"div",
				{ className: `notice-strip ${(rankErr || (saveNote && !saveNote.ok)) ? "err" : ""}` },
				rankErr && h("span", { className: "status-err" }, `排名查询: ${rankErr}`),
				saveNote && h("span", { className: saveNote.ok ? "status-ok" : "status-err" }, saveNote.text),
				h("span", { className: "spacer" }),
				saveNote?.ok && onJumpTab && h("button", { className: "btn btn-xs", onClick: () => onJumpTab("share") }, "前往歌单库"),
			),
		h(
			"div",
			{ className: "table-wrap" },
			viewMode === "pp_push"
				? (!recs.ppPush.length
					? h(
							"div",
							{ className: "empty" },
							h("div", { className: "empty-title" }, "当前门槛下暂无更高收益的 NM 候选谱面"),
							h("div", { className: "empty-desc" }, "可尝试将上方置信度切至「激进 ≥58」、切换至「BP200」基准，或在游戏 #maps 下载更多高星谱面。"),
						)
					: h(
							"table",
							null,
							h(
								"thead",
								null,
								h(
									"tr",
									null,
									h("th", { className: "ctr" }, "#"),
									h("th", null, "推荐谱面 / 星数变化"),
									h("th", { className: "ctr" }, "推荐倍速"),
									h("th", { className: "ctr" }, "快速评分"),
									h("th", { className: "num" }, "预计 Acc"),
									h("th", { className: "num" }, "单局预估 PP"),
									h("th", { className: "num" }, "净增 +ΔPP"),
									h("th", { className: "ctr" }, "目标位次 / 升名"),
									h("th", null, "推荐路径"),
								),
							),
							h(
								"tbody",
								null,
								recs.ppPush.map((it, i) => {
									const rk = estimateNewRank(rankInfo, it.deltaPp);
									return h(
										"tr",
										{ key: `ppp-${it.bid}-${it.rate}` },
										h("td", { className: `ctr rank ${i < 3 ? `rank-${i + 1}` : ""}` }, i + 1),
										h(
											"td",
											null,
											h("div", { className: "map-name", title: it.title }, it.title),
											h(
												"div",
												{ className: "map-ver" },
												`${it.version || `ID:${it.bid}`} · ★${it.sr.toFixed(2)} → 等效★${it.effSr.toFixed(2)} · ${fmtTime(it.durSec)}`,
												it.physicsTag && h("span", { className: "phys-tag" }, it.physicsTag),
												it.driftWarn && h("span", { className: "cliff", title: "曲长超出当前 Focus 稳态时间，后半段易漂移" }, it.driftWarn),
											),
										),
										h("td", { className: "ctr" }, h("span", { className: "pill" }, `${it.rate.toFixed(2)}x NM`)),
										h("td", { className: "ctr" }, h("span", { className: `pill ${it.passProb >= 88 ? "pill-pass" : "pill-risk"}` }, h("span", { className: `sdot ${it.passProb >= 88 ? "sdot-pass" : "sdot-risk"}` }), `${it.passProb}/100`)),
										h("td", { className: "num" }, `${it.predAcc.toFixed(2)}%`),
										h("td", { className: "num" }, it.curPp > 0 && h("span", { className: "xp-sub" }, `${it.curPp.toFixed(0)} → `), h("span", { className: "pp-main" }, `${it.estPp.toFixed(0)} pp`)),
										h("td", { className: "num mint-main" }, `+${it.deltaPp.toFixed(2)}`),
										h(
											"td",
											{ className: "ctr" },
											h("span", { className: "pill" }, `BP #${it.newRankInBp}`),
											rk && rk.gain > 0 && h("span", { className: "pill pill-pass", style: { marginLeft: "4px" } }, `${rk.approx ? "≈" : ""}↑${rk.gain}`),
										),
										h("td", { className: "xp-sub" }, it.tag),
									);
								}),
							),
						))
				: viewMode === "acc_push"
					? (!recs.accPush.length
						? h(
								"div",
								{ className: "empty" },
								h("div", { className: "empty-title" }, "当前 BP 内准度已非常扎实"),
								h("div", { className: "empty-desc" }, "未检测到准度明显低于模型预期的非 HR 谱面，建议切至「PP Push 推荐」拓展新谱面或更高倍速。"),
							)
						: h(
								"table",
								null,
								h(
									"thead",
									null,
									h(
										"tr",
										null,
										h("th", { className: "ctr" }, "原位"),
										h("th", null, "可推准度谱面 / 难度"),
										h("th", { className: "ctr" }, "倍速 / Mods"),
										h("th", { className: "num" }, "当前 → 目标 Acc"),
										h("th", { className: "ctr" }, "达成置信"),
										h("th", { className: "num" }, "当前 → 预估 PP"),
										h("th", { className: "num" }, "净增 +ΔPP"),
										h("th", { className: "num" }, "总准度增益"),
										h("th", { className: "ctr" }, "预计升名"),
									),
								),
								h(
									"tbody",
									null,
									recs.accPush.map((it) => {
										const rk = estimateNewRank(rankInfo, it.deltaPp);
										const hpCls = it.hitProb >= 65 ? "pill-pass" : it.hitProb >= 40 ? "pill-risk" : "pill-fluke";
										const hpDot = it.hitProb >= 65 ? "sdot-pass" : it.hitProb >= 40 ? "sdot-risk" : "sdot-fluke";
										return h(
											"tr",
											{ key: `accp-${it.bid}-${accTier}` },
											h("td", { className: "ctr rank" }, `#${it.bpIndex}`),
											h(
												"td",
												null,
												h("div", { className: "map-name", title: it.title }, it.title),
												h(
													"div",
													{ className: "map-ver" },
													`${it.version || `ID:${it.bid}`} · 历史 ${it.miss} miss`,
													it.physicsTag && h("span", { className: "phys-tag" }, it.physicsTag),
													it.driftWarn && h("span", { className: "cliff", title: "曲长超出当前 Focus 稳态时间，冲准易后程漂移" }, it.driftWarn),
												),
											),
											h("td", { className: "ctr" }, h("span", { className: "pill" }, `${it.rate.toFixed(2)}x ${it.mods}`)),
											h("td", { className: "num" }, `${it.curAcc.toFixed(2)}% → `, h("span", { className: "xp-main" }, `${it.targetAcc.toFixed(2)}%`), h("span", { className: "xp-sub" }, ` (+${it.accGap.toFixed(1)}%)`)),
											h("td", { className: "ctr" }, h("span", { className: `pill ${hpCls}` }, h("span", { className: `sdot ${hpDot}` }), `${it.hitProb}%`)),
											h("td", { className: "num" }, `${it.curPp.toFixed(0)} → `, h("span", { className: "pp-main" }, `${it.estPp.toFixed(0)} pp`)),
											h("td", { className: "num mint-main" }, `+${it.deltaPp.toFixed(2)}`),
											h("td", { className: "num" }, it.deltaAcc >= 0.001 ? `+${it.deltaAcc.toFixed(3)}%` : "-"),
											h("td", { className: "ctr" }, rk && rk.gain > 0 ? h("span", { className: "pill pill-pass" }, `${rk.approx ? "≈" : ""}↑${rk.gain}`) : h("span", { className: "xp-sub" }, `BP #${it.newRankInBp}`)),
										);
									}),
								),
							))
					: (!bpSlice.length
						? h("div", { className: "empty" }, h("div", { className: "empty-title" }, "暂无有效 PP 成绩记录"))
						: h(
								"table",
								null,
								h(
									"thead",
									null,
									h(
										"tr",
										null,
										h("th", { className: "ctr" }, "BP#"),
										h("th", null, "谱面 / 难度"),
										h("th", { className: "ctr" }, "Rate / Mods"),
										h("th", { className: "num" }, "准度 / Miss"),
										h("th", { className: "num" }, "原始 PP"),
										h("th", { className: "ctr" }, "权重"),
										h("th", { className: "num" }, "贡献加权 PP"),
										h("th", { className: "ctr" }, "准度空间"),
									),
								),
								h(
									"tbody",
									null,
									bpSlice.map((bp, i) => {
										const w = Math.pow(0.95, i);
										const pushable = bp.acc < 95.5 && !String(bp.mods || "").includes("HR");
										return h(
											"tr",
											{ key: `bp-${bp.bid}` },
											h("td", { className: `ctr rank ${i < 3 ? `rank-${i + 1}` : ""}` }, i + 1),
											h(
												"td",
												null,
												h("div", { className: "map-name", title: bp.title }, bp.title),
												h("div", { className: "map-ver" }, `${bp.version || `ID:${bp.bid}`}${bp.sr > 0 ? ` · ★${bp.sr.toFixed(2)}` : ""}`),
											),
											h("td", { className: "ctr" }, h("span", { className: "pill" }, `${bp.rate.toFixed(2)}x ${bp.mods || "NM"}`)),
											h("td", { className: "num" }, `${bp.acc.toFixed(2)}% · ${bp.miss}m`),
											h("td", { className: "num pp-main" }, `${bp.pp.toFixed(1)} pp`),
											h("td", { className: "ctr xp-sub" }, `${Math.round(w * 100)}%`),
											h("td", { className: "num" }, `${(bp.pp * w).toFixed(1)} pp`),
											h("td", { className: "ctr" }, pushable ? h("span", { className: "pill pill-xp" }, "可推准度") : h("span", { className: "xp-sub" }, "稳固")),
										);
									}),
								),
							)),
		),
	);
}

function ShareCodeTab({ data, onPlaylistsChanged, onNotifyAction }) {
	const playlists = data?.nativePlaylists || [];
	const [subView, setSubView] = React.useState("library"); // library | io | backups
	const [exportPlId, setExportPlId] = React.useState(() => data?.activePlaylistId || (playlists[0]?.id ?? ""));
	const [exportCode, setExportCode] = React.useState("");
	const [copyMsg, setCopyMsg] = React.useState("");
	const [expandedPlId, setExpandedPlId] = React.useState(null);

	const [importRaw, setImportRaw] = React.useState("");
	const [importName, setImportName] = React.useState("");
	const [importNote, setImportNote] = React.useState(null);
	const [busy, setBusy] = React.useState(false);
	const [backups, setBackups] = React.useState(() => loadPlaylistBackups());

	React.useEffect(() => {
		if (!playlists.some((p) => p.id === Number(exportPlId))) {
			setExportPlId(data?.activePlaylistId || (playlists[0]?.id ?? ""));
		}
	}, [data?.activePlaylistId, playlists.length]);

	const parsedImport = React.useMemo(() => {
		if (!importRaw.trim()) return { ok: false, empty: true };
		try {
			const clean = sanitizePlaylistCode(importRaw);
			const res = decodePlaylistCode(clean);
			const totalRuns = res.entries.reduce((s, e) => s + Math.max(1, Number(e.repeat || 1)), 0);
			const missingMaps = res.entries.filter((e) => !metaCache.has(Number(e.bid))).length;
			return { ok: true, data: { ...res, totalRuns, missingMaps } };
		} catch (e) {
			return { ok: false, error: e instanceof Error ? e.message : String(e) };
		}
	}, [importRaw]);

	React.useEffect(() => {
		if (parsedImport.ok && parsedImport.data?.name) {
			setImportName(parsedImport.data.name);
		}
	}, [parsedImport.ok, parsedImport.data?.name]);

	const doExportPl = async (pl, switchToIo = false) => {
		if (!pl || !pl.entries.length) {
			setCopyMsg("所选歌单为空");
			return;
		}
		const code = encodePlaylistCode({ name: pl.name, ruleset: pl.ruleset || data.ruleset, entries: pl.entries });
		setExportPlId(pl.id);
		setExportCode(code);
		const ok = await copyText(code);
		setCopyMsg(ok ? `已复制「${pl.name}」分享码（${pl.entries.length}条 / 共${pl.totalRuns}局）` : `已生成「${pl.name}」分享码，请在导出框全选复制`);
		if (switchToIo && !ok) setSubView("io");
	};

	const doExport = async () => {
		const pl = playlists.find((p) => p.id === Number(exportPlId));
		await doExportPl(pl, false);
	};

	const doColdCreatePlaylist = async ({ name, entries, totalRuns, sourceLabel }) => {
		if (!entries || !entries.length) {
			setImportNote({ ok: false, text: "歌单条目为空，无法写入。" });
			return;
		}
		setBusy(true);
		setImportNote(null);
		try {
			const runs = totalRuns || entries.reduce((s, e) => s + Math.max(1, Number(e.repeat || 1)), 0);
			const res = await saveNativePlaylist({
				name: String(name || "[SkillPilot] Imported").trim(),
				entries,
				characterId: data.characterId,
				ruleset: data.ruleset,
				repair:true,
			});
			setImportNote({
				ok: true,
				text: `${sourceLabel}完成：已新建不重名歌单「${res.name}」（#${res.id} · ${res.count} 条 / 共 ${runs} 局，已持久化落盘），重启游戏一次即可加载。`,
			});
			onNotifyAction?.({
				title: `已新建歌单「${res.name}」· 重启游戏生效`,
				body: `来源：${sourceLabel}。已写入 ${res.count} 条曲目（共 ${runs} 局，按 Speed 调整 ${res.adjusted} 条倍速，保留 Mods / 单曲重复次数并强制落盘 IndexedDB）。请重启一次 oss!idle，在 By Playlist 即可完整加载。`,
				backupCode: "",
			});
			onPlaylistsChanged?.();
		} catch (e) {
			setImportNote({ ok: false, text: e instanceof Error ? e.message : String(e) });
		} finally {
			setBusy(false);
		}
	};

	const doImportNew = async () => {
		if (!parsedImport.ok) return;
		await doColdCreatePlaylist({
			name: (importName || "").trim() || parsedImport.data.name,
			entries: parsedImport.data.entries,
			totalRuns: parsedImport.data.totalRuns,
			sourceLabel: "Base64 分享码冷启动导入",
		});
	};

	const doPasteClipboard = async () => {
		try {
			if (navigator.clipboard?.readText) {
				const txt = await navigator.clipboard.readText();
				if (txt) { setImportRaw(txt); setImportNote(null); }
				else setImportNote({ ok: false, text: "剪贴板为空，请先复制 SPPL1 分享码。" });
			} else {
				setImportNote({ ok: false, text: "当前环境不支持直接读取剪贴板，请点击输入框按 Ctrl+V 粘贴。" });
			}
		} catch {
			setImportNote({ ok: false, text: "剪贴板读取受限，请直接点击输入框按 Ctrl+V 粘贴。" });
		}
	};

	const repairCount=pl=>pl.entries.filter(e=>!e.follow && e.rate!==legalRate(e.rate,speedSteps(data.skillDetails.speed))).length;
	const doCloneHistoryPl = async (pl) => {
		await doColdCreatePlaylist({
			name: `${pl.name} (副本)`,
			entries: pl.entries,
			totalRuns: pl.totalRuns,
			sourceLabel: `历史歌单「${pl.name}」克隆`,
		});
	};

	const doHotApplyToActive = async (entries, label) => {
		if (!entries?.length || !activePl) return;
		setBusy(true);
		setImportNote(null);
		try {
			const res = await overwritePlaylistById({
				playlistId: activePl.id,
				entries,
				characterId: data.characterId,
				ruleset: data.ruleset,
				backupReason: `切换应用「${label}」前自动备份`,
			});
			setBackups(loadPlaylistBackups());
			setImportNote({ ok: true, text: `已将「${label}」热覆盖至当前歌单「${res.name}」（${res.count} 条，原单已备份）。约 2 秒后点底部 ↻ 即可热切换队列！` });
			onNotifyAction?.({
				title: `已切换覆盖当前歌单「${res.name}」· 2秒热刷新`,
				body: `已将「${label}」的 ${res.count} 条排布原位写入当前歌单并备份原单。By Playlist 挂机中约 2 秒后点底部播放条官方 ↻ 图标即完成整套歌单热切换！`,
				backupCode: res.backupRec?.code || "",
			});
			onPlaylistsChanged?.();
		} catch (e) {
			setImportNote({ ok: false, text: e instanceof Error ? e.message : String(e) });
		} finally {
			setBusy(false);
		}
	};

	const doRestoreBackup = async (b, hotOverwrite = false) => {
		try {
			const dec = decodePlaylistCode(sanitizePlaylistCode(b.code));
			if (hotOverwrite) {
				await doHotApplyToActive(dec.entries, `备份:${b.name}`);
			} else {
				await doColdCreatePlaylist({
					name: `${b.name} (还原)`,
					entries: dec.entries,
					sourceLabel: `备份「${b.name}」还原`,
				});
			}
		} catch (e) {
			setImportNote({ ok: false, text: e instanceof Error ? e.message : String(e) });
		}
	};

	const activePl = React.useMemo(() => resolveLiveHotTarget(data), [data?.nativePlaylists, data?.activePlaylistId, data?.activePlaylistSource]);

	const doImportOverwriteActive = async () => {
		if (!parsedImport.ok || !activePl) return;
		setBusy(true);
		setImportNote(null);
		try {
			const res = await overwritePlaylistById({
				playlistId: activePl.id,
				entries: parsedImport.data.entries,
				characterId: data.characterId,
				ruleset: data.ruleset,
				repair: true,
				backupReason: "Base64 分享码覆盖前自动备份",
			});
			setBackups(loadPlaylistBackups());
			setImportNote({
				ok: true,
				text: `已覆盖当前歌单「${res.name}」（#${res.id} · ${res.count} 条，原单已自动备份）。By Playlist 挂机中约 2 秒后点游戏底部播放条 ↻ 即可热刷新队列！`,
			});
			onNotifyAction?.({
				title: `已覆盖当前歌单「${res.name}」· 2秒热刷新队列`,
				body: `已用 Base64 分享码原位覆盖 ${res.count} 条排布并落盘，原歌单已存入历史备份箱。若当前正以 By Playlist 模式挂机，约 2 秒后点击游戏底部播放条弹出的官方 ↻ 图标即可一键热替换整条队列（无需重启）。`,
				backupCode: res.backupRec?.code || "",
			});
			onPlaylistsChanged?.();
		} catch (e) {
			setImportNote({ ok: false, text: e instanceof Error ? e.message : String(e) });
		} finally {
			setBusy(false);
		}
	};

	return h(
		"div",
		{ style: { display: "flex", flexDirection: "column", flex: 1, minHeight: 0, overflow: "hidden" } },
		h(
			"div",
			{ className: "ctrl-bar" },
			h(
				"div",
				{ className: "ctrl-row" },
				h(
					"div",
					{ className: "seg" },
					[
						["library", `本地歌单库 (${playlists.length})`],
						["io", "Base64 导入 / 导出"],
						["backups", `历史备份箱 (${backups.length})`],
					].map(([id, lbl]) => h("button", { key: id, className: subView === id ? "on" : "", onClick: () => setSubView(id) }, lbl)),
				),
				h("span", { className: "spacer" }),
				subView === "library" && h("button", { className: "btn btn-primary", onClick: () => setSubView("io") }, "导入分享码"),
				subView === "backups" && backups.length > 0 && h("button", { className: "btn btn-xs", onClick: () => { savePlaylistBackups([]); setBackups([]); } }, "清空备份箱"),
			),
		),
		(copyMsg || importNote) &&
			h(
				"div",
				{ className: `notice-strip ${(importNote && !importNote.ok) ? "err" : ""}` },
				copyMsg && h("span", { className: "status-ok" }, copyMsg),
				importNote && h("span", { className: importNote.ok ? "status-ok" : "status-err", style: { marginLeft: copyMsg ? "10px" : 0 } }, importNote.text),
			),
		subView === "io"
			? h(
					"div",
					{ className: "io-grid" },
					h(
						"div",
						{ className: "io-pane" },
						h("div", { className: "io-title" }, h("span", null, "导入 Base64 分享码 → 冷启动新建歌单"), h("button", { className: "btn btn-xs", onClick: doPasteClipboard }, "读取剪贴板")),
						h("textarea", {
							className: "code-box",
							value: importRaw,
							onMouseDown: grabFocus,
							onChange: (e) => { setImportRaw(e.target.value); setImportNote(null); },
							placeholder: "在此粘贴 SPPL1:... Base64 歌单分享码（自动兼容换行、空格与 URL-Safe Base64）",
						}),
						parsedImport.ok
							? h(
									"div",
									{ style: { display: "flex", flexDirection: "column", gap: "6px" } },
									h("span", { className: "status-ok" }, `解析通过：共 ${parsedImport.data.entries.length} 条 / ${parsedImport.data.totalRuns} 局 (${parsedImport.data.ruleset.toUpperCase()})${parsedImport.data.missingMaps ? ` · 本机未下载 ${parsedImport.data.missingMaps} 图` : ""}`),
									h(
										"div",
										{ style: { display: "flex", flexWrap: "wrap", gap: "4px", maxHeight: "64px", overflow: "auto" } },
										parsedImport.data.entries.slice(0, 8).map((e, idx) => {
											const m = metaCache.get(e.bid);
											const nm = m?.title ? m.title.slice(0, 22) : `#${e.bid}`;
											return h("span", { key: `${idx}-${e.bid}`, className: "pill" }, `${nm} ${e.rate.toFixed(2)}x${e.repeat > 1 ? ` ×${e.repeat}` : ""}`);
										}),
										parsedImport.data.entries.length > 8 && h("span", { className: "xp-sub" }, `...等 ${parsedImport.data.entries.length} 条`),
									),
								)
							: !parsedImport.empty && h("span", { className: "status-err" }, parsedImport.error),
						h(
							"div",
							{ className: "ctrl-row" },
							h("input", {
								type: "text",
								value: importName,
								onMouseDown: grabFocus,
								onChange: (e) => setImportName(e.target.value),
								placeholder: "新歌单名称（自动防重名）",
								style: { flex: 1, minWidth: "150px" },
							}),
							h("button", { className: "btn btn-green", disabled: busy || !parsedImport.ok, onClick: doImportNew, title: "作为不重名新歌单落盘，重启一次游戏生效" }, busy ? "写入中..." : "导入新歌单"),
							h(
								"button",
								{
									className: "btn btn-primary",
									disabled: busy || !parsedImport.ok || !activePl,
									onClick: doImportOverwriteActive,
									title: activePl ? `用该分享码原位覆盖当前歌单「${activePl.name}」(#${activePl.id})，自动先备份原单；By Playlist 挂机中 2 秒后点底部 ↻ 热刷新` : "未检测到可覆盖的当前歌单",
								},
								busy ? "写入中..." : "热覆盖",
							),
						),
					),
					h(
						"div",
						{ className: "io-pane" },
						h("div", { className: "io-title" }, h("span", null, "导出本地歌单 → SPPL1 Base64 分享码")),
						h(
							"div",
							{ className: "ctrl-row" },
							h(
								"select",
								{ value: exportPlId, onMouseDown: grabFocus, onChange: (e) => setExportPlId(Number(e.target.value)), style: { flex: 1 } },
								playlists.length
									? playlists.map((p) =>
											h("option", { key: p.id, value: p.id }, `${p.id === data.activePlaylistId ? "[当前] " : ""}${p.name} (${p.entries.length}条${p.totalRuns > p.entries.length ? `/共${p.totalRuns}局` : ""})`),
										)
									: h("option", { value: "" }, "暂无原生歌单"),
							),
							h("button", { className: "btn btn-primary", disabled: !playlists.length, onClick: doExport }, "生成并复制分享码"),
						),
						h("textarea", {
							className: "code-box",
							readOnly: true,
							value: exportCode,
							onMouseDown: grabFocus,
							onFocus: (e) => e.currentTarget.select(),
							placeholder: "选择任一本地歌单并点击「生成并复制分享码」，将输出包含完整倍速、Mods 与单曲重复次数的 SPPL1 字符串。",
						}),
					),
				)
			: subView === "backups"
				? h(
						"div",
						{ className: "table-wrap" },
						!backups.length
							? h(
									"div",
									{ className: "empty" },
									h("div", { className: "empty-title" }, "备份箱为空"),
									h("div", { className: "empty-desc" }, "历史自动备份记录会保留在此处；你也可以随时在「本地歌单库」点击「复制码」导出任意歌单备份。"),
								)
							: h(
									"table",
									null,
									h(
										"thead",
										null,
										h(
											"tr",
											null,
											h("th", null, "备份时间"),
											h("th", null, "原歌单名称"),
											h("th", { className: "ctr" }, "曲目数"),
											h("th", null, "备份备注"),
											h("th", { className: "ctr" }, "操作"),
										),
									),
									h(
										"tbody",
										null,
										backups.map((b) =>
											h(
												"tr",
												{ key: b.id },
												h("td", { className: "xp-sub" }, fmtDateTime(b.savedAt)),
												h("td", { className: "map-name" }, b.name),
												h("td", { className: "ctr" }, `${b.count} 条`),
												h("td", { className: "xp-sub" }, b.reason),
												h(
													"td",
													{ className: "ctr" },
													h("button", { className: "btn btn-xs", style: { marginRight: "5px" }, onClick: async () => { await copyText(b.code); setCopyMsg(`已复制备份「${b.name}」`); } }, "复制码"),
													h("button", { className: "btn btn-xs", style: { marginRight: "5px" }, onClick: () => { setImportRaw(b.code); setImportName(b.name); setSubView("io"); } }, "载入编辑"),
													h("button", { className: "btn btn-xs btn-green", style: { marginRight: "5px" }, disabled: busy, onClick: () => doRestoreBackup(b, false) }, "还原新单"),
													activePl && h("button", { className: "btn btn-xs btn-primary", disabled: busy, onClick: () => doRestoreBackup(b, true), title: `直接热覆盖还原至当前歌单「${activePl.name}」` }, "热覆盖当前"),
												),
											),
										),
									),
								),
					)
				: h(
						"div",
						{ className: "table-wrap" },
						!playlists.length
							? h(
									"div",
									{ className: "empty" },
									h("div", { className: "empty-title" }, "本地数据库暂无已保存歌单"),
									h("div", { className: "empty-desc" }, "可在「Peak 智能编排」生成歌单，或在「Base64 导入 / 导出」粘贴分享码创建。"),
								)
							: h(
									"table",
									null,
									h(
										"thead",
										null,
										h(
											"tr",
											null,
											h("th", null, "歌单名称"),
											h("th", { className: "ctr" }, "模式"),
											h("th", { className: "ctr" }, "曲目条数 / 总局数"),
											h("th", { className: "ctr" }, "更新时间"),
											h("th", { className: "ctr" }, "明细 / 分享 / 克隆"),
										),
									),
									h(
										"tbody",
										null,
										playlists.flatMap((pl) => {
											const isExp = expandedPlId === pl.id;
											const mainRow = h(
												"tr",
												{ key: `pl-${pl.id}`, className: pl.id === data.activePlaylistId ? "row-live" : undefined },
												h(
													"td",
													null,
													h(
														"div",
														{ className: "map-name" },
														pl.id === data.activePlaylistId && h("span", { className: "badge", style: { marginRight: "6px" } }, "当前活跃"),
														pl.name,
													),
												),
												h("td", { className: "ctr xp-sub" }, (pl.ruleset || "").toUpperCase()),
												h(
													"td",
													{ className: "ctr" },
													h("span", { className: "pill" }, `${pl.entries.length} 条 · 共 ${pl.totalRuns} 局`),
													pl.maxRepeat > 1 && h("span", { className: "pill pill-xp", style: { marginLeft: "5px" } }, `最高 ×${pl.maxRepeat}`),
												),
												h("td", { className: "ctr xp-sub" }, pl.createdAt ? fmtDateTime(pl.createdAt) : "-"),
												h(
													"td",
													{ className: "ctr" },
													h("button", { className: "btn btn-xs", style: { marginRight: "5px" }, onClick: () => setExpandedPlId(isExp ? null : pl.id) }, isExp ? "收起明细" : "展开明细"),
													h("button", { className: "btn btn-xs", style: { marginRight: "5px" }, disabled: !pl.entries.length, onClick: () => doExportPl(pl, true) }, "复制分享码"),
													h("button", { className: "btn btn-xs btn-green", style: { marginRight: "5px" }, disabled: busy || !pl.entries.length, onClick: () => doCloneHistoryPl(pl) },repairCount(pl)?"修复倍速并复制 ("+repairCount(pl)+")":"克隆"),
													activePl && pl.id !== activePl.id && h("button", { className: "btn btn-xs btn-primary", disabled: busy || !pl.entries.length, onClick: () => doHotApplyToActive(pl.entries, pl.name), title: `将此歌单热覆盖到当前活跃歌单「${activePl.name}」(#${activePl.id})，2秒后点底部 ↻ 即完成一键切换` }, "热应用"),
												),
											);
											if (!isExp) return [mainRow];
											const detailRow = h(
												"tr",
												{ key: `pl-det-${pl.id}` },
												h(
													"td",
													{ colSpan: 5, style: { background: "#111119", padding: "9px 12px" } },
													!pl.entries.length
														? h("span", { className: "xp-sub" }, "该歌单为空")
														: h(
																"div",
																{ style: { display: "flex", flexWrap: "wrap", gap: "5px" } },
																pl.entries.map((e, i) => {
																	const m = metaCache.get(e.bid);
																	const nm = m?.title ? `${m.title}${m.version ? ` [${m.version}]` : ""}` : `#${e.bid}`;
																	return h(
																		"span",
																		{ key: `${i}-${e.bid}`, className: `pill ${e.repeat > 1 ? "pill-xp" : ""}`, title: nm },
																		`#${i + 1} ${nm.slice(0, 26)} · ${e.rate.toFixed(2)}x ${e.mods || "NM"} · ×${e.repeat}`,
																	);
																}),
															),
												),
											);
											return [mainRow, detailRow];
										}),
									),
								),
					),
	);
}

// ─── Dedicated Skills, Prestige & Genes (Climaxx / Overdrive) Tab (Carbon v2.0.0 UI) ───

const SP_7K_GENETICS_CATALOG = {"accuracy":[{"id":"talented","name":"Talented","zh":"天资","tag":"基础","desc":"提升 Accuracy 经验倍率（随基因环强度放大）","p":"","max":5,"base":true},{"id":"perfectPitch","name":"Perfect pitch","zh":"绝对音感","tag":"基础","desc":"强化 Accuracy 技能树核心收益","p":"","max":5,"base":true},{"id":"calibrated","name":"Calibrated","zh":"精准校准","tag":"准度","desc":"失误偏移按键减少 {v}%（收益递增收敛）","p":"","max":3,"per":30,"dim":1},{"id":"cleanStart","name":"Clean start","zh":"平稳开局","tag":"准度","desc":"开局前 {v} 个键保底不差于 Great","p":"calibrated","max":5,"per":5},{"id":"perfectStart","name":"Perfect start","zh":"完美开局","tag":"准度","desc":"开局前 {v} 个键保底不差于 Perfect","p":"cleanStart","max":5,"per":5},{"id":"marvelousStart","name":"Marvelous start","zh":"彩光开局","tag":"准度","desc":"开局前 {v} 个键必出 Marvelous","p":"perfectStart","max":5,"per":5},{"id":"learner","name":"Learner","zh":"熟能生巧","tag":"准度","desc":"同图每打 10 次 +1 级 Accuracy 有效级，最高 +{v} 级","p":"cleanStart","max":5,"per":1},{"id":"busyHands","name":"Busy hands","zh":"忙碌双手","tag":"准度","desc":"高密度按键场景下的准度惩罚降低 {v}%","p":"calibrated","max":5,"per":10},{"id":"outerFingers","name":"Outer fingers","zh":"外指强化","tag":"准度","desc":"外侧键位（无名指/小指）准度等效提升 +{v} 级","p":"","max":3,"per":1},{"id":"chordCohesion","name":"Chord cohesion","zh":"多押齐鸣","tag":"准度","desc":"{v}% 概率将同一拍多押视作整体统一判定","p":"outerFingers","max":5,"per":5}],"ln":[{"id":"tailChaser","name":"Tail chaser","zh":"追尾者","tag":"基础","desc":"提升 LN 经验倍率（随基因环强度放大）","p":"","max":5,"base":true},{"id":"holdout","name":"Holdout","zh":"持久按压","tag":"基础","desc":"强化 LN 技能树核心收益","p":"","max":5,"base":true},{"id":"lnSpecialist","name":"LN specialist","zh":"面条专家","tag":"挂机XP","desc":"LN 谱面额外提供 +{v}% LN 经验值","p":"tailChaser","max":5,"per":10},{"id":"lightTouch","name":"Light touch","zh":"轻触松手","tag":"LN","desc":"粗糙松手失误减少 {v}%（收益递增收敛）","p":"","max":3,"per":30,"dim":1},{"id":"shieldBreaker","name":"Short holds","zh":"短面克星","tag":"LN","desc":"短面条按过头概率降低 {v}%","p":"lightTouch","max":5,"per":15},{"id":"patience","name":"Patience","zh":"稳住尾判","tag":"LN","desc":"长面条过早松手概率降低 {v}%","p":"lightTouch","max":5,"per":15},{"id":"letGoTogether","name":"Let go together","zh":"同步松手","tag":"LN","desc":"多条面条同时尾判松手更稳，误差降 {v}%","p":"","max":5,"per":10},{"id":"cleanLift","name":"Clean lift","zh":"干脆抬指","tag":"LN","desc":"面条尾判抬指干扰相邻键的概率降低 {v}%","p":"letGoTogether","max":5,"per":10},{"id":"lnFlow","name":"LN flow","zh":"面条流畅","tag":"LN","desc":"面条段密度上限提升 +{v}% 后才开始掉尾判","p":"","max":5,"per":2},{"id":"holdOn","name":"Hold on","zh":"紧握不放","tag":"LN","desc":"高压段按住面条时不易断尾，稳定性 +{v}%","p":"lnFlow","max":5,"per":10}],"independence":[{"id":"ambidextrous","name":"Ambidextrous","zh":"左右互搏","tag":"基础","desc":"提升 Independence 经验倍率（随基因环强度放大）","p":"","max":5,"base":true},{"id":"twoMinds","name":"Two minds","zh":"一心二用","tag":"基础","desc":"强化 Independence 技能树核心收益","p":"","max":5,"base":true},{"id":"splitFocus","name":"Split focus","zh":"分心控键","tag":"交互","desc":"按住面条时点按单键难度降低 {v}%","p":"","max":5,"per":1},{"id":"handsApart","name":"Hands apart","zh":"双手独立","tag":"交互","desc":"一手按面条时另一手点按干扰降低 {v}%","p":"splitFocus","max":5,"per":10},{"id":"fullHands","name":"Full hands","zh":"满手操作","tag":"交互","desc":"同时按住 2 条及以上面条时点按难度降 {v}%","p":"splitFocus","max":5,"per":1.5},{"id":"looseFingers","name":"Loose fingers","zh":"灵活指节","tag":"交互","desc":"同手相邻手指同时操作阻力降低 {v}%","p":"","max":5,"per":4},{"id":"firmGrip","name":"Firm grip","zh":"稳固抓力","tag":"交互","desc":"高复合按压时手指不打滑，稳定性 +{v}%","p":"looseFingers","max":5,"per":10},{"id":"inversePress","name":"Inverse","zh":"反面精控","tag":"交互","desc":"反面/高密度空隙抬指再按精度提升 {v}%","p":"","max":5,"per":10},{"id":"composure","name":"Composure","zh":"临危不乱","tag":"防暴死","desc":"双手超载时打结（tangle）概率降低 {v}%","p":"","max":5,"per":10},{"id":"safeFumble","name":"Safe fumble","zh":"安全失误","tag":"防暴死","desc":"双手打结时 {v}% 更倾向早松面条而非直接 Miss","p":"composure","max":5,"per":10},{"id":"regroup","name":"Regroup","zh":"迅速重整","tag":"防暴死","desc":"打结失误后双手恢复镇定速度提升 {v}%","p":"composure","max":5,"per":10}],"speed":[{"id":"adrenaline","name":"Adrenaline","zh":"肾上腺素","tag":"基础","desc":"提升 Speed 经验倍率（随基因环强度放大）","p":"","max":5,"base":true},{"id":"rush","name":"Rush","zh":"疾风突进","tag":"基础","desc":"强化 Speed 技能树核心收益","p":"","max":5,"base":true},{"id":"quickFingers","name":"Manip","zh":"糊键救场","tag":"防暴死","desc":"超出当前手速上限时 Miss 减少 {v}%","p":"","max":5,"per":2},{"id":"cleanStreams","name":"Still sharp","zh":"疲而不乱","tag":"准度","desc":"手部疲劳时损失的准度减少 {v}%","p":"quickFingers","max":5,"per":2.5},{"id":"pacing","name":"Pacing","zh":"节奏分配","tag":"高速","desc":"超限高速段内手部变累的速度减慢 {v}%","p":"","max":5,"per":4},{"id":"secondHand","name":"Second hand","zh":"高速回气","tag":"高速","desc":"切流过程中仍保留 {v}% 休息恢复速率","p":"pacing","max":5,"per":1.5},{"id":"ceiling","name":"Ceiling","zh":"疲劳上限","tag":"高速","desc":"单局内手部最大疲劳上限降低 {v}%","p":"secondHand","max":5,"per":1},{"id":"topSpeed","name":"Top speed","zh":"极限手速","tag":"高速","desc":"双手绝对手速上限提高 +{v}%","p":"","max":5,"per":0.15},{"id":"comfortZone","name":"Comfort zone","zh":"舒适区扩展","tag":"高速","desc":"高出 {v}% 速度的切流仍视为舒适区","p":"topSpeed","max":5,"per":1},{"id":"rollingHands","name":"Rolling hands","zh":"滚键顺滑","tag":"高速","desc":"楼梯/滚键切换顺滑度提升 {v}%","p":"","max":5,"per":10},{"id":"chordPress","name":"Chord press","zh":"高速多押","tag":"高速","desc":"高速段内夹杂多押的失误惩罚降低 {v}%","p":"rollingHands","max":5,"per":10}],"stamina":[{"id":"marathoner","name":"Marathoner","zh":"马拉松","tag":"基础","desc":"提升 Stamina 经验倍率（随基因环强度放大）","p":"","max":5,"base":true},{"id":"longHaul","name":"Long haul","zh":"持久战","tag":"基础","desc":"强化 Stamina 技能树核心收益","p":"","max":5,"base":true},{"id":"slowBurn","name":"Slow burn","zh":"慢燃耐力","tag":"耐力","desc":"高密度段落耐力消耗减慢 {v}%","p":"","max":5,"per":5},{"id":"secondBreath","name":"Second breath","zh":"二次换气","tag":"耐力","desc":"从高耗能段落恢复耐力的速度提升 {v}%","p":"slowBurn","max":5,"per":7.5},{"id":"chordEndurance","name":"Chord endurance","zh":"多押续航","tag":"耐力","desc":"多押密集段的耐力损耗降低 {v}%","p":"slowBurn","max":5,"per":5},{"id":"deepLungs","name":"Deep lungs","zh":"深肺活量","tag":"耐力","desc":"单局内耐力续航时间延长 +{v} 秒","p":"","max":5,"per":60},{"id":"restStops","name":"Rest stops","zh":"间隙回蓝","tag":"耐力","desc":"曲中轻松段落的耐力恢复效果提升 {v}%","p":"deepLungs","max":5,"per":20},{"id":"lowGear","name":"Low gear","zh":"低档节能","tag":"耐力","desc":"中低密度段几乎不耗耐力，节能 +{v}%","p":"restStops","max":5,"per":15},{"id":"ironWrists","name":"Iron wrists","zh":"钢铁手腕","tag":"耐力","desc":"极限疲劳下仍保底留存更高发挥强度（+{v}%）","p":"lowGear","max":3,"per":30,"dim":1},{"id":"longSets","name":"Hardened","zh":"长程连打","tag":"热身控温","desc":"全局热身/疲劳累积速率降低 {v}%（抗 Pushing 神技）","p":"","max":5,"per":5},{"id":"wellRested","name":"Well rested","zh":"高效休息","tag":"热身控温","desc":"超过 Peak 后局间休息降温速度加快 +{v}%","p":"longSets","max":5,"per":10},{"id":"quickWarmup","name":"Quick warm-up","zh":"快速热身","tag":"热身控温","desc":"开局进入 Peak 状态所需热身时间缩短 {v}%","p":"longSets","max":5,"per":10},{"id":"stayWarm","name":"Stay warm","zh":"保温恒态","tag":"热身控温","desc":"Peak 舒适区间持续时长延长 +{v} 分钟","p":"quickWarmup","max":5,"per":10}],"jacks":[{"id":"hammer","name":"Hammer","zh":"重锤","tag":"基础","desc":"提升 Jacks 经验倍率（随基因环强度放大）","p":"","max":5,"base":true},{"id":"anvil","name":"Anvil","zh":"铁砧","tag":"基础","desc":"强化 Jacks 技能树核心收益","p":"","max":5,"base":true},{"id":"anchor","name":"Anchor","zh":"锚点稳定","tag":"纵连","desc":"高速纵连中落后掉拍的概率降低 {v}%","p":"","max":5,"per":5},{"id":"bounce","name":"Bounce","zh":"弹性追拍","tag":"纵连","desc":"纵连落后时追回节奏的概率提升 +{v}%","p":"anchor","max":5,"per":15},{"id":"freshFingers","name":"Fresh fingers","zh":"清新指力","tag":"纵连","desc":"连续纵连引发的手指局部疲劳降低 {v}%","p":"","max":5,"per":3},{"id":"shortRest","name":"Short rest","zh":"瞬息回力","tag":"纵连","desc":"两段纵连之间的短暂空隙回力加速 +{v}%","p":"freshFingers","max":5,"per":1.2},{"id":"jackCeiling","name":"Jack ceiling","zh":"纵连上限","tag":"纵连","desc":"单指高速纵连极限频率提升 +{v}%","p":"","max":5,"per":0.25},{"id":"easyJacks","name":"Easy jacks","zh":"轻快纵连","tag":"纵连","desc":"中低速纵连的准度与稳定性提升 +{v}%","p":"jackCeiling","max":5,"per":1.2},{"id":"chordjack","name":"Chordjack","zh":"叠键重锤","tag":"纵连","desc":"多押叠键（Chordjack）失误率降低 {v}%","p":"","max":5,"per":5},{"id":"pump","name":"Pump","zh":"持续轰击","tag":"纵连","desc":"长段叠键耐力与节奏维持能力 +{v}%","p":"chordjack","max":5,"per":1},{"id":"trainedFingers","name":"Trained fingers","zh":"均指特训","tag":"纵连","desc":"弱势手指纵连上限补强 +{v}%","p":"","max":5,"per":2},{"id":"strongMiddle","name":"Strong middle","zh":"铁拇指","tag":"纵连","desc":"7K 中间键（4轨）纵连不再成为短板","p":"trainedFingers","max":1}],"technical":[{"id":"sightReader","name":"Sight reader","zh":"初见读谱","tag":"基础","desc":"提升 Technical 经验倍率（随基因环强度放大）","p":"","max":5,"base":true},{"id":"secondGlance","name":"Second glance","zh":"二次审视","tag":"基础","desc":"强化 Technical 技能树核心收益","p":"","max":5,"base":true},{"id":"patternSense","name":"Pattern sense","zh":"排布直觉","tag":"读谱","desc":"从复杂排布失误中恢复速度加快 +{v}%","p":"","max":5,"per":1},{"id":"steadyEyes","name":"Steady eyes","zh":"稳健动态视力","tag":"防暴死","desc":"超出读谱上限的怪排布 Miss 减少 {v}%","p":"patternSense","max":5,"per":12},{"id":"rhythmSense","name":"Rhythm sense","zh":"节奏感知","tag":"读谱","desc":"变速/切分复杂节奏型的判定误差降低 {v}%","p":"","max":5,"per":1.5},{"id":"offBeat","name":"Off-beat","zh":"反拍掌控","tag":"读谱","desc":"弱拍/反拍音符的准度偏移降低 {v}%","p":"rhythmSense","max":5,"per":1},{"id":"twoRhythms","name":"Two rhythms","zh":"双轨复节奏","tag":"读谱","desc":"左右手不同节奏型（复节奏）干扰降低 {v}%","p":"rhythmSense","max":5,"per":5},{"id":"shapeReading","name":"Shape reading","zh":"形状识别","tag":"读谱","desc":"快速识别常见多押形状，读谱负担降 {v}%","p":"","max":5,"per":1},{"id":"trillHands","name":"Trill hands","zh":"交互读谱","tag":"读谱","desc":"复杂交互/分叉交互排布稳定性 +{v}%","p":"shapeReading","max":5,"per":1.5},{"id":"settleIn","name":"Settle in","zh":"进入状态","tag":"读谱","desc":"连续读完前 {v} 个和弦形状后立刻进入读谱稳态","p":"shapeReading","max":3,"per":1},{"id":"familiarShapes","name":"Familiar shapes","zh":"熟悉键型","tag":"读谱","desc":"单局内额外记住最近 {v} 种高频和弦键型","p":"settleIn","max":5,"per":3},{"id":"graceNotes","name":"Grace notes","zh":"装饰音处理","tag":"读谱","desc":"微偏移装饰音（Grace Notes）误判率降 {v}%","p":"","max":5,"per":5}],"sv":[{"id":"waveRider","name":"Wave rider","zh":"踏浪者","tag":"基础","desc":"提升 SV 经验倍率（随基因环强度放大）","p":"","max":5,"base":true},{"id":"undertow","name":"Undertow","zh":"暗流掌控","tag":"基础","desc":"强化 SV 技能树核心收益","p":"","max":5,"base":true},{"id":"speedReader","name":"Speed reader","zh":"高速突袭读谱","tag":"SV","desc":"突然加速冲来的 SV 音符难度降 {v}%","p":"","max":5,"per":0.2},{"id":"brake","name":"Brake","zh":"急刹掌控","tag":"SV","desc":"骤降减速 SV 音符的判定难度降 {v}%","p":"speedReader","max":5,"per":0.5},{"id":"lateLook","name":"Late look","zh":"高位抗干扰","tag":"SV","desc":"屏幕上方剧烈变速视觉干扰降低 {v}%","p":"speedReader","max":5,"per":0.2},{"id":"dejaVu","name":"Déjà vu","zh":"似曾相识","tag":"SV","desc":"{v}% 概率认出曲目更早出现过的相同 SV 段","p":"","max":5,"per":3},{"id":"looseMatch","name":"Loose match","zh":"模糊匹配","tag":"SV","desc":"SV 段差异放宽 {v}% 仍可按重复段处理","p":"dejaVu","max":5,"per":0.5},{"id":"oldNews","name":"Old news","zh":"轻车熟路","tag":"SV","desc":"识别出的重复 SV 段难度进一步降低 {v}%","p":"dejaVu","max":5,"per":2},{"id":"shakeItOff","name":"Shake it off","zh":"甩开晕眩","tag":"SV","desc":"离开 SV 段后的视觉/节奏恢复加速 +{v}%","p":"","max":5,"per":0.25},{"id":"softLanding","name":"Soft landing","zh":"软着陆","tag":"防暴死","desc":"超限 SV 段内的 Miss 概率降低 {v}%","p":"shakeItOff","max":5,"per":0.25},{"id":"svSurfer","name":"SV surfer","zh":"SV 冲浪","tag":"准度","desc":"SV 导致的早判/晚判准度漂移减少 {v}%","p":"softLanding","max":5,"per":5}],"memory":[{"id":"thoroughLearner","name":"Thorough learner","zh":"深度学习","tag":"基础","desc":"提升 Memory 经验倍率（随基因环强度放大）","p":"","max":5,"base":true},{"id":"prodigy","name":"Prodigy","zh":"过目不忘","tag":"基础","desc":"强化 Memory 技能树核心收益","p":"","max":5,"base":true},{"id":"beatmapStudy","name":"Beatmap study","zh":"谱面研读","tag":"记谱","desc":"单张谱面记忆学习速度加快 +{v}%","p":"","max":5,"per":10},{"id":"learnFromFailure","name":"Learn from failure","zh":"败中求进","tag":"记谱","desc":"即使 Fail 也能获得相当于 Pass {v}% 的记谱进度","p":"beatmapStudy","max":5,"per":20},{"id":"educatedGuess","name":"Educated guess","zh":"举一反三","tag":"记谱","desc":"打一张图顺带记住同曲集其他难度 {v}% 进度","p":"beatmapStudy","max":5,"per":10},{"id":"mapperAdvantage","name":"Mapper advantage","zh":"熟图师加成","tag":"记谱","desc":"熟悉作者（Mapper）的谱面学习速度 +{v}%","p":"educatedGuess","max":5,"per":10},{"id":"longMemory","name":"Long memory","zh":"长期记忆","tag":"记谱","desc":"已记忆谱面的遗忘衰减速度减慢 {v}%","p":"","max":5,"per":10},{"id":"personalFavorites","name":"Personal favorites","zh":"常驻收藏","tag":"记谱","desc":"锁定 {v} 张最爱谱面永不遗忘","p":"longMemory","max":5,"per":1},{"id":"muscleMemory","name":"Muscle memory","zh":"肌肉记忆","tag":"记谱","desc":"Memory 转生后仍保留 {v}% 已学谱面记忆","p":"longMemory","max":5,"per":10},{"id":"accurateMemory","name":"Accurate memory","zh":"精准回忆","tag":"准度","desc":"已熟记谱面额外获得 +{v} 级准度加成","p":"muscleMemory","max":5,"per":1}],"focus":[{"id":"deepFocus","name":"Deep focus","zh":"深度专注","tag":"基础","desc":"提升 Focus 经验倍率（随基因环强度放大）","p":"","max":5,"base":true},{"id":"inTheZone","name":"In the zone","zh":"心流之境","tag":"基础","desc":"强化 Focus 技能树核心收益","p":"","max":5,"base":true},{"id":"steady","name":"Steady","zh":"稳如磐石","tag":"防断连","desc":"局内突发手抖/断连（Choke）概率降 {v}%","p":"","max":5,"per":10},{"id":"smallChokes","name":"Small chokes","zh":"轻微失误","tag":"准度","desc":"发生断连时引发的后续准度偏移减少 {v}%","p":"steady","max":5,"per":10},{"id":"cleanReleases","name":"Clean releases","zh":"不断尾判","tag":"LN","desc":"发生断连时绝不连累正在按住的面条尾判","p":"smallChokes","max":1},{"id":"unshakeable","name":"Unshakeable","zh":"心如止水","tag":"防暴死","desc":"高压难段中手抖变成 Miss 的概率降 {v}%","p":"","max":5,"per":10},{"id":"thickSkin","name":"Thick skin","zh":"大心脏","tag":"防断连","desc":"段落难度需高出 {v}% 才会动摇你的心态","p":"unshakeable","max":5,"per":4},{"id":"flowState","name":"Flow state","zh":"连击心流","tag":"防断连","desc":"达成 100+ Combo 后断连概率降低 {v}%","p":"","max":5,"per":5},{"id":"clutch","name":"Clutch","zh":"残局大心脏","tag":"防暴死","desc":"曲目最后 {v}% 段落内，断连变 Miss 概率降 {v}%","p":"flowState","max":5,"per":10},{"id":"attentionSpan","name":"Attention span","zh":"专注时长","tag":"防漂移","desc":"长曲开始走神漂移前的稳态时间延长 +{v} 秒","p":"","max":5,"per":5},{"id":"slowFade","name":"Slow fade","zh":"缓步衰减","tag":"防漂移","desc":"专注开始滑坡后的衰减速度减慢 {v}%","p":"attentionSpan","max":5,"per":20},{"id":"steadyHands","name":"Steady hands","zh":"稳手抗抖","tag":"准度","desc":"走神后判定来回大幅摇摆幅度降低 {v}%","p":"","max":5,"per":10},{"id":"anchored","name":"Anchored","zh":"锚定中心","tag":"准度","desc":"走神后判定整体偏早/偏晚漂移量减少 {v}%","p":"steadyHands","max":5,"per":10},{"id":"secondWind","name":"Second wind","zh":"间奏回神","tag":"防漂移","desc":"曲中 ≥5 秒休息段可恢复 +{v} 秒专注时长","p":"","max":5,"per":5},{"id":"freshStart","name":"Fresh start","zh":"满血重启","tag":"防漂移","desc":"曲中 ≥15 秒长休息段直接全额回满专注状态","p":"secondWind","max":1}]};

function spFmtGeneVal(node, lv, ringStrength = 1) {
	if (!node || !node.per) return null;
	const effLv = Math.max(0, Number(lv || 0)) * (ringStrength > 0 ? ringStrength : 1);
	if (effLv <= 0) return 0;
	if (node.dim) {
		const pct = 100 * (1 - Math.pow(1 - node.per / 100, effLv));
		return Math.round(pct * 10) / 10;
	}
	return Math.round(node.per * effLv * 100) / 100;
}

function spRenderGeneDesc(node, curLv, ringStrength) {
	const d = String(node.desc || "");
	if (!d.includes("{v}")) return d;
	const perV = node.per != null ? node.per : 1;
	const maxV = spFmtGeneVal(node, node.max, ringStrength > 0 ? ringStrength : 1);
	if (curLv > 0) {
		const curV = spFmtGeneVal(node, curLv, ringStrength > 0 ? ringStrength : 1);
		return d.replace(/\{v\}/g, `${curV} (满级 ${maxV})`);
	}
	return d.replace(/\{v\}/g, node.dim ? `约 ${perV}%/档 → 满级 ${maxV}` : `${perV}/级 → 满级 ${maxV}`);
}

function SkillsGenesTab({ data, host, liveWarmup, onFocusSkillPlanner, onProfileSynced }) {
	const skills = data?.skills || SKILLS_7K;
	const [subView, setSubView] = React.useState("eta"); // eta | genes
	const [treeSkill, setTreeSkill] = React.useState("accuracy");
	const [treeQuery, setTreeQuery] = React.useState("");
	const [treeTag, setTreeTag] = React.useState("all");
	const [inspSkill, setInspSkill] = React.useState("focus");
	const [simRingMode, setSimRingMode] = React.useState(false);
	const [goalMode, setGoalMode] = React.useState("prestige"); // next | prestige | smart | target
	const [smartAlgo, setSmartAlgo] = React.useState(() => {
		try {
			const s = localStorage.getItem("smartupgrades_method");
			return s === "optimal_routes" ? "optimal_routes" : "farmhelper";
		} catch { return "farmhelper"; }
	});
	const [targetLvStr, setTargetLvStr] = React.useState("100");
	const [paceSrc, setPaceSrc] = React.useState("queue"); // queue | h1 | h24 | session | playlist
	const [selPlId, setSelPlId] = React.useState(() => String(data?.nativePlaylists?.[0]?.id || ""));
	const [apiProfile, setApiProfile] = React.useState(() => data?.liveProfile || (charApiCache.payload || null));
	const [syncing, setSyncing] = React.useState(false);
	const [syncErr, setSyncErr] = React.useState("");
	const [liveTick, setLiveTick] = React.useState(0);

	React.useEffect(() => {
		if (data?.liveProfile) setApiProfile(data.liveProfile);
	}, [data?.liveProfile]);

	const playlists = data?.nativePlaylists || [];
	React.useEffect(() => {
		if (!playlists.some((p) => String(p.id) === String(selPlId))) {
			setSelPlId(playlists[0]?.id != null ? String(playlists[0].id) : "");
		}
	}, [playlists, selPlId]);

	const liveState = React.useMemo(() => {
		try { return host?.state?.current?.() || {}; } catch { return {}; }
	}, [host, data?.updatedAt, liveTick, subView]);

	const liveQueue = React.useMemo(
		() => readLiveQueueReadOnly(data?.ruleset),
		[data?.ruleset, data?.updatedAt, paceSrc, liveTick],
	);

	const doSyncApi = async () => {
		setSyncing(true);
		setSyncErr("");
		setLiveTick((v) => v + 1);
		try {
			const snap = await fetchCharacterFullSnapshot(host, data?.characterId, data?.ruleset, true);
			setApiProfile(snap);
			onProfileSynced?.(snap);
		} catch (e) {
			setSyncErr(e instanceof Error ? e.message : String(e));
		} finally {
			setSyncing(false);
		}
	};

	// Subscribe directly to host.state changes while Progression tab is mounted + auto-sync fresh /me on mount (>6s stale)
	React.useEffect(() => {
		if (typeof host?.state?.watch !== "function") return undefined;
		let lastSig = "";
		return host.state.watch(() => {
			const m = spReadLiveStateSkillsMap(host);
			const sig = skills.map((k) => {
				const s = m.get(k);
				return s ? `${s.prestige ?? ""}:${s.upgrades ?? ""}:${s.xp_level ?? s.level ?? ""}` : "";
			}).join("|");
			if (sig !== lastSig) {
				lastSig = sig;
				setLiveTick((v) => v + 1);
			}
		});
	}, [host, skills]);

	React.useEffect(() => {
		const ageMs = Date.now() - Number(apiProfile?.fetchedAt || data?.liveProfile?.fetchedAt || 0);
		if (ageMs > 6000 && !syncing) {
			doSyncApi();
		}
	}, [data?.characterId, data?.ruleset]);

	// Merge skill stats from live host.state.skills / host.api.me / local SQLite (strictly xp_level-aware & freshness-ordered!)
	const mergedSkills = React.useMemo(() => {
		const out = {};
		const stateSkMap = spReadLiveStateSkillsMap(host);
		for (const sk of skills) {
			const merged = spMergeFresherSkill(sk, apiProfile?.skills?.[sk], stateSkMap.get(sk), data?.skillDetails?.[sk] || {});
			out[sk] = merged || { skill: sk, level: 0, xp: 0, lifetimeXp: 0, prestige: 0, upgrades: 0, overdrive: 0 };
		}
		return out;
	}, [host, skills, data?.skillDetails, liveState, apiProfile, liveTick]);

	const activePlForEta = React.useMemo(
		() => playlists.find((p) => String(p.id) === String(selPlId)) || playlists[0] || null,
		[playlists, selPlId],
	);

	const skillThermalCtx = React.useMemo(() => {
		const liveGen = liveState?.genetics || apiProfile?.genetics || null;
		const warmGenes = liveGen ? spExtractWarmGenes(liveGen) : (data?.warmProfile?.warmGenes || {});
		const stamUpg = Number(mergedSkills?.stamina?.upgrades ?? data?.warmProfile?.staminaUpgrades ?? 0);
		const shape = spWarmShape(stamUpg, warmGenes);
		const wu = apiProfile?.warmup || data?.warmup;
		const startMin = wu?.live && Number.isFinite(wu?.bar) ? shape.minutesAtBar(wu.bar) : wu?.live && Number.isFinite(wu?.minutes) ? Number(wu.minutes) : shape.minutesAtBar(0.5);
		return {
			ruleset: data?.ruleset || "mania7k",
			shape,
			warmGenes,
			startMin,
			safeSr: data?.passStats?.safeSr || 0,
			xpPace: data?.xpPace || null,
		};
	}, [liveState?.genetics, apiProfile, data, mergedSkills]);

	// Resolve ETA calculation engine: true sequential walk with Fatigue/Cold simulation for Queue / Saved Playlist, or real hourly pace for 1h/24h/session
	const paceInfo = React.useMemo(() => {
		const xpPace = data?.xpPace;
		if (!xpPace) return { mode: "rate", perHour: {}, gained: {}, label: "无数据", note: "", thermalSummary: null };
		if (paceSrc === "queue") {
			if (liveQueue?.entries?.length) {
				const proj = projectPlaylistHourlyXp(liveQueue.entries, skills, xpPace, data.timing?.gap??liveQueue.delaySec, skillThermalCtx);
				return {
					mode: "walk",
					entries: liveQueue.entries,
					currentPlay: liveState?.play || null,
					delaySec: data.timing?.gap??liveQueue.delaySec,
					loopOnce: liveQueue.once,
					perHour: proj.perHour,
					gained: xpPace.h1.gained,
					thermalSummary: proj.thermalSummary,
					label: `实时队列 (${liveQueue.entries.length}首 · ${liveQueue.loopMode})`,
					note: `逐曲顺序+热身/疲劳模拟（含 Fatigue 物理XP折损与 Cold fR 降效 · ${proj.matchedEntries}/${proj.totalEntries} 首已匹配 · 单轮 ${fmtTime(proj.totalSec)}）`,
				};
			}
			return {
				mode: "rate",
				perHour: xpPace.h1.perHour,
				gained: xpPace.h1.gained,
				thermalSummary: null,
				label: "近 1h 实测（队列未展开回退）",
				note: "当前界面未检测到展开的播放队列，已自动回退为最近 1 小时实测 XP/h",
			};
		}
		if (paceSrc === "playlist" && activePlForEta?.entries?.length) {
			const proj = projectPlaylistHourlyXp(activePlForEta.entries, skills, xpPace, data.timing?.gap??queueDelay(), skillThermalCtx);
			return {
				mode: "walk",
				entries: activePlForEta.entries,
				currentPlay: null,
				delaySec: data.timing?.gap??queueDelay(),
				loopOnce: false,
				perHour: proj.perHour,
				gained: xpPace.h24.gained,
				thermalSummary: proj.thermalSummary,
				label: `歌单「${activePlForEta.name}」`,
				note: `按所选歌单逐曲顺序+热身/疲劳稳态模拟（${proj.matchedEntries}/${proj.totalEntries} 首已匹配 · 单轮 ${fmtTime(proj.totalSec)}）`,
			};
		}
		if (paceSrc === "h24") {
			return {
				mode: "rate",
				perHour: xpPace.h24.perHour,
				gained: xpPace.h24.gained,
				thermalSummary: null,
				label: `近 24h 均值 (${xpPace.h24.plays}局)`,
				note: `基于近 24 小时实际结算（跨度 ${xpPace.h24.spanHours.toFixed(1)}h）`,
			};
		}
		if (paceSrc === "session") {
			return {
				mode: "rate",
				perHour: xpPace.session.perHour,
				gained: xpPace.session.gained,
				thermalSummary: null,
				label: `本次会话 (${xpPace.session.plays}局)`,
				note: `自本次打开游戏起累计 ${xpPace.session.plays} 局实测收益`,
			};
		}
		return {
			mode: "rate",
			perHour: xpPace.h1.perHour,
			gained: xpPace.h1.gained,
			thermalSummary: null,
			label: `近 1h 实测 (${xpPace.h1.plays}局)`,
			note: `基于最近 1 小时实际结算（跨度 ${(xpPace.h1.spanHours * 60).toFixed(0)}m）`,
		};
	}, [paceSrc, liveQueue, liveState?.play, activePlForEta, data?.xpPace, skills, skillThermalCtx]);

	const targetLvNum = clamp(parseInt(targetLvStr, 10) || 100, 1, 5000);

	const activeGeneticsForSu = liveState?.genetics || apiProfile?.genetics || null;

	const etaRows = React.useMemo(() => {
		return skills.map((sk) => {
			const s = mergedSkills[sk] || { level: 0, xp: 0, prestige: 0, upgrades: 0, overdrive: 0, lifetimeXp: 0 };
			const reqPrestLv = spPrestigeReqLevel(s.prestige);
			const canPrest = s.level >= reqPrestLv;
			const odBonus = spGetSkillOverdriveBonus(activeGeneticsForSu, sk);
			const su = spSmartUpgradeAdvise(s, odBonus, smartAlgo);
			const goalLv = goalMode === "next"
				? (s.level + 1)
				: goalMode === "prestige"
					? reqPrestLv
					: goalMode === "smart"
						? su.targetLevel
						: targetLvNum;
			const curAbsXp = spXpBelow(s.level) + Math.max(0, s.xp);
			const goalAbsXp = goalMode === "smart" ? spXpAtFloatLevel(goalLv) : spXpBelow(goalLv);
			const needXp = (goalMode === "smart" && (su.buyNow || su.prestigeReady)) ? 0 : Math.max(0, goalAbsXp - curAbsXp);
			const gained = Number(paceInfo.gained?.[sk] || 0);

			let rateH = Number(paceInfo.perHour?.[sk] || 0);
			let etaH = Infinity;
			let etaSub = "";
			let etaTip = "";
			let etaStatus = needXp <= 0 ? "done" : "none";
			let thermalRatio = 1;

			if (needXp <= 0) {
				etaH = 0;
				etaStatus = "done";
			} else if (paceInfo.mode === "walk" && paceInfo.entries?.length && data?.xpPace) {
				const sim = simulatePlaylistSequentialEta({
					entries: paceInfo.entries,
					currentPlay: paceInfo.currentPlay,
					delaySec: paceInfo.delaySec,
					loopOnce: paceInfo.loopOnce,
					skill: sk,
					needXp,
					xpPace: data.xpPace,
					thermalCtx: { ...skillThermalCtx, playLevel: s.level || 100 },
				});
				rateH = sim.perHour || 0;
				etaStatus = sim.status;
				thermalRatio = sim.thermalRatio ?? 1;
				const lossPct = Math.round((1 - thermalRatio) * 100);
				const debuffTag = (sim.fatiguedPct > 0 && spIsPhysicalSkill(skillThermalCtx.ruleset, sk) && lossPct >= 3)
					? ` · 疲劳折损-${lossPct}%`
					: (sim.coldPct >= 20 && lossPct >= 3)
						? ` · 冷手折损-${lossPct}%`
						: "";
				if (sim.status === "ok" && Number.isFinite(sim.ms)) {
					etaH = sim.ms / 3600000;
					const waitMin = sim.firstHitMs != null ? Math.round(sim.firstHitMs / 60000) : 0;
					if (sim.withCurrentMap) {
						etaSub = "本局结束后达成";
					} else if (sim.rounds === 0) {
						etaSub = `${waitMin >= 2 ? `本轮达成 · ${fmtTime(waitMin * 60)}后轮到` : `本轮第 ${sim.mapsWalked} 局达成`}${debuffTag}`;
					} else {
						etaSub = `第 ${sim.rounds + 1} 轮${waitMin >= 2 ? ` · ${fmtTime(waitMin * 60)}后首产` : ""}${debuffTag}`;
					}
					etaTip = `单轮实效 +${fmtXP(sim.roundXp)}${sim.rawRoundXp > sim.roundXp * 1.02 ? `（无debuff原值 +${fmtXP(sim.rawRoundXp)}）` : ""} · 稳态热身 ${Math.round((sim.steadyBar ?? 0.5) * 100)}% ${sim.steadyStage?.label || ""} · 触发曲：${sim.hitTitle}`;
				} else if (sim.status === "once_short") {
					etaSub = `单轮仅 +${fmtXP(sim.onceGained || 0)}${debuffTag}`;
					etaTip = "当前队列开启了 Play Once（单轮停止），走完本轮仍不足以达成目标";
				} else if (sim.status === "overflow") {
					etaSub = `超过 1 年${debuffTag}`;
				} else {
					etaSub = "队列无产出";
				}
			} else {
				etaH = rateH > 0 ? needXp / rateH : Infinity;
				etaStatus = Number.isFinite(etaH) ? "ok" : "no_output";
			}

			return {
				...s,
				reqPrestLv,
				canPrest,
				su,
				goalLv,
				needXp,
				rateH,
				gained,
				etaH,
				etaSub,
				etaTip,
				etaStatus,
				thermalRatio,
			};
		}).sort((a, b) => {
			const aDone = a.needXp <= 0;
			const bDone = b.needXp <= 0;
			if ((goalMode === "prestige" || goalMode === "smart") && aDone !== bDone) return aDone ? -1 : 1;
			if (goalMode !== "prestige" && goalMode !== "smart" && aDone !== bDone) return aDone ? 1 : -1;
			if (Number.isFinite(a.etaH) !== Number.isFinite(b.etaH)) return Number.isFinite(a.etaH) ? -1 : 1;
			return (a.etaH - b.etaH) || (b.rateH - a.rateH) || (b.level - a.level);
		});
	}, [skills, mergedSkills, goalMode, smartAlgo, activeGeneticsForSu, targetLvNum, paceInfo, data?.xpPace, skillThermalCtx]);

	const hasPendingAction = etaRows.some((r) => r.su?.buyNow || r.canPrest);
	React.useEffect(() => {
		if (!hasPendingAction) return undefined;
		const iv = setInterval(() => {
			if (!document.hidden && !syncing) doSyncApi();
		}, 9000);
		return () => clearInterval(iv);
	}, [hasPendingAction, syncing, data?.characterId]);

	// Genes analysis (reads host.state.current().genes / genetics, with fallback to apiProfile.genetics)
	const genesAnalysis = React.useMemo(() => {
		const genetics = liveState?.genetics || null;
		const affordableRaw = Array.isArray(liveState?.genes) ? liveState.genes : [];
		const affordable = affordableRaw
			.map((gene, idx) => ({ gene, idx, gain: spCalcGeneGain(genetics, gene) }))
			.sort((a, b) => (b.gain?.perClimaxx ?? -1) - (a.gain?.perClimaxx ?? -1) || a.idx - b.idx);

		// Build per-tree summary from liveState.genetics OR fallback to apiProfile.genetics
		const trees = [];
		if (genetics && Array.isArray(genetics.skills)) {
			const ring = genetics.skills.map((x) => x?.skill);
			const picks = Array.isArray(genetics.picks) ? genetics.picks.map((p) => (typeof p === "string" ? p : p?.skill)).filter(Boolean) : [];
			const heldArr = Array.isArray(genetics.genes) ? genetics.genes : [];
			for (let i = 0; i < ring.length; i++) {
				const sk = ring[i];
				if (!sk) continue;
				const beside = [ring[(i + 1) % ring.length], ring[(i + ring.length - 1) % ring.length]];
				const strength = picks.reduce((sum, p) => sum + (p === sk ? 1 : beside.includes(p) ? 0.5 : 0), 0);
				const heldTiers = heldArr.reduce((sum, g) => sum + (g?.skill === sk ? Number(g.tier || 0) : 0), 0);
				const nextCost = spTierPrice(heldTiers);
				const skInfo = genetics.skills[i] || {};
				const climaxx = Number(skInfo.climaxx ?? skInfo.available ?? 0);
				const st = mergedSkills[sk] || {};
				const playLv = Math.max(st.level || 0, Math.floor(spLevelFromLifetimeXp(st.lifetimeXp || 0))) + (st.prestige || 0);
				const nextMilestone = SP_GENE_MILESTONES.find((m) => m > playLv) ?? null;
				const convSigma = Number(apiProfile?.genetics?.converted?.[sk] || 0);
				const curOvd = Number(st.overdrive || 0);
				const potentialGainClimaxx = Math.max(0, spOverdriveToClimaxx(convSigma + curOvd) - spOverdriveToClimaxx(convSigma));
				trees.push({
					skill: sk,
					strength,
					heldTiers,
					nextCost,
					climaxx,
					shortfall: Math.max(0, nextCost - climaxx),
					overdrive: curOvd,
					potentialGainClimaxx,
					playLv,
					nextMilestone,
				});
			}
		} else if (apiProfile?.genetics) {
			const gObj = apiProfile.genetics;
			const picks = Array.isArray(gObj.picks) ? gObj.picks.map((p) => p?.skill || p) : [];
			for (const sk of skills) {
				const st = mergedSkills[sk] || {};
				const convSigma = Number(gObj.converted?.[sk] || 0);
				const curOvd = Number(st.overdrive || 0);
				const potentialGainClimaxx = Math.max(0, spOverdriveToClimaxx(convSigma + curOvd) - spOverdriveToClimaxx(convSigma));
				const playLv = Math.max(st.level || 0, Math.floor(spLevelFromLifetimeXp(st.lifetimeXp || 0))) + (st.prestige || 0);
				const nextMilestone = SP_GENE_MILESTONES.find((m) => m > playLv) ?? null;
				trees.push({
					skill: sk,
					strength: picks.includes(sk) ? 1 : 0,
					heldTiers: null,
					nextCost: null,
					climaxx: null,
					shortfall: null,
					overdrive: curOvd,
					potentialGainClimaxx,
					playLv,
					nextMilestone,
				});
			}
		}
		trees.sort((a, b) => (b.strength - a.strength) || (b.potentialGainClimaxx - a.potentialGainClimaxx));
		return { affordable, trees, hasLiveGenetics: Boolean(genetics) };
	}, [liveState, apiProfile, skills, mergedSkills]);

	const readyPrestCnt = etaRows.filter((r) => r.canPrest).length;
	const totalHourlyXp = etaRows.reduce((s, r) => s + r.rateH, 0);
	const fastestEta = etaRows.filter((r) => r.needXp > 0 && Number.isFinite(r.etaH)).sort((a, b) => a.etaH - b.etaH)[0];
	const activeGenetics = liveState?.genetics || apiProfile?.genetics || null;
	const liveRingPicks = React.useMemo(() => {
		const raw = Array.isArray(activeGenetics?.picks) ? activeGenetics.picks : [];
		return raw.map((p) => (typeof p === "string" ? p : p?.skill)).filter(Boolean);
	}, [activeGenetics]);
	const [simPicksState, setSimPicksState] = React.useState(null);
	const [simSlotCap, setSimSlotCap] = React.useState(0);
	const [showRingSim, setShowRingSim] = React.useState(true);
	React.useEffect(() => {
		setSimPicksState(null);
		setSimSlotCap(0);
	}, [data?.ruleset, data?.characterId]);
	const effectiveSlotCap = simSlotCap > 0 ? simSlotCap : Math.max(1, liveRingPicks.length || 1);
	const effectiveSimPicks = simPicksState !== null ? simPicksState : liveRingPicks;
	const ringSim = React.useMemo(
		() => spSimulateGeneticsRing(
			activeGenetics,
			skills,
			effectiveSimPicks,
			Number(mergedSkills?.stamina?.upgrades || 0),
			Array.isArray(liveState?.genes) ? liveState.genes : [],
		),
		[activeGenetics, skills, effectiveSimPicks, mergedSkills?.stamina?.upgrades, liveState?.genes],
	);
	const toggleSimRingPick = (sk) => {
		setSimPicksState((prev) => {
			const base = prev !== null ? prev.slice() : liveRingPicks.slice();
			const idx = base.indexOf(sk);
			if (idx >= 0) {
				base.splice(idx, 1);
				return base;
			}
			const cap = Math.max(1, effectiveSlotCap);
			while (base.length >= cap) base.shift();
			base.push(sk);
			return base;
		});
	};
	const accDiag = React.useMemo(
		() => spDiagnoseAccBottleneck({
			ruleset: data?.ruleset || "mania7k",
			skills,
			mergedSkills,
			warmup: liveWarmup?.live ? liveWarmup : (apiProfile?.warmup || data?.warmup),
			warmProfile: { shape: skillThermalCtx.shape, warmGenes: skillThermalCtx.warmGenes },
		}),
		[data?.ruleset, skills, mergedSkills, liveWarmup, apiProfile?.warmup, data?.warmup, skillThermalCtx],
	);

	const selRow = etaRows.find((r) => r.skill === inspSkill) || etaRows[0] || null;
	const selEt = selRow ? spEtTierInfo(spEffectiveLevelOf(selRow)) : null;
	const selAdv = selRow ? spPrestigeAdvice(selRow.skill, selRow, { ruleset: "mania7k", immuneSet: data?.immuneSet, genetics: activeGenetics }) : null;
	const selMult = selRow ? (data?.xpMultState?.bySkill?.[selRow.skill]?.curMult ?? spSkillXpMultiplier(selRow.upgrades, selRow.overdrive, selRow.prestige)) : 1;

	const heldGeneMap = React.useMemo(() => {
		const m = new Map();
		const rawG = activeGenetics?.genes;
		if (Array.isArray(rawG)) {
			for (const g of rawG) if (g?.id) m.set(g.id, Number(g.tier ?? g.level ?? g.rank ?? 0));
		} else if (rawG && typeof rawG === "object") {
			for (const [k, v] of Object.entries(rawG)) if (Number.isFinite(Number(v))) m.set(k, Number(v));
		}
		return m;
	}, [activeGenetics]);

	const ringOrder = ["accuracy", "ln", "independence", "speed", "stamina", "jacks", "technical", "sv", "memory", "focus"];

	const renderAstrolabeSvg = () => {
		const CX = 150, CY = 150, R = 106;
		const pts = ringOrder.map((sk, idx) => {
			const ang = (idx / ringOrder.length) * Math.PI * 2 - Math.PI / 2;
			const ndSim = ringSim.nodes.find((n) => n.skill === sk);
			const str = simRingMode ? (ndSim?.simStr ?? 0) : spGetGeneStrength(activeGenetics, sk);
			return {
				sk,
				idx,
				x: CX + Math.cos(ang) * R,
				y: CY + Math.sin(ang) * R,
				str,
				isFocusTree: treeSkill === sk,
				deltaPct: ndSim?.xpDeltaPct ?? 0,
			};
		});
		return h(
			"svg",
			{ viewBox: "0 0 300 300", className: "c7-astro-svg" },
			h("circle", { cx: CX, cy: CY, r: R, fill: "none", stroke: "rgba(180, 208, 240, 0.14)", strokeWidth: 1.2 }),
			h("circle", { cx: CX, cy: CY, r: 52, fill: "rgba(15, 20, 29, 0.9)", stroke: "rgba(56, 232, 214, 0.22)", strokeWidth: 1 }),
			// Highlight active radiation arcs
			pts.map((p, i) => {
				const nxt = pts[(i + 1) % pts.length];
				const lit = p.str > 0 && nxt.str > 0;
				return h("line", {
					key: `arc-${p.sk}`,
					x1: p.x, y1: p.y, x2: nxt.x, y2: nxt.y,
					stroke: lit ? "rgba(56, 232, 214, 0.55)" : "rgba(180, 208, 240, 0.08)",
					strokeWidth: lit ? 2.2 : 1,
				});
			}),
			// Center readout
			h("text", { x: CX, y: CY - 7, textAnchor: "middle", fill: "#eef4fb", fontSize: "12.5", fontWeight: "800" }, SKILL_SHORT[treeSkill]?.[0] || treeSkill),
			h("text", { x: CX, y: CY + 11, textAnchor: "middle", fill: "#38e8d6", fontSize: "10.5", fontWeight: "700" }, simRingMode ? "预演切树模式" : `环效 ×${(pts.find((x) => x.sk === treeSkill)?.str ?? 0).toFixed(1)}`),
			// 10 Skill Nodes
			pts.map((p) => {
				const [en, zh] = SKILL_SHORT[p.sk] || [p.sk, ""];
				const fill = p.str >= 1 ? "rgba(56, 232, 214, 0.24)" : p.str > 0 ? "rgba(44, 212, 164, 0.16)" : "#121823";
				const stroke = p.isFocusTree ? "#f5a524" : p.str >= 1 ? "#38e8d6" : p.str > 0 ? "#2cd4a4" : "rgba(180, 208, 240, 0.22)";
				return h(
					"g",
					{
						key: p.sk,
						style: { cursor: "pointer" },
						onClick: () => {
							setTreeSkill(p.sk);
							setTreeQuery("");
							setTreeTag("all");
							if (simRingMode) toggleSimRingPick(p.sk);
						},
					},
					p.isFocusTree && h("circle", { cx: p.x, cy: p.y, r: 26, fill: "none", stroke: "rgba(245, 165, 36, 0.45)", strokeWidth: 1.5, strokeDasharray: "3 2" }),
					h("circle", { cx: p.x, cy: p.y, r: 22, fill, stroke, strokeWidth: p.str >= 1 || p.isFocusTree ? 2 : 1.2 }),
					h("text", { x: p.x, y: p.y - 2, textAnchor: "middle", fill: "#eef4fb", fontSize: "9.5", fontWeight: "750" }, en.slice(0, 5)),
					h("text", { x: p.x, y: p.y + 10, textAnchor: "middle", fill: p.str >= 1 ? "#38e8d6" : p.str > 0 ? "#6ee7b7" : "#64758c", fontSize: "8.8", fontWeight: "700" }, p.str > 0 ? `×${p.str}` : zh),
				);
			}),
		);
	};

	return h(
		"div",
		{ style: { display: "flex", flexDirection: "column", flex: 1, minHeight: 0, overflow: "hidden" } },
		h(
			"div",
			{ className: "c7-subbar" },
			h(
				"div",
				{ className: "seg" },
				[
					["eta", "10技仪表卡"],
					["tree", `7K 基因星盘 (115)`],
				].map(([id, lbl]) => h("button", { key: id, className: subView === id || (id === "tree" && subView === "genes") ? "on" : "", onClick: () => setSubView(id) }, lbl)),
			),
			subView === "eta" &&
				h(
					"div",
					{ className: "seg" },
					[["prestige", "转生"], ["smart", "SmartUp"], ["next", "下一级"], ["target", "目标"]].map(([id, lbl]) =>
						h("button", { key: id, className: goalMode === id ? "on" : "", onClick: () => setGoalMode(id) }, lbl),
					),
				),
			subView === "eta" && goalMode === "smart" &&
				h(
					"div",
					{ className: "seg", title: "联动 SmartUpgrades 两种升级规划算法：FarmHelper 实时搜索 vs Optimal Prestige Routes 查表" },
					[["farmhelper", "FarmHelper"], ["optimal_routes", "最优路线"]].map(([id, lbl]) =>
						h("button", { key: id, className: smartAlgo === id ? "on" : "", onClick: () => setSmartAlgo(id) }, lbl),
					),
				),
			subView === "eta" && goalMode === "target" &&
				h("input", { className: "inp", style: { width: "62px", padding: "3px 7px" }, type: "number", min: 1, max: 5000, value: targetLvStr, onMouseDown: grabFocus, onChange: (e) => setTargetLvStr(e.target.value) }),
			subView === "eta" &&
				h(
					"div",
					{ className: "seg" },
					[["queue", "实时队列"], ["h1", "近1h"], ["h24", "近24h"], ["playlist", "已存歌单"]].map(([id, lbl]) =>
						h("button", { key: id, className: paceSrc === id ? "on" : "", onClick: () => setPaceSrc(id) }, lbl),
					),
				),
			subView === "eta" && paceSrc === "playlist" && playlists.length > 0 &&
				h(
					"select",
					{ value: String(selPlId), onMouseDown: grabFocus, onChange: (e) => setSelPlId(e.target.value), style: { maxWidth: "180px", padding: "3px 8px" } },
					playlists.map((p) => h("option", { key: String(p.id), value: String(p.id) }, p.name)),
				),
			h("span", { className: "spacer" }),
			h("span", { className: "stat-plain" }, `总速 ${fmtXP(totalHourlyXp)}/h · 可转 ${readyPrestCnt}`),
			h("button", { className: "btn btn-xs", disabled: syncing, onClick: doSyncApi }, syncing ? "同步中..." : "同步角色"),
		),
		subView === "eta"
			? h(
					"div",
					{ className: "c7-split" },
					// ── 2x5 Clean Skill Instrument Cards (Zero 7-Col Table!) ──
					h(
						"div",
						{ className: "c7-sk-cards" },
						etaRows.map((r) => {
							const [en, zh] = SKILL_SHORT[r.skill] || [r.skill, ""];
							const isImm = Boolean(data?.immuneSet?.has(r.skill));
							const adv = spPrestigeAdvice(r.skill, r, { ruleset: "mania7k", immuneSet: data?.immuneSet, genetics: activeGenetics });
							const progPct = clamp(Math.round(spLevelProgress(r.level, r.xp) * 100), 0, 100);
							const etaTxt = goalMode === "smart"
								? (r.su?.prestigeReady ? "可转生" : r.su?.buyNow ? `⚡ 立升 U${r.su.nextStep.upgrade}` : r.needXp <= 0 ? "已达成" : Number.isFinite(r.etaH) ? spFmtEta(r.etaH) : "待排程")
								: (r.needXp <= 0 ? (r.canPrest ? "已满可转" : "已达成") : Number.isFinite(r.etaH) ? spFmtEta(r.etaH) : "待排程");
							const smartBadge = goalMode === "smart" && r.su?.nextStep
								? `U${r.su.nextStep.upgrade} @ Lv.${spSuFmtLv(r.su.nextStep.level)}`
								: null;
							const mult = data?.xpMultState?.bySkill?.[r.skill]?.curMult ?? spSkillXpMultiplier(r.upgrades, r.overdrive, r.prestige);
							return h(
								"div",
								{
									key: r.skill,
									className: `c7-sk-card ${selRow?.skill === r.skill ? "sel" : ""}`,
									onClick: () => setInspSkill(r.skill),
								},
								h(
									"div",
									{ className: "c7-sk-top" },
									h(
										"span",
										{ className: "c7-sk-title" },
										h("span", { className: `sdot ${isImm ? "sdot-imm" : "sdot-mb"}` }),
										`${en} ${zh}`,
									),
									smartBadge
										? h("span", { className: `pill ${r.su?.buyNow ? "pill-pass" : "pill-xp"}` }, smartBadge)
										: adv
											? h("span", { className: `pill ${adv.cls}` }, adv.tag)
											: h("span", { className: "stat-mult" }, `×${mult.toFixed(2)}`),
								),
								h(
									"div",
									{ className: "c7-sk-mid" },
									h(
										"span",
										null,
										h("span", { className: "c7-sk-lv" }, `Lv.${r.level}`),
										h("span", { className: "xp-sub", style: { marginLeft: "6px" } }, `P${r.prestige} · U${r.upgrades}`),
									),
									h(
										"span",
										{ style: { textAlign: "right" } },
										h("div", { className: "c7-sk-eta", style: r.needXp <= 0 ? { color: "var(--mint)" } : undefined }, etaTxt),
										h("div", { className: "xp-sub" }, r.rateH > 0 ? `${fmtXP(r.rateH)}/h` : "0/h"),
									),
								),
								h("div", { className: "c7-sk-track" }, h("div", { className: `c7-sk-fill ${r.canPrest ? "ready" : ""}`, style: { width: `${r.canPrest ? 100 : progPct}%` } })),
							);
						}),
					),
					// ── Right Tactical Skill Inspector ──
					h(
						"aside",
						{ className: "c7-side" },
						selRow &&
							h(
								"div",
								{ className: "c7-pod" },
								h(
									"div",
									{ className: "c7-pod-head" },
									h("span", { className: "c7-pod-title" }, h("span", { className: "brand-pip" }), SKILL_LABELS[selRow.skill] || selRow.skill),
									h("span", { className: "stat-mult" }, `×${selMult.toFixed(2)} XP`),
								),
								h(
									"div",
									{ className: "ctrl-row", style: { justifyContent: "space-between" } },
									h("span", { className: "stat-plain" }, `有效级 ${spEffectiveLevelOf(selRow).toFixed(1)}`),
									selEt && h("span", { className: `pill ${selEt.cls}` }, selEt.shortLabel),
								),
								h(
									"div",
									{ className: "ctrl-row", style: { justifyContent: "space-between" } },
									h("span", { className: "xp-sub" }, `Overdrive: ${(selRow.overdrive || 0).toFixed(1)} σ`),
									h("span", { className: "xp-sub" }, selRow.needXp > 0 ? `距 Lv.${spSuFmtLv(selRow.goalLv)} 差 ${fmtXP(selRow.needXp)}` : `已达 Lv.${spSuFmtLv(selRow.goalLv)}`),
								),
								selRow.su &&
									h(
										"div",
										{ style: { fontSize: "11px", color: "var(--fg-2)", background: "rgba(56, 232, 214, 0.06)", border: "1px solid rgba(56, 232, 214, 0.18)", borderRadius: "6px", padding: "6px 8px", display: "flex", flexDirection: "column", gap: "3px" } },
										h(
											"div",
											{ className: "ctrl-row", style: { justifyContent: "space-between" } },
											h("span", { style: { color: "var(--ice)", fontWeight: 700 } }, `SmartUp · ${smartAlgo === "optimal_routes" ? "最优路线" : "FarmHelper"}`),
											h("span", { style: { color: selRow.su.buyNow ? "var(--mint)" : "var(--gold)", fontWeight: 700 } }, selRow.su.prestigeReady ? "可转生" : selRow.su.nextStep ? `${selRow.su.buyNow ? "⚡ 立升 " : ""}U${selRow.su.nextStep.upgrade} @ Lv.${spSuFmtLv(selRow.su.nextStep.level)}` : `直冲转生 Lv.${selRow.reqPrestLv}`),
										),
										selRow.su.plan?.length > 1 &&
											h("div", { className: "xp-sub", style: { lineHeight: 1.4 } }, `后续: ${selRow.su.plan.slice(1, 5).map((p) => `U${p.upgrade}@${spSuFmtLv(p.level)}`).join(" → ")}${selRow.su.plan.length > 5 ? " …" : ""}`),
									),
								selRow.etaSub && h("div", { className: "xp-sub" }, selRow.etaSub),
								selAdv && h("div", { style: { fontSize: "11.5px", color: "var(--fg-2)", lineHeight: 1.5, paddingTop: "6px", borderTop: "1px solid var(--line)" } }, selAdv.tip),
								onFocusSkillPlanner &&
									h(
										"button",
										{
											className: "btn btn-primary",
											style: { width: "100%", justifyContent: "center", marginTop: "4px" },
											onClick: () => onFocusSkillPlanner(selRow.skill),
										},
										`生成 ${SKILL_SHORT[selRow.skill]?.[0] || selRow.skill} 专属编排`,
									),
							),
						accDiag?.text &&
							h(
								"div",
								{ className: "c7-pod" },
								h("div", { className: "c7-pod-head" }, h("span", { className: "c7-pod-title" }, "7K 准度瓶颈诊断")),
								h("div", { style: { fontSize: "11.5px", color: "var(--fg-2)", lineHeight: 1.5 } }, accDiag.text),
							),
						syncErr && h("div", { className: "status-err", style: { fontSize: "11px" } }, syncErr),
					),
			  )
			: (() => {
					const q = treeQuery.trim().toLowerCase();
					const allTagOpts = ["all", "准度", "热身控温", "防暴死", "防断连", "防漂移", "挂机XP", "LN", "交互", "高速", "耐力", "纵连", "读谱", "SV", "记谱"];
					const searchingAll = Boolean(q) || treeTag !== "all";
					const curTrees = searchingAll ? ringOrder : [treeSkill];
					const rows = [];
					for (const sk of curTrees) {
						const ndSim = ringSim.nodes.find((n) => n.skill === sk);
						const str = simRingMode ? (ndSim?.simStr ?? 0) : spGetGeneStrength(activeGenetics, sk);
						const list = SP_7K_GENETICS_CATALOG[sk] || [];
						const byId = new Map(list.map((x) => [x.id, x]));
						for (const nd of list) {
							if (treeTag !== "all" && nd.tag !== treeTag) continue;
							if (q) {
								const hay = `${nd.id} ${nd.name} ${nd.zh} ${nd.tag} ${nd.desc} ${sk} ${SKILL_LABELS[sk] || ""}`.toLowerCase();
								if (!hay.includes(q)) continue;
							}
							const lv = Number(heldGeneMap.get(nd.id) || 0);
							const pNode = nd.p ? byId.get(nd.p) : null;
							rows.push({ sk, str, nd, lv, pLabel: pNode ? pNode.zh : (nd.base ? "基础" : "根") });
						}
					}
					const activeTreeSummary = genesAnalysis.trees.find((t) => t.skill === treeSkill);
					return h(
						"div",
						{ className: "c7-astro-layout" },
						// ── Left: Real Circular 10-Node SVG 7K Gene Astrolabe ──
						h(
							"div",
							{ className: "c7-astro-pane" },
							h(
								"div",
								{ className: "ctrl-row", style: { width: "100%", justifyContent: "space-between" } },
								h("span", { className: "c7-pod-title" }, h("span", { className: "brand-pip" }), "7K 基因星盘"),
								h(
									"button",
									{
										className: `btn btn-xs ${simRingMode ? "btn-active" : ""}`,
										onClick: () => {
											setSimRingMode((v) => !v);
											if (simRingMode) { setSimPicksState(null); setSimSlotCap(0); }
										},
									},
									simRingMode ? "退出切树预演" : "切树预演",
								),
							),
							renderAstrolabeSvg(),
							simRingMode &&
								h(
									"div",
									{ className: "c7-pod", style: { width: "100%" } },
									h(
										"div",
										{ className: "ctrl-row", style: { justifyContent: "space-between" } },
										h("span", { className: "xp-sub" }, "点击星盘节点切换主位"),
										h("div", { className: "seg" }, [1, 2, 3].map((n) => h("button", { key: n, className: effectiveSlotCap === n ? "on" : "", onClick: () => setSimSlotCap(n) }, `${n}槽`))),
									),
									ringSim.nodes.filter((n) => Math.abs(n.xpDeltaPct) >= 0.1).slice(0, 4).map((n) =>
										h("div", { key: n.skill, className: "ctrl-row", style: { justifyContent: "space-between", fontSize: "11px" } },
											h("span", null, SKILL_SHORT[n.skill]?.[0] || n.skill),
											h("span", { style: { color: n.xpDeltaPct > 0 ? "var(--mint)" : "var(--danger)", fontWeight: 700 } }, `${n.xpDeltaPct > 0 ? "+" : ""}${n.xpDeltaPct.toFixed(1)}% XP`),
										),
									),
								),
							activeTreeSummary &&
								h(
									"div",
									{ className: "c7-pod", style: { width: "100%" } },
									h(
										"div",
										{ className: "ctrl-row", style: { justifyContent: "space-between" } },
										h("span", { className: "c7-pod-title" }, `${SKILL_SHORT[treeSkill]?.[0] || treeSkill} 树储量`),
										activeTreeSummary.climaxx != null && h("span", { className: "stat-mult" }, `${activeTreeSummary.climaxx} / ${activeTreeSummary.nextCost} λ`),
									),
									h(
										"div",
										{ className: "ctrl-row", style: { justifyContent: "space-between" } },
										h("span", { className: "xp-sub" }, `Overdrive: ${(activeTreeSummary.overdrive || 0).toFixed(1)} σ`),
										activeTreeSummary.potentialGainClimaxx > 0 && h("span", { style: { color: "var(--mint)", fontSize: "11px", fontWeight: 700 } }, `可转 +${activeTreeSummary.potentialGainClimaxx} λ`),
									),
								),
							genesAnalysis.affordable.length > 0 &&
								h(
									"div",
									{ className: "c7-pod", style: { width: "100%" } },
									h("div", { className: "c7-pod-head" }, h("span", { className: "c7-pod-title" }, `当前可购最优 ROI (${genesAnalysis.affordable.length})`)),
									genesAnalysis.affordable.slice(0, 3).map(({ gene, gain }) =>
										h("div", { key: `${gene.skill}-${gene.id}`, className: "ctrl-row", style: { justifyContent: "space-between", fontSize: "11.5px" } },
											h("span", null, gene.name || gene.id),
											h("span", { className: "stat-mult" }, `${gene.price}λ${gain ? ` · +${gain.xpPct.toFixed(1)}%` : ""}`),
										),
									),
								),
						),
						// ── Right: Clean 4/5-Col 115-Gene Tree Browser ──
						h(
							"div",
							{ className: "c7-main" },
							h(
								"div",
								{ className: "ctrl-bar" },
								h(
									"div",
									{ className: "ctrl-row" },
									h("input", {
										className: "inp",
										style: { width: "200px" },
										type: "text",
										value: treeQuery,
										onMouseDown: grabFocus,
										onChange: (e) => setTreeQuery(e.target.value),
										placeholder: "搜基因 / 作用（如 热身、LN、断连）",
									}),
									(treeQuery || treeTag !== "all") &&
										h("button", { className: "btn btn-xs", onClick: () => { setTreeQuery(""); setTreeTag("all"); } }, "重置"),
									h("span", { className: "spacer" }),
									h("span", { className: "xp-sub" }, searchingAll ? `跨树命中 ${rows.length} 项` : `${SKILL_LABELS[treeSkill] || treeSkill} (${rows.length} 节点)`),
								),
								h(
									"div",
									{ className: "ctrl-row", style: { gap: "4px" } },
									allTagOpts.map((tg) =>
										h("button", {
											key: tg,
											className: `btn btn-xs ${treeTag === tg ? "btn-active" : ""}`,
											style: { padding: "2px 7px", fontSize: "10.5px" },
											onClick: () => setTreeTag(tg),
										}, tg === "all" ? "全部" : tg),
									),
								),
							),
							h(
								"div",
								{ className: "table-wrap" },
								h(
									"table",
									null,
									h(
										"thead",
										null,
										h(
											"tr",
											null,
											searchingAll && h("th", null, "树"),
											h("th", null, "基因点"),
											h("th", { className: "ctr" }, "前置"),
											h("th", { className: "ctr" }, "档位"),
											h("th", null, "实际作用与数值换算"),
										),
									),
									h(
										"tbody",
										null,
										rows.map(({ sk, str, nd, lv, pLabel }) =>
											h(
												"tr",
												{ key: `${sk}:${nd.id}` },
												searchingAll && h("td", { className: "xp-sub" }, SKILL_SHORT[sk]?.[0] || sk),
												h(
													"td",
													null,
													h("div", { className: "map-name" }, nd.zh, lv > 0 && h("span", { className: "pill pill-pass", style: { marginLeft: "6px" } }, "已激活")),
													h("div", { className: "map-ver" }, `${nd.name} · ${nd.tag}`),
												),
												h("td", { className: "ctr xp-sub" }, pLabel),
												h("td", { className: "ctr stat-plain" }, `${lv}/${nd.max}`),
												h("td", { style: { fontSize: "12px", color: lv > 0 ? "var(--fg-1)" : "var(--fg-2)" } }, spRenderGeneDesc(nd, lv, str)),
											),
										),
									),
								),
							),
						),
					);
				})(),
	);
}
// ─── Read-Only Live Canvas Judgement Reader & Floating HUD Engine ───────────
let liveScoreTrack = null; // { canvas, ref, lookedAt }

function spScoreObjIn(game) {
	const s = game?.score;
	return s && typeof s === "object" && typeof s.counts?.MARVELOUS === "number" ? s : null;
}

function spFindPlayScoreRef(canvas) {
	try {
		const fk = Object.keys(canvas).find((k) => k.startsWith("__reactFiber$"));
		let fiber = fk ? canvas[fk] : null;
		for (let up = 0; fiber && up < 25; up++, fiber = fiber.return) {
			let hook = fiber.memoizedState;
			for (let n = 0; hook && typeof hook === "object" && n < 80; n++, hook = hook.next) {
				const ref = hook.memoizedState;
				if (ref && typeof ref === "object" && "current" in ref && spScoreObjIn(ref.current)) return ref;
			}
		}
	} catch {
		// ignore read-only probe error
	}
	return null;
}

function readLiveCanvasScore() {
	try {
		const canvas = document.querySelector(".play__canvas");
		if (!canvas) {
			liveScoreTrack = null;
			return null;
		}
		if (!liveScoreTrack || liveScoreTrack.canvas !== canvas) {
			liveScoreTrack = { canvas, ref: null, lookedAt: 0 };
		}
		let score = spScoreObjIn(liveScoreTrack.ref?.current);
		if (!score && Date.now() - liveScoreTrack.lookedAt >= 1000) {
			liveScoreTrack.lookedAt = Date.now();
			liveScoreTrack.ref = spFindPlayScoreRef(canvas);
			score = spScoreObjIn(liveScoreTrack.ref?.current);
		}
		if (!score) return null;
		const counts = {};
		let judged = 0;
		for (const name of HUD_JUDGEMENTS) {
			const v = Number(score.counts?.[name]);
			counts[name] = Number.isFinite(v) && v >= 0 ? Math.round(v) : 0;
			judged += counts[name];
		}
		let accPct = null;
		try {
			const a = Number(score.accuracy);
			if (Number.isFinite(a) && judged > 0) accPct = a > 1.01 ? a : a * 100;
		} catch {
			// getter before first note
		}
		if (accPct == null && judged > 0) {
			const earned = 320 * (counts.DIVINE + counts.MARVELOUS) + 300 * counts.PERFECT + 200 * counts.GREAT + 100 * counts.GOOD + 50 * counts.BAD;
			accPct = (earned / (320 * judged)) * 100;
		}
		const maxCombo = Number.isFinite(Number(score.maxCombo)) ? Math.round(Number(score.maxCombo)) : 0;
		const combo = Number.isFinite(Number(score.combo)) ? Math.round(Number(score.combo)) : 0;
		const maxObjects = Number.isFinite(Number(score.maxObjects)) ? Math.round(Number(score.maxObjects)) : 0;
		return { live: true, counts, judged, accuracy: accPct, combo, maxCombo, maxObjects };
	} catch {
		return null;
	}
}

const hudBeatmapMetaPending = new Map(); // bid -> { sr, loved, objects, title } | Promise

function spResolveLiveManiaEffSr(bid, baseSr, rate, modsStr, ppData) {
	const r = Math.round(Number(rate || 1) * 100) / 100;
	const cleanMods = normalizeMods(modsStr || "", false);
	const key = `${Number(bid || 0)}|${r}|${cleanMods}`;
	const exactSr = ppData?.exactSrByCombo?.get?.(key);
	if (exactSr > 0) return exactSr;
	// Rate- and LN-aware Mania clockRate SR (rosu-pp Mania HR=1.0x SR, EZ applies 0.5x PP directly; NO double kNM penalty!)
	const chart = bid ? chartCache.get(Number(bid)) : null;
	const meta = bid ? metaCache.get(Number(bid)) : null;
	const lnRatio = Number(chart?.lnRatio ?? meta?.lnRatio ?? 0);
	const rateExp = lnRatio >= 0.30 ? 0.86 : 0.94;
	const rawRateSr = Number(baseSr || 0) * Math.pow(clamp(r, 0.5, 2.0), rateExp);
	return rawRateSr > 0 ? Math.max(0.2, rawRateSr) : 0;
}

function calcLiveManiaPp(effStars, counts, objects, modsStr = "") {
	if (!(Number(effStars) > 0) || !counts || typeof counts !== "object") return null;
	let total = 0;
	for (const name of HUD_JUDGEMENTS) total += Math.max(0, Number(counts[name] || 0));
	if (total <= 0) return null;
	// Exact rosu-pp Mania classic (lazer: false) custom_accuracy: 320*(DIVINE+MARV) + 300*PERF + 200*GREAT + 100*GOOD + 50*BAD
	const earned = 320 * ((counts.DIVINE || 0) + (counts.MARVELOUS || 0))
		+ 300 * (counts.PERFECT || 0)
		+ 200 * (counts.GREAT || 0)
		+ 100 * (counts.GOOD || 0)
		+ 50 * (counts.BAD || 0);
	const acc01 = earned / (320 * total);
	const cleanMods = normalizeMods(modsStr || "", false);
	const mul = 8.0 * (cleanMods.includes("NF") ? 0.75 : 1) * (cleanMods.includes("EZ") ? 0.5 : 1);
	const notes = Math.max(total, Number(objects || 0));
	const val = mul * Math.pow(Math.max(Number(effStars) - 0.15, 0.05), 2.2) * Math.max(0, 5 * acc01 - 4) * (1 + 0.1 * Math.min(1, notes / 1500));
	return Number.isFinite(val) ? val : null;
}

let onHudMetaResolved = null;

function resolveHudBeatmapInfo(host, bid) {
	const id = Number(bid || 0);
	if (!(id > 0)) return null;
	const cached = metaCache.get(id);
	const extra = hudBeatmapMetaPending.get(id);
	if (extra && !(extra instanceof Promise)) {
		return {
			sr: Number(extra.sr || cached?.sr || 0),
			loved: Boolean(extra.loved),
			objects: Number(extra.objects || cached?.objects || 0),
			title: cached?.title || extra.title || "",
		};
	}
	if (cached?.sr > 0) {
		return { sr: Number(cached.sr), loved: false, objects: Number(cached.objects || 0), title: cached.title || "" };
	}
	if (!extra && host?.api) {
		const getFn = host.api.getBeatmap || host.api.beatmap;
		if (typeof getFn === "function") {
			const p = Promise.resolve(getFn.call(host.api, id))
				.then((bm) => {
					const sr = Number(bm?.difficulty_rating ?? bm?.star_rating ?? bm?.sr ?? 0);
					const loved = (bm?.status ?? bm?.beatmapset?.status) === "loved";
					const objects = Number(bm?.count_circles || 0) + Number(bm?.count_sliders || 0) + Number(bm?.count_spinners || 0);
					const title = bm?.beatmapset?.title || bm?.title || "";
					hudBeatmapMetaPending.set(id, { sr: Number.isFinite(sr) ? sr : 0, loved, objects, title });
					if (typeof onHudMetaResolved === "function") onHudMetaResolved(id);
				})
				.catch(() => {
					hudBeatmapMetaPending.set(id, { sr: 0, loved: false, objects: 0, title: "" });
				});
			hudBeatmapMetaPending.set(id, p);
		}
	}
	return cached ? { sr: Number(cached.sr || 0), loved: false, objects: Number(cached.objects || 0), title: cached.title || "" } : null;
}

function computeHudNextLevels({ data, host, liveWarmup, mode = "next", count = 3 }) {
	if (!data) return { items: [], sourceNote: "正在同步战绩数据..." };
	const ruleset = "mania7k";
	const skills = SKILLS_7K;
	const stMap = spReadLiveStateSkillsMap(host);
	const mergedSkills = {};
	for (const sk of skills) {
		const m = spMergeFresherSkill(sk, data.liveProfile?.skills?.[sk], stMap.get(sk), data.skillDetails?.[sk] || {}) || data.skillDetails?.[sk] || {};
		mergedSkills[sk] = {
			level: Number(m.level || 0),
			xp: Number(m.xp || 0),
			prestige: Number(m.prestige || 0),
			upgrades: Number(m.upgrades || 0),
		};
	}

	const liveState = (() => { try { return host?.state?.current?.() || null; } catch { return null; } })();
	const liveQueue = readLiveQueueReadOnly(ruleset);
	const activePl = data.nativePlaylists?.find((p) => p.id === data.activePlaylistId) || data.nativePlaylists?.[0] || null;
	const warmShape = data.warmProfile?.shape || spWarmShape(Number(mergedSkills?.stamina?.upgrades || 0), data.warmProfile?.warmGenes || {});
	const warmGenes = data.warmProfile?.warmGenes || {};
	const curBar = clamp((liveWarmup?.bar ?? data.warmup?.bar) ?? 0.5, 0, 1);
	const startMin = (Number.isFinite(liveWarmup?.minutes) ? liveWarmup.minutes : data.warmup?.minutes > 0 ? data.warmup.minutes : warmShape.minutesAtBar(curBar));

	let walkEntries = null;
	let delaySec = data?.timing?.gap ?? queueDelay();
	let loopOnce = false;
	let sourceNote = "按当前 1h 实测均速估算";
	if (liveQueue?.entries?.length) {
		walkEntries = liveQueue.entries;
		delaySec = data?.timing?.gap ?? liveQueue.delaySec ?? queueDelay();
		loopOnce = Boolean(liveQueue.once);
		sourceNote = "按当前播放队列热身稳态推算";
	} else if (activePl?.entries?.length) {
		walkEntries = activePl.entries.map((e) => {
			const m = metaCache.get(e.bid);
			const orig = Math.max(20, normalizeDurSec(m?.dur || 0) || Number(estDurCache.get(e.bid) || 150));
			return {
				bid: e.bid,
				title: m?.title || `Beatmap #${e.bid}`,
				rate: e.rate || 1,
				mods: e.mods || "",
				repeat: Math.max(1, Number(e.repeat || 1)),
				left: Math.max(1, Number(e.repeat || 1)),
				effSec: Math.max(15, orig / (e.rate || 1)),
			};
		});
		sourceNote = `按歌单「${activePl.name.slice(0, 16)}」稳态推算`;
	}

	const rows = [];
	for (const sk of skills) {
		const s = mergedSkills[sk];
		const reqPrestLv = spPrestigeReqLevel(s.prestige);
		const goalLv = mode === "prestige" ? reqPrestLv : (s.level + 1);
		const curAbsXp = spXpBelow(s.level) + Math.max(0, s.xp);
		const needXp = Math.max(0, spXpBelow(goalLv) - curAbsXp);
		const shortName = SKILL_SHORT[sk]?.[0] || sk;

		if (needXp <= 0) {
			if (mode === "prestige") {
				rows.push({ skill: sk, label: shortName, level: s.level, goalLv, ms: 0, text: "可转生", isThisMap: false, isReady: true });
			}
			continue;
		}

		let ms = Infinity;
		let isThisMap = false;
		if (walkEntries && data.xpPace) {
			const sim = simulatePlaylistSequentialEta({
				entries: walkEntries,
				currentPlay: liveState?.play || null,
				delaySec,
				loopOnce,
				skill: sk,
				needXp,
				xpPace: data.xpPace,
				thermalCtx: { ruleset, startMin, shape: warmShape, warmGenes, playLevel: s.level || 100, safeSr: data.passStats?.safeSr || 0, xpPace: data.xpPace },
			});
			if (sim.status === "ok" && Number.isFinite(sim.ms)) {
				ms = sim.ms;
				isThisMap = Boolean(sim.withCurrentMap);
			}
		} else if (data.xpPace?.h1?.perHour?.[sk] > 0) {
			ms = (needXp / data.xpPace.h1.perHour[sk]) * 3600000;
		}
		if (!Number.isFinite(ms)) continue;

		const mins = Math.max(1, Math.round(ms / 60000));
		let text;
		if (isThisMap) text = "this map";
		else if (mins < 60) text = `${mins}m`;
		else if (mins < 24 * 60) text = `${Math.floor(mins / 60)}h ${mins % 60}m`;
		else text = `${Math.floor(mins / 1440)}d ${Math.floor((mins % 1440) / 60)}h`;

		rows.push({ skill: sk, label: shortName, level: s.level, goalLv, ms, text, isThisMap, isReady: false });
	}

	rows.sort((a, b) => a.ms - b.ms);
	return { items: rows.slice(0, clamp(Number(count || 3), 3, 5)), sourceNote };
}

function fmtClockFromNow(nowMs, offsetMs) {
	const dNow = new Date(nowMs);
	const dTgt = new Date(nowMs + Math.max(0, offsetMs));
	const hh = String(dTgt.getHours()).padStart(2, "0");
	const mm = String(dTgt.getMinutes()).padStart(2, "0");
	const dayDiff = Math.floor((new Date(dTgt.getFullYear(), dTgt.getMonth(), dTgt.getDate()) - new Date(dNow.getFullYear(), dNow.getMonth(), dNow.getDate())) / DAY_MS);
	if (dayDiff === 1) return `${hh}:${mm} tomorrow`;
	if (dayDiff > 1) return `${hh}:${mm} +${dayDiff}d`;
	return `${hh}:${mm}`;
}

function computeHudThermalPace({ data, host, liveWarmup, now = Date.now() }) {
	const ruleset = "mania7k";
	const stamUpg = Number(data?.liveProfile?.skills?.stamina?.upgrades ?? data?.skillDetails?.stamina?.upgrades ?? data?.warmProfile?.staminaUpgrades ?? 0);
	const warmGenes = data?.warmProfile?.warmGenes || {};
	const warmShape = data?.warmProfile?.shape || spWarmShape(stamUpg, warmGenes);
	const hasLiveWu = Boolean(liveWarmup?.live || data?.warmup?.live);
	const curBar = clamp((liveWarmup?.bar ?? data?.warmup?.bar) ?? 0.5, 0, 1);
	const startMin = (Number.isFinite(liveWarmup?.minutes) ? liveWarmup.minutes : data?.warmup?.minutes > 0 ? data.warmup.minutes : warmShape.minutesAtBar(curBar));
	const curStage = warmupStageOf(curBar);
	const curFatigue = curBar < 0.80 ? 0 : spFatigueOf(startMin);
	const xpKeptPct = Math.round(spXpKept(curFatigue) * 100);

	const liveState = (() => { try { return host?.state?.current?.() || null; } catch { return null; } })();
	const liveQueue = readLiveQueueReadOnly(ruleset);
	const activePl = data?.nativePlaylists?.find((p) => p.id === data.activePlaylistId) || data?.nativePlaylists?.[0] || null;

	let walkEntries = null;
	let delaySec = data?.timing?.gap ?? queueDelay();
	let loopOnce = false;
	let sourceNote = "等待队列或歌单数据";
	if (liveQueue?.entries?.length) {
		walkEntries = liveQueue.entries;
		delaySec = data?.timing?.gap ?? liveQueue.delaySec ?? queueDelay();
		loopOnce = Boolean(liveQueue.once);
		sourceNote = "按当前播放队列推演";
	} else if (activePl?.entries?.length) {
		walkEntries = activePl.entries.map((e) => {
			const m = metaCache.get(e.bid);
			const orig = Math.max(20, normalizeDurSec(m?.dur || 0) || Number(estDurCache.get(e.bid) || 150));
			return {
				bid: e.bid,
				title: m?.title || `Beatmap #${e.bid}`,
				rate: e.rate || 1,
				mods: e.mods || "",
				repeat: Math.max(1, Number(e.repeat || 1)),
				left: Math.max(1, Number(e.repeat || 1)),
				effSec: Math.max(15, orig / (e.rate || 1)),
			};
		});
		sourceNote = `按歌单「${activePl.name.slice(0, 14)}」推演`;
	}

	if (!walkEntries?.length) {
		return {
			hasLiveWu,
			bar: curBar,
			barPct: Math.round(curBar * 100),
			stage: curStage,
			xpKeptPct,
			peakLabel: "Peak until",
			peakValue: "-",
			fatigueValue: "-",
			sourceNote,
		};
	}

	const thermalCtx = {
		ruleset,
		shape: warmShape,
		warmGenes,
		safeSr: data?.passStats?.safeSr || 0,
		xpPace: data?.xpPace || null,
	};
	const gapMin = Math.max(0.05, (delaySec || 3) / 60);
	const maxSimMs = DAY_MS; // 24h forward horizon
	let simMin = startMin;
	let elapsedMs = 0;

	const startedInPeak = curBar >= 0.40 && curBar < 0.60;
	const startedBelowPeak = curBar < 0.40;
	const startedFatigued = curBar >= 0.80 || startMin >= SP_FATIGUE_FROM;
	let peakExitMs = null;
	let peakEnterMs = null;
	let fatigueAtMs = startedFatigued ? 0 : null;

	const observe = (minutes,ms) => {
		if(ms>maxSimMs)return;
		const peak=minutes>=warmShape.peakFrom && minutes<warmShape.peakTo;
		if(startedInPeak && peakExitMs==null && !peak)peakExitMs=ms;
		if(!startedInPeak && peakEnterMs==null && peak)peakEnterMs=ms;
		if(fatigueAtMs==null && minutes>=SP_FATIGUE_FROM)fatigueAtMs=ms;
	};
	const stepOne = (bid,rate,mods,effSec,current=false) => {
		const len=chartTimes(sampleKey(bid,rate,mods));
		const fullSec=len?.dur??(metaCache.get(Number(bid))?.dur ? normalizeDurSec(metaCache.get(Number(bid)).dur)/Math.max(0.5,rate) : effSec);
		const active=current?effSec:(len?.active??effSec), sec=current?effSec:(len?.dur??effSec);
		const { strainShare }=resolveEntryStrainForSim(bid,rate,mods,fullSec,data?.xpPace,thermalCtx);
		const intro=current?0:LEAD_SEC+Math.max(0,sec-active);
		const before=restMinutes(simMin,intro/60,warmShape,warmGenes);
		elapsedMs+=intro*1000;
		observe(before,elapsedMs);
		const settled=clamp(before+heatRate(strainShare,warmGenes)*active/60,0,SP_STRAIN_CAP);
		elapsedMs+=active*1000;
		observe(settled,elapsedMs);
		simMin=restMinutes(settled,gapMin,warmShape,warmGenes);
		elapsedMs+=gapMin*60000;
		observe(simMin,elapsedMs);
	};

	const curPlay = liveState?.play;
	if (curPlay?.beatmapId && typeof curPlay.endsAt === "number" && curPlay.endsAt > now) {
		const remSec = Math.max(5, (curPlay.endsAt - now) / 1000);
		const mods = Array.isArray(curPlay.mods) ? curPlay.mods.join(",") : String(curPlay.mods || "");
		stepOne(Number(curPlay.beatmapId), Number(curPlay.rate || 1), mods, remSec,true);
	}

	let loops = 0;
	let steps = 0;
	while (elapsedMs < maxSimMs && steps < 900) {
		for (const e of walkEntries) {
			let reps=loops===0?Math.max(0,Number(e.left??e.repeat??1)):Math.max(1,Number(e.repeat||1));
			if(!loops && e===walkEntries[0] && curPlay?.endsAt>now && curPlay.beatmapId===e.bid && !e.played && Math.abs((curPlay.rate||1)-(e.rate||1))<.02)reps=Math.max(0,reps-1);
			for (let r = 0; r < reps && elapsedMs < maxSimMs && steps < 900; r++) {
				stepOne(e.bid, e.rate || 1, e.mods || "", e.effSec || 120);
				steps++;
			}
			if (elapsedMs >= maxSimMs || steps >= 900) break;
		}
		loops++;
		if (loopOnce) break;
	}

	let peakLabel = "Peak until";
	let peakValue;
	if (startedInPeak) {
		peakValue = peakExitMs != null ? fmtClockFromNow(now, peakExitMs) : (loopOnce ? "预计至队列结束" : elapsedMs>=maxSimMs ? "预计 24h 内保持" : "推演未满 24h");
	} else if (startedBelowPeak) {
		peakLabel = "Enter Peak";
		peakValue = peakEnterMs != null ? `${fmtClockFromNow(now, peakEnterMs)} (${Math.max(1, Math.round(peakEnterMs / 60000))}m)` : "当前节奏难升温";
	} else {
		peakLabel = "Enter Peak";
		peakValue = peakEnterMs!=null ? fmtClockFromNow(now,peakEnterMs) : "已在 Peak 上方";
	}

	const fatigueValue = startedFatigued
		? "已进入疲劳"
		: fatigueAtMs != null
			? fmtClockFromNow(now, fatigueAtMs)
			: "Not at this pace";

	return {
		hasLiveWu,
		bar: curBar,
		barPct: Math.round(curBar * 100),
		stage: curStage,
		xpKeptPct,
		peakLabel,
		peakValue,
		fatigueValue,
		sourceNote,
	};
}

function fmtCompactInt(n) {
	const v = Math.round(Number(n) || 0);
	return v.toLocaleString("en-US");
}

function HudOverlayStack({ data, host, liveWarmup, refreshCfg, hudPosVer, onUpdateRefreshCfg }) {
	const masterHidden = Boolean(refreshCfg?.hudMasterHide);
	const showJ = !masterHidden && Boolean(refreshCfg?.hudJudgements);
	const showNP = !masterHidden && Boolean(refreshCfg?.hudNowPlaying);
	const showNL = !masterHidden && Boolean(refreshCfg?.hudNextLevel);
	const showTP = !masterHidden && Boolean(refreshCfg?.hudThermalPace);
	const anyVisible = showJ || showNP || showNL || showTP;

	const [positions, setPositions] = React.useState(() => loadHudPositions());
	const [collapsedMap, setCollapsedMap] = React.useState(() => loadHudCollapsed());
	const cardRefs = React.useRef({});
	const hudRef = React.useRef(null);
	const dragRef = React.useRef(null);
	const [dragPos, setDragPos] = React.useState(null);
	const [snappedEdge, setSnappedEdge] = React.useState(false);
	const [vpSize, setVpSize] = React.useState(() => ({
		w: typeof window !== "undefined" ? (window.innerWidth || 1280) : 1280,
		h: typeof window !== "undefined" ? (window.innerHeight || 720) : 720,
	}));
	const [liveJudge, setLiveJudge] = React.useState(null);
	const [apiLastJudge, setApiLastJudge] = React.useState(null);
	const [nowPlaySnap, setNowPlaySnap] = React.useState(null);
	const lastPlayBidRef = React.useRef(0);
	const lastSnapLiveRef = React.useRef(null);

	React.useEffect(() => {
		setPositions(loadHudPositions());
		setCollapsedMap(loadHudCollapsed());
	}, [hudPosVer]);

	// Keep HUD widgets clamped inside viewport on window resize
	React.useEffect(() => {
		if (!anyVisible || typeof window === "undefined") return undefined;
		const onResize = () => setVpSize({ w: window.innerWidth || 1280, h: window.innerHeight || 720 });
		window.addEventListener("resize", onResize);
		return () => window.removeEventListener("resize", onResize);
	}, [anyVisible]);

	// Clear cached judgements on character or ruleset switch to prevent 4K/7K cross-mode stale display
	React.useEffect(() => {
		setApiLastJudge(null);
		lastSnapLiveRef.current = null;
	}, [data?.characterId, data?.ruleset]);

	// Poll live judgements (4Hz on play screen, 1Hz idle) + Now Playing progress bar (2Hz)
	React.useEffect(() => {
		if (!anyVisible) return undefined;
		let alive = true;
		let timer = null;

		const tick = () => {
			if (!alive) return;
			if (!document.hidden) {
				let onPlayScreen = false;
				if (showJ) {
					const lv = readLiveCanvasScore();
					if (lv) {
						onPlayScreen = true;
						const stCur = (() => { try { return host?.state?.current?.() || null; } catch { return null; } })();
						const stPlay = stCur?.play || null;
						const bid = Number(stPlay?.beatmapId || 0);
						const bmInfo = resolveHudBeatmapInfo(host, bid);
						const meta = bid ? metaCache.get(bid) : null;
						const rate = Number(stPlay?.rate || 1);
						const mods = Array.isArray(stPlay?.mods) ? stPlay.mods.join(",") : String(stPlay?.mods || "");
						const baseSr = Number(bmInfo?.sr || meta?.sr || stPlay?.starRating || stPlay?.sr || 0);
						let estPp = null;
						let fcPp = null;
						if (lv.judged > 0) {
							if (bmInfo?.loved) {
								estPp = 0;
								fcPp = 0;
							} else if (baseSr > 0) {
								const effSr = spResolveLiveManiaEffSr(bid, baseSr, rate, mods, data?.ppData);
								const chart = bid ? chartCache.get(bid) : null;
								const notes = Math.max(chart?.totalObjs || 0, bmInfo?.objects || meta?.objects || 0, lv.maxObjects || 0, lv.judged);
								estPp = calcLiveManiaPp(effSr, lv.counts, notes, mods);
								if ((lv.counts?.MISS || 0) > 0) {
									fcPp = calcLiveManiaPp(effSr, { ...lv.counts, MISS: 0 }, notes, mods);
								}
							}
						}
						const snap = {
							...lv,
							bid,
							title: meta?.title || bmInfo?.title || stPlay?.title || (bid ? `Beatmap #${bid}` : "Playing"),
							rate,
							mods: normalizeMods(mods, false),
							pp: estPp,
							fcPp,
						};
						lastSnapLiveRef.current = snap;
						setLiveJudge((prev) => (
							prev && prev.bid === snap.bid && prev.judged === snap.judged && prev.maxCombo === snap.maxCombo &&
							prev.pp === snap.pp && prev.rate === snap.rate && prev.mods === snap.mods && prev.title === snap.title
								? prev
								: snap
						));
					} else {
						setLiveJudge((prev) => (prev === null ? null : null));
					}
				}
				if (showNP) {
					try {
						const play = host?.state?.current?.()?.play;
						const now = Date.now();
						if (play && play.beatmapId && typeof play.startedAt === "number" && typeof play.endsAt === "number" && play.endsAt > now - 1500) {
							const bid = Number(play.beatmapId);
							lastPlayBidRef.current = bid;
							const meta = metaCache.get(bid);
							const rate = Number(play.rate || 1);
							const mods = normalizeMods(Array.isArray(play.mods) ? play.mods.join(",") : String(play.mods || ""), false);
							const totalMs = Math.max(1000, play.endsAt - play.startedAt);
							const leftMs = Math.max(0, play.endsAt - now);
							const leftSec = Math.ceil(leftMs / 1000);
							const pct = Math.round(clamp(((totalMs - leftMs) / totalMs) * 100, 0, 100) * 5) / 5;
							const pred = refreshCfg?.hudShowPassBadge ? predictLivePlay(host) : null;
							setNowPlaySnap((prev) => {
								if (
									prev && prev.active && prev.bid === bid && prev.leftSec === leftSec &&
									prev.pct === pct && prev.rate === rate && prev.mods === mods &&
									(prev.pred?.status || "") === (pred?.status || "")
								) {
									return prev;
								}
								return {
									active: true,
									bid,
									title: meta?.title || play.title || `Beatmap #${bid}`,
									version: meta?.version || "",
									sr: meta?.sr ? calcEffSr(meta.sr, rate, mods) : 0,
									rate,
									mods,
									leftSec,
									pct,
									pred,
								};
							});
						} else {
							setNowPlaySnap((prev) => (prev && !prev.active ? prev : { active: false }));
						}
					} catch {
						setNowPlaySnap((prev) => (prev && !prev.active ? prev : { active: false }));
					}
				}
				timer = setTimeout(tick, onPlayScreen ? 250 : 600);
			} else {
				timer = setTimeout(tick, 1200);
			}
		};

		tick();
		return () => {
			alive = false;
			if (timer) clearTimeout(timer);
		};
	}, [anyVisible, showJ, showNP, host, data?.ppData, refreshCfg?.hudShowPassBadge]);

	// Fallback: fetch recent score statistics via host.api.characterScores (immediate + 6.5s post-play retry after score upload)
	React.useEffect(() => {
		if (!showJ || !data?.characterId) return undefined;
		if (data?.latestScoreDetail?.hasCounts) return undefined;
		if (typeof host?.api?.characterScores !== "function") return undefined;
		let cancelled = false;
		const pull = () => {
			host.api.characterScores(data.characterId, "recent", { ruleset: data.ruleset || "mania7k", limit: 1 })
				.then((list) => {
					if (cancelled || !Array.isArray(list) || !list[0]?.statistics) return;
					const sc = list[0];
					const counts = {};
					let nonMiss = 0;
					for (const name of HUD_JUDGEMENTS) {
						const v = Number(sc.statistics[name.toLowerCase()]);
						counts[name] = Number.isFinite(v) && v >= 0 ? Math.round(v) : 0;
						if (name !== "MISS") nonMiss += counts[name];
					}
					if (nonMiss <= 0 && (counts.MISS || 0) <= 0) return;
					const bid = Number(sc.beatmap_id || 0);
					const meta = metaCache.get(bid);
					const rawAcc = Number(sc.accuracy || 0);
					setApiLastJudge({
						live: false,
						bid,
						title: meta?.title || sc.beatmap?.title || `Beatmap #${bid}`,
						rate: Number(sc.rate || 1),
						mods: normalizeMods(Array.isArray(sc.mods) ? sc.mods.join(",") : String(sc.mods || ""), false),
						accuracy: rawAcc > 1.01 ? rawAcc : rawAcc * 100,
						maxCombo: Number(sc.max_combo || 0),
						pp: Number(sc.pp || 0),
						counts,
						hasCounts: true,
					});
				})
				.catch(() => {});
		};
		pull();
		const retryTimer = setTimeout(pull, 6500);
		return () => {
			cancelled = true;
			clearTimeout(retryTimer);
		};
	}, [showJ, data?.characterId, data?.ruleset, data?.latestPlay?.playedAt, data?.latestScoreDetail?.hasCounts, host]);

	// Compute Next Level / Prestige list (memoized — zero re-compute on 250ms tick!)
	const nextLevelData = React.useMemo(() => {
		if (!showNL) return { items: [], sourceNote: "" };
		return computeHudNextLevels({
			data,
			host,
			liveWarmup,
			mode: refreshCfg?.hudNextMode || "next",
			count: refreshCfg?.hudNextCount || 3,
		});
	}, [showNL, data, host, liveWarmup?.bar, refreshCfg?.hudNextMode, refreshCfg?.hudNextCount, nowPlaySnap?.bid]);

	const [clockMinTick, setClockMinTick] = React.useState(() => Math.floor(Date.now() / 60000));
	React.useEffect(() => {
		if (!showTP) return undefined;
		const hnd = setInterval(() => setClockMinTick(Math.floor(Date.now() / 60000)), 30000);
		return () => clearInterval(hnd);
	}, [showTP]);

	// Compute optional 4th Thermal Pace card (memoized, refreshes every 30s so wall-clock times never freeze)
	const thermalPaceData = React.useMemo(() => {
		if (!showTP) return null;
		return computeHudThermalPace({ data, host, liveWarmup });
	}, [showTP, data, host, liveWarmup?.bar, liveWarmup?.minutes, nowPlaySnap?.bid, clockMinTick]);

	if (!anyVisible) return null;

	const snapEnabled = refreshCfg?.hudSnap !== false;
	const sc = clamp(Number(refreshCfg?.hudScale || 100), 80, 120) / 100;
	const visMap = { judgements: showJ, nowPlaying: showNP, nextLevel: showNL, thermalPace: showTP };
	const getCardMetrics = () => {
		const out = {};
		for (const cid of HUD_CARD_IDS) {
			const el = cardRefs.current[cid];
			const rect = el && typeof el.getBoundingClientRect === "function" ? el.getBoundingClientRect() : null;
			out[cid] = {
				visible: Boolean(visMap[cid]),
				w: rect && rect.width > 40 ? rect.width : Math.round(236 * sc),
				h: rect && rect.height > 20 ? rect.height : Math.round((collapsedMap[cid] ? 54 : 112) * sc),
			};
		}
		return out;
	};
	const bindCardRef = (cid) => (el) => {
		if (el) cardRefs.current[cid] = el;
		else delete cardRefs.current[cid];
	};
	const handleToggleCollapse = (cid) => {
		setCollapsedMap((prev) => {
			const next = { ...prev, [cid]: !prev[cid] };
			saveHudCollapsed(next);
			return next;
		});
	};
	const handleMoveEnd = (id, xy) => {
		setPositions((prev) => {
			const next = { ...prev, [id]: xy };
			saveHudPositions(next);
			return next;
		});
	};

	// Resolve active Judgements data source: Live canvas > fresh live-end snapshot > SQLite detail > API recent
	const freshLiveSnap = lastSnapLiveRef.current && (!data?.latestPlay?.bid || lastSnapLiveRef.current.bid === data.latestPlay.bid)
		? { ...lastSnapLiveRef.current, live: false }
		: null;
	const judgeData = liveJudge
		|| (data?.latestScoreDetail?.hasCounts ? { live: false, ...data.latestScoreDetail } : null)
		|| freshLiveSnap
		|| apiLastJudge
		|| (lastSnapLiveRef.current ? { ...lastSnapLiveRef.current, live: false } : null)
		|| (data?.latestScoreDetail ? { live: false, ...data.latestScoreDetail } : null);

	// Resolve reliable PP for both Live & Last-Map HUD footer (never stuck at "--pp" when score/result/formula has PP)
	const resolvedJudgePp = (() => {
		if (!judgeData) return null;
		if (judgeData.live) return Number.isFinite(judgeData.pp) ? judgeData.pp : null;
		if (Number.isFinite(judgeData.pp) && judgeData.pp > 0) return judgeData.pp;
		const stRes = (() => { try { return host?.state?.current?.()?.result || null; } catch { return null; } })();
		if (stRes && Number(stRes.beatmapId) === Number(judgeData.bid) && Number.isFinite(Number(stRes.pp))) {
			return Number(stRes.pp);
		}
		if (data?.latestPlay && Number(data.latestPlay.bid) === Number(judgeData.bid) && Number.isFinite(Number(data.latestPlay.pp))) {
			return Number(data.latestPlay.pp);
		}
		if (data?.latestScoreDetail && Number(data.latestScoreDetail.bid) === Number(judgeData.bid) && Number.isFinite(Number(data.latestScoreDetail.pp))) {
			return Number(data.latestScoreDetail.pp);
		}
		if (judgeData.counts && judgeData.bid) {
			const bmInfo = resolveHudBeatmapInfo(host, judgeData.bid);
			if (bmInfo?.loved) return 0;
			if (bmInfo?.sr > 0) {
				const effSr = spResolveLiveManiaEffSr(judgeData.bid, bmInfo.sr, judgeData.rate || 1, judgeData.mods || "", data?.ppData);
				const chart = judgeData.bid ? chartCache.get(judgeData.bid) : null;
				const p = calcLiveManiaPp(effSr, judgeData.counts, chart?.totalObjs || bmInfo.objects || 0, judgeData.mods || "");
				if (Number.isFinite(p)) return p;
			}
		}
		return Number.isFinite(judgeData.pp) ? judgeData.pp : null;
	})();

	const hasFullJudgeCounts = Boolean(judgeData && (judgeData.live || judgeData.hasCounts));
	const judgeRows = hasFullJudgeCounts && judgeData?.counts
		? HUD_JUDGEMENTS.filter((k) => k !== "DIVINE" || (judgeData.counts.DIVINE || 0) > 0)
		: [];
	const totalJudgeNotes = judgeRows.reduce((s, k) => s + (judgeData?.counts?.[k] || 0), 0);
	const maCnt = (judgeData?.counts?.DIVINE || 0) + (judgeData?.counts?.MARVELOUS || 0);
	const paCnt = judgeData?.counts?.PERFECT || 0;
	const mapaText = hasFullJudgeCounts && maCnt > 0 ? (paCnt > 0 ? `${(maCnt / paCnt).toFixed(1)}:1` : `${maCnt}:0`) : "";

	const miniJudge = judgeData
		? `${judgeData.accuracy != null ? `${judgeData.accuracy.toFixed(2)}%` : "--%"}${refreshCfg?.hudShowMapa && mapaText ? ` · MA ${mapaText}` : ""}${resolvedJudgePp != null ? ` · ${Math.round(resolvedJudgePp)}pp` : ""}`
		: "等待战绩同步...";
	const miniNowPlay = nowPlaySnap?.active
		? `${nowPlaySnap.title} · ${fmtTime(nowPlaySnap.leftSec)} left`
		: (data?.latestPlay ? `Idle · 上局 ${data.latestPlay.title}` : "Idle · 等待排程");
	const firstNl = nextLevelData.items[0];
	const miniNextLv = firstNl
		? `${firstNl.label} Lv${firstNl.level} · ${firstNl.text}`
		: "队列暂无产出";
	const miniThermal = thermalPaceData
		? `${thermalPaceData.stage.label.split(" ")[0]} ${thermalPaceData.barPct}% · XP ${thermalPaceData.xpKeptPct}%`
		: "待同步热身...";

	const sharedCardProps = {
		vpSize,
		locked: Boolean(refreshCfg?.hudLocked),
		opacity: refreshCfg?.hudOpacity,
		scale: refreshCfg?.hudScale,
		snapEnabled,
		allPositions: positions,
		getCardMetrics,
		onToggleCollapse: handleToggleCollapse,
		onMoveEnd: handleMoveEnd,
	};

	const tpStage = thermalPaceData?.stage;
	const tpSegActiveCls = tpStage?.id === "cold" ? "active-cold" : tpStage?.id === "warming" ? "active-warm" : tpStage?.id === "peak" ? "active-peak" : tpStage?.id === "pushing" ? "active-push" : "active-fat";
	const tpSegIdx = tpStage?.id === "cold" ? 0 : tpStage?.id === "warming" ? 1 : tpStage?.id === "peak" ? 2 : 3;

	const stripPos = positions.nowPlaying || positions.judgements || { x: Math.max(16, vpSize.w - 420), y: 16 };
	const activeStripPos = dragPos || stripPos;
	const stripExpanded = !Boolean(collapsedMap.nowPlaying);
	const locked = Boolean(refreshCfg?.hudLocked);
	const op = clamp(Number(refreshCfg?.hudOpacity ?? 95), 35, 100) / 100;

	const computeStripClamped = (rawX, rawY, w, h) => {
		const pad = 8;
		const effW = Math.max(140, Math.round(w || 340));
		const effH = Math.max(34, Math.round(h || 36));
		const maxX = Math.max(pad, vpSize.w - effW - pad);
		const maxY = Math.max(pad, vpSize.h - effH - pad);
		let nx = clamp(Math.round(rawX), pad, maxX);
		let ny = clamp(Math.round(rawY), pad, maxY);
		let snapped = false;
		if (snapEnabled) {
			const thr = 20;
			if (nx - pad <= thr) { nx = pad; snapped = true; }
			else if (maxX - nx <= thr) { nx = maxX; snapped = true; }
			if (ny - pad <= thr) { ny = pad; snapped = true; }
			else if (maxY - ny <= thr) { ny = maxY; snapped = true; }
		}
		return { x: nx, y: ny, snapped };
	};

	const onStripDown = (e) => {
		if (locked || e.button !== 0 || e.target.closest("button")) return;
		e.stopPropagation();
		e.preventDefault();
		try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
		const rect = hudRef.current?.getBoundingClientRect?.();
		const w = rect?.width || 340;
		const h = rect?.height || 36;
		dragRef.current = {
			pointerId: e.pointerId,
			startX: e.clientX,
			startY: e.clientY,
			origX: stripPos.x,
			origY: stripPos.y,
			w,
			h,
			moved: false,
			lastPos: null,
		};
		setDragPos({ x: stripPos.x, y: stripPos.y });
		setSnappedEdge(false);
	};

	const onStripMove = (e) => {
		const d = dragRef.current;
		if (!d || d.pointerId !== e.pointerId) return;
		e.stopPropagation();
		const dx = e.clientX - d.startX;
		const dy = e.clientY - d.startY;
		if (!d.moved && Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
		const res = computeStripClamped(d.origX + dx, d.origY + dy, d.w, d.h);
		d.moved = true;
		d.lastPos = { x: res.x, y: res.y };
		setDragPos(d.lastPos);
		setSnappedEdge(res.snapped);
	};

	const finishStripDrag = (e) => {
		const d = dragRef.current;
		if (!d) return;
		dragRef.current = null;
		try {
			if (e?.currentTarget?.hasPointerCapture?.(d.pointerId)) {
				e.currentTarget.releasePointerCapture(d.pointerId);
			}
		} catch { /* ignore */ }
		if (d.moved && d.lastPos) {
			handleMoveEnd("nowPlaying", d.lastPos);
		}
		setDragPos(null);
		setSnappedEdge(false);
	};

	const wuPct = thermalPaceData ? thermalPaceData.barPct : Math.round(((liveWarmup?.bar ?? data?.warmup?.bar) ?? 0.5) * 100);
	const wuWord = (tpStage?.label || "Peak").split(" ")[0];
	const wuCol = tpStage?.id === "peak" ? "var(--gold)" : tpStage?.id === "cold" ? "var(--cyan)" : tpStage?.id === "fatigued" ? "var(--danger)" : "var(--ice)";
	const drawerCols = (showJ ? 1 : 0) + ((showNP || showTP) ? 1 : 0) + (showNL ? 1 : 0);
	const estHudW = stripExpanded ? (drawerCols <= 1 ? 196 : drawerCols === 2 ? 316 : 436) : 240;

	return h(
		"div",
		{
			ref: hudRef,
			className: `c7-hud ${dragPos ? "dragging" : ""} ${snappedEdge ? "snapped" : ""}`,
			style: {
				left: `${clamp(activeStripPos.x, 8, Math.max(16, vpSize.w - Math.round(estHudW * sc) - 8))}px`,
				top: `${clamp(activeStripPos.y, 8, Math.max(16, vpSize.h - 42))}px`,
				opacity: op,
				transform: `scale(${sc})`,
			},
		},
		h(
			"div",
			{
				className: `c7-hud-bar ${locked ? "locked" : ""}`,
				onPointerDown: onStripDown,
				onPointerMove: onStripMove,
				onPointerUp: finishStripDrag,
				onPointerCancel: finishStripDrag,
				onLostPointerCapture: finishStripDrag,
				onDoubleClick: () => handleToggleCollapse("nowPlaying"),
				title: "CHRONO-7 遥测条 · 拖拽移动（靠边自动磁吸），双击或点右侧箭头展开明细",
			},
			h(Brand7Key, null),
			showNP && h("span", { style: { color: nowPlaySnap?.active ? "var(--ice)" : "var(--fg-3)", fontWeight: 800 } }, nowPlaySnap?.active ? fmtTime(nowPlaySnap.leftSec) : "IDLE"),
			showTP && h(React.Fragment, null, h("span", { className: "c7-hud-sep" }), h("span", { style: { color: wuCol, fontWeight: 750 } }, `${wuPct}% ${wuWord}`)),
			showJ && judgeData && h(
				React.Fragment,
				null,
				h("span", { className: "c7-hud-sep" }),
				h("span", null, `${judgeData.accuracy != null ? `${judgeData.accuracy.toFixed(2)}%` : "--%"}${resolvedJudgePp != null ? ` · ${Math.round(resolvedJudgePp)}pp` : ""}`),
			),
			showNL && firstNl && h(
				React.Fragment,
				null,
				h("span", { className: "c7-hud-sep" }),
				h("span", { style: { color: "var(--mint)" } }, `${firstNl.label} ${firstNl.text}`),
			),
			h(
				"button",
				{
					className: "btn-ghost",
					style: { padding: "2px 5px", marginLeft: "2px", fontSize: "11px" },
					onClick: () => handleToggleCollapse("nowPlaying"),
					title: stripExpanded ? "收起遥测抽屉" : "展开三格遥测明细",
				},
				stripExpanded ? "▴" : "▾",
			),
		),
		stripExpanded &&
			h(
				"div",
				{
					className: "c7-hud-drawer",
					style: (() => {
						const cols = (showJ ? 1 : 0) + ((showNP || showTP) ? 1 : 0) + (showNL ? 1 : 0);
						if (cols <= 1) return { width: "188px", minWidth: "176px", gridTemplateColumns: "1fr" };
						if (cols === 2) return { minWidth: "300px", gridTemplateColumns: "1fr 1fr" };
						return { minWidth: "420px", gridTemplateColumns: "repeat(3, minmax(128px, 1fr))" };
					})(),
				},
				showJ &&
					h(
						"div",
						{ style: { display: "flex", flexDirection: "column", gap: "3px" } },
						h("div", { className: "xp-sub", style: { fontWeight: 700, color: "var(--ice)" } }, judgeData?.live ? "实时判定" : "上局判定"),
						judgeRows.length > 0
							? judgeRows.map((name) =>
									h("div", { key: name, style: { display: "flex", justifyContent: "space-between", fontFamily: "var(--mono)" } },
										h("span", { style: { color: HUD_JUDGE_COLORS[name], fontSize: "10.5px", fontWeight: 700 } }, name.slice(0, 4)),
										h("span", null, fmtCompactInt(judgeData.counts[name] || 0)),
									),
							  )
							: h("div", { className: "xp-sub" }, "等待游玩数据"),
						refreshCfg?.hudShowMapa !== false && mapaText && h("div", { className: "xp-sub" }, `彩黄比 ${mapaText}`),
					),
				(showNP || showTP) &&
					h(
						"div",
						{ style: { display: "flex", flexDirection: "column", gap: "4px", minWidth: 0 } },
						h("div", { className: "xp-sub", style: { fontWeight: 700, color: "var(--gold)" } }, "曲目与温区"),
						h("div", { style: { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontWeight: 700 } },
							refreshCfg?.hudShowPassBadge && nowPlaySnap?.active && (nowPlaySnap?.pred?.status === "fail" || nowPlaySnap?.pred?.status === "pass") &&
								h("span", { style: { marginRight: "5px", fontSize: "10px", fontWeight: 800, color: nowPlaySnap.pred.status === "fail" ? "var(--danger)" : "var(--mint)" } }, nowPlaySnap.pred.status === "fail" ? "[FAIL]" : "[PASS]"),
							nowPlaySnap?.active ? nowPlaySnap.title : (data?.latestPlay?.title || "空闲待命"),
						),
						thermalPaceData && h("div", { className: "xp-sub" }, `物理XP保留 ${thermalPaceData.xpKeptPct}% · ${thermalPaceData.peakValue}`),
						thermalPaceData && h("div", { className: "xp-sub" }, `疲劳预期: ${thermalPaceData.fatigueValue}`),
					),
				showNL &&
					h(
						"div",
						{ style: { display: "flex", flexDirection: "column", gap: "3px" } },
						h("div", { className: "xp-sub", style: { fontWeight: 700, color: "var(--mint)" } }, refreshCfg?.hudNextMode === "prestige" ? "最近转生" : "最近升级"),
						nextLevelData.items.length
							? nextLevelData.items.map((it) =>
									h("div", { key: it.skill, style: { display: "flex", justifyContent: "space-between", gap: "6px", fontFamily: "var(--mono)" } },
										h("span", null, `${it.label} L${it.level}`),
										h("span", { style: { color: "var(--ice)", fontWeight: 700 } }, it.text),
									),
							  )
							: h("div", { className: "xp-sub" }, "队列无产出"),
					),
			),
	);
}
// ─── Dedicated Settings & Preferences Center Tab ────────────────────────────
function SettingsTab({ refreshCfg, chartStats, updateInfo, onUpdateChecked, onUpdateRefreshCfg, onRebuildCharts, onClearCharts, onResetHudPos, onResetLauncherPos, onResetAllPrefs, onImportBundle, onOpenGuide }) {
	const [confirmReset, setConfirmReset] = React.useState(false);
	const [checkingUpd, setCheckingUpd] = React.useState(false);
	const [toastMsg, setToastMsg] = React.useState("");
	const [toastErr, setToastErr] = React.useState(false);
	const [showImportBox, setShowImportBox] = React.useState(false);
	const [importText, setImportText] = React.useState("");
	const fileInputRef = React.useRef(null);
	const flashTimerRef = React.useRef(null);

	React.useEffect(() => {
		return () => {
			if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
		};
	}, []);

	const flash = (msg, isErr = false) => {
		if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
		setToastMsg(msg);
		setToastErr(isErr);
		flashTimerRef.current = setTimeout(() => {
			flashTimerRef.current = null;
			setToastMsg("");
			setToastErr(false);
		}, 3200);
	};

	const handleExportJson = () => {
		const bundle = exportSkillPilotBundle();
		const text = JSON.stringify(bundle, null, 2);
		downloadJsonFile(`skillpilot-config-${new Date().toISOString().slice(0, 10)}.json`, text);
		flash(`已导出全局配置迁移包（含偏好、HUD 坐标、${bundle.data.playlistBackups.length} 条歌单备份与 ${bundle.data.offlineHistory.length} 条离线战报）。`);
	};

	const handleCopyJson = async () => {
		const bundle = exportSkillPilotBundle();
		const ok = await copyText(JSON.stringify(bundle));
		flash(ok ? "已将完整配置与备份箱 JSON 复制到剪贴板。" : "剪贴板写入受限，请改用「导出 JSON 文件」。", !ok);
	};

	const applyImportedJson = (raw) => {
		const res = validateAndImportSkillPilotBundle(raw);
		if (!res.ok) {
			flash(res.error || "导入失败：配置包格式无效。", true);
			return;
		}
		onImportBundle?.(res);
		setShowImportBox(false);
		setImportText("");
		const parts = [];
		if (res.applied.prefs) parts.push("偏好设置");
		if (res.applied.hudPositions) parts.push("HUD 布局");
		if (res.applied.backupsCount != null) parts.push(`${res.applied.backupsCount} 条歌单备份`);
		if (res.applied.historyCount != null) parts.push(`${res.applied.historyCount} 条离线战报`);
		if (res.applied.snapshotsCount != null) parts.push(`${res.applied.snapshotsCount} 天演进快照`);
		flash(`配置迁入成功并已实时生效：${parts.join("、") || "已同步"}。`);
	};

	const handleFilePick = (e) => {
		const file = e.target?.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = () => {
			applyImportedJson(String(reader.result || ""));
			if (fileInputRef.current) fileInputRef.current.value = "";
		};
		reader.onerror = () => flash("读取本地 JSON 文件失败。", true);
		reader.readAsText(file);
	};

	const renderSwitch = (on, onClick, onLbl = "已开启", offLbl = "已关闭") =>
		h("button", { className: `switch-btn ${on ? "on" : ""}`, onClick }, on ? onLbl : offLbl);

	const enabledHudCnt = [refreshCfg.hudJudgements, refreshCfg.hudNowPlaying, refreshCfg.hudNextLevel, refreshCfg.hudThermalPace].filter(Boolean).length;
	const masterHidden = Boolean(refreshCfg.hudMasterHide);

	return h(
		"div",
		{ className: "settings-page" },
		toastMsg &&
			h(
				"div",
				{
					className: "settings-toast",
					style: toastErr ? { background: "rgb(248 113 113 / 12%)", borderColor: "rgb(248 113 113 / 38%)", color: "#fca5a5" } : undefined,
				},
				h("span", { className: `sdot ${toastErr ? "sdot-fail" : "sdot-pass"}` }),
				h("span", null, toastMsg),
			),
		h(
			"div",
			{ className: "settings-banner" },
			h(
				"div",
				{ style: { display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" } },
				h("span", { className: "badge" }, masterHidden ? "HUD 总开关: 暂时隐藏" : `HUD 运行中: ${enabledHudCnt}/4`),
				h("span", { style: { fontSize: "12px", color: "var(--fg-2)" } }, "悬浮卡支持磁性吸附拖拽与「双击标题栏」折叠单行迷你胶囊，全部偏好实时落盘。"),
			),
			h(
				"div",
				{ style: { display: "flex", alignItems: "center", gap: "6px" } },
				h(
					"button",
					{
						className: `btn btn-xs ${!masterHidden ? "btn-active" : ""}`,
						onClick: () => onUpdateRefreshCfg({ hudMasterHide: !masterHidden }),
					},
					masterHidden ? "恢复显示 HUD" : "一键暂隐全部 HUD",
				),
				enabledHudCnt < 4 &&
					h(
						"button",
						{
							className: "btn btn-xs",
							onClick: () => onUpdateRefreshCfg({ hudMasterHide: false, hudJudgements: true, hudNowPlaying: true, hudNextLevel: true, hudThermalPace: true }),
						},
						"全部开启 (4/4)",
					),
				h("button", { className: "btn btn-xs", onClick: () => { onResetHudPos?.(); flash("已重置 HUD 悬浮窗位置并展开全部折叠状态。"); } }, "重置悬浮窗布局"),
			),
		),
		h(
			"div",
			{ className: "settings-grid" },
			// ── Card 1: Floating In-Game HUD Widgets ──
			h(
				"section",
				{ className: "settings-card" },
				h(
					"div",
					{ className: "settings-card-head" },
					h("span", { className: "settings-card-title" }, h("span", { className: "brand-pip" }), "常驻 HUD 悬浮窗（四张独立组件）"),
					h("span", { className: "settings-card-sub" }, "双击标题栏折叠迷你态 · 拖拽磁性吸附"),
				),
				h(
					"div",
					{ className: "settings-card-body" },
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "JUDGEMENTS（判定分布悬浮卡）"), h("span", { className: "setting-desc" }, "游玩界面 4Hz 只读实时统计，其余界面自动回退显示上局判定、最大连击与 PP")),
						renderSwitch(Boolean(refreshCfg.hudJudgements), () => onUpdateRefreshCfg({ hudJudgements: !refreshCfg.hudJudgements })),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "NOW PLAYING（曲目进度悬浮卡）"), h("span", { className: "setting-desc" }, "实时显示当前曲目名、冰青进度条、剩余倒计时、倍速/Mods 与星数")),
						renderSwitch(Boolean(refreshCfg.hudNowPlaying), () => onUpdateRefreshCfg({ hudNowPlaying: !refreshCfg.hudNowPlaying })),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "NEXT LEVEL（队列升级倒计时悬浮卡）"), h("span", { className: "setting-desc" }, "基于 SkillPilot 热身稳态队列引擎，列出最快升级/转生的技能（含 this map 提示）")),
						renderSwitch(Boolean(refreshCfg.hudNextLevel), () => onUpdateRefreshCfg({ hudNextLevel: !refreshCfg.hudNextLevel })),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "THERMAL PACE（热身与疲劳节拍卡 · 默认关）"), h("span", { className: "setting-desc" }, "独立显示热身进度段、物理 XP 留存、预计 Peak 持续至几点与是否会进入疲劳")),
						renderSwitch(Boolean(refreshCfg.hudThermalPace), () => onUpdateRefreshCfg({ hudThermalPace: !refreshCfg.hudThermalPace })),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "NEXT LEVEL 目标 & 附加标识"), h("span", { className: "setting-desc" }, "追踪下一级/转生条数，以及 MA:PA 黄彩比与 PASS 预测角标")),
						h(
							"div",
							{ style: { display: "flex", gap: "5px", flexWrap: "wrap", justifyContent: "flex-end" } },
							h(
								"div",
								{ className: "seg" },
								[["next", "下一级"], ["prestige", "转生"]].map(([id, lbl]) =>
									h("button", { key: id, className: (refreshCfg.hudNextMode || "next") === id ? "on" : "", onClick: () => onUpdateRefreshCfg({ hudNextMode: id }) }, lbl),
								),
							),
							h(
								"div",
								{ className: "seg" },
								[3, 4, 5].map((n) =>
									h("button", { key: n, className: (refreshCfg.hudNextCount || 3) === n ? "on" : "", onClick: () => onUpdateRefreshCfg({ hudNextCount: n }) }, `${n}条`),
								),
							),
							h("button", { className: `btn btn-xs ${refreshCfg.hudShowMapa ? "btn-active" : ""}`, onClick: () => onUpdateRefreshCfg({ hudShowMapa: !refreshCfg.hudShowMapa }) }, "MA:PA"),
							h("button", { className: `btn btn-xs ${refreshCfg.hudShowPassBadge ? "btn-active" : ""}`, onClick: () => onUpdateRefreshCfg({ hudShowPassBadge: !refreshCfg.hudShowPassBadge }) }, "PASS标"),
						),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "悬浮窗外观（透明度 & 缩放）"), h("span", { className: "setting-desc" }, "按屏幕分辨率与个人偏好微调悬浮卡大小与背景通透度")),
						h(
							"div",
							{ style: { display: "flex", gap: "6px", flexWrap: "wrap", justifyContent: "flex-end" } },
							h(
								"div",
								{ className: "seg" },
								[65, 80, 92, 100].map((v) =>
									h("button", { key: v, className: (refreshCfg.hudOpacity ?? 92) === v ? "on" : "", onClick: () => onUpdateRefreshCfg({ hudOpacity: v }) }, `${v}%`),
								),
							),
							h(
								"div",
								{ className: "seg" },
								[85, 95, 100, 110].map((v) =>
									h("button", { key: v, className: (refreshCfg.hudScale || 100) === v ? "on" : "", onClick: () => onUpdateRefreshCfg({ hudScale: v }) }, `${v}%`),
								),
							),
						),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "布局交互（磁性吸附 / 锁定 / 开面板隐藏）"), h("span", { className: "setting-desc" }, "磁性吸附自动对齐屏幕边缘与相邻卡片（8px 间距）；双击任意标题栏可折叠")),
						h(
							"div",
							{ style: { display: "flex", gap: "5px", flexWrap: "wrap", justifyContent: "flex-end" } },
							h("button", { className: `btn btn-xs ${refreshCfg.hudSnap !== false ? "btn-active" : ""}`, onClick: () => onUpdateRefreshCfg({ hudSnap: refreshCfg.hudSnap === false }) }, "磁性吸附"),
							h("button", { className: `btn btn-xs ${refreshCfg.hudLocked ? "btn-active" : ""}`, onClick: () => onUpdateRefreshCfg({ hudLocked: !refreshCfg.hudLocked }) }, refreshCfg.hudLocked ? "已锁定" : "允许拖拽"),
							h("button", { className: `btn btn-xs ${refreshCfg.hudHideInPanel ? "btn-active" : ""}`, onClick: () => onUpdateRefreshCfg({ hudHideInPanel: !refreshCfg.hudHideInPanel }) }, "开面板隐藏"),
							h("button", { className: "btn btn-xs", onClick: () => { onResetHudPos?.(); flash("已重置 HUD 悬浮窗坐标并展开全部卡片。"); } }, "重置"),
						),
					),
				),
			),

			// ── Card 2: Peak Planner Default Parameters ──
			h(
				"section",
				{ className: "settings-card" },
				h(
					"div",
					{ className: "settings-card-head" },
					h("span", { className: "settings-card-title" }, "Peak 智能编排默认参数"),
					h("span", { className: "settings-card-sub" }, "新打开编排页时的默认排程约束"),
				),
				h(
					"div",
					{ className: "settings-card-body" },
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "默认挂机排程时长"), h("span", { className: "setting-desc" }, "控制 Peak 智能编排默认生成的歌单目标总时长")),
						h(
							"div",
							{ className: "seg" },
							[4, 8, 12, 24].map((hr) =>
								h("button", { key: hr, className: (refreshCfg.defaultPlanHours || 12) === hr ? "on" : "", onClick: () => onUpdateRefreshCfg({ defaultPlanHours: hr }) }, `${hr}h`),
							),
						),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "默认启用 Peak 对称恒温闭环"), h("span", { className: "setting-desc" }, "自动交替穿插物理升温图与慢速/非物理降温图，将热身锚定在 40%–60% 中心腹地，防冷手亦防 Pushing")),
						renderSwitch(refreshCfg.defaultKeepPeak !== false, () => onUpdateRefreshCfg({ defaultKeepPeak: refreshCfg.defaultKeepPeak === false })),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "非免疫技能单曲连刷上限"), h("span", { className: "setting-desc" }, "限制 Accuracy / Focus / SV / Memory 等吃衰减谱面的单曲最大出现次数")),
						h(
							"div",
							{ className: "seg" },
							[3, 6, 8].map((n) =>
								h("button", { key: n, className: (refreshCfg.defaultMaxNonImm || 6) === n ? "on" : "", onClick: () => onUpdateRefreshCfg({ defaultMaxNonImm: n }) }, `≤${n}次`),
							),
						),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "免疫技能单曲连刷上限"), h("span", { className: "setting-desc" }, "限制 Speed / Jacks / LN / Stamina 等免疫衰减谱面的单曲最大出现次数")),
						h(
							"div",
							{ className: "seg" },
							[5, 10, 15, 20].map((n) =>
								h("button", { key: n, className: (refreshCfg.defaultMaxImm || 10) === n ? "on" : "", onClick: () => onUpdateRefreshCfg({ defaultMaxImm: n }) }, `≤${n}次`),
							),
						),
					),
				),
			),

			// ── Card 3: Sync Strategy, Launcher & Offline Reports ──
			h(
				"section",
				{ className: "settings-card" },
				h(
					"div",
					{ className: "settings-card-head" },
					h("span", { className: "settings-card-title" }, "数据同步、悬浮球与离线战报"),
					h("span", { className: "settings-card-sub" }, "快捷键始终为 Ctrl + Shift + K / Esc"),
				),
				h(
					"div",
					{ className: "settings-card-body" },
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "每局结算自动刷新"), h("span", { className: "setting-desc" }, "完曲后自动同步本地 SQLite 战绩与实时 Warm-up（面板收起时按 30s 节流防卡顿）")),
						renderSwitch(Boolean(refreshCfg.onPlayEnd), () => onUpdateRefreshCfg({ onPlayEnd: !refreshCfg.onPlayEnd })),
					),
					h("div",{className:"setting-item"},
						h("div",{className:"setting-info"},h("span",{className:"setting-title"},"角色历史校准"),h("span",{className:"setting-desc"},"重开游戏后用已同步的 7K 成绩与 XP 还原离线进度，按角色保存在本机。")),
						renderSwitch(Boolean(refreshCfg.personalCalibration),()=>onUpdateRefreshCfg({personalCalibration:!refreshCfg.personalCalibration})),
					),
					h("div",{className:"setting-item"},
						h("div",{className:"setting-info"},h("span",{className:"setting-title"},"7K Score Tracker 热身校准"),h("span",{className:"setting-desc"},"角色历史校准开启时，只读本机已有的同角色热身与技能记录。不上传，不需要另装插件。")),
						renderSwitch(Boolean(refreshCfg.trackerHeat),()=>onUpdateRefreshCfg({trackerHeat:!refreshCfg.trackerHeat})),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "#maps 新下载 7K 谱面后台巡检"), h("span", { className: "setting-desc" }, "桌面端合并处理曲库变更通知。没有通知接口时每 2 分钟检查一次。")),
						renderSwitch(Boolean(refreshCfg.watchMaps), () => onUpdateRefreshCfg({ watchMaps: !refreshCfg.watchMaps })),
					),
					h("div",{className:"setting-item"},
      h("div",{className:"setting-info"},h("span",{className:"setting-title"},"自动全库建模"),h("span",{className:"setting-desc"},"关闭后不再自动解析全库，仍能手动建模和按需补读。暂停后保留已完成的缓存。")),
      renderSwitch(Boolean(refreshCfg.autoModel),()=>onUpdateRefreshCfg({autoModel:!refreshCfg.autoModel}))),
     h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "定时全量刷新间隔"), h("span", { className: "setting-desc" }, "默认关闭以保持零性能开销；如需长时挂机自动刷新可选 5m/15m")),
						h(
							"div",
							{ className: "seg" },
							[[0, "关闭"], [60, "1m"], [300, "5m"], [900, "15m"]].map(([sec, lbl]) =>
								h("button", { key: sec, className: refreshCfg.intervalSec === sec ? "on" : "", onClick: () => onUpdateRefreshCfg({ intervalSec: sec }) }, lbl),
							),
						),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "挂机哨兵轻提醒（4h 同项防打扰冷却）"), h("span", { className: "setting-desc" }, "在逼近疲劳红线（≥285m）、连败 ≥3 局、智能推荐转生或出现高 ROI 可购基因时给出可静音轻提醒")),
						h(
							"div",
							{ style: { display: "flex", gap: "5px", flexWrap: "wrap", justifyContent: "flex-end", flexShrink: 0 } },
							renderSwitch(refreshCfg.sentinelEnabled !== false, () => onUpdateRefreshCfg({ sentinelEnabled: refreshCfg.sentinelEnabled === false })),
							refreshCfg.sentinelEnabled !== false &&
								h(
									React.Fragment,
									null,
									h("button", { className: `btn btn-xs ${refreshCfg.sentinelFatigue !== false ? "btn-active" : ""}`, onClick: () => onUpdateRefreshCfg({ sentinelFatigue: refreshCfg.sentinelFatigue === false }) }, "疲劳预警"),
									h("button", { className: `btn btn-xs ${refreshCfg.sentinelFailStreak !== false ? "btn-active" : ""}`, onClick: () => onUpdateRefreshCfg({ sentinelFailStreak: refreshCfg.sentinelFailStreak === false }) }, "连败熔断"),
									h("button", { className: `btn btn-xs ${refreshCfg.sentinelPrestige ? "btn-active" : ""}`, onClick: () => onUpdateRefreshCfg({ sentinelPrestige: !refreshCfg.sentinelPrestige }) }, "可转生"),
									h("button", { className: `btn btn-xs ${refreshCfg.sentinelGene ? "btn-active" : ""}`, onClick: () => onUpdateRefreshCfg({ sentinelGene: !refreshCfg.sentinelGene }) }, "高ROI基因"),
								),
						),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "离线收益弹窗提醒与位置"), h("span", { className: "setting-desc" }, "重开游戏时自动汇总离线期间总 XP 进账并弹出战报卡片")),
						h(
							"div",
							{ style: { display: "flex", gap: "6px", flexShrink: 0 } },
							renderSwitch(Boolean(refreshCfg.offlinePopup), () => onUpdateRefreshCfg({ offlinePopup: !refreshCfg.offlinePopup })),
							h(
								"div",
								{ className: "seg" },
								[["top-right", "右上角"], ["center", "居中"]].map(([pos, lbl]) =>
									h("button", { key: pos, className: (refreshCfg.popupPos || "top-right") === pos ? "on" : "", onClick: () => onUpdateRefreshCfg({ popupPos: pos }) }, lbl),
								),
							),
						),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "屏幕边缘贴边悬浮球（SkillPilot 胶囊）"), h("span", { className: "setting-desc" }, "隐藏后仍可随时按 Ctrl + Shift + K 呼出战术控制台")),
						h(
							"div",
							{ style: { display: "flex", gap: "6px", flexShrink: 0 } },
							renderSwitch(refreshCfg.showLauncher !== false, () => onUpdateRefreshCfg({ showLauncher: refreshCfg.showLauncher === false })),
							h("button", { className: "btn btn-xs", onClick: () => { onResetLauncherPos?.(); flash("悬浮球已归位至左侧屏幕边缘 78%。"); } }, "归位"),
						),
					),
				),
			),

			// ── Card 4: Dedicated .osu Physics Cache & Maintenance ──
			h(
				"section",
				{ className: "settings-card" },
				h(
					"div",
					{ className: "settings-card-head" },
					h("span", { className: "settings-card-title" }, "本地 .osu 物理缓存库 & 系统维护"),
					h("span", { className: "settings-card-sub" }, "独立 IndexedDB · 支撑体检/冲榜/雷达"),
				),
				h(
					"div",
					{ className: "settings-card-body" },
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "缓存容量上限（重启游戏生效）"), h("span", { className: "setting-desc" }, "7K 曲库推荐 64MB；全库超 2000 首谱面可调至 128MB / 256MB")),
						h(
							"div",
							{ className: "seg" },
							[16, 32, 64, 128, 256].map((mb) =>
								h("button", { key: mb, className: (refreshCfg.cacheCapMb || 64) === mb ? "on" : "", onClick: () => onUpdateRefreshCfg({ cacheCapMb: mb }) }, `${mb}MB`),
							),
						),
					),
					h(
						"div",
						{ className: "setting-item" },
						h(
							"div",
							{ className: "setting-info" },
							h("span", { className: "setting-title" }, "当前建模覆盖率与空间占用"),
							h(
								"span",
								{ className: "setting-desc" },
								chartStats
									? `已用 ${chartStats.mb.toFixed(2)} / ${chartStats.capMb} MB · 已建模 ${chartStats.modeledLocal}/${chartStats.totalLocal} 首${chartStats.building ? " (后台建模中...)" : ""}`
									: "独立缓存库就绪",
							),
						),
						h(
							"div",
							{ style: { display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 } },
							(refreshCfg.cacheCapMb || 64) !== ACTIVE_CACHE_CAP_MB &&
								h("span", { className: "pill pill-risk" }, `${refreshCfg.cacheCapMb}MB 重启生效`),
							h("button", { className: "btn btn-xs btn-primary", onClick: onRebuildCharts }, chartStats?.building ? "暂停建模" : "立即全库建模"),
							h("button", { className: "btn btn-xs", onClick: () => { onClearCharts?.(); flash("已清空独立 .osu 物理缓存库。"); } }, "清空缓存"),
						),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "全局配置与备份箱迁移（JSON）"), h("span", { className: "setting-desc" }, "一键打包导出偏好、HUD 坐标、悬浮球位置、歌单备份箱与离线战报，换机秒级恢复")),
						h(
							"div",
							{ style: { display: "flex", gap: "5px", flexWrap: "wrap", justifyContent: "flex-end", flexShrink: 0 } },
							h("input", { ref: fileInputRef, type: "file", accept: ".json,application/json", style: { display: "none" }, onChange: handleFilePick }),
							h("button", { className: "btn btn-xs btn-primary", onClick: handleExportJson }, "导出 JSON"),
							h("button", { className: "btn btn-xs", onClick: handleCopyJson }, "复制"),
							h("button", { className: `btn btn-xs ${showImportBox ? "btn-active" : ""}`, onClick: () => setShowImportBox((v) => !v) }, showImportBox ? "收起导入" : "导入 JSON"),
						),
					),
					showImportBox &&
						h(
							"div",
							{ className: "cfg-import-box" },
							h("textarea", {
								className: "cfg-import-area",
								value: importText,
								onMouseDown: grabFocus,
								onChange: (e) => setImportText(e.target.value),
								placeholder: "在此粘贴 SkillPilotConfigBundle JSON，或点击下方「选择 .json 文件」直接导入...",
							}),
							h(
								"div",
								{ style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" } },
								h("button", { className: "btn btn-xs", onClick: () => fileInputRef.current?.click() }, "选择 .json 文件"),
								h(
									"div",
									{ style: { display: "flex", gap: "6px" } },
									h("button", { className: "btn btn-xs", onClick: () => { setShowImportBox(false); setImportText(""); } }, "取消"),
									h("button", { className: "btn btn-xs btn-primary", onClick: () => applyImportedJson(importText) }, "校验并立即应用"),
								),
							),
						),
					h(
						"div",
						{ className: "setting-item" },
						h(
							"div",
							{ className: "setting-info" },
							h(
								"span",
								{ className: "setting-title" },
								`版本与一键自动更新 · 当前 v${SP_CURRENT_VERSION}`,
								updateInfo?.hasUpdate && h("span", { className: "pill pill-pass", style: { marginLeft: "6px" } }, `发现新版 ${updateInfo.latestTag}${updateInfo.prerelease ? " (Pre)" : ""}`),
							),
							h(
								"span",
								{ className: "setting-desc" },
								updateInfo?.hasUpdate
									? "可复制下方 PowerShell 一键更新命令或双击 SkillPilot-Updater.cmd 自动校验并覆盖（12h 缓存检测，零后台打扰）"
									: updateInfo?.ok
										? `已是当前通道最新 (${updateInfo.latestTag || `v${SP_CURRENT_VERSION}`}) · 12h 轻量检查`
										: "打开面板时每 12 小时轻量查询 GitHub Releases，支持一键复制安装/更新命令",
							),
						),
						h(
							"div",
							{ style: { display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center", flexShrink: 0 } },
							h(
								"div",
								{ className: "seg" },
								[["stable", "正式版"], ["prerelease", "含 Pre"]].map(([ch, lbl]) =>
									h("button", {
										key: ch,
										className: (refreshCfg.updateChannel || "prerelease") === ch ? "on" : "",
										onClick: () => onUpdateRefreshCfg({ updateChannel: ch }),
									}, lbl),
								),
							),
							renderSwitch(refreshCfg.autoCheckUpdate !== false, () => onUpdateRefreshCfg({ autoCheckUpdate: !(refreshCfg.autoCheckUpdate !== false) }), "自动查", "已关闭"),
							h(
								"button",
								{
									className: "btn btn-xs",
									disabled: checkingUpd,
									onClick: async () => {
										setCheckingUpd(true);
										const res = await spCheckForUpdate({ channel: refreshCfg.updateChannel || "prerelease", force: true });
										setCheckingUpd(false);
										onUpdateChecked?.(res);
										if (!res.ok) flash(`检查更新失败：${res.error || "网络异常"}`, true);
										else if (res.hasUpdate) flash(`发现新版本 ${res.latestTag}！点击「复制更新命令」粘贴到 PowerShell 即可 3 秒自动更新。`);
										else flash(`当前 v${SP_CURRENT_VERSION} 已是 ${res.channel === "stable" ? "正式版" : "抢先版"}通道最新。`);
									},
								},
								checkingUpd ? "检查中..." : "检查更新",
							),
							h(
								"button",
								{
									className: `btn btn-xs ${updateInfo?.hasUpdate ? "btn-primary" : ""}`,
									onClick: async () => {
										const cmd = spBuildUpdateCmd(refreshCfg.updateChannel || "prerelease");
										const ok = await copyText(cmd);
										flash(ok ? "已复制一键更新命令！打开 PowerShell 粘贴回车即可 3 秒自动更新。" : `请手动复制：${cmd}`, !ok);
									},
									title: spBuildUpdateCmd(refreshCfg.updateChannel || "prerelease"),
								},
								"复制更新命令",
							),
							h(
								"button",
								{
									className: "btn btn-xs",
									onClick: () => { try { window.open(updateInfo?.url || `https://github.com/${SP_GITHUB_REPO}/releases`, "_blank", "noopener"); } catch { /* ignore */ } },
								},
								"Releases ↗",
							),
						),
					),
					h(
						"div",
						{ className: "setting-item" },
						h("div", { className: "setting-info" }, h("span", { className: "setting-title" }, "快速上手指南与出厂重置"), h("span", { className: "setting-desc" }, "随时重温核心功能指引，或将所有偏好设置与悬浮窗坐标恢复默认")),
						h(
							"div",
							{ style: { display: "flex", gap: "6px", flexShrink: 0 } },
							h("button", { className: "btn btn-xs", onClick: onOpenGuide }, "打开使用指南"),
							!confirmReset
								? h("button", { className: "btn btn-xs", onClick: () => setConfirmReset(true) }, "恢复默认设置")
								: h(
										"button",
										{
											className: "btn btn-xs btn-primary",
											onClick: () => {
												setConfirmReset(false);
												onResetAllPrefs?.();
												flash("已恢复全部设置与悬浮窗布局至出厂默认值。");
											},
										},
										"确认恢复默认？",
									),
						),
					),
				),
			),
		),
	);
}

function mapLegacyTabToDeck(tabId) {
	if (tabId === "passcheck" || tabId === "planner" || tabId === "autopilot") return { deck: "autopilot", sub: tabId === "passcheck" ? "check" : "plan" };
	if (tabId === "skills" || tabId === "progression") return { deck: "progression", sub: "eta" };
	if (tabId === "bppush" || tabId === "top10" || tabId === "newmaps" || tabId === "radar") {
		return { deck: "radar", sub: tabId === "top10" ? "top10" : tabId === "newmaps" ? "newmaps" : "bppush" };
	}
	if (tabId === "share" || tabId === "offline" || tabId === "settings" || tabId === "vault") {
		return { deck: "vault", sub: tabId === "offline" ? "offline" : tabId === "settings" ? "settings" : "share" };
	}
	return { deck: "autopilot", sub: "plan" };
}

function Panel({ data, host, liveWarmup, loading, error, refreshCfg, chartVersion, chartStats, offlineHistory, initialTab, onUpdateRefreshCfg, onRebuildCharts, onClearCharts, onResetHudPos, onResetLauncherPos, onResetAllPrefs, onImportBundle, onProfileSynced, onRefresh, onPlaylistsChanged, onScanMaps, onPreviewPopup, onClearHistory, onNotifyAction, onOpenGuide, onClose }) {
	const skills = data?.skills || SKILLS_7K;
	const initRoute = mapLegacyTabToDeck(initialTab || "planner");
	const [deck, setDeck] = React.useState(initRoute.deck); // autopilot | progression | radar | vault
	const [updateInfo, setUpdateInfo] = React.useState(() => {
		const c = spReadUpdateCache();
		return c ? { ...c, hasUpdate: spCompareSemver(c.latestVer, SP_CURRENT_VERSION) > 0 } : null;
	});

	React.useEffect(() => {
		if (refreshCfg?.autoCheckUpdate === false) return undefined;
		let alive = true;
		spCheckForUpdate({ channel: refreshCfg?.updateChannel || "prerelease", force: false }).then((res) => {
			if (alive && res?.ok) setUpdateInfo(res);
		});
		return () => { alive = false; };
	}, [refreshCfg?.autoCheckUpdate, refreshCfg?.updateChannel]);
	const [radarSub, setRadarSub] = React.useState(initRoute.deck === "radar" ? initRoute.sub : "bppush"); // bppush | top10 | newmaps
	const [vaultSub, setVaultSub] = React.useState(initRoute.deck === "vault" ? initRoute.sub : "share"); // share | offline | settings
	const [focusSkillReq, setFocusSkillReq] = React.useState(null);
	const [autopilotSubReq, setAutopilotSubReq] = React.useState(initRoute.deck === "autopilot" && initRoute.sub === "check" ? { sub: "check", ts: 1 } : null);

	const jumpToLegacy = React.useCallback((legacyId) => {
		const r = mapLegacyTabToDeck(legacyId);
		setDeck(r.deck);
		if (r.deck === "autopilot") setAutopilotSubReq({ sub: r.sub, ts: Date.now() });
		if (r.deck === "radar") setRadarSub(r.sub);
		if (r.deck === "vault") setVaultSub(r.sub);
	}, []);

	React.useEffect(() => {
		if (initialTab) jumpToLegacy(initialTab);
	}, [initialTab, jumpToLegacy]);

	const handleFocusSkillPlanner = (sk) => {
		setFocusSkillReq({ skill: sk, ts: Date.now() });
		setDeck("autopilot");
	};

	const [activeSkill, setActiveSkill] = React.useState(skills[0]);
	const [sortMode, setSortMode] = React.useState("median");
	const [dedupe, setDedupe] = React.useState(true);
	const panelRef = React.useRef(null);

	React.useEffect(() => { panelRef.current?.focus({ preventScroll: true }); }, []);
	React.useEffect(() => {
		if (data?.skills?.length && !data.skills.includes(activeSkill)) setActiveSkill(data.skills[0]);
	}, [data, activeSkill]);

	const top10Items = React.useMemo(
		() => (data && deck === "radar" && radarSub === "top10" ? getSortedTop10(data.rankings[activeSkill] || [], sortMode, dedupe, true) : []),
		[data?.rankings, deck, radarSub, activeSkill, sortMode, dedupe],
	);
	const wuBar = clamp((liveWarmup?.bar ?? data?.warmup?.bar) ?? 0.5, 0, 1);
	const wu = warmupStageOf(wuBar);
	const hudEnabledCnt = [refreshCfg?.hudJudgements, refreshCfg?.hudNowPlaying, refreshCfg?.hudNextLevel, refreshCfg?.hudThermalPace].filter(Boolean).length;
	const hudMuted = Boolean(refreshCfg?.hudMasterHide);
	const newMapCnt = data?.newMaps?.length || 0;

	const DECKS = [
		{ id: "autopilot", icon: "planner", label: "编排舱", badge: data?.nativePlaylists?.length ? String(data.nativePlaylists.length) : null },
		{ id: "progression", icon: "skills", label: "成长舱", badge: null },
		{ id: "radar", icon: "bppush", label: "冲榜舱", badge: newMapCnt > 0 ? `+${newMapCnt}` : null, hot: newMapCnt > 0 },
		{ id: "vault", icon: "share", label: "档案库", badge: null },
	];

	return h(
		"div",
		null,
		h("div", { className: "backdrop", onClick: onClose }),
		h(
			"div",
			{ ref: panelRef, tabIndex: -1, className: "panel", role: "dialog", "aria-label": "SkillPilot CHRONO-7" },
			// ── Top Flight Bar (Replaces 216px Left Sidebar!) ──
			h(
				"header",
				{ className: "c7-topbar" },
				h(
					"div",
					{ className: "c7-brand" },
					h(Brand7Key, null),
					h("span", { className: "c7-brand-title" }, "SKILLPILOT"),
					h("span", { className: "c7-brand-ver", title: "7K Mania 专属航电控制台" }, "7K · 3.4"),
					data && h("span", { className: "c7-char-tag" }, `${data.characterName || `#${data.characterId || 1}`} · ${data.totalPlays}局`),
				),
				h(
					"nav",
					{ className: "c7-decks", "aria-label": "四大战术舱" },
					DECKS.map((d) =>
						h(
							"button",
							{
								key: d.id,
								className: `c7-deck-btn ${deck === d.id ? "on" : ""}`,
								onClick: () => setDeck(d.id),
							},
							h(Icon, { name: d.icon, size: 13 }),
							h("span", null, d.label),
							d.badge && h("span", { className: `c7-deck-badge ${d.hot ? "hot" : ""}` }, d.badge),
						),
					),
				),
				h("span", { className: "spacer" }),
				(() => {
					const wd = data ? evaluatePlaylistWatchdog(data) : null;
					if (!wd?.active) return null;
					const lbl = wd.severity === "danger" ? "⚠️ 歌单需重编" : wd.severity === "warn" ? "❄️ 产热下移" : "✦ 倍率变动";
					return h("button", {
						className: `btn btn-xs ${wd.severity === "danger" ? "btn-primary" : ""}`,
						onClick: () => { setDeck("autopilot"); setAutopilotSubReq({ sub: "plan", ts: Date.now() }); },
						title: wd.alerts.map((a) => a.text).join("\n"),
						style: wd.severity === "warn" ? { borderColor: "rgba(245,165,36,0.5)", color: "#fcd34d" } : undefined,
					}, lbl);
				})(),
				data &&
					h(
						"div",
						{ className: "c7-top-wu", title: "实时热身光谱（40%–60% 为黄金 Peak）" },
						h("span", { style: { color: wu.id === "peak" ? "var(--gold)" : wu.id === "cold" ? "var(--cyan)" : "var(--ice)", fontWeight: 800 } }, `${Math.round(wuBar * 100)}% ${wu.label.split(" ")[0]}`),
						h(
							"div",
							{ className: "c7-wu-mini-bar" },
							h("span", { className: "c7-wu-mini-zone" }),
							h("span", { className: "c7-wu-mini-pin", style: { left: `${clamp(Math.round(wuBar * 100), 3, 97)}%` } }),
						),
					),
				updateInfo?.hasUpdate &&
					h(
						"button",
						{
							className: "btn btn-xs btn-primary",
							onClick: () => { setDeck("vault"); setVaultSub("settings"); },
							title: `发现新版本 ${updateInfo.latestTag}${updateInfo.prerelease ? " (Pre-release)" : ""}，点击前往一键更新`,
						},
						`⬆ ${updateInfo.latestTag}`,
					),
				h(
					"button",
					{
						className: `btn btn-xs ${!hudMuted && hudEnabledCnt > 0 ? "btn-active" : ""}`,
						onClick: () => {
							if (hudEnabledCnt === 0) { setDeck("vault"); setVaultSub("settings"); }
							else onUpdateRefreshCfg?.({ hudMasterHide: !hudMuted });
						},
						title: "切换局内单条遥测 HUD 显示/隐藏",
					},
					hudEnabledCnt === 0 ? "HUD关" : (hudMuted ? "HUD隐" : "HUD"),
				),
				h("button", { className: "btn btn-xs", onClick: onRefresh, disabled: loading, title: "同步数据库" }, h(Icon, { name: "refresh", size: 12 }), loading ? "..." : "刷新"),
				h("button", { className: "btn-ghost", onClick: onOpenGuide, title: "快速指南" }, h(Icon, { name: "help", size: 14 })),
				h("button", { className: "close-btn", onClick: onClose, title: "关闭 (Esc)" }, h(Icon, { name: "close", size: 14 })),
			),

			// ── Main Deck Body ──
			h(
				"main",
				{ className: "workspace" },
				deck === "vault" && vaultSub === "settings"
					? h(
							React.Fragment,
							null,
							h(
								"div",
								{ className: "c7-subbar" },
								h(
									"div",
									{ className: "seg" },
									[["share", "歌单与分享码"], ["offline", "战报与演进"], ["settings", "系统设置"]].map(([id, lbl]) =>
										h("button", { key: id, className: vaultSub === id ? "on" : "", onClick: () => setVaultSub(id) }, lbl),
									),
								),
							),
							h(SettingsTab, {
								refreshCfg, chartStats, updateInfo, onUpdateChecked: setUpdateInfo, onUpdateRefreshCfg, onRebuildCharts, onClearCharts,
								onResetHudPos, onResetLauncherPos, onResetAllPrefs, onImportBundle, onOpenGuide,
							}),
					  )
					: error
						? h("div", { className: "empty" }, h("div", { className: "empty-title" }, "数据库读取失败"), h("div", { className: "empty-desc" }, String(error)))
						: !data
							? h("div", { className: "empty" }, h("div", { className: "empty-title" }, "正在载入 7K 航电数据..."))
							: deck === "autopilot"
								? h(PlannerTab, {
										data, onProfileSynced, refreshCfg, chartVersion, focusSkillReq,
										onClearFocusSkill: () => setFocusSkillReq(null),
										autopilotSubReq,
										onClearAutopilotSub: () => setAutopilotSubReq(null),
										onPlaylistsChanged: onPlaylistsChanged || onRefresh,
										onNotifyAction, onJumpTab: jumpToLegacy,
								  })
								: deck === "progression"
									? h(SkillsGenesTab, {
											data, host, liveWarmup,
											onFocusSkillPlanner: handleFocusSkillPlanner,
											onProfileSynced,
									  })
									: deck === "radar"
										? h(
												"div",
												{ style: { display: "flex", flexDirection: "column", flex: 1, minHeight: 0, overflow: "hidden" } },
												h(
													"div",
													{ className: "c7-subbar" },
													h(
														"div",
														{ className: "seg" },
														[
															["bppush", "PP / Acc 冲分"],
															["top10", "单技效率 Top10"],
															["newmaps", `新图与宝藏${newMapCnt > 0 ? ` (+${newMapCnt})` : ""}`],
														].map(([id, lbl]) => h("button", { key: id, className: radarSub === id ? "on" : "", onClick: () => setRadarSub(id) }, lbl)),
													),
													h("span", { className: "spacer" }),
													radarSub === "top10" &&
														h(
															"div",
															{ className: "ctrl-row" },
															h("div", { className: "seg" }, [["median", "实时区间"], ["peak", "峰值"], ["xpm", "XP/m"]].map(([id, l]) => h("button", { key: id, className: sortMode === id ? "on" : "", onClick: () => setSortMode(id) }, l))),
															h("button", { className: `btn btn-xs ${dedupe ? "btn-active" : ""}`, onClick: () => setDedupe((v) => !v) }, dedupe ? "去重" : "全速率"),
															h("button", { className: "btn btn-xs", onClick: () => exportCsv(data, sortMode) }, "CSV"),
														),
													radarSub === "newmaps" &&
														h("button", { className: "btn btn-xs btn-primary", onClick: onScanMaps }, "扫描新图"),
												),
												radarSub === "bppush"
													? h(BpPushTab, { data, host, chartVersion, chartStats, onPlaylistsChanged: onPlaylistsChanged || onRefresh, onNotifyAction, onJumpTab: jumpToLegacy })
													: radarSub === "newmaps"
														? h(NewMapsTab, { data, chartVersion, onPlaylistsChanged: onPlaylistsChanged || onRefresh, onNotifyAction })
														: h(
																"div",
																{ style: { display: "flex", flexDirection: "column", flex: 1, minHeight: 0, overflow: "hidden" } },
																h(
																	"div",
																	{ className: "ctrl-bar" },
																	h(
																		"div",
																		{ className: "skill-grid" },
																		skills.map((sk) => {
																			const isImm = data.immuneSet.has(sk);
																			const validCnt = (data.rankings[sk] || []).filter((it) => !it.outdated && it.medXp > 0).length;
																			const [en, zh] = SKILL_SHORT[sk] || [sk, ""];
																			return h(
																				"button",
																				{ key: sk, className: `skill-chip ${sk === activeSkill ? "on" : ""}`, onClick: () => setActiveSkill(sk) },
																				h("span", { className: "skill-chip-main" }, h("span", { className: "skill-en" }, en), h("span", { className: "skill-zh" }, zh)),
																				h("span", { className: "skill-meta" }, h("span", { className: "skill-cnt" }, validCnt), h("span", { className: `sdot ${isImm ? "sdot-imm" : "sdot-mb"}` })),
																			);
																		}),
																	),
																),
																h(
																	"div",
																	{ className: "table-wrap" },
																	!top10Items.length
																		? h("div", { className: "empty" }, h("div", { className: "empty-title" }, "暂无该技能有效记录"))
																		: h(
																				"table",
																				null,
																				h(
																					"thead",
																					null,
																					h(
																						"tr",
																						null,
																						h("th", { className: "ctr" }, "#"),
																						h("th", null, "谱面"),
																						h("th", { className: "ctr" }, "配置"),
																						h("th", { className: "num" }, "实时 XP / 效率"),
																						h("th", { className: "ctr" }, "温向 · 衰减"),
																					),
																				),
																				h(
																					"tbody",
																					null,
																					top10Items.map((it, i) =>
																						h(
																							"tr",
																							{ key: `${it.bid}-${it.rate}-${it.mods}`, title: it.others ? `副产出: ${it.others}` : undefined },
																							h("td", { className: `ctr rank ${i < 3 ? `rank-${i + 1}` : ""}` }, i + 1),
																							h(
																								"td",
																								null,
																								h("div", { className: "map-name" }, it.title),
																								h("div", { className: "map-ver" }, `${it.version || `ID:${it.bid}`} · ${fmtTime(it.effDur)} · ${it.avgAcc.toFixed(1)}%`),
																							),
																							h("td", { className: "ctr" }, h("span", { className: "pill" }, `${it.rate.toFixed(2)}x ${it.mods || "NM"}`)),
																							h(
																								"td",
																								{ className: "num" },
																								h("div", { className: "xp-main" }, it.liveXpHi > it.liveXpLo ? `${fmtXP(it.liveXpLo)}–${fmtXP(it.liveXpHi)}` : fmtXP(it.medXp)),
																								h("div", { className: "xp-sub" }, `${fmtXP(it.medXpm)}/m · 峰 ${fmtXP(it.peakXp)}`),
																							),
																							h(
																								"td",
																								{ className: "ctr" },
																								h("span", { className: `tag-mb mb-${it.mbLevel}` }, `${it.heatTag} · ${it.mbLabel}`),
																							),
																						),
																					),
																				),
																		  ),
																),
														  ),
										  )
										: h(
												"div",
												{ style: { display: "flex", flexDirection: "column", flex: 1, minHeight: 0, overflow: "hidden" } },
												h(
													"div",
													{ className: "c7-subbar" },
													h(
														"div",
														{ className: "seg" },
														[["share", "歌单与分享码"], ["offline", "战报与演进"], ["settings", "系统设置"]].map(([id, lbl]) =>
															h("button", { key: id, className: vaultSub === id ? "on" : "", onClick: () => setVaultSub(id) }, lbl),
														),
													),
												),
												vaultSub === "offline"
													? h(OfflineHistoryTab, { history: offlineHistory, data, refreshCfg, onUpdateRefreshCfg, onPreviewPopup, onClearHistory })
													: h(ShareCodeTab, { data, onPlaylistsChanged: onPlaylistsChanged || onRefresh, onNotifyAction }),
										  ),
			),
		),
	);
}

// Draggable edge-docking auto-tuck floating launcher with 7-Key Emblem
function FloatingLauncher({ host, newCnt, hasSentinel, posVer, onToggle }) {
	const [pos, setPos] = React.useState(() => loadLauncherPos());
	React.useEffect(() => { setPos(loadLauncherPos()); }, [posVer]);
	const [dragging, setDragging] = React.useState(false);
	const [dragOffset, setDragOffset] = React.useState({ x: 0, y: 0 });
	const [leftText, setLeftText] = React.useState("");
	const dragRef = React.useRef(null);

	React.useEffect(() => {
		const tick = () => {
			try {
				const play = host?.state?.current?.()?.play;
				if (play && typeof play.endsAt === "number" && play.endsAt > Date.now()) {
					setLeftText(fmtTime(Math.max(0, Math.ceil((play.endsAt - Date.now()) / 1000))));
					return;
				}
			} catch { /* ignore */ }
			setLeftText("");
		};
		tick();
		const iv = setInterval(tick, 1000);
		return () => clearInterval(iv);
	}, [host]);

	const onPointerDown = (e) => {
		if (e.button !== 0) return;
		e.stopPropagation();
		const rect = typeof e.currentTarget?.getBoundingClientRect === "function" ? e.currentTarget.getBoundingClientRect() : null;
		dragRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY, startTop: rect ? rect.top : pos.topPct * (window.innerHeight || 720), moved: false };
		try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* ignore */ }
	};
	const onPointerMove = (e) => {
		const d = dragRef.current;
		if (!d || d.id !== e.pointerId) return;
		const dx = e.clientX - d.x, dy = e.clientY - d.y;
		if (!d.moved && Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
		d.moved = true; setDragging(true); setDragOffset({ x: dx, y: dy });
	};
	const finishDrag = (e) => {
		const d = dragRef.current;
		if (!d || d.id !== e.pointerId) return;
		dragRef.current = null; setDragging(false); setDragOffset({ x: 0, y: 0 });
		if (!d.moved) { onToggle?.(); return; }
		const w = Math.max(1, window.innerWidth || 1280), hWin = Math.max(1, window.innerHeight || 720);
		const next = { side: e.clientX > w / 2 ? "right" : "left", topPct: clamp((d.startTop + (e.clientY - d.y)) / hWin, 0.05, 0.91) };
		setPos(next); saveLauncherPos(next);
	};
	const cancelDrag = () => { dragRef.current = null; setDragging(false); setDragOffset({ x: 0, y: 0 }); };

	return h(
		"button",
		{
			className: `launcher side-${pos.side}${leftText ? " is-playing" : ""}${dragging ? " dragging" : ""}${newCnt > 0 ? " expanded" : ""}`,
			style: { top: `${(pos.topPct * 100).toFixed(1)}vh`, ...(dragging ? { transform: `translate(${dragOffset.x}px, ${dragOffset.y}px)` } : {}) },
			onPointerDown, onPointerMove, onPointerUp: finishDrag, onPointerCancel: cancelDrag,
			onClick: (e) => { if (e.detail === 0) onToggle?.(); },
			title: "SKILLPILOT CHRONO-7 · 单击打开，拖拽贴边 (Ctrl+Shift+K)",
		},
		h(Brand7Key, null),
		hasSentinel && h("span", { className: "sentinel-dot" }),
		leftText
			? h(React.Fragment, null, h("span", { className: "launcher-time" }, leftText), h("span", { className: "launcher-sep" }), h("span", { className: "launcher-sub" }, "PILOT"))
			: h("span", null, "SKILLPILOT"),
		newCnt > 0 && h("span", { className: "badge" }, `+${newCnt}`),
	);
}

function App({ open, initialTab, launcher, data, host, liveWarmup, loading, error, refreshCfg, hudPosVer, launcherPosVer, chartVersion, chartStats, offlineHistory, toastSummary, actionNotice, sentinelAlert, showGuide, onUpdateRefreshCfg, onRebuildCharts, onClearCharts, onResetHudPos, onResetLauncherPos, onResetAllPrefs, onImportBundle, onProfileSynced, onRefresh, onPlaylistsChanged, onScanMaps, onPreviewPopup, onClearHistory, onDismissToast, onNotifyAction, onDismissNotice, onJumpSentinel, onDismissSentinel, onOpenGuide, onCloseGuide, onOpenHistory, onToggle }) {
	const newCnt = data?.newMaps?.length || 0;
	const showHudNow = !(open && refreshCfg?.hudHideInPanel !== false);

	return h(
		React.Fragment,
		null,
		showHudNow &&
			h(HudOverlayStack, {
				data,
				host,
				liveWarmup,
				refreshCfg,
				hudPosVer,
				onUpdateRefreshCfg,
			}),
		open
			? h(Panel, {
					data, host, liveWarmup, loading, error, refreshCfg, chartVersion, chartStats, offlineHistory, initialTab,
					onUpdateRefreshCfg, onRebuildCharts, onClearCharts, onResetHudPos, onResetLauncherPos, onResetAllPrefs, onImportBundle, onProfileSynced, onRefresh, onPlaylistsChanged, onScanMaps, onPreviewPopup, onClearHistory, onNotifyAction, onOpenGuide,
					onClose: onToggle,
				})
			: launcher && refreshCfg?.showLauncher !== false && h(FloatingLauncher, { host, newCnt, hasSentinel: Boolean(sentinelAlert), posVer: launcherPosVer, onToggle }),
		showGuide && h(GuideModal, { onClose: onCloseGuide }),
		toastSummary &&
			h(OfflineToast, {
				summary: toastSummary,
				pos: refreshCfg.popupPos,
				onOpenHistory,
				onDismiss: onDismissToast,
			}),
		actionNotice &&
			h(ActionNoticeToast, {
				notice: actionNotice,
				pos: refreshCfg.popupPos,
				onDismiss: onDismissNotice,
			}),
		!toastSummary && !actionNotice && sentinelAlert &&
			h(SentinelToast, {
				alert: sentinelAlert,
				pos: refreshCfg.popupPos,
				onJump: onJumpSentinel,
				onDismiss: onDismissSentinel,
			}),
	);
}

// ─── Overlay & Lifecycle ────────────────────────────────────────────────────
const ISOLATED_EVENTS = ["keydown", "keyup", "keypress", "wheel", "pointerdown", "pointerup", "mousedown", "mouseup", "click", "dblclick"];
const FOCUS_EVENTS = ["focusin", "focusout", "focus", "blur"];

let session;

function createOverlay() {
	document.getElementById(OVERLAY_ID)?.remove();
	const hostEl = document.createElement("div");
	hostEl.id = OVERLAY_ID;
	hostEl.style.cssText = "position:fixed;inset:0;z-index:50010;pointer-events:none;";
	const shadow = hostEl.attachShadow({ mode: "open" });
	const style = document.createElement("style");
	style.textContent = CSS;
	const mountPoint = document.createElement("div");
	mountPoint.className = "root";
	shadow.append(style, mountPoint);
	document.body.appendChild(hostEl);

	const stop = (e) => e.stopPropagation();
	const inPanel = (n) => !!n && (n === hostEl || (typeof n.getRootNode === "function" && (hostEl.contains(n) || n.getRootNode() === shadow)));
	const guardFocus = (e) => {
		if (inPanel(e.target) || inPanel(e.relatedTarget)) e.stopPropagation();
	};
	const keepFocus = (e) => {
		const path = e.composedPath();
		const inner = path[0];
		if (path.includes(hostEl) && document.activeElement !== hostEl && inner instanceof HTMLElement) {
			inner.focus({ preventScroll: true });
		}
	};
	ISOLATED_EVENTS.forEach((t) => hostEl.addEventListener(t, stop));
	FOCUS_EVENTS.forEach((t) => window.addEventListener(t, guardFocus, true));
	window.addEventListener("keydown", keepFocus, true);

	return {
		mountPoint,
		dispose() {
			ISOLATED_EVENTS.forEach((t) => hostEl.removeEventListener(t, stop));
			FOCUS_EVENTS.forEach((t) => window.removeEventListener(t, guardFocus, true));
			window.removeEventListener("keydown", keepFocus, true);
			hostEl.remove();
		},
	};
}

export const mount = (meta, host) => {
	unmount();
	const R = host?.react ?? globalThis.ossIdle?.react;
	React = R?.createElement ? R : R?.react;
	const client = R?.["react-dom/client"] ?? (R?.createRoot ? R : undefined);
	if (!React?.createElement || !client?.createRoot) {
		console.error("[SkillPilot] React host not found.");
		return;
	}

	loadLocalMetaCache();
	loadChartCache();
	const overlay = createOverlay();
	const root = client.createRoot(overlay.mountPoint);

	const detectHostLiveRuleset = () => {
		try {
			const rs = host?.ruleset?.current?.();
			return typeof rs === "string" && rs ? rs : "mania7k";
		} catch {
			return "mania7k";
		}
	};
	let clientLiveRuleset = detectHostLiveRuleset();
	const host7k = host
		? {
				...host,
				ruleset: {
					...(host.ruleset || {}),
					current: () => "mania7k",
				},
				clientLiveRuleset: detectHostLiveRuleset,
			}
		: { ruleset: { current: () => "mania7k" }, clientLiveRuleset: detectHostLiveRuleset };

	currentHost=host7k;
	let open = false;
	let initialTab = "planner";
	let launcher = true;
	let data = null;
	let liveWarmup = null;
	let loading = false;
	let dirty = false;
	let lastRefreshAt = 0;
	let error = null;
	let lastResultKey = "";
	let maxIngestedScoreId = 0;
	let bgFailStreak = 0;
	let lastBgSentinelSyncAt = 0;
	let refreshTimer = null;
	let intervalHandle = null;
	let mapWatchHandle = null;
	let heartbeatHandle = null;
	let bootSyncTimers = [];
	let unwatchState = null;
	let unwatchRuleset = null;

	const launchAt = Date.now();
	SP_LAUNCH_AT = launchAt;
	const prevClock = readSessionClock();
	const sessionPrevClosedAt = prevClock?.lastSeenAt || 0;
	const offlineGapMs = sessionPrevClosedAt > 0 ? Math.max(0, launchAt - sessionPrevClosedAt) : 0;
	const hasOfflineWindow = sessionPrevClosedAt > 0 && offlineGapMs >= MIN_OFFLINE_GAP_MS;
	const offlineWindow = hasOfflineWindow ? { closedAt: sessionPrevClosedAt, openedAt: launchAt } : null;

	let offlineHistory = loadOfflineHistory();
	let toastSummary = null;
	let toastDismissed = false;
	let actionNotice = null;
	let sentinelAlert = null;
	let sentinelSeen = loadSentinelSeen();
	let showGuide = false;
	let guideAutoShown = false;
	try { guideAutoShown = localStorage.getItem(GUIDE_SEEN_KEY) === "1"; } catch { /* ignore */ }
	let refreshCfg = loadPrefs();
	let hudPosVer = 0;
	let launcherPosVer = 0;
	let chartUiVersion = 0;
	let lastChartBatchRenderAt = 0;
	ACTIVE_CACHE_CAP_MB = clamp(Number(refreshCfg.cacheCapMb || 64), 16, 256);
	let chartBuildTimer = null,queuedBuild=false;
 let unwatchLibrary=null,libraryTimer=null;
 const scanAfterChange=()=>{
  clearTimeout(libraryTimer);
  if(released||!refreshCfg.watchMaps)return;
  libraryTimer=setTimeout(async()=>{
   try {
    if(pendingLibraryScan)await pendingLibraryScan;
    if(released||!refreshCfg.watchMaps||document.hidden)return;
    await scanMapsNow(false);
    if(refreshCfg.autoModel&&!chartBuildRunning)startChartBuild();
   } catch { /* ignore transient library scan failure */ }
  },1000);
 };
 const onVisibleLibrary=()=>{if(!document.hidden&&desktopWatching&&!lastLibScanAt)scanAfterChange()};

	const anyHudActive = () => !refreshCfg.hudMasterHide && Boolean(refreshCfg.hudJudgements || refreshCfg.hudNowPlaying || refreshCfg.hudNextLevel || refreshCfg.hudThermalPace);

	const touchClock = () => writeSessionClock(Date.now(), { ruleset: "mania7k" });
	touchClock();

	const startChartBuild = (manual=false) => {
  if(released||(!manual&&!refreshCfg.autoModel))return;
  if(chartBuildRunning){if(!chartBuildAborted)queuedBuild=true;return}
  runBackgroundChartBuild(7,{
   onBatch:()=>{
    if(released)return;
    // Keep the coverage counter live without interrupting open panel interactions every 3.5s.
    if(open&&Date.now()-lastChartBatchRenderAt>=8000){
     lastChartBatchRenderAt=Date.now();render();
    }
   },
   onDone:n=>{
    if(released)return;
    chartUiVersion=chartCacheVersion;
    const again=queuedBuild&&!chartBuildAborted;queuedBuild=false;
    if(again)startChartBuild();
    if(n>0&&data?.passStats){
     const state=data.passStats,epoch=chartEpoch;
     refreshCapsForCharts(state,()=>!released&&state===data?.passStats&&epoch===chartEpoch).then(caps=>{
      if(!caps||released||data?.passStats!==state||epoch!==chartEpoch)return;
      chartCacheVersion++;
      chartUiVersion=chartCacheVersion;
      data={...data,passStats:{...state,empCaps:caps}};
      if(open||anyHudActive())render();
     }).catch(()=>{});
    }else if(open)render();
   }
  }).catch(()=>{if(!released&&open)render()});
 };

 const checkSentinel = () => {
		if (!data || !refreshCfg?.sentinelEnabled) {
			if (sentinelAlert) {
				sentinelAlert = null;
				render();
			}
			return;
		}
		const { alerts } = evaluateSentinelAlerts({
			data,
			host: host7k,
			liveWarmup,
			prefs: refreshCfg,
			seenMap: sentinelSeen,
		});
		const next = alerts[0] || null;
		if ((next?.id || "") !== (sentinelAlert?.id || "")) {
			sentinelAlert = next;
			render();
		}
	};

	const render = () => {
		const chartStats = getChartCacheStats(7);
		root.render(h(App, {
			open, initialTab, launcher, data, host: host7k, liveWarmup, loading, error, refreshCfg,
			hudPosVer, launcherPosVer,
			chartVersion: chartUiVersion,
			chartStats,
			offlineHistory, toastSummary, actionNotice, sentinelAlert, showGuide,
			onUpdateRefreshCfg: updateRefreshCfg,
			onRebuildCharts: () => {
    if(chartBuildRunning)chartBuildAborted=true;
    else startChartBuild(true);
				if (open) render();
			},
			onClearCharts: async () => {
				try {
					chartBuildAborted = true;
					await clearChartCacheIdb();
					if (released) return;
					chartUiVersion = chartCacheVersion;
					if (open || anyHudActive()) render();
				} catch { /* ignore */ }
			},
			onResetHudPos: () => {
				resetHudPositionsStorage();
				hudPosVer++;
				render();
			},
			onResetLauncherPos: () => {
				resetLauncherPosStorage();
				launcherPosVer++;
				render();
			},
			onResetAllPrefs: () => {
				refreshCfg = { ...DEFAULT_PREFS };
				savePrefs(refreshCfg);
				resetHudPositionsStorage();
				resetLauncherPosStorage();
				hudPosVer++;
				launcherPosVer++;
				restartTimers();
				render();
			},
			onImportBundle: () => {
				refreshCfg = loadPrefs();
				offlineHistory = loadOfflineHistory();
				if (data) {
					data = { ...data, progressSnapshots: loadProgressSnapshots() };
				}
				hudPosVer++;
				launcherPosVer++;
				restartTimers();
				checkSentinel();
				render();
			},
			onProfileSynced:(snap,latest)=>applyProfile(snap,latest),
			
onRefresh: () => refreshNow({ manual: true }),
			onPlaylistsChanged: refreshPlaylistsOnly,
			onScanMaps: () => scanMapsNow(true),
			onPreviewPopup: (rec) => {
				if (!rec) return;
				toastSummary = rec;
				render();
			},
			onClearHistory: () => {
				offlineHistory = [];
				saveOfflineHistory([]);
				render();
			},
			onDismissToast: () => {
				toastDismissed = true;
				toastSummary = null;
				render();
			},
			onNotifyAction: (notice) => {
				actionNotice = notice;
				render();
			},
			onDismissNotice: () => {
				actionNotice = null;
				render();
			},
			onDismissSentinel: (alertId) => {
				if (alertId) {
					sentinelSeen = { ...sentinelSeen, [alertId]: Date.now() };
					saveSentinelSeen(sentinelSeen);
				}
				sentinelAlert = null;
				render();
			},
			onJumpSentinel: (targetTab, alertId) => {
				if (alertId) {
					sentinelSeen = { ...sentinelSeen, [alertId]: Date.now() };
					saveSentinelSeen(sentinelSeen);
				}
				sentinelAlert = null;
				if (targetTab) initialTab = targetTab;
				open = true;
				render();
				if (!data) refreshNow();
			},
			onOpenGuide: () => {
				showGuide = true;
				render();
			},
			onCloseGuide: () => {
				showGuide = false;
				guideAutoShown = true;
				try { localStorage.setItem(GUIDE_SEEN_KEY, "1"); } catch { /* ignore */ }
				render();
			},
			onOpenHistory: () => {
				toastDismissed = true;
				toastSummary = null;
				initialTab = "offline";
				open = true;
				render();
				if (!data) refreshNow();
			},
			onToggle: toggle,
		}));
	};

	const refreshPlaylistsOnly = async () => {
		if (!data || released) return;
		try {
			const { playlists: nativePlaylists, activeId: activePlaylistId, activeSource: activePlaylistSource } = await loadNativePlaylists(
				data.characterId, "mania7k", host7k, [],
			);
			if (released || !data) return;
			data = { ...data, nativePlaylists, activePlaylistId, activePlaylistSource };
			render();
		} catch {
			// ignore
		}
	};

	let refreshPending = false, syncWait=null, syncAttempt=0, staleRetryCount=0, staleRetryTimer=null;
	const scheduleSync = () => {
		if (syncWait) clearTimeout(syncWait);
		syncWait=null;
		if (!data?.personal?.waiting) { syncAttempt=0; return; }
		const delay=[2500,6500,15000,30000,60000,120000,120000][syncAttempt++];
		if (delay && !released) syncWait=setTimeout(()=>{if (!released) refreshNow({forceProfile:true});},delay);
	};
	const refreshNow = async ({ manual = false, forceLib = false, forceProfile = false } = {}) => {
		if (loading) { refreshPending ||= manual || forceProfile; return; }
		// Enforce 30s cooldown on automatic refreshes to prevent UI stutter
		if (!manual && !forceProfile && lastRefreshAt > 0 && Date.now() - lastRefreshAt < 30000) {
			dirty = true;
			return;
		}
		loading = true;
		dirty = false;
		error = null;
		// Only render loading state on manual refresh or initial empty load (avoid extra flicker/re-renders!)
		if (manual || !data) render();
		try {
			if (forceLib) lastLibScanAt = 0;
			const next = await analyzeDatabase(host7k, offlineWindow, { forceProfile: manual || forceProfile });
			if (released) return;
			// Only drop out-of-order LIVE responses; never infinite-loop when offline fallback returns a cached snapshot!
			if (next.liveProfile && !next.liveProfile.cached && data?.characterId===next.characterId && next.liveProfile.fetchedAt<(data.liveProfile?.fetchedAt||0)) {
				if (staleRetryCount < 3) {
					staleRetryCount++;
					if (staleRetryTimer) clearTimeout(staleRetryTimer);
					staleRetryTimer = setTimeout(() => { staleRetryTimer = null; if (!released) refreshNow({ forceProfile: true }); }, 3000 * staleRetryCount);
				}
				return;
			}
			staleRetryCount = 0;
			if (completed && next.liveProfile && learnPlay(completed, next.liveProfile, next.warmProfile.shape, next.warmProfile.warmGenes)) {
				next.xpPace.strainByKey = strainIndex(next.characterId, next.skillDetails);
			}
			completed = null;
			if (Number(next.latestPlay?.scoreId) > maxIngestedScoreId) maxIngestedScoreId = Number(next.latestPlay.scoreId);
			data = next;
			liveWarmup = next.warmup;
			lastRefreshAt = Date.now();
			if (next.offlineSummary && (!next.personal?.waiting || next.offlineSummary.plays>0) && (next.offlineSummary.plays > 0 || next.offlineSummary.durationSec >= 300)) {
				offlineHistory = upsertOfflineHistory(next.offlineSummary);
				if (refreshCfg.offlinePopup && !toastDismissed && !next.personal?.waiting && next.offlineSummary.plays > 0) {
					toastSummary = next.offlineSummary;
				}
				// Cancel redundant boot sync retries once offline plays are captured
				if (!next.personal?.waiting && next.offlineSummary.plays > 0 && bootSyncTimers.length) {
					for (const t of bootSyncTimers) clearTimeout(t);
					bootSyncTimers = [];
				}
			}
			if (next.allTopBids.length) {
				const enriched = await fetchMissingMeta(host7k, next.allTopBids);
				if (released) return;
				if (enriched) {
					const refreshed = await analyzeDatabase(host7k, offlineWindow);
					if (released) return;
					data = refreshed;
					liveWarmup = data.warmup;
					if (data.offlineSummary && (data.offlineSummary.plays > 0 || data.offlineSummary.durationSec >= 300)) {
						offlineHistory = upsertOfflineHistory(data.offlineSummary);
						if (refreshCfg.offlinePopup && !toastDismissed && !data.personal?.waiting && data.offlineSummary.plays > 0) {
							toastSummary = data.offlineSummary;
						}
					}
				}
			}
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		} finally {
			loading = false;
			if (released) return;
			scheduleSync();
			render();
			checkSentinel();
			if (refreshPending) {
				refreshPending = false;
				refreshNow({ forceProfile: true });
			}
		}
	};

	
const scanMapsNow = async (manual = false) => {
		if (!manual && document.hidden) return;
		const { added,edited } = await scanDesktopLibrary(7, manual);
  if(released)return;
		// Only refresh DB if new maps were actually detected (or user clicked manual scan)
		if (added.length || edited || manual) {
			startChartBuild();
			if (open) await refreshNow({ manual: true });
			else {
				dirty = true;
				render(); // update launcher badge "(+N新图)"
			}
		} else if (manual && open) {
			render();
		}
	};

	const restartTimers = () => {
		if (intervalHandle) { clearInterval(intervalHandle); intervalHandle = null; }
		if (mapWatchHandle) { clearInterval(mapWatchHandle); mapWatchHandle = null; }
		if (refreshCfg.intervalSec > 0) {
			intervalHandle = setInterval(() => {
				if (document.hidden) return;
				if (open) refreshNow({ manual: false });
				else dirty = true;
			}, Math.max(30, refreshCfg.intervalSec) * 1000);
		}
		if (refreshCfg.watchMaps&&!desktopWatching) {
			mapWatchHandle = setInterval(() => {
				scanMapsNow(false);
			}, 120000); // lightweight local library check every 2 minutes (was 25s!)
		}
	};

	const updateRefreshCfg = (patch) => {
		const wasHudActive = anyHudActive();
		refreshCfg = { ...refreshCfg, ...patch };
  if(patch.watchMaps&&desktopWatching&&!lastLibScanAt)scanAfterChange();
  if("autoModel" in patch){
   if(!refreshCfg.autoModel)chartBuildAborted=true;
   else startChartBuild();
  }
		savePrefs(refreshCfg);
		restartTimers();
		checkSentinel();
		render();
		if ("personalCalibration" in patch || "trackerHeat" in patch) refreshNow({manual:true});
		else if (!wasHudActive && anyHudActive() && (!data || dirty)) {
			refreshNow({ manual: false });
		}
	};

	let playing = null, completed = null, released = false;
	const applyProfile = (snap,latest=null) => {
		if (!data || !snap || released) return;
		if (snap.characterId !== data.characterId) { dirty = true; return; }
		if (latest && latest.characterId===snap.characterId) {
			data=latest; liveWarmup=data.warmup;
			scheduleSync();
			if (open || anyHudActive()) render();
			return data;
		}
		const skills = { ...data.skillDetails, ...snap.skills };
		const g = (detectHostLiveRuleset() === "mania7k" && host?.state?.current?.()?.genetics) || snap.genetics;
		const warmGenes = g ? spExtractWarmGenes(g) : data.warmProfile.warmGenes;
		const staminaUpgrades = skills.stamina?.upgrades ?? 0;
		const shape = spWarmShape(staminaUpgrades, warmGenes);
		const wu = snap.warmup;
		if (wu?.live) liveWarmup = { ...wu, minutes: shape.minutesAtBar(wu.bar) };
		if (completed && !snap.cached && learnPlay(completed, snap, shape, warmGenes)) {
			completed = null;
		}
		const charSkills = Object.fromEntries(Object.entries(skills).map(([k,v]) => [k, spEtMappedLevel(spEffectiveLevelOf(v))]));
		data = { ...data, skillDetails: skills, liveProfile: snap, delaySec: queueDelay(),
			timing:unattendedGap(data.passStats.historyRows||[],queueDelay()),
			xpPace: { ...data.xpPace, strainByKey: strainIndex(data.characterId, skills) },
			passStats: { ...data.passStats, steps: speedSteps(skills.speed), charSkills },
			warmup: liveWarmup || data.warmup, warmProfile: { warmGenes, shape, staminaUpgrades,hasGenes:g?!!g.genes:data.warmProfile.hasGenes } };
		if (data.context && refreshCfg.personalCalibration) {
			const {base,events,genes,book}=data.context;
			data=personalModel(data,base,events,g||genes,book);
		}
		applyThermalEstimates(data);
		publishSimSkills(data);
		Object.assign(data.passStats,{jackInterval:frontInterval(data),skillDetails:skills,steps:speedSteps(skills.speed),characterId:data.characterId,warm:data.warmup,historyRows:data.context?.base?.passStats?.historyRows||data.passStats.historyRows});
		if (open || anyHudActive()) render();
		return data;
	};
	const syncWarmupLive = async (force = false, play = null) => {
		try {
			if (!data) return;
			const snap = await fetchCharacterFullSnapshot(host7k, data.characterId, "mania7k", force);
			if (released || snap.characterId !== data.characterId || snap.fetchedAt < (data.liveProfile?.fetchedAt || 0)) return;
			applyProfile(snap);
			if ( play && snap.rawMe && snap.warmup?.live && Math.abs(snap.fetchedAt - play.startedAt) < 5000
				&& host?.state?.current?.()?.play?.startedAt === play.startedAt) {
				const { shape, warmGenes } = data.warmProfile;
				// During play /me continues to display idle rest until settlement.
				const dt = Math.max(0, snap.fetchedAt - play.startedAt) / 60000;
				const m = shape.minutesAtBar(snap.warmup.bar);
				const start = m + dt + (warmGenes.restRate || 0) * Math.max(0, dt - Math.max(0, shape.curve.peakEnd - m));
				const normPl = { ...play, beatmapId: Number(play.beatmapId), rate: Math.round(Number(play.rate || 1) * 100) / 100, mods: normalizeMods(Array.isArray(play.mods) ? play.mods.join(",") : String(play.mods || "")) };
				playing = { play: normPl, id: data.characterId, ruleset: "mania7k", ambiguous: false, start, band: physicalBand(snap.skills),
					v:skillVector(snap.skills),g:skillGeneKey(host?.state?.current?.()?.genetics||snap.genetics),
					mind:mindFactor((data.recentScores||[]).filter(x=>Number(x.bid)===normPl.beatmapId && x.at>normPl.startedAt-DAY_MS).slice(-50).length),
					curve: JSON.stringify([shape.curve, warmGenes]) };
			}
		} catch { /* no 7K measurements offline */ }
	};

	const pendingScoreVerifies = new Map();
	let scoreVerifyTimer = null;
	const applyComboGainsIncremental = (cid, bid, rate, mods, endedAt, gainsObj, accPct, missCnt, ppVal, gradeStr, playMind) => {
		if (!data || data.characterId !== cid || !gainsObj || typeof gainsObj !== "object" || mods.includes("NF")) return false;
		const k = sampleKey(bid, rate, mods);
		const nextRecent = [...(data.recentScores || []).filter((x) => x.at > endedAt - DAY_MS), { bid, at: endedAt }].slice(-50);
		const c24 = nextRecent.filter((x) => Number(x.bid) === bid).length;
		const exactSt = data.passStats?.comboPassStats?.get(k);
		const hadPriorPerfect = Boolean(exactSt?.recentAccs?.some((a) => a >= 99.95));
		const isFirstPerfect = (gradeStr === "X" || gradeStr === "XX") && !hadPriorPerfect;
		const nextComboStats = new Map(data.passStats?.comboPassStats || []);
		const prevSt = nextComboStats.get(k) || { pass: 0, fail: 0, recent: [], recentAccs: [], accSum: 0, missSum: 0, count: 0 };
		const updSt = {
			...prevSt,
			pass: prevSt.pass + 1,
			count: prevSt.count + 1,
			accSum: prevSt.accSum + (accPct > 0 ? accPct : 0),
			missSum: prevSt.missSum + (missCnt >= 0 ? missCnt : 0),
			recent: [...(prevSt.recent || []), true].slice(-6),
			recentAccs: accPct > 0 ? [...(prevSt.recentAccs || []), accPct].slice(-8) : (prevSt.recentAccs || []),
		};
		nextComboStats.set(k, updSt);

		const nextRankings = { ...(data.rankings || {}) };
		const nextComboXp = new Map(data.xpPace?.comboXp || []);
		const curComboRec = { ...(nextComboXp.get(k)?.recent || {}) };
		const meta = metaCache.get(bid);
		const origDur = chartTimes(sampleKey(bid, 1, ""))?.dur || normalizeDurSec(meta?.dur || 0) || 150;
		const effDur = Math.max(15, origDur / (rate || 1));
		const effMind = Number(playMind) > 0 ? Number(playMind) : 1;

		const cleanMedGains = {};
		for (const sk of SKILLS_7K) {
			const rawV = Number(gainsObj[sk] || 0);
			if (!(rawV > 0) || !Number.isFinite(rawV)) continue;
			// 3.10 rule: do not treat one-time first X/XX Accuracy bonus as repeatable yield
			if (sk === "accuracy" && isFirstPerfect) continue;
			// Normalize to un-mindblocked base (sampleMind = 1) BEFORE rolling median so mixed-MB plays never inflate base XP!
			const unblockedV = data.immuneSet?.has(sk) ? rawV : rawV / effMind;
			const prevArr = Array.isArray(curComboRec[sk]) ? curComboRec[sk].slice(-9) : [];
			prevArr.push(unblockedV);
			curComboRec[sk] = prevArr;
			cleanMedGains[sk] = Math.round(median(prevArr));
		}
		nextComboXp.set(k, { ...(nextComboXp.get(k) || {}), recent: curComboRec });

		for (const sk of SKILLS_7K) {
			const newMed = cleanMedGains[sk];
			if (!(newMed > 0)) continue;
			const list = [...(nextRankings[sk] || [])];
			const idx = list.findIndex((it) => Number(it.bid) === bid && Math.abs(Number(it.rate) - rate) < 0.005 && normalizeMods(it.rawMods ?? it.mods) === mods);
			if (idx >= 0) {
				const old = list[idx];
				const prevBaseGains = {};
				const oldSm = Number(old.sampleMind) > 0 ? Number(old.sampleMind) : 1;
				for (const [gk, gv] of Object.entries(old.medGains || {})) {
					if (Number(gv) > 0) prevBaseGains[gk] = Math.round(Number(gv) / (data.immuneSet?.has(gk) ? 1 : oldSm));
				}
				list[idx] = {
					...old,
					plays: (old.plays || 0) + 1,
					medXp: newMed,
					liveXpLo: Math.round(newMed * 0.94),
					liveXpHi: Math.round(newMed * 1.06),
					peakXp: Math.max(old.peakXp || 0, newMed),
					medXpm: newMed / (effDur / 60),
					avgAcc: accPct > 0 ? ((old.avgAcc || accPct) * 0.7 + accPct * 0.3) : old.avgAcc,
					avgMiss: missCnt >= 0 ? ((old.avgMiss || 0) * 0.7 + missCnt * 0.3) : old.avgMiss,
					c24,
					outdated: false,
					lastAt: endedAt,
					sampleMind: 1,
					medGains: { ...prevBaseGains, ...cleanMedGains },
				};
			} else {
				list.push({
					bid,
					title: meta?.title || `Beatmap #${bid}`,
					version: meta?.version || "",
					rate,
					mods: mods || "NM",
					rawMods: mods,
					plays: 1,
					medXp: newMed,
					liveXpLo: Math.round(newMed * 0.92),
					liveXpHi: Math.round(newMed * 1.08),
					peakXp: newMed,
					histPeakXp: newMed,
					xpCalibMode: "live-exact",
					curMult: 1,
					medXpm: newMed / (effDur / 60),
					peakXpm: newMed / (effDur / 60),
					effDur,
					origDur,
					effSr: meta?.sr > 0 ? meta.sr * Math.pow(rate || 1, 0.85) : 0,
					avgAcc: accPct || 96,
					avgMiss: missCnt || 0,
					avgPp: ppVal || 0,
					strainShare: 0.3,
					strainPerMin: 0,
					strainDeltaMin: 0,
					heatDelta: 0,
					heatTag: "实测",
					c24,
					mbLevel: data.immuneSet?.has(sk) ? "immune" : "fresh",
					mbLabel: data.immuneSet?.has(sk) ? "免疫" : `${c24}次/24h`,
					cliffWarn: false,
					tailDecaying: false,
					outdated: false,
					others: "-",
					medGains: cleanMedGains,
					peakGains: cleanMedGains,
					lastAt: endedAt,
					sampleMind: 1,
				});
			}
			list.sort((a, b) => (Number(a.outdated) - Number(b.outdated)) || (b.medXpm - a.medXpm) || (b.medXp - a.medXp));
			nextRankings[sk] = list;
		}
		const nextContext = data.context ? (() => {
			const updBook = readBook(cid);
			return {
				...data.context,
				book: updBook,
				base: {
					...data.context.base,
					rankings: nextRankings,
					xpPace: { ...(data.context.base?.xpPace || {}), comboXp: nextComboXp },
					passStats: { ...(data.context.base?.passStats || {}), comboPassStats: nextComboStats },
				},
			};
		})() : data.context;
		data = {
			...data,
			context: nextContext,
			totalPlays: (data.totalPlays || 0) + 1,
			playedBidCounts: { ...(data.playedBidCounts || {}), [bid]: ((data.playedBidCounts?.[bid] || 0) + 1) },
			recentScores: nextRecent,
			rankings: nextRankings,
			xpPace: { ...(data.xpPace || {}), comboXp: nextComboXp },
			passStats: { ...(data.passStats || {}), comboPassStats: nextComboStats },
			updatedAt: Date.now(),
		};
		return true;
	};

	const pumpScoreVerifies = async () => {
		scoreVerifyTimer = null;
		if (released || !pendingScoreVerifies.size) return;
		let anyReconciled = false;
		const nowTs = Date.now();
		for (const [vKey, item] of [...pendingScoreVerifies.entries()]) {
			if (nowTs - item.endedAt > 60000) { pendingScoreVerifies.delete(vKey); continue; }
			try {
				const hits = await selectSql(
					`SELECT s.id, s.beatmapId, s.rate, s.mods, s.grade, s.accuracy, s.MISS, s.pp, s.playedAt, x.gains
					 FROM score s
					 LEFT JOIN score_xp x ON x.scoreId = s.id
					 WHERE s.characterId = ? AND s.beatmapId = ? AND s.id > ? AND ABS(s.playedAt - ?) <= 8000
					 ORDER BY s.id DESC LIMIT 1`,
					[item.cid, item.bid, item.afterScoreId || 0, item.endedAt],
				);
				if (!hits.length) { item.tries++; if (item.tries >= 4) pendingScoreVerifies.delete(vKey); continue; }
				const row = hits[0];
				const rowId = Number(row.id || 0);
				if (rowId > 0 && rowId <= maxIngestedScoreId) {
					pendingScoreVerifies.delete(vKey);
					continue;
				}
				const rowRate = Math.round(Number(row.rate || 1) * 100) / 100;
				const rowMods = normalizeMods(row.mods || "");
				if (item.paired && (Math.abs(rowRate - item.rate) > 0.01 || rowMods !== item.mods)) {
					pendingScoreVerifies.delete(vKey);
					continue;
				}
				const rowGrade = String(row.grade || "").toUpperCase();
				if (rowGrade === "F" || rowGrade === "FAIL") {
					if (rowId > maxIngestedScoreId) maxIngestedScoreId = rowId;
					pendingScoreVerifies.delete(vKey);
					continue;
				}
				if (!row.gains) {
					item.tries++;
					if (item.tries >= 4) pendingScoreVerifies.delete(vKey);
					continue;
				}
				const parsedGains = typeof row.gains === "string" ? JSON.parse(row.gains) : row.gains;
				if (rowId > maxIngestedScoreId) maxIngestedScoreId = rowId;
				pendingScoreVerifies.delete(vKey);
				// Only apply if result.xp wasn't already applied on result callback (prevents double-counting a single play!)
				if (!item.appliedFromResult && parsedGains && typeof parsedGains === "object") {
					const accPct = Number(row.accuracy || 0) * 100;
					if (applyComboGainsIncremental(item.cid, item.bid, rowRate, rowMods, Number(row.playedAt || item.endedAt), parsedGains, accPct, Number(row.MISS || 0), Number(row.pp || 0), rowGrade, item.mind)) {
						anyReconciled = true;
					}
				}
			} catch {
				item.tries++;
				if (item.tries >= 4) pendingScoreVerifies.delete(vKey);
			}
		}
		if (anyReconciled && (open || anyHudActive())) render();
		if (!released && pendingScoreVerifies.size > 0) {
			scoreVerifyTimer = setTimeout(pumpScoreVerifies, 2500);
		}
	};

	
const toggle = () => {
		open = !open;
		if (open && !guideAutoShown) {
			showGuide = true;
		}
		render();
		if(open)refreshNow({manual:true});
	};

	onHudMetaResolved = () => {
		if (anyHudActive()) render();
	};

	let lastPlayKey = "";
	let lastSpeedGateKey = "";
	let lastOverlay;
	const unwatchPassiveInsight = spAttachPassiveInsightObserver(() => host7k, () => data);
	try {
		// Seed pre-existing result on mount using characterId-agnostic key so loading data.characterId never re-fires it (3.10 §A)
		const initSt = host?.state?.current?.();
		if (initSt?.result?.beatmapId && initSt?.result?.endedAt) {
			lastResultKey = `${detectHostLiveRuleset()}:${initSt.result.beatmapId}:${initSt.result.endedAt}`;
		}
		const checkState = () => {
			const st = host?.state?.current?.();
			const liveRs = detectHostLiveRuleset();
			const isClient7k = liveRs === "mania7k";
			const liveCid = Number(st?.characterId || data?.characterId || 0);
			if (playing && (liveRs !== playing.ruleset || (liveCid > 0 && playing.id > 0 && liveCid !== playing.id))) {
				playing.ambiguous = true;
			}
			if(lastOverlay!==st?.open && ["character","options","mods"].includes(lastOverlay) && isClient7k){
				insightGate.pause(liveCid);
				dirty=true;
				if(open||anyHudActive())refreshNow({manual:true});
			}
			lastOverlay=st?.open;
			// Instant zero-lag 9-skill Upgrade / Prestige / XP-level watcher (catches SmartUpgrades on LN/Jacks/etc. & manual upgrades!)
			const liveMap = isClient7k ? spReadLiveStateSkillsMap(host) : null;
			if (liveMap && liveMap.size > 0) {
				const sKey = SKILLS_7K.map((k) => {
					const s = liveMap.get(k);
					if (!s) return "";
					const lv = s.xp_level ?? s.xpLevel ?? s.level ?? "";
					return `${k}:${s.prestige ?? ""}:${s.upgrades ?? ""}:${lv}`;
				}).join("|");
				if (lastSpeedGateKey && sKey !== lastSpeedGateKey) {
					charApiCache.at = 0; // bust 30s /me cache immediately on any skill upgrade/prestige/level change
					insightGate.pause(liveCid);
					if (data?.skillDetails) {
						const nextDetails = { ...data.skillDetails };
						let patched = false;
						for (const k of SKILLS_7K) {
							const rawS = liveMap.get(k);
							if (!rawS) continue;
							const merged = spMergeFresherSkill(k, data.liveProfile?.skills?.[k], rawS, nextDetails[k]);
							if (merged) { nextDetails[k] = merged; patched = true; }
						}
						if (patched) {
							const charSkills = Object.fromEntries(Object.entries(nextDetails).map(([k, v]) => [k, spEtMappedLevel(spEffectiveLevelOf(v))]));
							data = { ...data, skillDetails: nextDetails, passStats: { ...data.passStats, steps: speedSteps(nextDetails.speed), charSkills } };
							if (open || anyHudActive()) render();
						}
					}
					if (open) {
						if (refreshTimer) clearTimeout(refreshTimer);
						refreshTimer = setTimeout(() => { refreshNow({ manual: false, forceProfile: true }); }, 250);
					} else {
						dirty = true;
					}
				}
				lastSpeedGateKey = sKey;
			}
			// Update lightweight liveWarmup WITHOUT cloning `data` (keeps React.useMemo intact & zero lag!)
			const pl = st?.play;
   liveEndsAt=Number(pl?.endsAt)||0;
			const pKey = pl ? `${liveCid}:${liveRs}:${pl.beatmapId}:${pl.startedAt}:${pl.endsAt}` : "";
			if (pKey !== lastPlayKey) {
				const isNewPlayStart = Boolean(pKey);
				lastPlayKey = pKey;
				if (isNewPlayStart && isClient7k && pl) {
					const normPl = {
						...pl,
						beatmapId: Number(pl.beatmapId),
						rate: Math.round(Number(pl.rate || 1) * 100) / 100,
						mods: normalizeMods(Array.isArray(pl.mods) ? pl.mods.join(",") : String(pl.mods || "")),
					};
					// Skip-intro / reconnect clock sync updates startedAt/endsAt slightly on the same in-flight play — update in place!
					if (playing && !playing.ambiguous && playing.id === liveCid && playing.ruleset === "mania7k" &&
						playing.play.beatmapId === normPl.beatmapId && playing.play.rate === normPl.rate &&
						playing.play.mods === normPl.mods && Math.abs(normPl.startedAt - playing.play.startedAt) < 12000) {
						playing.play = normPl;
					} else if (data && data.characterId > 0) {
						const curMin = liveWarmup?.live && Number.isFinite(liveWarmup.minutes) ? liveWarmup.minutes : data.warmup?.minutes;
						playing = {
							play: normPl,
							id: data.characterId,
							ruleset: "mania7k",
							ambiguous: false,
							start: curMin,
							band: physicalBand(data.skillDetails),
							v: skillVector(data.skillDetails),
							g: skillGeneKey(st?.genetics || data.liveProfile?.genetics),
							mind: mindFactor((data.recentScores || []).filter((x) => Number(x.bid) === normPl.beatmapId && x.at > normPl.startedAt - DAY_MS).slice(-50).length),
						};
						if (open || anyHudActive() || refreshCfg.personalCalibration) {
							syncWarmupLive(true, normPl);
						}
					}
				}
			}
			const res = st?.result;
			if (!res) return;
			const key = `${liveRs}:${res.beatmapId}:${res.endedAt}`;
			if (key !== lastResultKey) {
				lastResultKey = key;
				touchClock();
				if (!isClient7k || Number(res.endedAt || 0) < launchAt) { playing = null; return; }
				const resGrade = String(res.grade || "").toUpperCase();
				const isFail = res.failed === true || res.passed === false || resGrade === "F" || resGrade === "FAIL";
				bgFailStreak = isFail ? (bgFailStreak + 1) : 0;
				const uniquelyPaired = Boolean(
					playing && !playing.ambiguous && playing.id === (data?.characterId || liveCid) &&
					playing.ruleset === "mania7k" && Number(playing.play.beatmapId) === Number(res.beatmapId) &&
					res.endedAt >= playing.play.startedAt - 2000
				);
				let appliedFromResult = false;
				if (uniquelyPaired) {
					if (refreshCfg.personalCalibration && data?.characterId === playing.id) saveObserved(playing, res, isFail);
					const pBid = playing.play.beatmapId, pRate = playing.play.rate, pMods = playing.play.mods;
					if (isFail) {
						// Only record failure stats; NEVER overwrite pass XP with 0!
						if (data?.passStats?.comboPassStats && !pMods.includes("NF")) {
							const fk = sampleKey(pBid, pRate, pMods);
							const nextCombo = new Map(data.passStats.comboPassStats);
							const prevSt = nextCombo.get(fk) || { pass: 0, fail: 0, recent: [], recentAccs: [], accSum: 0, missSum: 0, count: 0 };
							nextCombo.set(fk, { ...prevSt, fail: prevSt.fail + 1, count: prevSt.count + 1, recent: [...(prevSt.recent || []), false].slice(-6) });
							const nextCtx = data.context ? {
								...data.context,
								book: readBook(playing.id),
								base: { ...data.context.base, passStats: { ...(data.context.base?.passStats || {}), comboPassStats: nextCombo } },
							} : data.context;
							data = { ...data, context: nextCtx, passStats: { ...data.passStats, comboPassStats: nextCombo } };
						}
					} else if (res.xp && typeof res.xp === "object" && Object.values(res.xp).some((v) => Number(v) > 0)) {
						const accPct = Number.isFinite(Number(res.accuracy)) ? Number(res.accuracy) * (Number(res.accuracy) <= 1.05 ? 100 : 1) : 0;
						appliedFromResult = applyComboGainsIncremental(playing.id, pBid, pRate, pMods, Number(res.endedAt), res.xp, accPct, Number(res.counts?.MISS ?? res.miss ?? -1), Number(res.pp || 0), resGrade, playing.mind);
					}
					completed = !isFail && Math.abs(res.endedAt - playing.play.endsAt) < 8000 ? playing : null;
				}
				const pairInfo = uniquelyPaired ? playing : null;
				playing = null;

				if (!isFail && data?.characterId > 0) {
					pendingScoreVerifies.set(key, {
						cid: data.characterId,
						bid: Number(res.beatmapId),
						rate: pairInfo ? pairInfo.play.rate : 1,
						mods: pairInfo ? pairInfo.play.mods : "",
						endedAt: Number(res.endedAt),
						mind: pairInfo ? pairInfo.mind : 1,
						afterScoreId: maxIngestedScoreId,
						paired: uniquelyPaired,
						appliedFromResult,
						tries: 0,
					});
					if (scoreVerifyTimer) clearTimeout(scoreVerifyTimer);
					scoreVerifyTimer = setTimeout(pumpScoreVerifies, 1800);
				}

				if (appliedFromResult && (open || anyHudActive())) {
					render();
				}
				// Zero-lag background policy: single-combo incremental update handles normal plays without full DB rescan!
				// Lightweight /me sync when completed is set allows learnPlay() to record exact live thermal strain within <20s.
				if (refreshCfg.onPlayEnd) {
					if (open && !uniquelyPaired) {
						if (refreshTimer) clearTimeout(refreshTimer);
						refreshTimer = setTimeout(() => { refreshNow({ manual: false, forceProfile: true }); }, 1800);
					} else {
						if (completed && refreshCfg.personalCalibration) {
							setTimeout(() => { if (!released && completed) syncWarmupLive(true, null); }, 1800);
						}
						if (refreshCfg.sentinelEnabled) {
							const hitFailAlert = refreshCfg.sentinelFailStreak !== false && bgFailStreak >= 3;
							const duePeriodicSentinel = Date.now() - lastBgSentinelSyncAt >= 180000;
							if (hitFailAlert) {
								checkSentinel();
							} else if (duePeriodicSentinel && anyHudActive()) {
								lastBgSentinelSyncAt = Date.now();
								syncWarmupLive(false, null);
							}
						}
					}
				}
			}
		};
		if (typeof host?.state?.watch === "function") {
			unwatchState = host.state.watch(checkState);
		}
		if (typeof host?.ruleset?.watch === "function") {
			unwatchRuleset = host.ruleset.watch((rs) => {
				const nextLive = typeof rs === "string" && rs ? rs : "mania7k";
				if (nextLive !== clientLiveRuleset) {
					clientLiveRuleset = nextLive;
					if (open || anyHudActive()) render();
				}
			});
		}
		checkState();
	} catch {
		// watch optional
	}

	const onKey = (e) => {
		const hit =
			(e.code === HOTKEY.code || (e.key || "").toLowerCase() === HOTKEY.key) &&
			e.ctrlKey === HOTKEY.ctrl &&
			e.shiftKey === HOTKEY.shift &&
			!e.altKey &&
			!e.metaKey;
		if (hit && !e.repeat) {
			e.preventDefault();
			e.stopImmediatePropagation();
			toggle();
		} else if (open && e.key === "Escape") {
			e.preventDefault();
			e.stopImmediatePropagation();
			toggle();
		}
	};
	const onBeforeUnload = () => touchClock();
	const onVisChange = () => {
		if (document.visibilityState === "hidden") touchClock();
	};
	window.addEventListener("keydown", onKey, true);
	window.addEventListener("beforeunload", onBeforeUnload);
	window.addEventListener("pagehide", onBeforeUnload);
	document.addEventListener("visibilitychange", onVisChange);

	heartbeatHandle = setInterval(touchClock, 20000);
	if (hasOfflineWindow) {
		// Re-check after async server score_sync finishes on cold boot (auto-cancelled once plays > 0)
		bootSyncTimers.push(setTimeout(() => refreshNow({ manual: true }), 4500));
		bootSyncTimers.push(setTimeout(() => refreshNow({ manual: true }), 11000));
	}

	lastLibScanAt=0;
 try{
  unwatchLibrary=globalThis.ossIdleDesktop?.library?.onChanged?.(change=>{
   if(!released&&flagLibraryChange(change))scanAfterChange();
  });
  desktopWatching=typeof unwatchLibrary==='function';
  if(desktopWatching)document.addEventListener('visibilitychange',onVisibleLibrary);
 }catch{desktopWatching=false}
 restartTimers();
 render();
 // Hydrate dedicated IndexedDB .osu physics cache on startup, then kick off non-blocking background builder!
	loadChartCacheFromIdb().then(() => {
  if(released)return;
		chartUiVersion = chartCacheVersion;
		if (open) render();
		chartBuildTimer = setTimeout(async () => {
			try {
				await scanDesktopLibrary(7, false);
				startChartBuild();
			} catch {
				// ignore
			}
		}, 3500);
	});
	if (hasOfflineWindow || refreshCfg.personalCalibration) refreshNow({ manual: true });
	else if (anyHudActive() || refreshCfg?.sentinelEnabled) {
		bootSyncTimers.push(setTimeout(() => refreshNow({ manual: false }), 2400));
	} else dirty = true;
	console.log(`[SkillPilot] v3.4.0 ready — 7K Mania Exclusive · CHRONO-7 Flight Deck UI (${ACTIVE_CACHE_CAP_MB}MB .osu Cache)`);

	session = {
		dispose() {
			released=true; currentHost=null;
			try { unwatchPassiveInsight?.(); } catch {}
			if (scoreVerifyTimer) clearTimeout(scoreVerifyTimer);
			pendingScoreVerifies.clear();
			if(syncWait)clearTimeout(syncWait);
			if(staleRetryTimer)clearTimeout(staleRetryTimer);
			touchClock();
			onHudMetaResolved = null;
			stopChartTasks();liveEndsAt=0;
			clearTimeout(libraryTimer);document.removeEventListener('visibilitychange',onVisibleLibrary);
			if(typeof unwatchLibrary==='function'){ try { unwatchLibrary(); } catch {} }
			desktopWatching=false;
			_bpPushRecsCache.clear();
			hudBeatmapMetaPending.clear();
			liveScoreTrack = null;
			if (chartBuildTimer) clearTimeout(chartBuildTimer);
			if (refreshTimer) clearTimeout(refreshTimer);
			if (intervalHandle) clearInterval(intervalHandle);
			if (mapWatchHandle) clearInterval(mapWatchHandle);
			if (heartbeatHandle) clearInterval(heartbeatHandle);
			for (const t of bootSyncTimers) clearTimeout(t);
			bootSyncTimers = [];
			if (typeof unwatchState === "function") { try { unwatchState(); } catch {} }
			if (typeof unwatchRuleset === "function") { try { unwatchRuleset(); } catch {} }
			window.removeEventListener("keydown", onKey, true);
			window.removeEventListener("beforeunload", onBeforeUnload);
			window.removeEventListener("pagehide", onBeforeUnload);
			document.removeEventListener("visibilitychange", onVisChange);
			try { root.unmount(); } catch {}
			overlay.dispose();
		},
	};
};

export const unmount = () => {
	session?.dispose();
	session = undefined;
};

