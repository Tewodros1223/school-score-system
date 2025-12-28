const mysql = require('mysql2/promise');
const logger = require('../utils/logger');

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'school_score_system',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  acquireTimeout: 60000,
  timeout: 60000,
  reconnect: true,
  charset: 'utf8mb4',
  timezone: '+00:00'
};

// Create connection pool
const pool = mysql.createPool(dbConfig);

// Test database connection
async function testConnection() {
  try {
    const connection = await pool.getConnection();
    logger.info('✅ Database connected successfully');
    logger.info(`📊 Connected to: ${dbConfig.host}:${dbConfig.port}/${dbConfig.database}`);
    
    // Test a simple query
    const [rows] = await connection.execute('SELECT 1 as test');
    if (rows[0].test === 1) {
      logger.info('✅ Database query test passed');
    }
    
    connection.release();
  } catch (error) {
    logger.error('❌ Database connection failed:', error.message);
    logger.error('Database config:', {
      host: dbConfig.host,
      port: dbConfig.port,
      database: dbConfig.database,
      user: dbConfig.user
    });
    process.exit(1);
  }
}

// Initialize database connection
testConnection();

// Helper function to execute queries with error handling
async function executeQuery(query, params = []) {
  try {
    const [rows, fields] = await pool.execute(query, params);
    return { rows, fields };
  } catch (error) {
    logger.error('Database query error:', {
      query: query.substring(0, 100) + '...',
      error: error.message
    });
    throw error;
  }
}

// Helper function for transactions
async function executeTransaction(queries) {
  const connection = await pool.getConnection();
  
  try {
    await connection.beginTransaction();
    
    const results = [];
    for (const { query, params } of queries) {
      const [rows] = await connection.execute(query, params);
      results.push(rows);
    }
    
    await connection.commit();
    return results;
  } catch (error) {
    await connection.rollback();
    logger.error('Transaction failed:', error.message);
    throw error;
  } finally {
    connection.release();
  }
}

// Helper function to get database statistics
async function getDatabaseStats() {
  try {
    const queries = [
      'SELECT COUNT(*) as count FROM users',
      'SELECT COUNT(*) as count FROM students',
      'SELECT COUNT(*) as count FROM teachers',
      'SELECT COUNT(*) as count FROM registrars',
      'SELECT COUNT(*) as count FROM scores',
      'SELECT COUNT(*) as count FROM comments'
    ];
    
    const results = await Promise.all(
      queries.map(query => pool.execute(query))
    );
    
    return {
      users: results[0][0][0].count,
      students: results[1][0][0].count,
      teachers: results[2][0][0].count,
      registrars: results[3][0][0].count,
      scores: results[4][0][0].count,
      comments: results[5][0][0].count
    };
  } catch (error) {
    logger.error('Failed to get database stats:', error.message);
    return null;
  }
}

// Graceful shutdown
process.on('SIGINT', async () => {
  logger.info('Closing database connections...');
  await pool.end();
  logger.info('Database connections closed');
});

module.exports = {
  pool,
  executeQuery,
  executeTransaction,
  getDatabaseStats,
  testConnection
};