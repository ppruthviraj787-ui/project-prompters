/**
 * Risk Detection Module
 * Tracks depression risk signals across multiple dimensions
 * and manages risk-level UI indicators
 */

import { EventBus } from '../utils/eventBus.js';
import { calculateRiskScore, getRiskLevel, getMoodTrend } from '../utils/moodAnalytics.js';

export class RiskDetection {
  constructor() {
    this.currentRiskScore = 0;
    this.currentRiskLevel = getRiskLevel(0);
    this.bannerEl = null;
    this.recentTexts = [];

    EventBus.on('health:data', (data) => { this.healthData = data; });
  }

  /**
   * Analyze text and update risk score
   * @param {string} text User's message text
   * @param {object} healthData Current health metrics
   * @returns {{score: number, level: object}}
   */
  analyze(text, healthData = null) {
    this.recentTexts.push(text);
    if (this.recentTexts.length > 10) this.recentTexts.shift();

    const combinedText = this.recentTexts.join(' ');
    this.currentRiskScore = calculateRiskScore(combinedText, healthData || this.healthData);
    this.currentRiskLevel = getRiskLevel(this.currentRiskScore);

    // Emit risk update
    EventBus.emit('risk:update', {
      score: this.currentRiskScore,
      level: this.currentRiskLevel
    });

    // Handle risk-level actions
    this._handleRiskLevel();

    return {
      score: this.currentRiskScore,
      level: this.currentRiskLevel
    };
  }

  _handleRiskLevel() {
    const { level } = this.currentRiskLevel;

    if (level === 'ELEVATED') {
      this._showRiskBanner();
      EventBus.emit('toast', {
        type: 'info',
        message: '💙 I\'m noticing some stress signals. Would you like to try a calming activity?'
      });
    } else if (level === 'HIGH') {
      this._showRiskBanner();
      EventBus.emit('toast', {
        type: 'warning',
        message: '💛 Your wellbeing matters. Consider reaching out to a trusted person or professional.'
      });
    } else if (level === 'NORMAL') {
      this._hideRiskBanner();
    }
    // CRITICAL is handled by safety.js emergency overlay
  }

  _showRiskBanner() {
    if (!this.bannerEl) {
      this.bannerEl = document.createElement('div');
      this.bannerEl.className = 'risk-banner';
      this.bannerEl.id = 'risk-banner';
      document.getElementById('app')?.prepend(this.bannerEl);
    }

    const { label, color, action } = this.currentRiskLevel;
    const trend = getMoodTrend(7);
    const trendIcon = trend.trend === 'declining' ? '📉' : trend.trend === 'improving' ? '📈' : '➡️';

    this.bannerEl.innerHTML = `
      <div class="risk-banner-content">
        <span class="risk-indicator" style="background:${color}"></span>
        <span class="risk-text">Wellness: <strong>${label}</strong> ${trendIcon} Mood ${trend.trend}</span>
        <span class="risk-action">${action}</span>
        <button class="risk-dismiss" id="risk-dismiss-btn" title="Dismiss">✕</button>
      </div>
    `;
    this.bannerEl.style.display = 'flex';
    this.bannerEl.style.borderColor = color + '44';

    document.getElementById('risk-dismiss-btn')?.addEventListener('click', () => {
      this._hideRiskBanner();
    });
  }

  _hideRiskBanner() {
    if (this.bannerEl) this.bannerEl.style.display = 'none';
  }

  getScore() { return this.currentRiskScore; }
  getLevel() { return this.currentRiskLevel; }
}
