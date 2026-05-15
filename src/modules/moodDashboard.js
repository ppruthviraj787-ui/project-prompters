/**
 * Mood Intelligence Dashboard
 * Longitudinal mood tracking with charts:
 * - 7-day mood trajectory (line)
 * - Emotion radar (polar area)
 * - Mood-sleep correlation (scatter)
 * - Depression risk timeline (bar)
 * - Activity effectiveness (horizontal bar)
 * - Multimodal fusion gauge
 */

import { EventBus } from '../utils/eventBus.js';
import {
  getDailyMoodSummary,
  getEmotionRadarData,
  getMoodTrend,
  getSleepMoodCorrelation,
  getActivityEffectiveness,
  getRiskLevel
} from '../utils/moodAnalytics.js';
import Chart from 'chart.js/auto';

const CHART_COLORS = {
  primary: '#7c5cfc',
  secondary: '#3ecfcf',
  warm: '#f9a853',
  rose: '#f25c7b',
  green: '#3de88e',
  blue: '#4fa3e8',
  text: 'rgba(240, 242, 255, 0.5)',
  grid: 'rgba(255,255,255,0.05)',
  mutedText: 'rgba(240, 242, 255, 0.35)'
};

const CHART_DEFAULTS = {
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: 'rgba(22, 29, 48, 0.95)',
      borderColor: 'rgba(255,255,255,0.1)',
      borderWidth: 1,
      titleColor: '#f0f2ff',
      bodyColor: 'rgba(240,242,255,0.7)',
      cornerRadius: 8,
      padding: 10
    }
  }
};

export class MoodDashboard {
  constructor() {
    this.grid = document.getElementById('mood-dashboard-grid');
    this.charts = {};
    this.fusionScore = null;
    this.initialized = false;

    EventBus.on('risk:update', ({ score }) => {
      if (this.initialized) this._updateFusionGauge();
    });
  }

  init() {
    if (!this.grid) return;
    const daily = getDailyMoodSummary(7);
    const trend = getMoodTrend(7);
    const emotionRadar = getEmotionRadarData(7);
    const sleepCorr = getSleepMoodCorrelation();
    const activityEff = getActivityEffectiveness();

    const hasData = daily.some(d => d.sessionCount > 0);
    const streak = this._calcStreak();
    const insights = this._generateInsights(daily, trend, sleepCorr, activityEff);

    this.grid.innerHTML = `
      ${this._streakCard(streak)}
      ${this._fusionCard()}
      ${this._trendCard(trend)}
      ${this._insightsCard(insights)}
      ${this._moodTrajectoryCard(hasData)}
      ${this._emotionRadarCard(hasData)}
      ${this._riskTimelineCard(hasData)}
      ${this._sleepCorrelationCard(sleepCorr)}
      ${this._activityEffectivenessCard(activityEff)}
    `;

    requestAnimationFrame(() => {
      if (hasData) {
        this._renderMoodChart(daily);
        this._renderEmotionRadar(emotionRadar);
        this._renderRiskTimeline(daily);
      }
      if (sleepCorr.dataPoints.length >= 3) {
        this._renderSleepCorrelation(sleepCorr);
      }
      if (activityEff.length > 0) {
        this._renderActivityChart(activityEff);
      }
      this._updateFusionGauge();
    });

    this.initialized = true;
  }

  // ── Streak & Insights Helpers ────────────────────────────────────────────

  _calcStreak() {
    const logs = JSON.parse(localStorage.getItem('aura_session_logs') || '[]');
    const days = new Set(logs.map(l => l.timestamp?.slice(0, 10)).filter(Boolean));
    let streak = 0;
    const d = new Date();
    while (true) {
      const key = d.toISOString().slice(0, 10);
      if (days.has(key)) { streak++; d.setDate(d.getDate() - 1); }
      else break;
    }
    return streak;
  }

  _generateInsights(daily, trend, sleepCorr, activityEff) {
    const insights = [];
    const activeDays = daily.filter(d => d.sessionCount > 0).length;

    if (activeDays === 0) {
      return ['Start chatting with Aura to unlock personalised weekly insights.'];
    }

    // Trend insight
    if (trend.trend === 'improving' && trend.dataPoints >= 3) {
      insights.push(`📈 Your mood has been trending **upward** this week — great momentum!`);
    } else if (trend.trend === 'declining' && trend.dataPoints >= 3) {
      insights.push(`📉 Your mood shows a slight **downward trend** — extra self-care might help.`);
    } else if (trend.trend === 'stable') {
      insights.push(`➡️ Your mood has been **stable** this week — consistency is valuable.`);
    }

    // Most active day
    const mostActive = daily.reduce((best, d) => d.sessionCount > (best?.sessionCount || 0) ? d : best, null);
    if (mostActive?.sessionCount > 0) {
      insights.push(`📅 You were most active on **${mostActive.dayLabel}** with ${mostActive.sessionCount} session${mostActive.sessionCount > 1 ? 's' : ''}.`);
    }

    // Dominant emotion
    const emotionCounts = {};
    daily.forEach(d => {
      Object.entries(d.emotionCounts || {}).forEach(([e, c]) => {
        emotionCounts[e] = (emotionCounts[e] || 0) + c;
      });
    });
    const topEmotion = Object.entries(emotionCounts).sort((a, b) => b[1] - a[1])[0]?.[0];
    if (topEmotion && topEmotion !== 'neutral') {
      const emojiMap = { joy: '😊', happy: '😊', sadness: '😢', sad: '😢', anger: '😠', angry: '😠', fear: '😰', fearful: '😰', surprise: '😲', disgust: '😒' };
      insights.push(`${emojiMap[topEmotion] || '🎭'} Your most frequent emotional state this week was **${topEmotion}**.`);
    }

    // Sleep correlation
    if (sleepCorr.strength === 'strong' && sleepCorr.correlation > 0) {
      insights.push(`🌙 Strong link detected: **more sleep → better next-day mood** for you (r=${sleepCorr.correlation}).`);
    }

    // Top activity
    const topActivity = activityEff.filter(a => a.avgImprovement > 0).sort((a, b) => b.avgImprovement - a.avgImprovement)[0];
    if (topActivity) {
      insights.push(`🌱 **${topActivity.name}** is your most effective activity (+${topActivity.avgImprovement} avg mood).`);
    }

    return insights.slice(0, 4);
  }

  // ── Card Templates ──────────────────────────────────────────────────────

  _streakCard(streak) {
    const msg = streak === 0 ? 'No streak yet — chat today to start!' :
      streak === 1 ? 'Day 1! Let\'s keep the momentum.' :
      streak < 7 ? `${streak} days in a row — you\'re building a habit!` :
      `${streak} days straight — incredible consistency! 🏆`;
    return `
      <div class="dashboard-card glass-card mood-trend-card">
        <div class="dashboard-card-header">
          <span class="dashboard-card-title">Active Streak</span>
          <div class="dashboard-card-icon" style="background:rgba(249,168,83,0.12)">🔥</div>
        </div>
        <div class="trend-direction" style="color:var(--accent-warm);font-size:2.5rem;line-height:1;margin:8px 0">${streak}</div>
        <div class="trend-slope" style="color:var(--text-muted);font-size:0.72rem;text-transform:uppercase;letter-spacing:1px">Consecutive Days</div>
        <div class="trend-message" style="margin-top:8px">${msg}</div>
      </div>
    `;
  }

  _insightsCard(insights) {
    return `
      <div class="dashboard-card glass-card" style="grid-column:span 2">
        <div class="dashboard-card-header">
          <span class="dashboard-card-title">Weekly Insights</span>
          <div class="dashboard-card-icon" style="background:rgba(124,92,252,0.12)">✨</div>
        </div>
        <div class="mood-insights-list">
          ${insights.map(ins => `
            <div class="mood-insight-item">
              <span>${ins.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')}</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // ── Original Card Templates ──────────────────────────────────────────────

  _fusionCard() {
    return `
      <div class="dashboard-card glass-card mood-fusion-card">
        <div class="dashboard-card-header">
          <span class="dashboard-card-title">Wellness Score</span>
          <div class="dashboard-card-icon" style="background:rgba(124,92,252,0.12)">🧠</div>
        </div>
        <div class="fusion-gauge-container">
          <svg viewBox="0 0 120 80" class="fusion-gauge" id="fusion-gauge">
            <defs>
              <linearGradient id="gaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" style="stop-color:#f25c7b"/>
                <stop offset="40%" style="stop-color:#f9a853"/>
                <stop offset="70%" style="stop-color:#4fa3e8"/>
                <stop offset="100%" style="stop-color:#3de88e"/>
              </linearGradient>
            </defs>
            <path d="M 15 70 A 45 45 0 0 1 105 70" fill="none" stroke="rgba(255,255,255,0.07)" stroke-width="10" stroke-linecap="round"/>
            <path d="M 15 70 A 45 45 0 0 1 105 70" fill="none" stroke="url(#gaugeGrad)" stroke-width="10" stroke-linecap="round"
              stroke-dasharray="141.37" stroke-dashoffset="141.37" id="gauge-fill"/>
            <text x="60" y="62" text-anchor="middle" fill="#f0f2ff" font-size="20" font-weight="700" id="gauge-value">—</text>
            <text x="60" y="76" text-anchor="middle" fill="rgba(240,242,255,0.4)" font-size="8" id="gauge-label">Calculating...</text>
          </svg>
        </div>
        <div class="fusion-breakdown" id="fusion-breakdown">
          <div class="fusion-item"><span class="fusion-dot" style="background:#7c5cfc"></span> Text <span class="fusion-val" id="fb-text">—</span></div>
          <div class="fusion-item"><span class="fusion-dot" style="background:#3ecfcf"></span> Face <span class="fusion-val" id="fb-face">—</span></div>
          <div class="fusion-item"><span class="fusion-dot" style="background:#f9a853"></span> Voice <span class="fusion-val" id="fb-voice">—</span></div>
          <div class="fusion-item"><span class="fusion-dot" style="background:#3de88e"></span> Health <span class="fusion-val" id="fb-health">—</span></div>
        </div>
      </div>
    `;
  }

  _trendCard(trend) {
    const icons = { improving: '📈', declining: '📉', stable: '➡️' };
    const colors = { improving: '#3de88e', declining: '#f25c7b', stable: '#4fa3e8' };
    const messages = {
      improving: 'Your mood has been trending upward — great work!',
      declining: 'There\'s been a slight dip — consider extra self-care today.',
      stable: 'Your mood has been steady this week.'
    };

    return `
      <div class="dashboard-card glass-card mood-trend-card">
        <div class="dashboard-card-header">
          <span class="dashboard-card-title">7-Day Trend</span>
          <div class="dashboard-card-icon" style="background:rgba(61,232,142,0.12)">${icons[trend.trend]}</div>
        </div>
        <div class="trend-direction" style="color:${colors[trend.trend]}">${trend.trend.charAt(0).toUpperCase() + trend.trend.slice(1)}</div>
        <div class="trend-slope">Slope: ${trend.slope > 0 ? '+' : ''}${trend.slope}</div>
        <div class="trend-message">${messages[trend.trend]}</div>
        <div class="trend-datapoints">${trend.dataPoints} data points</div>
      </div>
    `;
  }

  _moodTrajectoryCard(hasData) {
    return `
      <div class="dashboard-card glass-card" style="grid-column:span 2">
        <div class="dashboard-card-header">
          <span class="dashboard-card-title">Mood Trajectory (7 Days)</span>
          <div class="dashboard-card-icon" style="background:rgba(124,92,252,0.12)">📊</div>
        </div>
        ${hasData
          ? '<div class="chart-container" style="height:180px"><canvas id="mood-trajectory-chart"></canvas></div>'
          : '<div class="mood-empty-state">Start chatting to see your mood trajectory here.</div>'
        }
      </div>
    `;
  }

  _emotionRadarCard(hasData) {
    return `
      <div class="dashboard-card glass-card">
        <div class="dashboard-card-header">
          <span class="dashboard-card-title">Emotion Radar</span>
          <div class="dashboard-card-icon" style="background:rgba(62,207,207,0.12)">🎯</div>
        </div>
        ${hasData
          ? '<div class="chart-container" style="height:220px"><canvas id="emotion-radar-chart"></canvas></div>'
          : '<div class="mood-empty-state">Emotion distribution will appear after interactions.</div>'
        }
      </div>
    `;
  }

  _riskTimelineCard(hasData) {
    return `
      <div class="dashboard-card glass-card">
        <div class="dashboard-card-header">
          <span class="dashboard-card-title">Risk Timeline</span>
          <div class="dashboard-card-icon" style="background:rgba(242,92,123,0.12)">🛡️</div>
        </div>
        ${hasData
          ? '<div class="chart-container" style="height:160px"><canvas id="risk-timeline-chart"></canvas></div>'
          : '<div class="mood-empty-state">Risk assessment data will appear here over time.</div>'
        }
      </div>
    `;
  }

  _sleepCorrelationCard(data) {
    const hasEnoughData = data.dataPoints.length >= 3;
    return `
      <div class="dashboard-card glass-card">
        <div class="dashboard-card-header">
          <span class="dashboard-card-title">Sleep → Mood Correlation</span>
          <div class="dashboard-card-icon" style="background:rgba(79,163,232,0.12)">🌙</div>
        </div>
        ${hasEnoughData ? `
          <div class="correlation-stat">
            <span class="corr-value">${data.correlation > 0 ? '+' : ''}${data.correlation}</span>
            <span class="corr-strength">${data.strength} correlation</span>
          </div>
          <div class="chart-container" style="height:150px"><canvas id="sleep-mood-chart"></canvas></div>
        ` : `
          <div class="mood-empty-state">Need more data to compute sleep-mood correlation.<br>Continue using Aura over several days.</div>
        `}
      </div>
    `;
  }

  _activityEffectivenessCard(data) {
    return `
      <div class="dashboard-card glass-card" style="grid-column:span 2">
        <div class="dashboard-card-header">
          <span class="dashboard-card-title">Activity Impact</span>
          <div class="dashboard-card-icon" style="background:rgba(61,232,142,0.12)">🌱</div>
        </div>
        ${data.length > 0 ? `
          <div class="chart-container" style="height:140px"><canvas id="activity-eff-chart"></canvas></div>
        ` : `
          <div class="mood-empty-state">Complete activities to see which ones help you most.</div>
        `}
      </div>
    `;
  }

  // ── Chart Renderers ─────────────────────────────────────────────────────

  _renderMoodChart(daily) {
    const canvas = document.getElementById('mood-trajectory-chart');
    if (!canvas) return;

    const labels = daily.map(d => d.dayLabel);
    const sentiments = daily.map(d => d.avgSentiment);
    const fusions = daily.map(d => d.avgFusion);

    if (this.charts.mood) this.charts.mood.destroy();
    this.charts.mood = new Chart(canvas, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Sentiment',
            data: sentiments,
            borderColor: CHART_COLORS.primary,
            backgroundColor: 'rgba(124,92,252,0.1)',
            borderWidth: 2.5,
            fill: true,
            tension: 0.4,
            pointRadius: 4,
            pointBackgroundColor: CHART_COLORS.primary,
            pointBorderColor: '#0f1525',
            pointBorderWidth: 2,
            spanGaps: true
          },
          {
            label: 'Wellness Score',
            data: fusions,
            borderColor: CHART_COLORS.secondary,
            backgroundColor: 'rgba(62,207,207,0.05)',
            borderWidth: 2,
            borderDash: [5, 5],
            fill: false,
            tension: 0.4,
            pointRadius: 3,
            pointBackgroundColor: CHART_COLORS.secondary,
            spanGaps: true,
            yAxisID: 'y1'
          }
        ]
      },
      options: {
        ...CHART_DEFAULTS,
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          ...CHART_DEFAULTS.plugins,
          legend: {
            display: true,
            labels: { color: CHART_COLORS.text, font: { size: 10, family: 'Inter' }, boxWidth: 12, padding: 16 }
          }
        },
        scales: {
          x: { grid: { color: CHART_COLORS.grid }, ticks: { color: CHART_COLORS.mutedText, font: { size: 10 } } },
          y: {
            grid: { color: CHART_COLORS.grid },
            ticks: { color: CHART_COLORS.mutedText, font: { size: 10 } },
            min: -1, max: 1,
            title: { display: true, text: 'Sentiment', color: CHART_COLORS.mutedText, font: { size: 9 } }
          },
          y1: {
            position: 'right',
            grid: { display: false },
            ticks: { color: CHART_COLORS.mutedText, font: { size: 10 } },
            min: 0, max: 100,
            title: { display: true, text: 'Wellness', color: CHART_COLORS.mutedText, font: { size: 9 } }
          }
        },
        animation: { duration: 1000, easing: 'easeInOutQuart' }
      }
    });
  }

  _renderEmotionRadar(data) {
    const canvas = document.getElementById('emotion-radar-chart');
    if (!canvas || !data) return;

    const emotionLabels = {
      joy: '😊 Joy', sadness: '😢 Sad', anger: '😠 Anger',
      fear: '😰 Fear', surprise: '😲 Surprise', disgust: '😒 Disgust',
      neutral: '😐 Neutral', happy: '😊 Happy', sad: '😢 Sad',
      fearful: '😰 Fear', angry: '😠 Anger', disgusted: '😒 Disgust',
      surprised: '😲 Surprise'
    };

    const labels = Object.keys(data).map(k => emotionLabels[k] || k);
    const values = Object.values(data);

    if (this.charts.emotionRadar) this.charts.emotionRadar.destroy();
    this.charts.emotionRadar = new Chart(canvas, {
      type: 'polarArea',
      data: {
        labels,
        datasets: [{
          data: values,
          backgroundColor: [
            'rgba(124,92,252,0.5)', 'rgba(79,163,232,0.5)', 'rgba(242,92,123,0.5)',
            'rgba(177,157,219,0.5)', 'rgba(255,241,118,0.5)', 'rgba(129,199,132,0.5)',
            'rgba(144,164,174,0.5)'
          ],
          borderColor: [
            '#7c5cfc', '#4fa3e8', '#f25c7b', '#b39ddb', '#fff176', '#81c784', '#90a4ae'
          ],
          borderWidth: 1
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: true,
            position: 'right',
            labels: { color: CHART_COLORS.text, font: { size: 9, family: 'Inter' }, boxWidth: 10, padding: 8 }
          },
          tooltip: CHART_DEFAULTS.plugins.tooltip
        },
        scales: {
          r: {
            grid: { color: CHART_COLORS.grid },
            ticks: { display: false },
            pointLabels: { color: CHART_COLORS.mutedText, font: { size: 9 } }
          }
        },
        animation: { duration: 800 }
      }
    });
  }

  _renderRiskTimeline(daily) {
    const canvas = document.getElementById('risk-timeline-chart');
    if (!canvas) return;

    const labels = daily.map(d => d.dayLabel);
    const risks = daily.map(d => d.avgRisk || 0);
    const colors = risks.map(r => getRiskLevel(r).color + '88');
    const borders = risks.map(r => getRiskLevel(r).color);

    if (this.charts.risk) this.charts.risk.destroy();
    this.charts.risk = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          data: risks,
          backgroundColor: colors,
          borderColor: borders,
          borderWidth: 1,
          borderRadius: 6
        }]
      },
      options: {
        ...CHART_DEFAULTS,
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { grid: { color: CHART_COLORS.grid }, ticks: { color: CHART_COLORS.mutedText, font: { size: 10 } } },
          y: { grid: { color: CHART_COLORS.grid }, ticks: { color: CHART_COLORS.mutedText, font: { size: 10 } }, min: 0, max: 1 }
        },
        animation: { duration: 800 }
      }
    });
  }

  _renderSleepCorrelation(data) {
    const canvas = document.getElementById('sleep-mood-chart');
    if (!canvas) return;

    if (this.charts.sleepMood) this.charts.sleepMood.destroy();
    this.charts.sleepMood = new Chart(canvas, {
      type: 'scatter',
      data: {
        datasets: [{
          data: data.dataPoints,
          backgroundColor: data.dataPoints.map(p =>
            p.y > 0.3 ? CHART_COLORS.green + '88' :
            p.y > 0 ? CHART_COLORS.warm + '88' : CHART_COLORS.rose + '88'
          ),
          pointRadius: 6,
          pointHoverRadius: 8
        }]
      },
      options: {
        ...CHART_DEFAULTS,
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            grid: { color: CHART_COLORS.grid },
            ticks: { color: CHART_COLORS.mutedText, font: { size: 10 } },
            title: { display: true, text: 'Sleep (hours)', color: CHART_COLORS.mutedText, font: { size: 9 } }
          },
          y: {
            grid: { color: CHART_COLORS.grid },
            ticks: { color: CHART_COLORS.mutedText, font: { size: 10 } },
            title: { display: true, text: 'Next-Day Mood', color: CHART_COLORS.mutedText, font: { size: 9 } },
            min: -1, max: 1
          }
        },
        animation: { duration: 800 }
      }
    });
  }

  _renderActivityChart(data) {
    const canvas = document.getElementById('activity-eff-chart');
    if (!canvas) return;

    const sorted = data.filter(a => a.avgImprovement !== null).sort((a, b) => b.avgImprovement - a.avgImprovement);
    if (sorted.length === 0) return;

    if (this.charts.activity) this.charts.activity.destroy();
    this.charts.activity = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: sorted.map(a => a.name),
        datasets: [{
          data: sorted.map(a => a.avgImprovement),
          backgroundColor: sorted.map(a => a.avgImprovement >= 0 ? CHART_COLORS.green + '88' : CHART_COLORS.rose + '88'),
          borderColor: sorted.map(a => a.avgImprovement >= 0 ? CHART_COLORS.green : CHART_COLORS.rose),
          borderWidth: 1,
          borderRadius: 6
        }]
      },
      options: {
        ...CHART_DEFAULTS,
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            grid: { color: CHART_COLORS.grid },
            ticks: { color: CHART_COLORS.mutedText, font: { size: 10 } },
            title: { display: true, text: 'Mood Change', color: CHART_COLORS.mutedText, font: { size: 9 } }
          },
          y: { grid: { display: false }, ticks: { color: CHART_COLORS.text, font: { size: 10 } } }
        },
        animation: { duration: 800 }
      }
    });
  }

  _updateFusionGauge() {
    const fillEl = document.getElementById('gauge-fill');
    const valueEl = document.getElementById('gauge-value');
    const labelEl = document.getElementById('gauge-label');

    if (!fillEl) return;

    // Get latest fusion score from logs
    const logs = JSON.parse(localStorage.getItem('aura_session_logs') || '[]');
    const latest = logs.find(l => typeof l.fusion_score === 'number');
    const score = latest?.fusion_score ?? null;

    if (score === null) {
      valueEl.textContent = '—';
      labelEl.textContent = 'No data yet';
      return;
    }

    // Animate gauge fill (total arc length is ~141.37)
    const arcLength = 141.37;
    const offset = arcLength * (1 - score / 100);
    fillEl.setAttribute('stroke-dashoffset', offset);

    valueEl.textContent = score;

    if (score >= 70) labelEl.textContent = 'Feeling Good';
    else if (score >= 45) labelEl.textContent = 'Moderate';
    else labelEl.textContent = 'Needs Attention';
  }

  destroy() {
    Object.values(this.charts).forEach(c => c?.destroy());
    this.charts = {};
    this.initialized = false;
  }
}
