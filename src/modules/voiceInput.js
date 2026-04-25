/**
 * Voice Input Module
 * - Web Speech API for speech-to-text
 * - Web Audio API for prosody analysis (filler words, volume, speech rate)
 * - Waveform visualization
 */

import { EventBus } from '../utils/eventBus.js';

const FILLER_WORDS = ['um', 'uh', 'ah', 'like', 'you know', 'i mean', 'basically', 'literally', 'right', 'so'];

export class VoiceInput {
  constructor(onTranscript) {
    this.onTranscript = onTranscript;
    this.isListening = false;
    this.recognition = null;
    this.audioContext = null;
    this.analyser = null;
    this.mediaStream = null;
    this.waveformRAF = null;
    this.waveformCanvas = document.getElementById('waveform-canvas');
    this.waveformCtx = this.waveformCanvas?.getContext('2d');
    this.prosodyBar = document.getElementById('prosody-bar');
    this.fillerCountEl = document.getElementById('filler-count');
    this.wpmValueEl = document.getElementById('wpm-value');
    this.toneValueEl = document.getElementById('tone-value');
    this.voiceBtn = document.getElementById('voice-btn');
    this.voiceStatusBadge = document.getElementById('voice-status-badge');

    this.sessionFillers = 0;
    this.wordTimestamps = [];
    this.sessionStart = null;

    this._initRecognition();
    this._bindUI();
  }

  _initRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      console.warn('Web Speech API not supported in this browser.');
      return;
    }

    this.recognition = new SpeechRecognition();
    this.recognition.continuous = true;
    this.recognition.interimResults = true;
    this.recognition.lang = 'en-IN'; // India English with better Hindi/Marathi phoneme support

    this.recognition.onresult = (event) => {
      let interim = '';
      let final = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          final += transcript;
        } else {
          interim += transcript;
        }
      }
      if (interim) this._updateInputPreview(interim);
      if (final) {
        this._analyzeProsody(final);
        this.onTranscript(final.trim());
      }
    };

    this.recognition.onerror = (e) => {
      if (e.error !== 'aborted') {
        EventBus.emit('toast', { type: 'warning', message: `Voice error: ${e.error}` });
      }
      this.stop();
    };

    this.recognition.onend = () => {
      if (this.isListening) {
        // Auto-restart for continuous listening
        try { this.recognition.start(); } catch {}
      }
    };
  }

  _bindUI() {
    this.voiceBtn?.addEventListener('click', () => this.toggle());
  }

  async start() {
    if (this.isListening) return;
    if (!this.recognition) {
      EventBus.emit('toast', { type: 'warning', message: 'Voice recognition not supported in this browser.' });
      return;
    }

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      this._setupAnalyser(this.mediaStream);
      this.recognition.start();
      this.isListening = true;
      this.sessionStart = Date.now();
      this.sessionFillers = 0;
      this.wordTimestamps = [];

      this._updateVoiceUI(true);
      this.prosodyBar?.classList.add('visible');
      this._drawWaveform();
      EventBus.emit('toast', { type: 'success', message: '🎤 Listening... speak naturally.' });
    } catch (e) {
      EventBus.emit('toast', { type: 'warning', message: '🎤 Microphone access denied.' });
    }
  }

  stop() {
    if (!this.isListening) return;
    this.isListening = false;
    this.recognition?.stop();
    this.mediaStream?.getTracks().forEach(t => t.stop());
    cancelAnimationFrame(this.waveformRAF);
    this._updateVoiceUI(false);
    this.prosodyBar?.classList.remove('visible');
    this._clearWaveform();
  }

  toggle() {
    this.isListening ? this.stop() : this.start();
  }

  _setupAnalyser(stream) {
    this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = 256;
    const source = this.audioContext.createMediaStreamSource(stream);
    source.connect(this.analyser);
  }

  _drawWaveform() {
    if (!this.waveformCanvas || !this.analyser) return;
    const draw = () => {
      if (!this.isListening) return;
      this.waveformRAF = requestAnimationFrame(draw);

      const bufferLength = this.analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      this.analyser.getByteTimeDomainData(dataArray);

      const ctx = this.waveformCtx;
      const w = this.waveformCanvas.width;
      const h = this.waveformCanvas.height;
      ctx.clearRect(0, 0, w, h);

      ctx.lineWidth = 2;
      ctx.strokeStyle = '#7c5cfc';
      ctx.shadowColor = '#7c5cfc';
      ctx.shadowBlur = 4;
      ctx.beginPath();

      const sliceWidth = w / bufferLength;
      let x = 0;
      for (let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128.0;
        const y = (v * h) / 2;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        x += sliceWidth;
      }
      ctx.stroke();
    };
    draw();
  }

  _clearWaveform() {
    if (this.waveformCtx && this.waveformCanvas) {
      this.waveformCtx.clearRect(0, 0, this.waveformCanvas.width, this.waveformCanvas.height);
    }
  }

  _updateInputPreview(text) {
    const input = document.getElementById('chat-input');
    if (input && !input.value) input.placeholder = `🎤 "${text}..."`;
  }

  _analyzeProsody(transcript) {
    const words = transcript.trim().split(/\s+/);
    const elapsed = (Date.now() - this.sessionStart) / 60000; // minutes

    // Filler detection
    let newFillers = 0;
    words.forEach(word => {
      if (FILLER_WORDS.some(f => word.toLowerCase().includes(f))) newFillers++;
    });
    this.sessionFillers += newFillers;

    // Speech rate (WPM since session start)
    this.wordTimestamps.push(...words.map(() => Date.now()));
    const wpm = elapsed > 0 ? Math.round(this.wordTimestamps.length / elapsed) : 0;

    // Tone estimation from amplitude (simple)
    let tone = 'Neutral';
    if (this.analyser) {
      const data = new Uint8Array(this.analyser.frequencyBinCount);
      this.analyser.getByteFrequencyData(data);
      const avg = data.reduce((a, b) => a + b, 0) / data.length;
      if (avg > 80) tone = 'Elevated';
      else if (avg > 50) tone = 'Moderate';
      else tone = 'Calm';
    }

    // Update UI
    if (this.fillerCountEl) this.fillerCountEl.textContent = this.sessionFillers;
    if (this.wpmValueEl) this.wpmValueEl.textContent = wpm || '—';
    if (this.toneValueEl) this.toneValueEl.textContent = tone;

    const prosodyData = { fillerCount: this.sessionFillers, wpm, tone };
    EventBus.emit('voice:prosody', prosodyData);
  }

  _updateVoiceUI(active) {
    this.voiceBtn?.classList.toggle('active', active);
    if (this.voiceStatusBadge) {
      this.voiceStatusBadge.classList.toggle('active', active);
      this.voiceStatusBadge.innerHTML = active
        ? `<i data-lucide="mic"></i><span>Listening</span>`
        : `<i data-lucide="mic-off"></i><span>Voice Off</span>`;
    }
    if (typeof lucide !== 'undefined') lucide.createIcons();
  }
}
