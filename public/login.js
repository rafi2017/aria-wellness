// ── Tab switching ──────────────────────────────────────────────
document.getElementById('tab-login').addEventListener('click', () => {
  document.getElementById('tab-login').classList.add('active');
  document.getElementById('tab-register').classList.remove('active');
  document.getElementById('panel-login').classList.add('active');
  document.getElementById('panel-register').classList.remove('active');
});

document.getElementById('tab-register').addEventListener('click', () => {
  document.getElementById('tab-register').classList.add('active');
  document.getElementById('tab-login').classList.remove('active');
  document.getElementById('panel-register').classList.add('active');
  document.getElementById('panel-login').classList.remove('active');
});

// ── Redirect if already logged in ─────────────────────────────
const token = localStorage.getItem('aria_token');
const role  = localStorage.getItem('aria_role');
if (token) {
  if (role === 'therapist' || role === 'admin') {
    window.location.href = '/dashboard.html';
  } else {
    window.location.href = '/';
  }
}

// ── Helpers ───────────────────────────────────────────────────
function showError(elId, msg) {
  const el = document.getElementById(elId);
  el.textContent = msg;
  el.classList.add('show');
}
function hideError(elId) {
  const el = document.getElementById(elId);
  el.classList.remove('show');
}

function storeSession(data) {
  localStorage.setItem('aria_token',      data.token);
  localStorage.setItem('aria_role',       data.user.role);
  localStorage.setItem('aria_user_id',    data.user.id);
  localStorage.setItem('aria_first_name', data.user.first_name);
  localStorage.setItem('aria_last_name',  data.user.last_name);
  localStorage.setItem('aria_email',      data.user.email);
}

// ── Login ─────────────────────────────────────────────────────
document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  hideError('login-error');

  const btn      = document.getElementById('login-btn');
  btn.disabled   = true;
  btn.textContent = 'Signing in…';

  const email    = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;

  try {
    const res  = await fetch('/api/auth/login', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ email, password }),
    });
    const data = await res.json();

    if (!res.ok) {
      showError('login-error', data.error || 'Login failed.');
      btn.disabled    = false;
      btn.textContent = 'Sign In';
      return;
    }

    storeSession(data);

    if (data.user.role === 'therapist' || data.user.role === 'admin') {
      window.location.href = '/dashboard.html';
    } else {
      window.location.href = '/';
    }
  } catch {
    showError('login-error', 'Network error. Please try again.');
    btn.disabled    = false;
    btn.textContent = 'Sign In';
  }
});

// ── Register ──────────────────────────────────────────────────
document.getElementById('register-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  hideError('register-error');

  const btn      = document.getElementById('register-btn');
  btn.disabled   = true;
  btn.textContent = 'Creating account…';

  const first_name = document.getElementById('reg-first').value.trim();
  const last_name  = document.getElementById('reg-last').value.trim();
  const email      = document.getElementById('reg-email').value.trim();
  const password   = document.getElementById('reg-password').value;

  try {
    const res  = await fetch('/api/auth/register', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ first_name, last_name, email, password }),
    });
    const data = await res.json();

    if (!res.ok) {
      showError('register-error', data.error || 'Registration failed.');
      btn.disabled    = false;
      btn.textContent = 'Create Account';
      return;
    }

    storeSession(data);
    window.location.href = '/';
  } catch {
    showError('register-error', 'Network error. Please try again.');
    btn.disabled    = false;
    btn.textContent = 'Create Account';
  }
});
