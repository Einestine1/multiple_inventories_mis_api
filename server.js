'use strict';

process.on('unhandledRejection', (err) => { console.error('UNHANDLED REJECTION:', err); process.exit(1); });
process.on('uncaughtException',  (err) => { console.error('UNCAUGHT EXCEPTION:',  err); process.exit(1); });

require('dotenv').config();
const app = require('./src/app');
const db = require('./src/db');

const PORT = process.env.PORT || 3000;

async function start() {
  const dbConfig = {
    host:     process.env.DB_HOST     || 'localhost',
    port:     parseInt(process.env.DB_PORT) || 3306,
    user:     process.env.DB_USER     || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME     || 'rsoft_imis',
  };

  await db.initDb(dbConfig);

  const server = app.listen(PORT, () => {
    console.log('');
    console.log('  RSoft IMIS API');
    console.log('  ─────────────────────────────────');
    console.log(`  Server  : http://127.0.0.1:${PORT}`);
    console.log(`  DB Type : MySQL`);
    console.log(`  DB Host : ${dbConfig.host}:${dbConfig.port}`);
    console.log(`  DB Name : ${dbConfig.database}`);
    console.log(`  DB User : ${dbConfig.user}`);
    console.log('  ─────────────────────────────────');
    console.log('');
  });
  server.on('error', (err) => { console.error('SERVER LISTEN ERROR:', err); });
}

start().catch(err => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
