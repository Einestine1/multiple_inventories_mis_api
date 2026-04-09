'use strict';

const router = require('express').Router();
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const db = require('../db');

router.use(auth, adminOnly);

// GET /api/users
router.get('/', async (req, res) => {
  res.json(await db.getUsers());
});

// POST /api/users
router.post('/', async (req, res) => {
  const id = await db.createUser(req.body);
  res.status(201).json({ id });
});

// PUT /api/users/:id
router.put('/:id', async (req, res) => {
  await db.updateUser(Number(req.params.id), req.body);
  res.json({ success: true });
});

// PUT /api/users/:id/password
router.put('/:id/password', async (req, res) => {
  const { password } = req.body;
  if (!password) return res.status(400).json({ error: 'Password required' });
  await db.changePassword(Number(req.params.id), password);
  res.json({ success: true });
});

// DELETE /api/users/:id
router.delete('/:id', async (req, res) => {
  await db.deleteUser(Number(req.params.id));
  res.json({ success: true });
});

module.exports = router;
