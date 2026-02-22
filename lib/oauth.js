const OAuth = require('oauth-1.0a');
const crypto = require('crypto');

const SANDBOX_BASE = 'https://apisb.etrade.com';

function createOAuth() {
  return OAuth({
    consumer: {
      key: process.env.ETRADE_CONSUMER_KEY,
      secret: process.env.ETRADE_CONSUMER_SECRET,
    },
    signature_method: 'HMAC-SHA1',
    hash_function(baseString, key) {
      return crypto.createHmac('sha1', key).update(baseString).digest('base64');
    },
  });
}

function getAuthHeader(method, url, token) {
  const oauth = createOAuth();
  const requestData = { url, method };
  const authorization = oauth.authorize(requestData, token || undefined);
  return oauth.toHeader(authorization);
}

function getAuthHeaderWithParams(method, url, token, extraParams) {
  const oauth = createOAuth();
  const requestData = { url, method, data: extraParams };
  const authorization = oauth.authorize(requestData, token);
  return oauth.toHeader(authorization);
}

module.exports = { createOAuth, getAuthHeader, getAuthHeaderWithParams, SANDBOX_BASE };
