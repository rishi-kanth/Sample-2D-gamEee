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
  MAX_DELTA_TIME: 0.05, // Clamp dt (seconds) to avoid huge jumps on tab switch
  COLORS: Object.freeze({
    BACKGROUND: '#0f1420',
    GRID: 'rgba(255, 255, 255, 0.04)',
    TITLE: '#f1f5f9',
    SUBTITLE: '#38bdf8',
    MUTED: '#94a3b8',
  }),
  DEBUG: false,
});

/**
 * Mutable global game state.
 */
const gameState = {
  mode: 'ready', // 'ready' | 'playing' | 'paused' | 'gameover'
  score: 0,
  elapsedTime: 0,
  scale: 1,
  dpr: 1,
  viewportWidth: GAME_CONFIG.VIRTUAL_WIDTH,
  viewportHeight: GAME_CONFIG.VIRTUAL_HEIGHT,
};

/**
 * Core HTML5 Canvas game engine (no external libraries).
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
    window.addEventListener('resize', this.handleResize);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.start();
  }

  /**
   * Updates canvas backing resolution and scaling transform to match the
   * responsive container while preserving the virtual coordinate space.
   */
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

    // Reset transform to map virtual coordinates (1280x720) to physical pixels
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
  }

  render() {
    const ctx = this.ctx;
    const w = GAME_CONFIG.VIRTUAL_WIDTH;
    const h = GAME_CONFIG.VIRTUAL_HEIGHT;

    // Background
    ctx.fillStyle = GAME_CONFIG.COLORS.BACKGROUND;
    ctx.fillRect(0, 0, w, h);

    // Subtle background grid
    this.renderGrid(ctx, w, h, 64);

    // Center title placeholder for initial engine verification
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = GAME_CONFIG.COLORS.TITLE;
    ctx.font = '700 64px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(GAME_CONFIG.TITLE, w / 2, h / 2 - 20);

    const pulse = 0.55 + 0.45 * Math.sin(gameState.elapsedTime * 3);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = GAME_CONFIG.COLORS.SUBTITLE;
    ctx.font = '500 20px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('ENGINE INITIALIZED', w / 2, h / 2 + 38);
    ctx.restore();

    if (GAME_CONFIG.DEBUG) {
      this.renderDebugInfo(ctx);
    }
  }

  renderGrid(ctx, width, height, step) {
    ctx.save();
    ctx.strokeStyle = GAME_CONFIG.COLORS.GRID;
    ctx.lineWidth = 1;
    ctx.beginPath();

    for (let x = step; x < width; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }

    for (let y = step; y < height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }

    ctx.stroke();
    ctx.restore();
  }

  renderDebugInfo(ctx) {
    ctx.save();
    ctx.fillStyle = GAME_CONFIG.COLORS.MUTED;
    ctx.font = '14px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      `Virtual: ${GAME_CONFIG.VIRTUAL_WIDTH}x${GAME_CONFIG.VIRTUAL_HEIGHT} | ` +
      `Scale: ${gameState.scale.toFixed(2)} | DPR: ${gameState.dpr}`,
      16,
      16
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
