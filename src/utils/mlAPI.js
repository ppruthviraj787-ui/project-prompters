/**
 * ML API — HuggingFace Inference API Integration
 * Provides real ML-powered emotion and sentiment analysis
 * Falls back to rule-based analysis when API is unavailable
 */

const MODELS = {
  emotion: 'j-hartmann/emotion-english-distilroberta-base',
  sentiment: 'cardiffnlp/twitter-roberta-base-sentiment-latest'
};

const API_BASE = 'https://api-inference.huggingface.co/models';

// Simple in-memory cache
const cache = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes
const MAX_CACHE = 200;

// Rate limiting
let requestCount = 0;
let lastReset = Date.now();
const RATE_LIMIT = 50; // per minute
const RATE_WINDOW = 60 * 1000;

function getApiKey() {
  // Try env variable first (Vite injects these), then localStorage
  const envKey = import.meta.env?.VITE_HF_API_KEY;
  if (envKey) return envKey;
  return localStorage.getItem('aura_hf_api_key') || null;
}

function checkRateLimit() {
  const now = Date.now();
  if (now - lastReset > RATE_WINDOW) {
    requestCount = 0;
    lastReset = now;
  }
  if (requestCount >= RATE_LIMIT) return false;
  requestCount++;
  return true;
}

function getCacheKey(model, text) {
  return `${model}:${text.toLowerCase().trim().slice(0, 200)}`;
}

function getFromCache(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

function setCache(key, data) {
  if (cache.size >= MAX_CACHE) {
    // Remove oldest entry
    const oldest = cache.keys().next().value;
    cache.delete(oldest);
  }
  cache.set(key, { data, ts: Date.now() });
}

/**
 * Query a HuggingFace model
 * @param {string} modelId
 * @param {string} text
 * @returns {Promise<Array|null>}
 */
async function queryModel(modelId, text) {
  const apiKey = getApiKey();
  if (!apiKey) return null;
  if (!checkRateLimit()) {
    console.warn('ML API: Rate limit reached');
    return null;
  }

  const cacheKey = getCacheKey(modelId, text);
  const cached = getFromCache(cacheKey);
  if (cached) return cached;

  try {
    const response = await fetch(`${API_BASE}/${modelId}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ inputs: text }),
      signal: AbortSignal.timeout(8000)
    });

    if (!response.ok) {
      if (response.status === 503) {
        // Model loading — retry after delay
        console.info('ML API: Model loading, will retry...');
        return null;
      }
      console.warn(`ML API: ${response.status} ${response.statusText}`);
      return null;
    }

    const data = await response.json();
    setCache(cacheKey, data);
    return data;
  } catch (e) {
    if (e.name === 'TimeoutError') {
      console.warn('ML API: Request timed out');
    } else {
      console.warn('ML API error:', e.message);
    }
    return null;
  }
}

/**
 * Analyze text emotion using ML model
 * Returns 7 emotion scores: anger, disgust, fear, joy, neutral, sadness, surprise
 * @param {string} text
 * @returns {Promise<{emotions: Object, dominant: string, confidence: number}|null>}
 */
export async function analyzeEmotion(text) {
  if (!text || text.length < 3) return null;

  const result = await queryModel(MODELS.emotion, text);
  if (!result || !Array.isArray(result) || !result[0]) return null;

  const scores = {};
  let dominant = 'neutral';
  let maxScore = 0;

  const emotionList = Array.isArray(result[0]) ? result[0] : result;
  for (const item of emotionList) {
    const label = item.label.toLowerCase();
    scores[label] = item.score;
    if (item.score > maxScore) {
      maxScore = item.score;
      dominant = label;
    }
  }

  return { emotions: scores, dominant, confidence: maxScore };
}

/**
 * Analyze text sentiment using ML model
 * Returns positive/neutral/negative with scores
 * @param {string} text
 * @returns {Promise<{label: string, score: number, scores: Object}|null>}
 */
export async function analyzeSentiment(text) {
  if (!text || text.length < 3) return null;

  const result = await queryModel(MODELS.sentiment, text);
  if (!result || !Array.isArray(result) || !result[0]) return null;

  const scores = {};
  let dominant = 'neutral';
  let maxScore = 0;

  const sentimentList = Array.isArray(result[0]) ? result[0] : result;
  for (const item of sentimentList) {
    const label = item.label.toLowerCase();
    scores[label] = item.score;
    if (item.score > maxScore) {
      maxScore = item.score;
      dominant = label;
    }
  }

  // Convert to -1 to 1 scale
  const sentimentScore = (scores.positive || 0) - (scores.negative || 0);

  return { label: dominant, score: sentimentScore, scores };
}

/**
 * Full multimodal analysis — combines emotion + sentiment
 * @param {string} text
 * @returns {Promise<{emotion: Object|null, sentiment: Object|null, mlAvailable: boolean}>}
 */
export async function analyzeText(text) {
  const [emotion, sentiment] = await Promise.all([
    analyzeEmotion(text),
    analyzeSentiment(text)
  ]);

  return {
    emotion,
    sentiment,
    mlAvailable: emotion !== null || sentiment !== null
  };
}

/**
 * Check if ML API is configured and reachable
 * @returns {Promise<{available: boolean, reason: string}>}
 */
export async function checkMLStatus() {
  const apiKey = getApiKey();
  if (!apiKey) return { available: false, reason: 'No API key configured' };

  try {
    const response = await fetch(`${API_BASE}/${MODELS.emotion}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ inputs: 'test' }),
      signal: AbortSignal.timeout(5000)
    });

    if (response.ok) return { available: true, reason: 'Connected' };
    if (response.status === 503) return { available: false, reason: 'Model loading (try again in ~20s)' };
    if (response.status === 401) return { available: false, reason: 'Invalid API key' };
    return { available: false, reason: `HTTP ${response.status}` };
  } catch {
    return { available: false, reason: 'Network error' };
  }
}

/**
 * Compute multimodal fusion score (0-100)
 * Combines text sentiment, facial emotion, voice prosody, and health vitals
 */
export function computeFusionScore({ textSentiment = 0, faceEmotion = 'neutral', voiceTone = 'Neutral', healthData = null }) {
  // Text sentiment: -1 to 1 → 0 to 50 contribution
  const textScore = (textSentiment + 1) * 25; // 0-50

  // Face emotion scoring
  const faceScores = {
    happy: 45, surprised: 35, neutral: 25,
    sad: 10, fearful: 8, angry: 12, disgusted: 10
  };
  const faceScore = faceScores[faceEmotion] || 25; // 0-45

  // Voice prosody scoring
  const voiceScores = { 'Calm': 30, 'Moderate': 20, 'Neutral': 22, 'Elevated': 10 };
  const voiceScore = voiceScores[voiceTone] || 22; // 0-30

  // Health data scoring
  let healthScore = 25; // default if no data
  if (healthData) {
    healthScore = 0;
    if (healthData.sleepLast >= 7) healthScore += 12;
    else if (healthData.sleepLast >= 5.5) healthScore += 7;
    if (healthData.steps >= 5000) healthScore += 8;
    else if (healthData.steps >= 2000) healthScore += 4;
    if (healthData.hrCurrent && healthData.hrCurrent < 85) healthScore += 5;
    else if (healthData.hrCurrent && healthData.hrCurrent < 95) healthScore += 2;
  }

  // Weighted combination
  const weights = { text: 0.35, face: 0.25, voice: 0.15, health: 0.25 };
  const maxScores = { text: 50, face: 45, voice: 30, health: 25 };

  const normalized = {
    text: (textScore / maxScores.text) * 100,
    face: (faceScore / maxScores.face) * 100,
    voice: (voiceScore / maxScores.voice) * 100,
    health: (healthScore / maxScores.health) * 100
  };

  const fusion = Math.round(
    normalized.text * weights.text +
    normalized.face * weights.face +
    normalized.voice * weights.voice +
    normalized.health * weights.health
  );

  return Math.max(0, Math.min(100, fusion));
}
