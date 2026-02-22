const { getAuthHeader, SANDBOX_BASE } = require('./oauth');

class ETradeClient {
  constructor(accessToken) {
    this.token = accessToken;
  }

  async _request(method, path) {
    const url = `${SANDBOX_BASE}${path}`;
    const authHeader = getAuthHeader(method, url, this.token);

    const response = await fetch(url, {
      method,
      headers: {
        ...authHeader,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`E*TRADE API ${response.status}: ${text}`);
    }

    if (response.status === 204) {
      return null;
    }

    return response.json();
  }

  async getAccounts() {
    return this._request('GET', '/v1/accounts/list');
  }

  async getBalance(accountIdKey) {
    return this._request(
      'GET',
      `/v1/accounts/${encodeURIComponent(accountIdKey)}/balance?instType=BROKERAGE&realTimeNAV=true`
    );
  }

  async getPortfolio(accountIdKey) {
    return this._request(
      'GET',
      `/v1/accounts/${encodeURIComponent(accountIdKey)}/portfolio?view=COMPLETE&totalsRequired=true`
    );
  }

  async getOrders(accountIdKey) {
    return this._request(
      'GET',
      `/v1/accounts/${encodeURIComponent(accountIdKey)}/orders?count=25`
    );
  }
}

module.exports = ETradeClient;
