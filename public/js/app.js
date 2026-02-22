// DOM references
const authView = document.getElementById('auth-view');
const dashboardView = document.getElementById('dashboard-view');
const connectBtn = document.getElementById('connect-btn');
const verifierStep = document.getElementById('verifier-step');
const authorizeLink = document.getElementById('authorize-link');
const verifierInput = document.getElementById('verifier-input');
const verifyBtn = document.getElementById('verify-btn');
const logoutBtn = document.getElementById('logout-btn');
const authError = document.getElementById('auth-error');

let currentAccountIdKey = null;

// ---- View Management ----

function showAuth() {
  authView.style.display = '';
  dashboardView.style.display = 'none';
  logoutBtn.style.display = 'none';
  verifierStep.style.display = 'none';
  connectBtn.disabled = false;
  connectBtn.textContent = 'Connect to E*TRADE';
}

function showDashboard() {
  authView.style.display = 'none';
  dashboardView.style.display = '';
  logoutBtn.style.display = '';
  currentAccountIdKey = null;
  loadAccounts();
}

// ---- Auth Flow ----

async function checkAuth() {
  try {
    const res = await fetch('/auth/status');
    const data = await res.json();
    if (data.authenticated) {
      showDashboard();
    } else {
      showAuth();
    }
  } catch {
    showAuth();
  }
}

connectBtn.addEventListener('click', async () => {
  connectBtn.disabled = true;
  connectBtn.textContent = 'Connecting...';
  hideError();
  try {
    const res = await fetch('/auth/login');
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    authorizeLink.href = data.authorizeUrl;
    verifierStep.style.display = '';
  } catch (err) {
    showError(err.message);
    connectBtn.disabled = false;
    connectBtn.textContent = 'Connect to E*TRADE';
  }
});

verifyBtn.addEventListener('click', async () => {
  const verifier = verifierInput.value.trim();
  if (!verifier) return;
  verifyBtn.disabled = true;
  verifyBtn.textContent = 'Verifying...';
  hideError();
  try {
    const res = await fetch('/auth/callback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ verifier }),
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    showDashboard();
  } catch (err) {
    showError(err.message);
  } finally {
    verifyBtn.disabled = false;
    verifyBtn.textContent = 'Verify';
  }
});

logoutBtn.addEventListener('click', async () => {
  await fetch('/auth/logout', { method: 'POST' });
  showAuth();
});

// ---- Data Loading ----

async function loadAccounts() {
  const container = document.getElementById('accounts-list');
  container.innerHTML = '<div class="loading">Loading accounts...</div>';

  try {
    const res = await fetch('/api/accounts');
    if (res.status === 401) return showAuth();
    const data = await res.json();
    if (data.error) throw new Error(data.error);

    const accounts = data?.AccountListResponse?.Accounts?.Account || [];
    container.innerHTML = '';

    if (accounts.length === 0) {
      container.innerHTML = '<p>No accounts found.</p>';
      return;
    }

    accounts.forEach((acct) => {
      const card = document.createElement('div');
      card.className = 'account-card';
      card.dataset.key = acct.accountIdKey;
      card.innerHTML = `
        <div class="account-name">${escapeHtml(acct.accountDesc || acct.accountName || 'Account')}</div>
        <div class="account-id">${escapeHtml(acct.accountId || '')}</div>
        <div class="account-type">${escapeHtml(acct.accountType || '')} &middot; ${escapeHtml(acct.accountStatus || '')}</div>
      `;
      card.addEventListener('click', () => selectAccount(acct.accountIdKey));
      container.appendChild(card);
    });

    // Auto-select first account
    if (accounts.length > 0) {
      selectAccount(accounts[0].accountIdKey);
    }
  } catch (err) {
    container.innerHTML = `<p class="error-text">Error loading accounts: ${escapeHtml(err.message)}</p>`;
  }
}

function selectAccount(accountIdKey) {
  currentAccountIdKey = accountIdKey;

  // Highlight active card
  document.querySelectorAll('.account-card').forEach((el) => {
    el.classList.toggle('active', el.dataset.key === accountIdKey);
  });

  // Load data in parallel
  loadBalance(accountIdKey);
  loadPortfolio(accountIdKey);
  loadOrders(accountIdKey);
}

async function loadBalance(accountIdKey) {
  const section = document.getElementById('balance-section');
  const content = document.getElementById('balance-content');
  content.innerHTML = '<div class="loading">Loading balance...</div>';
  section.style.display = '';

  try {
    const res = await fetch(`/api/accounts/${encodeURIComponent(accountIdKey)}/balance`);
    if (res.status === 401) return showAuth();
    const data = await res.json();
    if (data.error) throw new Error(data.error);

    const bal = data?.BalanceResponse || {};
    const computed = bal.Computed || {};
    const realTime = computed.RealTimeValues || {};

    content.innerHTML = `
      <div class="metric">
        <span class="metric-label">Account Value</span>
        <span class="metric-value">${formatCurrency(realTime.totalAccountValue ?? computed.accountBalance)}</span>
      </div>
      <div class="metric">
        <span class="metric-label">Cash Balance</span>
        <span class="metric-value">${formatCurrency(computed.cashBalance)}</span>
      </div>
      <div class="metric">
        <span class="metric-label">Cash Buying Power</span>
        <span class="metric-value">${formatCurrency(computed.cashBuyingPower)}</span>
      </div>
      <div class="metric">
        <span class="metric-label">Margin Buying Power</span>
        <span class="metric-value">${formatCurrency(computed.marginBuyingPower)}</span>
      </div>
      <div class="metric">
        <span class="metric-label">Net Cash</span>
        <span class="metric-value">${formatCurrency(computed.netCash)}</span>
      </div>
      <div class="metric">
        <span class="metric-label">Market Value</span>
        <span class="metric-value">${formatCurrency(realTime.totalMarketValue ?? computed.accountBalance)}</span>
      </div>
    `;
  } catch (err) {
    content.innerHTML = `<p class="error-text">${escapeHtml(err.message)}</p>`;
  }
}

async function loadPortfolio(accountIdKey) {
  const section = document.getElementById('portfolio-section');
  const tbody = document.querySelector('#portfolio-table tbody');
  tbody.innerHTML = '<tr><td colspan="6" class="loading">Loading portfolio...</td></tr>';
  section.style.display = '';

  try {
    const res = await fetch(`/api/accounts/${encodeURIComponent(accountIdKey)}/portfolio`);
    if (res.status === 401) return showAuth();
    const data = await res.json();
    if (data.error) throw new Error(data.error);

    const portfolios = data?.PortfolioResponse?.AccountPortfolio || [];
    const positions = [];
    for (const p of portfolios) {
      if (p.Position) positions.push(...p.Position);
    }

    if (positions.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6">No positions found.</td></tr>';
      return;
    }

    tbody.innerHTML = positions
      .map((pos) => {
        const symbol = pos.Product?.symbol || pos.symbolDescription || '';
        const qty = pos.quantity ?? 0;
        const lastPrice = pos.Quick?.lastTrade ?? 0;
        const marketValue = pos.marketValue ?? qty * lastPrice;
        const gain = pos.totalGain ?? 0;
        const gainPct = pos.totalGainPct ?? 0;
        const gainClass = gain >= 0 ? 'positive' : 'negative';

        return `<tr>
          <td class="symbol">${escapeHtml(symbol)}</td>
          <td>${qty}</td>
          <td>${formatCurrency(lastPrice)}</td>
          <td>${formatCurrency(marketValue)}</td>
          <td class="${gainClass}">${formatCurrency(gain)}</td>
          <td class="${gainClass}">${gainPct.toFixed(2)}%</td>
        </tr>`;
      })
      .join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" class="error-text">${escapeHtml(err.message)}</td></tr>`;
  }
}

async function loadOrders(accountIdKey) {
  const section = document.getElementById('orders-section');
  const tbody = document.querySelector('#orders-table tbody');
  tbody.innerHTML = '<tr><td colspan="8" class="loading">Loading orders...</td></tr>';
  section.style.display = '';

  try {
    const res = await fetch(`/api/accounts/${encodeURIComponent(accountIdKey)}/orders`);
    if (res.status === 401) return showAuth();
    const data = await res.json();
    if (data.error) throw new Error(data.error);

    const orders = data?.OrdersResponse?.Order || [];

    if (orders.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8">No orders found.</td></tr>';
      return;
    }

    tbody.innerHTML = orders
      .map((order) => {
        const detail = order.OrderDetail?.[0] || {};
        const instrument = detail.Instrument?.[0] || {};
        const product = instrument.Product || {};
        const status = (detail.status || order.status || '').toLowerCase();

        return `<tr>
          <td>${escapeHtml(String(order.orderId || ''))}</td>
          <td>${escapeHtml(detail.orderType || order.orderType || '')}</td>
          <td class="symbol">${escapeHtml(product.symbol || '')}</td>
          <td>${escapeHtml(instrument.orderAction || '')}</td>
          <td>${instrument.orderedQuantity ?? instrument.filledQuantity ?? ''}</td>
          <td>${formatCurrency(detail.limitPrice || detail.stopPrice || instrument.averageExecutionPrice)}</td>
          <td><span class="status-badge status-${escapeHtml(status)}">${escapeHtml(detail.status || order.status || '')}</span></td>
          <td>${formatDate(detail.placedTime || order.placedTime)}</td>
        </tr>`;
      })
      .join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="8" class="error-text">${escapeHtml(err.message)}</td></tr>`;
  }
}

// ---- Helpers ----

function formatCurrency(val) {
  if (val == null || isNaN(val)) return '--';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(val);
}

function formatDate(epoch) {
  if (!epoch) return '--';
  return new Date(epoch).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
}

function showError(msg) {
  authError.textContent = msg;
  authError.style.display = '';
}

function hideError() {
  authError.style.display = 'none';
}

// ---- Init ----
checkAuth();
