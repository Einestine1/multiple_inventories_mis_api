'use strict';

const router = require('express').Router();
const auth = require('../middleware/auth');
const db = require('../db');

// GET /api/reports/global-stock?start=YYYY-MM-DD&end=YYYY-MM-DD
router.get('/global-stock', auth, async (req, res) => {
  const { start, end } = req.query;
  if (!start || !end) return res.status(400).json({ error: 'start and end date required' });
  const defaultRate = parseInt(process.env.DEFAULT_EXCHANGE_RATE) || 279;
  res.json(await db.getGlobalStockReport(start, end, defaultRate));
});

// GET /api/reports/global-sales?start=YYYY-MM-DD&end=YYYY-MM-DD
router.get('/global-sales', auth, async (req, res) => {
  const { start, end } = req.query;
  if (!start || !end) return res.status(400).json({ error: 'start and end date required' });
  const defaultRate = parseInt(process.env.DEFAULT_EXCHANGE_RATE) || 279;
  res.json(await db.getGlobalSalesReport(start, end, defaultRate));
});

module.exports = router;
