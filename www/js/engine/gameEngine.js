import { soundEngine } from '../audio/soundEngine.js';
import { Mini3D } from './mini3d.js';
import { ThreeSceneRenderer } from './threeScene.js';

const PLAYER_Z = 1.55;
const GATE_SPAWN_Z = 28.0;
const LANE_X = [-1.62, 0.0, 1.62];

export class GameEngine {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.cb = callbacks;
    this.m3d = new Mini3D();
    this.runnerSprite = new Image();
    this.runnerSpriteReady = false;
    this.runnerSprite.onload = () => { this.runnerSpriteReady = true; };
    this.runnerSprite.src = window.__RUNNER_TORSO__ || 'assets/runner_torso.webp';
    this.threeRenderer = null;
    if (window.THREE) {
      try {
        this.threeRenderer = new ThreeSceneRenderer(canvas);
      } catch (_) {
        this.threeRenderer = null;
      }
    }
    this.ctx = this.threeRenderer ? null : canvas.getContext('2d');

    this.rafId = null;
    this.lastTs = 0;
    this.running = false;
    this.paused = false;

    this.lang = 'ar';
    this.config = {
      questions: [],
      durationSec: 300,
      difficulty: 'medium',
      thinkTime: 4.5
    };

    // حالة اللاعب في الفضاء ثلاثي الأبعاد
    this.playerLane = 1;
    this.playerX = 0;
    this.prevPlayerX = 0;
    this.jumpY = 0;
    this.jumpVy = 0;
    this.landSquash = 0;
    this.slideTimer = 0;
    this.runPhase = 0;
    this.invulnTimer = 0;
    this.expression = 'normal';
    this.expressionTimer = 0;

    // حالة الجولة
    this.hearts = 3;
    this.score = 0;
    this.starsCollected = 0;
    this.starStreak = 0;
    this.distance = 0;
    this.correctCount = 0;
    this.answeredCount = 0;
    this.timeLeft = 300;

    // سرعة العالم ثلاثي الأبعاد والـ Slow Motion
    this.baseWorldSpeed = 14.5; // وحدة Z في الثانية
    this.speedScale = 1.0;
    this.slowMoBlend = 0;
    this.slowMoFlash = 0;
    this.roadScrollZ = 0;

    // الأسئلة والبوابات المتزامنة
    this.questionIdx = 0;
    this.activeGateGroup = null;
    this.cooldownToNextQ = 1.2;

    // العناصر ثلاثية الأبعاد
    this.collectibles = []; // { lane, z, type, yOff, spin }
    this.obstacles = [];    // { lane, z, kind: 'low'|'high'|'full' }
    this.sideProps = [];    // { side: -1|1, xOff, z, kind }
    this.particles = [];    // { x, y, z, vx, vy, vz, color, size, life }
    this.floatingTexts = []; // { x, y, text, color, life }

    this.spawnTimer = 0;
    this.sideSpawnTimer = 0;
    this.trailTimer = 0;
    this.shakeTimer = 0;

    this._bindControls();
    this.resize();
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.width = Math.max(300, rect.width);
    this.height = Math.max(480, rect.height);
    if (this.threeRenderer) {
      this.threeRenderer.resize(this.width, this.height);
    } else {
      this.canvas.width = Math.round(this.width * dpr);
      this.canvas.height = Math.round(this.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    this.m3d.setViewport(this.width, this.height);
    this._skyCache = null;
    this._mistGrad = null;
  }

  _bindControls() {
    let touchStartX = 0;
    let touchStartY = 0;
    let swiped = false;

    this.canvas.addEventListener('touchstart', (e) => {
      if (!this.running || this.paused) return;
      const t = e.touches[0];
      touchStartX = t.clientX;
      touchStartY = t.clientY;
      swiped = false;
    }, { passive: true });

    this.canvas.addEventListener('touchmove', (e) => {
      if (!this.running || this.paused || swiped) return;
      const t = e.touches[0];
      const dx = t.clientX - touchStartX;
      const dy = t.clientY - touchStartY;
      if (Math.abs(dx) > 26 && Math.abs(dx) > Math.abs(dy)) {
        swiped = true;
        this.moveLane(dx > 0 ? 1 : -1);
      } else if (Math.abs(dy) > 28 && Math.abs(dy) > Math.abs(dx)) {
        swiped = true;
        if (dy < 0) this.jump();
        else this.slide();
      }
    }, { passive: true });

    this._keyHandler = (e) => {
      if (!this.running || this.paused) return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        this.moveLane(-1);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        this.moveLane(1);
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') {
        e.preventDefault();
        this.jump();
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        this.slide();
      } else if (e.key === 'Escape' || e.key === 'p') {
        this.cb.onRequestPause?.();
      }
    };
    window.addEventListener('keydown', this._keyHandler);
  }

  moveLane(delta) {
    if (!this.running || this.paused) return;
    const next = Math.max(0, Math.min(2, this.playerLane + delta));
    if (next !== this.playerLane) {
      this.playerLane = next;
      soundEngine.playSwitchLane();
      this.cb.onLaneChange?.(this.playerLane);
    }
  }

  jump() {
    if (!this.running || this.paused) return;
    if (this.jumpY <= 0.05) {
      this.jumpVy = 8.8;
      this.slideTimer = 0;
      soundEngine.playJump();
    }
  }

  slide() {
    if (!this.running || this.paused) return;
    if (this.jumpY > 0.1) this.jumpVy = -14.0;
    this.slideTimer = 0.62;
    soundEngine.playSlide();
  }

  start(config) {
    if (!this.threeRenderer && window.THREE) {
      try {
        this.threeRenderer = new ThreeSceneRenderer(this.canvas);
        this.ctx = null;
      } catch (_) {}
    }
    this.config = { ...this.config, ...config };
    this.hearts = 3;
    this.score = 0;
    this.starsCollected = 0;
    this.starStreak = 0;
    this.distance = 0;
    this.correctCount = 0;
    this.answeredCount = 0;
    this.timeLeft = this.config.durationSec;

    this.playerLane = 1;
    this.playerX = 0;
    this.prevPlayerX = 0;
    this.jumpY = 0;
    this.jumpVy = 0;
    this.landSquash = 0;
    this.slideTimer = 0;
    this.runPhase = 0;
    this.invulnTimer = 0;
    this.expression = 'normal';
    this.expressionTimer = 0;

    this.baseWorldSpeed = this.config.difficulty === 'hard' ? 17.5 : this.config.difficulty === 'easy' ? 12.0 : 14.5;
    this.speedScale = 1.0;
    this.slowMoBlend = 0;
    this.slowMoFlash = 0;
    this.roadScrollZ = 0;

    this.questionIdx = 0;
    this.activeGateGroup = null;
    this.cooldownToNextQ = 1.2;
    this.collectibles = [];
    this.obstacles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.sideProps = [
      { side: -1, xOff: 5.6, z: 6, kind: 'cactus' },
      { side: 1, xOff: 5.8, z: 8, kind: 'pencilCup' },
      { side: -1, xOff: 6.2, z: 14, kind: 'bookshelf' },
      { side: 1, xOff: 6.0, z: 17, kind: 'folders' },
      { side: -1, xOff: 5.7, z: 22, kind: 'bookStack' },
      { side: 1, xOff: 5.9, z: 25, kind: 'cactus' }
    ];
    this.spawnTimer = 0.4;
    this.sideSpawnTimer = 0.25;
    this.trailTimer = 0;
    this.shakeTimer = 0;

    this.running = true;
    this.paused = false;
    this.resize();
    this.cb.onLaneChange?.(this.playerLane);
    this.cb.onQuestionHide?.();
    this._emitHud();
    soundEngine.startBgm();

    this._startLoop();
  }

  _startLoop() {
    this.lastTs = performance.now();
    cancelAnimationFrame(this.rafId);
    const loop = (ts) => {
      if (!this.running) return;
      const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
      this.lastTs = ts;
      if (!this.paused) {
        this._update(dt);
      }
      this._render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  pause() { this.paused = true; soundEngine.stopBgm(); }
  resume() { this.paused = false; soundEngine.startBgm(); this.lastTs = performance.now(); }
  revive(extraHearts = 2) {
    this.hearts = extraHearts;
    this.invulnTimer = 2.2;
    this.expression = 'happy';
    this.expressionTimer = 1.0;
    this.obstacles = this.obstacles.filter(o => o.z > 8.5);
    this.activeGateGroup = null;
    this.cooldownToNextQ = 2.4;
    this.running = true;
    this.paused = false;
    this._emitHud();
    soundEngine.startBgm();
    this._startLoop();
  }

  stop() {
    this.running = false;
    soundEngine.stopBgm();
    cancelAnimationFrame(this.rafId);
    this.cb.onQuestionHide?.();
  }

  _spawnQuestion() {
    if (this.questionIdx >= this.config.questions.length) {
      this._finishRound('completed', this.lang === 'en' ? 'You completed all questions!' : 'أكملت جميع الأسئلة بنجاح!');
      return;
    }

    const q = this.config.questions[this.questionIdx];
    const choices = [
      { text: q.correct, isCorrect: true },
      { text: q.distractors[0], isCorrect: false },
      { text: q.distractors[1], isCorrect: false }
    ];
    for (let i = choices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [choices[i], choices[j]] = [choices[j], choices[i]];
    }

    const gateColors = [
      { main: '#4BB4D6', dark: '#2782A4' },
      { main: '#F6BA33', dark: '#C6850E' },
      { main: '#EE6D62', dark: '#BA4238' }
    ];

    const thinkTime = Math.max(3, Number(this.config.thinkTime) || 4.5);
    this.activeGateGroup = {
      z: GATE_SPAWN_Z,
      thinkLeft: thinkTime,
      totalThink: thinkTime,
      question: q,
      lanes: choices.map((c, idx) => ({ ...c, palette: gateColors[idx] }))
    };

    // إبقاء العوائق الظاهرة على الطريق حتى لا تختفي فجأة أمام اللاعب
    this.slowMoFlash = 1.0;
    soundEngine.playSlowMoStart();

    this.cb.onQuestionShow?.({
      index: this.questionIdx + 1,
      total: this.config.questions.length,
      text: q.question,
      sourceLabel: q.sourceLabel || (this.lang === 'en' ? 'General' : 'عامة'),
      thinkLeft: thinkTime,
      totalThink: thinkTime
    });
  }

  _update(dt) {
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft <= 0) {
      this._finishRound('timeout', this.lang === 'en' ? 'Time is up!' : 'انتهى وقت الجولة!');
      return;
    }

    const targetScale = this.activeGateGroup ? 0.42 : 1.0;
    this.speedScale += (targetScale - this.speedScale) * Math.min(1, dt * 4.5);
    const targetBlend = this.activeGateGroup ? 1.0 : 0.0;
    this.slowMoBlend += (targetBlend - this.slowMoBlend) * Math.min(1, dt * 5.0);
    if (this.slowMoFlash > 0) this.slowMoFlash = Math.max(0, this.slowMoFlash - dt * 1.5);
    this.m3d.camZ = -2.95 + this.slowMoBlend * 0.24;

    const zStep = this.baseWorldSpeed * this.speedScale * dt;
    this.roadScrollZ = (this.roadScrollZ + zStep) % 4.0;
    this.distance += zStep * 1.1;
    this.runPhase += dt * (this.activeGateGroup ? 6.5 : 14.5);

    this.prevPlayerX = this.playerX;
    const targetX = LANE_X[this.playerLane];
    this.playerX += (targetX - this.playerX) * Math.min(1, dt * 16);
    // متابعة الكاميرا ثلاثية الأبعاد بسلاسة للمسار
    this.m3d.camX = this.playerX * 0.55;
    this.m3d.curveX = Math.sin(this.distance * 0.032) * 0.0068;

    // فيزياء القفز والانزلاق
    if (this.jumpY > 0 || this.jumpVy > 0) {
      this.jumpY += this.jumpVy * dt;
      this.jumpVy -= 24.5 * dt;
      if (this.jumpY <= 0) {
        this.jumpY = 0;
        this.jumpVy = 0;
        this.landSquash = 0.16;
        soundEngine.playLand();
      }
    }
    if (this.slideTimer > 0) this.slideTimer = Math.max(0, this.slideTimer - dt);
    if (this.landSquash > 0) this.landSquash = Math.max(0, this.landSquash - dt * 1.4);

    // شرارات الاندفاع ثلاثية الأبعاد خلف الأقدام
    this.trailTimer -= dt;
    if (this.trailTimer <= 0) {
      this.trailTimer = this.activeGateGroup ? 0.08 : 0.04;
      if (this.jumpY <= 0.08) {
        this.particles.push({
          x: this.playerX + (Math.random() - 0.5) * 0.24,
          y: 0.10 + Math.random() * 0.06,
          z: PLAYER_Z - 0.28,
          vx: (Math.random() - 0.5) * 0.45,
          vy: 0.35 + Math.random() * 0.45,
          vz: -2.4,
          color: Math.random() < 0.6 ? '#FFF3D6' : '#F4DFB8',
          size: 0.085 + Math.random() * 0.05,
          life: 0.34 + Math.random() * 0.14
        });
      }
    }

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.expressionTimer > 0) {
      this.expressionTimer -= dt;
      if (this.expressionTimer <= 0) this.expression = 'normal';
    }

    // توليد عناصر جانبي الطريق ثلاثية الأبعاد باستمرار
    this.sideSpawnTimer -= dt * this.speedScale;
    if (this.sideSpawnTimer <= 0) {
      const kinds = ['bookStack', 'bookshelf', 'pencilCup', 'cactus', 'bookStack'];
      this.sideProps.push({
        side: Math.random() < 0.5 ? -1 : 1,
        xOff: 5.5 + Math.random() * 1.5,
        z: 32.0,
        kind: kinds[Math.floor(Math.random() * kinds.length)]
      });
      this.sideSpawnTimer = 0.34;
    }
    for (let i = this.sideProps.length - 1; i >= 0; i--) {
      this.sideProps[i].z -= zStep;
      if (this.sideProps[i].z < -1.5) this.sideProps.splice(i, 1);
    }

    if (this.activeGateGroup) {
      this.activeGateGroup.thinkLeft = Math.max(0, this.activeGateGroup.thinkLeft - dt);
      const progress = 1 - (this.activeGateGroup.thinkLeft / this.activeGateGroup.totalThink);
      this.activeGateGroup.z = GATE_SPAWN_Z - progress * (GATE_SPAWN_Z - PLAYER_Z);

      this.cb.onQuestionTimerTick?.(this.activeGateGroup.thinkLeft, this.activeGateGroup.totalThink);

      if (this.activeGateGroup.thinkLeft <= 0) {
        this._evaluateGateCollision();
      }
    } else {
      this.cooldownToNextQ -= dt;
      if (this.cooldownToNextQ <= 0) {
        this._spawnQuestion();
      }

      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.cooldownToNextQ > 2.0) {
        this._spawnTrackPattern();
        this.spawnTimer = this.config.difficulty === 'hard' ? 0.65 : 0.78;
      }
    }

    // تحديث النجوم والالتقاط
    for (let i = this.collectibles.length - 1; i >= 0; i--) {
      const c = this.collectibles[i];
      c.z -= zStep;
      c.spin += dt * 4.0;
      const heightOk = Math.abs((c.yOff || 0) - this.jumpY) < 0.95;
      if (Math.abs(c.z - PLAYER_Z) < 0.85 && Math.abs(LANE_X[c.lane] - this.playerX) < 0.85 && heightOk) {
        this.starsCollected += 1;
        this.starStreak = Math.min(3, this.starStreak + 1);
        const pts = c.type === 'gem' ? 30 : this.starStreak * 10;
        this.score += pts;
        soundEngine.playCollect(this.starStreak);
        this._spawnBurst3D(LANE_X[c.lane], this.jumpY + 0.4, PLAYER_Z, '#FFD65A', 8);
        const pr = this.m3d.project(this.playerX, this.jumpY + 1.25, PLAYER_Z);
        if (pr) {
          this.floatingTexts.push({ x: pr.x, y: pr.y, text: `+${pts}`, color: '#F59E0B', life: 0.75 });
        }
        this.collectibles.splice(i, 1);
        continue;
      }
      if (c.z < -1.0) {
        this.starStreak = 0;
        this.collectibles.splice(i, 1);
      }
    }

    // تحديث وفحص العوائق الثلاثة
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      o.z -= zStep;
      // الاصطدام يحدث فقط إذا كان العائق أمام أو عند خط اللاعب تمامًا (لا تصطدم أبدًا بعائق خلفك!)
      if (!o.hit && this.invulnTimer <= 0 && o.z >= PLAYER_Z - 0.16 && o.z <= PLAYER_Z + 0.40 && Math.abs(LANE_X[o.lane] - this.playerX) < 0.56) {
        const clearedLow = o.kind === 'low' && this.jumpY >= 0.48;
        const clearedHigh = o.kind === 'high' && this.slideTimer > 0;
        if (!clearedLow && !clearedHigh) {
          const tip = o.kind === 'low' ? (this.lang === 'en' ? 'Jump over the barrier! -1 ❤️' : 'اقفز فوق الحاجز! -1 قلب') : o.kind === 'high' ? (this.lang === 'en' ? 'Slide under the bar! -1 ❤️' : 'انزلق تحت العارضة! -1 قلب') : (this.lang === 'en' ? 'Dodge the shelf! -1 ❤️' : 'تفادَ المكتبة! -1 قلب');
          o.hit = true;
          this._handleHit(tip);
          this.obstacles.splice(i, 1);
          continue;
        }
      }
      if (o.z < -1.0) this.obstacles.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 50 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    this._emitHud();
  }

  _spawnTrackPattern(forceObstacle = false) {
    const lane = Math.floor(Math.random() * 3);
    const roll = forceObstacle ? (0.44 + Math.random() * 0.54) : (0.28 + Math.random() * 0.72);
    if (roll < 0.42) {
      for (let i = 0; i < 4; i++) {
        this.collectibles.push({ lane, z: 28.0 + i * 1.8, type: i === 3 ? 'gem' : 'star', yOff: 0, spin: i * 0.5 });
      }
    } else if (roll < 0.68) {
      this.obstacles.push({ lane, z: 28.0, kind: 'low' });
      this.collectibles.push({ lane, z: 26.8, type: 'star', yOff: 0.7, spin: 0 });
      this.collectibles.push({ lane, z: 28.0, type: 'star', yOff: 1.05, spin: 0.5 });
      this.collectibles.push({ lane, z: 29.2, type: 'star', yOff: 0.7, spin: 1.0 });
    } else if (roll < 0.86) {
      this.obstacles.push({ lane, z: 28.0, kind: 'high' });
      this.collectibles.push({ lane, z: 28.0, type: 'star', yOff: 0, spin: 0 });
    } else {
      this.obstacles.push({ lane, z: 28.0, kind: 'full' });
      const alt = (lane + 1) % 3;
      for (let i = 0; i < 3; i++) {
        this.collectibles.push({ lane: alt, z: 27.2 + i * 1.8, type: 'bulb', yOff: 0, spin: i * 0.4 });
      }
    }
  }

  _evaluateGateCollision() {
    const group = this.activeGateGroup;
    const chosenLane = this.playerLane;
    const chosen = group.lanes[chosenLane];

    this.answeredCount += 1;
    this.questionIdx += 1;
    this.activeGateGroup = null;
    this.cb.onQuestionHide?.();

    if (chosen.isCorrect) {
      this.correctCount += 1;
      this.score += 100;
      this.expression = 'happy';
      this.expressionTimer = 1.25;
      soundEngine.playCorrect();
      this._spawnBurst3D(this.playerX, 0.7, PLAYER_Z, '#34D399', 18);
      const pr = this.m3d.project(this.playerX, 1.35, PLAYER_Z);
      if (pr) this.floatingTexts.push({ x: pr.x, y: pr.y, text: '+100', color: '#10B981', life: 0.9 });
      this.cb.onFeedback?.(this.lang === 'en' ? 'Correct! +100 pts ✨' : 'إجابة صحيحة! +100 نقطة ✨', 'good');
    } else {
      const rightGate = group.lanes.find(l => l.isCorrect);
      this._handleHit(this.lang === 'en' ? `Wrong answer! Correct: ${rightGate ? rightGate.text : ''}` : `إجابة خاطئة! الصحيح: ${rightGate ? rightGate.text : ''}`);
    }

    if (this.hearts <= 0) return;

    if (this.questionIdx >= this.config.questions.length) {
      setTimeout(() => {
        if (this.running) this._finishRound('completed', this.lang === 'en' ? 'You completed all questions!' : 'أكملت جميع الأسئلة بنجاح!');
      }, 650);
    } else {
      this.cooldownToNextQ = 3.6;
      this._spawnTrackPattern(true);
    }
  }

  _handleHit(msg) {
    this.hearts = Math.max(0, this.hearts - 1);
    this.invulnTimer = 1.3;
    this.shakeTimer = 0.35;
    this.starStreak = 0;
    this.expression = 'hurt';
    this.expressionTimer = 1.1;
    soundEngine.playWrong();
    this._spawnBurst3D(this.playerX, 0.5, PLAYER_Z, '#FB7185', 14);
    this.cb.onFeedback?.(msg, 'bad');
    this._emitHud();

    if (this.hearts <= 0) {
      this._finishRound('no_hearts', this.lang === 'en' ? 'Out of hearts!' : 'نفدت جميع القلوب!');
    }
  }

  _finishRound(reason, message) {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    this.cb.onQuestionHide?.();
    soundEngine.playRoundFinish();
    this.cb.onGameEnd?.({
      reason,
      message,
      score: this.score,
      correctCount: this.correctCount,
      answeredCount: this.answeredCount,
      totalQuestions: this.config.questions.length,
      distance: Math.round(this.distance),
      stars: this.starsCollected
    });
  }

  _emitHud() {
    this.cb.onHudUpdate?.({
      hearts: this.hearts,
      score: this.score,
      distance: Math.round(this.distance),
      timeLeft: Math.ceil(this.timeLeft)
    });
  }

  _spawnBurst3D(x, y, z, color, count) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x, y, z,
        vx: (Math.random() - 0.5) * 4.0,
        vy: 1.5 + Math.random() * 3.0,
        vz: (Math.random() - 0.5) * 3.0,
        color,
        size: 0.06 + Math.random() * 0.05,
        life: 0.45 + Math.random() * 0.25
      });
    }
  }

  // ==================== الرندر ثلاثي الأبعاد الحقيقي (Mini3D) ====================
  _render() {
    if (this.threeRenderer) {
      this.threeRenderer.renderState(this);
      return;
    }
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    ctx.save();

    if (this.shakeTimer > 0) {
      const mag = (this.shakeTimer / 0.35) * 6;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // 1. سماء حالمة وهالة شمس وجبال مخزنة مؤقتًا في Offscreen Canvas لرفع الأداء 60 FPS
    const nowSec = performance.now() * 0.001;
    if (!this._skyCache) {
      const sc = document.createElement('canvas');
      sc.width = Math.max(1, Math.round(w));
      sc.height = Math.max(1, Math.round(h));
      const sctx = sc.getContext('2d');
      const skyGrad = sctx.createLinearGradient(0, 0, 0, h);
      skyGrad.addColorStop(0, '#5BB4F5');
      skyGrad.addColorStop(0.24, '#A8DEFD');
      skyGrad.addColorStop(0.37, '#E8F5FE');
      skyGrad.addColorStop(0.42, '#FAF1DF');
      skyGrad.addColorStop(1, '#F5E7CE');
      sctx.fillStyle = skyGrad;
      sctx.fillRect(0, 0, w, h);

      const sunG = sctx.createRadialGradient(w * 0.82, h * 0.14, 8, w * 0.82, h * 0.14, w * 0.38);
      sunG.addColorStop(0, 'rgba(255, 250, 224, 0.72)');
      sunG.addColorStop(0.45, 'rgba(255, 242, 204, 0.25)');
      sunG.addColorStop(1, 'rgba(255, 242, 204, 0)');
      sctx.fillStyle = sunG;
      sctx.fillRect(0, 0, w, h * 0.45);

      const horRef = this.m3d.project(0, 0, 40.0);
      const hy = horRef ? horRef.y : h * 0.38;
      sctx.fillStyle = 'rgba(155, 204, 240, 0.45)';
      sctx.beginPath();
      sctx.moveTo(0, hy + 10);
      sctx.quadraticCurveTo(w * 0.20, hy - 54, w * 0.42, hy + 6);
      sctx.quadraticCurveTo(w * 0.66, hy - 62, w * 0.90, hy + 4);
      sctx.quadraticCurveTo(w * 0.96, hy - 20, w, hy + 8);
      sctx.lineTo(w, hy + 32); sctx.lineTo(0, hy + 32); sctx.closePath();
      sctx.fill();

      sctx.fillStyle = 'rgba(182, 224, 248, 0.56)';
      sctx.beginPath();
      sctx.moveTo(0, hy + 12);
      sctx.quadraticCurveTo(w * 0.12, hy - 24, w * 0.30, hy + 8);
      sctx.quadraticCurveTo(w * 0.52, hy - 34, w * 0.76, hy + 6);
      sctx.quadraticCurveTo(w * 0.90, hy - 18, w, hy + 10);
      sctx.lineTo(w, hy + 32); sctx.lineTo(0, hy + 32); sctx.closePath();
      sctx.fill();
      this._skyCache = sc;
    }
    ctx.drawImage(this._skyCache, 0, 0, w, h);

    // سحب بيضاء ناعمة بلمعة علوية وحركة هادئة
    const drawSkyCloud = (cx, cy, cs) => {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
      ctx.beginPath();
      ctx.arc(cx - 22 * cs, cy + 4 * cs, 18 * cs, 0, Math.PI * 2);
      ctx.arc(cx, cy - 8 * cs, 25 * cs, 0, Math.PI * 2);
      ctx.arc(cx + 24 * cs, cy + 4 * cs, 17 * cs, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.arc(cx - 3 * cs, cy - 13 * cs, 15 * cs, 0, Math.PI * 2);
      ctx.fill();
    };
    const drift = Math.sin(nowSec * 0.25) * 10;
    drawSkyCloud(w * 0.16 + drift, h * 0.21, 1.15);
    drawSkyCloud(w * 0.85 - drift * 0.8, h * 0.23, 1.05);

    // ذرات ضوئية لطيفة في السماء
    for (let si = 0; si < 5; si++) {
      const sx = w * (0.14 + si * 0.18) + Math.sin(nowSec + si) * 6;
      const sy = h * (0.15 + (si % 2) * 0.08) + Math.cos(nowSec * 0.9 + si) * 4;
      const sr = 2.2 + Math.sin(nowSec * 2 + si) * 0.9;
      ctx.fillStyle = 'rgba(255, 252, 224, 0.72)';
      ctx.beginPath(); ctx.arc(sx, sy, Math.max(1, sr), 0, Math.PI * 2); ctx.fill();
    }

    // 2. رسم الطريق ثلاثي الأبعاد
    this._render3DRoad(ctx);

    // 3. بناء مشهد الـ 3D وإضافة كافة المجسمات
    this.m3d.beginFrame();

    // مجسمات جانبي الطريق (مكتبات، صبّار، أكواب أقلام، مجلدات)
    for (const sp of this.sideProps) {
      this._push3DSideProp(sp);
    }

    // العوائق الثلاثية الأبعاد
    for (const o of this.obstacles) {
      this._push3DObstacle(o);
    }

    // النجوم والمصابيح ثلاثية الأبعاد
    for (const c of this.collectibles) {
      this._push3DCollectible(c);
    }

    // لوحات الإجابة ثلاثية الأبعاد
    if (this.activeGateGroup) {
      this._push3DGates(this.activeGateGroup);
    }

    // الشخصية ثلاثية الأبعاد المترابطة
    this._push3DRunner();

    // الجزيئات ثلاثية الأبعاد
    for (const pt of this.particles) {
      const pr = this.m3d.project(pt.x, pt.y, pt.z);
      if (!pr) continue;
      this.m3d.pushCustom(pr.z, (c) => {
        c.globalAlpha = Math.max(0, pt.life * 2.2);
        c.fillStyle = pt.color;
        c.beginPath();
        c.arc(pr.x, pr.y, Math.max(1.5, pt.size * pr.s), 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = 1;
      });
    }

    // فرز حسب العمق ورسم المشهد 3D بالكامل
    this.m3d.flush(ctx);

    // إفكت السلو موشن السينمائي (تركيز الكاميرا + هالة زرقاء/بنفسجية ناعمة + خطوط زمنية على الأطراف)
    if (this.slowMoBlend > 0.02) {
      const b = this.slowMoBlend;
      const fl = this.slowMoFlash;
      ctx.save();
      const vig = ctx.createRadialGradient(w * 0.5, h * 0.52, w * 0.28, w * 0.5, h * 0.52, Math.max(w, h) * 0.72);
      vig.addColorStop(0, 'rgba(90, 82, 214, 0)');
      vig.addColorStop(0.68, `rgba(90, 82, 214, ${(0.08 * b + 0.08 * fl).toFixed(3)})`);
      vig.addColorStop(1, `rgba(45, 52, 120, ${(0.28 * b + 0.14 * fl).toFixed(3)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      // خطوط تركيز زمنية لطيفة من حواف الشاشة
      const cx = w * 0.5, cy = h * 0.50;
      const pulse = 0.85 + Math.sin(nowSec * 5.0) * 0.15;
      ctx.lineCap = 'round';
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2 + 0.12;
        const rOuter = Math.max(w, h) * 0.68;
        const rInner = Math.max(w, h) * (0.44 - 0.06 * fl);
        ctx.strokeStyle = `rgba(255, 255, 255, ${((0.18 * b + 0.26 * fl) * pulse).toFixed(3)})`;
        ctx.lineWidth = 2.0 + fl * 1.5;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * rInner, cy + Math.sin(ang) * rInner);
        ctx.lineTo(cx + Math.cos(ang) * rOuter, cy + Math.sin(ang) * rOuter);
        ctx.stroke();
      }

      // موجة دخول السلو موشن اللحظية
      if (fl > 0.02) {
        const ringR = (1 - fl) * w * 0.75 + 30;
        ctx.strokeStyle = `rgba(175, 195, 255, ${(fl * 0.45).toFixed(3)})`;
        ctx.lineWidth = 4 * fl;
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // أرقام النقاط الطائرة فوق المشهد
    for (const ft of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, ft.life * 1.6);
      ctx.font = '900 20px Cairo, Tajawal, sans-serif';
      ctx.direction = 'ltr';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#FFFFFF';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();
  }

  _render3DRoad(ctx) {
    const drawStrip = (x1, x2, zNear, zFar, color) => {
      const p1 = this.m3d.project(x1, 0, zNear);
      const p2 = this.m3d.project(x2, 0, zNear);
      const p3 = this.m3d.project(x2, 0, zFar);
      const p4 = this.m3d.project(x1, 0, zFar);
      if (!p1 || !p2 || !p3 || !p4) return;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.lineTo(p4.x, p4.y);
      ctx.closePath();
      ctx.fill();
    };

    const segStep = 2.25;
    const curbColors = ['#F47E62', '#FFD14D', '#F47E62'];
    for (let z = -2.8; z < 40.0; z += segStep) {
      const z2 = z + segStep + 0.06;
      const segIdx = Math.floor((z + this.roadScrollZ) / segStep);
      const cColor = curbColors[((segIdx % 3) + 3) % 3];

      drawStrip(-2.43, -0.81, z, z2, '#64D4CA');
      drawStrip(-0.81, 0.81, z, z2, '#FFF8E8');
      drawStrip(-0.22, 0.22, z, z2, 'rgba(255, 255, 255, 0.32)');
      drawStrip(0.81, 2.43, z, z2, '#64D4CA');

      drawStrip(-2.72, -2.43, z, z2, cColor);
      drawStrip(2.43, 2.72, z, z2, cColor);
    }

    for (let z = 0; z < 38; z += 2.6) {
      const zz = z - (this.roadScrollZ % 2.6);
      if (zz < -2.4) continue;
      drawStrip(-0.84, -0.78, zz, zz + 1.2, 'rgba(255,255,255,0.92)');
      drawStrip(0.78, 0.84, zz, zz + 1.2, 'rgba(255,255,255,0.92)');
      drawStrip(-0.035, 0.035, zz, zz + 1.1, '#E6B496');
    }

    const hor = this.m3d.project(0, 0, 40.0);
    if (hor) {
      const mist = ctx.createLinearGradient(0, hor.y - 36, 0, hor.y + 42);
      mist.addColorStop(0, 'rgba(233, 244, 250, 0)');
      mist.addColorStop(0.5, 'rgba(246, 243, 234, 0.88)');
      mist.addColorStop(1, 'rgba(246, 243, 234, 0)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, hor.y - 36, this.width, 78);
    }
  }

  _push3DSideProp(sp) {
    const x = sp.side * sp.xOff;
    const z = sp.z;
    const pr = this.m3d.project(x, 0, z);
    if (!pr) return;
    const s = pr.s * 0.86;

    this.m3d.pushCustom(pr.z, (ctx) => {
      ctx.save();
      ctx.globalAlpha = 0.90;
      ctx.translate(pr.x, pr.y);
      ctx.fillStyle = 'rgba(75, 60, 45, 0.15)';
      ctx.beginPath(); ctx.ellipse(0, 0, 1.1 * s, 0.32 * s, 0, 0, Math.PI * 2); ctx.fill();

      if (sp.kind === 'cactus') {
        const potG = ctx.createLinearGradient(-s, -s, s, 0);
        potG.addColorStop(0, '#EA9B6E'); potG.addColorStop(1, '#C56B41');
        ctx.fillStyle = potG;
        ctx.beginPath(); ctx.roundRect(-0.7 * s, -1.1 * s, 1.4 * s, 1.1 * s, 0.2 * s); ctx.fill();
        ctx.fillStyle = '#F3AD84';
        ctx.beginPath(); ctx.roundRect(-0.82 * s, -1.3 * s, 1.64 * s, 0.32 * s, 0.14 * s); ctx.fill();

        const cacG = ctx.createLinearGradient(-0.5 * s, -3 * s, 0.5 * s, -1 * s);
        cacG.addColorStop(0, '#8CE09A'); cacG.addColorStop(1, '#4EA860');
        ctx.fillStyle = cacG;
        ctx.beginPath(); ctx.roundRect(-0.42 * s, -3.1 * s, 0.84 * s, 1.9 * s, 0.42 * s); ctx.fill();
        ctx.beginPath(); ctx.roundRect(-1.05 * s, -2.5 * s, 0.72 * s, 0.44 * s, 0.22 * s); ctx.fill();
        ctx.beginPath(); ctx.roundRect(0.35 * s, -2.2 * s, 0.72 * s, 0.44 * s, 0.22 * s); ctx.fill();
        ctx.fillStyle = '#FF8FA3';
        ctx.beginPath(); ctx.arc(0, -3.2 * s, 0.22 * s, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#FFE3EC';
        ctx.beginPath(); ctx.arc(-0.06 * s, -3.26 * s, 0.07 * s, 0, Math.PI * 2); ctx.fill();
        // وجه كيوتي لطيف للصبّار
        ctx.fillStyle = '#2F4838';
        ctx.beginPath();
        ctx.arc(-0.14 * s, -2.18 * s, 0.055 * s, 0, Math.PI * 2);
        ctx.arc(0.14 * s, -2.18 * s, 0.055 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 140, 160, 0.65)';
        ctx.beginPath();
        ctx.arc(-0.24 * s, -2.06 * s, 0.065 * s, 0, Math.PI * 2);
        ctx.arc(0.24 * s, -2.06 * s, 0.065 * s, 0, Math.PI * 2);
        ctx.fill();
      } else if (sp.kind === 'bookStack') {
        // كتب عملاقة مكدّسة بجانب الطريق كما في الفيديو المرجعي
        const colors = [['#F47B70', '#D95D52'], ['#5CC0EA', '#3A9BC7'], ['#FFD35C', '#E3AE2B']];
        colors.forEach(([cTop, cSide], bi) => {
          const by = -bi * 0.58 * s;
          const bw = (2.1 - bi * 0.24) * s;
          const off = (bi % 2 === 0 ? -0.08 : 0.08) * s;
          ctx.fillStyle = cSide;
          ctx.beginPath(); ctx.roundRect(-bw / 2 + off, by - 0.52 * s, bw, 0.52 * s, 0.12 * s); ctx.fill();
          ctx.fillStyle = '#FFF9EE';
          ctx.fillRect(-bw * 0.40 + off, by - 0.42 * s, bw * 0.80, 0.32 * s);
          ctx.fillStyle = cTop;
          ctx.beginPath(); ctx.roundRect(-bw / 2 + off, by - 0.56 * s, bw, 0.14 * s, 0.07 * s); ctx.fill();
        });
      } else if (sp.kind === 'pencilCup') {
        const cupG = ctx.createLinearGradient(-s, -s, s, 0);
        cupG.addColorStop(0, '#FFF8EE'); cupG.addColorStop(1, '#DEC6A6');
        ctx.fillStyle = cupG;
        ctx.beginPath(); ctx.roundRect(-0.72 * s, -1.55 * s, 1.44 * s, 1.55 * s, 0.28 * s); ctx.fill();
        [[-0.38, -2.55, '#5CC0EA'], [0, -2.85, '#F47B70'], [0.38, -2.4, '#FFD35C']].forEach(([px, py, col]) => {
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.roundRect((px - 0.13) * s, py * s, 0.26 * s, (-1.5 - py) * s, 0.08 * s); ctx.fill();
        });
      } else {
        const woodG = ctx.createLinearGradient(-s, -2.8 * s, s, 0);
        woodG.addColorStop(0, '#F0C89B'); woodG.addColorStop(1, '#C99562');
        ctx.fillStyle = woodG;
        ctx.beginPath(); ctx.roundRect(-1.15 * s, -2.9 * s, 2.3 * s, 2.9 * s, 0.24 * s); ctx.fill();
        ctx.fillStyle = '#B8824F';
        ctx.beginPath(); ctx.roundRect(-0.92 * s, -2.55 * s, 1.84 * s, 1.0 * s, 0.12 * s); ctx.fill();
        ctx.beginPath(); ctx.roundRect(-0.92 * s, -1.25 * s, 1.84 * s, 0.95 * s, 0.12 * s); ctx.fill();
        [['#60C2EA', -0.78], ['#F47E73', -0.34], ['#FFD35C', 0.10], ['#9E7EE8', 0.54]].forEach(([col, bx]) => {
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.roundRect(bx * s, -2.48 * s, 0.34 * s, 0.88 * s, 0.08 * s); ctx.fill();
        });
      }
      ctx.restore();
    });
  }

  _push3DObstacle(o) {
    const x = LANE_X[o.lane];
    const z = o.z;
    const pr = this.m3d.project(x, 0, z);
    if (!pr) return;
    const s = pr.s;

    if (o.kind === 'low') {
      // حاجز كتب مكدّسة أنيق ومنخفض للقفز فوقه
      const fadeAlpha = Math.max(0, Math.min(1, (34.0 - o.z) / 5.0));
      this.m3d.pushCustom(pr.z, (ctx) => {
        ctx.save();
        ctx.globalAlpha = fadeAlpha;
        ctx.translate(pr.x, pr.y);
        ctx.fillStyle = 'rgba(70, 50, 35, 0.22)';
        ctx.beginPath(); ctx.ellipse(0, 0, 0.72 * s, 0.14 * s, 0, 0, Math.PI * 2); ctx.fill();

        const bw = 1.38 * s, bh = 0.26 * s;
        // كتاب سفلي أزرق
        ctx.fillStyle = '#4AAEE0';
        ctx.beginPath(); ctx.roundRect(-bw / 2, -bh, bw, bh, 0.08 * s); ctx.fill();
        ctx.fillStyle = '#FFF9EE';
        ctx.fillRect(-bw * 0.42, -bh * 0.8, bw * 0.84, bh * 0.55);

        // كتاب علوي مرجاني + سهم قفز
        ctx.fillStyle = '#F2796B';
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = Math.max(1.2, 0.03 * s);
        ctx.beginPath(); ctx.roundRect(-bw * 0.46, -bh * 2.05, bw * 0.92, bh * 1.08, 0.08 * s); ctx.fill(); ctx.stroke();

        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        ctx.beginPath(); ctx.roundRect(-bw * 0.40, -bh * 1.98, bw * 0.80, bh * 0.24, 0.05 * s); ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 ${Math.max(10, Math.round(0.24 * s))}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('▲', 0, -bh * 1.46);
        ctx.restore();
      });
    } else if (o.kind === 'high') {
      // مسطرة مدرسية خضراء مرتفعة على عمودين للانزلاق تحتها (كما في الفيديو)
      const fadeAlpha = Math.max(0, Math.min(1, (34.0 - o.z) / 5.0));
      this.m3d.pushCustom(pr.z, (ctx) => {
        ctx.save();
        ctx.globalAlpha = fadeAlpha;
        ctx.translate(pr.x, pr.y);
        const w = 1.48 * s;
        const postH = 1.45 * s;
        const barY = -1.32 * s;
        const barH = 0.36 * s;

        ctx.fillStyle = '#3B4559';
        ctx.beginPath();
        ctx.roundRect(-w * 0.45, -postH, 0.11 * s, postH, 0.04 * s);
        ctx.roundRect(w * 0.45 - 0.11 * s, -postH, 0.11 * s, postH, 0.04 * s);
        ctx.fill();

        const rg = ctx.createLinearGradient(0, barY, 0, barY + barH);
        rg.addColorStop(0, '#78D6A5'); rg.addColorStop(1, '#44A876');
        ctx.fillStyle = rg;
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = Math.max(1.2, 0.03 * s);
        ctx.beginPath(); ctx.roundRect(-w * 0.50, barY, w, barH, 0.08 * s); ctx.fill(); ctx.stroke();

        // تدريجات المسطرة
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = Math.max(1, 0.02 * s);
        for (let tx = -0.4; tx <= 0.4; tx += 0.1) {
          ctx.beginPath();
          ctx.moveTo(tx * w, barY);
          ctx.lineTo(tx * w, barY + barH * 0.38);
          ctx.stroke();
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 ${Math.max(10, Math.round(0.22 * s))}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('▼', 0, barY + barH * 0.62);
        ctx.restore();
      });
    } else {
      // مكتبة كتب ملونة كاملة (لتغيير المسار)
      const fadeAlpha = Math.max(0, Math.min(1, (34.0 - o.z) / 5.0));
      this.m3d.pushCustom(pr.z, (ctx) => {
        ctx.save();
        ctx.globalAlpha = fadeAlpha;
        ctx.translate(pr.x, pr.y);
        const w = 1.42 * s, h = 1.52 * s;
        ctx.fillStyle = 'rgba(70, 50, 35, 0.22)';
        ctx.beginPath(); ctx.ellipse(0, 0, 0.72 * s, 0.15 * s, 0, 0, Math.PI * 2); ctx.fill();

        const wg = ctx.createLinearGradient(-w / 2, -h, w / 2, 0);
        wg.addColorStop(0, '#E8BA88'); wg.addColorStop(1, '#C48E58');
        ctx.fillStyle = wg;
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = Math.max(1.2, 0.03 * s);
        ctx.beginPath(); ctx.roundRect(-w / 2, -h, w, h, 0.12 * s); ctx.fill(); ctx.stroke();

        // رفوف داخلية وكتب ملونة
        ctx.fillStyle = '#A67242';
        ctx.beginPath();
        ctx.roundRect(-w * 0.40, -h * 0.88, w * 0.80, h * 0.34, 0.06 * s);
        ctx.roundRect(-w * 0.40, -h * 0.44, w * 0.80, h * 0.34, 0.06 * s);
        ctx.fill();

        [['#59BEE8', -0.34], ['#F47B70', -0.11], ['#FFD35C', 0.12], ['#9E7EE8', 0.35]].forEach(([col, bx]) => {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.roundRect((bx - 0.09) * w, -h * 0.85, 0.18 * w, h * 0.29, 0.03 * s);
          ctx.roundRect((bx - 0.09) * w, -h * 0.41, 0.18 * w, h * 0.29, 0.03 * s);
          ctx.fill();
        });
        ctx.restore();
      });
    }
  }
  _push3DCollectible(c) {
    const x = LANE_X[c.lane];
    const bob = Math.sin(performance.now() * 0.006 + c.z) * 0.08;
    const y = 0.38 + (c.yOff || 0) + bob;
    const pr = this.m3d.project(x, y, c.z);
    const sh = this.m3d.project(x, 0.02, c.z);
    if (!pr || !sh) return;

    const cFade = Math.max(0, Math.min(1, (34.0 - c.z) / 5.0));
    this.m3d.pushCustom(pr.z, (ctx) => {
      ctx.save();
      ctx.globalAlpha = cFade;
      // ظل على الطريق
      ctx.fillStyle = 'rgba(70, 60, 50, 0.16)';
      ctx.beginPath();
      ctx.ellipse(sh.x, sh.y, 0.24 * sh.s, 0.08 * sh.s, 0, 0, Math.PI * 2);
      ctx.fill();

      const r = 0.24 * pr.s;
      ctx.save();
      ctx.translate(pr.x, pr.y);
      if (c.type === 'gem') {
        ctx.fillStyle = '#5FD2F5';
        ctx.beginPath();
        ctx.moveTo(0, -r); ctx.lineTo(r * 0.85, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.85, 0); ctx.closePath();
        ctx.fill();
      } else if (c.type === 'bulb') {
        ctx.fillStyle = 'rgba(255, 224, 110, 0.38)';
        ctx.beginPath(); ctx.arc(0, 0, r * 1.3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#FFE37A';
        ctx.beginPath(); ctx.arc(0, -r * 0.1, r * 0.78, 0, Math.PI * 2); ctx.fill();
      } else {
        // نجمة 3D تدور
        const sx = Math.max(0.35, Math.abs(Math.cos(c.spin)));
        ctx.scale(sx, 1);
        ctx.fillStyle = 'rgba(255, 224, 110, 0.34)';
        ctx.beginPath(); ctx.arc(0, 0, r * 1.38, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#FFD656';
        ctx.strokeStyle = '#E59F1A';
        ctx.lineWidth = Math.max(1, 0.03 * pr.s);
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const ang = (i * Math.PI) / 5 - Math.PI / 2;
          const rad = i % 2 === 0 ? r : r * 0.48;
          if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
          else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      ctx.restore();
    });
  }

  _push3DGates(group) {
    group.lanes.forEach((gate, idx) => {
      const x = LANE_X[idx];
      const z = group.z;
      // عمودان 3D
      this.m3d.pushBox(x - 0.54, 0, z, 0.10, 1.35, 0.11, '#333C4E');
      this.m3d.pushBox(x + 0.54, 0, z, 0.10, 1.35, 0.11, '#333C4E');
      // لوحة 3D سميكة
      this.m3d.pushBox(x, 1.25, z, 1.48, 0.74, 0.18, gate.palette.main, '#FFFFFF');

      const prText = this.m3d.project(x, 1.64, z - 0.1);
      if (prText) {
        this.m3d.pushCustom(prText.z - 0.02, (ctx) => {
          ctx.save();
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const maxW = 1.36 * prText.s;
          const words = gate.text.trim().split(/\s+/);
          let lines = [gate.text];
          if (gate.text.length > 13 && words.length >= 2) {
            const mid = Math.ceil(words.length / 2);
            lines = [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
          }
          const fs = Math.max(9, Math.min(18, Math.round((lines.length > 1 ? 0.22 : 0.27) * prText.s)));
          ctx.font = `800 ${fs}px Cairo, Tajawal, sans-serif`;
          if (lines.length === 1) {
            ctx.fillText(lines[0], prText.x, prText.y, maxW);
          } else {
            ctx.fillText(lines[0], prText.x, prText.y - fs * 0.56, maxW);
            ctx.fillText(lines[1], prText.x, prText.y + fs * 0.56, maxW);
          }
          ctx.restore();
        });
      }
    });
  }

  _push3DRunner() {
    const px = this.playerX;
    const py = this.jumpY;
    const pz = PLAYER_Z;
    const phase = this.runPhase;
    const isSliding = this.slideTimer > 0;
    const isHappy = this.expression === 'happy';
    const isHurt = this.expression === 'hurt';
    const bounce = py > 0.02 || isSliding ? 0 : Math.abs(Math.sin(phase)) * 0.11;
    const baseY = py + bounce;
    const tiltX = (this.playerX - this.prevPlayerX) * 1.4;

    // 1. ظل 3D ناعم على الطريق تحت الشخصية
    const sh = this.m3d.project(px, 0.015, pz);
    if (sh) {
      const shScale = Math.max(0.45, 1 - py * 0.35);
      this.m3d.pushCustom(sh.z + 0.5, (ctx) => {
        ctx.fillStyle = 'rgba(75, 60, 45, 0.25)';
        ctx.beginPath();
        ctx.ellipse(sh.x, sh.y, 0.46 * sh.s * shScale, 0.15 * sh.s * shScale, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // 2. مجسم الشخصية المعتمد من الخلف بحركة جسد وأرجل سلسة 60 FPS بدون أي أذرع إضافية
    const pr = this.m3d.project(px, baseY + (isSliding ? 0.34 : 0.52), pz);
    if (!pr) return;

    this.m3d.pushCustom(pr.z, (ctx) => {
      if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 12) % 2 === 0) {
        ctx.globalAlpha = 0.72;
      }

      const r = 0.49 * pr.s;
      ctx.save();
      ctx.translate(pr.x, pr.y);
      ctx.rotate(Math.max(-0.22, Math.min(0.22, tiltX + (isSliding ? 0.08 : Math.cos(phase) * 0.075))));

      const stepSquash = (py <= 0.02 && !isSliding) ? Math.abs(Math.cos(phase)) * 0.045 : 0;
      const jumpStretch = py > 0.05 ? 0.07 : 0;
      const sqY = isSliding ? 0.70 : (1 - this.landSquash - stepSquash + jumpStretch);
      const sqX = isSliding ? 1.12 : (1 + this.landSquash * 0.45 + stepSquash * 0.8 - jumpStretch * 0.5);
      ctx.scale(sqX, sqY);

      const drawLeg = (side, lp) => {
        const sinP = Math.sin(lp);
        const lift = py > 0.05 ? 0.72 : isSliding ? 0.55 : Math.max(0, sinP);
        const hx = side * r * 0.27, hy = r * 0.48;
        const fx = hx + side * r * 0.02, fy = hy + r * (0.40 - lift * 0.24);
        const lg = ctx.createLinearGradient(hx, hy, fx, fy);
        lg.addColorStop(0, '#F5C454');
        lg.addColorStop(1, '#DC9D2E');
        ctx.strokeStyle = lg;
        ctx.lineWidth = r * 0.30;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(hx, hy - r * 0.06); ctx.lineTo(fx, fy); ctx.stroke();

        ctx.fillStyle = lift > 0.25 ? '#F2B842' : '#E2A432';
        ctx.beginPath();
        ctx.ellipse(fx, fy, r * 0.19, r * (0.14 + lift * 0.06), side * (0.06 - lift * 0.18), 0, Math.PI * 2);
        ctx.fill();
        if (lift > 0.20) {
          ctx.fillStyle = '#C7851C';
          ctx.beginPath();
          ctx.ellipse(fx, fy + r * 0.025, r * 0.12, r * 0.08, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      drawLeg(-1, phase);
      drawLeg(1, phase + Math.PI);

      if (this.runnerSpriteReady && this.runnerSprite.complete) {
        const sprH = r * 2.24;
        const sprW = sprH * (this.runnerSprite.naturalWidth / Math.max(1, this.runnerSprite.naturalHeight));
        ctx.drawImage(this.runnerSprite, -sprW / 2, -sprH * 0.57, sprW, sprH);
      } else {
        const bg = ctx.createRadialGradient(-r * 0.28, -r * 0.38, r * 0.10, 0, r * 0.06, r * 1.15);
        bg.addColorStop(0, '#FFF1B2');
        bg.addColorStop(0.5, '#F5C454');
        bg.addColorStop(1, '#DC9D2E');
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.ellipse(0, 0, r * 0.85, r * 0.90, 0, 0, Math.PI * 2); ctx.fill();
      }

      if (isHappy) {
        ctx.font = `${Math.round(r * 0.55)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('✨', -r * 0.95, -r * 0.95);
        ctx.fillText('⭐', r * 0.95, -r * 0.95);
      } else if (isHurt) {
        ctx.font = `${Math.round(r * 0.55)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('💫', 0, -r * 1.48);
      }

      ctx.restore();
      ctx.globalAlpha = 1;
    });
  }
}
