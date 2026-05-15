/**
 * Aura v2 — Main Application Entry Point
 * Initializes all modules and handles navigation/routing
 */

import { EventBus } from './utils/eventBus.js';
import { ChatModule } from './modules/chat.js';
import { HealthDashboard } from './modules/healthDashboard.js';
import { ActivitiesModule } from './modules/activities.js';
import { JSONLogger } from './modules/jsonLogger.js';
import { MoodDashboard } from './modules/moodDashboard.js';
import { SettingsModule } from './modules/settings.js';
import { JournalModule } from './modules/journal.js';
import { OnboardingModule } from './modules/onboarding.js';

// ── State ──────────────────────────────────────────────────────────────────
let currentPanel = 'chat';
let chat = null;
let dashboard = null;
let activities = null;
let moodDashboard = null;
let settings = null;
let journal = null;
const logger = new JSONLogger();
let sessionStart = Date.now();
let sessionTimerInterval = null;

// ── Navigation ─────────────────────────────────────────────────────────────
function setupNavigation() {
  const navItems = document.querySelectorAll('.nav-item[data-panel]');
  const panels = document.querySelectorAll('.panel');

  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const panelId = item.dataset.panel;
      switchPanel(panelId, navItems, panels);
      // Close sidebar on mobile
      document.getElementById('sidebar')?.classList.remove('mobile-open');
      document.getElementById('sidebar-overlay')?.classList.add('hidden');
    });
  });
}

function switchPanel(panelId, navItems, panels) {
  if (currentPanel === panelId) return;
  currentPanel = panelId;

  navItems = navItems || document.querySelectorAll('.nav-item[data-panel]');
  panels = panels || document.querySelectorAll('.panel');

  navItems.forEach(n => n.classList.toggle('active', n.dataset.panel === panelId));
  panels.forEach(p => {
    p.classList.remove('active', 'panel-exit');
    if (p.id === `panel-${panelId}`) {
      p.classList.add('active');
    }
  });

  // Lazy load dashboard on first visit
  if (panelId === 'dashboard' && dashboard) {
    dashboard.init();
    dashboard.bindRefreshBtn();
    dashboard = null;
  }

  // Initialize mood dashboard on visit
  if (panelId === 'mood' && moodDashboard) {
    moodDashboard.init();
  }

  // Initialize settings on visit
  if (panelId === 'settings' && settings) {
    settings.init();
    settings = null;
  }

  // Initialize journal on visit
  if (panelId === 'journal' && journal) {
    journal.init();
  }

  // Re-render logs
  if (panelId === 'logs') renderLogs();
}

// ── Mobile Sidebar ─────────────────────────────────────────────────────────
function setupMobile() {
  const hamburger = document.getElementById('hamburger-btn');
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebar-overlay');

  hamburger?.addEventListener('click', () => {
    sidebar?.classList.toggle('mobile-open');
    overlay?.classList.toggle('hidden');
  });

  overlay?.addEventListener('click', () => {
    sidebar?.classList.remove('mobile-open');
    overlay?.classList.add('hidden');
  });
}

// ── Session Timer ──────────────────────────────────────────────────────────
function startSessionTimer() {
  const timerEl = document.getElementById('session-timer-text');
  sessionStart = Date.now();
  sessionTimerInterval = setInterval(() => {
    if (!timerEl) return;
    const elapsed = Math.floor((Date.now() - sessionStart) / 1000);
    const m = Math.floor(elapsed / 60);
    const s = elapsed % 60;
    timerEl.textContent = `${m}:${s.toString().padStart(2, '0')}`;
  }, 1000);
}

// ── Aurora Background ──────────────────────────────────────────────────────
function initAurora() {
  const canvas = document.getElementById('aurora-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let W, H, t = 0;

  function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  function draw() {
    ctx.clearRect(0, 0, W, H);
    t += 0.003;

    const gradients = [
      { x: 0.2 + Math.sin(t * 0.7) * 0.15, y: 0.2 + Math.cos(t * 0.5) * 0.1, r: W * 0.55, color: 'rgba(124,92,252,0.07)' },
      { x: 0.8 + Math.cos(t * 0.4) * 0.1, y: 0.8 + Math.sin(t * 0.6) * 0.1, r: W * 0.5, color: 'rgba(62,207,207,0.05)' },
      { x: 0.5 + Math.sin(t * 0.3) * 0.2, y: 0.5 + Math.cos(t * 0.8) * 0.15, r: W * 0.4, color: 'rgba(242,92,123,0.03)' },
    ];

    gradients.forEach(g => {
      const grd = ctx.createRadialGradient(g.x * W, g.y * H, 0, g.x * W, g.y * H, g.r);
      grd.addColorStop(0, g.color);
      grd.addColorStop(1, 'transparent');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, W, H);
    });

    requestAnimationFrame(draw);
  }
  draw();
}

// ── Session Logs ───────────────────────────────────────────────────────────
function renderLogs() {
  const container = document.getElementById('logs-container');
  const emptyState = document.getElementById('logs-empty');
  const logs = logger.getLogs();

  if (!container) return;

  if (logs.length === 0) {
    if (emptyState) emptyState.style.display = 'flex';
    return;
  }

  if (emptyState) emptyState.style.display = 'none';

  const existingCount = container.querySelectorAll('.log-entry').length;
  if (existingCount === logs.length) return;

  container.innerHTML = logs.map(entry => logger.renderEntry(entry)).join('');
}

function setupExportBtn() {
  document.getElementById('export-logs-btn')?.addEventListener('click', () => {
    const json = logger.exportJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aura-session-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('✅ Session logs exported!', 'success');
  });
}

// ── Toast System ───────────────────────────────────────────────────────────
function showToast(message, type = 'info', duration = 4000) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const icons = { success: '✅', warning: '⚠️', error: '❌', info: 'ℹ️' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${icons[type] || 'ℹ️'}</span> ${message}`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('removing');
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ── XP Badge update ────────────────────────────────────────────────────────
function updateXPBadge() {
  const xp = parseInt(localStorage.getItem('aura_xp') || '0');
  const badge = document.getElementById('xp-badge');
  const total = document.getElementById('xp-total');
  if (badge) badge.textContent = xp > 0 ? `${xp}xp` : '';
  if (total) total.textContent = `${xp} XP`;
}

// ── Journal streak badge ───────────────────────────────────────────────────
function updateJournalBadge() {
  const entries = JSON.parse(localStorage.getItem('aura_journal_entries') || '[]');
  const days = new Set(entries.map(e => e.timestamp?.slice(0, 10)));
  let streak = 0;
  let d = new Date();
  while (true) {
    const key = d.toISOString().slice(0, 10);
    if (days.has(key)) { streak++; d.setDate(d.getDate() - 1); }
    else break;
  }
  const badge = document.getElementById('journal-streak-badge');
  if (badge) badge.textContent = streak > 0 ? `🔥${streak}` : '';
}

// ── Event Bus Bindings ─────────────────────────────────────────────────────
function setupEventBusHandlers() {
  EventBus.on('toast', ({ type, message }) => showToast(message, type));

  EventBus.on('log:create', (params) => {
    logger.log(params);
  });

  EventBus.on('cbt:nat-detected', ({ label }) => {
    console.info(`CBT: Detected "${label}" thought pattern`);
  });

  EventBus.on('safety:high-distress', () => {
    showToast('💛 It sounds like you\'re struggling. You\'re not alone.', 'warning', 6000);
  });

  EventBus.on('activity:xp-earned', ({ amount }) => {
    updateXPBadge();
  });

  EventBus.on('journal:saved', () => {
    updateJournalBadge();
  });
}

// ── Late-Night Detection ───────────────────────────────────────────────────
function checkTimeContext() {
  const hour = new Date().getHours();
  if (hour >= 22 || hour < 5) {
    setTimeout(() => {
      showToast('🌙 It\'s late — Module C Sleep Hygiene may help you wind down.', 'info', 6000);
    }, 3000);
  }
}

// ── Lucide Icons Init ──────────────────────────────────────────────────────
function initIcons() {
  const tryInit = () => {
    if (typeof lucide !== 'undefined') {
      lucide.createIcons();
    } else {
      setTimeout(tryInit, 100);
    }
  };
  tryInit();
}

// ── App Boot ───────────────────────────────────────────────────────────────
async function boot() {
  initIcons();
  initAurora();
  setupEventBusHandlers();
  setupNavigation();
  setupMobile();
  setupExportBtn();
  checkTimeContext();
  startSessionTimer();

  // Init chat (primary module)
  chat = new ChatModule();

  // Init dashboard (lazy load data)
  dashboard = new HealthDashboard();
  dashboard.init().then(() => {
    dashboard = new HealthDashboard();
  });

  // Init activities
  activities = new ActivitiesModule();

  // Init mood dashboard (lazy load on tab visit)
  moodDashboard = new MoodDashboard();

  // Init settings (lazy load on tab visit)
  settings = new SettingsModule();

  // Init journal
  journal = new JournalModule();

  // Update XP / journal badges
  updateXPBadge();
  updateJournalBadge();

  // Initial icon render after DOM is populated
  setTimeout(() => {
    if (typeof lucide !== 'undefined') lucide.createIcons();
  }, 800);

  // Show onboarding for new users
  const onboarding = new OnboardingModule();
  if (onboarding.shouldShow()) {
    setTimeout(() => onboarding.show(), 800);
  }

  console.info('🌀 Aura v2 initialized successfully');
}

document.addEventListener('DOMContentLoaded', boot);
