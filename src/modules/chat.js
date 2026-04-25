/**
 * Chat Module v2
 * Handles the conversation UI — message rendering, input, typing indicator
 * Updated for async ML-powered therapy engine with fusion/risk badges
 */

import { EventBus } from '../utils/eventBus.js';
import { TherapyEngine } from './therapyEngine.js';
import { SafetyModule } from './safety.js';
import { VoiceInput } from './voiceInput.js';
import { FaceDetection } from './faceDetection.js';
import { RiskDetection } from './riskDetection.js';
import { getRiskLevel } from '../utils/moodAnalytics.js';

export class ChatModule {
  constructor() {
    this.messagesEl = document.getElementById('chat-messages');
    this.inputEl = document.getElementById('chat-input');
    this.sendBtn = document.getElementById('send-btn');

    this.therapyEngine = new TherapyEngine();
    this.safety = new SafetyModule();
    this.face = new FaceDetection();
    this.riskDetection = new RiskDetection();

    // Voice input: when transcript comes in, fill the chat and auto-send
    this.voice = new VoiceInput((transcript) => {
      this.inputEl.value = transcript;
      this._autoResize();
      // small delay so user can see the transcription
      setTimeout(() => this.sendMessage(), 400);
    });

    this.isTyping = false;
    this._bindEvents();
    this._sendWelcome();
  }

  _bindEvents() {
    this.sendBtn?.addEventListener('click', () => this.sendMessage());

    this.inputEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this.sendMessage();
      }
    });

    this.inputEl?.addEventListener('input', () => this._autoResize());

    // Quick replies — delegated
    this.messagesEl?.addEventListener('click', (e) => {
      const btn = e.target.closest('.quick-reply-btn');
      if (btn) {
        this.inputEl.value = btn.textContent;
        this.sendMessage();
      }
    });
  }

  _autoResize() {
    if (!this.inputEl) return;
    this.inputEl.style.height = 'auto';
    this.inputEl.style.height = Math.min(this.inputEl.scrollHeight, 120) + 'px';
  }

  _sendWelcome() {
    setTimeout(() => {
      this._appendAuraMessage(
        `Namaste 🙏 I'm **Aura**, your personal mental health companion.\n\nI'm here to listen, support, and guide you through whatever you're feeling — no judgment, just care. You can type or press the 🎤 mic to speak.\n\nHow are you doing today?`,
        null,
        null,
        null,
        ['I\'m feeling anxious', 'I\'m really stressed', 'I feel low', 'Just want to talk']
      );
    }, 600);
  }

  async sendMessage() {
    const text = this.inputEl?.value.trim();
    if (!text) return;

    // Clear input
    this.inputEl.value = '';
    this._autoResize();
    this.inputEl.placeholder = 'Share what\'s on your mind...';

    // Safety check first
    const safetyResult = this.safety.analyze(text);
    if (safetyResult.level === 'CRITICAL') {
      this._appendUserMessage(text, null, null);
      return; // Emergency overlay handles it
    }

    // Get current multimodal context
    const currentEmotion = this.face.getCurrentEmotion();

    // Append user message
    this._appendUserMessage(text, currentEmotion.dominant, null);

    // Run risk detection
    this.riskDetection.analyze(text);

    // Show typing indicator
    const typingId = this._showTyping();

    // Generate response (now async for ML)
    const response = await this.therapyEngine.respond(text);

    // Remove typing indicator
    this._removeTyping(typingId);

    // Show Aura response
    this._appendAuraMessage(
      response.text,
      response.cbtReframe,
      response.suggestedActivity,
      response,
      response.quickReplies
    );

    // Distress toast for high distress (non-critical)
    if (safetyResult.level === 'DISTRESS') {
      setTimeout(() => {
        EventBus.emit('toast', {
          type: 'warning',
          message: '💛 If things feel overwhelming, professional help is always available — iCall: 9152987821'
        });
      }, 1500);
    }
  }

  _appendUserMessage(text, emotion, prosody) {
    const time = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const emotionChip = emotion && emotion !== 'neutral'
      ? `<span class="emotion-chip">Affect: ${emotion}</span>` : '';
    const prosodyChip = prosody?.fillerCount > 3
      ? `<span class="prosody-chip">Fillers: ${prosody.fillerCount}</span>` : '';

    const html = `
      <div class="message user-msg">
        <div class="message-avatar">👤</div>
        <div>
          <div class="message-bubble">${this._escapeHtml(text)}</div>
          <div class="message-meta">
            <span class="message-time">${time}</span>
            ${emotionChip}
            ${prosodyChip}
          </div>
        </div>
      </div>
    `;
    this._appendHTML(html);
  }

  _appendAuraMessage(text, cbtReframe, suggestedActivity, responseData, quickReplies = []) {
    const time = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const formattedText = this._formatText(text);

    const cbtHtml = cbtReframe ? `
      <div class="cbt-card">
        <div class="cbt-label">💡 CBT Reframe</div>
        <div class="cbt-content">${this._escapeHtml(cbtReframe)}</div>
      </div>
    ` : '';

    const activityHtml = suggestedActivity ? `
      <div class="cbt-card" style="background:linear-gradient(135deg,rgba(62,207,207,0.08),rgba(61,232,142,0.05));border-color:rgba(62,207,207,0.25);margin-top:6px">
        <div class="cbt-label" style="color:var(--accent-secondary)">🌱 Suggested Activity</div>
        <div class="cbt-content">${this._escapeHtml(suggestedActivity)}</div>
      </div>
    ` : '';

    // ML & Fusion badges
    let badgesHtml = '';
    if (responseData && typeof responseData === 'object') {
      const badges = [];
      if (typeof responseData.fusionScore === 'number') {
        const fs = responseData.fusionScore;
        const fsColor = fs >= 70 ? 'var(--accent-green)' : fs >= 45 ? 'var(--accent-blue)' : 'var(--accent-warm)';
        badges.push(`<span class="fusion-badge" style="color:${fsColor};border-color:${fsColor}33">🧠 ${fs}</span>`);
      }
      if (responseData.mlEmotions) {
        badges.push(`<span class="ml-badge">🤖 ML</span>`);
      }
      if (typeof responseData.riskScore === 'number' && responseData.riskScore > 0.3) {
        const risk = getRiskLevel(responseData.riskScore);
        badges.push(`<span class="risk-badge" style="color:${risk.color};border-color:${risk.color}33">🛡️ ${risk.label}</span>`);
      }
      if (badges.length > 0) {
        badgesHtml = `<div class="aura-badges">${badges.join('')}</div>`;
      }
    }

    const repliesHtml = quickReplies.length ? `
      <div class="quick-replies">
        ${quickReplies.map(r => `<button class="quick-reply-btn">${this._escapeHtml(r)}</button>`).join('')}
      </div>
    ` : '';

    const html = `
      <div class="message">
        <div class="message-avatar" style="background:linear-gradient(135deg,var(--accent-primary),var(--accent-secondary))">🌀</div>
        <div>
          <div class="message-bubble">
            ${formattedText}
            ${cbtHtml}
            ${activityHtml}
          </div>
          <div class="message-meta">
            <span class="message-time">${time}</span>
            ${badgesHtml}
          </div>
          ${repliesHtml}
        </div>
      </div>
    `;
    this._appendHTML(html);
  }

  _showTyping() {
    const id = 'typing-' + Date.now();
    const html = `
      <div class="message" id="${id}">
        <div class="message-avatar" style="background:linear-gradient(135deg,var(--accent-primary),var(--accent-secondary))">🌀</div>
        <div class="typing-indicator">
          <div class="typing-dot"></div>
          <div class="typing-dot"></div>
          <div class="typing-dot"></div>
        </div>
      </div>
    `;
    this._appendHTML(html);
    return id;
  }

  _removeTyping(id) {
    document.getElementById(id)?.remove();
  }

  _appendHTML(html) {
    if (!this.messagesEl) return;
    const wrapper = document.createElement('div');
    wrapper.innerHTML = html;
    this.messagesEl.appendChild(wrapper.firstElementChild);
    this.messagesEl.scrollTop = this.messagesEl.scrollHeight;
    if (typeof lucide !== 'undefined') lucide.createIcons();
  }

  // Format **bold** and line breaks
  _formatText(text) {
    return this._escapeHtml(text)
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\n/g, '<br>');
  }

  _escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
