'use strict';

const express = require('express');
const cors = require('cors');
const auth = require('./middleware/auth');
const dataEntryOnly = require('./middleware/dataEntryOnly');

const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.use('/api/auth',           require('./routes/auth'));

// data_entry role is blocked from everything except /api/global-stock
app.use('/api/users',          auth, dataEntryOnly, require('./routes/users'));
app.use('/api/categories',     auth, dataEntryOnly, require('./routes/categories'));
app.use('/api/makers',         auth, dataEntryOnly, require('./routes/makers'));
app.use('/api/items',          auth, dataEntryOnly, require('./routes/items'));
app.use('/api/global-stock',   require('./routes/globalStock'));
app.use('/api/reports',        auth, dataEntryOnly, require('./routes/reports'));
app.use('/api/profit',         auth, dataEntryOnly, require('./routes/profit'));
app.use('/api/exchange-rates', auth, dataEntryOnly, require('./routes/exchangeRates'));
app.use('/api/dashboard',      auth, dataEntryOnly, require('./routes/dashboard'));

// 404
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Error handler (Express 5 catches async errors automatically)
app.use((err, req, res, next) => {
  const status = err.status || 500;
  res.status(status).json({ error: err.message || 'Internal server error' });
});

module.exports = app;
