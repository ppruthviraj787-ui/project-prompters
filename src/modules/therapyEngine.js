/**
 * Therapy Engine v2 — ML-Powered CBT Response Generator
 * Integrates HuggingFace ML models, facial emotion, voice prosody, and health data
 * Falls back to rule-based patterns when ML is unavailable
 */

import { EventBus } from '../utils/eventBus.js';
import { analyzeText, computeFusionScore } from '../utils/mlAPI.js';
import { calculateRiskScore } from '../utils/moodAnalytics.js';
import { getUserName, getMLEnabled, getPersona, isPrivacyMode } from '../modules/settings.js';

// ── Persona Response Modifiers ─────────────────────────────────────────────
const PERSONA_MODIFIERS = {
  warm: {
    openingPrefix: '',
    closingNote: ' Remember — I\'m here with you, every step of the way. 💙',
    cbtIntro: '💡 Here\'s a gentle reframe to consider:'
  },
  clinical: {
    openingPrefix: 'Based on what you\'ve shared: ',
    closingNote: ' Consider tracking this pattern in your journal for further reflection.',
    cbtIntro: '💡 CBT Cognitive Reframe:'
  },
  motivational: {
    openingPrefix: 'You\'re doing great by talking about this! ',
    closingNote: ' Every conversation like this is a step forward. Keep going! 🚀',
    cbtIntro: '💡 Let\'s flip this thought:'
  }
};

// ── Negative Automatic Thought Patterns (CBT) ──────────────────────────────
const NAT_PATTERNS = {
  catastrophizing: {
    regex: /\b(always|never|worst|terrible|horrible|disaster|ruined|everything\s*is\s*(wrong|bad|falling))\b/i,
    label: 'Catastrophizing',
    reframe: 'It sounds like things feel very intense right now. Is there a possibility that it might not be as permanent or total as it feels in this moment?'
  },
  mindReading: {
    regex: /\b(they\s*think|everyone\s*knows|people\s*(hate|judge|think|laugh)|nobody\s*likes|they\s*hate)\b/i,
    label: 'Mind Reading',
    reframe: 'It\'s hard to know for certain what others are thinking. What actual evidence do you have for that belief?'
  },
  allOrNothing: {
    regex: /\b(complete\s*failure|total\s*(failure|mess)|either|nothing\s*works|can'?t\s*do\s*anything\s*right|I'?m\s*useless)\b/i,
    label: 'All-or-Nothing Thinking',
    reframe: 'Our minds sometimes see things in black and white. What are some small things that did go okay, even if imperfectly?'
  },
  personalization: {
    regex: /\b(my\s*fault|blame\s*myself|I\s*caused|because\s*of\s*me|if\s*only\s*I\s*(had|could|wasn'?t))\b/i,
    label: 'Personalization',
    reframe: 'You\'re carrying a lot of responsibility. Are there other factors outside of you that might have contributed?'
  },
  overgeneralization: {
    regex: /\b(always\s*happens\s*to\s*me|nothing\s*(ever|good)|life\s*is\s*(cruel|unfair|broken)|I\s*always\s*(fail|mess\s*up))\b/i,
    label: 'Overgeneralization',
    reframe: 'When we\'re distressed, our mind can draw broad conclusions from single events. What would you tell a close friend in this same situation?'
  }
};

// ── Emotion → Therapeutic Tone mapping ────────────────────────────────────
const EMOTION_TONES = {
  sad:      { prefix: 'I can sense some heaviness in what you\'re sharing.', activity: 'Module A — Mindfulness' },
  sadness:  { prefix: 'I can sense some heaviness in what you\'re sharing.', activity: 'Module A — Mindfulness' },
  fearful:  { prefix: 'It sounds like there\'s some anxiety or fear here.', activity: 'Module A — Mindfulness' },
  fear:     { prefix: 'It sounds like there\'s some anxiety or fear here.', activity: 'Module A — Mindfulness' },
  angry:    { prefix: 'I can feel there\'s frustration or anger in what you\'re saying.', activity: 'Module B — Movement' },
  anger:    { prefix: 'I can feel there\'s frustration or anger in what you\'re saying.', activity: 'Module B — Movement' },
  disgusted:{ prefix: 'It sounds like something is really bothering you deeply.', activity: null },
  disgust:  { prefix: 'It sounds like something is really bothering you deeply.', activity: null },
  surprised:{ prefix: 'It sounds like something unexpected happened.', activity: null },
  surprise: { prefix: 'It sounds like something unexpected happened.', activity: null },
  happy:    { prefix: 'I\'m glad to hear some brightness in your message.', activity: null },
  joy:      { prefix: 'I\'m glad to hear some positive energy!', activity: null },
  neutral:  { prefix: '', activity: null }
};

// ── Response Templates ─────────────────────────────────────────────────────
const OPENING_RESPONSES = [
  (name) => `Thank you for sharing that with me, ${name}. I'm listening fully.`,
  () => `I hear you. That sounds really difficult to carry.`,
  () => `It takes courage to express what you're feeling. I'm here with you.`,
  () => `Thank you for trusting me with this. Let's work through it together.`,
  () => `I'm glad you reached out. You don't have to face this alone.`
];

const GREETING_PATTERNS = /\b(hi|hello|hey|namaste|kem\s*cho|kasa\s*aahes|how\s*are\s*you)\b/i;
const GREETING_RESPONSES = [
  () => `Namaste 🙏 I'm Aura, your mental health companion. How are you feeling today? You can speak freely — I'm here to listen without judgment.`,
  () => `Hello! I'm so glad you're here. How has your day been treating you emotionally?`,
  () => `Hey! I'm Aura. Whether you're feeling great or just surviving the day — I'd love to hear how you're doing.`
];

const WELLNESS_CHECK = /\b(fine|okay|ok|alright|good|barik|thik\s*ahe)\b/i;

// ── Fallback Sentiment Score ──────────────────────────────────────────────
function computeSentimentScore(text, emotion) {
  const negativeWords = /\b(sad|depressed|anxious|stressed|worried|hopeless|tired|exhausted|angry|hurt|fear|terrible|bad|worst)\b/gi;
  const positiveWords = /\b(happy|good|great|better|excited|grateful|love|joy|peace|calm|relieved|hopeful)\b/gi;

  let score = 0;
  const negMatches = (text.match(negativeWords) || []).length;
  const posMatches = (text.match(positiveWords) || []).length;

  score += posMatches * 0.25;
  score -= negMatches * 0.25;

  // Incorporate facial emotion
  const emotionScores = { happy: 0.5, joy: 0.5, neutral: 0, sad: -0.5, sadness: -0.5, fearful: -0.6, fear: -0.6, angry: -0.4, anger: -0.4, disgusted: -0.3, disgust: -0.3, surprised: 0.1, surprise: 0.1 };
  score += (emotionScores[emotion] || 0) * 0.3;

  return Math.max(-1, Math.min(1, score));
}

// ── Main Therapy Engine ────────────────────────────────────────────────────
export class TherapyEngine {
  constructor() {
    this.userName = getUserName();
    this.messageCount = 0;
    this.lastHealthData = null;
    this.lastEmotion = 'neutral';
    this.lastProsody = null;
    this.sessionContext = [];
    this.mlAvailable = false;
    this.phq9Prompted = false;
    this.natThemeHistory = []; // multi-turn CBT tracking

    // Keep up with health data
    EventBus.on('health:data', (data) => { this.lastHealthData = data; });
    EventBus.on('face:emotion', (data) => { this.lastEmotion = data.dominant; });
    EventBus.on('voice:prosody', (data) => { this.lastProsody = data; });
  }

  /**
   * Generate a therapeutic response for the given user message
   * Now async to support ML API calls
   * @param {string} userText
   * @returns {Promise<{ text: string, cbtReframe: string|null, suggestedActivity: string|null, sentimentScore: number, fusionScore: number, riskScore: number, mlEmotions: object|null, quickReplies: string[] }>}
   */
  async respond(userText) {
    this.messageCount++;
    this.userName = getUserName();
    const text = userText.trim();
    const emotion = this.lastEmotion;
    const prosody = this.lastProsody;

    // Track context
    this.sessionContext.push({ role: 'user', text, emotion, ts: Date.now() });
    if (this.sessionContext.length > 10) this.sessionContext.shift();

    // ── ML Analysis (if enabled) ──
    let mlEmotion = null;
    let mlSentiment = null;
    let mlEmotions = null;

    if (getMLEnabled()) {
      try {
        const mlResult = await analyzeText(text);
        this.mlAvailable = mlResult.mlAvailable;
        if (mlResult.emotion) {
          mlEmotion = mlResult.emotion.dominant;
          mlEmotions = mlResult.emotion.emotions;
        }
        if (mlResult.sentiment) {
          mlSentiment = mlResult.sentiment;
        }
      } catch {
        this.mlAvailable = false;
      }
    }

    // Use ML emotion if available, otherwise fall back to face/rule-based
    const effectiveEmotion = mlEmotion || emotion;

    // ── Greeting ──
    if (GREETING_PATTERNS.test(text) && this.messageCount <= 2) {
      const sentiment = mlSentiment?.score ?? computeSentimentScore(text, effectiveEmotion);
      const fusionScore = computeFusionScore({
        textSentiment: sentiment,
        faceEmotion: emotion,
        voiceTone: prosody?.tone || 'Neutral',
        healthData: this.lastHealthData
      });

      return this._buildResponse(
        GREETING_RESPONSES[Math.floor(Math.random() * GREETING_RESPONSES.length)](),
        null, null, sentiment, fusionScore, 0, mlEmotions,
        ['I\'m feeling anxious', 'I\'m stressed about work', 'I feel low today', 'Just want to talk']
      );
    }

    // ── "I'm fine" conflict detection ──
    const sayingFine = WELLNESS_CHECK.test(text);
    const faceShowsDistress = ['sad', 'fearful', 'angry', 'sadness', 'fear', 'anger'].includes(emotion);
    const mlShowsDistress = mlEmotion && ['sadness', 'fear', 'anger', 'disgust'].includes(mlEmotion);

    if (sayingFine && (faceShowsDistress || mlShowsDistress)) {
      const sentiment = mlSentiment?.score ?? -0.1;
      const fusionScore = computeFusionScore({
        textSentiment: sentiment,
        faceEmotion: emotion,
        voiceTone: prosody?.tone || 'Neutral',
        healthData: this.lastHealthData
      });

      return this._buildResponse(
        `I'm glad you said that — and I want to make sure I understand. ${mlShowsDistress ? 'My analysis suggests' : 'Your expression suggests'} there might be a bit more going on beneath the surface. It's completely okay if you'd rather not share yet. But if there is something weighing on you, I'm here whenever you're ready. 💙`,
        null,
        EMOTION_TONES[effectiveEmotion]?.activity || null,
        sentiment, fusionScore, 0, mlEmotions,
        ['Actually, I\'m not okay', 'It\'s just stress', 'Let me tell you more', 'Tell me an activity']
      );
    }

    // ── Prosody Signal ──
    let prosodyNote = '';
    if (prosody && prosody.fillerCount >= 4) {
      prosodyNote = ` I also noticed some pauses in how you were speaking — that sometimes happens when we feel overwhelmed or are carrying a lot of thoughts.`;
    }

    // ── CBT Pattern Detection ──
    let cbtReframe = null;
    let detectedNAT = null;
    for (const [key, pattern] of Object.entries(NAT_PATTERNS)) {
      if (pattern.regex.test(text)) {
        detectedNAT = pattern;
        cbtReframe = pattern.reframe;
        EventBus.emit('cbt:nat-detected', { type: key, label: pattern.label });
        break;
      }
    }

    // ── Emotional prefix ──
    const emotionTone = EMOTION_TONES[effectiveEmotion] || EMOTION_TONES.neutral;
    const prefix = emotionTone.prefix;

    // ── ML Enhancement ──
    let mlNote = '';
    if (mlSentiment && mlSentiment.label === 'negative' && mlSentiment.scores?.negative > 0.7) {
      mlNote = ` I can sense significant emotional weight in what you're sharing.`;
    } else if (mlEmotion && mlEmotion === 'joy' && (!faceShowsDistress)) {
      mlNote = ` There's a warmth in what you're expressing — that's lovely to see.`;
    }

    // ── Health context ──
    let healthNote = '';
    if (this.lastHealthData) {
      const { hrCurrent, steps, sleepLast } = this.lastHealthData;
      if (hrCurrent > 90) healthNote = ` I can see from your health data that your heart rate is a bit elevated (${hrCurrent} bpm) — that can amplify feelings of anxiety. Let's try to slow things down a little.`;
      else if (steps < 1000 && new Date().getHours() > 14) healthNote = ` Also, I notice you've had low activity today. Sometimes gentle movement really helps lift our mood.`;
      else if (sleepLast < 6) healthNote = ` It may be worth knowing that you got about ${sleepLast}h of sleep — insufficient sleep can make emotions feel much harder to manage.`;
    }

    // ── Activity recommendation ──
    let suggestedActivity = emotionTone.activity;
    if (!suggestedActivity && this.lastHealthData) {
      if (this.lastHealthData.steps < 2000) suggestedActivity = 'Module B — Movement';
      if (new Date().getHours() >= 22) suggestedActivity = 'Module C — Sleep Hygiene';
    }

    // ── Compute scores ──
    const sentiment = mlSentiment?.score ?? computeSentimentScore(text, effectiveEmotion);
    const fusionScore = computeFusionScore({
      textSentiment: sentiment,
      faceEmotion: emotion,
      voiceTone: prosody?.tone || 'Neutral',
      healthData: this.lastHealthData
    });
    const riskScore = calculateRiskScore(text, this.lastHealthData);

    // ── Persona ──
    const persona = getPersona();
    const mod = PERSONA_MODIFIERS[persona] || PERSONA_MODIFIERS.warm;

    // ── Multi-turn CBT theme tracking ──
    if (detectedNAT) {
      this.natThemeHistory.push(detectedNAT.label);
      if (this.natThemeHistory.length > 10) this.natThemeHistory.shift();
    }
    const repeatedTheme = this.natThemeHistory.length >= 3 &&
      this.natThemeHistory.slice(-3).every(t => t === this.natThemeHistory[this.natThemeHistory.length - 1]);
    if (repeatedTheme && cbtReframe) {
      cbtReframe = `I've noticed this "${this.natThemeHistory[this.natThemeHistory.length-1]}" pattern coming up a few times. ${cbtReframe} It may be worth exploring this deeper — consider writing about it in your journal.`;
    }

    // ── PHQ-9 Lite trigger (after 8 messages, once per session) ──
    let phq9Nudge = '';
    if (this.messageCount === 8 && !this.phq9Prompted) {
      this.phq9Prompted = true;
      phq9Nudge = `\n\n**Quick Wellbeing Check-In** 📋\nWe've been talking for a bit — would you like to take a 2-minute mood check? It helps me understand you better.`;
    }

    // ── Build response ──
    const opening = OPENING_RESPONSES[this.messageCount % OPENING_RESPONSES.length](this.userName);
    const acknowledgment = this._buildAcknowledgment(text, effectiveEmotion);

    let responseText = '';
    if (mod.openingPrefix && this.messageCount > 1) responseText += mod.openingPrefix;
    if (prefix) responseText += prefix + ' ';
    if (this.messageCount === 1) responseText += opening + ' ';
    responseText += acknowledgment;
    responseText += mlNote;
    responseText += prosodyNote;
    responseText += healthNote;
    responseText += mod.closingNote;
    responseText += phq9Nudge;

    if (suggestedActivity) {
      responseText += `\n\n🌱 *Suggested:* ${suggestedActivity} — might help right now.`;
    }

    const quickReplies = this._generateQuickReplies(text, effectiveEmotion, detectedNAT);
    if (phq9Nudge) quickReplies.unshift('Yes, let\'s do the check-in');

    // Emit log event — skip if privacy mode
    if (!isPrivacyMode()) {
      EventBus.emit('log:create', {
        sentimentScore: sentiment,
        detectedEmotion: effectiveEmotion,
        recommendedActivity: suggestedActivity,
        safetyStatus: 'OK',
        voiceProsody: prosody,
        fusionScore,
        riskScore,
        mlEmotions,
        mlAvailable: this.mlAvailable,
        healthContext: this.lastHealthData ? {
          steps: this.lastHealthData.steps,
          sleepLast: this.lastHealthData.sleepLast,
          hrCurrent: this.lastHealthData.hrCurrent
        } : null
      });
    }

    return this._buildResponse(responseText, cbtReframe, suggestedActivity, sentiment, fusionScore, riskScore, mlEmotions, quickReplies);
  }

  _buildAcknowledgment(text, emotion) {
    const templates = {
      sad: [
        "What you're going through sounds really painful. Grief and sadness are valid — you don't need to push them away.",
        "I want you to know that it's okay to feel sad. Your feelings are real and they matter.",
        "That must weigh so heavily on you. Thank you for trusting me with this."
      ],
      sadness: [
        "What you're going through sounds really painful. Grief and sadness are valid — you don't need to push them away.",
        "I want you to know that it's okay to feel sad. Your feelings are real and they matter.",
        "That must weigh so heavily on you. Thank you for trusting me with this."
      ],
      fearful: [
        "Anxiety can feel like a storm that never ends. But storms do pass — let's ride this one together.",
        "It's completely understandable to feel scared. Let's take this one breath at a time.",
        "Feeling anxious is exhausting. You're doing well just by showing up and talking about it."
      ],
      fear: [
        "Anxiety can feel like a storm that never ends. But storms do pass — let's ride this one together.",
        "It's completely understandable to feel scared. Let's take this one breath at a time.",
        "Feeling anxious is exhausting. You're doing well just by showing up and talking about it."
      ],
      angry: [
        "Your frustration is completely valid. Something or someone has really gotten under your skin.",
        "Anger often signals that something important to us has been violated. What's the core of this for you?",
        "It makes sense to feel angry about that. Let's explore what's underneath it."
      ],
      anger: [
        "Your frustration is completely valid. Something or someone has really gotten under your skin.",
        "Anger often signals that something important to us has been violated. What's the core of this for you?",
        "It makes sense to feel angry about that. Let's explore what's underneath it."
      ],
      happy: [
        "That's wonderful to hear! What's contributed to this feeling?",
        "I love hearing that! It's important to recognize what's working well for us.",
        "That's so good! Savoring positive moments is a great mindfulness practice."
      ],
      joy: [
        "That's wonderful to hear! What's contributed to this feeling?",
        "I love hearing that! It's important to recognize what's working well for us.",
        "That brings a smile — what made today special?"
      ]
    };

    const arr = templates[emotion] || [
      "Tell me more about what you're experiencing — I want to understand fully.",
      "I'm here and listening. What's been going on for you?",
      "I appreciate you sharing this with me. Let's explore it together."
    ];

    return arr[Math.floor(Math.random() * arr.length)];
  }

  _generateQuickReplies(text, emotion, nat) {
    const base = ['Tell me more', 'Try a breathing exercise', 'I feel better now'];
    if (nat) base.unshift('Help me reframe this thought');
    if (['sad', 'sadness', 'fearful', 'fear'].includes(emotion)) base.push('Start grounding exercise');
    return base.slice(0, 4);
  }

  _buildResponse(text, cbtReframe, suggestedActivity, sentimentScore, fusionScore = 0, riskScore = 0, mlEmotions = null, quickReplies = []) {
    return { text, cbtReframe, suggestedActivity, sentimentScore, fusionScore, riskScore, mlEmotions, quickReplies };
  }
}
