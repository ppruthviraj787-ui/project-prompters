/**
 * Mood Analytics — Data Aggregation & Longitudinal Analysis
 * Processes session logs from localStorage to compute mood trends,
 * depression risk scores, and activity effectiveness metrics
 */

const LOG_KEY = 'aura_session_logs';
const ACTIVITY_LOG_KEY = 'aura_activity_logs';
const DAILY_MOOD_KEY = 'aura_daily_mood';

// ── Data Retrieval ──────────────────────────────────────────────────────────

export function getSessionLogs() {
  try {
    return JSON.parse(localStorage.getItem(LOG_KEY) || '[]');
  } catch { return []; }
}

export function getActivityLogs() {
  try {
    return JSON.parse(localStorage.getItem(ACTIVITY_LOG_KEY) || '[]');
  } catch { return []; }
}

export function saveActivityLog(entry) {
  const logs = getActivityLogs();
  logs.unshift(entry);
  if (logs.length > 100) logs.length = 100;
  try {
    localStorage.setItem(ACTIVITY_LOG_KEY, JSON.stringify(logs));
  } catch { /* Storage full */ }
}

// ── Date Helpers ────────────────────────────────────────────────────────────

function dayKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getDaysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(0, 0, 0, 0);
  return d;
}

function dayLabel(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', { weekday: 'short' });
}

// ── Daily Aggregation ───────────────────────────────────────────────────────

/**
 * Aggregate session logs into daily summaries
 * @param {number} days Number of days to look back
 * @returns {Array<{date, dayLabel, avgSentiment, dominantEmotion, emotionCounts, sessionCount, riskScore}>}
 */
export function getDailyMoodSummary(days = 7) {
  const logs = getSessionLogs();
  const startDate = getDaysAgo(days);
  const dailyMap = {};

  // Initialize all days
  for (let i = days - 1; i >= 0; i--) {
    const d = getDaysAgo(i);
    const key = dayKey(d);
    dailyMap[key] = {
      date: key,
      dayLabel: dayLabel(d),
      sentiments: [],
      emotions: {},
      fusionScores: [],
      riskScores: [],
      sessionCount: 0
    };
  }

  // Populate from logs
  for (const log of logs) {
    const logDate = new Date(log.timestamp);
    if (logDate < startDate) continue;
    const key = dayKey(logDate);
    if (!dailyMap[key]) continue;

    const entry = dailyMap[key];
    entry.sessionCount++;

    if (typeof log.sentiment_score === 'number') {
      entry.sentiments.push(log.sentiment_score);
    }
    if (log.detected_emotion) {
      entry.emotions[log.detected_emotion] = (entry.emotions[log.detected_emotion] || 0) + 1;
    }
    if (typeof log.fusion_score === 'number') {
      entry.fusionScores.push(log.fusion_score);
    }
    if (typeof log.risk_score === 'number') {
      entry.riskScores.push(log.risk_score);
    }
  }

  // Compute averages
  return Object.values(dailyMap).map(day => {
    const avgSentiment = day.sentiments.length > 0
      ? day.sentiments.reduce((a, b) => a + b, 0) / day.sentiments.length
      : null;

    const avgFusion = day.fusionScores.length > 0
      ? Math.round(day.fusionScores.reduce((a, b) => a + b, 0) / day.fusionScores.length)
      : null;

    const avgRisk = day.riskScores.length > 0
      ? day.riskScores.reduce((a, b) => a + b, 0) / day.riskScores.length
      : null;

    // Dominant emotion for the day
    let dominantEmotion = 'neutral';
    let maxCount = 0;
    for (const [emotion, count] of Object.entries(day.emotions)) {
      if (count > maxCount) {
        maxCount = count;
        dominantEmotion = emotion;
      }
    }

    return {
      date: day.date,
      dayLabel: day.dayLabel,
      avgSentiment: avgSentiment !== null ? parseFloat(avgSentiment.toFixed(3)) : null,
      avgFusion,
      avgRisk: avgRisk !== null ? parseFloat(avgRisk.toFixed(3)) : null,
      dominantEmotion,
      emotionCounts: day.emotions,
      sessionCount: day.sessionCount
    };
  });
}

// ── Emotion Aggregation (for Radar Chart) ───────────────────────────────────

/**
 * Get averaged emotion distribution over N days
 * @param {number} days
 * @returns {Object} e.g. { joy: 0.3, sadness: 0.1, anger: 0.05, ... }
 */
export function getEmotionRadarData(days = 7) {
  const logs = getSessionLogs();
  const startDate = getDaysAgo(days);
  const emotionTotals = {};
  let count = 0;

  for (const log of logs) {
    if (new Date(log.timestamp) < startDate) continue;

    // Use ML emotion scores if available
    if (log.ml_emotions) {
      for (const [emotion, score] of Object.entries(log.ml_emotions)) {
        emotionTotals[emotion] = (emotionTotals[emotion] || 0) + score;
      }
      count++;
    } else if (log.detected_emotion) {
      emotionTotals[log.detected_emotion] = (emotionTotals[log.detected_emotion] || 0) + 1;
      count++;
    }
  }

  if (count === 0) return null;

  const averaged = {};
  for (const [emotion, total] of Object.entries(emotionTotals)) {
    averaged[emotion] = parseFloat((total / count).toFixed(3));
  }
  return averaged;
}

// ── Mood Trend Analysis ─────────────────────────────────────────────────────

/**
 * Calculate the 7-day mood trend slope
 * Negative slope = declining mood, positive = improving
 * @returns {{slope: number, trend: 'improving'|'declining'|'stable', dataPoints: number}}
 */
export function getMoodTrend(days = 7) {
  const daily = getDailyMoodSummary(days);
  const points = daily.filter(d => d.avgSentiment !== null);

  if (points.length < 2) return { slope: 0, trend: 'stable', dataPoints: points.length };

  // Simple linear regression
  const n = points.length;
  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
  points.forEach((p, i) => {
    sumX += i;
    sumY += p.avgSentiment;
    sumXY += i * p.avgSentiment;
    sumX2 += i * i;
  });

  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);

  let trend = 'stable';
  if (slope > 0.03) trend = 'improving';
  else if (slope < -0.03) trend = 'declining';

  return { slope: parseFloat(slope.toFixed(4)), trend, dataPoints: n };
}

// ── Sleep-Mood Correlation ──────────────────────────────────────────────────

/**
 * Compute correlation between sleep hours and next-day mood
 * @returns {{correlation: number, dataPoints: Array, strength: string}}
 */
export function getSleepMoodCorrelation() {
  const logs = getSessionLogs();
  const daily = getDailyMoodSummary(14);

  // Build date → sentiment map
  const sentimentByDate = {};
  for (const day of daily) {
    if (day.avgSentiment !== null) {
      sentimentByDate[day.date] = day.avgSentiment;
    }
  }

  // Build sleep data from health contexts in logs
  const sleepByDate = {};
  for (const log of logs) {
    if (log.health_context?.sleepLast) {
      const key = dayKey(log.timestamp);
      if (!sleepByDate[key]) sleepByDate[key] = [];
      sleepByDate[key].push(log.health_context.sleepLast);
    }
  }

  // Average sleep by date
  const sleepAvg = {};
  for (const [date, sleeps] of Object.entries(sleepByDate)) {
    sleepAvg[date] = sleeps.reduce((a, b) => a + b, 0) / sleeps.length;
  }

  // Pair sleep with next-day mood
  const dataPoints = [];
  const sortedDates = Object.keys(sleepAvg).sort();
  for (let i = 0; i < sortedDates.length - 1; i++) {
    const sleepDate = sortedDates[i];
    const nextDate = sortedDates[i + 1];
    if (sentimentByDate[nextDate] !== undefined) {
      dataPoints.push({
        x: sleepAvg[sleepDate],
        y: sentimentByDate[nextDate]
      });
    }
  }

  if (dataPoints.length < 3) {
    return { correlation: 0, dataPoints, strength: 'insufficient data' };
  }

  // Pearson correlation
  const n = dataPoints.length;
  const avgX = dataPoints.reduce((s, p) => s + p.x, 0) / n;
  const avgY = dataPoints.reduce((s, p) => s + p.y, 0) / n;
  let num = 0, denX = 0, denY = 0;
  for (const p of dataPoints) {
    num += (p.x - avgX) * (p.y - avgY);
    denX += (p.x - avgX) ** 2;
    denY += (p.y - avgY) ** 2;
  }
  const r = (denX * denY) > 0 ? num / Math.sqrt(denX * denY) : 0;

  let strength = 'weak';
  if (Math.abs(r) > 0.7) strength = 'strong';
  else if (Math.abs(r) > 0.4) strength = 'moderate';

  return {
    correlation: parseFloat(r.toFixed(3)),
    dataPoints,
    strength
  };
}

// ── Activity Effectiveness ──────────────────────────────────────────────────

/**
 * Calculate how much each activity improves mood (before vs after)
 * @returns {Array<{activityId, name, avgImprovement, completions, dataPoints}>}
 */
export function getActivityEffectiveness() {
  const logs = getActivityLogs();

  const activityMap = {};
  for (const log of logs) {
    if (!activityMap[log.activity_id]) {
      activityMap[log.activity_id] = {
        activityId: log.activity_id,
        name: log.activity_name || log.activity_id,
        improvements: [],
        completions: 0
      };
    }
    const entry = activityMap[log.activity_id];
    entry.completions++;
    if (typeof log.mood_before === 'number' && typeof log.mood_after === 'number') {
      entry.improvements.push(log.mood_after - log.mood_before);
    }
  }

  return Object.values(activityMap).map(a => ({
    activityId: a.activityId,
    name: a.name,
    avgImprovement: a.improvements.length > 0
      ? parseFloat((a.improvements.reduce((s, v) => s + v, 0) / a.improvements.length).toFixed(2))
      : null,
    completions: a.completions,
    dataPoints: a.improvements.length
  }));
}

// ── Depression Risk Score ───────────────────────────────────────────────────

/**
 * Calculate current depression risk score (0.0 - 1.0)
 * Hybrid: linguistic patterns + behavioral signals + temporal patterns
 */
export function calculateRiskScore(recentText = '', healthData = null) {
  let linguisticScore = 0;
  let behavioralScore = 0;
  let temporalScore = 0;

  // ── Linguistic Signals ──
  const text = recentText.toLowerCase();

  const hopelessnessWords = ['hopeless', 'worthless', 'no point', 'give up', 'nothing matters', 'empty'];
  const withdrawalWords = ['alone', 'nobody', 'don\'t want to see', 'isolate', 'can\'t face'];
  const firstPersonNeg = /\bi (am|feel|am becoming) (so |very )?(sad|empty|numb|broken|lost|tired|exhausted)/i;

  for (const word of hopelessnessWords) {
    if (text.includes(word)) linguisticScore += 0.15;
  }
  for (const word of withdrawalWords) {
    if (text.includes(word)) linguisticScore += 0.1;
  }
  if (firstPersonNeg.test(text)) linguisticScore += 0.2;

  linguisticScore = Math.min(1, linguisticScore);

  // ── Behavioral Signals ──
  if (healthData) {
    if (healthData.sleepLast < 5 || healthData.sleepLast > 10) behavioralScore += 0.3;
    if (healthData.steps < 1000) behavioralScore += 0.25;
    if (healthData.hrCurrent > 95) behavioralScore += 0.15;
  }

  // Declining sentiment over 7 days
  const trend = getMoodTrend(7);
  if (trend.slope < -0.05) behavioralScore += 0.3;
  else if (trend.slope < -0.02) behavioralScore += 0.15;

  behavioralScore = Math.min(1, behavioralScore);

  // ── Temporal Signals ──
  const hour = new Date().getHours();
  if (hour >= 23 || hour < 4) temporalScore += 0.3;

  // Session frequency drop — check days since last meaningful log
  const logs = getSessionLogs();
  if (logs.length >= 2) {
    const latest = new Date(logs[0].timestamp);
    const previous = new Date(logs[1].timestamp);
    const daysBetween = (latest - previous) / (1000 * 60 * 60 * 24);
    if (daysBetween > 7) temporalScore += 0.3;
    else if (daysBetween > 3) temporalScore += 0.15;
  }

  temporalScore = Math.min(1, temporalScore);

  // ── Weighted Combination ──
  const weights = { linguistic: 0.4, behavioral: 0.35, temporal: 0.25 };
  const risk = linguisticScore * weights.linguistic +
               behavioralScore * weights.behavioral +
               temporalScore * weights.temporal;

  return Math.min(1, Math.max(0, parseFloat(risk.toFixed(3))));
}

/**
 * Get risk level label and color from score
 */
export function getRiskLevel(score) {
  if (score >= 0.8) return { level: 'CRITICAL', label: 'Critical', color: '#f25c7b', action: 'Emergency protocols activated' };
  if (score >= 0.6) return { level: 'HIGH', label: 'High', color: '#f9a853', action: 'Recommend professional support' };
  if (score >= 0.3) return { level: 'ELEVATED', label: 'Elevated', color: '#4fa3e8', action: 'Extra check-ins suggested' };
  return { level: 'NORMAL', label: 'Normal', color: '#3de88e', action: 'Continue supportive care' };
}
