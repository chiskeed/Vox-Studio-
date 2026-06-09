/**
 * VoxStudio — script.js
 * AI Voiceover Generator powered by Gemini 3.1 Flash TTS
 *
 * Architecture:
 *  1. Constants & Configuration
 *  2. State Management
 *  3. Notification System
 *  4. API Key Management
 *  5. Voice Data & Selection
 *  6. Voice Preview
 *  7. Script Input & Counters
 *  8. Director Notes Controls
 *  9. Gemini API Integration
 * 10. Audio Output & Player
 * 11. Download Utilities
 * 12. Local Storage Persistence
 * 13. Initialization
 */

'use strict';

/* ============================================================
   1. CONSTANTS & CONFIGURATION
   ============================================================ */

/** Gemini TTS endpoint — v1beta generateContent */
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const GEMINI_MODEL    = 'gemini-3.1-flash-tts-preview';

/** Audio output format from Gemini (PCM 16-bit, 24kHz, mono) */
const AUDIO_SAMPLE_RATE  = 24000;
const AUDIO_CHANNELS     = 1;
const AUDIO_SAMPLE_WIDTH = 2; // bytes (16-bit)

/** Internally applied category — not visible to users */
const MASTER_CATEGORY = 'Master Storyteller';

/** Internally applied style — not visible to users */
const DEFAULT_STYLE   = 'empathetic';

/** Preview text used when generating voice previews */
const PREVIEW_TEXT = 'Hello, this is a preview of my voice. I hope you like how I sound.';

/**
 * Pace options matching Gemini TTS natural language values.
 * Gemini TTS pace is controlled via natural language prompting.
 */
const PACE_OPTIONS = [
  { value: 0, label: 'Very Slow',     description: 'Measured and deliberate. Long pauses, each word lands with weight.' },
  { value: 1, label: 'Slow',          description: 'Calm and unhurried. Great for meditation or bedtime content.' },
  { value: 2, label: 'Conversational',description: 'Natural speaking rhythm. The default for most voiceovers.' },
  { value: 3, label: 'Brisk',         description: 'Slightly faster than conversational. Keeps listeners engaged.' },
  { value: 4, label: 'Fast',          description: 'Energetic delivery. Good for news, trailers, or hype content.' },
  { value: 5, label: 'Very Fast',     description: 'Rapid-fire pace. Best for high-energy, punchy scripts.' },
];

/**
 * Full 30-voice Gemini TTS voice catalogue.
 * Trait descriptions from official docs.
 */
const VOICES = [
  { name: 'Zephyr',         trait: 'Bright'        },
  { name: 'Puck',           trait: 'Upbeat'        },
  { name: 'Charon',         trait: 'Informative'   },
  { name: 'Kore',           trait: 'Firm'          },
  { name: 'Fenrir',         trait: 'Excitable'     },
  { name: 'Leda',           trait: 'Youthful'      },
  { name: 'Orus',           trait: 'Firm'          },
  { name: 'Aoede',          trait: 'Breezy'        },
  { name: 'Callirrhoe',     trait: 'Easy-going'    },
  { name: 'Autonoe',        trait: 'Bright'        },
  { name: 'Enceladus',      trait: 'Breathy'       },
  { name: 'Iapetus',        trait: 'Clear'         },
  { name: 'Umbriel',        trait: 'Easy-going'    },
  { name: 'Algieba',        trait: 'Smooth'        },
  { name: 'Despina',        trait: 'Smooth'        },
  { name: 'Erinome',        trait: 'Clear'         },
  { name: 'Algenib',        trait: 'Gravelly'      },
  { name: 'Rasalgethi',     trait: 'Informative'   },
  { name: 'Laomedeia',      trait: 'Upbeat'        },
  { name: 'Achernar',       trait: 'Soft'          },
  { name: 'Alnilam',        trait: 'Firm'          },
  { name: 'Schedar',        trait: 'Even'          },
  { name: 'Gacrux',         trait: 'Mature'        },
  { name: 'Pulcherrima',    trait: 'Forward'       },
  { name: 'Achird',         trait: 'Friendly'      },
  { name: 'Zubenelgenubi',  trait: 'Casual'        },
  { name: 'Vindemiatrix',   trait: 'Gentle'        },
  { name: 'Sadachbia',      trait: 'Lively'        },
  { name: 'Sadaltager',     trait: 'Knowledgeable' },
  { name: 'Sulafat',        trait: 'Warm'          },
];

/** localStorage keys */
const STORAGE_KEYS = {
  API_KEY:       'voxstudio_api_key',
  VOICE:         'voxstudio_voice',
  PACE:          'voxstudio_pace',
  ACCENT:        'voxstudio_accent',
  DIRECTOR_NOTE: 'voxstudio_director_note',
};

/* ============================================================
   2. STATE MANAGEMENT
   ============================================================ */

/**
 * Application state — single source of truth.
 */
const state = {
  apiKey:       '',
  selectedVoice: 'Charon',
  pace:          2,
  accent:        '',
  directorNote:  '',
  audioBlob:     null,   // WAV blob of latest generation
  isGenerating:  false,
  isPreviewing:  false,
  voiceListOpen: false,
};

/* ============================================================
   3. NOTIFICATION SYSTEM
   ============================================================ */

const NOTIF_ICONS = {
  success: `<svg class="notification__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
  error:   `<svg class="notification__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`,
  warning: `<svg class="notification__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  info:    `<svg class="notification__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
};

/**
 * Show a notification toast.
 * @param {string} message - User-facing message.
 * @param {'success'|'error'|'warning'|'info'} type
 * @param {number} duration - Auto-dismiss delay in ms (0 = persistent).
 */
function showNotification(message, type = 'info', duration = 5000) {
  const area  = document.getElementById('notification-area');
  const notif = document.createElement('div');

  notif.className = `notification notification--${type}`;
  notif.setAttribute('role', type === 'error' ? 'alert' : 'status');
  notif.innerHTML = `
    ${NOTIF_ICONS[type] || NOTIF_ICONS.info}
    <span class="notification__message">${escapeHtml(message)}</span>
    <button class="notification__close" aria-label="Dismiss notification">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
      </svg>
    </button>
  `;

  const closeBtn = notif.querySelector('.notification__close');
  closeBtn.addEventListener('click', () => dismissNotification(notif));

  area.appendChild(notif);

  if (duration > 0) {
    setTimeout(() => dismissNotification(notif), duration);
  }

  return notif;
}

/**
 * Dismiss a notification with exit animation.
 * @param {HTMLElement} notif
 */
function dismissNotification(notif) {
  if (!notif || !notif.parentNode) return;
  notif.classList.add('is-exiting');
  setTimeout(() => { if (notif.parentNode) notif.remove(); }, 300);
}

/* ============================================================
   4. API KEY MANAGEMENT
   ============================================================ */

/**
 * Open the API key modal.
 */
function openApiModal() {
  const overlay  = document.getElementById('api-modal-overlay');
  const input    = document.getElementById('api-key-input');
  const removeBtn = document.getElementById('remove-key-btn');

  // Pre-fill if a key is saved
  input.value = state.apiKey ? '•'.repeat(20) : '';
  removeBtn.hidden = !state.apiKey;

  clearApiKeyError();
  overlay.hidden = false;
  overlay.removeAttribute('hidden');

  // Focus the input
  requestAnimationFrame(() => input.focus());

  // Trap focus in modal
  overlay.addEventListener('keydown', handleModalKeydown);
}

/**
 * Close the API key modal.
 */
function closeApiModal() {
  const overlay = document.getElementById('api-modal-overlay');
  overlay.hidden = true;
  overlay.removeEventListener('keydown', handleModalKeydown);

  // Return focus to trigger
  document.getElementById('api-key-btn').focus();
}

/**
 * Handle keyboard navigation within the modal.
 * @param {KeyboardEvent} e
 */
function handleModalKeydown(e) {
  if (e.key === 'Escape') {
    closeApiModal();
    return;
  }
  // Focus trap
  if (e.key === 'Tab') {
    const modal = document.getElementById('api-modal-card');
    const focusable = modal.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), a[href]'
    );
    const first = focusable[0];
    const last  = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
}

/**
 * Save the API key from the modal input.
 */
function saveApiKey() {
  const input = document.getElementById('api-key-input');
  const raw   = input.value.trim();

  // Treat masked placeholder as "keep existing"
  if (raw.startsWith('•') && state.apiKey) {
    closeApiModal();
    return;
  }

  if (!raw) {
    showApiKeyError('Please enter your Gemini API key.');
    input.focus();
    return;
  }

  if (raw.length < 10) {
    showApiKeyError('That key looks too short. Double-check it and try again.');
    input.focus();
    return;
  }

  state.apiKey = raw;
  localStorage.setItem(STORAGE_KEYS.API_KEY, raw);
  updateApiStatusUI(true);
  closeApiModal();
  showNotification('API key saved. You\'re ready to generate voiceovers.', 'success');
}

/**
 * Remove the saved API key.
 */
function removeApiKey() {
  state.apiKey = '';
  localStorage.removeItem(STORAGE_KEYS.API_KEY);
  updateApiStatusUI(false);
  closeApiModal();
  showNotification('API key removed.', 'info');
}

/**
 * Show an error message in the API key modal.
 * @param {string} message
 */
function showApiKeyError(message) {
  const errEl = document.getElementById('api-key-error');
  const input  = document.getElementById('api-key-input');
  errEl.textContent = message;
  errEl.hidden = false;
  input.classList.add('is-error');
  input.setAttribute('aria-invalid', 'true');
}

/**
 * Clear the API key error state.
 */
function clearApiKeyError() {
  const errEl = document.getElementById('api-key-error');
  const input  = document.getElementById('api-key-input');
  errEl.hidden = true;
  input.classList.remove('is-error');
  input.removeAttribute('aria-invalid');
}

/**
 * Update the API status badge and button in the header.
 * @param {boolean} connected
 */
function updateApiStatusUI(connected) {
  const badge  = document.getElementById('api-status-badge');
  const dot    = document.getElementById('status-dot');
  const label  = document.getElementById('status-label');

  if (connected) {
    badge.classList.add('is-connected');
    dot.style.background   = '';
    label.textContent       = 'Connected';
  } else {
    badge.classList.remove('is-connected');
    label.textContent       = 'Missing API Key';
  }
}

/**
 * Toggle API key visibility in the modal input.
 */
function toggleApiKeyVisibility() {
  const input  = document.getElementById('api-key-input');
  const eyeIcon = document.getElementById('eye-icon');
  const isPassword = input.type === 'password';

  input.type = isPassword ? 'text' : 'password';
  document.getElementById('api-key-toggle').setAttribute(
    'aria-label', isPassword ? 'Hide API key' : 'Show API key'
  );

  eyeIcon.innerHTML = isPassword
    ? `<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>`
    : `<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>`;
}

/* ============================================================
   5. VOICE DATA & SELECTION
   ============================================================ */

/**
 * Render all voice options into the listbox.
 * @param {string} filter - Optional search filter string.
 */
function renderVoiceList(filter = '') {
  const listbox   = document.getElementById('voice-listbox');
  const clearBtn  = document.getElementById('voice-search-clear');
  const lowerFilter = filter.toLowerCase();

  const filtered = filter
    ? VOICES.filter(v =>
        v.name.toLowerCase().includes(lowerFilter) ||
        v.trait.toLowerCase().includes(lowerFilter)
      )
    : VOICES;

  clearBtn.hidden = !filter;
  listbox.innerHTML = '';

  if (filtered.length === 0) {
    listbox.innerHTML = '<li class="voice-listbox-empty">No voices match your search.</li>';
    return;
  }

  filtered.forEach(voice => {
    const li = document.createElement('li');
    li.className  = 'voice-option';
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', voice.name === state.selectedVoice ? 'true' : 'false');
    li.setAttribute('tabindex', '-1');
    li.dataset.voice = voice.name;

    li.innerHTML = `
      <div class="voice-option-avatar" aria-hidden="true">${voice.name[0]}</div>
      <div class="voice-option-info">
        <span class="voice-option-name">${escapeHtml(voice.name)}</span>
        <span class="voice-option-trait">${escapeHtml(voice.trait)}</span>
      </div>
      <button
        class="voice-option-preview-btn"
        data-voice="${escapeHtml(voice.name)}"
        aria-label="Preview ${escapeHtml(voice.name)} voice"
        title="Preview ${escapeHtml(voice.name)}"
        type="button"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M8 5v14l11-7z"/>
        </svg>
      </button>
    `;

    // Select voice on row click (not preview button)
    li.addEventListener('click', (e) => {
      if (e.target.closest('.voice-option-preview-btn')) return;
      selectVoice(voice.name, voice.trait);
      closeVoiceList();
    });

    // Preview button within list
    li.querySelector('.voice-option-preview-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      previewVoice(voice.name);
    });

    // Keyboard interaction
    li.addEventListener('keydown', (e) => {
      handleVoiceOptionKeydown(e, filtered, filtered.indexOf(voice));
    });

    listbox.appendChild(li);
  });
}

/**
 * Handle keyboard navigation inside the voice listbox.
 */
function handleVoiceOptionKeydown(e, voiceList, currentIndex) {
  const listbox = document.getElementById('voice-listbox');
  const options = listbox.querySelectorAll('.voice-option');

  switch (e.key) {
    case 'ArrowDown':
      e.preventDefault();
      if (currentIndex < voiceList.length - 1) options[currentIndex + 1].focus();
      break;
    case 'ArrowUp':
      e.preventDefault();
      if (currentIndex > 0) options[currentIndex - 1].focus();
      else document.getElementById('voice-search').focus();
      break;
    case 'Enter':
    case ' ':
      e.preventDefault();
      if (!e.target.closest('.voice-option-preview-btn')) {
        selectVoice(voiceList[currentIndex].name, voiceList[currentIndex].trait);
        closeVoiceList();
      }
      break;
    case 'Escape':
      closeVoiceList();
      document.getElementById('voice-search').focus();
      break;
  }
}

/**
 * Select a voice and update state + UI.
 * @param {string} name
 * @param {string} trait
 */
function selectVoice(name, trait) {
  state.selectedVoice = name;
  persistPreferences();

  // Update selected card
  document.getElementById('selected-voice-name').textContent  = name;
  document.getElementById('selected-voice-trait').textContent = trait;
  document.getElementById('selected-voice-avatar').textContent = name[0];
  document.getElementById('preview-btn').setAttribute('aria-label', `Preview ${name} voice`);

  // Update listbox selected state
  const listbox = document.getElementById('voice-listbox');
  listbox.querySelectorAll('.voice-option').forEach(opt => {
    opt.setAttribute('aria-selected', opt.dataset.voice === name ? 'true' : 'false');
  });
}

/**
 * Open the voice dropdown.
 */
function openVoiceList() {
  const listbox = document.getElementById('voice-listbox');
  const wrapper = listbox.closest('[role="combobox"]');
  state.voiceListOpen = true;
  listbox.removeAttribute('hidden');
  wrapper.setAttribute('aria-expanded', 'true');
  renderVoiceList(document.getElementById('voice-search').value);
}

/**
 * Close the voice dropdown.
 */
function closeVoiceList() {
  const listbox = document.getElementById('voice-listbox');
  const wrapper = listbox.closest('[role="combobox"]');
  state.voiceListOpen = false;
  listbox.setAttribute('hidden', '');
  wrapper.setAttribute('aria-expanded', 'false');
}

/* ============================================================
   6. VOICE PREVIEW
   ============================================================ */

/**
 * Generate and play a short preview for the given voice.
 * @param {string} voiceName
 */
async function previewVoice(voiceName) {
  if (!state.apiKey) {
    showNotification('Add your Gemini API key first to preview voices.', 'warning');
    openApiModal();
    return;
  }

  if (state.isPreviewing) return;
  state.isPreviewing = true;

  const toast    = document.getElementById('preview-toast');
  const toastLbl = document.getElementById('preview-toast-label');
  const mainPreviewBtn = document.getElementById('preview-btn');

  // Show loading state
  toast.hidden = false;
  toastLbl.textContent = `Generating ${voiceName} preview…`;

  // Mark the in-list preview button if visible
  const inListBtn = document.querySelector(
    `.voice-option-preview-btn[data-voice="${CSS.escape(voiceName)}"]`
  );
  if (inListBtn) inListBtn.classList.add('is-loading');
  if (voiceName === state.selectedVoice) mainPreviewBtn.classList.add('is-loading');

  try {
    const prompt = `Say in a natural, expressive voice: "${PREVIEW_TEXT}"`;
    const pcmData = await callGeminiTTS(prompt, voiceName);
    const wavBlob  = pcmToWavBlob(pcmData);

    await playAudioBlob(wavBlob);
    toastLbl.textContent = `Playing ${voiceName}…`;

  } catch (err) {
    console.error('Preview error:', err);
    showNotification(buildErrorMessage(err, 'preview'), 'error');
  } finally {
    state.isPreviewing = false;
    toast.hidden = true;
    if (inListBtn) inListBtn.classList.remove('is-loading');
    mainPreviewBtn.classList.remove('is-loading');
  }
}

/**
 * Play an audio Blob using a temporary audio element.
 * @param {Blob} blob
 * @returns {Promise<void>} Resolves when playback ends.
 */
function playAudioBlob(blob) {
  return new Promise((resolve, reject) => {
    const url  = URL.createObjectURL(blob);
    const audio = new Audio(url);

    audio.addEventListener('ended', () => {
      URL.revokeObjectURL(url);
      resolve();
    });
    audio.addEventListener('error', (e) => {
      URL.revokeObjectURL(url);
      reject(new Error('Audio playback failed: ' + (audio.error?.message || 'unknown error')));
    });

    audio.play().catch(reject);
  });
}

/* ============================================================
   7. SCRIPT INPUT & COUNTERS
   ============================================================ */

/**
 * Update the word and character counters.
 * @param {string} text
 */
function updateCounters(text) {
  const words = text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
  const chars = text.length;
  document.getElementById('word-count').textContent = `${words} word${words !== 1 ? 's' : ''}`;
  document.getElementById('char-count').textContent = `${chars} char${chars !== 1 ? 's' : ''}`;
}

/**
 * Auto-resize a textarea to fit its content.
 * @param {HTMLTextAreaElement} el
 */
function autoResizeTextarea(el) {
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
}

/* ============================================================
   8. DIRECTOR NOTES CONTROLS
   ============================================================ */

/**
 * Sync the pace slider label and hint to the current value.
 * @param {number} value - 0–5
 */
function updatePaceUI(value) {
  const pace  = PACE_OPTIONS[value];
  if (!pace) return;

  document.getElementById('pace-value-badge').textContent = pace.label;
  document.getElementById('pace-hint').textContent        = pace.description;

  const slider = document.getElementById('pace-slider');
  slider.setAttribute('aria-valuetext', pace.label);

  // Visual fill via CSS custom property
  const pct = (value / 5) * 100;
  slider.style.background = `linear-gradient(to right, var(--color-primary) ${pct}%, var(--color-surface-3) ${pct}%)`;

  state.pace = value;
  persistPreferences();
}

/* ============================================================
   9. GEMINI API INTEGRATION
   ============================================================ */

/**
 * Build the natural-language directorial prompt.
 * Combines Audio Profile, Director's Notes (pace, accent), and
 * internal Master Storyteller category and empathetic style.
 *
 * @param {string} script     - The user's script text.
 * @param {string} audioProfile - The audio profile description.
 * @param {number} pace         - Pace slider value (0–5).
 * @param {string} accent       - Accent value string.
 * @returns {string} Full prompt string for the TTS model.
 */
function buildTTSPrompt(script, audioProfile, pace, accent) {
  const paceLabel = PACE_OPTIONS[pace]?.label ?? 'Conversational';
  const parts = [];

  // ── Internal category & style (invisible to user) ──────────────
  parts.push(`CATEGORY: ${MASTER_CATEGORY}`);
  parts.push(`STYLE: ${DEFAULT_STYLE}`);

  // ── Audio Profile ───────────────────────────────────────────────
  if (audioProfile.trim()) {
    parts.push(`AUDIO PROFILE: ${audioProfile.trim()}`);
  }

  // ── Director's Notes ────────────────────────────────────────────
  const directorNotes = [];
  directorNotes.push(`Pacing: ${paceLabel}`);
  if (accent) {
    directorNotes.push(`Accent: ${accent}`);
  }
  parts.push(`DIRECTOR'S NOTES:\n${directorNotes.join('\n')}`);

  // ── Script ──────────────────────────────────────────────────────
  parts.push(`TRANSCRIPT:\n${script.trim()}`);

  return parts.join('\n\n');
}

/**
 * Call the Gemini TTS API and return raw PCM audio as an ArrayBuffer.
 *
 * @param {string} prompt     - Full prompt string (including script).
 * @param {string} voiceName  - Gemini voice name.
 * @returns {Promise<ArrayBuffer>} Raw PCM audio bytes.
 * @throws {Error} On API or network failure.
 */
async function callGeminiTTS(prompt, voiceName) {
  const url = `${GEMINI_API_BASE}/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(state.apiKey)}`;

  const body = {
    contents: [
      {
        role: 'user',
        parts: [{ text: prompt }],
      },
    ],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: voiceName,
          },
        },
      },
    },
  };

  let response;
  try {
    response = await fetch(url, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(body),
    });
  } catch (networkErr) {
    throw Object.assign(networkErr, { type: 'network' });
  }

  if (!response.ok) {
    let errorBody;
    try { errorBody = await response.json(); } catch { errorBody = null; }
    const apiErr = new Error(
      errorBody?.error?.message || `HTTP ${response.status}: ${response.statusText}`
    );
    apiErr.status    = response.status;
    apiErr.errorBody = errorBody;
    apiErr.type      = 'api';
    throw apiErr;
  }

  const data = await response.json();

  // Navigate response: candidates[0].content.parts[0].inlineData.data
  const inlineData = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
  if (!inlineData?.data) {
    throw Object.assign(
      new Error('No audio data received from Gemini. The model may not have generated audio for this input.'),
      { type: 'empty_response', rawData: data }
    );
  }

  // Decode base64 → ArrayBuffer
  return base64ToArrayBuffer(inlineData.data);
}

/**
 * Orchestrate a full voiceover generation.
 */
async function generateVoiceover() {
  const script       = document.getElementById('script-input').value;
  const audioProfile = document.getElementById('audio-profile').value;
  const pace         = state.pace;
  const accent       = document.getElementById('accent-select').value;

  // ── Validation ──────────────────────────────────────────────────
  if (!state.apiKey) {
    showNotification('Add your Gemini API key first.', 'warning');
    openApiModal();
    return;
  }

  const trimmedScript = script.trim();
  if (!trimmedScript) {
    showNotification('Please enter a script to generate audio.', 'warning');
    document.getElementById('script-input').focus();
    return;
  }

  if (trimmedScript.length > 4000) {
    showNotification('Script is too long. Please keep it under 4,000 characters.', 'warning');
    return;
  }

  // ── Lock UI ─────────────────────────────────────────────────────
  state.isGenerating = true;
  setGeneratingState(true);

  try {
    const prompt    = buildTTSPrompt(trimmedScript, audioProfile, pace, accent);
    const pcmData   = await callGeminiTTS(prompt, state.selectedVoice);
    const wavBlob   = pcmToWavBlob(pcmData);

    state.audioBlob = wavBlob;
    await displayAudioOutput(wavBlob, state.selectedVoice);

    showNotification('Voiceover generated successfully!', 'success', 4000);

  } catch (err) {
    console.error('Generation error:', err);
    showNotification(buildErrorMessage(err, 'generation'), 'error', 0);
  } finally {
    state.isGenerating = false;
    setGeneratingState(false);
  }
}

/**
 * Toggle the loading state of the generator card and button.
 * @param {boolean} loading
 */
function setGeneratingState(loading) {
  const card    = document.querySelector('.generator-card');
  const btn     = document.getElementById('generate-btn');
  const label   = document.getElementById('generate-btn-label');
  const spinner = document.getElementById('generate-spinner');

  if (loading) {
    card.classList.add('is-loading');
    btn.classList.add('is-loading');
    btn.disabled        = true;
    label.textContent   = 'Generating…';
    spinner.hidden      = false;
  } else {
    card.classList.remove('is-loading');
    btn.classList.remove('is-loading');
    btn.disabled        = false;
    label.textContent   = 'Generate Voiceover';
    spinner.hidden      = true;
  }
}

/**
 * Map API/network errors to user-friendly messages.
 * @param {Error} err
 * @param {'generation'|'preview'} context
 * @returns {string}
 */
function buildErrorMessage(err, context) {
  const action = context === 'preview' ? 'preview' : 'generate voiceover';

  if (err.type === 'network') {
    return `Network error. Check your internet connection and try again.`;
  }

  if (err.type === 'empty_response') {
    return `The model returned no audio. Try rephrasing your script or changing the voice.`;
  }

  if (err.status === 400) {
    return `Invalid request. Check your script for unusual characters.`;
  }

  if (err.status === 401 || err.status === 403) {
    return `Invalid API key. Check your key in the API Key settings.`;
  }

  if (err.status === 429) {
    return `Rate limit exceeded. Wait a moment, then try again.`;
  }

  if (err.status === 500 || err.status === 503) {
    return `Gemini API is temporarily unavailable. Try again in a moment.`;
  }

  return `Failed to ${action}: ${err.message || 'Unknown error.'}`;
}

/* ============================================================
   10. AUDIO OUTPUT & PLAYER
   ============================================================ */

/**
 * Populate and reveal the audio output card.
 * @param {Blob} wavBlob
 * @param {string} voiceName
 */
async function displayAudioOutput(wavBlob, voiceName) {
  const card       = document.getElementById('audio-output-card');
  const player     = document.getElementById('audio-player');
  const wavBtn     = document.getElementById('download-wav-btn');
  const mp3Btn     = document.getElementById('download-mp3-btn');
  const fallback   = document.getElementById('mp3-fallback-note');

  // Set audio source
  const blobUrl = URL.createObjectURL(wavBlob);
  player.src = blobUrl;

  // Show card
  card.hidden = false;
  card.removeAttribute('hidden');

  // Scroll to output
  card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  // Enable buttons
  wavBtn.disabled = false;
  mp3Btn.disabled = false;

  // Metadata: file size
  document.getElementById('meta-filesize').textContent = formatFileSize(wavBlob.size);
  document.getElementById('meta-voice').textContent    = voiceName;
  document.getElementById('meta-format').textContent   = 'WAV · 24 kHz';

  // Duration — listen for metadata to load
  player.addEventListener('loadedmetadata', function onMeta() {
    const dur = player.duration;
    if (isFinite(dur)) {
      document.getElementById('meta-duration').textContent = formatDuration(dur);
    }
    player.removeEventListener('loadedmetadata', onMeta);
  });

  // Check MP3 support
  const mp3Supported = isMp3ConversionSupported();
  fallback.hidden   = mp3Supported;
  mp3Btn.hidden     = !mp3Supported;
  if (!mp3Supported) {
    mp3Btn.disabled = true;
    mp3Btn.hidden   = true;
    fallback.hidden = false;
  }
}

/* ============================================================
   11. DOWNLOAD UTILITIES
   ============================================================ */

/**
 * Trigger a WAV file download of the latest audio.
 */
function downloadWav() {
  if (!state.audioBlob) return;
  triggerDownload(state.audioBlob, `voxstudio-${state.selectedVoice}-${Date.now()}.wav`);
}

/**
 * Convert WAV blob to MP3 and trigger download.
 * Uses Web Audio API + MediaRecorder where available.
 */
async function downloadMp3() {
  if (!state.audioBlob) return;
  if (!isMp3ConversionSupported()) {
    showNotification('MP3 conversion is not supported in this browser. Download WAV instead.', 'warning');
    return;
  }

  const btn = document.getElementById('download-mp3-btn');
  const originalText = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `<div class="spinner-ring" style="width:14px;height:14px;border-width:2px"></div> Converting…`;

  try {
    const mp3Blob = await wavToMp3ViaBrowserCodec(state.audioBlob);
    triggerDownload(mp3Blob, `voxstudio-${state.selectedVoice}-${Date.now()}.mp3`);
    showNotification('MP3 downloaded.', 'success', 3000);
  } catch (err) {
    console.error('MP3 conversion failed:', err);
    showNotification('MP3 conversion failed. Download WAV instead.', 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalText;
  }
}

/**
 * Check if the browser supports MediaRecorder with MP3/audio output.
 * @returns {boolean}
 */
function isMp3ConversionSupported() {
  if (typeof AudioContext === 'undefined' && typeof webkitAudioContext === 'undefined') return false;
  if (typeof MediaRecorder === 'undefined') return false;
  return (
    MediaRecorder.isTypeSupported('audio/mpeg') ||
    MediaRecorder.isTypeSupported('audio/mp4') ||
    MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
  );
}

/**
 * Convert WAV Blob to a browser-encoded audio blob via Web Audio API + MediaRecorder.
 * Falls back to a Blob with the best available MIME type.
 * @param {Blob} wavBlob
 * @returns {Promise<Blob>}
 */
async function wavToMp3ViaBrowserCodec(wavBlob) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const audioCtx = new AudioCtx();

  const arrayBuffer   = await wavBlob.arrayBuffer();
  const audioBuffer   = await audioCtx.decodeAudioData(arrayBuffer);

  // Determine best supported MIME
  let mimeType = 'audio/webm';
  if (MediaRecorder.isTypeSupported('audio/mpeg'))  mimeType = 'audio/mpeg';
  else if (MediaRecorder.isTypeSupported('audio/mp4')) mimeType = 'audio/mp4';
  else if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) mimeType = 'audio/webm;codecs=opus';

  return new Promise((resolve, reject) => {
    const source  = audioCtx.createBufferSource();
    source.buffer = audioBuffer;

    const dest      = audioCtx.createMediaStreamDestination();
    source.connect(dest);

    const recorder  = new MediaRecorder(dest.stream, { mimeType });
    const chunks    = [];

    recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
    recorder.onstop          = () => resolve(new Blob(chunks, { type: mimeType }));
    recorder.onerror         = (e) => reject(e.error || new Error('MediaRecorder error'));

    recorder.start();
    source.start();

    // Stop when audio ends
    source.onended = () => {
      recorder.stop();
      audioCtx.close();
    };
  });
}

/**
 * Programmatically trigger a file download.
 * @param {Blob} blob
 * @param {string} filename
 */
function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a   = document.createElement('a');
  a.href     = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/* ============================================================
   12. AUDIO CONVERSION UTILITIES
   ============================================================ */

/**
 * Convert raw PCM ArrayBuffer (16-bit signed LE, mono, 24kHz)
 * to a valid WAV Blob with proper RIFF header.
 *
 * @param {ArrayBuffer} pcmBuffer - Raw PCM audio bytes.
 * @returns {Blob} WAV-formatted Blob.
 */
function pcmToWavBlob(pcmBuffer) {
  const numChannels = AUDIO_CHANNELS;
  const sampleRate  = AUDIO_SAMPLE_RATE;
  const bitsPerSample = AUDIO_SAMPLE_WIDTH * 8; // 16

  const dataLength    = pcmBuffer.byteLength;
  const headerLength  = 44;
  const totalLength   = headerLength + dataLength;

  const buffer     = new ArrayBuffer(totalLength);
  const view       = new DataView(buffer);

  // RIFF chunk descriptor
  writeString(view, 0, 'RIFF');
  view.setUint32(4,  totalLength - 8, true);
  writeString(view, 8, 'WAVE');

  // fmt sub-chunk
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);              // sub-chunk size
  view.setUint16(20, 1,  true);              // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * AUDIO_SAMPLE_WIDTH, true); // byte rate
  view.setUint16(32, numChannels * AUDIO_SAMPLE_WIDTH, true);              // block align
  view.setUint16(34, bitsPerSample, true);

  // data sub-chunk
  writeString(view, 36, 'data');
  view.setUint32(40, dataLength, true);

  // Copy PCM bytes
  const pcmBytes = new Uint8Array(pcmBuffer);
  const output   = new Uint8Array(buffer);
  output.set(pcmBytes, headerLength);

  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Write an ASCII string into a DataView at a given offset.
 * @param {DataView} view
 * @param {number} offset
 * @param {string} str
 */
function writeString(view, offset, str) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

/**
 * Decode a base64 string to an ArrayBuffer.
 * @param {string} base64
 * @returns {ArrayBuffer}
 */
function base64ToArrayBuffer(base64) {
  const binaryStr = atob(base64);
  const bytes     = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return bytes.buffer;
}

/* ============================================================
   13. LOCAL STORAGE PERSISTENCE
   ============================================================ */

/**
 * Load saved preferences from localStorage and apply to state + UI.
 */
function loadPreferences() {
  const savedKey    = localStorage.getItem(STORAGE_KEYS.API_KEY);
  const savedVoice  = localStorage.getItem(STORAGE_KEYS.VOICE);
  const savedPace   = localStorage.getItem(STORAGE_KEYS.PACE);
  const savedAccent = localStorage.getItem(STORAGE_KEYS.ACCENT);
  const savedNote   = localStorage.getItem(STORAGE_KEYS.DIRECTOR_NOTE);

  if (savedKey) {
    state.apiKey = savedKey;
    updateApiStatusUI(true);
  }

  if (savedVoice && VOICES.find(v => v.name === savedVoice)) {
    const voice = VOICES.find(v => v.name === savedVoice);
    selectVoice(voice.name, voice.trait);
  }

  if (savedPace !== null) {
    const pace = parseInt(savedPace, 10);
    if (pace >= 0 && pace <= 5) {
      document.getElementById('pace-slider').value = pace;
      updatePaceUI(pace);
    }
  } else {
    updatePaceUI(state.pace); // Initialize default
  }

  if (savedAccent) {
    const accentEl = document.getElementById('accent-select');
    // Only restore if option exists
    if ([...accentEl.options].some(o => o.value === savedAccent)) {
      accentEl.value = savedAccent;
      state.accent   = savedAccent;
    }
  }

  if (savedNote) {
    document.getElementById('audio-profile').value = savedNote;
  }
}

/**
 * Persist current user preferences to localStorage.
 */
function persistPreferences() {
  localStorage.setItem(STORAGE_KEYS.VOICE,  state.selectedVoice);
  localStorage.setItem(STORAGE_KEYS.PACE,   String(state.pace));

  const accentVal = document.getElementById('accent-select')?.value ?? '';
  localStorage.setItem(STORAGE_KEYS.ACCENT, accentVal);

  const note = document.getElementById('audio-profile')?.value ?? '';
  localStorage.setItem(STORAGE_KEYS.DIRECTOR_NOTE, note);
}

/* ============================================================
   14. HELPER UTILITIES
   ============================================================ */

/**
 * Format bytes to human-readable file size.
 * @param {number} bytes
 * @returns {string}
 */
function formatFileSize(bytes) {
  if (bytes < 1024)       return `${bytes} B`;
  if (bytes < 1048576)    return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(2)} MB`;
}

/**
 * Format seconds to MM:SS or HH:MM:SS.
 * @param {number} seconds
 * @returns {string}
 */
function formatDuration(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) {
    return `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  }
  return `${m}:${String(s).padStart(2,'0')}`;
}

/**
 * Escape HTML to prevent XSS in dynamic content.
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ============================================================
   15. INITIALIZATION
   ============================================================ */

/**
 * Bootstrap all event listeners and initial state.
 */
function init() {
  // ── API Key Modal ────────────────────────────────────────────────
  document.getElementById('api-key-btn').addEventListener('click', openApiModal);
  document.getElementById('api-modal-close').addEventListener('click', closeApiModal);
  document.getElementById('api-modal-cancel').addEventListener('click', closeApiModal);
  document.getElementById('save-key-btn').addEventListener('click', saveApiKey);
  document.getElementById('remove-key-btn').addEventListener('click', removeApiKey);
  document.getElementById('api-key-toggle').addEventListener('click', toggleApiKeyVisibility);

  // Close modal when clicking the overlay backdrop
  document.getElementById('api-modal-overlay').addEventListener('click', (e) => {
    if (e.target === document.getElementById('api-modal-overlay')) closeApiModal();
  });

  // Clear error on input
  document.getElementById('api-key-input').addEventListener('input', clearApiKeyError);

  // Save on Enter
  document.getElementById('api-key-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') saveApiKey();
  });

  // ── Script Textarea ──────────────────────────────────────────────
  const scriptEl = document.getElementById('script-input');
  scriptEl.addEventListener('input', () => {
    updateCounters(scriptEl.value);
    autoResizeTextarea(scriptEl);
  });

  // ── Voice Search ─────────────────────────────────────────────────
  const searchEl = document.getElementById('voice-search');

  searchEl.addEventListener('focus', openVoiceList);
  searchEl.addEventListener('input', () => {
    openVoiceList();
    renderVoiceList(searchEl.value);
  });
  searchEl.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const first = document.querySelector('.voice-option');
      if (first) first.focus();
    }
    if (e.key === 'Escape') closeVoiceList();
  });

  // Clear button
  const clearBtn = document.getElementById('voice-search-clear');
  clearBtn.addEventListener('click', () => {
    searchEl.value = '';
    clearBtn.hidden = true;
    renderVoiceList('');
    searchEl.focus();
  });
  clearBtn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') clearBtn.click();
  });

  // Close list when clicking outside
  document.addEventListener('click', (e) => {
    if (
      state.voiceListOpen &&
      !e.target.closest('[role="combobox"]') &&
      !e.target.closest('#voice-listbox')
    ) {
      closeVoiceList();
    }
  });

  // ── Selected Voice Preview Button ─────────────────────────────────
  document.getElementById('preview-btn').addEventListener('click', () => {
    previewVoice(state.selectedVoice);
  });

  // ── Audio Profile ────────────────────────────────────────────────
  document.getElementById('audio-profile').addEventListener('input', persistPreferences);

  // ── Pace Slider ───────────────────────────────────────────────────
  const paceSlider = document.getElementById('pace-slider');
  paceSlider.addEventListener('input', () => {
    updatePaceUI(parseInt(paceSlider.value, 10));
  });

  // ── Accent Select ────────────────────────────────────────────────
  document.getElementById('accent-select').addEventListener('change', persistPreferences);

  // ── Generate Button ──────────────────────────────────────────────
  document.getElementById('generate-btn').addEventListener('click', generateVoiceover);

  // ── Download Buttons ─────────────────────────────────────────────
  document.getElementById('download-wav-btn').addEventListener('click', downloadWav);
  document.getElementById('download-mp3-btn').addEventListener('click', downloadMp3);

  // ── Load Saved Preferences ───────────────────────────────────────
  loadPreferences();

  // ── Initial render of voice list (hidden but ready) ──────────────
  renderVoiceList();
  closeVoiceList(); // start closed

  // ── Initialize counters ───────────────────────────────────────────
  updateCounters('');
}

// Start the application when the DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
