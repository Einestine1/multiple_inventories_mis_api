'use strict';

const router = require('express').Router();
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const db = require('../db');

// GET /api/profit
router.get('/', auth, async (req, res) => {
  res.json(await db.getAllProfitSheets());
});

// GET /api/profit/:id
router.get('/:id', auth, async (req, res) => {
  res.json(await db.getProfitSheet(Number(req.params.id)));
});

// POST /api/profit
router.post('/', auth, adminOnly, async (req, res) => {
  const id = await db.createProfitSheet(req.body);
  res.status(201).json({ id });
});

// PUT /api/profit/:id
router.put('/:id', auth, adminOnly, async (req, res) => {
  await db.updateProfitSheet(Number(req.params.id), req.body);
  res.json({ success: true });
});

// DELETE /api/profit/:id
router.delete('/:id', auth, adminOnly, async (req, res) => {
  await db.deleteProfitSheet(Number(req.params.id));
  res.json({ success: true });
});

module.exports = router;
