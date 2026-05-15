/**
 * Onboarding Module — First-Run Welcome Flow
 * 3-step wizard: Name → Intention → ML Setup
 */

import { EventBus } from '../utils/eventBus.js';

const PREFS_KEY = 'aura_user_prefs';
const ONBOARDING_KEY = 'aura_onboarding_done';

function loadPrefs() {
  try { return JSON.parse(localStorage.getItem(PREFS_KEY) || '{}'); } catch { return {}; }
}
function savePrefs(prefs) {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

const INTENTIONS = [
  { id: 'anxiety', icon: '😰', label: 'Managing Anxiety' },
  { id: 'depression', icon: '💙', label: 'Coping with Low Mood' },
  { id: 'stress', icon: '😓', label: 'Work / Life Stress' },
  { id: 'sleep', icon: '🌙', label: 'Better Sleep' },
  { id: 'growth', icon: '🌱', label: 'Personal Growth' },
  { id: 'talk', icon: '💬', label: 'Just Need to Talk' }
];

export class OnboardingModule {
  constructor() {
    this.overlay = null;
    this.currentStep = 1;
    this.totalSteps = 3;
    this.tempName = '';
    this.tempIntention = null;
  }

  shouldShow() {
    return !localStorage.getItem(ONBOARDING_KEY);
  }

  show() {
    if (!this.shouldShow()) return;
    this._injectCSS();
    this._createOverlay();
    this._renderStep(1);
  }

  _injectCSS() {
    if (document.getElementById('onboarding-css')) return;
    const style = document.createElement('style');
    style.id = 'onboarding-css';
    style.textContent = `
      .onboarding-overlay {
        position: fixed; inset: 0; z-index: 9000;
        background: rgba(8, 12, 24, 0.97);
        backdrop-filter: blur(20px);
        display: flex; align-items: center; justify-content: center;
        animation: onboardFadeIn 0.5s ease;
      }
      @keyframes onboardFadeIn {
        from { opacity: 0; } to { opacity: 1; }
      }
      .onboarding-card {
        width: 480px; max-width: 92vw;
        background: rgba(22, 29, 48, 0.95);
        border: 1px solid rgba(124, 92, 252, 0.3);
        border-radius: 28px;
        padding: 40px 36px;
        box-shadow: 0 0 80px rgba(124, 92, 252, 0.2), 0 32px 64px rgba(0,0,0,0.6);
        animation: onboardSlideUp 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
        position: relative; overflow: hidden;
      }
      @keyframes onboardSlideUp {
        from { opacity: 0; transform: translateY(40px) scale(0.96); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      .onboarding-card::before {
        content: ''; position: absolute; top: -60px; right: -60px;
        width: 200px; height: 200px; border-radius: 50%;
        background: radial-gradient(circle, rgba(124,92,252,0.18) 0%, transparent 70%);
        pointer-events: none;
      }
      .onboarding-step-indicator {
        display: flex; gap: 6px; justify-content: center; margin-bottom: 32px;
      }
      .onboarding-step-dot {
        width: 8px; height: 8px; border-radius: 50%;
        background: rgba(255,255,255,0.12); transition: all 0.3s ease;
      }
      .onboarding-step-dot.active { background: #7c5cfc; transform: scale(1.3); }
      .onboarding-step-dot.done { background: #3de88e; }
      .onboarding-emoji { font-size: 3.5rem; text-align: center; margin-bottom: 16px; display: block;
        animation: emojiPop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1); }
      @keyframes emojiPop {
        from { transform: scale(0); } to { transform: scale(1); }
      }
      .onboarding-title {
        font-size: 1.5rem; font-weight: 700; text-align: center;
        background: linear-gradient(135deg, #f0f2ff, #7c5cfc);
        -webkit-background-clip: text; -webkit-text-fill-color: transparent;
        background-clip: text; margin-bottom: 8px;
      }
      .onboarding-subtitle {
        color: rgba(240,242,255,0.55); font-size: 0.875rem; text-align: center;
        line-height: 1.6; margin-bottom: 28px;
      }
      .onboarding-input {
        width: 100%; padding: 14px 18px; font-size: 1rem; font-family: inherit;
        background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.12);
        border-radius: 14px; color: #f0f2ff; outline: none;
        transition: all 0.25s ease; margin-bottom: 20px;
      }
      .onboarding-input:focus {
        border-color: #7c5cfc; box-shadow: 0 0 0 3px rgba(124,92,252,0.15);
      }
      .onboarding-input::placeholder { color: rgba(240,242,255,0.25); }
      .onboarding-intention-grid {
        display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 24px;
      }
      .onboarding-intention-btn {
        display: flex; align-items: center; gap: 10px;
        padding: 12px 16px; border-radius: 14px;
        background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.1);
        color: rgba(240,242,255,0.75); font-size: 0.85rem; font-weight: 500;
        transition: all 0.2s ease; cursor: pointer; font-family: inherit;
      }
      .onboarding-intention-btn:hover {
        background: rgba(124,92,252,0.1); border-color: rgba(124,92,252,0.4);
        color: #f0f2ff;
      }
      .onboarding-intention-btn.selected {
        background: rgba(124,92,252,0.18); border-color: rgba(124,92,252,0.6);
        color: #f0f2ff; box-shadow: 0 0 20px rgba(124,92,252,0.15);
      }
      .onboarding-intention-icon { font-size: 1.3rem; }
      .onboarding-cta {
        width: 100%; padding: 16px; font-size: 1rem; font-weight: 600;
        font-family: inherit; border: none; border-radius: 14px; cursor: pointer;
        background: linear-gradient(135deg, #7c5cfc, #5a3fd8);
        color: #fff; transition: all 0.25s ease;
        box-shadow: 0 0 30px rgba(124,92,252,0.35);
      }
      .onboarding-cta:hover { transform: translateY(-2px); box-shadow: 0 0 50px rgba(124,92,252,0.45); }
      .onboarding-cta:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }
      .onboarding-skip {
        display: block; text-align: center; margin-top: 14px;
        color: rgba(240,242,255,0.3); font-size: 0.8rem;
        cursor: pointer; transition: color 0.2s; background: none; border: none;
        font-family: inherit; width: 100%;
      }
      .onboarding-skip:hover { color: rgba(240,242,255,0.6); }
      .onboarding-api-row {
        display: flex; gap: 10px; margin-bottom: 8px;
      }
      .onboarding-api-row .onboarding-input { margin-bottom: 0; flex: 1; }
      .onboarding-test-btn {
        padding: 14px 18px; border-radius: 14px; font-family: inherit;
        background: rgba(62,207,207,0.1); border: 1px solid rgba(62,207,207,0.25);
        color: #3ecfcf; font-size: 0.85rem; font-weight: 500; cursor: pointer;
        transition: all 0.2s; white-space: nowrap;
      }
      .onboarding-test-btn:hover { background: rgba(62,207,207,0.2); }
      .onboarding-ml-status { font-size: 0.8rem; color: rgba(240,242,255,0.4); margin-bottom: 20px; min-height: 20px; }
      .onboarding-ml-status.ok { color: #3de88e; }
      .onboarding-ml-status.err { color: #f25c7b; }
      .onboarding-check-item {
        display: flex; align-items: flex-start; gap: 10px; padding: 10px 0;
        font-size: 0.85rem; color: rgba(240,242,255,0.65); border-bottom: 1px solid rgba(255,255,255,0.05);
      }
      .onboarding-check-item:last-child { border-bottom: none; }
      .onboarding-check-item .check { color: #3de88e; font-size: 1rem; margin-top: 1px; }
    `;
    document.head.appendChild(style);
  }

  _createOverlay() {
    this.overlay = document.createElement('div');
    this.overlay.className = 'onboarding-overlay';
    this.overlay.id = 'onboarding-overlay';
    document.body.appendChild(this.overlay);
  }

  _renderStep(step) {
    this.currentStep = step;
    const dots = Array.from({ length: this.totalSteps }, (_, i) => {
      let cls = i < step - 1 ? 'done' : i === step - 1 ? 'active' : '';
      return `<div class="onboarding-step-dot ${cls}"></div>`;
    }).join('');

    let content = '';

    if (step === 1) {
      content = `
        <span class="onboarding-emoji">🌀</span>
        <div class="onboarding-title">Welcome to Aura</div>
        <div class="onboarding-subtitle">Your private, empathetic mental health companion.<br>Let's set things up in under 60 seconds.</div>
        <input class="onboarding-input" id="ob-name" type="text" placeholder="What should I call you?" maxlength="40"
          value="${this.tempName}" autocomplete="given-name" />
        <button class="onboarding-cta" id="ob-next-1">Continue →</button>
        <button class="onboarding-skip" id="ob-skip">Skip setup for now</button>
      `;
    } else if (step === 2) {
      content = `
        <span class="onboarding-emoji">🤔</span>
        <div class="onboarding-title">What brings you here?</div>
        <div class="onboarding-subtitle">Helps Aura personalise your experience. You can change this anytime.</div>
        <div class="onboarding-intention-grid">
          ${INTENTIONS.map(i => `
            <button class="onboarding-intention-btn ${this.tempIntention === i.id ? 'selected' : ''}"
              data-intention="${i.id}">
              <span class="onboarding-intention-icon">${i.icon}</span>
              <span>${i.label}</span>
            </button>
          `).join('')}
        </div>
        <button class="onboarding-cta" id="ob-next-2">Continue →</button>
        <button class="onboarding-skip" id="ob-back-1">← Back</button>
      `;
    } else if (step === 3) {
      content = `
        <span class="onboarding-emoji">🧠</span>
        <div class="onboarding-title">Enable ML Analysis</div>
        <div class="onboarding-subtitle">Optionally connect a free HuggingFace key for deeper emotion analysis. Aura works great without it too.</div>
        <div class="onboarding-api-row">
          <input class="onboarding-input" id="ob-api-key" type="password" placeholder="hf_... (optional)" />
          <button class="onboarding-test-btn" id="ob-test-btn">Test</button>
        </div>
        <div class="onboarding-ml-status" id="ob-ml-status">Free at huggingface.co/settings/tokens</div>
        <div style="margin-bottom: 20px;">
          ${[
            'Real-time emotion classification across 7 dimensions',
            'Sentiment analysis with ±confidence scoring',
            'Multimodal fusion with facial + voice signals'
          ].map(t => `<div class="onboarding-check-item"><span class="check">✓</span><span>${t}</span></div>`).join('')}
        </div>
        <button class="onboarding-cta" id="ob-finish">Start My Journey 🚀</button>
        <button class="onboarding-skip" id="ob-back-2">← Back</button>
      `;
    }

    this.overlay.innerHTML = `
      <div class="onboarding-card">
        <div class="onboarding-step-indicator">${dots}</div>
        ${content}
      </div>
    `;

    this._bindStep(step);
  }

  _bindStep(step) {
    if (step === 1) {
      const input = document.getElementById('ob-name');
      input?.addEventListener('keydown', e => { if (e.key === 'Enter') this._goStep2(); });
      document.getElementById('ob-next-1')?.addEventListener('click', () => this._goStep2());
      document.getElementById('ob-skip')?.addEventListener('click', () => this._finish());
    } else if (step === 2) {
      document.querySelectorAll('.onboarding-intention-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.onboarding-intention-btn').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
          this.tempIntention = btn.dataset.intention;
        });
      });
      document.getElementById('ob-next-2')?.addEventListener('click', () => this._renderStep(3));
      document.getElementById('ob-back-1')?.addEventListener('click', () => this._renderStep(1));
    } else if (step === 3) {
      document.getElementById('ob-test-btn')?.addEventListener('click', async () => {
        const key = document.getElementById('ob-api-key')?.value.trim();
        const statusEl = document.getElementById('ob-ml-status');
        if (!key) { statusEl.textContent = '⚠️ Enter an API key first'; statusEl.className = 'onboarding-ml-status err'; return; }
        statusEl.textContent = '🔄 Testing...'; statusEl.className = 'onboarding-ml-status';

        try {
          const res = await fetch('https://api-inference.huggingface.co/models/j-hartmann/emotion-english-distilroberta-base', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ inputs: 'hello' }),
            signal: AbortSignal.timeout(6000)
          });
          if (res.ok || res.status === 503) {
            statusEl.textContent = '✅ Connected — ML engine ready!';
            statusEl.className = 'onboarding-ml-status ok';
          } else {
            statusEl.textContent = `❌ Invalid key (HTTP ${res.status})`;
            statusEl.className = 'onboarding-ml-status err';
          }
        } catch {
          statusEl.textContent = '❌ Connection failed. Check network.';
          statusEl.className = 'onboarding-ml-status err';
        }
      });

      document.getElementById('ob-finish')?.addEventListener('click', () => {
        const key = document.getElementById('ob-api-key')?.value.trim();
        if (key) localStorage.setItem('aura_hf_api_key', key);
        this._finish();
      });
      document.getElementById('ob-back-2')?.addEventListener('click', () => this._renderStep(2));
    }
  }

  _goStep2() {
    const name = document.getElementById('ob-name')?.value.trim();
    this.tempName = name || '';
    this._renderStep(2);
  }

  _finish() {
    const prefs = loadPrefs();
    if (this.tempName) prefs.userName = this.tempName;
    if (this.tempIntention) prefs.intention = this.tempIntention;
    savePrefs(prefs);
    localStorage.setItem(ONBOARDING_KEY, '1');

    // Animate out
    this.overlay.style.animation = 'onboardFadeIn 0.35s ease reverse';
    setTimeout(() => {
      this.overlay?.remove();
      EventBus.emit('onboarding:complete', { name: this.tempName, intention: this.tempIntention });
      if (this.tempName) {
        EventBus.emit('toast', { type: 'success', message: `🌀 Welcome, ${this.tempName}! Aura is ready for you.` });
      } else {
        EventBus.emit('toast', { type: 'info', message: '🌀 Aura is ready! You can configure settings anytime.' });
      }
    }, 350);
  }
}
