/**
 * Face Detection Module
 * Uses face-api.js for real-time facial emotion detection via webcam
 */

import { EventBus } from '../utils/eventBus.js';

const EMOTION_EMOJIS = {
  happy:    { emoji: '😊', color: '#f9a853', label: 'Happy' },
  sad:      { emoji: '😢', color: '#4fa3e8', label: 'Sad' },
  angry:    { emoji: '😠', color: '#f25c7b', label: 'Angry' },
  fearful:  { emoji: '😰', color: '#b39ddb', label: 'Anxious' },
  disgusted:{ emoji: '😒', color: '#81c784', label: 'Disgusted' },
  surprised:{ emoji: '😲', color: '#fff176', label: 'Surprised' },
  neutral:  { emoji: '😐', color: '#90a4ae', label: 'Calm' }
};

export class FaceDetection {
  constructor() {
    this.video = document.getElementById('webcam-video');
    this.canvas = document.getElementById('webcam-canvas');
    this.camOffline = document.getElementById('cam-offline');
    this.emotionBadgesEl = document.getElementById('emotion-badges');
    this.emotionBarsEl = document.getElementById('emotion-bars');
    this.dominantLabel = document.getElementById('dominant-emotion-label');
    this.camToggleBtn = document.getElementById('cam-toggle-btn');
    this.camBtnChat = document.getElementById('cam-btn');
    this.camStatusBadge = document.getElementById('cam-status-badge');

    this.isRunning = false;
    this.stream = null;
    this.detectionLoop = null;
    this.modelsLoaded = false;
    this.lastEmotion = { dominant: 'neutral', scores: {} };

    this._bindUI();
  }

  _bindUI() {
    this.camToggleBtn?.addEventListener('click', () => this.toggle());
    this.camBtnChat?.addEventListener('click', () => this.toggle());
  }

  async loadModels() {
    if (this.modelsLoaded) return true;
    try {
      const MODEL_URL = 'https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@0.22.2/weights';
      // Check if face-api is loaded
      if (typeof faceapi === 'undefined') {
        console.warn('face-api.js not yet loaded');
        return false;
      }
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
        faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL)
      ]);
      this.modelsLoaded = true;
      return true;
    } catch (e) {
      console.warn('face-api models failed to load:', e);
      return false;
    }
  }

  async start() {
    if (this.isRunning) return;
    try {
      const loaded = await this.loadModels();
      if (!loaded) {
        EventBus.emit('toast', { type: 'warning', message: 'Face detection models unavailable. Using text & voice only.' });
        return;
      }

      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 240, facingMode: 'user' },
        audio: false
      });

      this.video.srcObject = this.stream;
      await new Promise(resolve => { this.video.onloadedmetadata = resolve; });
      this.video.play();

      this.camOffline?.classList.add('hidden');
      this.isRunning = true;
      this._updateCamUI(true);

      // Sync canvas size
      this.canvas.width = this.video.videoWidth;
      this.canvas.height = this.video.videoHeight;

      this._runDetectionLoop();
      EventBus.emit('toast', { type: 'success', message: '📷 Camera active — reading your expression.' });
    } catch (e) {
      console.warn('Camera access denied:', e);
      EventBus.emit('toast', { type: 'warning', message: '📷 Camera permission denied. Enable it in browser settings.' });
    }
  }

  stop() {
    if (!this.isRunning) return;
    if (this.detectionLoop) clearInterval(this.detectionLoop);
    this.stream?.getTracks().forEach(t => t.stop());
    this.stream = null;
    this.video.srcObject = null;
    this.isRunning = false;
    this.camOffline?.classList.remove('hidden');
    this._updateCamUI(false);
    EventBus.emit('toast', { type: 'info', message: '📷 Camera stopped.' });
  }

  toggle() {
    this.isRunning ? this.stop() : this.start();
  }

  _updateCamUI(active) {
    // Status badge in chat panel
    if (this.camStatusBadge) {
      this.camStatusBadge.classList.toggle('active', active);
      this.camStatusBadge.innerHTML = active
        ? `<i data-lucide="camera"></i><span>Cam On</span>`
        : `<i data-lucide="camera-off"></i><span>Cam Off</span>`;
    }
    // Re-render Lucide icons
    if (typeof lucide !== 'undefined') lucide.createIcons();
  }

  async _runDetectionLoop() {
    const detect = async () => {
      if (!this.isRunning || this.video.paused) return;
      try {
        const detection = await faceapi
          .detectSingleFace(this.video, new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.4 }))
          .withFaceExpressions();

        if (detection) {
          this._processDetection(detection);
        }
      } catch (e) { /* silent */ }
    };

    this.detectionLoop = setInterval(detect, 700);
  }

  _processDetection(detection) {
    const expressions = detection.expressions;
    const scores = {};
    let dominant = 'neutral';
    let maxScore = 0;

    for (const [emotion, score] of Object.entries(expressions)) {
      scores[emotion] = score;
      if (score > maxScore) { maxScore = score; dominant = emotion; }
    }

    this.lastEmotion = { dominant, scores };
    EventBus.emit('face:emotion', { dominant, scores, confidence: maxScore });

    this._renderEmotionUI(dominant, scores);
    this._drawFaceBox(detection);
  }

  _renderEmotionUI(dominant, scores) {
    const info = EMOTION_EMOJIS[dominant] || EMOTION_EMOJIS.neutral;

    // Update badge
    const badge = document.getElementById('badge-dominant');
    if (badge) {
      badge.querySelector('.badge-emoji').textContent = info.emoji;
      badge.querySelector('.badge-label').textContent = info.label;
      badge.style.borderColor = info.color + '55';
      badge.style.color = info.color;
    }

    // Update dominant label
    if (this.dominantLabel) this.dominantLabel.textContent = info.label;

    // Render bars for top emotions
    const sorted = Object.entries(scores)
      .filter(([, v]) => v > 0.02)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5);

    if (this.emotionBarsEl) {
      this.emotionBarsEl.innerHTML = sorted.map(([emotion, score]) => {
        const ei = EMOTION_EMOJIS[emotion] || { color: '#90a4ae', label: emotion };
        const pct = Math.round(score * 100);
        return `
          <div class="emotion-bar-row">
            <span class="bar-label">${ei.label || emotion}</span>
            <div class="bar-track">
              <div class="bar-fill" style="width:${pct}%;background:${ei.color}80"></div>
            </div>
            <span class="bar-pct">${pct}%</span>
          </div>
        `;
      }).join('');
    }
  }

  _drawFaceBox(detection) {
    const ctx = this.canvas.getContext('2d');
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    const box = detection.detection.box;
    const dominant = this.lastEmotion.dominant;
    const info = EMOTION_EMOJIS[dominant] || EMOTION_EMOJIS.neutral;

    ctx.strokeStyle = info.color;
    ctx.lineWidth = 2;
    ctx.shadowColor = info.color;
    ctx.shadowBlur = 8;
    ctx.strokeRect(box.x, box.y, box.width, box.height);

    // Label
    ctx.fillStyle = info.color;
    ctx.font = '12px Inter, sans-serif';
    ctx.fillText(info.emoji + ' ' + info.label, box.x, box.y - 6);
  }

  getCurrentEmotion() {
    return this.lastEmotion;
  }
}
