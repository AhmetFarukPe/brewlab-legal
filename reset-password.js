// Sets a new CofyLab password from the link in the "forgot password" e-mail:
//   reset-password.html?token_hash=…&type=recovery
// The link works once and is only used when the new password is saved, so a
// mail scanner that opens it does not spend it.
(function () {
  'use strict';

  const api = 'https://rrmcylmjkddpmrxdxmgj.supabase.co/auth/v1';
  // Publishable: it is in the app too, and gives no access by itself.
  const key = 'sb_publishable_zV7RODedW2tlHHO0ZaSUNA_YijlzjFS';
  const minimum = 8;

  const $ = (id) => document.getElementById(id);
  const query = new URLSearchParams(location.search);
  const hash = query.get('type') === 'recovery' ? query.get('token_hash') : null;
  // Out of the address bar and the history.
  history.replaceState(null, '', location.pathname);

  /** The signed-in token once the link has been used: a retry keeps it. */
  let session = null;

  function say(title, lead) {
    $('title').textContent = title;
    $('lead').textContent = lead;
    $('form').hidden = true;
  }

  function expired() {
    say(
      'This link no longer works',
      'Links work once and only for a short time. In CofyLab, tap ' +
        '“Forgot password?” to get a new one.'
    );
  }

  async function call(path, method, body, token) {
    const response = await fetch(api + path, {
      method,
      headers: Object.assign(
        { apikey: key, 'Content-Type': 'application/json' },
        token ? { Authorization: 'Bearer ' + token } : {}
      ),
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, status: response.status, data };
  }

  if (!hash) {
    expired();
    return;
  }
  $('form').hidden = false;

  $('show').addEventListener('change', () => {
    const type = $('show').checked ? 'text' : 'password';
    $('next').type = type;
    $('again').type = type;
  });

  $('form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const next = $('next').value;
    $('error').textContent = '';
    if (next.length < minimum) {
      $('error').textContent = 'Use at least ' + minimum + ' characters.';
      return;
    }
    if (next !== $('again').value) {
      $('error').textContent = 'The two passwords are not the same.';
      return;
    }
    $('save').disabled = true;
    $('save').textContent = 'Saving…';
    try {
      if (!session) {
        const link = await call('/verify', 'POST', {
          type: 'recovery',
          token_hash: hash,
        });
        if (link.status >= 500 || link.status === 429) throw new Error('busy');
        if (!link.ok || !link.data.access_token) {
          expired();
          return;
        }
        session = link.data.access_token;
      }
      const saved = await call('/user', 'PUT', { password: next }, session);
      if (!saved.ok) {
        $('error').textContent =
          saved.data.error_code === 'same_password'
            ? 'That is your current password. Choose a new one.'
            : saved.data.error_code === 'weak_password'
            ? 'That password is too easy to guess. Try a longer one.'
            : 'Could not save it. Please try again.';
        return;
      }
      $('form').reset();
      say(
        'Your password is changed',
        'Open CofyLab and sign in with your new password.'
      );
    } catch (_) {
      $('error').textContent = 'No connection. Please try again.';
    } finally {
      $('save').disabled = false;
      $('save').textContent = 'Save password';
    }
  });
})();
