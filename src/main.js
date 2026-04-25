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

// ── State ──────────────────────────────────────────────────────────────────
let currentPanel = 'chat';
let chat = null;
let dashboard = null;
let activities = null;
let moodDashboard = null;
let settings = null;
const logger = new JSONLogger();

// ── Navigation ─────────────────────────────────────────────────────────────
function setupNavigation() {
  const navItems = document.querySelectorAll('.nav-item[data-panel]');
  const panels = document.querySelectorAll('.panel');

  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const panelId = item.dataset.panel;
      switchPanel(panelId, navItems, panels);
    });
  });
}

function switchPanel(panelId, navItems, panels) {
  if (currentPanel === panelId) return;
  currentPanel = panelId;

  navItems = navItems || document.querySelectorAll('.nav-item[data-panel]');
  panels = panels || document.querySelectorAll('.panel');

  navItems.forEach(n => n.classList.toggle('active', n.dataset.panel === panelId));
  panels.forEach(p => p.classList.toggle('active', p.id === `panel-${panelId}`));

  // Lazy load dashboard on first visit
  if (panelId === 'dashboard' && dashboard) {
    dashboard.init();
    dashboard.bindRefreshBtn();
    dashboard = null; // Prevent re-init (init handles its own state)
  }

  // Initialize mood dashboard on visit
  if (panelId === 'mood' && moodDashboard) {
    moodDashboard.init();
  }

  // Initialize settings on visit
  if (panelId === 'settings' && settings) {
    settings.init();
  }

  // Re-render logs
  if (panelId === 'logs') renderLogs();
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

  // Render only new logs (performance)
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

// ── Event Bus Bindings ─────────────────────────────────────────────────────
function setupEventBusHandlers() {
  // Toast from any module
  EventBus.on('toast', ({ type, message }) => showToast(message, type));

  // Log creation from therapy engine / safety
  EventBus.on('log:create', (params) => {
    logger.log(params);
  });

  // CBT thought detection — show toast
  EventBus.on('cbt:nat-detected', ({ label }) => {
    // Subtle indicator
    console.info(`CBT: Detected "${label}" thought pattern`);
  });

  // Safety high distress
  EventBus.on('safety:high-distress', () => {
    showToast('💛 It sounds like you\'re struggling. You\'re not alone.', 'warning', 6000);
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
  // Lucide is loaded as a script — wait for it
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
  // Init icons asap
  initIcons();

  // Setup event bus handlers
  setupEventBusHandlers();

  // Setup navigation
  setupNavigation();

  // Setup export button
  setupExportBtn();

  // Check time context
  checkTimeContext();

  // Init chat (primary module)
  chat = new ChatModule();

  // Init dashboard (but lazy load data)
  dashboard = new HealthDashboard();
  // Preload health data for sidebar stats silently
  dashboard.init().then(() => {
    dashboard = new HealthDashboard(); // Reset so lazy load triggers again on tab visit
  });

  // Init activities
  activities = new ActivitiesModule();

  // Init mood dashboard (but lazy load on tab visit)
  moodDashboard = new MoodDashboard();

  // Init settings (lazy load on tab visit)
  settings = new SettingsModule();

  // Initial icon render after DOM is populated
  setTimeout(() => {
    if (typeof lucide !== 'undefined') lucide.createIcons();
  }, 800);

  console.info('🌀 Aura v2 initialized successfully');
}

// Boot when DOM is ready
document.addEventListener('DOMContentLoaded', boot);
