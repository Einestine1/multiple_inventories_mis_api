'use strict';

// Blocks data_entry role from routes they have no access to.
// Use on any router that data_entry should not touch.
module.exports = (req, res, next) => {
  if (req.user?.role === 'data_entry') {
    return res.status(403).json({ error: 'Access denied for data entry role' });
  }
  next();
};
