'use strict';

const router = require('express').Router();
const auth = require('../middleware/auth');
const db = require('../db');

// GET /api/dashboard
router.get('/', auth, async (req, res) => {
  res.json(await db.getDashboardStats());
});

module.exports = router;
