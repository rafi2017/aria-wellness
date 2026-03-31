/**
 * Aria — Wellness Companion
 */

// ── Auth guard ─────────────────────────────────────────────
(function() {
  const token = localStorage.getItem('aria_token');
  const role  = localStorage.getItem('aria_role');
  if (!token) {
    window.location.href = '/login.html';
    return;
  }
  // Therapists and admins go to the dashboard, not the voice UI
  if (role === 'therapist' || role === 'admin') {
    window.location.href = '/dashboard.html';
  }
})();

// ── Language list ──────────────────────────────────────────
const LANGUAGES = [
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'en-AU', label: 'English (AU)' },
  { code: 'es-ES', label: 'Spanish (Spain)' },
  { code: 'es-US', label: 'Spanish (US)' },
  { code: 'fr-FR', label: 'French' },
  { code: 'de-DE', label: 'German' },
  { code: 'it-IT', label: 'Italian' },
  { code: 'pt-BR', label: 'Portuguese (Brazil)' },
  { code: 'ja-JP', label: 'Japanese' },
  { code: 'ko-KR', label: 'Korean' },
  { code: 'zh-CN', label: 'Chinese (Simplified)' },
  { code: 'ar-XA', label: 'Arabic' },
  { code: 'hi-IN', label: 'Hindi' },
  { code: 'nl-NL', label: 'Dutch' },
  { code: 'pl-PL', label: 'Polish' },
  { code: 'ru-RU', label: 'Russian' },
  { code: 'sv-SE', label: 'Swedish' },
  { code: 'tr-TR', label: 'Turkish' },
];

// ── Mood map ───────────────────────────────────────────────
const MOOD_MAP = {
  hopeful:   { emoji: '🌱', keywords: ['hope', 'better', 'progress', 'forward', 'improve', 'possible', 'you can', 'believe', 'capable', 'resilient', 'proud', 'amazing', 'wonderful', 'strength', 'brave'] },
  validated: { emoji: '🤍', keywords: ['hear you', 'makes sense', 'valid', 'not alone', 'here for you', 'with you', 'feel seen', 'understand', 'normal', 'natural', 'that sounds'] },
  calm:      { emoji: '😌', keywords: ['breathe', 'gentle', 'ease', 'peaceful', 'calm', 'relax', 'grounded', 'safe', 'present', 'mindful'] },
  concerned: { emoji: '💛', keywords: ['worry', 'difficult', 'struggling', 'hard time', 'crisis', '988', '911', 'unsafe', 'hurt', 'pain', 'hopeless'] },
  neutral:   { emoji: '✨', keywords: [] },
};

// ── Crisis resources by country code ──────────────────────
const CRISIS_RESOURCES = {
  US: { name: 'United States', resources: [
    { name: '988 Suicide & Crisis Lifeline', desc: 'Free, confidential, 24/7', call: '988', text: '988' },
    { name: 'Crisis Text Line',              desc: 'Text HOME to 741741',      text_to: '741741', text_msg: 'HOME' },
    { name: 'Emergency Services',            desc: 'Immediate danger',         call: '911' },
  ]},
  CA: { name: 'Canada', resources: [
    { name: '988 Suicide Crisis Helpline',   desc: 'Free, confidential, 24/7', call: '988', text: '988' },
    { name: 'Crisis Services Canada',        desc: '1-833-456-4566, 24/7',     call: '18334564566' },
    { name: 'Emergency Services',            desc: 'Immediate danger',          call: '911' },
  ]},
  GB: { name: 'United Kingdom', resources: [
    { name: 'Samaritans',          desc: 'Free, 24/7',          call: '116123' },
    { name: 'Shout Crisis Text',   desc: 'Text SHOUT to 85258', text_to: '85258', text_msg: 'SHOUT' },
    { name: 'Emergency Services',  desc: 'Immediate danger',    call: '999' },
  ]},
  AU: { name: 'Australia', resources: [
    { name: 'Lifeline',            desc: '13 11 14, 24/7',      call: '131114' },
    { name: 'Beyond Blue',         desc: '1300 22 4636, 24/7',  call: '1300224636' },
    { name: 'Emergency Services',  desc: 'Immediate danger',    call: '000' },
  ]},
  NZ: { name: 'New Zealand', resources: [
    { name: 'Lifeline NZ',         desc: '0800 543 354, 24/7',  call: '0800543354' },
    { name: 'Need to Talk?',       desc: 'Text or call 1737',   call: '1737', text: '1737' },
    { name: 'Emergency Services',  desc: 'Immediate danger',    call: '111' },
  ]},
  IE: { name: 'Ireland', resources: [
    { name: 'Samaritans Ireland',  desc: '116 123, free 24/7',  call: '116123' },
    { name: 'Crisis Text Line',    desc: 'Text HELLO to 50808', text_to: '50808', text_msg: 'HELLO' },
    { name: 'Emergency Services',  desc: 'Immediate danger',    call: '999' },
  ]},
  IL: { name: 'Israel', resources: [
    { name: 'ERAN',                desc: 'Emotional support, 24/7', call: '1201' },
    { name: 'NATAL',               desc: 'Trauma helpline',         call: '1800363363' },
    { name: 'Emergency Services',  desc: 'Immediate danger',        call: '101' },
  ]},
  DE: { name: 'Germany', resources: [
    { name: 'Telefonseelsorge',    desc: 'Free, 24/7',          call: '08001110111' },
    { name: 'Emergency Services',  desc: 'Immediate danger',    call: '112' },
  ]},
  FR: { name: 'France', resources: [
    { name: 'Numéro National Prévention Suicide', desc: '3114, 24/7', call: '3114' },
    { name: 'Emergency Services',  desc: 'Immediate danger',    call: '15' },
  ]},
  _default: { name: 'International', resources: [
    { name: 'International Assoc. for Suicide Prevention', desc: 'findahelpline.com — find local crisis lines', url: 'https://findahelpline.com' },
    { name: '988 (if in the US)',  desc: 'Free, confidential, 24/7', call: '988' },
  ]},
};

function getCountryCode() {
  const lang = navigator.language || navigator.languages?.[0] || 'en-US';
  const parts = lang.split('-');
  return parts.length > 1 ? parts[1].toUpperCase() : 'US';
}

function ariaFetch(url, opts = {}) {
  const token   = localStorage.getItem('aria_token') || '';
  const headers = { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}`, ...(opts.headers || {}) };
  return fetch(url, { ...opts, headers }).then(res => {
    if (res.status === 401) { localStorage.clear(); window.location.href = '/login.html'; }
    return res;
  });
}

class AriaApp {
  constructor() {
    // DOM refs
    this.avatarFace      = document.getElementById('avatar-face');
    this.avatarGif       = document.getElementById('avatar-gif');
    this.stateLabel      = document.getElementById('state-label');
    this.moodIndicator   = document.getElementById('mood-indicator');
    this.sessionTimerEl  = document.getElementById('session-timer');
    this.chatTimeline    = document.getElementById('chat-timeline');
    this.userTextLive    = document.getElementById('user-text-live');
    this.pauseBtn        = document.getElementById('speak-btn');
    this.btnLabel        = document.getElementById('btn-label');
    this.startOverlay    = document.getElementById('start-overlay');
    this.startBtn        = document.getElementById('start-btn');
    this.kbdHint         = document.getElementById('kbd-hint');

    this.langSelect      = document.getElementById('lang-select');
    this.voiceSelect     = document.getElementById('voice-select');
    this.rateSlider      = document.getElementById('rate-slider');
    this.rateValue       = document.getElementById('rate-value');

    this.sessionControls = document.getElementById('session-controls');
    this.endSessionBtn   = document.getElementById('end-session-btn');
    this.interruptBtn    = document.getElementById('interrupt-btn');

    this.micVisualizer   = document.getElementById('mic-visualizer');
    this.micBar          = document.getElementById('mic-bar');
    this.methodLabel     = document.getElementById('method-label');

    this.settingsModal   = document.getElementById('settings-modal');
    this.settingsBtn     = document.getElementById('avatar-settings-btn');
    this.settingsClose   = document.getElementById('settings-close');

    this.endConfirmModal  = document.getElementById('end-confirm-modal');
    this.endConfirmCancel = document.getElementById('end-confirm-cancel');
    this.endConfirmOk     = document.getElementById('end-confirm-ok');

    this.emergencyOverlay   = document.getElementById('emergency-overlay');
    this.emergencyResources = document.getElementById('emergency-resources');
    this.emergencyClose     = document.getElementById('emergency-close');

    this.headerUser    = document.getElementById('header-user');
    this.signoutBtn    = document.getElementById('signout-btn');
    this.speechDisplay = document.getElementById('speech-display');
    this.speechWords   = document.getElementById('speech-words');
    this._wordTimers   = [];

    // Session state
    this.state          = 'idle';
    this.paused         = false;
    this.sessionActive  = false;
    this.recognition    = null;

    // TTS / Audio
    this.audioCtx          = null;
    this.analyser          = null;
    this.vadData           = null;
    this.micStream         = null;
    this._speakAborted     = false;
    this._currentSource    = null;
    this._vadRunning       = false;
    this.noiseFloor        = 0;
    this.lastAriaReply     = '';
    this._usingFallbackTTS = false;

    // Speech recognition — continuous with silence timer
    this._speechBuffer    = '';
    this._silenceTimer    = null;
    this._intentionalStop = false;
    this._silenceMs       = 2500; // ms of silence before submitting

    // Video avatar
    this.avatarVideo = document.getElementById('avatar-video');
    this.videoPaths = {
      idle:      '/videos/idle.mp4',
      listening: '/videos/listening.m4v',
      speaking:  '/videos/speaking.mp4',
      thinking:  '/videos/thinking.m4v',
    };
    this._currentVideoState = null;

    // GIF (legacy fallback if no videos)
    this.useGifs = false;
    this.gifPaths = {
      idle:      '/gifs/idle.gif',
      listening: '/gifs/listening.gif',
      speaking:  '/gifs/speaking.gif',
    };

    // Abort controller for cancelling in-flight chat requests
    this._chatAbortController  = null;
    this._inFlightUserMessage  = null;   // text currently being processed by server
    this._pendingUserText      = '';     // accumulated unprocessed text from interruptions

    // Timers
    this._dotsInterval   = null;
    this._timerInterval  = null;
    this._sessionStart   = null;

    // Preferences (loaded from localStorage)
    this.currentLanguage = 'en-US';
    this.currentVoice    = '';
    this.speakingRate    = 1.0;

    this.init();
  }

  // ── Init ────────────────────────────────────────────────

  async init() {
    this.loadPrefs();
    this.initUserHeader();
    await this.initVideoAvatar();
    this.populateLanguageSelector();
    this.initSpeechRecognition();
    this.bindEvents();
  }

  initUserHeader() {
    const first = localStorage.getItem('aria_first_name') || '';
    const last  = localStorage.getItem('aria_last_name')  || '';
    if (first) {
      this.headerUser.textContent = `Welcome back, ${first} ${last}`.trim();
    }
    if (this.signoutBtn) {
      this.signoutBtn.style.display = '';
      this.signoutBtn.addEventListener('click', () => {
        localStorage.clear();
        window.location.href = '/login.html';
      });
    }
  }

  // ── Preferences ─────────────────────────────────────────

  loadPrefs() {
    try {
      this.currentLanguage = localStorage.getItem('aria_language') || 'en-US';
      this.currentVoice    = localStorage.getItem('aria_voice')    || '';
      this.speakingRate    = parseFloat(localStorage.getItem('aria_rate') || '1.0');
      this.rateSlider.value        = this.speakingRate;
      this.rateValue.textContent   = `${this.speakingRate.toFixed(1)}x`;
    } catch {}
  }

  savePrefs() {
    try {
      localStorage.setItem('aria_language', this.currentLanguage);
      localStorage.setItem('aria_voice',    this.currentVoice);
      localStorage.setItem('aria_rate',     this.speakingRate.toString());
    } catch {}
  }

  // ── Video Avatar ─────────────────────────────────────────

  async initVideoAvatar() {
    try {
      const res = await fetch(this.videoPaths.idle, { method: 'HEAD' });
      if (res.ok) {
        // Videos available — hide CSS face, show video
        this.avatarFace.classList.add('hidden');
        this.avatarVideo.classList.remove('hidden');
        this.setAvatarVideo('idle');
        return;
      }
    } catch {}

    // Fallback: try GIFs
    try {
      const res = await fetch(this.gifPaths.idle, { method: 'HEAD' });
      if (res.ok) {
        this.useGifs = true;
        document.getElementById('avatar-gif')?.classList.remove('hidden');
        this.avatarFace.classList.add('hidden');
        this.avatarVideo.classList.add('hidden');
        return;
      }
    } catch {}

    // Final fallback: CSS animated face
    this.avatarFace.classList.remove('hidden');
    this.avatarVideo.classList.add('hidden');
  }

  setAvatarVideo(state) {
    const src = this.videoPaths[state] || this.videoPaths.idle;
    if (this._currentVideoState === state) return;
    this._currentVideoState = state;
    this.avatarVideo.src = src;
    this.avatarVideo.load();
    this.avatarVideo.play().catch(() => {});
  }

  // ── Language Selector ────────────────────────────────────

  populateLanguageSelector() {
    this.langSelect.innerHTML = '';
    LANGUAGES.forEach(({ code, label }) => {
      const opt = document.createElement('option');
      opt.value = code;
      opt.textContent = label;
      if (code === this.currentLanguage) opt.selected = true;
      this.langSelect.appendChild(opt);
    });
  }

  async loadVoices(langCode) {
    this.voiceSelect.innerHTML = '<option>Loading…</option>';
    try {
      const res = await fetch(`/voices?lang=${encodeURIComponent(langCode)}`);
      const data = await res.json();

      if (!data.voices || !data.voices.length) {
        this.voiceSelect.innerHTML = '<option value="">Browser fallback</option>';
        this._usingFallbackTTS = true;
        return;
      }

      this._usingFallbackTTS = false;
      this.voiceSelect.innerHTML = '';
      data.voices.forEach(v => {
        const opt = document.createElement('option');
        opt.value = v.name;
        const gender = v.ssmlGender === 'FEMALE' ? 'F' : v.ssmlGender === 'MALE' ? 'M' : '';
        const tier   = v.name.includes('Neural2') ? 'Neural2' : v.name.includes('Studio') ? 'Studio' : v.name.includes('WaveNet') ? 'WaveNet' : '';
        opt.textContent = `${v.name.replace(`${langCode}-`, '').replace(`${langCode.split('-')[0]}-`, '')} ${gender ? `(${gender})` : ''}`.trim();
        opt.title = v.name;
        this.voiceSelect.appendChild(opt);
      });

      // Restore saved voice if it's in the list, otherwise default to first
      const savedVoiceOpt = Array.from(this.voiceSelect.options)
        .find(o => o.value === this.currentVoice || o.title === this.currentVoice);
      if (savedVoiceOpt) {
        this.voiceSelect.value = savedVoiceOpt.value;
        this.currentVoice = savedVoiceOpt.value || savedVoiceOpt.title;
      } else {
        this.currentVoice = this.voiceSelect.options[0]?.value || '';
        this.voiceSelect.selectedIndex = 0;
      }
    } catch (err) {
      console.warn('Failed to load Google TTS voices:', err.message);
      this.voiceSelect.innerHTML = '<option value="">Browser fallback</option>';
      this._usingFallbackTTS = true;
    }
  }

  // ── Audio / VAD Init ─────────────────────────────────────

  async initAudio() {
    try {
      this.audioCtx = new AudioContext();

      this.micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl:  true,
        },
      });

      const source   = this.audioCtx.createMediaStreamSource(this.micStream);
      this.analyser  = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 256;
      source.connect(this.analyser);
      this.vadData = new Uint8Array(this.analyser.frequencyBinCount);

      await this.calibrateNoise();
      this.startVADLoop();
    } catch (err) {
      console.warn('Mic access unavailable, barge-in disabled:', err.message);
      // App still works without mic access for VAD; STT handles its own mic
    }
  }

  async calibrateNoise() {
    // Measure ambient noise floor only — barge-in threshold is set per-utterance
    const samples = [];
    await new Promise(resolve => {
      const deadline = Date.now() + 700;
      const measure = () => {
        samples.push(this.getMicLevel());
        if (Date.now() < deadline) requestAnimationFrame(measure);
        else resolve();
      };
      requestAnimationFrame(measure);
    });
    this.noiseFloor = samples.reduce((a, b) => a + b, 0) / samples.length;
  }

  startVADLoop() {
    if (this._vadRunning || !this.analyser) return;
    this._vadRunning = true;

    const loop = () => {
      if (!this._vadRunning) return;
      const level = this.getMicLevel();

      // Mic visualizer — shown only when listening
      if (this.state === 'listening') {
        this.micVisualizer.classList.remove('hidden');
        this.updateMicVisualizer(level);
      } else {
        this.micVisualizer.classList.add('hidden');
      }

      requestAnimationFrame(loop);
    };

    requestAnimationFrame(loop);
  }

  getMicLevel() {
    if (!this.analyser || !this.vadData) return 0;
    // Time-domain data: values 0–255, where 128 = silence
    this.analyser.getByteTimeDomainData(this.vadData);
    const sum = this.vadData.reduce((acc, v) => acc + (v - 128) ** 2, 0);
    return Math.sqrt(sum / this.vadData.length);
  }

  updateMicVisualizer(level) {
    // Map level (0–80 typical range) to 0–100%
    const pct = Math.min(100, (level / 60) * 100);
    this.micBar.style.width = `${pct}%`;
  }

  interruptAria() {
    this.stopSpeaking();
    if (!this.paused) this.startListening();
  }

  // ── Restate in new language ──────────────────────────────

  async restateInLanguage(text, language) {
    this.setState('thinking');
    try {
      const res = await ariaFetch('/restate', {
        method:  'POST',
        body: JSON.stringify({ text, language }),
      });
      const data = await res.json();
      const restated = data.text || text;
      this.lastAriaReply = restated;
      this.addChatMessage('aria', restated);
      this.speak(restated);
    } catch {
      // Fallback: speak the original text in whatever voice is set
      this.speak(text);
    }
  }

  // ── TTS ─────────────────────────────────────────────────

  speak(text) {
    const sentences = this.splitSentences(text);
    this.speakSentences(sentences);
  }

  splitSentences(text) {
    const raw = text.match(/[^.!?]+[.!?]+[\s]*/g);
    if (!raw || !raw.length) return [text.trim()];
    const trimmed = raw.map(s => s.trim()).filter(s => s.length > 0);
    return trimmed.length ? trimmed : [text.trim()];
  }

  async speakSentences(sentences) {
    this._speakAborted = false;
    // Stop any mic that was open during thinking
    this._intentionalStop = true;
    try { this.recognition?.stop(); } catch {}
    this.setState('speaking');
    this.interruptBtn.classList.remove('hidden');

    if (this._usingFallbackTTS) {
      await this.fallbackSpeak(sentences.join(' '));
      this.interruptBtn.classList.add('hidden');
      return;
    }

    // Pre-fetch all sentences in parallel — pipeline
    const fetchPromises = sentences.map(s => this.fetchTTSAudio(s));

    for (let i = 0; i < sentences.length; i++) {
      if (this._speakAborted) break;

      let audioBuffer;
      try {
        audioBuffer = await fetchPromises[i];
      } catch (err) {
        console.warn('TTS fetch failed, switching to fallback:', err.message);
        this._usingFallbackTTS = true;
        this.stopSpeaking();
        await this.fallbackSpeak(sentences.slice(i).join(' '));
        return;
      }

      if (this._speakAborted) break;
      await this.playAudioBuffer(audioBuffer, sentences[i]);
    }

    this.interruptBtn.classList.add('hidden');
    if (!this._speakAborted) {
      this.clearSpeechDisplay();
      if (this.paused) this.setState('paused');
      else this.startListening();
    }
  }

  async fetchTTSAudio(text) {
    const res = await fetch('/tts', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        voice:        this.currentVoice,
        languageCode: this.currentLanguage,
        speakingRate: this.speakingRate,
      }),
    });

    if (res.status === 503) {
      this._usingFallbackTTS = true;
      throw new Error('google_tts_key_missing');
    }

    if (!res.ok) throw new Error(`TTS ${res.status}`);

    const arrayBuffer = await res.arrayBuffer();

    // Resume AudioContext if browser suspended it (autoplay policy)
    if (this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume();
    }

    return await this.audioCtx.decodeAudioData(arrayBuffer);
  }

  playAudioBuffer(audioBuffer, sentence) {
    return new Promise(resolve => {
      const source = this.audioCtx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(this.audioCtx.destination);
      this._currentSource = source;

      // Start word-by-word animation synced to audio duration
      if (sentence) this.animateSpeechWords(sentence, audioBuffer.duration);

      source.onended = () => {
        this._currentSource = null;
        resolve();
      };
      source.start();
    });
  }

  // ── Speech display helpers ───────────────────────────────

  showSpeechDisplay(sentence) {
    const words = sentence.trim().split(/\s+/).filter(w => w.length > 0);
    this.speechWords.innerHTML = words
      .map((w, i) => `<span class="speech-word" data-i="${i}">${w}</span>`)
      .join(' ');
    this.speechDisplay.classList.remove('hidden', 'fading');
  }

  animateSpeechWords(sentence, durationSec) {
    this._clearWordTimers();
    this.showSpeechDisplay(sentence);

    const spans = Array.from(this.speechWords.querySelectorAll('.speech-word'));
    if (!spans.length) return;

    // Distribute word timing proportional to character count.
    // Each word gets a base 60ms + proportional share of remaining duration.
    const BASE_MS    = 60;
    const totalBase  = BASE_MS * spans.length;
    const remaining  = Math.max(0, durationSec * 1000 - totalBase);
    const totalChars = spans.reduce((s, el) => s + el.textContent.length, 0);

    let elapsed = 0;
    spans.forEach((span, i) => {
      const charShare = span.textContent.length / Math.max(totalChars, 1);
      const delay     = elapsed;

      this._wordTimers.push(setTimeout(() => {
        // Mark previous as spoken
        if (i > 0) spans[i - 1].classList.remove('current');
        if (i > 0) spans[i - 1].classList.add('spoken');
        span.classList.add('current');
      }, delay));

      elapsed += BASE_MS + charShare * remaining;
    });

    // Mark last word as spoken when audio ends
    this._wordTimers.push(setTimeout(() => {
      spans.forEach(s => { s.classList.remove('current'); s.classList.add('spoken'); });
    }, durationSec * 1000));
  }

  clearSpeechDisplay() {
    this._clearWordTimers();
    this.speechDisplay.classList.add('fading');
    setTimeout(() => {
      this.speechDisplay.classList.add('hidden');
      this.speechDisplay.classList.remove('fading');
      this.speechWords.innerHTML = '';
    }, 350);
  }

  _clearWordTimers() {
    this._wordTimers.forEach(t => clearTimeout(t));
    this._wordTimers = [];
  }

  stopSpeaking() {
    this._speakAborted = true;
    if (this._currentSource) {
      try { this._currentSource.stop(); } catch {}
      this._currentSource = null;
    }
    if (window.speechSynthesis) speechSynthesis.cancel();
    this.interruptBtn.classList.add('hidden');
    this.clearSpeechDisplay();
  }

  // ── Web Speech fallback ──────────────────────────────────

  fallbackSpeak(text) {
    return new Promise(resolve => {
      if (!window.speechSynthesis) return resolve();

      speechSynthesis.cancel();
      const utt   = new SpeechSynthesisUtterance(text);
      utt.rate    = this.speakingRate;
      utt.pitch   = 1.08;
      utt.volume  = 1.0;

      // Show speech display — use boundary events for word timing if supported
      this.showSpeechDisplay(text);
      const spans = Array.from(this.speechWords.querySelectorAll('.speech-word'));
      let wordIdx = 0;

      utt.onboundary = (e) => {
        if (e.name !== 'word') return;
        if (wordIdx > 0 && spans[wordIdx - 1]) {
          spans[wordIdx - 1].classList.remove('current');
          spans[wordIdx - 1].classList.add('spoken');
        }
        if (spans[wordIdx]) spans[wordIdx].classList.add('current');
        wordIdx++;
      };

      utt.onend   = resolve;
      utt.onerror = resolve;
      speechSynthesis.speak(utt);
    }).then(() => {
      if (!this._speakAborted) {
        this.clearSpeechDisplay();
        if (this.paused) this.setState('paused');
        else this.startListening();
      }
    });
  }

  // ── State Machine ────────────────────────────────────────

  setState(state) {
    this.state = state;
    clearInterval(this._dotsInterval);

    const labelMap = {
      idle:      'Idle',
      listening: 'Listening',
      speaking:  'Speaking',
      thinking:  'Thinking',
      paused:    'Paused',
    };

    if (state === 'thinking') {
      let dots = 0;
      this.stateLabel.textContent = 'Thinking';
      this._dotsInterval = setInterval(() => {
        dots = (dots + 1) % 4;
        this.stateLabel.textContent = 'Thinking' + '.'.repeat(dots);
      }, 380);
    } else {
      this.stateLabel.textContent = labelMap[state] || '';
    }

    if (this.avatarVideo && !this.avatarVideo.classList.contains('hidden')) {
      // Video avatar: map state to available videos
      const videoState = this.videoPaths[state] ? state : (state === 'paused' ? 'idle' : 'idle');
      this.setAvatarVideo(videoState);
    } else if (this.useGifs) {
      const gifState = (state === 'paused' || state === 'thinking') ? 'idle' : state;
      const avatarGifEl = document.getElementById('avatar-gif');
      if (avatarGifEl) {
        const src = this.gifPaths[gifState] || this.gifPaths.idle;
        if (avatarGifEl.getAttribute('src') !== src) avatarGifEl.src = src;
      }
    } else {
      this.avatarFace.className = `avatar-face ${state}`;
    }

    this.pauseBtn.disabled = (state === 'thinking');
    if (state === 'paused') {
      this.pauseBtn.classList.remove('active', 'interrupt');
      this.pauseBtn.classList.add('resume');
      this.btnLabel.textContent = 'Resume';
      this.pauseBtn.querySelector('.mic-icon').textContent = '▶';
    } else if (state === 'speaking') {
      this.pauseBtn.classList.remove('active', 'resume');
      this.pauseBtn.classList.add('interrupt');
      this.btnLabel.textContent = 'Pause';
      this.pauseBtn.querySelector('.mic-icon').textContent = '⏸';
    } else {
      this.pauseBtn.classList.remove('resume', 'interrupt');
      this.pauseBtn.classList.toggle('active', state === 'listening');
      this.btnLabel.textContent = 'Pause';
      this.pauseBtn.querySelector('.mic-icon').textContent = '⏸';
    }
  }

  // ── Speech Recognition ───────────────────────────────────

  initSpeechRecognition() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      this.addChatMessage('aria', 'Speech recognition is not supported. Please use Chrome or Edge.');
      return;
    }

    this.recognition = new SR();
    this.recognition.lang            = this.currentLanguage;
    this.recognition.continuous      = true;   // keep mic open
    this.recognition.interimResults  = true;
    this.recognition.maxAlternatives = 1;

    this.recognition.onstart = () => {
      if (this.state === 'thinking') {
        // Background restart during thinking — don't touch state or buffers
        return;
      }
      this.setState('listening');
      this._speechBuffer = '';
      this.userTextLive.textContent = '';
    };

    this.recognition.onresult = (event) => {
      let interim = '';
      let hasSpeech = false;
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const t = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          this._speechBuffer += (this._speechBuffer ? ' ' : '') + t.trim();
          hasSpeech = true;
        } else {
          interim = t;
          if (t.trim()) hasSpeech = true;
        }
      }

      // If Aria is thinking and user speaks — abort immediately and switch to listening
      if (hasSpeech && this.state === 'thinking') {
        this._chatAbortController?.abort();
        this.setState('listening');
      }

      // Show accumulated text + current interim
      this.userTextLive.textContent = this._speechBuffer + (interim ? ' ' + interim : '');

      // Reset silence timer on every speech event
      clearTimeout(this._silenceTimer);
      this._silenceTimer = setTimeout(() => {
        const text = this._speechBuffer.trim();
        this._speechBuffer = '';
        if (text) {
          this._intentionalStop = true;
          try { this.recognition.stop(); } catch {}
          this.handleUserMessage(text);
        }
      }, this._silenceMs);
    };

    this.recognition.onend = () => {
      clearTimeout(this._silenceTimer);
      const wasIntentional = this._intentionalStop;
      this._intentionalStop = false;

      if (this.state === 'thinking' && !this.paused) {
        // Always restart mic during thinking, intentional or not,
        // so the user can interrupt at any time
        setTimeout(() => { try { this.recognition.start(); } catch {} }, 150);
      } else if (!wasIntentional) {
        if (this.state === 'listening') {
          if (this.paused) this.setState('paused');
          else setTimeout(() => this.startListening(), 300);
        }
      }
    };

    this.recognition.onerror = (event) => {
      if (event.error === 'aborted') return;
      if (event.error !== 'no-speech') console.error('STT error:', event.error);
      clearTimeout(this._silenceTimer);
      if (this.state === 'thinking' && !this.paused) {
        // Keep mic alive during thinking even after errors
        setTimeout(() => { try { this.recognition.start(); } catch {} }, 400);
      } else if (this.state === 'listening') {
        if (this.paused) this.setState('paused');
        else setTimeout(() => this.startListening(), 400);
      }
    };
  }

  startListening() {
    if (!this.recognition || this.paused) return;
    this._speechBuffer    = '';
    this._intentionalStop = false;
    clearTimeout(this._silenceTimer);
    try { this.recognition.start(); } catch {}
  }

  // ── Events ───────────────────────────────────────────────

  bindEvents() {
    this.startBtn.addEventListener('click', () => this.beginSession());

    // Pause / Resume button
    this.pauseBtn.addEventListener('click', () => {
      if (this.paused) this.resume(); else this.pause();
    });

    // Interrupt button (shown under avatar while Aria speaks)
    this.interruptBtn.addEventListener('click', () => this.interruptAria());

    // End session
    this.endSessionBtn.addEventListener('click', () => this.requestEndSession());

    // End-session confirmation modal
    this.endConfirmCancel.addEventListener('click', () => {
      this.endConfirmModal.classList.add('hidden');
      this.resume();
    });
    this.endConfirmOk.addEventListener('click', () => {
      this.endConfirmModal.classList.add('hidden');
      this.doReset();
    });
    this.endConfirmModal.addEventListener('click', (e) => {
      if (e.target === this.endConfirmModal) {
        this.endConfirmModal.classList.add('hidden');
        this.resume();
      }
    });

    // Settings open / close
    this.settingsBtn.addEventListener('click',   () => this.openSettings());
    this.settingsClose.addEventListener('click', () => this.closeSettings());
    this.settingsModal.addEventListener('click', (e) => {
      if (e.target === this.settingsModal) this.closeSettings();
    });

    // Emergency overlay close
    this.emergencyClose.addEventListener('click', () => {
      this.emergencyOverlay.classList.add('hidden');
    });

    // Language change
    this.langSelect.addEventListener('change', async () => {
      const newLang = this.langSelect.value;
      this.stopSpeaking();
      this.currentLanguage = newLang;
      if (this.recognition) this.recognition.lang = newLang;
      await this.loadVoices(newLang);
      this.savePrefs();
      if (this.lastAriaReply && this.sessionActive) {
        await this.restateInLanguage(this.lastAriaReply, newLang);
      }
    });

    // Voice change
    this.voiceSelect.addEventListener('change', () => {
      this.currentVoice = this.voiceSelect.value;
      this.savePrefs();
      if (this.lastAriaReply && this.sessionActive) {
        this.stopSpeaking();
        this.speak(this.lastAriaReply);
      }
    });

    // Rate slider
    this.rateSlider.addEventListener('input', () => {
      this.speakingRate = parseFloat(this.rateSlider.value);
      this.rateValue.textContent = `${this.speakingRate.toFixed(1)}×`;
      this.savePrefs();
    });

    // Spacebar shortcut
    document.addEventListener('keydown', (e) => {
      if (e.code !== 'Space' || !this.sessionActive) return;
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      if (tag === 'button' || tag === 'select' || tag === 'input') return;
      e.preventDefault();
      if (this.paused) this.resume(); else this.pause();
    });
  }

  // ── Settings ──────────────────────────────────────────────

  openSettings() {
    this.settingsModal.classList.remove('hidden');
  }

  closeSettings() {
    this.settingsModal.classList.add('hidden');
  }

  // ── Emergency resources ───────────────────────────────────

  showEmergencyResources() {
    const country = getCountryCode();
    const data    = CRISIS_RESOURCES[country] || CRISIS_RESOURCES._default;

    this.emergencyResources.innerHTML = data.resources.map(r => {
      const callBtn = r.call
        ? `<a class="emergency-call-btn" href="tel:${r.call}">📞 Call</a>`
        : '';
      const textBtn = r.text
        ? `<a class="emergency-text-btn" href="sms:${r.text}">💬 Text</a>`
        : r.text_to
        ? `<a class="emergency-text-btn" href="sms:${r.text_to}?body=${encodeURIComponent(r.text_msg || '')}">💬 Text</a>`
        : '';
      const urlBtn  = r.url
        ? `<a class="emergency-call-btn" href="${r.url}" target="_blank" rel="noopener">🔗 Open</a>`
        : '';

      return `
        <div class="emergency-resource">
          <div class="emergency-resource-info">
            <div class="emergency-resource-name">${r.name}</div>
            <div class="emergency-resource-desc">${r.desc}</div>
          </div>
          <div class="emergency-resource-btns">${callBtn}${textBtn}${urlBtn}</div>
        </div>`;
    }).join('');

    this.emergencyOverlay.classList.remove('hidden');
  }

  pause() {
    this.paused = true;
    this.stopSpeaking();
    try { this.recognition?.stop(); } catch {}
    this.setState('paused');
  }

  resume() {
    this.paused = false;
    this.setState('thinking');
    this.getAriaResponse('__resume__');
  }

  // ── Session Timer ────────────────────────────────────────

  startTimer() {
    this._sessionStart = Date.now();
    this.sessionTimerEl.textContent = 'Session: 0:00';
    clearInterval(this._timerInterval);
    this._timerInterval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - this._sessionStart) / 1000);
      const m = Math.floor(elapsed / 60);
      const s = elapsed % 60;
      this.sessionTimerEl.textContent = `Session: ${m}:${s.toString().padStart(2, '0')}`;
    }, 1000);
  }

  stopTimer() {
    clearInterval(this._timerInterval);
    this._timerInterval = null;
    this.sessionTimerEl.textContent = '';
  }

  // ── Chat Timeline ─────────────────────────────────────────

  addChatMessage(role, text) {
    const now    = new Date();
    const hh     = now.getHours();
    const mm     = now.getMinutes().toString().padStart(2, '0');
    const ampm   = hh >= 12 ? 'PM' : 'AM';
    const h12    = (hh % 12) || 12;
    const timeStr = `${h12}:${mm} ${ampm}`;

    const wrap   = document.createElement('div');
    wrap.className = `chat-msg ${role === 'aria' ? 'aria-msg' : 'user-msg'}`;

    const sender = document.createElement('div');
    sender.className = 'msg-sender';
    sender.textContent = role === 'aria' ? 'Aria' : 'You';

    const bubble  = document.createElement('div');
    bubble.className = 'msg-bubble';

    const msgText = document.createElement('p');
    msgText.className = 'msg-text';
    msgText.textContent = text;

    const timeEl  = document.createElement('span');
    timeEl.className = 'msg-time';
    timeEl.textContent = timeStr;

    bubble.appendChild(msgText);
    bubble.appendChild(timeEl);
    wrap.appendChild(sender);
    wrap.appendChild(bubble);
    this.chatTimeline.appendChild(wrap);
    this.chatTimeline.scrollTop = this.chatTimeline.scrollHeight;
  }

  // ── Method Label ─────────────────────────────────────────

  updateMethodLabel(method) {
    if (!method) return;
    this.methodLabel.textContent = method;
    this.methodLabel.classList.remove('hidden');
  }

  // ── Mood ─────────────────────────────────────────────────

  detectMood(text) {
    const t = text.toLowerCase();
    let best = 'neutral', bestCount = 0;
    for (const [mood, { keywords }] of Object.entries(MOOD_MAP)) {
      if (!keywords.length) continue;
      const count = keywords.filter(kw => t.includes(kw)).length;
      if (count > bestCount) { bestCount = count; best = mood; }
    }
    return best;
  }

  updateMood(text) {
    const mood = this.detectMood(text);
    const { emoji } = MOOD_MAP[mood] || MOOD_MAP.neutral;
    this.moodIndicator.textContent = emoji;
    this.moodIndicator.title = mood.charAt(0).toUpperCase() + mood.slice(1);
  }

  // ── Chat Flow ─────────────────────────────────────────────

  async beginSession() {
    this.startOverlay.style.display = 'none';

    await this.initAudio();
    await this.loadVoices(this.currentLanguage);

    this.sessionControls.classList.remove('hidden');
    this.kbdHint.style.display = '';

    this.sessionActive = true;
    this.paused        = false;
    this.startTimer();
    this.setState('thinking');
    await this.getAriaResponse('__init__');
  }

  async handleUserMessage(text) {
    if (!text) {
      if (!this.paused) this.startListening();
      return;
    }
    this.userTextLive.textContent = '';

    const hasPending = !!this._pendingUserText;
    const combined   = [this._pendingUserText, text].filter(Boolean).join(' ');
    this._pendingUserText = '';

    if (hasPending) {
      // Update the existing chat bubble rather than adding a duplicate
      this._updateLastUserMessage(combined);
    } else {
      this.addChatMessage('user', combined);
    }

    this.setState('thinking');
    await this.getAriaResponse(combined);
  }

  // Replace the text of the most recent user chat bubble
  _updateLastUserMessage(text) {
    const msgs = this.chatTimeline.querySelectorAll('.user-msg');
    if (msgs.length > 0) {
      const p = msgs[msgs.length - 1].querySelector('.msg-text');
      if (p) { p.textContent = text; return; }
    }
    // Fallback: just add a new bubble
    this.addChatMessage('user', text);
  }

  async getAriaResponse(userMessage) {
    // Create a fresh abort controller for this request
    this._chatAbortController = new AbortController();
    if (userMessage !== '__init__' && userMessage !== '__resume__') {
      this._inFlightUserMessage = userMessage;
    }

    // Safety-net: ensure mic is running during thinking.
    // Uses a delay so that onend (from the previous stop) fires and restarts first.
    // This covers the resume-from-pause case where onend won't fire again.
    setTimeout(() => {
      if (this.state === 'thinking' && !this.paused) {
        try { this.recognition?.start(); } catch {}
      }
    }, 300);

    try {
      const res  = await ariaFetch('/chat', {
        method:  'POST',
        body: JSON.stringify({
          message:  userMessage,
          language: this.currentLanguage,
        }),
        signal: this._chatAbortController.signal,
      });

      const data = await res.json();

      if (res.status === 503 && data.error === 'api_key_missing') {
        const msg = "I can't connect right now — the server API key is missing or invalid. Please check the .env file and restart the server.";
        this.addChatMessage('aria', msg);
        this.setState('idle');
        return;
      }

      if (!res.ok) throw new Error(`Server error: ${res.status}`);

      this._inFlightUserMessage = null;
      this.lastAriaReply = data.reply;
      this.updateMethodLabel(data.method);
      this.addChatMessage('aria', data.reply);
      this.updateMood(data.reply);
      this.speak(data.reply);

      // Show emergency resources if crisis detected
      if (data.urgency === 'crisis') {
        setTimeout(() => this.showEmergencyResources(), 1200);
      }

    } catch (err) {
      if (err.name === 'AbortError') {
        // Save what was being processed so it gets combined with the user's next speech
        if (this._inFlightUserMessage) {
          this._pendingUserText = this._inFlightUserMessage;
          this._inFlightUserMessage = null;
        }
        return;
      }
      console.error('Chat error:', err);
      const msg = "I'm so sorry, I had a little trouble connecting. Please check your internet connection and try again.";
      this.addChatMessage('aria', msg);
      this.setState('idle');
      if (!this.paused) setTimeout(() => this.startListening(), 1000);
    }
  }

  // ── End session ───────────────────────────────────────────

  requestEndSession() {
    if (!this.sessionActive) return;
    this.pause();
    this.endConfirmModal.classList.remove('hidden');
  }

  async doReset() {
    this.paused        = false;
    this.sessionActive = false;
    this.stopSpeaking();
    clearInterval(this._dotsInterval);
    clearTimeout(this._silenceTimer);
    this._intentionalStop = true;
    try { this.recognition?.stop(); } catch {}

    this.stopTimer();
    this.chatTimeline.innerHTML    = '';
    this.userTextLive.textContent  = '';
    this.moodIndicator.textContent = '';
    this.moodIndicator.title       = '';
    this.stateLabel.textContent    = '';

    try { await ariaFetch('/reset', { method: 'POST' }); } catch {}

    // Show start overlay so client can begin a fresh session when ready
    this.sessionControls.classList.add('hidden');
    this.startOverlay.style.display = '';
    this.stateLabel.textContent     = 'Session ended';
    this.methodLabel.classList.add('hidden');
  }
}

window.addEventListener('DOMContentLoaded', () => new AriaApp());
