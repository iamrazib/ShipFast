const { Pool } = require("pg");
const fs = require("node:fs");

const password = process.env.DB_PASSWORD_FILE
    ? fs.readFileSync(
        process.env.DB_PASSWORD_FILE,
        "utf8"
      ).trim()
    : process.env.DB_PASSWORD;

const pool = new Pool({
    host: process.env.DB_HOST || "database",
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME || "shipfast",
    user: process.env.DB_USER || "shipfast",
    password: password,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000
});

pool.on("error", () => {
    console.error("Unexpected database connection error.");
});

async function initializeDatabase() {

    await pool.query(`
        CREATE TABLE IF NOT EXISTS shipments (
            id SERIAL PRIMARY KEY,
            tracking_number VARCHAR(50) UNIQUE NOT NULL,
            customer_name VARCHAR(150) NOT NULL,
            destination VARCHAR(150) NOT NULL,
            status VARCHAR(30) NOT NULL DEFAULT 'Pending'
                CHECK (
                    status IN (
                        'Pending',
                        'In Transit',
                        'Delivered'
                    )
                ),
            created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        )
    `);

    console.log("Database initialization completed.");
}

module.exports = {
    pool,
    initializeDatabase
};