const express = require('express');
const router = express.Router();
const ETradeClient = require('../lib/etrade-client');

function requireAuth(req, res, next) {
  if (!req.session.accessToken) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  req.etrade = new ETradeClient(req.session.accessToken);
  next();
}

router.use(requireAuth);

router.get('/accounts', async (req, res) => {
  try {
    const data = await req.etrade.getAccounts();
    res.json(data);
  } catch (err) {
    console.error('Accounts error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/accounts/:accountIdKey/balance', async (req, res) => {
  try {
    const data = await req.etrade.getBalance(req.params.accountIdKey);
    res.json(data);
  } catch (err) {
    console.error('Balance error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/accounts/:accountIdKey/portfolio', async (req, res) => {
  try {
    const data = await req.etrade.getPortfolio(req.params.accountIdKey);
    res.json(data);
  } catch (err) {
    console.error('Portfolio error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/accounts/:accountIdKey/orders', async (req, res) => {
  try {
    const data = await req.etrade.getOrders(req.params.accountIdKey);
    res.json(data);
  } catch (err) {
    console.error('Orders error:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
