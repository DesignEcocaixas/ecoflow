const mysql = require("mysql2");

// Pool principal do Ecoflow
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: "utf8mb4",
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
});

pool.getConnection((err, conn) => {
  if (err) {
    console.error("Erro ao conectar ao MySQL (pool):", err);
  } else {
    console.log("Pool MySQL pronto!");
    conn.release();
  }
});

// Pool secundário para leitura do banco Stockly
const stocklyDbName = process.env.STOCKLY_DB_NAME || process.env.STOCKLY_DB || "stockly_db";

const stocklyPool = process.env.STOCKLY_DB_USER
  ? mysql.createPool({
      host: process.env.STOCKLY_DB_HOST || "127.0.0.1",
      port: Number(process.env.STOCKLY_DB_PORT || 3306),
      user: process.env.STOCKLY_DB_USER,
      password: process.env.STOCKLY_DB_PASS || process.env.STOCKLY_DB_PASSWORD || "",
      database: stocklyDbName,
      waitForConnections: true,
      connectionLimit: 5,
      queueLimit: 0,
      charset: "utf8mb4",
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
      allowPublicKeyRetrieval: process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === "true",
    })
  : pool;

if (process.env.STOCKLY_DB_USER) {
  stocklyPool.getConnection((err, conn) => {
    if (err) {
      console.error("Erro ao conectar ao MySQL Stockly (pool):", err.message);
    } else {
      console.log("Pool MySQL Stockly pronto!");
      conn.release();
    }
  });
}

pool.stockly = stocklyPool;
pool.stocklyDbName = stocklyDbName;

module.exports = pool;