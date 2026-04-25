/**
 * Safety Module
 * Detects self-harm / severe distress keywords and triggers emergency protocol
 */

import { EventBus } from '../utils/eventBus.js';

// Keyword sets for emergency detection
const CRITICAL_PATTERNS = [
  // English
  /\b(kill\s*myself|end\s*my\s*life|want\s*to\s*die|suicide|suicidal|self.?harm|hurt\s*myself|no\s*reason\s*to\s*live|can'?t\s*go\s*on|life\s*is\s*worthless)\b/i,
  // Hindi transliteration
  /\b(marna\s*chahta|zindagi\s*khatam|khatam\s*kar|jina\s*nahi)\b/i,
  // Marathi transliteration
  /\b(aayushya\s*sampav|mela\s*pahije|jagu\s*nako)\b/i,
];

const HIGH_DISTRESS_PATTERNS = [
  /\b(hopeless|worthless|alone|nobody\s*cares|give\s*up|can'?t\s*take\s*it|overwhelmed|breaking\s*down|falling\s*apart)\b/i,
  /\b(tension\s*aahe|manatlya\s*manat|khup\s*tras|zhop\s*nahi)\b/i,
];

export class SafetyModule {
  constructor() {
    this.emergencyOverlay = document.getElementById('emergency-overlay');
    this.closeBtn = document.getElementById('emergency-close-btn');
    this.init();
  }

  init() {
    this.closeBtn?.addEventListener('click', () => this.dismiss());
    // Close on escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !this.emergencyOverlay?.classList.contains('hidden')) {
        this.dismiss();
      }
    });
  }

  /**
   * Analyze text for safety signals
   * @param {string} text
   * @returns {{ level: 'SAFE'|'DISTRESS'|'CRITICAL', triggered: boolean }}
   */
  analyze(text) {
    if (!text) return { level: 'SAFE', triggered: false };

    for (const pattern of CRITICAL_PATTERNS) {
      if (pattern.test(text)) {
        this.triggerEmergency();
        return { level: 'CRITICAL', triggered: true };
      }
    }

    for (const pattern of HIGH_DISTRESS_PATTERNS) {
      if (pattern.test(text)) {
        EventBus.emit('safety:high-distress', { text });
        return { level: 'DISTRESS', triggered: true };
      }
    }

    return { level: 'SAFE', triggered: false };
  }

  triggerEmergency() {
    this.emergencyOverlay?.classList.remove('hidden');
    EventBus.emit('safety:critical', {});
    // Log the event
    EventBus.emit('log:create', {
      sentimentScore: -1.0,
      detectedEmotion: 'crisis',
      recommendedActivity: 'emergency_protocol',
      safetyStatus: 'CRITICAL'
    });
  }

  dismiss() {
    this.emergencyOverlay?.classList.add('hidden');
  }
}
