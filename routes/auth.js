const express = require('express');
const router = express.Router();
const { getAuthHeader, getAuthHeaderWithParams, SANDBOX_BASE } = require('../lib/oauth');

// GET /auth/status - Check if user is authenticated
router.get('/status', (req, res) => {
  res.json({ authenticated: !!req.session.accessToken });
});

// GET /auth/login - Step 1: Get request token, return authorize URL
router.get('/login', async (req, res) => {
  try {
    const requestTokenUrl = `${SANDBOX_BASE}/oauth/request_token`;
    const authHeader = getAuthHeader('GET', requestTokenUrl);
    const url = `${requestTokenUrl}?oauth_callback=oob`;

    const response = await fetch(url, {
      method: 'GET',
      headers: { ...authHeader },
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Request token failed (${response.status}): ${body}`);
    }

    const body = await response.text();
    const params = new URLSearchParams(body);
    const requestToken = params.get('oauth_token');
    const requestTokenSecret = params.get('oauth_token_secret');

    // Store in session for the callback step
    req.session.requestToken = requestToken;
    req.session.requestTokenSecret = requestTokenSecret;

    const authorizeUrl = `https://us.etrade.com/e/t/etws/authorize?key=${process.env.ETRADE_CONSUMER_KEY}&token=${requestToken}`;

    res.json({ authorizeUrl });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST /auth/callback - Step 3: Exchange verifier for access token
router.post('/callback', async (req, res) => {
  try {
    const { verifier } = req.body;
    if (!verifier || !req.session.requestToken) {
      return res.status(400).json({ error: 'Missing verifier or request token' });
    }

    const accessTokenUrl = `${SANDBOX_BASE}/oauth/access_token`;
    const token = {
      key: req.session.requestToken,
      secret: req.session.requestTokenSecret,
    };
    const authHeader = getAuthHeaderWithParams('GET', accessTokenUrl, token, {
      oauth_verifier: verifier.trim(),
    });

    const response = await fetch(accessTokenUrl, {
      method: 'GET',
      headers: { ...authHeader },
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Access token failed (${response.status}): ${body}`);
    }

    const body = await response.text();
    const params = new URLSearchParams(body);

    req.session.accessToken = {
      key: params.get('oauth_token'),
      secret: params.get('oauth_token_secret'),
    };

    delete req.session.requestToken;
    delete req.session.requestTokenSecret;

    res.json({ success: true });
  } catch (err) {
    console.error('Callback error:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST /auth/logout - Clear session
router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ success: true });
  });
});

module.exports = router;
