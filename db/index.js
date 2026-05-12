const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'tienda_web',
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// Verificar conexion al iniciar
pool.getConnection()
  .then(conn => {
    console.log('✅ Conectado a MySQL (tienda_web)');
    conn.release();
  })
  .catch(err => {
    console.error('❌ Error de conexion a MySQL:', err.message);
  });

module.exports = pool;
