'use strict';

const router = require('express').Router();
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const db = require('../db');

router.get('/', auth, async (req, res) => {
  res.json(await db.getMakers());
});

router.post('/', auth, adminOnly, async (req, res) => {
  const id = await db.createMaker(req.body);
  res.status(201).json({ id });
});

router.put('/:id', auth, adminOnly, async (req, res) => {
  await db.updateMaker(Number(req.params.id), req.body);
  res.json({ success: true });
});

router.delete('/:id', auth, adminOnly, async (req, res) => {
  await db.deleteMaker(Number(req.params.id));
  res.json({ success: true });
});

module.exports = router;
