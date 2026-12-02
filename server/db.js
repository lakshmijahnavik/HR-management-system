// db.js - creates ONE connection pool that every route file shares.
//
// Why a pool? Opening a new database connection for every request is slow.
// A pool keeps a few connections open and lends them out, then takes them back.

require('dotenv').config();            // reads the .env file into process.env
const mysql = require('mysql2/promise'); // "promise" version lets us use async/await

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,  // if all connections are busy, wait instead of failing
  connectionLimit: 10,       // at most 10 connections open at once
  dateStrings: true          // return DATE columns as plain text like "2026-11-18"
                             // (otherwise JavaScript shifts dates by timezone)
});

module.exports = pool;
