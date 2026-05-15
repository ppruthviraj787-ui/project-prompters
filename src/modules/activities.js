/**
 * Activities Module v2
 * Module A: Mindfulness (5-4-3-2-1 grounding, breathing, body scan, PMR)
 * Module B: Physical Movement (desk stretches, mindful walk)
 * Module C: Sleep Hygiene (tips, wind-down)
 * Module D: Growth (gratitude, journaling prompt)
 * Includes XP system and recommended activities
 */

import { EventBus } from '../utils/eventBus.js';

// ── XP System ───────────────────────────────────────────────────────────────
const XP_KEY = 'aura_xp';
const XP_PER_ACTIVITY = { grounding: 15, breathing: 10, stretch: 15, walk: 10, sleep: 5, 'body-scan': 20, gratitude: 10, pmr: 20, 'journal-prompt': 10 };

function addXP(activityId) {
  const current = parseInt(localStorage.getItem(XP_KEY) || '0');
  const earned = XP_PER_ACTIVITY[activityId] || 10;
  localStorage.setItem(XP_KEY, current + earned);
  EventBus.emit('activity:xp-earned', { amount: earned, total: current + earned });
  return earned;
}

const ACTIVITIES = [
  {
    id: 'grounding',
    module: 'A',
    icon: '🌿',
    title: '5-4-3-2-1 Grounding',
    desc: 'Anchor yourself to the present moment with this sensory awareness exercise. Great for anxiety and panic.',
    tags: ['Anxiety', 'Grounding', '5 min'],
    trigger: 'anxiety'
  },
  {
    id: 'breathing',
    module: 'A',
    icon: '🫁',
    title: 'Box Breathing',
    desc: 'A 4-4-4-4 breathing pattern used by Navy SEALs and therapists alike to calm the nervous system.',
    tags: ['Stress', 'Breathing', '3 min'],
    trigger: 'stress'
  },
  {
    id: 'stretch',
    module: 'B',
    icon: '🤸',
    title: 'Desk Stretch Routine',
    desc: 'A 5-minute guided stretch sequence specifically designed for people sitting at a desk all day.',
    tags: ['Sedentary', 'Energy', '5 min'],
    trigger: 'sedentary'
  },
  {
    id: 'walk',
    module: 'B',
    icon: '🚶',
    title: '5-Minute Mindful Walk',
    desc: 'Step away from your screen. A brief walk with mindful attention to your surroundings boosts mood and creativity.',
    tags: ['Movement', 'Mood', '5 min'],
    trigger: 'low-energy'
  },
  {
    id: 'sleep',
    module: 'C',
    icon: '🌙',
    title: 'Sleep Hygiene Tips',
    desc: 'Evidence-based wind-down strategies to prepare your mind and body for restful sleep.',
    tags: ['Sleep', 'Night', '10 min'],
    trigger: 'sleep'
  },
  {
    id: 'body-scan',
    module: 'A',
    icon: '🧘',
    title: 'Body Scan Meditation',
    desc: 'Progressively relax each part of your body to release tension and cultivate deep awareness.',
    tags: ['Mindfulness', 'Relaxation', '8 min'],
    trigger: 'tension'
  },
  {
    id: 'gratitude',
    module: 'D',
    icon: '🙏',
    title: 'Gratitude List',
    desc: 'Research shows that listing 3 things you are grateful for daily significantly improves wellbeing.',
    tags: ['Positive', 'Growth', '3 min'],
    trigger: 'low-mood'
  },
  {
    id: 'pmr',
    module: 'A',
    icon: '💪',
    title: 'Progressive Muscle Relaxation',
    desc: 'Systematically tense and release muscle groups to release physical stress stored in the body.',
    tags: ['Stress', 'Tension', '10 min'],
    trigger: 'stress'
  },
  {
    id: 'journal-prompt',
    module: 'D',
    icon: '✍️',
    title: 'Guided Journal Prompt',
    desc: 'A therapeutic writing prompt to help you process emotions and gain clarity.',
    tags: ['Reflection', 'Growth', '5 min'],
    trigger: 'reflection'
  }
];

// ── Players ─────────────────────────────────────────────────────────────────

function groundingPlayer() {
  const steps = [
    { num: 5, sense: 'See', prompt: 'Name 5 things you can see right now.', placeholder: 'e.g., my desk, a plant, sunlight...' },
    { num: 4, sense: 'Touch', prompt: 'Name 4 things you can physically feel or touch.', placeholder: 'e.g., my keyboard, my clothes...' },
    { num: 3, sense: 'Hear', prompt: 'Name 3 things you can currently hear.', placeholder: 'e.g., traffic outside, my breathing...' },
    { num: 2, sense: 'Smell', prompt: 'Name 2 things you can smell (or like the smell of).', placeholder: 'e.g., coffee, fresh air...' },
    { num: 1, sense: 'Taste', prompt: 'Name 1 thing you can currently taste, or a taste you enjoy.', placeholder: 'e.g., mint, tea...' }
  ];

  let currentStep = 0;

  function render() {
    const step = steps[currentStep];
    const progress = steps.map((_, i) =>
      `<div class="progress-dot ${i <= currentStep ? 'done' : ''}"></div>`
    ).join('');

    const inputs = Array.from({ length: step.num }, (_, i) =>
      `<input class="grounding-item-input" placeholder="${i === 0 ? step.placeholder : ''}" />`
    ).join('');

    return `
      <div class="grounding-step">
        <div class="grounding-progress">${progress}</div>
        <div class="grounding-number">${step.num}</div>
        <div class="grounding-title">Things You Can ${step.sense}</div>
        <p class="grounding-prompt">${step.prompt}</p>
        <div class="grounding-items">${inputs}</div>
        <div style="display:flex;gap:10px;justify-content:center;margin-top:16px">
          ${currentStep > 0 ? `<button class="btn-secondary" id="grounding-back">← Back</button>` : ''}
          <button class="btn-primary" id="grounding-next">
            ${currentStep < steps.length - 1 ? 'Next →' : '🎉 Complete'}
          </button>
        </div>
      </div>
    `;
  }

  function bind(container) {
    const nextBtn = container.querySelector('#grounding-next');
    const backBtn = container.querySelector('#grounding-back');

    nextBtn?.addEventListener('click', () => {
      if (currentStep < steps.length - 1) {
        currentStep++;
        container.innerHTML = render();
        bind(container);
        container.querySelector('.grounding-item-input')?.focus();
      } else {
        container.innerHTML = `
          <div class="grounding-step">
            <div class="grounding-number" style="font-size:4rem">✅</div>
            <div class="grounding-title">Well Done!</div>
            <p class="grounding-prompt">You've completed the 5-4-3-2-1 grounding exercise. Take a moment to notice how you feel — a little more anchored, perhaps?</p>
            <button class="btn-primary" style="margin-top:20px" id="grounding-done">Close</button>
          </div>
        `;
        container.querySelector('#grounding-done')?.addEventListener('click', () => {
          document.getElementById('activity-modal')?.classList.add('hidden');
        });
        EventBus.emit('toast', { type: 'success', message: '🌿 Grounding complete! Great job.' });
      }
    });

    backBtn?.addEventListener('click', () => {
      if (currentStep > 0) {
        currentStep--;
        container.innerHTML = render();
        bind(container);
      }
    });
  }

  return { render, bind };
}

function breathingPlayer() {
  const phases = [
    { name: 'Inhale', duration: 4, class: 'inhale', instruction: 'Breathe in slowly through your nose...' },
    { name: 'Hold', duration: 4, class: 'hold', instruction: 'Hold gently...' },
    { name: 'Exhale', duration: 4, class: 'exhale', instruction: 'Breathe out fully through your mouth...' },
    { name: 'Hold', duration: 4, class: 'hold', instruction: 'Rest here...' }
  ];

  let phaseIndex = 0;
  let cycleCount = 0;
  let timer = null;
  let secondsLeft = phases[0].duration;
  let running = false;

  function renderHTML() {
    return `
      <div style="text-align:center">
        <h3 style="margin-bottom:8px">Box Breathing</h3>
        <p style="font-size:0.82rem;color:var(--text-muted);margin-bottom:20px">4 seconds each phase · 4 cycles total</p>
        <div class="breathing-circle" id="breathing-circle">
          <span id="breathing-instruction">Press Start</span>
        </div>
        <div style="font-size:1.8rem;font-weight:700;color:var(--accent-secondary);margin:8px 0" id="breathing-timer">4</div>
        <div style="font-size:0.9rem;color:var(--text-muted);margin-bottom:20px" id="breathing-phase">—</div>
        <div style="font-size:0.75rem;color:var(--text-muted);margin-bottom:16px" id="cycle-count">Cycle 0 of 4</div>
        <button class="btn-primary" id="breathing-start-btn">▶ Start</button>
      </div>
    `;
  }

  function bind(container) {
    const startBtn = container.querySelector('#breathing-start-btn');
    startBtn?.addEventListener('click', () => {
      if (!running) {
        running = true;
        startBtn.textContent = '⏹ Stop';
        runPhase(container);
      } else {
        running = false;
        clearInterval(timer);
        startBtn.textContent = '▶ Start';
        container.querySelector('#breathing-instruction').textContent = 'Paused';
      }
    });
  }

  function runPhase(container) {
    if (!running) return;
    const phase = phases[phaseIndex];
    secondsLeft = phase.duration;

    const circle = container.querySelector('#breathing-circle');
    const timerEl = container.querySelector('#breathing-timer');
    const phaseEl = container.querySelector('#breathing-phase');
    const instrEl = container.querySelector('#breathing-instruction');
    const cycleEl = container.querySelector('#cycle-count');

    if (circle) circle.className = 'breathing-circle ' + phase.class;
    if (phaseEl) phaseEl.textContent = phase.name;
    if (instrEl) instrEl.textContent = phase.instruction;

    clearInterval(timer);
    timer = setInterval(() => {
      if (!running) { clearInterval(timer); return; }
      secondsLeft--;
      if (timerEl) timerEl.textContent = secondsLeft;

      if (secondsLeft <= 0) {
        clearInterval(timer);
        phaseIndex = (phaseIndex + 1) % phases.length;
        if (phaseIndex === 0) {
          cycleCount++;
          if (cycleEl) cycleEl.textContent = `Cycle ${cycleCount} of 4`;
          if (cycleCount >= 4) {
            running = false;
            container.querySelector('#breathing-start-btn').textContent = '▶ Start Again';
            if (instrEl) instrEl.textContent = '🎉 Complete!';
            if (phaseEl) phaseEl.textContent = 'Well done!';
            EventBus.emit('toast', { type: 'success', message: '🫁 Box breathing complete! Feel the calm.' });
            return;
          }
        }
        setTimeout(() => runPhase(container), 300);
      }
    }, 1000);
  }

  return { render: renderHTML, bind };
}

function stretchPlayer() {
  const stretches = [
    { emoji: '🤲', name: 'Neck Roll', desc: 'Gently roll your neck in slow circles. 3 reps each direction.', duration: 30 },
    { emoji: '🙌', name: 'Shoulder Shrug & Release', desc: 'Shrug both shoulders up to your ears, hold 3s, release. Repeat 5x.', duration: 25 },
    { emoji: '🤗', name: 'Chest Opener', desc: 'Clasp hands behind your back, squeeze shoulder blades, lift chest.', duration: 30 },
    { emoji: '🫳', name: 'Wrist Stretch', desc: 'Extend arm forward, bend wrist back with other hand. Hold 20s each.', duration: 40 },
    { emoji: '🦵', name: 'Seated Hip Stretch', desc: 'Cross one ankle over opposite knee, lean forward gently.', duration: 30 }
  ];

  let currentStretch = 0;
  let timer = null;
  let secondsLeft = stretches[0].duration;
  let running = false;

  function renderHTML() {
    return `
      <div>
        <h3 style="margin-bottom:4px">Desk Stretch Routine</h3>
        <p style="font-size:0.82rem;color:var(--text-muted);margin-bottom:16px">5 stretches · stay seated · all safe for the office</p>
        <div id="stretch-list">
          ${stretches.map((s, i) => `
            <div class="stretch-card ${i === 0 ? 'active-stretch' : ''}" id="stretch-${i}">
              <span class="stretch-emoji">${s.emoji}</span>
              <div class="stretch-info">
                <div class="stretch-name">${s.name}</div>
                <div class="stretch-desc">${s.desc}</div>
              </div>
              <div class="stretch-timer" id="stretch-timer-${i}">${i === 0 ? s.duration + 's' : '—'}</div>
            </div>
          `).join('')}
        </div>
        <button class="btn-primary" style="margin-top:16px;width:100%" id="stretch-start-btn">▶ Start Sequence</button>
      </div>
    `;
  }

  function bind(container) {
    const startBtn = container.querySelector('#stretch-start-btn');
    startBtn?.addEventListener('click', () => {
      if (!running) {
        running = true;
        startBtn.textContent = '⏹ Stop';
        runStretch(container);
      } else {
        running = false;
        clearInterval(timer);
        startBtn.textContent = '▶ Start Sequence';
      }
    });
  }

  function runStretch(container) {
    if (!running || currentStretch >= stretches.length) {
      if (currentStretch >= stretches.length) {
        const btn = container.querySelector('#stretch-start-btn');
        if (btn) btn.textContent = '✅ Complete! (Restart)';
        EventBus.emit('toast', { type: 'success', message: '🤸 Stretch routine complete! Your body thanks you.' });
        currentStretch = 0;
      }
      return;
    }

    const stretch = stretches[currentStretch];
    secondsLeft = stretch.duration;

    // Highlight current
    stretches.forEach((_, i) => {
      const card = container.querySelector(`#stretch-${i}`);
      card?.classList.toggle('active-stretch', i === currentStretch);
    });

    clearInterval(timer);
    timer = setInterval(() => {
      if (!running) { clearInterval(timer); return; }
      secondsLeft--;
      const timerEl = container.querySelector(`#stretch-timer-${currentStretch}`);
      if (timerEl) timerEl.textContent = secondsLeft + 's';

      if (secondsLeft <= 0) {
        clearInterval(timer);
        const timerEl2 = container.querySelector(`#stretch-timer-${currentStretch}`);
        if (timerEl2) timerEl2.textContent = '✅';
        currentStretch++;
        setTimeout(() => runStretch(container), 500);
      }
    }, 1000);
  }

  return { render: renderHTML, bind };
}

function sleepPlayer() {
  const tips = [
    { icon: '📱', text: 'Put your phone down 30-60 minutes before bed. Blue light suppresses melatonin production.' },
    { icon: '🌡️', text: 'Cool your room to 18-20°C. Your body needs to drop temperature to initiate sleep.' },
    { icon: '📓', text: 'Write down tomorrow\'s tasks in a notebook. Externalizing worries reduces mental chatter.' },
    { icon: '🛁', text: 'A warm bath or shower 1-2 hours before bed triggers the drop in body temperature that signals sleep.' },
    { icon: '🧘', text: 'Practice the 4-7-8 breath: inhale 4s, hold 7s, exhale 8s. Repeat 4 times.' },
    { icon: '🌑', text: 'Ensure your sleep environment is as dark as possible. Even small LED lights can disrupt sleep.' }
  ];

  return {
    render: () => `
      <div>
        <h3 style="margin-bottom:4px">🌙 Sleep Hygiene</h3>
        <p style="font-size:0.82rem;color:var(--text-muted);margin-bottom:16px">
          It's ${new Date().getHours() >= 22 || new Date().getHours() < 6 ? 'late — a great time' : 'evening — a good time'} to start winding down.
        </p>
        ${tips.map(tip => `
          <div class="sleep-tip">
            <span class="sleep-tip-icon">${tip.icon}</span>
            <span class="sleep-tip-text">${tip.text}</span>
          </div>
        `).join('')}
        <div style="margin-top:16px;padding:12px;background:rgba(79,163,232,0.08);border:1px solid rgba(79,163,232,0.2);border-radius:var(--radius-md);font-size:0.8rem;color:var(--accent-blue)">
          💙 Remember: consistent sleep & wake times are the #1 factor in sleep quality.
        </div>
      </div>
    `,
    bind: () => {} // No interactive elements
  };
}

function bodyScanPlayer() {
  const parts = ['Feet & toes', 'Calves & shins', 'Knees & thighs', 'Hips & lower back', 'Stomach & chest', 'Hands & forearms', 'Shoulders & neck', 'Face & scalp'];

  let currentPart = 0;
  let timer = null;
  let running = false;

  return {
    render: () => `
      <div style="text-align:center">
        <h3 style="margin-bottom:8px">🧘 Body Scan</h3>
        <p style="font-size:0.82rem;color:var(--text-muted);margin-bottom:20px">Progressively relax each part of your body</p>
        <div class="grounding-progress" id="scan-progress">
          ${parts.map((_, i) => `<div class="progress-dot ${i === 0 ? 'done' : ''}" id="scan-dot-${i}"></div>`).join('')}
        </div>
        <div class="breathing-circle" id="scan-circle">
          <span id="scan-body-part" style="font-size:0.85rem;padding:0 12px">${parts[0]}</span>
        </div>
        <p id="scan-instruction" style="color:var(--text-secondary);font-size:0.9rem;margin:12px 0">
          Bring your gentle attention to your <strong>${parts[0]}</strong>. Notice any sensations without judgment. Let tension melt away.
        </p>
        <div style="font-size:0.75rem;color:var(--text-muted)" id="scan-progress-label">Part 1 of ${parts.length}</div>
        <button class="btn-primary" style="margin-top:16px" id="scan-next-btn">Next →</button>
      </div>
    `,
    bind: (container) => {
      container.querySelector('#scan-next-btn')?.addEventListener('click', () => {
        if (currentPart < parts.length - 1) {
          currentPart++;
          const part = parts[currentPart];
          const partEl = container.querySelector('#scan-body-part');
          const instrEl = container.querySelector('#scan-instruction');
          const labelEl = container.querySelector('#scan-progress-label');
          const btnEl = container.querySelector('#scan-next-btn');

          if (partEl) partEl.textContent = part;
          if (instrEl) instrEl.innerHTML = `Bring your gentle attention to your <strong>${part}</strong>. Notice any sensations without judgment. Let tension melt away.`;
          if (labelEl) labelEl.textContent = `Part ${currentPart + 1} of ${parts.length}`;
          if (btnEl && currentPart === parts.length - 1) btnEl.textContent = '🎉 Complete';

          // Update dots
          for (let i = 0; i <= currentPart; i++) {
            container.querySelector(`#scan-dot-${i}`)?.classList.add('done');
          }
        } else {
          container.querySelector('#scan-next-btn').textContent = 'Done ✅';
          container.querySelector('#scan-instruction').textContent = 'Beautiful. Take a deep breath and carry this relaxed awareness with you. 🌟';
          EventBus.emit('toast', { type: 'success', message: '🧘 Body scan complete. How relaxed do you feel?' });
        }
      });
    }
  };
}

function gratitudePlayer() {
  return {
    render: () => `
      <div>
        <h3 style="margin-bottom:4px">🙏 Gratitude Practice</h3>
        <p style="font-size:0.82rem;color:var(--text-muted);margin-bottom:20px">List 3 things you are genuinely grateful for right now — big or small.</p>
        ${[1,2,3].map(n => `
          <div style="margin-bottom:14px">
            <label style="font-size:0.75rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:1px;display:block;margin-bottom:6px">Gratitude #${n}</label>
            <input id="gratitude-${n}" class="grounding-item-input" style="width:100%" placeholder="I am grateful for..." />
          </div>
        `).join('')}
        <div style="padding:12px;background:rgba(61,232,142,0.07);border:1px solid rgba(61,232,142,0.2);border-radius:12px;font-size:0.8rem;color:rgba(61,232,142,0.85);margin-bottom:16px">
          💚 Research: consistent gratitude practice reduces depression symptoms by up to 35%
        </div>
        <button class="btn-primary" style="width:100%" id="gratitude-save-btn">Save & Complete 🙏</button>
      </div>
    `,
    bind: (container) => {
      container.querySelector('#gratitude-save-btn')?.addEventListener('click', () => {
        document.getElementById('activity-modal')?.classList.add('hidden');
        EventBus.emit('toast', { type: 'success', message: '🙏 Gratitude recorded. Your perspective shifts with practice.' });
      });
    }
  };
}

function pmrPlayer() {
  const groups = [
    { name: 'Hands & Forearms', instruction: 'Make a tight fist. Hold 7 seconds, then release completely.', duration: 20 },
    { name: 'Upper Arms (Biceps)', instruction: 'Flex your biceps hard. Hold, then let go.', duration: 20 },
    { name: 'Shoulders', instruction: 'Shrug up to your ears, hold, then drop.', duration: 20 },
    { name: 'Face & Jaw', instruction: 'Scrunch your face tightly, hold, then relax fully.', duration: 20 },
    { name: 'Chest & Breathing', instruction: 'Take a deep breath and hold. Then exhale all tension.', duration: 20 },
    { name: 'Stomach', instruction: 'Pull your stomach in tight, hold, release.', duration: 20 },
    { name: 'Legs & Feet', instruction: 'Flex both thighs and curl toes, hold, then release.', duration: 20 },
  ];
  let current = 0;
  let timer = null;
  let running = false;
  let secondsLeft = groups[0].duration;

  return {
    render: () => `
      <div style="text-align:center">
        <h3 style="margin-bottom:4px">💪 Progressive Muscle Relaxation</h3>
        <p style="font-size:0.82rem;color:var(--text-muted);margin-bottom:16px">${groups.length} muscle groups · ~${Math.round(groups.length * 20 / 60)} minutes</p>
        <div class="breathing-circle" id="pmr-circle">
          <span id="pmr-group" style="font-size:0.82rem;padding:0 12px">${groups[0].name}</span>
        </div>
        <p id="pmr-instruction" style="color:var(--text-secondary);font-size:0.875rem;margin:14px 0;line-height:1.6">${groups[0].instruction}</p>
        <div style="font-size:1.8rem;font-weight:700;color:var(--accent-secondary)" id="pmr-timer">${groups[0].duration}s</div>
        <div style="font-size:0.75rem;color:var(--text-muted);margin-bottom:16px" id="pmr-progress">Group 1 of ${groups.length}</div>
        <button class="btn-primary" id="pmr-start-btn">▶ Start</button>
      </div>
    `,
    bind: (container) => {
      const startBtn = container.querySelector('#pmr-start-btn');
      startBtn?.addEventListener('click', () => {
        if (!running) {
          running = true; startBtn.textContent = '⏹ Stop';
          function nextGroup() {
            if (!running || current >= groups.length) {
              running = false;
              if (startBtn) startBtn.textContent = '✅ Complete';
              container.querySelector('#pmr-instruction').textContent = 'Wonderful. Notice how your body feels lighter and more relaxed. 🌟';
              EventBus.emit('toast', { type: 'success', message: '💪 PMR complete! Your muscles thank you.' });
              return;
            }
            const g = groups[current];
            secondsLeft = g.duration;
            if (container.querySelector('#pmr-group')) container.querySelector('#pmr-group').textContent = g.name;
            if (container.querySelector('#pmr-instruction')) container.querySelector('#pmr-instruction').textContent = g.instruction;
            if (container.querySelector('#pmr-progress')) container.querySelector('#pmr-progress').textContent = `Group ${current+1} of ${groups.length}`;
            clearInterval(timer);
            timer = setInterval(() => {
              if (!running) { clearInterval(timer); return; }
              secondsLeft--;
              if (container.querySelector('#pmr-timer')) container.querySelector('#pmr-timer').textContent = secondsLeft + 's';
              if (secondsLeft <= 0) { clearInterval(timer); current++; setTimeout(nextGroup, 600); }
            }, 1000);
          }
          nextGroup();
        } else {
          running = false; clearInterval(timer); startBtn.textContent = '▶ Resume';
        }
      });
    }
  };
}

function journalPromptPlayer() {
  const prompts = [
    'What emotion am I sitting with right now, and where do I feel it in my body?',
    'What is one thing I wish someone understood about how I feel today?',
    'What would I tell my past self from 5 years ago about what I know now?',
    'What am I holding onto that no longer serves me?',
    'What does a good day look like for me, and what makes it possible?'
  ];
  const prompt = prompts[Math.floor(Math.random() * prompts.length)];

  return {
    render: () => `
      <div>
        <h3 style="margin-bottom:4px">✍️ Journal Prompt</h3>
        <p style="font-size:0.82rem;color:var(--text-muted);margin-bottom:16px">Today's therapeutic writing prompt</p>
        <div style="padding:16px;background:rgba(124,92,252,0.1);border:1px solid rgba(124,92,252,0.25);border-radius:14px;margin-bottom:16px">
          <p style="font-size:0.95rem;color:var(--text-primary);line-height:1.7;font-style:italic">"${prompt}"</p>
        </div>
        <textarea id="jp-text" style="width:100%;min-height:130px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.1);border-radius:12px;padding:12px;color:var(--text-primary);font-family:inherit;font-size:0.875rem;resize:vertical;outline:none" placeholder="Write freely..."></textarea>
        <button class="btn-primary" style="width:100%;margin-top:12px" id="jp-done-btn">Save to Journal ✍️</button>
      </div>
    `,
    bind: (container) => {
      container.querySelector('#jp-done-btn')?.addEventListener('click', () => {
        const text = container.querySelector('#jp-text')?.value.trim();
        if (text) {
          const entries = JSON.parse(localStorage.getItem('aura_journal_entries') || '[]');
          entries.unshift({ id: Date.now().toString(), type: 'freewrite', text: `Prompt: ${prompt}\n\n${text}`, timestamp: new Date().toISOString(), tags: ['prompted'] });
          localStorage.setItem('aura_journal_entries', JSON.stringify(entries));
          EventBus.emit('journal:saved', {});
        }
        document.getElementById('activity-modal')?.classList.add('hidden');
        EventBus.emit('toast', { type: 'success', message: '✍️ Saved to your journal!' });
      });
    }
  };
}

const PLAYERS = {
  grounding: groundingPlayer,
  breathing: breathingPlayer,
  stretch: stretchPlayer,
  walk: () => ({
    render: () => `
      <div style="text-align:center;padding:12px">
        <div style="font-size:3rem;margin-bottom:12px">🚶</div>
        <h3>5-Minute Mindful Walk</h3>
        <p style="margin:12px 0;color:var(--text-secondary);line-height:1.7">
          Step outside or find a quiet corridor. For the next 5 minutes:<br><br>
          🌬️ Breathe naturally<br>
          👁️ Notice 3 new things around you<br>
          👂 Listen to ambient sounds<br>
          👟 Feel each footstep land
        </p>
        <p style="font-size:0.8rem;color:var(--text-muted)">No phone, no headphones — just you and your surroundings.</p>
        <button class="btn-primary" style="margin-top:20px" id="walk-done-btn">I'm Back 🌿</button>
      </div>
    `,
    bind: (container) => {
      container.querySelector('#walk-done-btn')?.addEventListener('click', () => {
        document.getElementById('activity-modal')?.classList.add('hidden');
        EventBus.emit('toast', { type: 'success', message: '🚶 Walk complete! Movement is medicine.' });
      });
    }
  }),
  sleep: sleepPlayer,
  'body-scan': bodyScanPlayer,
  gratitude: gratitudePlayer,
  pmr: pmrPlayer,
  'journal-prompt': journalPromptPlayer
};

// ── Activities Module ──────────────────────────────────────────────────────

import { saveActivityLog } from '../utils/moodAnalytics.js';

export class ActivitiesModule {
  constructor() {
    this.grid = document.getElementById('activities-grid');
    this.modal = document.getElementById('activity-modal');
    this.player = document.getElementById('activity-player');
    this.closeBtn = document.getElementById('activity-close-btn');
    this.currentActivityId = null;
    this.currentActivityName = null;
    this.moodBefore = null;
    this.activityStartTime = null;

    this._render();
    this._bindEvents();
  }

  _render() {
    if (!this.grid) return;
    this.grid.innerHTML = ACTIVITIES.map(a => `
      <div class="activity-card glass-card module-${a.module.toLowerCase()}" data-id="${a.id}">
        <span class="activity-icon">${a.icon}</span>
        <span class="activity-module-badge">Module ${a.module}</span>
        <div class="activity-title">${a.title}</div>
        <div class="activity-desc">${a.desc}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${a.tags.map(t => `<span class="activity-tag">${t}</span>`).join('')}
        </div>
        <button class="activity-start-btn">
          <i data-lucide="play"></i> Start
        </button>
      </div>
    `).join('');

    if (typeof lucide !== 'undefined') lucide.createIcons();
  }

  _bindEvents() {
    this.grid?.addEventListener('click', (e) => {
      const card = e.target.closest('.activity-card');
      if (card) this._askMoodBefore(card.dataset.id);
    });

    this.closeBtn?.addEventListener('click', () => this._promptMoodAfter());

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.currentActivityId) this._promptMoodAfter();
      else if (e.key === 'Escape') this._closeModal();
    });

    // Listen for suggested activities from therapy engine
    EventBus.on('activity:trigger', ({ id }) => this._askMoodBefore(id));
  }

  _askMoodBefore(id) {
    const activity = ACTIVITIES.find(a => a.id === id);
    if (!activity) return;

    this.currentActivityId = id;
    this.currentActivityName = activity.title;

    // Show mood rating before activity
    if (!this.modal || !this.player) return;
    this.player.innerHTML = `
      <div class="mood-rating-prompt">
        <div class="mood-prompt-emoji">📊</div>
        <h3>Before we start — How are you feeling right now?</h3>
        <p style="color:var(--text-muted);font-size:0.85rem;margin-bottom:20px">
          This helps track how ${activity.title} affects your mood.
        </p>
        <div class="mood-scale">
          ${[1,2,3,4,5].map(n => `
            <button class="mood-scale-btn" data-mood="${n}" title="${['Very Low', 'Low', 'Neutral', 'Good', 'Great'][n-1]}">
              <span class="mood-scale-emoji">${['😞', '😔', '😐', '🙂', '😊'][n-1]}</span>
              <span class="mood-scale-label">${n}</span>
            </button>
          `).join('')}
        </div>
        <button class="btn-secondary" id="skip-mood-before" style="margin-top:12px;font-size:0.78rem">Skip & Start</button>
      </div>
    `;
    this.modal.classList.remove('hidden');

    // Bind mood buttons
    this.player.querySelectorAll('.mood-scale-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.moodBefore = parseInt(btn.dataset.mood);
        this._startActivity(id);
      });
    });

    this.player.querySelector('#skip-mood-before')?.addEventListener('click', () => {
      this.moodBefore = null;
      this._startActivity(id);
    });
  }

  _startActivity(id) {
    const PlayerClass = PLAYERS[id];
    if (!PlayerClass || !this.player) return;

    this.activityStartTime = Date.now();
    const { render, bind } = PlayerClass();
    this.player.innerHTML = render();
    bind(this.player);

    if (typeof lucide !== 'undefined') lucide.createIcons();
    const xp = XP_PER_ACTIVITY[id] || 10;
    EventBus.emit('toast', { type: 'info', message: `Activity started — +${xp} XP on completion 🌿` });
  }

  _promptMoodAfter() {
    if (!this.currentActivityId || !this.player) {
      this._closeModal();
      return;
    }

    this.player.innerHTML = `
      <div class="mood-rating-prompt">
        <div class="mood-prompt-emoji">🌟</div>
        <h3>How do you feel now?</h3>
        <p style="color:var(--text-muted);font-size:0.85rem;margin-bottom:20px">
          Rate your mood after completing ${this.currentActivityName || 'the activity'}.
        </p>
        <div class="mood-scale">
          ${[1,2,3,4,5].map(n => `
            <button class="mood-scale-btn" data-mood="${n}" title="${['Very Low', 'Low', 'Neutral', 'Good', 'Great'][n-1]}">
              <span class="mood-scale-emoji">${['😞', '😔', '😐', '🙂', '😊'][n-1]}</span>
              <span class="mood-scale-label">${n}</span>
            </button>
          `).join('')}
        </div>
        <button class="btn-secondary" id="skip-mood-after" style="margin-top:12px;font-size:0.78rem">Skip</button>
      </div>
    `;

    // Bind mood buttons
    this.player.querySelectorAll('.mood-scale-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const moodAfter = parseInt(btn.dataset.mood);
        this._logActivity(moodAfter);
        this._closeModal();
      });
    });

    this.player.querySelector('#skip-mood-after')?.addEventListener('click', () => {
      this._logActivity(null);
      this._closeModal();
    });
  }

  _logActivity(moodAfter) {
    const entry = {
      activity_id: this.currentActivityId,
      activity_name: this.currentActivityName,
      mood_before: this.moodBefore,
      mood_after: moodAfter,
      completed_at: new Date().toISOString(),
      duration_ms: this.activityStartTime ? Date.now() - this.activityStartTime : null
    };

    saveActivityLog(entry);

    // Award XP
    const earned = addXP(this.currentActivityId);
    EventBus.emit('toast', { type: 'success', message: `⚡ +${earned} XP earned!` });

    // Show improvement feedback
    if (this.moodBefore !== null && moodAfter !== null) {
      const diff = moodAfter - this.moodBefore;
      if (diff > 0) {
        setTimeout(() => EventBus.emit('toast', { type: 'success', message: `🌟 Mood improved by ${diff} point${diff > 1 ? 's' : ''}! ${this.currentActivityName} helped.` }), 1200);
      } else if (diff === 0) {
        setTimeout(() => EventBus.emit('toast', { type: 'info', message: `📊 Mood stayed steady. Every bit of self-care counts!` }), 1200);
      } else {
        setTimeout(() => EventBus.emit('toast', { type: 'info', message: `💙 Progress isn't always linear. Keep going. 💙` }), 1200);
      }
    }

    // Reset
    this.currentActivityId = null;
    this.currentActivityName = null;
    this.moodBefore = null;
    this.activityStartTime = null;
  }

  _closeModal() {
    this.modal?.classList.add('hidden');
    if (this.player) this.player.innerHTML = '';
    this.currentActivityId = null;
    this.currentActivityName = null;
    this.moodBefore = null;
    this.activityStartTime = null;
  }
}
