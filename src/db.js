'use strict';

const crypto = require('crypto');

const SALT = 'rsoft-imis-salt';

function hashPassword(plain) {
  const hash = crypto.scryptSync(plain, SALT, 64).toString('hex');
  return `${SALT}:${hash}`;
}

function verifyPassword(plain, stored) {
  if (!stored.includes(':')) return plain === stored;
  const [salt, hash] = stored.split(':');
  return crypto.scryptSync(plain, salt, 64).toString('hex') === hash;
}

let pool;
function now() { return new Date().toISOString(); }

async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

async function initDb(config) {
  const mysql = require('mysql2/promise');
  pool = mysql.createPool({
    host: config.host,
    port: config.port || 3306,
    user: config.user,
    password: config.password,
    database: config.database,
    waitForConnections: true,
    connectionLimit: 10,
  });
  await createTables();
  await migrateColumns();
  await seedAdmin();
}

async function createTables() {
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS users (
      id INT PRIMARY KEY AUTO_INCREMENT,
      username VARCHAR(255) NOT NULL UNIQUE,
      password VARCHAR(255) NOT NULL,
      role VARCHAR(50) NOT NULL DEFAULT 'staff',
      full_name VARCHAR(255),
      email VARCHAR(255),
      phone VARCHAR(50),
      created_at VARCHAR(30) NOT NULL
    )
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS categories (
      id INT PRIMARY KEY AUTO_INCREMENT,
      name VARCHAR(255) NOT NULL UNIQUE,
      description TEXT,
      created_at VARCHAR(30) NOT NULL,
      updated_at VARCHAR(30) NOT NULL
    )
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS makers (
      id INT PRIMARY KEY AUTO_INCREMENT,
      name VARCHAR(255) NOT NULL UNIQUE,
      address TEXT,
      mobile VARCHAR(50),
      email VARCHAR(255),
      created_at VARCHAR(30) NOT NULL,
      updated_at VARCHAR(30) NOT NULL
    )
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS items (
      id INT PRIMARY KEY AUTO_INCREMENT,
      sku VARCHAR(255) NOT NULL,
      name VARCHAR(255) NOT NULL,
      description TEXT,
      unit VARCHAR(50),
      min_stock_level INT NOT NULL DEFAULT 0,
      global_min_stock_level INT NOT NULL DEFAULT 0,
      category_id INT,
      maker_id INT,
      created_at VARCHAR(30) NOT NULL,
      updated_at VARCHAR(30) NOT NULL,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
      FOREIGN KEY (maker_id) REFERENCES makers(id) ON DELETE SET NULL
    )
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS item_pricing (
      id INT PRIMARY KEY AUTO_INCREMENT,
      item_id INT NOT NULL,
      maker_price DOUBLE NOT NULL DEFAULT 0,
      stamp DOUBLE NOT NULL DEFAULT 0,
      packing DOUBLE NOT NULL DEFAULT 0,
      shipping DOUBLE NOT NULL DEFAULT 0,
      box_price DOUBLE NOT NULL DEFAULT 0,
      created_at VARCHAR(30) NOT NULL,
      updated_at VARCHAR(30) NOT NULL,
      FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE
    )
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS stock (
      item_id INT PRIMARY KEY,
      quantity INT NOT NULL DEFAULT 0,
      updated_at VARCHAR(30) NOT NULL,
      FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE
    )
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS shipments (
      id INT PRIMARY KEY AUTO_INCREMENT,
      reference VARCHAR(255),
      date VARCHAR(20) NOT NULL,
      notes TEXT,
      created_by INT,
      created_at VARCHAR(30) NOT NULL,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    )
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS stock_movements (
      id INT PRIMARY KEY AUTO_INCREMENT,
      item_id INT NOT NULL,
      type VARCHAR(10) NOT NULL,
      quantity INT NOT NULL,
      purchase_price DOUBLE,
      stamps DOUBLE NOT NULL DEFAULT 0,
      packing DOUBLE NOT NULL DEFAULT 0,
      shipping DOUBLE NOT NULL DEFAULT 0,
      box_cost DOUBLE NOT NULL DEFAULT 0,
      date VARCHAR(20) NOT NULL,
      notes TEXT,
      created_by INT,
      shipment_id INT,
      created_at VARCHAR(30) NOT NULL,
      FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (shipment_id) REFERENCES shipments(id) ON DELETE SET NULL
    )
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS global_stock_movements (
      id INT PRIMARY KEY AUTO_INCREMENT,
      item_id INT NOT NULL,
      type VARCHAR(10) NOT NULL DEFAULT 'in',
      quantity INT NOT NULL,
      final_price DOUBLE NOT NULL DEFAULT 0,
      sale_price DOUBLE,
      platform VARCHAR(100),
      date VARCHAR(20) NOT NULL,
      notes TEXT,
      source_movement_id INT,
      created_at VARCHAR(30) NOT NULL,
      FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE,
      FOREIGN KEY (source_movement_id) REFERENCES stock_movements(id) ON DELETE SET NULL
    )
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS exchange_rates (
      id INT PRIMARY KEY AUTO_INCREMENT,
      date VARCHAR(20) NOT NULL UNIQUE,
      rate DOUBLE NOT NULL DEFAULT 279,
      notes TEXT,
      created_at VARCHAR(30) NOT NULL,
      updated_at VARCHAR(30) NOT NULL
    )
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS profit_sheets (
      id INT PRIMARY KEY AUTO_INCREMENT,
      month VARCHAR(20) NOT NULL UNIQUE,
      ebay_pk_price DOUBLE NOT NULL DEFAULT 0,
      ebay_us_price DOUBLE,
      dollar_rate DOUBLE,
      partners INT NOT NULL DEFAULT 4,
      notes TEXT,
      created_at VARCHAR(30) NOT NULL,
      updated_at VARCHAR(30) NOT NULL
    )
  `);
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS profit_expenses (
      id INT PRIMARY KEY AUTO_INCREMENT,
      profit_sheet_id INT NOT NULL,
      label VARCHAR(255) NOT NULL,
      amount DOUBLE NOT NULL DEFAULT 0,
      sort_order INT NOT NULL DEFAULT 0,
      FOREIGN KEY (profit_sheet_id) REFERENCES profit_sheets(id) ON DELETE CASCADE
    )
  `);
}

async function migrateColumns() {
  const [sCols] = await pool.execute(`
    SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'stock_movements'
  `);
  const sNames = sCols.map(c => c.COLUMN_NAME);
  if (!sNames.includes('purchase_price')) await pool.execute('ALTER TABLE stock_movements ADD COLUMN purchase_price DOUBLE');
  if (!sNames.includes('created_by'))     await pool.execute('ALTER TABLE stock_movements ADD COLUMN created_by INT, ADD FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL');
  if (!sNames.includes('stamps'))         await pool.execute('ALTER TABLE stock_movements ADD COLUMN stamps DOUBLE NOT NULL DEFAULT 0');
  if (!sNames.includes('packing'))        await pool.execute('ALTER TABLE stock_movements ADD COLUMN packing DOUBLE NOT NULL DEFAULT 0');
  if (!sNames.includes('shipping'))       await pool.execute('ALTER TABLE stock_movements ADD COLUMN shipping DOUBLE NOT NULL DEFAULT 0');
  if (!sNames.includes('box_cost'))       await pool.execute('ALTER TABLE stock_movements ADD COLUMN box_cost DOUBLE NOT NULL DEFAULT 0');
  if (!sNames.includes('shipment_id'))    await pool.execute('ALTER TABLE stock_movements ADD COLUMN shipment_id INT, ADD FOREIGN KEY (shipment_id) REFERENCES shipments(id) ON DELETE SET NULL');

  const [iCols] = await pool.execute(`
    SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'items'
  `);
  const iNames = iCols.map(c => c.COLUMN_NAME);
  if (!iNames.includes('global_min_stock_level')) await pool.execute('ALTER TABLE items ADD COLUMN global_min_stock_level INT NOT NULL DEFAULT 0');
  if (!iNames.includes('weight_grams')) await pool.execute('ALTER TABLE items ADD COLUMN weight_grams FLOAT');
  if (!iNames.includes('image_data'))   await pool.execute('ALTER TABLE items ADD COLUMN image_data MEDIUMTEXT');

  const [gCols] = await pool.execute(`
    SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'global_stock_movements'
  `);
  const gNames = gCols.map(c => c.COLUMN_NAME);
  if (!gNames.includes('type'))       { await pool.execute("ALTER TABLE global_stock_movements ADD COLUMN type VARCHAR(10) DEFAULT 'in'"); await pool.execute("UPDATE global_stock_movements SET type = 'in' WHERE type IS NULL"); }
  if (!gNames.includes('sale_price')) await pool.execute('ALTER TABLE global_stock_movements ADD COLUMN sale_price DOUBLE');
  if (!gNames.includes('platform'))   await pool.execute('ALTER TABLE global_stock_movements ADD COLUMN platform VARCHAR(100)');

  const [idxRows] = await pool.execute(`
    SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('stock_movements','global_stock_movements')
  `);
  const idxNames = new Set(idxRows.map(r => r.INDEX_NAME));
  if (!idxNames.has('idx_sm_date'))       await pool.execute('CREATE INDEX idx_sm_date       ON stock_movements(date)');
  if (!idxNames.has('idx_sm_type_date'))  await pool.execute('CREATE INDEX idx_sm_type_date  ON stock_movements(type, date)');
  if (!idxNames.has('idx_sm_item'))       await pool.execute('CREATE INDEX idx_sm_item        ON stock_movements(item_id)');
  if (!idxNames.has('idx_gsm_date'))      await pool.execute('CREATE INDEX idx_gsm_date      ON global_stock_movements(date)');
  if (!idxNames.has('idx_gsm_type_date')) await pool.execute('CREATE INDEX idx_gsm_type_date ON global_stock_movements(type, date)');
  if (!idxNames.has('idx_gsm_item'))      await pool.execute('CREATE INDEX idx_gsm_item       ON global_stock_movements(item_id)');
}

async function seedAdmin() {
  const rows = await query('SELECT 1 FROM users WHERE username=?', ['admin']);
  if (!rows.length) {
    await pool.execute(
      'INSERT INTO users (username,password,role,full_name,created_at) VALUES (?,?,?,?,?)',
      ['admin', hashPassword('admin123'), 'admin', 'Administrator', now()]
    );
  }
}

// ─── Auth ─────────────────────────────────────────────────────────────────────
async function login(username, password) {
  const rows = await query('SELECT * FROM users WHERE username=?', [username]);
  if (!rows.length) throw new Error('Invalid credentials');
  const user = rows[0];
  if (!verifyPassword(password, user.password)) throw new Error('Invalid credentials');
  const { password: _, ...safe } = user;
  return safe;
}

// ─── Users ────────────────────────────────────────────────────────────────────
function getUsers() {
  return query('SELECT id,username,role,full_name,email,phone,created_at FROM users ORDER BY id');
}
async function createUser(data) {
  await pool.execute(
    'INSERT INTO users (username,password,role,full_name,email,phone,created_at) VALUES (?,?,?,?,?,?,?)',
    [data.username, hashPassword(data.password), data.role || 'staff', data.full_name || '', data.email || '', data.phone || '', now()]
  );
}
async function updateUser(id, data) {
  await pool.execute(
    'UPDATE users SET username=?,role=?,full_name=?,email=?,phone=? WHERE id=?',
    [data.username, data.role, data.full_name || '', data.email || '', data.phone || '', id]
  );
}
async function changePassword(id, password) {
  await pool.execute('UPDATE users SET password=? WHERE id=?', [hashPassword(password), id]);
}
async function deleteUser(id) {
  await pool.execute('DELETE FROM users WHERE id=?', [id]);
}

// ─── Categories ───────────────────────────────────────────────────────────────
function getCategories() {
  return query('SELECT * FROM categories ORDER BY name');
}
async function createCategory(data) {
  const t = now();
  const [r] = await pool.execute(
    'INSERT INTO categories (name,description,created_at,updated_at) VALUES (?,?,?,?)',
    [data.name, data.description || '', t, t]
  );
  return r.insertId;
}
async function updateCategory(id, data) {
  await pool.execute(
    'UPDATE categories SET name=?,description=?,updated_at=? WHERE id=?',
    [data.name, data.description || '', now(), id]
  );
}
async function deleteCategory(id) {
  await pool.execute('DELETE FROM categories WHERE id=?', [id]);
}

// ─── Makers ───────────────────────────────────────────────────────────────────
function getMakers() {
  return query('SELECT * FROM makers ORDER BY name');
}
async function createMaker(data) {
  const t = now();
  const [r] = await pool.execute(
    'INSERT INTO makers (name,address,mobile,email,created_at,updated_at) VALUES (?,?,?,?,?,?)',
    [data.name, data.address || '', data.mobile || '', data.email || '', t, t]
  );
  return r.insertId;
}
async function updateMaker(id, data) {
  await pool.execute(
    'UPDATE makers SET name=?,address=?,mobile=?,email=?,updated_at=? WHERE id=?',
    [data.name, data.address || '', data.mobile || '', data.email || '', now(), id]
  );
}
async function deleteMaker(id) {
  await pool.execute('DELETE FROM makers WHERE id=?', [id]);
}

// ─── Items ────────────────────────────────────────────────────────────────────
function totalPrice(item) {
  return (item.maker_price || 0) + (item.stamp || 0) + (item.packing || 0) + (item.shipping || 0) + (item.box_price || 0);
}

async function getAllItems() {
  const rows = await query(`
    SELECT i.*, ip.maker_price, ip.stamp, ip.packing, ip.shipping, ip.box_price,
           c.name as category_name, m.name as maker_name,
           COALESCE(s.quantity, 0) as quantity,
           (SELECT purchase_price FROM stock_movements
            WHERE item_id = i.id AND type = 'in' AND purchase_price IS NOT NULL
            ORDER BY date DESC, id DESC LIMIT 1) as last_maker_price,
           i.weight_grams, i.image_data
    FROM items i
    LEFT JOIN item_pricing ip ON ip.id = (SELECT MAX(id) FROM item_pricing WHERE item_id = i.id)
    LEFT JOIN categories c ON c.id = i.category_id
    LEFT JOIN makers m ON m.id = i.maker_id
    LEFT JOIN stock s ON s.item_id = i.id
    ORDER BY i.sku
  `);
  return rows.map(r => ({ ...r, total_price: totalPrice(r) }));
}

async function createItem(data) {
  const t = now();
  const [r] = await pool.execute(
    `INSERT INTO items (sku,name,description,unit,min_stock_level,global_min_stock_level,category_id,maker_id,weight_grams,image_data,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    [data.sku, data.name, data.description || '', data.unit || '', data.min_stock_level || 0, data.global_min_stock_level || 0, data.category_id || null, data.maker_id || null, data.weight_grams || null, data.image_data || null, t, t]
  );
  const itemId = r.insertId;
  await pool.execute(
    `INSERT INTO item_pricing (item_id,maker_price,stamp,packing,shipping,box_price,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)`,
    [itemId, data.maker_price || 0, data.stamp || 0, data.packing || 0, data.shipping || 0, data.box_price || 0, t, t]
  );
  await pool.execute('INSERT IGNORE INTO stock (item_id,quantity,updated_at) VALUES (?,0,?)', [itemId, t]);
  return itemId;
}

async function updateItem(id, data) {
  const t = now();
  await pool.execute(
    `UPDATE items SET sku=?,name=?,description=?,unit=?,min_stock_level=?,global_min_stock_level=?,category_id=?,maker_id=?,weight_grams=?,image_data=?,updated_at=? WHERE id=?`,
    [data.sku, data.name, data.description || '', data.unit || '', data.min_stock_level || 0, data.global_min_stock_level || 0, data.category_id || null, data.maker_id || null, data.weight_grams || null, data.image_data !== undefined ? data.image_data : null, t, id]
  );
  await pool.execute(
    `UPDATE item_pricing SET maker_price=?,stamp=?,packing=?,shipping=?,box_price=?,updated_at=? WHERE item_id=?`,
    [data.maker_price||0, data.stamp||0, data.packing||0, data.shipping||0, data.box_price||0, t, id]
  );
}

async function updateItemGlobalMinStock(id, value) {
  await pool.execute('UPDATE items SET global_min_stock_level=?,updated_at=? WHERE id=?', [value ?? 0, now(), id]);
}

async function deleteItem(id) {
  await pool.execute('DELETE FROM items WHERE id=?', [id]);
}


// ─── Global Stock ─────────────────────────────────────────────────────────────
async function getGlobalStock() {
  return query(`
    SELECT i.id, i.sku, i.name, i.unit, i.global_min_stock_level,
           COALESCE(SUM(CASE WHEN gm.type='in' THEN gm.quantity ELSE -gm.quantity END),0) as quantity
    FROM items i
    LEFT JOIN global_stock_movements gm ON gm.item_id = i.id
    GROUP BY i.id, i.sku, i.name, i.unit, i.global_min_stock_level
    HAVING quantity > 0
    ORDER BY i.sku
  `);
}

async function getGlobalStockMovements(defaultRate = 279) {
  return query(`
    SELECT gm.id, gm.item_id, COALESCE(gm.type,'in') as type,
           gm.quantity, gm.final_price, gm.sale_price, gm.platform, gm.date, gm.notes,
           gm.source_movement_id, gm.created_at,
           i.name as item_name, i.sku,
           COALESCE(er.rate,?) as exchange_rate
    FROM global_stock_movements gm
    JOIN items i ON i.id = gm.item_id
    LEFT JOIN exchange_rates er ON er.date = gm.date
    ORDER BY gm.date DESC, gm.id DESC
  `, [defaultRate]);
}

async function createGlobalStockMovement(data) {
  const t = now();
  if (data.type === 'out') {
    const rows = await query(`
      SELECT COALESCE(SUM(CASE WHEN type='in' THEN quantity ELSE -quantity END),0) as qty
      FROM global_stock_movements WHERE item_id=?
    `, [data.item_id]);
    const available = rows[0]?.qty ?? 0;
    if (data.quantity > available) throw new Error(`Only ${available} in global stock`);
  }
  await pool.execute(
    'INSERT INTO global_stock_movements (item_id,type,quantity,final_price,sale_price,platform,date,notes,source_movement_id,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
    [data.item_id, data.type, data.quantity, data.final_price||0, data.sale_price??null, data.platform||null, data.date, data.notes||'', null, t]
  );
}

async function updateGlobalStockMovement(id, data) {
  const rows = await query('SELECT id FROM global_stock_movements WHERE id=?', [id]);
  if (!rows.length) throw new Error('Entry not found');
  await pool.execute(
    'UPDATE global_stock_movements SET item_id=?,type=?,quantity=?,final_price=?,sale_price=?,platform=?,date=?,notes=? WHERE id=?',
    [data.item_id, data.type, data.quantity, data.final_price||0, data.sale_price??null, data.platform||null, data.date, data.notes||'', id]
  );
}

async function deleteGlobalStockMovement(id) {
  await pool.execute('DELETE FROM global_stock_movements WHERE id=?', [id]);
}

// ─── Reports ──────────────────────────────────────────────────────────────────

function getGlobalStockReport(startDate, endDate, defaultRate = 279) {
  return query(`
    SELECT gm.id, gm.item_id, gm.quantity, gm.final_price, gm.sale_price,
           gm.platform, gm.date, gm.notes,
           i.name as item_name, i.sku, i.unit,
           COALESCE(er.rate,?) as exchange_rate,
           COALESCE((SELECT SUM(CASE WHEN type='in' THEN quantity ELSE -quantity END)
                     FROM global_stock_movements WHERE item_id=gm.item_id),0) as current_stock
    FROM global_stock_movements gm
    JOIN items i ON i.id = gm.item_id
    LEFT JOIN exchange_rates er ON er.date = gm.date
    WHERE gm.type='out' AND gm.date>=? AND gm.date<=?
    ORDER BY gm.date, gm.id
  `, [defaultRate, startDate, endDate]);
}

function getGlobalSalesReport(fromDate, toDate, defaultRate = 279) {
  return query(`
    SELECT i.id, i.sku, i.name as item_name, i.unit,
           SUM(CASE WHEN gm.type IN ('in', 'adjustment') THEN gm.quantity ELSE 0 END) as in_quantity,
           SUM(CASE WHEN gm.type IN ('in', 'adjustment') THEN gm.quantity * COALESCE(NULLIF(gm.final_price, 0),
             (SELECT AVG(gin.final_price) FROM global_stock_movements gin
              WHERE gin.item_id = gm.item_id AND gin.type = 'in' AND gin.final_price > 0)
           ) ELSE 0 END) as total_in_pkr,
           SUM(CASE WHEN gm.type IN ('in', 'adjustment') THEN (gm.quantity * COALESCE(NULLIF(gm.final_price, 0),
             (SELECT AVG(gin.final_price) FROM global_stock_movements gin
              WHERE gin.item_id = gm.item_id AND gin.type = 'in' AND gin.final_price > 0)
           )) / NULLIF(COALESCE(er.rate, ?), 0) ELSE 0 END) as total_in_usd,
           SUM(CASE WHEN gm.type = 'out' THEN gm.quantity ELSE 0 END) as out_quantity,
           SUM(CASE WHEN gm.type = 'out' THEN gm.quantity * COALESCE(gm.sale_price, 0) * COALESCE(er.rate, ?) ELSE 0 END) as total_out_pkr,
           SUM(CASE WHEN gm.type = 'out' THEN gm.quantity * COALESCE(gm.sale_price, 0) ELSE 0 END) as total_sale_usd
    FROM global_stock_movements gm
    JOIN items i ON i.id = gm.item_id
    LEFT JOIN exchange_rates er ON er.date = gm.date
    WHERE gm.date >= ? AND gm.date <= ?
    GROUP BY i.id, i.sku, i.name, i.unit
    ORDER BY i.name ASC
  `, [defaultRate, defaultRate, fromDate, toDate]);
}

// ─── Profit Sheets ────────────────────────────────────────────────────────────
async function getAllProfitSheets() {
  const sheets = await query('SELECT * FROM profit_sheets ORDER BY month DESC');
  return Promise.all(sheets.map(async s => {
    const expenses = await query('SELECT * FROM profit_expenses WHERE profit_sheet_id=? ORDER BY sort_order', [s.id]);
    const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
    const totalProfit = s.ebay_pk_price - totalExpenses;
    const perPerson = s.partners > 0 ? totalProfit / s.partners : 0;
    return { ...s, expenses, totalExpenses, totalProfit, perPerson };
  }));
}

async function getProfitSheet(id) {
  const rows = await query('SELECT * FROM profit_sheets WHERE id=?', [id]);
  if (!rows.length) throw new Error('Profit sheet not found');
  const sheet = rows[0];
  const expenses = await query('SELECT * FROM profit_expenses WHERE profit_sheet_id=? ORDER BY sort_order', [id]);
  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const totalProfit = sheet.ebay_pk_price - totalExpenses;
  const perPerson = sheet.partners > 0 ? totalProfit / sheet.partners : 0;
  return { ...sheet, expenses, totalExpenses, totalProfit, perPerson };
}

async function createProfitSheet(data) {
  const t = now();
  const [r] = await pool.execute(
    `INSERT INTO profit_sheets (month,ebay_pk_price,ebay_us_price,dollar_rate,partners,notes,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?)`,
    [data.month, data.ebay_pk_price||0, data.ebay_us_price||null, data.dollar_rate||null, data.partners||4, data.notes||'', t, t]
  );
  const sheetId = r.insertId;
  if (data.expenses?.length) {
    for (let i = 0; i < data.expenses.length; i++) {
      await pool.execute(
        'INSERT INTO profit_expenses (profit_sheet_id,label,amount,sort_order) VALUES (?,?,?,?)',
        [sheetId, data.expenses[i].label, data.expenses[i].amount||0, i]
      );
    }
  }
  return sheetId;
}

async function updateProfitSheet(id, data) {
  const t = now();
  await pool.execute(
    `UPDATE profit_sheets SET month=?,ebay_pk_price=?,ebay_us_price=?,dollar_rate=?,partners=?,notes=?,updated_at=? WHERE id=?`,
    [data.month, data.ebay_pk_price||0, data.ebay_us_price||null, data.dollar_rate||null, data.partners||4, data.notes||'', t, id]
  );
  await pool.execute('DELETE FROM profit_expenses WHERE profit_sheet_id=?', [id]);
  if (data.expenses?.length) {
    for (let i = 0; i < data.expenses.length; i++) {
      await pool.execute(
        'INSERT INTO profit_expenses (profit_sheet_id,label,amount,sort_order) VALUES (?,?,?,?)',
        [id, data.expenses[i].label, data.expenses[i].amount||0, i]
      );
    }
  }
}

async function deleteProfitSheet(id) {
  await pool.execute('DELETE FROM profit_sheets WHERE id=?', [id]);
}

// ─── Exchange Rates ───────────────────────────────────────────────────────────
function getExchangeRates() {
  return query('SELECT * FROM exchange_rates ORDER BY date DESC');
}
async function setExchangeRate(data) {
  const t = now();
  await pool.execute(`
    INSERT INTO exchange_rates (date,rate,notes,created_at,updated_at) VALUES (?,?,?,?,?)
    ON DUPLICATE KEY UPDATE rate=?,notes=?,updated_at=?
  `, [data.date, data.rate??279, data.notes||'', t, t, data.rate??279, data.notes||'', t]);
}
async function deleteExchangeRate(id) {
  await pool.execute('DELETE FROM exchange_rates WHERE id=?', [id]);
}
async function getExchangeRateForDate(date, defaultRate = 279) {
  const rows = await query('SELECT rate FROM exchange_rates WHERE date=?', [date]);
  return rows[0]?.rate ?? defaultRate;
}

// ─── Dashboard ────────────────────────────────────────────────────────────────
async function getDashboardStats() {
  const today = new Date().toISOString().slice(0, 10);

  const [[{ n: globalTotalUnits }]] = await pool.execute(`
    SELECT COALESCE(SUM(CASE WHEN type='in' THEN quantity ELSE -quantity END),0) as n
    FROM global_stock_movements
  `);
  const [[globalTodayRow]] = await pool.execute(`
    SELECT COALESCE(SUM(CASE WHEN type='in'  THEN quantity ELSE 0 END),0) as globalTodayIn,
           COALESCE(SUM(CASE WHEN type='out' THEN quantity ELSE 0 END),0) as globalTodayOut
    FROM global_stock_movements WHERE date=?
  `, [today]);

  const globalRecentMovements = await query(`
    SELECT gm.id, gm.type, gm.quantity, gm.final_price, gm.sale_price, gm.platform, gm.date, gm.notes,
           i.name as item_name, i.sku
    FROM global_stock_movements gm
    JOIN items i ON i.id = gm.item_id
    WHERE gm.date=? ORDER BY gm.id DESC LIMIT 20
  `, [today]);

  const globalLowStock = await query(`
    SELECT i.id, i.sku, i.name, i.global_min_stock_level,
           COALESCE(SUM(CASE WHEN gm.type='in' THEN gm.quantity ELSE -gm.quantity END),0) as quantity
    FROM items i
    LEFT JOIN global_stock_movements gm ON gm.item_id = i.id
    GROUP BY i.id, i.sku, i.name, i.global_min_stock_level
    HAVING i.global_min_stock_level > 0 AND quantity <= i.global_min_stock_level
    ORDER BY quantity LIMIT 8
  `);

  return {
    globalTotalUnits,
    globalTodayIn: globalTodayRow?.globalTodayIn || 0,
    globalTodayOut: globalTodayRow?.globalTodayOut || 0,
    globalRecentMovements, globalLowStock,
  };
}

module.exports = {
  initDb,
  login,
  getUsers, createUser, updateUser, changePassword, deleteUser,
  getCategories, createCategory, updateCategory, deleteCategory,
  getMakers, createMaker, updateMaker, deleteMaker,
  getAllItems, createItem, updateItem, updateItemGlobalMinStock, deleteItem,
  getGlobalStock, getGlobalStockMovements, createGlobalStockMovement, updateGlobalStockMovement, deleteGlobalStockMovement,
  getGlobalStockReport, getGlobalSalesReport,
  getAllProfitSheets, getProfitSheet, createProfitSheet, updateProfitSheet, deleteProfitSheet,
  getExchangeRates, setExchangeRate, deleteExchangeRate, getExchangeRateForDate,
  getDashboardStats,
};
