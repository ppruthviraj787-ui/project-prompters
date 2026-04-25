/**
 * JSON Logger v2
 * Enhanced session logs with ML emotion scores, fusion scores, and risk scores
 * Persists in localStorage with daily aggregation support
 */

const STORAGE_KEY = 'aura_session_logs';

export class JSONLogger {
  constructor() {
    this.logs = this._load();
  }

  _load() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  }

  _save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.logs));
    } catch (e) {
      console.warn('Could not persist logs:', e);
    }
  }

  /**
   * Create and store a log entry
   * @param {object} params
   */
  log({
    sentimentScore = 0,
    detectedEmotion = 'neutral',
    recommendedActivity = null,
    safetyStatus = 'OK',
    voiceProsody = null,
    healthContext = null,
    fusionScore = null,
    riskScore = null,
    mlEmotions = null,
    mlAvailable = false
  }) {
    const entry = {
      user_id: 'current',
      timestamp: new Date().toISOString(),
      sentiment_score: parseFloat(sentimentScore.toFixed(3)),
      detected_emotion: detectedEmotion,
      recommended_activity: recommendedActivity,
      voice_prosody: voiceProsody,
      health_context: healthContext,
      safety_status: safetyStatus,
      fusion_score: fusionScore,
      risk_score: typeof riskScore === 'number' ? parseFloat(riskScore.toFixed(3)) : null,
      ml_emotions: mlEmotions,
      ml_available: mlAvailable,
      db_update_required: true
    };

    this.logs.unshift(entry); // newest first
    if (this.logs.length > 100) this.logs = this.logs.slice(0, 100); // cap at 100
    this._save();
    return entry;
  }

  getLogs() {
    return this.logs;
  }

  exportJSON() {
    return JSON.stringify({ session_logs: this.logs }, null, 2);
  }

  clear() {
    this.logs = [];
    this._save();
  }

  renderEntry(entry) {
    const isCritical = entry.safety_status === 'CRITICAL';
    const hasML = entry.ml_available;

    const formatValue = (key, val) => {
      if (val === null || val === undefined) return `<span class="json-bool">null</span>`;
      if (typeof val === 'string') return `<span class="json-str">"${val}"</span>`;
      if (typeof val === 'number') return `<span class="json-num">${val}</span>`;
      if (typeof val === 'boolean') return `<span class="json-bool">${val}</span>`;
      if (typeof val === 'object') return `<span class="json-str">${JSON.stringify(val)}</span>`;
      return val;
    };

    const lines = Object.entries(entry)
      .filter(([k]) => k !== 'timestamp')
      .map(([k, v]) => `  <span class="json-key">"${k}"</span>: ${formatValue(k, v)}`)
      .join(',\n');

    const fusionBadge = typeof entry.fusion_score === 'number'
      ? `<span class="log-fusion-badge">🧠 ${entry.fusion_score}</span>` : '';
    const riskBadge = typeof entry.risk_score === 'number' && entry.risk_score > 0.3
      ? `<span class="log-risk-badge" style="background:rgba(249,168,83,0.15);color:var(--accent-warm)">🛡️ ${(entry.risk_score * 100).toFixed(0)}%</span>` : '';
    const mlBadge = hasML ? `<span class="log-ml-badge">🤖 ML</span>` : '';

    return `
      <div class="log-entry ${isCritical ? 'critical' : ''}">
        <div class="log-header">
          <span class="log-timestamp">${new Date(entry.timestamp).toLocaleString('en-IN')}</span>
          <div class="log-badges-row">
            ${fusionBadge}
            ${riskBadge}
            ${mlBadge}
            <span class="log-safety-badge ${isCritical ? 'critical' : 'ok'}">${entry.safety_status}</span>
          </div>
        </div>
        <pre class="log-json">{\n${lines}\n}</pre>
      </div>
    `;
  }
}
