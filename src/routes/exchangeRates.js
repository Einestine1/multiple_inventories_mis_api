'use strict';

const router = require('express').Router();
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const db = require('../db');

// GET /api/exchange-rates
router.get('/', auth, async (req, res) => {
  res.json(await db.getExchangeRates());
});

// GET /api/exchange-rates/for-date?date=YYYY-MM-DD
router.get('/for-date', auth, async (req, res) => {
  const { date } = req.query;
  if (!date) return res.status(400).json({ error: 'date required' });
  const defaultRate = parseInt(process.env.DEFAULT_EXCHANGE_RATE) || 279;
  const rate = await db.getExchangeRateForDate(date, defaultRate);
  res.json({ date, rate });
});

// POST /api/exchange-rates
router.post('/', auth, adminOnly, async (req, res) => {
  await db.setExchangeRate(req.body);
  res.status(201).json({ success: true });
});

// DELETE /api/exchange-rates/:id
router.delete('/:id', auth, adminOnly, async (req, res) => {
  await db.deleteExchangeRate(Number(req.params.id));
  res.json({ success: true });
});

module.exports = router;
