'use strict';

/**
 * Global game configuration variables for Dash Hunter.
 */
const GAME_CONFIG = Object.freeze({
  TITLE: 'DASH HUNTER',
  VIRTUAL_WIDTH: 1280,
  VIRTUAL_HEIGHT: 720,
  ASPECT_RATIO: 16 / 9,
  MAX_DPR: 2,
  MAX_DELTA_TIME: 0.05,
  PARTICLE_COUNT: 42,
  LEVELS: Object.freeze([
    { id: 0, code: 'SECTOR 01', name: 'Neon Core', label: 'Sector 01 — Neon Core', accent: '#22d3ee', glow: 'rgba(34, 211, 238, 0.16)' },
    { id: 1, code: 'SECTOR 02', name: 'Cyber Vault', label: 'Sector 02 — Cyber Vault', accent: '#3b82f6', glow: 'rgba(59, 130, 246, 0.18)' },
    { id: 2, code: 'SECTOR 03', name: 'Void Citadel', label: 'Sector 03 — Void Citadel', accent: '#f43f5e', glow: 'rgba(244, 63, 94, 0.18)' },
  ]),
  COLORS: Object.freeze({
    BACKGROUND: '#090d1a',
    BACKGROUND_EDGE: '#04060c',
    GRID: 'rgba(56, 189, 248, 0.07)',
    GRID_ACCENT: 'rgba(34, 211, 238, 0.14)',
    ARENA_BORDER: 'rgba(34, 211, 238, 0.35)',
    TEXT_PRIMARY: '#f8fafc',
    TEXT_MUTED: '#94a3b8',
  }),
  DEBUG: false,
});

/**
 * Mutable global game state.
 */
const gameState = {
  mode: 'ready', // 'ready' | 'levels' | 'playing' | 'paused' | 'gameover'
  score: 0,
  selectedLevel: 0,
  elapsedTime: 0,
  scale: 1,
  dpr: 1,
  viewportWidth: GAME_CONFIG.VIRTUAL_WIDTH,
  viewportHeight: GAME_CONFIG.VIRTUAL_HEIGHT,
};

/**
 * Core HTML5 Canvas game engine & futuristic arena UI controller.
 */
class DashHunterEngine {
  constructor(canvasId, containerId) {
    this.canvas = document.getElementById(canvasId);
    this.container = document.getElementById(containerId);

    if (!this.canvas || !this.container) {
      throw new Error('DashHunterEngine: Missing canvas or container element.');
    }

    this.ctx = this.canvas.getContext('2d');
    if (!this.ctx) {
      throw new Error('DashHunterEngine: Could not initialize 2D rendering context.');
    }

    this.ui = {
      mainMenu: document.getElementById('main-menu'),
      levelSelect: document.getElementById('level-select'),
      hud: document.getElementById('hud'),
      hudLevel: document.getElementById('hud-level'),
      hudScore: document.getElementById('hud-score-value'),
      selectedLevelLabel: document.getElementById('selected-level-label'),
      levelCards: Array.from(document.querySelectorAll('.level-card')),
      btnStart: document.getElementById('btn-start'),
      btnLevels: document.getElementById('btn-levels'),
      btnRestart: document.getElementById('btn-restart'),
      btnLevelBack: document.getElementById('btn-level-back'),
      btnLevelPlay: document.getElementById('btn-level-play'),
      btnHudLevels: document.getElementById('btn-hud-levels'),
      btnHudRestart: document.getElementById('btn-hud-restart'),
    };

    this.particles = this.createParticles(GAME_CONFIG.PARTICLE_COUNT);
    this.running = false;
    this.rafId = null;
    this.lastTimestamp = 0;

    this.handleResize = this.resize.bind(this);
    this.handleLoop = this.loop.bind(this);
    this.handleVisibilityChange = this.onVisibilityChange.bind(this);

    this.init();
  }

  init() {
    this.resize();
    this.bindUI();
    this.updateUI();

    window.addEventListener('resize', this.handleResize);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.start();
  }

  bindUI() {
    this.ui.btnStart?.addEventListener('click', () => this.startGame());
    this.ui.btnRestart?.addEventListener('click', () => this.restartGame());
    this.ui.btnLevels?.addEventListener('click', () => this.openLevelSelect());
    this.ui.btnLevelBack?.addEventListener('click', () => this.closeLevelSelect());
    this.ui.btnLevelPlay?.addEventListener('click', () => this.startGame());
    this.ui.btnHudLevels?.addEventListener('click', () => this.openLevelSelect());
    this.ui.btnHudRestart?.addEventListener('click', () => this.restartGame());

    this.ui.levelCards.forEach((card) => {
      card.addEventListener('click', () => {
        const idx = Number(card.dataset.level);
        if (!Number.isNaN(idx)) {
          this.selectLevel(idx);
        }
      });
    });
  }

  createParticles(count) {
    const list = [];
    for (let i = 0; i < count; i++) {
      list.push({
        x: Math.random() * GAME_CONFIG.VIRTUAL_WIDTH,
        y: Math.random() * GAME_CONFIG.VIRTUAL_HEIGHT,
        radius: 1.2 + Math.random() * 2.4,
        vx: (Math.random() - 0.5) * 18,
        vy: -12 - Math.random() * 28,
        alpha: 0.2 + Math.random() * 0.55,
      });
    }
    return list;
  }

  getActiveLevel() {
    return GAME_CONFIG.LEVELS[gameState.selectedLevel] || GAME_CONFIG.LEVELS[0];
  }

  startGame() {
    gameState.score = 0;
    gameState.mode = 'playing';
    this.updateUI();
  }

  restartGame() {
    gameState.score = 0;
    gameState.elapsedTime = 0;
    gameState.mode = 'playing';
    this.updateUI();
  }

  openLevelSelect() {
    gameState.mode = 'levels';
    this.updateUI();
  }

  closeLevelSelect() {
    gameState.mode = 'ready';
    this.updateUI();
  }

  selectLevel(index) {
    if (index < 0 || index >= GAME_CONFIG.LEVELS.length) return;
    gameState.selectedLevel = index;
    this.updateUI();
  }

  updateUI() {
    const level = this.getActiveLevel();
    const { mainMenu, levelSelect, hud, hudLevel, hudScore, selectedLevelLabel, levelCards } = this.ui;

    mainMenu?.classList.toggle('hidden', gameState.mode !== 'ready');
    levelSelect?.classList.toggle('hidden', gameState.mode !== 'levels');
    hud?.classList.toggle('hidden', gameState.mode !== 'playing');

    if (hudLevel) hudLevel.textContent = level.code;
    if (hudScore) hudScore.textContent = String(gameState.score);
    if (selectedLevelLabel) selectedLevelLabel.textContent = level.label;

    levelCards.forEach((card, idx) => {
      card.classList.toggle('active', idx === gameState.selectedLevel);
    });
  }

  resize() {
    const rect = this.container.getBoundingClientRect();
    const cssWidth = Math.max(1, Math.floor(rect.width));
    const cssHeight = Math.max(1, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, GAME_CONFIG.MAX_DPR);

    this.canvas.width = Math.round(cssWidth * dpr);
    this.canvas.height = Math.round(cssHeight * dpr);

    const scaleX = cssWidth / GAME_CONFIG.VIRTUAL_WIDTH;
    const scaleY = cssHeight / GAME_CONFIG.VIRTUAL_HEIGHT;
    const scale = Math.min(scaleX, scaleY);

    gameState.dpr = dpr;
    gameState.scale = scale;
    gameState.viewportWidth = cssWidth;
    gameState.viewportHeight = cssHeight;

    this.ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  }

  onVisibilityChange() {
    if (document.hidden) {
      this.lastTimestamp = 0;
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTimestamp = 0;
    this.rafId = window.requestAnimationFrame(this.handleLoop);
  }

  stop() {
    if (!this.running) return;
    this.running = false;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  loop(timestamp) {
    if (!this.running) return;

    if (this.lastTimestamp === 0) {
      this.lastTimestamp = timestamp;
    }

    const rawDelta = (timestamp - this.lastTimestamp) / 1000;
    const dt = Math.min(Math.max(rawDelta, 0), GAME_CONFIG.MAX_DELTA_TIME);
    this.lastTimestamp = timestamp;

    this.update(dt);
    this.render();

    this.rafId = window.requestAnimationFrame(this.handleLoop);
  }

  update(dt) {
    if (gameState.mode === 'paused') return;
    gameState.elapsedTime += dt;

    const w = GAME_CONFIG.VIRTUAL_WIDTH;
    const h = GAME_CONFIG.VIRTUAL_HEIGHT;
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y < -8) {
        p.y = h + 8;
        p.x = Math.random() * w;
      }
      if (p.x < -8) p.x = w + 8;
      if (p.x > w + 8) p.x = -8;
    }
  }

  render() {
    const ctx = this.ctx;
    const w = GAME_CONFIG.VIRTUAL_WIDTH;
    const h = GAME_CONFIG.VIRTUAL_HEIGHT;
    const level = this.getActiveLevel();
    const t = gameState.elapsedTime;

    // 1. Dark futuristic radial background
    const bgGrad = ctx.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, w * 0.65);
    bgGrad.addColorStop(0, '#10182b');
    bgGrad.addColorStop(0.55, GAME_CONFIG.COLORS.BACKGROUND);
    bgGrad.addColorStop(1, GAME_CONFIG.COLORS.BACKGROUND_EDGE);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Ambient sector glow orbs
    this.renderGlowOrb(ctx, w * 0.22 + Math.sin(t * 0.4) * 30, h * 0.3, 320, level.glow);
    this.renderGlowOrb(ctx, w * 0.78 + Math.cos(t * 0.35) * 30, h * 0.72, 340, 'rgba(244, 63, 94, 0.12)');

    // 3. Drifting futuristic grid
    this.renderAnimatedGrid(ctx, w, h, 64, t);

    // 4. Sweeping subtle radar/scanner line
    const scanY = ((t * 95) % (h + 160)) - 80;
    const scanGrad = ctx.createLinearGradient(0, scanY - 40, 0, scanY + 40);
    scanGrad.addColorStop(0, 'rgba(34, 211, 238, 0)');
    scanGrad.addColorStop(0.5, 'rgba(34, 211, 238, 0.08)');
    scanGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = scanGrad;
    ctx.fillRect(0, scanY - 40, w, 80);

    // 5. Floating energy particles
    this.renderParticles(ctx, level.accent);

    // 6. Arena frame & corner brackets
    this.renderArenaFrame(ctx, w, h, level.accent);

    // 7. Subtle gameplay-ready indicator when HUD is active
    if (gameState.mode === 'playing') {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
      ctx.font = '800 32px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(`${level.code} — ${level.name.toUpperCase()}`, w / 2, h / 2 - 12);
      ctx.fillStyle = level.accent;
      ctx.font = '600 16px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
      ctx.fillText('ARENA READY', w / 2, h / 2 + 24);
      ctx.restore();
    }

    if (GAME_CONFIG.DEBUG) {
      this.renderDebugInfo(ctx);
    }
  }

  renderGlowOrb(ctx, x, y, radius, color) {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  renderAnimatedGrid(ctx, width, height, step, time) {
    const offsetY = (time * 16) % step;
    ctx.save();
    ctx.strokeStyle = GAME_CONFIG.COLORS.GRID;
    ctx.lineWidth = 1;
    ctx.beginPath();

    for (let x = 0; x <= width; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }

    for (let y = offsetY; y <= height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }

    ctx.stroke();
    ctx.restore();
  }

  renderParticles(ctx, accent) {
    ctx.save();
    for (const p of this.particles) {
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  renderArenaFrame(ctx, w, h, accent) {
    const pad = 28;
    const corner = 26;

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    // Top-left
    ctx.moveTo(pad, pad + corner);
    ctx.lineTo(pad, pad);
    ctx.lineTo(pad + corner, pad);
    // Top-right
    ctx.moveTo(w - pad - corner, pad);
    ctx.lineTo(w - pad, pad);
    ctx.lineTo(w - pad, pad + corner);
    // Bottom-left
    ctx.moveTo(pad, h - pad - corner);
    ctx.lineTo(pad, h - pad);
    ctx.lineTo(pad + corner, h - pad);
    // Bottom-right
    ctx.moveTo(w - pad - corner, h - pad);
    ctx.lineTo(w - pad, h - pad);
    ctx.lineTo(w - pad, h - pad - corner);
    ctx.stroke();
    ctx.restore();
  }

  renderDebugInfo(ctx) {
    ctx.save();
    ctx.fillStyle = GAME_CONFIG.COLORS.TEXT_MUTED;
    ctx.font = '14px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      `Virtual: ${GAME_CONFIG.VIRTUAL_WIDTH}x${GAME_CONFIG.VIRTUAL_HEIGHT} | ` +
      `Scale: ${gameState.scale.toFixed(2)} | DPR: ${gameState.dpr}`,
      40,
      40
    );
    ctx.restore();
  }

  destroy() {
    this.stop();
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.dashHunter = new DashHunterEngine('game-canvas', 'game-container');
});
