// Database layer: PostgreSQL (Neon) when DATABASE_URL is set, else local SQLite.
// Same SQL with ? placeholders works on both.
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const { SKILLS, DEMO_STUDENTS, DEMO_PROJECTS } = require('./data');

const usePg = Boolean(process.env.DATABASE_URL);
let pool = null;
let sqlite = null;
if (usePg) {
  const { Pool } = require('pg');
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 5,
    ssl: /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL) ? false : { rejectUnauthorized: false }
  });
} else {
  const { DatabaseSync } = require('node:sqlite');
  const file = process.env.DATABASE_PATH || path.join(__dirname, '..', 'lance-free.db');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  sqlite = new DatabaseSync(file);
  sqlite.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
}
const toPg = (sql) => { let i = 0; return sql.replace(/\?/g, () => `$${++i}`); };
async function all(sql, params = []) {
  if (usePg) return (await pool.query(toPg(sql), params)).rows;
  return sqlite.prepare(sql).all(...params);
}
async function get(sql, params = []) { return (await all(sql, params))[0] || null; }
async function run(sql, params = []) {
  if (usePg) {
    const wantsId = /^\s*insert/i.test(sql) && !/returning/i.test(sql);
    const r = await pool.query(toPg(sql) + (wantsId ? ' RETURNING id' : ''), params);
    return { id: r.rows[0] ? r.rows[0].id : null, changes: r.rowCount };
  }
  const r = sqlite.prepare(sql).run(...params);
  return { id: Number(r.lastInsertRowid), changes: r.changes };
}
const ID = usePg ? 'SERIAL PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
const NOW = usePg ? 'TIMESTAMPTZ DEFAULT NOW()' : "TEXT DEFAULT (datetime('now'))";

async function init() {
  const stmts = [
    `CREATE TABLE IF NOT EXISTS users (id ${ID}, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'student', created_at ${NOW})`,
    `CREATE TABLE IF NOT EXISTS students (id ${ID}, user_id INTEGER, name TEXT NOT NULL, domain TEXT NOT NULL, skills TEXT NOT NULL DEFAULT '[]', bio TEXT DEFAULT '', github TEXT DEFAULT '', portfolio TEXT DEFAULT '', score INTEGER DEFAULT 0, verified INTEGER DEFAULT 0, summary TEXT DEFAULT '', cluster_id INTEGER, is_demo INTEGER DEFAULT 0, created_at ${NOW})`,
    `CREATE TABLE IF NOT EXISTS projects (id ${ID}, user_id INTEGER, title TEXT NOT NULL, description TEXT NOT NULL, domain TEXT NOT NULL, skills TEXT NOT NULL DEFAULT '[]', budget INTEGER DEFAULT 0, duration TEXT DEFAULT '', status TEXT DEFAULT 'open', is_demo INTEGER DEFAULT 0, created_at ${NOW})`,
    `CREATE TABLE IF NOT EXISTS screening_attempts (id ${ID}, student_id INTEGER, user_id INTEGER, domain TEXT, score INTEGER, total INTEGER, created_at ${NOW})`,
    `CREATE TABLE IF NOT EXISTS applications (id ${ID}, project_id INTEGER NOT NULL, student_id INTEGER, user_id INTEGER, message TEXT DEFAULT '', status TEXT DEFAULT 'applied', created_at ${NOW})`,
    `CREATE TABLE IF NOT EXISTS shortlists (id ${ID}, user_id INTEGER NOT NULL, student_id INTEGER NOT NULL, created_at ${NOW})`,
    `CREATE TABLE IF NOT EXISTS recommendations (id ${ID}, project_id INTEGER NOT NULL, student_id INTEGER NOT NULL, match_pct INTEGER, reasons TEXT DEFAULT '[]', created_at ${NOW})`,
    `CREATE TABLE IF NOT EXISTS skills (id ${ID}, name TEXT UNIQUE NOT NULL)`
  ];
  for (const s of stmts) await run(s);
  for (const name of SKILLS) {
    const exists = await get('SELECT id FROM skills WHERE name=?', [name]);
    if (!exists) await run('INSERT INTO skills (name) VALUES (?)', [name]);
  }
  // Admin seed from env (defaults are for local demo only — change in Render)
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@lance-free.local').toLowerCase();
  if (!(await get('SELECT id FROM users WHERE email=?', [adminEmail]))) {
    const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'change-this-admin-password', 10);
    await run('INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)',
      [process.env.ADMIN_NAME || 'Admin', adminEmail, hash, 'admin']);
  }
  // Labelled demo seed (once)
  if ((await get('SELECT COUNT(*) AS c FROM students')).c == 0) {
    for (const [name, domain, skills, score] of DEMO_STUDENTS) {
      await run('INSERT INTO students (name,domain,skills,score,verified,summary,is_demo) VALUES (?,?,?,?,1,?,1)',
        [name, domain, JSON.stringify(skills), score,
         `${name} is a verified ${domain} student skilled in ${skills.slice(0, 3).join(', ')}. Screening score ${score}%. (Demo profile)`]);
    }
  }
  if ((await get('SELECT COUNT(*) AS c FROM projects')).c == 0) {
    for (const [title, description, domain, skills, budget, duration] of DEMO_PROJECTS) {
      await run('INSERT INTO projects (title,description,domain,skills,budget,duration,is_demo) VALUES (?,?,?,?,?,?,1)',
        [title, description, domain, JSON.stringify(skills), budget, duration]);
    }
  }
}
module.exports = { all, get, run, init, kind: usePg ? 'postgres' : 'sqlite' };
