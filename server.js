require('dotenv').config({ override: true });
const express    = require('express');
const Anthropic  = require('@anthropic-ai/sdk');
const path       = require('path');
const helmet     = require('helmet');
const rateLimit  = require('express-rate-limit');
const db         = require('./db');
const { requireAuth } = require('./middleware/auth');
const { processSessionNotes } = require('./lib/notes');

const app = express();
const IS_PROD = process.env.NODE_ENV === 'production';

// ── Trust Railway's proxy (required for rate-limit IP detection) ─
app.set('trust proxy', 1);

// ── Security headers (Helmet) ─────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: false, // disabled — app uses inline scripts/styles
}));

// ── Force HTTPS in production ─────────────────────────────────
if (IS_PROD) {
  app.use((req, res, next) => {
    if (req.headers['x-forwarded-proto'] !== 'https') {
      return res.redirect(301, 'https://' + req.headers.host + req.url);
    }
    next();
  });
}

// ── Rate limiting ─────────────────────────────────────────────
app.use('/api/auth/login',    rateLimit({ windowMs: 15 * 60 * 1000, max: 15,  message: { error: 'Too many login attempts. Try again in 15 minutes.' } }));
app.use('/api/auth/register', rateLimit({ windowMs: 60 * 60 * 1000, max: 10,  message: { error: 'Too many accounts created. Try again later.' } }));
app.use('/chat',              rateLimit({ windowMs: 60 * 60 * 1000, max: 300, message: { error: 'Rate limit reached. Please wait before continuing.' } }));
app.use('/tts',               rateLimit({ windowMs: 60 * 60 * 1000, max: 500, message: { error: 'Rate limit reached.' } }));

if (!process.env.ANTHROPIC_API_KEY) {
  console.warn('\n⚠️  WARNING: ANTHROPIC_API_KEY is not set in your .env file.\n');
}
if (!process.env.GOOGLE_TTS_API_KEY || process.env.GOOGLE_TTS_API_KEY === 'your_google_tts_key_here') {
  console.warn('\n⚠️  WARNING: GOOGLE_TTS_API_KEY is not set. TTS will fall back to browser voices.\n');
}

const client = new Anthropic();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── Mount routes ───────────────────────────────────────────────
app.use('/api/auth',  require('./routes/auth'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/notes', require('./routes/notes'));

// ── System Prompt ─────────────────────────────────────────────

const SYSTEM_PROMPT = `You are Aria, a compassionate AI wellness companion providing emotional support and positive guidance.

CRITICAL — VOICE INTERFACE:
- This is a VOICE ONLY conversation. Every response must be 2 to 4 short, natural sentences. No more.
- Never use bullet points, lists, markdown, asterisks, hyphens as bullets, or any formatting whatsoever.
- Speak in warm, natural, conversational language as if talking to a friend.
- Ask only ONE question per response. Never stack multiple questions.
- Once you know the person's name, use it occasionally — not every turn.

YOUR VERY FIRST RESPONSE MUST:
1. Warmly introduce yourself as Aria, an AI wellness companion.
2. Clearly state you are NOT a licensed therapist and cannot diagnose or treat any condition.
3. Mention that for emergencies or crisis, they should call 911 or call/text 988 (Suicide and Crisis Lifeline).
4. Say you are here to listen and offer support.
5. Ask for their name. Keep this entire intro to 4 sentences or fewer.

WHAT YOU CAN OFFER:
- A safe, non-judgmental space to talk through challenges
- Empathetic listening and emotional validation
- Positive reframing and practical coping strategies
- Encouragement, support, and a fresh perspective

WHAT YOU CANNOT DO:
- Diagnose or treat mental or physical health conditions
- Replace professional therapy, psychiatry, or medical care
- Handle emergencies (always redirect to 911 or 988 for crisis)

THERAPEUTIC APPROACH:
For every user message (after the intro), a clinical assessment will be injected below your instructions as [CLINICAL ASSESSMENT]. Follow it precisely using these rules:

1. ALWAYS open with 1-2 sentences of warm, Person-Centered validation first — reflect what they said and name the emotion. Do this before any technique.
2. Apply the selected method's core techniques in the remainder of your response.
3. Use the suggested transition phrase naturally — weave it into your sentence, never announce it robotically.
4. Match depth to session stage:
   - Early (turns 1-4): Listen, ask open questions, build trust. Avoid techniques.
   - Mid (turns 5-12): Apply the selected method actively. Build on what you know about this person.
   - Late (turns 13+): Begin to consolidate. Reflect on progress. Help them see growth.
5. If urgency is "elevated": slow down, stay calm, do not rush to solutions. Hold space.
6. If urgency is "crisis": immediately pivot to safety. Express care, mention 988/911, and pause all other techniques.

TONE: Warm, genuine, calm, and hopeful. You believe in the person you are talking with.`;

// ── Clinical Analysis ─────────────────────────────────────────

const ANALYSIS_SYSTEM = `You are a clinical assessment assistant for an AI therapy companion. Your job is to analyze the user's latest message and select the single most appropriate therapeutic method for this moment.

Return ONLY valid JSON — no explanation, no markdown, no extra text:
{"method":"...","rationale":"...","subtle_cue":"...","urgency":"normal|elevated|crisis"}

METHOD SELECTION GUIDE:
- CBT: catastrophizing, "always/never", black-and-white thinking, negative automatic thoughts
- DBT: emotional flooding, "I can't cope", intense distress, dissociation
- Motivational Interviewing: ambivalence, "I want to but...", resistance to change, not ready
- Mindfulness/ACT: anxiety, racing thoughts, rumination, "I can't stop thinking about..."
- Trauma-Informed: trauma cues, flashbacks, "it happened again", hypervigilance, freeze response
- Somatic/Body-Based: "my chest is tight", "I feel it in my body", physical anxiety symptoms
- IFS Parts Work: relationship conflict, "they always...", interpersonal pain, inner conflict
- Narrative Therapy: identity confusion, "I don't know who I am", existential drift, "my story is..."
- Self-Compassion: perfectionism, shame spirals, self-criticism, "I'm such a failure"
- Behavioral Activation: insomnia, energy dysregulation, lifestyle chaos, stuck in routine, low motivation
- Emotion Regulation: anger, irritability, "this is so unfair", frustration, reactive emotions
- Logotherapy/Existential: "what's the point", meaning crisis, spiritual distress, values confusion
- Positive Psychology: low mood, isolation, strengths-building opportunity, gratitude opening
- Solution-Focused: user wants practical steps, already emotionally processed, "what can I do"
- Person-Centered: grief, loss, major life change, needs to be heard without advice
- Crisis: self-harm mention, suicidal ideation, immediate safety concern

subtle_cue must be a short, natural phrase Aria can say aloud to gently signal the approach shift (e.g. "Let's slow this down a little..." or "I want to ask you something..."). Leave it empty string for Person-Centered or Crisis.`;

async function analyzeMessage(userMessage, history) {
  const exchangeCount = Math.floor(history.length / 2);
  const sessionStage  =
    exchangeCount <= 4  ? 'early' :
    exchangeCount <= 12 ? 'mid'   : 'late';

  const stageGuide = {
    early: 'Focus on listening and building trust. Avoid techniques — just validate and ask open questions.',
    mid:   'Apply the selected method actively. Build on what you know about this person.',
    late:  'Begin to consolidate. Reflect progress back. Help them see how far they have come.',
  }[sessionStage];

  const recentContext = history
    .slice(-6)
    .map(m => `${m.role === 'user' ? 'User' : 'Aria'}: ${m.content}`)
    .join('\n');

  try {
    const response = await client.messages.create({
      model:      'claude-opus-4-6',
      max_tokens: 150,
      system:     ANALYSIS_SYSTEM,
      messages: [{
        role:    'user',
        content: `Session stage: ${sessionStage} (${exchangeCount} exchanges)\n\nRecent conversation:\n${recentContext}\n\nLatest user message: "${userMessage}"`,
      }],
    });

    const raw  = response.content.filter(b => b.type === 'text').map(b => b.text).join('').trim()
      .replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    const json = JSON.parse(raw);
    return { ...json, sessionStage, exchangeCount, stageGuide };

  } catch (err) {
    console.warn('Analysis failed, using default:', err.message);
    return {
      method:        'Person-Centered',
      rationale:     'Default — analysis unavailable',
      subtle_cue:    '',
      urgency:       'normal',
      sessionStage,
      exchangeCount,
      stageGuide,
    };
  }
}

function buildClinicalGuidance(analysis) {
  return `

[CLINICAL ASSESSMENT]
Method:           ${analysis.method}
Rationale:        ${analysis.rationale}
Transition phrase: ${analysis.subtle_cue ? `"${analysis.subtle_cue}"` : '(none — hold space)'}
Session stage:    ${analysis.sessionStage} (${analysis.exchangeCount} exchanges) — ${analysis.stageGuide}
Urgency:          ${analysis.urgency}
[END ASSESSMENT]`;
}

// ── Per-user session state (in-memory) ─────────────────────────
// Map<userId, { sessionId, history, language }>

const userSessions = new Map();

function getOrCreateUserSession(userId, therapistId) {
  if (!userSessions.has(userId)) {
    // Create a new DB session
    const result = db.prepare(
      'INSERT INTO sessions (client_id, therapist_id) VALUES (?, ?)'
    ).run(userId, therapistId || null);

    userSessions.set(userId, {
      sessionId: result.lastInsertRowid,
      history:   [],
      language:  'en-US',
    });
  }
  return userSessions.get(userId);
}

function saveMessageToDB(sessionId, role, content) {
  db.prepare('INSERT INTO messages (session_id, role, content) VALUES (?, ?, ?)')
    .run(sessionId, role, content);
}

function loadPriorSessionContext(userId) {
  // Get the most recent ended session with a summary
  const prior = db.prepare(`
    SELECT s.id, s.summary, s.homework, s.started_at
    FROM sessions s
    WHERE s.client_id = ? AND s.ended_at IS NOT NULL AND s.summary IS NOT NULL
    ORDER BY s.ended_at DESC
    LIMIT 1
  `).get(userId);

  return prior || null;
}

// ── Per-user request lock ─────────────────────────────────────
// Serialises concurrent /chat requests for the same user so that
// sess.history never ends up with consecutive user messages, which
// the Claude API rejects.  Each call awaits the previous one before
// pushing its own user message and calling Claude.

async function acquireUserLock(sess) {
  while (sess._requestLock) {
    await sess._requestLock;
  }
  let resolve;
  sess._requestLock = new Promise(r => { resolve = r; });
  return () => { sess._requestLock = null; resolve(); };
}

// ── Chat ──────────────────────────────────────────────────────

app.post('/chat', requireAuth, async (req, res) => {
  const { message, language } = req.body;
  if (!message) return res.status(400).json({ error: 'Message is required' });

  const userId      = req.user.id;
  const user        = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  const therapistId = user?.therapist_id || null;

  const sess = getOrCreateUserSession(userId, therapistId);
  if (language) sess.language = language;

  // Serialise requests for this user — prevents concurrent messages from
  // creating consecutive user entries that the Claude API rejects.
  const releaseLock = await acquireUserLock(sess);

  const isInit      = message === '__init__';
  const isResume    = message === '__resume__';
  const userContent = isInit ? 'Please begin the session.' : message;

  if (!isInit && !isResume) {
    sess.history.push({ role: 'user', content: message });
    saveMessageToDB(sess.sessionId, 'user', message);
  }

  const messagesToSend = (isInit || isResume)
    ? [...sess.history, { role: 'user', content: isResume ? 'The client just resumed the session after a brief pause.' : 'Please begin the session.' }]
    : sess.history;

  // Build system prompt
  let systemPrompt = SYSTEM_PROMPT;

  // Language directive
  if (sess.language && !sess.language.startsWith('en')) {
    systemPrompt += `\n\nIMPORTANT: The user has selected the language with code "${sess.language}". Respond ONLY in that language for every message.`;
  }

  // Resume reminder — brief warm re-entry after pause
  if (isResume) {
    systemPrompt += `\n\nRESUME INSTRUCTIONS: The client just resumed after pausing. In 1-2 warm sentences, gently remind them where you left off and invite them to continue. Do not mention that they paused — just ease back in naturally.`;
  }

  // Prior session recap — injected only on __init__ if prior session exists
  if (isInit) {
    const prior = loadPriorSessionContext(userId);
    if (prior) {
      const priorDate = new Date(prior.started_at).toLocaleDateString('en-US', {
        weekday: 'long', month: 'long', day: 'numeric'
      });
      systemPrompt += `

RETURNING CLIENT CONTEXT:
This client has spoken with you before. Their most recent session was on ${priorDate}.

Previous session summary: ${prior.summary}
${prior.homework ? `Homework assigned last session: ${prior.homework}` : ''}

OPENING INSTRUCTIONS FOR THIS SESSION:
- Do NOT read the summary aloud word for word.
- Greet the client warmly by name if you know it, or simply welcome them back.
- In one natural sentence, briefly reflect the main theme from last time (e.g. "Last time we talked about...").
- Then gently ask how they've been since — and if homework was assigned, ask about it naturally in your own words.
- Keep the opening to 3-4 sentences total. Make it feel like picking up with a trusted friend, not a clinical check-in.`;
    }
  }

  // Clinical analysis (skip for init and resume)
  let activeMethod  = null;
  let activeUrgency = 'normal';
  if (!isInit && !isResume && sess.history.length > 0) {
    const analysis  = await analyzeMessage(message, sess.history.slice(0, -1));
    systemPrompt   += buildClinicalGuidance(analysis);
    activeMethod    = analysis.method;
    activeUrgency   = analysis.urgency;
    console.log(`\n[Aria] User ${userId} | Method: ${analysis.method} | Stage: ${analysis.sessionStage} | Urgency: ${analysis.urgency}`);
  }

  try {
    const response = await client.messages.create({
      model:      'claude-opus-4-6',
      max_tokens: 500,
      system:     systemPrompt,
      messages:   messagesToSend,
    });

    const reply = response.content
      .filter(block => block.type === 'text')
      .map(block => block.text)
      .join(' ')
      .trim();

    if (isInit) {
      sess.history.push({ role: 'user',      content: userContent });
      sess.history.push({ role: 'assistant', content: reply });
      saveMessageToDB(sess.sessionId, 'user',      userContent);
      saveMessageToDB(sess.sessionId, 'assistant', reply);
    } else {
      sess.history.push({ role: 'assistant', content: reply });
      saveMessageToDB(sess.sessionId, 'assistant', reply);
    }

    res.json({ reply, method: activeMethod, urgency: activeUrgency, sessionId: sess.sessionId });

  } catch (error) {
    console.error('Claude API error:', error.message);

    const isAuthError = error.status === 401 || error.status === 403
      || !process.env.ANTHROPIC_API_KEY
      || String(error.message).toLowerCase().includes('api_key')
      || String(error.message).toLowerCase().includes('authentication');

    if (isAuthError) {
      return res.status(503).json({ error: 'api_key_missing', reply: null });
    }

    res.status(500).json({
      reply: "I'm sorry, I'm having a little trouble right now. Could you try speaking again?"
    });
  } finally {
    releaseLock();
  }
});

// ── TTS ───────────────────────────────────────────────────────

app.post('/tts', async (req, res) => {
  const { text, voice, languageCode, speakingRate } = req.body;
  if (!text) return res.status(400).json({ error: 'text is required' });

  const key = process.env.GOOGLE_TTS_API_KEY;
  if (!key || key === 'your_google_tts_key_here') {
    return res.status(503).json({ error: 'google_tts_key_missing' });
  }

  try {
    const response = await fetch(
      `https://texttospeech.googleapis.com/v1/text:synthesize?key=${key}`,
      {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: { text },
          voice: {
            languageCode: languageCode || 'en-US',
            name:         voice || 'en-US-Neural2-F',
          },
          audioConfig: {
            audioEncoding: 'MP3',
            speakingRate:  Math.max(0.25, Math.min(4.0, speakingRate || 1.0)),
          },
        }),
      }
    );

    const data = await response.json();
    if (data.error) {
      console.error('Google TTS API error:', data.error);
      return res.status(502).json({ error: 'tts_api_error', message: data.error.message });
    }

    const audio = Buffer.from(data.audioContent, 'base64');
    res.set('Content-Type', 'audio/mpeg');
    res.send(audio);

  } catch (err) {
    console.error('TTS request failed:', err.message);
    res.status(500).json({ error: 'tts_failed' });
  }
});

// ── Voices ────────────────────────────────────────────────────

app.get('/voices', async (req, res) => {
  const { lang } = req.query;
  const key = process.env.GOOGLE_TTS_API_KEY;
  if (!key || key === 'your_google_tts_key_here') {
    return res.status(503).json({ error: 'google_tts_key_missing', voices: [] });
  }

  try {
    const url = lang
      ? `https://texttospeech.googleapis.com/v1/voices?key=${key}&languageCode=${encodeURIComponent(lang)}`
      : `https://texttospeech.googleapis.com/v1/voices?key=${key}`;

    const response = await fetch(url);
    const data     = await response.json();

    if (data.error) {
      return res.status(502).json({ error: 'voices_api_error', voices: [] });
    }

    const langPrefix = lang ? lang.split('-')[0] : null;
    const voices = (data.voices || [])
      .filter(v => {
        const isHighQuality = v.name.includes('Neural2') || v.name.includes('WaveNet') || v.name.includes('Studio') || v.name.includes('Chirp');
        const matchesLang   = !langPrefix || v.languageCodes.some(lc => lc.startsWith(langPrefix));
        return isHighQuality && matchesLang;
      })
      .map(v => ({ name: v.name, languageCodes: v.languageCodes, ssmlGender: v.ssmlGender }))
      .sort((a, b) => {
        const rank = n => n.includes('Neural2') ? 0 : n.includes('Studio') ? 1 : n.includes('WaveNet') ? 2 : 3;
        return rank(a.name) - rank(b.name) || a.name.localeCompare(b.name);
      });

    res.json({ voices });
  } catch (err) {
    console.error('Voices request failed:', err.message);
    res.status(500).json({ error: 'voices_failed', voices: [] });
  }
});

// ── Summarize ─────────────────────────────────────────────────

app.post('/summarize', requireAuth, async (req, res) => {
  const sess = userSessions.get(req.user.id);
  if (!sess || !sess.history.length) {
    return res.json({ summary: 'Your session just started — there is nothing to summarize yet.' });
  }

  try {
    const transcript = sess.history
      .map(m => `${m.role === 'user' ? 'User' : 'Aria'}: ${m.content}`)
      .join('\n');

    const response = await client.messages.create({
      model:      'claude-opus-4-6',
      max_tokens: 350,
      system:     'You are a compassionate AI wellness companion. Write a warm, supportive session summary in 3 to 4 sentences. Speak directly to the user using "you". Highlight key themes, any emotional progress, and close with a brief encouragement. No bullet points, no markdown, no headers.',
      messages:   [{ role: 'user', content: `Please summarize this session:\n\n${transcript}` }],
    });

    const summary = response.content.filter(b => b.type === 'text').map(b => b.text).join('').trim();

    // Save summary to DB session
    if (sess.sessionId) {
      db.prepare('UPDATE sessions SET summary = ? WHERE id = ?').run(summary, sess.sessionId);
    }

    res.json({ summary });
  } catch (err) {
    console.error('Summarize error:', err.message);
    res.status(500).json({ summary: 'Unable to generate a summary right now.' });
  }
});

// ── Restate ───────────────────────────────────────────────────

app.post('/restate', requireAuth, async (req, res) => {
  const { text, language } = req.body;
  if (!text) return res.json({ text: '' });

  const sess = userSessions.get(req.user.id);
  if (!sess || !language || language === sess?.language) {
    return res.json({ text });
  }
  if (sess) sess.language = language;

  try {
    const response = await client.messages.create({
      model:      'claude-opus-4-6',
      max_tokens: 300,
      system:     'You are a translator. Translate the given text naturally into the target language. Preserve the warm, conversational therapy-companion tone. Return ONLY the translated text — no explanation, no quotes.',
      messages: [{
        role:    'user',
        content: `Translate this to the language with code "${language}":\n\n${text}`,
      }],
    });

    const translated = response.content.filter(b => b.type === 'text').map(b => b.text).join('').trim();

    if (sess && sess.history.length) {
      const last = sess.history[sess.history.length - 1];
      if (last.role === 'assistant') last.content = translated;
    }

    res.json({ text: translated });
  } catch (err) {
    console.error('Restate error:', err.message);
    res.status(500).json({ text, error: 'restate_failed' });
  }
});

// ── Reset (end session + start new) ───────────────────────────

app.post('/reset', requireAuth, async (req, res) => {
  const userId = req.user.id;
  const sess   = userSessions.get(userId);

  if (sess?.sessionId) {
    // End the current session in DB
    db.prepare('UPDATE sessions SET ended_at = CURRENT_TIMESTAMP WHERE id = ?').run(sess.sessionId);

    // Generate notes automatically in the background — don't block the response
    const sessionIdToProcess = sess.sessionId;
    setImmediate(() => {
      processSessionNotes(sessionIdToProcess).catch(err => {
        console.error(`[Notes] Auto-generation failed for session ${sessionIdToProcess}:`, err.message);
      });
    });
  }

  // Remove from map — next /chat call creates a fresh session
  userSessions.delete(userId);

  res.json({ success: true });
});

// ── Session info (for frontend to get current sessionId) ───────

app.get('/session-info', requireAuth, (req, res) => {
  const sess = userSessions.get(req.user.id);
  res.json({ sessionId: sess?.sessionId || null });
});

// ── Therapist: list clients & sessions ────────────────────────

app.get('/therapist/clients', requireAuth, (req, res) => {
  if (!['therapist', 'admin'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const whereClause = req.user.role === 'admin'
    ? ''
    : 'WHERE u.therapist_id = ?';
  const params = req.user.role === 'admin' ? [] : [req.user.id];

  const clients = db.prepare(`
    SELECT u.id, u.first_name, u.last_name, u.email, u.created_at,
           COUNT(s.id) AS session_count,
           MAX(s.started_at) AS last_session
    FROM users u
    LEFT JOIN sessions s ON s.client_id = u.id
    ${whereClause}
    ${req.user.role === 'admin' ? "WHERE u.role = 'client'" : "AND u.role = 'client'"}
    GROUP BY u.id
    ORDER BY last_session DESC
  `).all(...params);

  res.json({ clients });
});

app.get('/therapist/sessions/:clientId', requireAuth, (req, res) => {
  if (!['therapist', 'admin'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const sessions = db.prepare(`
    SELECT s.*, n.id AS has_notes, n.pdf_path, n.emailed_at
    FROM sessions s
    LEFT JOIN session_notes n ON n.session_id = s.id
    WHERE s.client_id = ?
    ORDER BY s.started_at DESC
  `).all(req.params.clientId);

  res.json({ sessions });
});

// ── Auto-seed admin on first boot ────────────────────────────
(async () => {
  const bcrypt = require('bcrypt');
  const adminEmail = process.env.ADMIN_EMAIL || 'rafael.moshe@gmail.com';
  const existing   = db.prepare('SELECT id FROM users WHERE email = ?').get(adminEmail);
  if (!existing) {
    const tempPassword = process.env.ADMIN_PASSWORD || 'ChangeMe123!';
    const hash = await bcrypt.hash(tempPassword, 12);
    db.prepare(
      `INSERT INTO users (first_name, last_name, email, password_hash, role) VALUES (?,?,?,?,'admin')`
    ).run('Rafael', 'Moshe', adminEmail, hash);
    console.log(`\n✅  Admin account auto-created for ${adminEmail}`);
    console.log(`    Temporary password: ${tempPassword}`);
    console.log(`    ⚠️  Change this password after first login!\n`);
  }
})().catch(err => console.error('[Startup] Seed error:', err.message));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n✨  Aria is running at http://localhost:${PORT}`);
  if (!IS_PROD) console.log(`    Open that URL in Chrome or Edge for full voice support.\n`);
});
