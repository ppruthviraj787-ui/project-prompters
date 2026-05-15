# 🌀 Aura v2 — AI-Powered Mental Health Companion

> An empathetic, multimodal mental health ecosystem that combines CBT therapy techniques, facial affect analysis, voice prosody insights, and real-time health data to provide a personalized wellness experience.

---

## ✨ Features

### 🧠 Multimodal Intelligence
- **ML-Powered Emotion Analysis** — Uses HuggingFace's `distilroberta` model to analyze text emotions (anger, disgust, fear, joy, sadness, surprise, neutral)
- **Sentiment Analysis** — Powered by `cardiffnlp/twitter-roberta-base-sentiment-latest` for nuanced positive/negative/neutral scoring
- **Multimodal Fusion Score** — Combines text sentiment, facial emotion, voice prosody, and health vitals into a single wellness score (0–100)
- **Graceful Fallback** — Rule-based analysis when ML API is unavailable, ensuring the app always works

### 💬 AI Therapy Engine
- **CBT Pattern Detection** — Identifies 5 Negative Automatic Thought (NAT) patterns:
  - Catastrophizing
  - Mind Reading
  - All-or-Nothing Thinking
  - Personalization
  - Overgeneralization
- **Cognitive Reframing** — Provides evidence-based CBT reframes for each detected pattern
- **Multi-turn Awareness** — Tracks repeated thought patterns across a session and deepens the response
- **3 Therapist Personas** — Warm, Clinical, and Motivational response styles configurable by the user
- **PHQ-9 Lite Nudge** — Prompts a wellbeing check-in after sustained conversation
- **Conflict Detection** — Catches "I'm fine" responses when facial/ML signals suggest otherwise

### 😊 Live Facial Affect Analysis
- **Real-time webcam feed** using `face-api.js`
- Detects 7 facial expressions live on a canvas overlay
- Dominant emotion badge displayed in the sidebar
- Emotional data feeds into the therapy engine context

### 🎙️ Voice Input & Prosody
- **Speech-to-text** via Web Speech API
- **Live audio waveform** visualized during recording
- **Prosody analysis**: Words Per Minute (WPM), filler word count, and tone classification (Calm / Moderate / Elevated)
- Filler word overload detected and acknowledged by the therapy engine

### 📓 Guided Journal
- **Freewrite mode** for open-ended journaling
- **Structured CBT Thought Records** with guided prompts
- **Daily streak tracking** with fire emoji badge in the sidebar nav
- Entries persisted in `localStorage`

### 📊 Mood Intelligence Dashboard
- **Longitudinal mood chart** (Chart.js) tracking sentiment over time
- **Emotion distribution** breakdown across sessions
- **Depression risk score** visualization
- **Weekly insights** and automated trend summaries
- **Streak counter** for consistent mood logging

### 🏃 Wellness Activities
- Gamified activity modules with **XP rewards**
- **Module A** — Mindfulness & Breathing exercises
- **Module B** — Movement & Physical wellness
- **Module C** — Sleep Hygiene routines
- Activity modal player with guided steps
- XP badge displayed in the sidebar

### 🩺 Health Dashboard
- Mock health API integration (ready for real wearable data)
- Tracks: **Steps**, **Sleep** (hours), **Heart Rate** (bpm)
- Quick stats shown in the sidebar at all times
- Health context passed into the therapy engine (e.g., elevated HR → anxiety note)
- Weekly summary and comparative trend analysis

### 🔒 Safety & Crisis Support
- **Risk detection** engine monitors for high-distress language
- Emergency overlay with **Indian crisis helplines** (Vandrevala Foundation, iCall, AASRA, 112)
- Privacy mode to disable session logging
- Disclaimer: "Not a medical service"

### 📋 Session Logs
- Structured JSON logs generated after each interaction milestone
- Fields: sentiment score, detected emotion, fusion score, risk score, voice prosody, health context, ML availability
- **Export to JSON** button for personal records
- Privacy mode suppresses log creation

### ⚙️ Settings
- HuggingFace API key configuration (with live connection test)
- ML toggle on/off
- Therapist persona selection
- Username customization
- Privacy mode toggle
- Data reset / clear localStorage

---

## 🏗️ Tech Stack

| Layer | Technology |
|---|---|
| Framework | [Vite](https://vitejs.dev/) (ES Modules) |
| UI | Vanilla HTML + CSS (Glassmorphism dark theme) |
| Icons | [Lucide](https://lucide.dev/) |
| Charts | [Chart.js](https://www.chartjs.org/) |
| Fonts | Inter (Google Fonts) |
| Face Detection | [face-api.js](https://github.com/justadudewhohacks/face-api.js) |
| ML / NLP | [HuggingFace Inference API](https://huggingface.co/inference-api) |
| Speech | Web Speech API (browser native) |
| Storage | `localStorage` (client-side, no backend) |

---

## 📁 Project Structure

```
project-prompters/
├── index.html              # App shell, panels, sidebar layout
├── vite.config.js
├── package.json
├── .env                    # HuggingFace API key (see setup)
└── src/
    ├── main.js             # App boot, navigation, event bus bindings
    ├── index.css           # Full design system (glassmorphism, tokens, animations)
    ├── modules/
    │   ├── chat.js         # Chat UI, message rendering, quick replies
    │   ├── therapyEngine.js# CBT engine, ML fusion, persona responses
    │   ├── faceDetection.js# face-api.js webcam integration
    │   ├── voiceInput.js   # Web Speech API + prosody analysis
    │   ├── journal.js      # Journal entries, CBT thought records, streaks
    │   ├── moodDashboard.js# Longitudinal mood charts, weekly insights
    │   ├── healthDashboard.js # Health metrics, trend charts
    │   ├── activities.js   # Wellness activity modules, XP system
    │   ├── settings.js     # API key, persona, privacy controls
    │   ├── onboarding.js   # First-run onboarding flow
    │   ├── jsonLogger.js   # Session log creation and export
    │   ├── riskDetection.js# High-distress keyword detection
    │   └── safety.js       # Emergency overlay and helpline display
    └── utils/
        ├── mlAPI.js        # HuggingFace API calls, caching, rate limiting
        ├── moodAnalytics.js# Risk scoring, longitudinal analytics
        ├── mockHealthAPI.js# Simulated wearable health data
        └── eventBus.js     # Lightweight pub/sub event system
```

---

## 🚀 Getting Started

### Prerequisites
- Node.js ≥ 18
- npm ≥ 9
- A free [HuggingFace account](https://huggingface.co/join) for ML features

### 1. Clone & Install

```bash
git clone https://github.com/ppruthviraj787-ui/project-prompters.git
cd project-prompters
npm install
```

### 2. Configure Environment

```bash
cp .env .env.local
```

Edit `.env` and add your HuggingFace API key:

```env
VITE_HF_API_KEY=hf_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

> Get your free token at [huggingface.co/settings/tokens](https://huggingface.co/settings/tokens). The Inference API free tier is sufficient.

Alternatively, you can enter the API key directly in the **Settings** panel inside the app — no restart needed.

### 3. Run Locally

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

### 4. Build for Production

```bash
npm run build
npm run preview
```

---

## 🔑 ML Features (Optional)

Aura works fully without an API key using rule-based fallbacks. ML features enhance the experience when configured:

| Feature | Without API Key | With API Key |
|---|---|---|
| Emotion detection | Face API only | Face API + DistilRoBERTa text model |
| Sentiment scoring | Keyword-based | Twitter-RoBERTa model |
| Fusion score | Partial (no text ML) | Full multimodal |
| Therapy responses | Rule-based CBT | ML-enhanced CBT |

**Models used:**
- `j-hartmann/emotion-english-distilroberta-base` — 7-class emotion
- `cardiffnlp/twitter-roberta-base-sentiment-latest` — 3-class sentiment

---

## 🛡️ Privacy & Safety

- **All data stays local** — no backend, no database, no external data transmission except HuggingFace API calls for text analysis.
- **Privacy Mode** — disables session logging entirely (toggle in Settings).
- **Crisis Safety Net** — emergency helplines are displayed when high-distress language is detected.
- Aura is **not a replacement for professional mental health care**. Always consult a licensed mental health professional.

**Indian crisis helplines available in-app:**
- Vandrevala Foundation: 1860-2662-345 (24/7 · Free)
- iCall (TISS): 9152987821
- AASRA: 9820466627
- Emergency: 112

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Commit your changes: `git commit -m 'Add some feature'`
4. Push to the branch: `git push origin feature/your-feature`
5. Open a Pull Request

---

## 📄 License

This project is for educational and personal use. Not intended as a licensed medical device or professional mental health service.

---

<p align="center">Made with 💙 for mental wellness</p>