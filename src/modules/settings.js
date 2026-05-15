/**
 * Settings Module
 * User preferences: name, API key, engine toggle, data management
 */

import { EventBus } from '../utils/eventBus.js';
import { checkMLStatus } from '../utils/mlAPI.js';

const PREFS_KEY = 'aura_user_prefs';

function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
  } catch { return {}; }
}

function savePrefs(prefs) {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

export function getUserName() {
  return loadPrefs().userName || 'friend';
}

export function getMLEnabled() {
  return loadPrefs().mlEnabled !== false; // default true
}

export function getPersona() {
  return loadPrefs().persona || 'warm';
}

export function isPrivacyMode() {
  return loadPrefs().privacyMode === true;
}

export class SettingsModule {
  constructor() {
    this.container = document.getElementById('settings-content');
    this.prefs = loadPrefs();
  }

  init() {
    if (!this.container) return;
    this._render();
    this._bind();
    this._checkMLStatus();
  }

  _render() {
    this.container.innerHTML = `
      <div class="settings-grid">

        <!-- Persona -->
        <div class="settings-section glass-card">
          <div class="settings-section-header">
            <span class="settings-icon">🎭</span>
            <h3>Aura's Persona</h3>
          </div>
          <div class="settings-field">
            <label class="settings-label">Response Style</label>
            <div class="persona-options" id="persona-options">
              ${[{id:'warm',icon:'💙',label:'Warm & Empathetic',desc:'Gentle, compassionate responses'},{id:'clinical',icon:'🧠',label:'Clinical & Direct',desc:'Evidence-based, structured'},{id:'motivational',icon:'🚀',label:'Motivational',desc:'Energetic, action-oriented'}].map(p => `
                <button class="persona-btn ${(this.prefs.persona||'warm')===p.id?'active':''}" data-persona="${p.id}">
                  <span class="persona-icon">${p.icon}</span>
                  <div><div class="persona-label">${p.label}</div><div class="persona-desc">${p.desc}</div></div>
                </button>
              `).join('')}
            </div>
          </div>
        </div>

        <!-- Privacy & Accessibility -->
        <div class="settings-section glass-card">
          <div class="settings-section-header">
            <span class="settings-icon">🔒</span>
            <h3>Privacy & Accessibility</h3>
          </div>
          <div class="settings-field">
            <label class="settings-toggle-label">
              <input type="checkbox" id="settings-privacy-toggle" ${this.prefs.privacyMode ? 'checked' : ''}/>
              <span class="settings-toggle-track"></span>
              <span>Privacy Mode — don't save session logs</span>
            </label>
            <p class="settings-hint">Disables all localStorage logging. Mood analytics will not accumulate.</p>
          </div>
          <div class="settings-field">
            <label class="settings-label">Font Size</label>
            <div style="display:flex;align-items:center;gap:12px">
              <input type="range" id="font-size-slider" min="14" max="20" value="${this.prefs.fontSize || 16}"
                style="flex:1;accent-color:var(--accent-primary)" />
              <span id="font-size-value" style="color:var(--accent-secondary);font-weight:600;min-width:32px">${this.prefs.fontSize || 16}px</span>
            </div>
          </div>
        </div>

        <!-- Profile -->
        <div class="settings-section glass-card">
          <div class="settings-section-header">
            <span class="settings-icon">👤</span>
            <h3>Profile</h3>
          </div>
          <div class="settings-field">
            <label for="settings-name">Your Name</label>
            <input type="text" id="settings-name" class="settings-input"
              placeholder="What should Aura call you?"
              value="${this._escape(this.prefs.userName || '')}"/>
            <p class="settings-hint">Used in therapy responses for a personal touch.</p>
          </div>
        </div>

        <!-- ML Engine -->
        <div class="settings-section glass-card">
          <div class="settings-section-header">
            <span class="settings-icon">🧠</span>
            <h3>ML Engine</h3>
          </div>
          <div class="settings-field">
            <label for="settings-api-key">HuggingFace API Key</label>
            <div class="settings-key-row">
              <input type="password" id="settings-api-key" class="settings-input"
                placeholder="hf_..."
                value="${localStorage.getItem('aura_hf_api_key') || ''}"/>
              <button class="btn-secondary settings-test-btn" id="test-api-btn">Test</button>
            </div>
            <p class="settings-hint">
              Free at <a href="https://huggingface.co/settings/tokens" target="_blank" style="color:var(--accent-secondary)">huggingface.co/settings/tokens</a>.
              Enables ML-powered emotion and sentiment analysis.
            </p>
            <div class="ml-status" id="ml-status">
              <span class="ml-status-dot" id="ml-status-dot"></span>
              <span id="ml-status-text">Checking...</span>
            </div>
          </div>
          <div class="settings-field">
            <label class="settings-toggle-label">
              <input type="checkbox" id="settings-ml-toggle" ${this.prefs.mlEnabled !== false ? 'checked' : ''}/>
              <span class="settings-toggle-track"></span>
              <span>Use ML-powered analysis</span>
            </label>
            <p class="settings-hint">When disabled, falls back to rule-based CBT engine.</p>
          </div>
        </div>

        <!-- Data Management -->
        <div class="settings-section glass-card">
          <div class="settings-section-header">
            <span class="settings-icon">💾</span>
            <h3>Data Management</h3>
          </div>
          <div class="settings-field">
            <div class="settings-data-stats" id="data-stats">
              ${this._dataStats()}
            </div>
          </div>
          <div class="settings-actions">
            <button class="btn-secondary" id="export-all-btn">
              📦 Export All Data
            </button>
            <button class="btn-secondary" id="clear-logs-btn" style="color:var(--color-warning)">
              🗑️ Clear Session Logs
            </button>
            <button class="btn-secondary" id="clear-all-btn" style="color:var(--color-danger)">
              ⚠️ Clear All Data
            </button>
          </div>
        </div>

        <!-- About -->
        <div class="settings-section glass-card">
          <div class="settings-section-header">
            <span class="settings-icon">ℹ️</span>
            <h3>About Aura</h3>
          </div>
          <div class="settings-about">
            <div class="about-logo">🌀</div>
            <p class="about-name">Aura v2.0</p>
            <p class="about-desc">Multimodal Mental Health Ecosystem</p>
            <div class="about-tech-badges">
              <span class="tech-badge">Vite</span>
              <span class="tech-badge">Chart.js</span>
              <span class="tech-badge">face-api.js</span>
              <span class="tech-badge">HuggingFace</span>
              <span class="tech-badge">Web Speech API</span>
            </div>
            <p class="about-disclaimer">
              ⚠️ Aura is not a medical service. It's a supportive tool, not a replacement for professional mental health care.
              If you're in crisis, please contact emergency services or a helpline.
            </p>
          </div>
        </div>
      </div>
    `;
  }

  _bind() {
    // Name
    document.getElementById('settings-name')?.addEventListener('change', (e) => {
      this.prefs.userName = e.target.value.trim();
      savePrefs(this.prefs);
      EventBus.emit('toast', { type: 'success', message: '✅ Name updated!' });
    });

    // Persona
    document.querySelectorAll('.persona-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.persona-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.prefs.persona = btn.dataset.persona;
        savePrefs(this.prefs);
        EventBus.emit('toast', { type: 'info', message: `🎭 Persona set to ${btn.dataset.persona}` });
      });
    });

    // Privacy Mode
    document.getElementById('settings-privacy-toggle')?.addEventListener('change', (e) => {
      this.prefs.privacyMode = e.target.checked;
      savePrefs(this.prefs);
      EventBus.emit('toast', { type: e.target.checked ? 'warning' : 'info',
        message: e.target.checked ? '🔒 Privacy Mode ON — logs disabled' : '🔓 Privacy Mode OFF — logs enabled' });
    });

    // Font size
    document.getElementById('font-size-slider')?.addEventListener('input', (e) => {
      const size = parseInt(e.target.value);
      document.documentElement.style.fontSize = size + 'px';
      document.getElementById('font-size-value').textContent = size + 'px';
      this.prefs.fontSize = size;
      savePrefs(this.prefs);
    });
    // Apply saved font size on load
    if (this.prefs.fontSize) {
      document.documentElement.style.fontSize = this.prefs.fontSize + 'px';
    }

    // API Key
    document.getElementById('settings-api-key')?.addEventListener('change', (e) => {
      const key = e.target.value.trim();
      if (key) {
        localStorage.setItem('aura_hf_api_key', key);
      } else {
        localStorage.removeItem('aura_hf_api_key');
      }
      this._checkMLStatus();
      EventBus.emit('toast', { type: 'success', message: '✅ API key updated!' });
    });

    // Test API
    document.getElementById('test-api-btn')?.addEventListener('click', () => {
      this._checkMLStatus();
    });

    // ML toggle
    document.getElementById('settings-ml-toggle')?.addEventListener('change', (e) => {
      this.prefs.mlEnabled = e.target.checked;
      savePrefs(this.prefs);
      EventBus.emit('toast', {
        type: 'info',
        message: e.target.checked ? '🧠 ML engine enabled' : '📝 Using rule-based engine'
      });
    });

    // Export all
    document.getElementById('export-all-btn')?.addEventListener('click', () => {
      const data = {
        session_logs: JSON.parse(localStorage.getItem('aura_session_logs') || '[]'),
        activity_logs: JSON.parse(localStorage.getItem('aura_activity_logs') || '[]'),
        preferences: this.prefs,
        exported_at: new Date().toISOString()
      };
      this._download(JSON.stringify(data, null, 2), 'aura-backup.json');
      EventBus.emit('toast', { type: 'success', message: '📦 All data exported!' });
    });

    // Clear logs
    document.getElementById('clear-logs-btn')?.addEventListener('click', () => {
      if (confirm('Clear all session logs? This cannot be undone.')) {
        localStorage.removeItem('aura_session_logs');
        this._updateDataStats();
        EventBus.emit('toast', { type: 'warning', message: '🗑️ Session logs cleared.' });
      }
    });

    // Clear all
    document.getElementById('clear-all-btn')?.addEventListener('click', () => {
      if (confirm('Clear ALL Aura data? This will delete logs, activity history, and preferences. Cannot be undone.')) {
        localStorage.removeItem('aura_session_logs');
        localStorage.removeItem('aura_activity_logs');
        localStorage.removeItem(PREFS_KEY);
        this.prefs = {};
        this._updateDataStats();
        this._render();
        this._bind();
        EventBus.emit('toast', { type: 'warning', message: '⚠️ All data cleared.' });
      }
    });
  }

  async _checkMLStatus() {
    const dot = document.getElementById('ml-status-dot');
    const text = document.getElementById('ml-status-text');
    if (!dot || !text) return;

    dot.className = 'ml-status-dot loading';
    text.textContent = 'Testing connection...';

    const status = await checkMLStatus();

    if (status.available) {
      dot.className = 'ml-status-dot online';
      text.textContent = '✅ Connected — ML models ready';
    } else {
      dot.className = 'ml-status-dot offline';
      text.textContent = `❌ ${status.reason}`;
    }
  }

  _dataStats() {
    const logs = JSON.parse(localStorage.getItem('aura_session_logs') || '[]');
    const activities = JSON.parse(localStorage.getItem('aura_activity_logs') || '[]');
    const oldest = logs.length > 0 ? new Date(logs[logs.length - 1].timestamp).toLocaleDateString('en-IN') : '—';

    return `
      <div class="data-stat"><span class="data-stat-num">${logs.length}</span><span class="data-stat-label">Session Logs</span></div>
      <div class="data-stat"><span class="data-stat-num">${activities.length}</span><span class="data-stat-label">Activity Logs</span></div>
      <div class="data-stat"><span class="data-stat-num">${oldest}</span><span class="data-stat-label">First Session</span></div>
    `;
  }

  _updateDataStats() {
    const el = document.getElementById('data-stats');
    if (el) el.innerHTML = this._dataStats();
  }

  _download(content, filename) {
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  _escape(str) {
    return String(str).replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
}
