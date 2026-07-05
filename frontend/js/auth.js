const authForm = document.getElementById('authForm');
const authMessage = document.getElementById('authMessage');
const googleButton = document.getElementById('googleButton');

const showMessage = (type, message) => {
  authMessage.innerHTML = `<div class="alert alert-${type}">${message}</div>`;
};

const storeAuthData = (token, user) => {
  localStorage.setItem('civilens_token', token);
  localStorage.setItem('civilens_user', JSON.stringify(user));
};

const handleSuccessfulAuth = (data) => {
  if (!data?.token) {
    showMessage('danger', 'Authentication completed but no session was returned.');
    return;
  }

  storeAuthData(data.token, data.user);
  showMessage('success', 'Authentication successful. Redirecting to your dashboard...');
  window.location.href = '/dashboard';
};

authForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const name = document.getElementById('nameInput').value;
  const email = document.getElementById('emailInput').value;
  const password = document.getElementById('passwordInput').value;

  try {
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password })
    });

    const data = await response.json();
    if (!response.ok) {
      showMessage('danger', data.message || 'Unable to create an account right now.');
      return;
    }

    handleSuccessfulAuth(data);
  } catch (error) {
    showMessage('danger', 'Unable to create an account right now.');
  }
});

const initializeGoogleAuth = async () => {
  try {
    const response = await fetch('/api/auth/google-config');
    const data = await response.json();

    if (!data.clientId) {
      googleButton.innerHTML = '<div class="alert alert-warning">Google sign-in is not configured yet. Set GOOGLE_CLIENT_ID on the server.</div>';
      return;
    }

    if (!window.google?.accounts?.id) {
      googleButton.innerHTML = '<div class="alert alert-warning">Google sign-in script failed to load.</div>';
      return;
    }

    window.google.accounts.id.initialize({
      client_id: data.clientId,
      callback: async (response) => {
        try {
          const authResponse = await fetch('/api/auth/google', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ credential: response.credential })
          });

          const authData = await authResponse.json();
          if (!authResponse.ok) {
            showMessage('danger', authData.message || 'Google authentication failed.');
            return;
          }

          handleSuccessfulAuth(authData);
        } catch (error) {
          showMessage('danger', 'Google authentication failed.');
        }
      }
    });

    window.google.accounts.id.renderButton(googleButton, {
      theme: 'outline',
      size: 'large',
      width: '100%'
    });
  } catch (error) {
    googleButton.innerHTML = '<div class="alert alert-warning">Unable to load Google sign-in.</div>';
  }
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeGoogleAuth);
} else {
  initializeGoogleAuth();
}
