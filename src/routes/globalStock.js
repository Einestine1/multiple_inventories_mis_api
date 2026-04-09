'use strict';

const router = require('express').Router();
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const db = require('../db');

// GET /api/global-stock — current global stock levels
router.get('/', auth, async (req, res) => {
  res.json(await db.getGlobalStock());
});

// GET /api/global-stock/movements
router.get('/movements', auth, async (req, res) => {
  const defaultRate = parseInt(process.env.DEFAULT_EXCHANGE_RATE) || 279;
  res.json(await db.getGlobalStockMovements(defaultRate));
});

// POST /api/global-stock/movements
// data_entry role may only create stock-out
router.post('/movements', auth, async (req, res) => {
  if (req.user.role === 'data_entry' && req.body.type !== 'out') {
    return res.status(403).json({ error: 'Data entry role can only add stock out' });
  }
  await db.createGlobalStockMovement(req.body);
  res.status(201).json({ success: true });
});

// PUT /api/global-stock/movements/:id
router.put('/movements/:id', auth, adminOnly, async (req, res) => {
  await db.updateGlobalStockMovement(Number(req.params.id), req.body);
  res.json({ success: true });
});

// DELETE /api/global-stock/movements/:id
router.delete('/movements/:id', auth, adminOnly, async (req, res) => {
  await db.deleteGlobalStockMovement(Number(req.params.id));
  res.json({ success: true });
});

module.exports = router;
