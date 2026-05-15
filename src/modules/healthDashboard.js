/**
 * Health Dashboard Module
 * Displays sleep, steps, heart rate charts and insights using Chart.js
 */

import { EventBus } from '../utils/eventBus.js';
import { fetchHealthData } from '../utils/mockHealthAPI.js';
import Chart from 'chart.js/auto';

const CHART_DEFAULTS = {
  color: 'rgba(240, 242, 255, 0.5)',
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
  },
  scales: {
    x: {
      grid: { color: 'rgba(255,255,255,0.05)' },
      ticks: { color: 'rgba(240,242,255,0.4)', font: { size: 10, family: 'Inter' } }
    },
    y: {
      grid: { color: 'rgba(255,255,255,0.05)' },
      ticks: { color: 'rgba(240,242,255,0.4)', font: { size: 10, family: 'Inter' } }
    }
  }
};

export class HealthDashboard {
  constructor() {
    this.grid = document.getElementById('dashboard-grid');
    this.charts = {};
    this.healthData = null;
  }

  async init() {
    this.grid.innerHTML = this._shimmerCards();
    this.healthData = await fetchHealthData();
    EventBus.emit('health:data', this.healthData);
    this._updateSidebarStats(this.healthData);
    this._render(this.healthData);
  }

  _shimmerCards() {
    return Array(4).fill(0).map(() => `
      <div class="dashboard-card glass-card">
        <div class="shimmer" style="height:160px;border-radius:12px"></div>
      </div>
    `).join('');
  }

  _updateSidebarStats(data) {
    const stepsEl = document.getElementById('steps-value');
    const sleepEl = document.getElementById('sleep-value');
    const hrEl = document.getElementById('hr-value');
    if (stepsEl) stepsEl.textContent = data.steps >= 1000 ? `${(data.steps/1000).toFixed(1)}k` : data.steps;
    if (sleepEl) sleepEl.textContent = `${data.sleepLast}h`;
    if (hrEl) hrEl.textContent = `${data.hrCurrent}`;
  }

  _render(data) {
    this.grid.innerHTML = `
      ${this._stepsCard(data)}
      ${this._sleepCard(data)}
      ${this._heartRateCard(data)}
      ${this._weeklyCard(data)}
      ${this._insightsCard(data)}
    `;

    requestAnimationFrame(() => {
      this._renderStepsChart(data);
      this._renderSleepChart(data);
      this._renderHRChart(data);
    });
  }

  _trendArrow(current, history, higherIsBetter = true) {
    if (!history?.length) return '';
    const avg = history.slice(0, -1).reduce((s, d) => s + (d.hours || d.steps || d.bpm || 0), 0) / Math.max(history.length - 1, 1);
    const diff = current - avg;
    const pct = Math.abs(diff / avg * 100).toFixed(0);
    if (Math.abs(diff) < avg * 0.03) return `<span class="trend-arrow neutral" title="Stable">→ <span class="trend-pct">~0%</span></span>`;
    const up = diff > 0;
    const good = higherIsBetter ? up : !up;
    return `<span class="trend-arrow ${good ? 'up' : 'down'}" title="vs last 7d avg">${up ? '↑' : '↓'} <span class="trend-pct">${pct}%</span></span>`;
  }

  _weeklyCard(data) {
    const avgSleep = data.sleepHistory?.length
      ? (data.sleepHistory.reduce((s, d) => s + d.hours, 0) / data.sleepHistory.length).toFixed(1) : '—';
    const avgHR = data.hrTimeline?.length
      ? Math.round(data.hrTimeline.reduce((s, d) => s + d.bpm, 0) / data.hrTimeline.length) : '—';
    const weekSteps = data.stepsHistory?.reduce((s, d) => s + (d.steps || 0), 0)?.toLocaleString() || '—';
    return `
      <div class="dashboard-card glass-card" style="grid-column:span 2">
        <div class="dashboard-card-header">
          <span class="dashboard-card-title">This Week's Summary</span>
          <div class="dashboard-card-icon" style="background:rgba(62,207,207,0.12)">📊</div>
        </div>
        <div class="weekly-summary-grid">
          <div class="weekly-stat">
            <div class="weekly-stat-value" style="color:var(--accent-green)">${weekSteps}</div>
            <div class="weekly-stat-label">Total Steps</div>
          </div>
          <div class="weekly-stat">
            <div class="weekly-stat-value" style="color:var(--accent-blue)">${avgSleep}h</div>
            <div class="weekly-stat-label">Avg Sleep</div>
          </div>
          <div class="weekly-stat">
            <div class="weekly-stat-value" style="color:var(--accent-rose)">${avgHR} bpm</div>
            <div class="weekly-stat-label">Avg Heart Rate</div>
          </div>
        </div>
      </div>
    `;
  }

  _stepsCard(data) {
    const arrow = this._trendArrow(data.steps, data.stepsHistory, true);
    const insightHtml = data.steps < 3000
      ? `<div class="health-insight warn"><span>⚠️</span> Low activity — try a short walk</div>`
      : data.steps >= 8000
      ? `<div class="health-insight good"><span>✅</span> Great work! You're crushing your goal.</div>`
      : `<div class="health-insight info"><span>ℹ️</span> ${data.stepPercent}% of daily goal</div>`;

    return `
      <div class="dashboard-card glass-card">
        <div class="dashboard-card-header">
          <span class="dashboard-card-title">Steps Today</span>
          <div class="dashboard-card-icon" style="background:rgba(61,232,142,0.12)">🚶</div>
        </div>
        <div class="radial-progress" id="steps-radial">
          <svg width="100" height="100" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="40" fill="none" stroke="rgba(255,255,255,0.07)" stroke-width="8"/>
            <circle cx="50" cy="50" r="40" fill="none"
              stroke="#3de88e" stroke-width="8"
              stroke-dasharray="${data.stepPercent * 2.513} 251.3"
              stroke-linecap="round"
              style="filter:drop-shadow(0 0 6px #3de88e88)"/>
          </svg>
          <div class="radial-text">
            <span class="radial-num">${data.stepPercent}%</span>
            <span class="radial-label">Goal</span>
          </div>
        </div>
        <div class="dashboard-value" style="text-align:center;font-size:1.8rem;display:flex;align-items:center;justify-content:center;gap:10px">
          ${data.steps.toLocaleString()}<span class="dashboard-unit"> steps</span>
          ${arrow}
        </div>
        ${insightHtml}
      </div>
    `;
  }

  _sleepCard(data) {
    const quality = data.sleepLast >= 7.5 ? 'good' : data.sleepLast >= 6 ? 'info' : 'warn';
    const qualityEmoji = { good: '✅', info: 'ℹ️', warn: '⚠️' }[quality];
    const qualityText = { good: 'Excellent sleep — well done!', info: `Fair sleep — aim for 7-8h`, warn: 'Poor sleep affects mood & focus' }[quality];
    const arrow = this._trendArrow(data.sleepLast, data.sleepHistory, true);

    return `
      <div class="dashboard-card glass-card">
        <div class="dashboard-card-header">
          <span class="dashboard-card-title">Sleep Last Night</span>
          <div class="dashboard-card-icon" style="background:rgba(79,163,232,0.12)">🌙</div>
        </div>
        <div class="dashboard-value" style="display:flex;align-items:center;gap:10px">
          ${data.sleepLast}<span class="dashboard-unit">h</span>
          ${arrow}
        </div>
        <div class="dashboard-meta">Quality: ${data.sleepQuality}</div>
        <div class="chart-container">
          <canvas id="sleep-chart"></canvas>
        </div>
        <div class="health-insight ${quality}">${qualityEmoji} ${qualityText}</div>
      </div>
    `;
  }

  _heartRateCard(data) {
    const quality = data.hrCurrent > 90 ? 'warn' : 'good';
    const qualityText = data.hrCurrent > 90
      ? `Elevated (${data.hrCurrent} bpm) — breathing exercise may help`
      : `Normal range (resting: ${data.hrResting} bpm)`;
    const hrHistory = data.hrTimeline?.map(d => ({ bpm: d.bpm }));
    const arrow = this._trendArrow(data.hrCurrent, hrHistory, false); // lower HR is better

    return `
      <div class="dashboard-card glass-card">
        <div class="dashboard-card-header">
          <span class="dashboard-card-title">Heart Rate</span>
          <div class="dashboard-card-icon" style="background:rgba(242,92,123,0.12)">❤️</div>
        </div>
        <div class="dashboard-value" style="color:var(--accent-rose);display:flex;align-items:center;gap:10px">
          ${data.hrCurrent}<span class="dashboard-unit" style="color:var(--accent-rose)"> bpm</span>
          ${arrow}
        </div>
        <div class="dashboard-meta">Resting: ${data.hrResting} bpm</div>
        <div class="chart-container">
          <canvas id="hr-chart"></canvas>
        </div>
        <div class="health-insight ${quality}">
          ${quality === 'warn' ? '⚠️' : '✅'} ${qualityText}
        </div>
      </div>
    `;
  }

  _insightsCard(data) {
    const insightItems = data.insights.length
      ? data.insights.map(i => `
        <div class="health-insight ${i.type}">
          ${{ good: '✅', warn: '⚠️', info: 'ℹ️' }[i.type] || '•'} ${i.text}
        </div>
      `).join('')
      : `<div class="health-insight good">✅ All health metrics look balanced today.</div>`;

    return `
      <div class="dashboard-card glass-card" style="grid-column:span 2">
        <div class="dashboard-card-header">
          <span class="dashboard-card-title">Aura Health Insights</span>
          <div class="dashboard-card-icon" style="background:rgba(124,92,252,0.12)">🧠</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px">
          ${insightItems}
        </div>
        <div style="margin-top:16px;font-size:0.75rem;color:var(--text-muted)">
          Last updated: ${new Date(data.fetchedAt).toLocaleTimeString('en-IN')}
          <button id="refresh-health-btn" class="btn-secondary" style="margin-left:12px;padding:5px 14px;font-size:0.72rem">
            🔄 Refresh
          </button>
        </div>
      </div>
    `;
  }

  _renderStepsChart() {
    // Steps chart is replaced by radial — no line chart needed
  }

  _renderSleepChart(data) {
    const canvas = document.getElementById('sleep-chart');
    if (!canvas) return;

    const labels = data.sleepHistory.map(d => d.day);
    const values = data.sleepHistory.map(d => d.hours);

    if (this.charts.sleep) this.charts.sleep.destroy();
    this.charts.sleep = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          data: values,
          backgroundColor: values.map(v => v >= 7.5 ? '#3de88e55' : v >= 6 ? '#4fa3e855' : '#f25c7b55'),
          borderColor: values.map(v => v >= 7.5 ? '#3de88e' : v >= 6 ? '#4fa3e8' : '#f25c7b'),
          borderWidth: 1,
          borderRadius: 6
        }]
      },
      options: {
        ...CHART_DEFAULTS,
        animation: { duration: 800, easing: 'easeInOutQuart' },
        plugins: { ...CHART_DEFAULTS.plugins },
        scales: {
          x: { ...CHART_DEFAULTS.scales.x },
          y: { ...CHART_DEFAULTS.scales.y, min: 0, max: 10, ticks: { ...CHART_DEFAULTS.scales.y.ticks, stepSize: 2 } }
        }
      }
    });
  }

  _renderHRChart(data) {
    const canvas = document.getElementById('hr-chart');
    if (!canvas) return;

    const currentHour = new Date().getHours();
    const relevantData = data.hrTimeline.filter(d => d.hour <= currentHour);
    const labels = relevantData.map(d => d.hour === 0 ? '12am' : d.hour < 12 ? `${d.hour}am` : d.hour === 12 ? '12pm' : `${d.hour - 12}pm`);
    const values = relevantData.map(d => d.bpm);

    if (this.charts.hr) this.charts.hr.destroy();
    this.charts.hr = new Chart(canvas, {
      type: 'line',
      data: {
        labels,
        datasets: [{
          data: values,
          borderColor: '#f25c7b',
          backgroundColor: 'rgba(242,92,123,0.08)',
          borderWidth: 2,
          fill: true,
          tension: 0.4,
          pointRadius: 0,
          pointHoverRadius: 4
        }]
      },
      options: {
        ...CHART_DEFAULTS,
        animation: { duration: 1000, easing: 'easeInOutQuart' },
        plugins: { ...CHART_DEFAULTS.plugins },
        scales: {
          x: { ...CHART_DEFAULTS.scales.x },
          y: { ...CHART_DEFAULTS.scales.y, min: 50, max: 110 }
        }
      }
    });
  }

  async refresh() {
    const { clearHealthCache } = await import('../utils/mockHealthAPI.js');
    clearHealthCache();
    await this.init();
  }

  bindRefreshBtn() {
    document.addEventListener('click', (e) => {
      if (e.target.closest('#refresh-health-btn')) this.refresh();
    });
  }
}
