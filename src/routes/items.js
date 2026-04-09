'use strict';

const router = require('express').Router();
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const db = require('../db');

// GET /api/items
router.get('/', auth, async (req, res) => {
  res.json(await db.getAllItems());
});

// POST /api/items
router.post('/', auth, adminOnly, async (req, res) => {
  const id = await db.createItem(req.body);
  res.status(201).json({ id });
});

// PUT /api/items/:id
router.put('/:id', auth, adminOnly, async (req, res) => {
  await db.updateItem(Number(req.params.id), req.body);
  res.json({ success: true });
});

// PATCH /api/items/:id/global-min-stock
router.patch('/:id/global-min-stock', auth, adminOnly, async (req, res) => {
  const { value } = req.body;
  await db.updateItemGlobalMinStock(Number(req.params.id), value);
  res.json({ success: true });
});

// DELETE /api/items/:id
router.delete('/:id', auth, adminOnly, async (req, res) => {
  await db.deleteItem(Number(req.params.id));
  res.json({ success: true });
});

module.exports = router;
