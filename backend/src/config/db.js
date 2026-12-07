const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });
const mysql = require("mysql2/promise");

const targetDatabase = process.env.DB_NAME ? process.env.DB_NAME.trim() : null;
if (!targetDatabase) {
    throw new Error(
        "FATAL CONFIGURATION ERROR: DB_NAME environment variable is required. Explicit database selection is mandatory. Refusing to default to any database."
    );
}

// Create MySQL Connection Pool using environment variables
const pool = mysql.createPool({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD,
    database: targetDatabase,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0,
    supportBigNumbers: true,
    bigNumberStrings: true
});

/**
 * Non-destructive connection test helper.
 * Tests if the database connection pool is operational.
 * Always releases the connection back to the pool in a finally block.
 *
 * @returns {Promise<{ success: boolean, message?: string, error?: any }>}
 */
async function testConnection() {
    let connection;
    try {
        connection = await pool.getConnection();
        await connection.query("SELECT 1 + 1 AS result");
        return {
            success: true,
            message: `Successfully connected to database '${targetDatabase}'`
        };
    } catch (error) {
        return {
            success: false,
            error
        };
    } finally {
        if (connection) {
            connection.release();
        }
    }
}

pool.testConnection = testConnection;

module.exports = pool;
