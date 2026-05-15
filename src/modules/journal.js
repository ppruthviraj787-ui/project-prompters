/**
 * Journal Module — Daily Freewrite + CBT Thought Record
 */

import { EventBus } from '../utils/eventBus.js';

const JOURNAL_KEY = 'aura_journal_entries';

function getEntries() {
  try { return JSON.parse(localStorage.getItem(JOURNAL_KEY) || '[]'); } catch { return []; }
}
function saveEntries(entries) {
  try { localStorage.setItem(JOURNAL_KEY, JSON.stringify(entries)); } catch {}
}

const MOOD_EMOJIS = ['😞','😔','😐','🙂','😊'];
const MOOD_LABELS = ['Very Low','Low','Neutral','Good','Great'];
const EMOTION_TAGS = ['anxious','sad','angry','stressed','hopeful','grateful','tired','calm','confused','excited'];

export class JournalModule {
  constructor() {
    this.container = document.getElementById('journal-container');
    this.currentTab = 'freewrite';
    this.initialized = false;
  }

  init() {
    if (!this.container) return;
    this._render();
    this.initialized = true;
  }

  _render() {
    const entries = getEntries();
    const streak = this._calcStreak(entries);

    this.container.innerHTML = `
      <div class="journal-layout">
        <div class="journal-compose glass-card">
          <div class="journal-tabs">
            <button class="journal-tab ${this.currentTab==='freewrite'?'active':''}" data-tab="freewrite">✍️ Freewrite</button>
            <button class="journal-tab ${this.currentTab==='cbt'?'active':''}" data-tab="cbt">💡 Thought Record</button>
          </div>

          ${this.currentTab === 'freewrite' ? this._frewriteForm() : this._cbtForm()}

          <div class="journal-meta-row">
            <div class="journal-mood-row">
              <span class="journal-meta-label">Mood</span>
              <div class="journal-mood-btns" id="journal-mood-btns">
                ${MOOD_EMOJIS.map((e,i) => `<button class="journal-mood-btn" data-mood="${i+1}" title="${MOOD_LABELS[i]}">${e}</button>`).join('')}
              </div>
            </div>
            <div class="journal-tags-row">
              <span class="journal-meta-label">Tags</span>
              <div class="journal-tag-chips" id="journal-tag-chips">
                ${EMOTION_TAGS.map(t => `<button class="journal-tag-chip" data-tag="${t}">${t}</button>`).join('')}
              </div>
            </div>
          </div>

          <button class="journal-save-btn" id="journal-save-btn">
            <span>💾</span> Save Entry
          </button>
        </div>

        <div class="journal-sidebar">
          <div class="journal-streak-card glass-card">
            <div class="journal-streak-number">${streak}</div>
            <div class="journal-streak-label">Day Streak 🔥</div>
          </div>
          <div class="journal-entries-panel glass-card">
            <div class="journal-entries-header">
              <span>Past Entries (${entries.length})</span>
              <button class="journal-export-btn" id="journal-export-btn">Export</button>
            </div>
            <div class="journal-entries-list" id="journal-entries-list">
              ${entries.length === 0
                ? '<div class="journal-empty">Your journal is empty.<br>Write your first entry →</div>'
                : entries.slice(0, 20).map(e => this._renderEntryPreview(e)).join('')
              }
            </div>
          </div>
        </div>
      </div>
    `;

    this._bindEvents();
  }

  _frewriteForm() {
    return `
      <textarea id="journal-text" class="journal-textarea"
        placeholder="Write freely... no judgment, no rules. Just you and your thoughts."></textarea>
    `;
  }

  _cbtForm() {
    return `
      <div class="cbt-form">
        ${[
          ['situation', 'What happened?', 'Briefly describe the situation...'],
          ['thought', 'Automatic Thought', 'What went through your mind?'],
          ['feeling', 'Feeling & Intensity', 'e.g., Anxious (70%)'],
          ['evidence-for', 'Evidence For this thought', 'What facts support it?'],
          ['evidence-against', 'Evidence Against', 'What contradicts it?'],
          ['balanced', 'Balanced Thought', 'A more balanced perspective...']
        ].map(([id, label, ph]) => `
          <div class="cbt-field">
            <label class="cbt-field-label">${label}</label>
            <textarea id="cbt-${id}" class="cbt-field-input" placeholder="${ph}" rows="2"></textarea>
          </div>
        `).join('')}
      </div>
    `;
  }

  _renderEntryPreview(entry) {
    const date = new Date(entry.timestamp).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', weekday: 'short' });
    const mood = entry.mood ? MOOD_EMOJIS[entry.mood - 1] : '📝';
    const preview = (entry.type === 'freewrite' ? entry.text : entry.situation || '')
      .slice(0, 80).replace(/\n/g, ' ');
    return `
      <div class="journal-entry-preview" data-id="${entry.id}">
        <div class="jep-top">
          <span class="jep-mood">${mood}</span>
          <span class="jep-date">${date}</span>
          ${entry.type === 'cbt' ? '<span class="jep-type-badge">CBT</span>' : ''}
        </div>
        <div class="jep-preview">${preview || '...'}</div>
        ${entry.tags?.length ? `<div class="jep-tags">${entry.tags.map(t => `<span class="jep-tag">${t}</span>`).join('')}</div>` : ''}
      </div>
    `;
  }

  _bindEvents() {
    // Tab switch
    this.container.querySelectorAll('.journal-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        this.currentTab = tab.dataset.tab;
        this._render();
      });
    });

    // Mood selection
    let selectedMood = null;
    this.container.querySelectorAll('.journal-mood-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.container.querySelectorAll('.journal-mood-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        selectedMood = parseInt(btn.dataset.mood);
      });
    });

    // Tag chips
    const selectedTags = new Set();
    this.container.querySelectorAll('.journal-tag-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        chip.classList.toggle('selected');
        if (chip.classList.contains('selected')) selectedTags.add(chip.dataset.tag);
        else selectedTags.delete(chip.dataset.tag);
      });
    });

    // Save
    document.getElementById('journal-save-btn')?.addEventListener('click', () => {
      this._save(selectedMood, [...selectedTags]);
    });

    // Export
    document.getElementById('journal-export-btn')?.addEventListener('click', () => {
      const json = JSON.stringify(getEntries(), null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `aura-journal-${Date.now()}.json`; a.click();
      URL.revokeObjectURL(url);
    });

    // Entry expand
    this.container.querySelectorAll('.journal-entry-preview').forEach(el => {
      el.addEventListener('click', () => this._expandEntry(el.dataset.id));
    });
  }

  _save(mood, tags) {
    let entry;
    if (this.currentTab === 'freewrite') {
      const text = document.getElementById('journal-text')?.value.trim();
      if (!text) { EventBus.emit('toast', { type: 'warning', message: '⚠️ Write something first!' }); return; }
      entry = { id: Date.now().toString(), type: 'freewrite', text, mood, tags, timestamp: new Date().toISOString() };
    } else {
      const fields = ['situation','thought','feeling','evidence-for','evidence-against','balanced'];
      const data = {};
      fields.forEach(f => { data[f] = document.getElementById(`cbt-${f}`)?.value.trim() || ''; });
      if (!data.situation && !data.thought) { EventBus.emit('toast', { type: 'warning', message: '⚠️ Fill in at least Situation and Thought.' }); return; }
      entry = { id: Date.now().toString(), type: 'cbt', ...data, mood, tags, timestamp: new Date().toISOString() };
    }

    const entries = getEntries();
    entries.unshift(entry);
    saveEntries(entries);

    EventBus.emit('toast', { type: 'success', message: '📓 Journal entry saved!' });
    this._render();
  }

  _expandEntry(id) {
    const entries = getEntries();
    const entry = entries.find(e => e.id === id);
    if (!entry) return;
    const date = new Date(entry.timestamp).toLocaleString('en-IN');
    const mood = entry.mood ? `${MOOD_EMOJIS[entry.mood-1]} ${MOOD_LABELS[entry.mood-1]}` : '—';

    const modal = document.createElement('div');
    modal.style.cssText = 'position:fixed;inset:0;z-index:8000;background:rgba(8,12,24,0.92);backdrop-filter:blur(12px);display:flex;align-items:center;justify-content:center;padding:20px';
    modal.innerHTML = `
      <div style="width:560px;max-width:95vw;max-height:80vh;overflow-y:auto;background:rgba(22,29,48,0.98);border:1px solid rgba(124,92,252,0.25);border-radius:24px;padding:32px">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:20px">
          <div>
            <div style="font-size:0.75rem;color:rgba(240,242,255,0.4);margin-bottom:4px">${date} · Mood: ${mood}</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              ${(entry.tags||[]).map(t => `<span style="padding:2px 8px;background:rgba(124,92,252,0.15);border:1px solid rgba(124,92,252,0.25);border-radius:999px;font-size:0.7rem;color:#7c5cfc">${t}</span>`).join('')}
            </div>
          </div>
          <button id="journal-modal-close" style="width:32px;height:32px;border-radius:50%;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.1);color:rgba(240,242,255,0.6);font-size:1.1rem;cursor:pointer;display:flex;align-items:center;justify-content:center">×</button>
        </div>
        ${entry.type === 'freewrite'
          ? `<p style="white-space:pre-wrap;color:rgba(240,242,255,0.85);line-height:1.8;font-size:0.9rem">${entry.text}</p>`
          : ['situation','thought','feeling','evidence-for','evidence-against','balanced'].filter(f => entry[f]).map(f =>
            `<div style="margin-bottom:14px"><div style="font-size:0.7rem;text-transform:uppercase;letter-spacing:1px;color:#7c5cfc;margin-bottom:4px">${f.replace('-',' ')}</div><p style="color:rgba(240,242,255,0.8);font-size:0.875rem;line-height:1.7">${entry[f]}</p></div>`
          ).join('')
        }
      </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector('#journal-modal-close').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
  }

  _calcStreak(entries) {
    if (!entries.length) return 0;
    const days = new Set(entries.map(e => e.timestamp.slice(0, 10)));
    let streak = 0;
    let d = new Date();
    while (true) {
      const key = d.toISOString().slice(0, 10);
      if (days.has(key)) { streak++; d.setDate(d.getDate() - 1); }
      else break;
    }
    return streak;
  }
}
