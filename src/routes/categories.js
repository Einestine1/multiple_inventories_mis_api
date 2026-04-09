'use strict';

const router = require('express').Router();
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const db = require('../db');

// GET /api/categories — all authenticated users
router.get('/', auth, async (req, res) => {
  res.json(await db.getCategories());
});

// POST /api/categories — admin only
router.post('/', auth, adminOnly, async (req, res) => {
  const id = await db.createCategory(req.body);
  res.status(201).json({ id });
});

// PUT /api/categories/:id
router.put('/:id', auth, adminOnly, async (req, res) => {
  await db.updateCategory(Number(req.params.id), req.body);
  res.json({ success: true });
});

// DELETE /api/categories/:id
router.delete('/:id', auth, adminOnly, async (req, res) => {
  await db.deleteCategory(Number(req.params.id));
  res.json({ success: true });
});

module.exports = router;
