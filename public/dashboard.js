// ── Auth guard ────────────────────────────────────────────────
const token     = localStorage.getItem('aria_token');
const role      = localStorage.getItem('aria_role');
const firstName = localStorage.getItem('aria_first_name');
const lastName  = localStorage.getItem('aria_last_name');
const email     = localStorage.getItem('aria_email');

if (!token || (role !== 'therapist' && role !== 'admin')) {
  window.location.href = '/login.html';
}

// ── Populate header ───────────────────────────────────────────
document.getElementById('dash-user-name').textContent  = `${firstName} ${lastName}`;
document.getElementById('dash-user-email').textContent = email || '';
document.getElementById('dash-role-label').textContent = role === 'admin' ? 'Administrator' : 'Therapist Portal';

if (role === 'admin') {
  document.getElementById('tab-admin').style.display = '';
}

// ── Auth fetch helper ─────────────────────────────────────────
async function apiFetch(url, opts = {}) {
  const headers = { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}`, ...(opts.headers || {}) };
  const res = await fetch(url, { ...opts, headers });
  if (res.status === 401) { localStorage.clear(); window.location.href = '/login.html'; }
  return res;
}

// ── Tab switching ─────────────────────────────────────────────
document.querySelectorAll('.dash-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.dash-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.dash-panel').forEach(p => p.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(`panel-${tab.dataset.panel}`).classList.add('active');
    if (tab.dataset.panel === 'admin') loadAllUsers();
  });
});

// ── Logout ────────────────────────────────────────────────────
document.getElementById('logout-btn').addEventListener('click', () => {
  localStorage.clear();
  window.location.href = '/login.html';
});

// ── State ─────────────────────────────────────────────────────
let selectedClientId   = null;
let selectedClientName = null;
let selectedSessionId  = null;

// ── Load clients ──────────────────────────────────────────────
async function loadClients() {
  try {
    const res  = await apiFetch('/therapist/clients');
    const data = await res.json();
    renderClients(data.clients || []);
  } catch {
    document.getElementById('client-list-body').innerHTML =
      '<div class="empty-state">Failed to load clients.</div>';
  }
}

function renderClients(clients) {
  const el = document.getElementById('client-list-body');
  if (!clients.length) {
    el.innerHTML = '<div class="empty-state">No clients assigned yet.</div>';
    return;
  }

  const rows = clients.map(c => `
    <tr>
      <td><strong>${c.first_name} ${c.last_name}</strong></td>
      <td>${c.email}</td>
      <td>${c.session_count || 0} session${c.session_count !== 1 ? 's' : ''}</td>
      <td>${c.last_session ? new Date(c.last_session).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Never'}</td>
      <td>
        <button class="action-link action-link-blue" onclick="openClient(${c.id}, '${escHtml(c.first_name)} ${escHtml(c.last_name)}')">
          View Sessions
        </button>
      </td>
    </tr>
  `).join('');

  el.innerHTML = `
    <table>
      <thead><tr><th>Name</th><th>Email</th><th>Sessions</th><th>Last Session</th><th></th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

// ── Open client sessions ───────────────────────────────────────
window.openClient = async function(clientId, name) {
  selectedClientId   = clientId;
  selectedClientName = name;

  document.getElementById('client-list-card').style.display  = 'none';
  document.getElementById('session-list-card').style.display = '';
  document.getElementById('notes-card').style.display        = 'none';
  document.getElementById('session-list-title').textContent  = `${name} — Sessions`;
  document.getElementById('session-list-body').innerHTML     = '<div class="empty-state"><span class="spinner"></span> Loading…</div>';

  try {
    const res  = await apiFetch(`/therapist/sessions/${clientId}`);
    const data = await res.json();
    renderSessions(data.sessions || []);
  } catch {
    document.getElementById('session-list-body').innerHTML = '<div class="empty-state">Failed to load sessions.</div>';
  }
};

function renderSessions(sessions) {
  const el = document.getElementById('session-list-body');
  if (!sessions.length) {
    el.innerHTML = '<div class="empty-state">No sessions recorded.</div>';
    return;
  }

  el.innerHTML = sessions.map(s => {
    const dateStr = new Date(s.started_at).toLocaleString('en-US', {
      weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
      hour: 'numeric', minute: '2-digit'
    });
    const duration = s.ended_at
      ? Math.round((new Date(s.ended_at) - new Date(s.started_at)) / 60000) + ' min'
      : 'In progress';

    const hasNotes = !!s.has_notes;
    const emailed  = !!s.emailed_at;

    return `
      <div class="session-list-item">
        <div>
          <div class="session-date">${dateStr}</div>
          <div class="session-meta">${duration}
            ${hasNotes ? `&nbsp;·&nbsp;<span class="badge badge-green">Notes saved</span>` : ''}
            ${emailed  ? `&nbsp;·&nbsp;<span class="badge badge-blue">Emailed</span>` : ''}
          </div>
        </div>
        <div>
          ${hasNotes
            ? `<button class="action-link action-link-blue" onclick="viewNotes(${s.id})">View Notes</button>`
            : ''}
          ${s.ended_at
            ? `<button class="action-link action-link-green" onclick="generateNotes(${s.id}, ${!hasNotes})">
                ${hasNotes ? 'Regenerate' : 'Generate Notes'}
               </button>`
            : ''}
        </div>
      </div>`;
  }).join('');
}

document.getElementById('back-to-clients').addEventListener('click', () => {
  document.getElementById('client-list-card').style.display  = '';
  document.getElementById('session-list-card').style.display = 'none';
  document.getElementById('notes-card').style.display        = 'none';
});

document.getElementById('back-to-sessions').addEventListener('click', () => {
  document.getElementById('session-list-card').style.display = '';
  document.getElementById('notes-card').style.display        = 'none';
});

// ── Generate notes ────────────────────────────────────────────
window.generateNotes = async function(sessionId, emailClient) {
  const btn = event.target;
  btn.disabled    = true;
  btn.textContent = 'Generating…';

  try {
    const res  = await apiFetch('/api/notes/generate', {
      method: 'POST',
      body:   JSON.stringify({ session_id: sessionId, email_client: emailClient }),
    });
    const data = await res.json();

    if (!res.ok) throw new Error(data.error || 'Failed');

    // Refresh sessions
    const sessRes  = await apiFetch(`/therapist/sessions/${selectedClientId}`);
    const sessData = await sessRes.json();
    renderSessions(sessData.sessions || []);

    if (data.emailed) alert('Notes generated and emailed to client.');
    else              viewNotes(sessionId);

  } catch (err) {
    alert('Error generating notes: ' + err.message);
    btn.disabled    = false;
    btn.textContent = 'Generate Notes';
  }
};

// ── View notes ────────────────────────────────────────────────
window.viewNotes = async function(sessionId) {
  selectedSessionId = sessionId;

  document.getElementById('session-list-card').style.display = 'none';
  document.getElementById('notes-card').style.display        = '';
  document.getElementById('notes-body').innerHTML            = '<div class="empty-state"><span class="spinner"></span> Loading notes…</div>';
  document.getElementById('notes-actions').innerHTML         = '';

  try {
    const res  = await apiFetch(`/api/notes/session/${sessionId}`);
    const data = await res.json();

    if (!res.ok) throw new Error(data.error || 'Not found');
    renderNotes(data.note);
  } catch (err) {
    document.getElementById('notes-body').innerHTML = `<div class="empty-state">Could not load notes: ${err.message}</div>`;
  }
};

function renderNotes(note) {
  const sections = [
    ['1. Session Basics & Context',          note.additional_notes],
    ['2. Presenting Focus',                  note.presenting_problem],
    ['3. Subjective Report',                 note.mental_status],
    ['5. Symptoms and Functioning',          note.symptoms_functioning],
    ['7. Session Process',                   note.session_process],
    ['8. Interventions Used',               note.interventions],
    ['9. Clinical Assessment',              note.response_to_tx],
    ['10. Homework',                         note.homework_assigned],
    ['10. Plan for Next Session',            note.plan_next_session],
  ];

  document.getElementById('notes-body').innerHTML = sections.map(([title, content]) => `
    <div class="note-section">
      <h3>${title}</h3>
      <p>${escHtml(content || 'Not documented.')}</p>
    </div>
  `).join('');

  const actions = document.getElementById('notes-actions');
  actions.innerHTML = '';

  if (note.pdf_path) {
    const dlBtn = document.createElement('button');
    dlBtn.className   = 'action-link action-link-blue';
    dlBtn.textContent = 'Download PDF';
    dlBtn.onclick     = () => {
      const a    = document.createElement('a');
      a.href     = `/api/notes/download/${note.pdf_path}`;
      a.download = note.pdf_path;
      // Need auth header — open in new tab (server will serve it)
      window.open(`/api/notes/download/${note.pdf_path}?token=${token}`, '_blank');
    };
    actions.appendChild(dlBtn);
  }

  const emailBtn = document.createElement('button');
  emailBtn.className   = 'action-link action-link-green';
  emailBtn.textContent = note.emailed_at ? 'Re-send to Client' : 'Email to Client';
  emailBtn.onclick     = () => emailNotes(note.session_id, emailBtn);
  actions.appendChild(emailBtn);

  const regenBtn = document.createElement('button');
  regenBtn.className   = 'action-link action-link-red';
  regenBtn.textContent = 'Regenerate Notes';
  regenBtn.onclick     = () => generateNotes(note.session_id, false);
  actions.appendChild(regenBtn);
}

async function emailNotes(sessionId, btn) {
  btn.disabled    = true;
  btn.textContent = 'Sending…';
  try {
    const res  = await apiFetch('/api/notes/generate', {
      method: 'POST',
      body:   JSON.stringify({ session_id: sessionId, email_client: true }),
    });
    const data = await res.json();
    if (data.emailed) {
      btn.textContent = 'Sent!';
      setTimeout(() => { btn.textContent = 'Re-send to Client'; btn.disabled = false; }, 2000);
    } else {
      btn.textContent = 'Send failed';
      btn.disabled = false;
    }
  } catch {
    btn.textContent = 'Send failed';
    btn.disabled = false;
  }
}

// ── Admin: load all users ──────────────────────────────────────
async function loadAllUsers() {
  try {
    const res  = await apiFetch('/api/admin/users');
    const data = await res.json();
    renderAllUsers(data.users || []);
  } catch {
    document.getElementById('all-users-body').innerHTML = '<div class="empty-state">Failed to load users.</div>';
  }
}

function renderAllUsers(users) {
  const el = document.getElementById('all-users-body');
  if (!users.length) { el.innerHTML = '<div class="empty-state">No users yet.</div>'; return; }

  const roleBadge = r =>
    r === 'admin'     ? '<span class="badge badge-purple">Admin</span>' :
    r === 'therapist' ? '<span class="badge badge-blue">Therapist</span>' :
                        '<span class="badge badge-gray">Client</span>';

  el.innerHTML = `
    <table>
      <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Therapist</th><th>Joined</th><th></th></tr></thead>
      <tbody>
        ${users.map(u => `
          <tr>
            <td>${escHtml(u.first_name)} ${escHtml(u.last_name)}</td>
            <td>${escHtml(u.email)}</td>
            <td>${roleBadge(u.role)}</td>
            <td>${u.therapist_first ? `${escHtml(u.therapist_first)} ${escHtml(u.therapist_last)}` : '—'}</td>
            <td>${new Date(u.created_at).toLocaleDateString()}</td>
            <td>
              ${u.role === 'client' ? `<button class="action-link action-link-blue" onclick="openClient(${u.id}, '${escHtml(u.first_name)} ${escHtml(u.last_name)}')">Sessions</button>` : ''}
            </td>
          </tr>`).join('')}
      </tbody>
    </table>`;
}

// ── Admin: create user form ────────────────────────────────────
document.getElementById('create-user-form').addEventListener('submit', async e => {
  e.preventDefault();
  const msg = document.getElementById('cu-msg');
  msg.className = 'span2 admin-msg';

  const body = {
    first_name: document.getElementById('cu-first').value.trim(),
    last_name:  document.getElementById('cu-last').value.trim(),
    email:      document.getElementById('cu-email').value.trim(),
    password:   document.getElementById('cu-password').value,
    role:       document.getElementById('cu-role').value,
  };

  try {
    const res  = await apiFetch('/api/admin/users', { method: 'POST', body: JSON.stringify(body) });
    const data = await res.json();
    if (!res.ok) {
      msg.textContent = data.error || 'Failed.';
      msg.className += ' err';
    } else {
      msg.textContent = `Account created for ${body.first_name} ${body.last_name}.`;
      msg.className += ' ok';
      document.getElementById('create-user-form').reset();
      loadAllUsers();
    }
  } catch {
    msg.textContent = 'Network error.';
    msg.className += ' err';
  }
});

// ── Utility ───────────────────────────────────────────────────
function escHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ── Download PDF with token in query string ────────────────────
// Update notes download route to also accept ?token= param
// (handled server-side in a follow-up if needed)

// ── Init ──────────────────────────────────────────────────────
loadClients();
