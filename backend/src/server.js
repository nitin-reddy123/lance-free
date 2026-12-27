require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('./db');
const { SKILLS, DOMAINS, DOMAIN_SKILLS, QUESTIONS } = require('./data');
const { runPipeline, recommend, extractSkills, genAiSummary } = require('./mlqml');

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));
const SECRET = process.env.JWT_SECRET || 'dev-only-change-me';
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error(e); res.status(500).json({ error: 'Server error' }); });
function auth(req, res, next) {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) return res.status(401).json({ error: 'Login required' });
  try { req.user = jwt.verify(h.slice(7), SECRET); next(); }
  catch { return res.status(401).json({ error: 'Invalid or expired token' }); }
}
function optionalAuth(req, res, next) {
  const h = req.headers.authorization || '';
  if (h.startsWith('Bearer ')) { try { req.user = jwt.verify(h.slice(7), SECRET); } catch {} }
  next();
}
const parseStudent = (s) => s && ({ ...s, skills: JSON.parse(s.skills || '[]'), verified: Boolean(s.verified), is_demo: Boolean(s.is_demo) });
const parseProject = (p) => p && ({ ...p, skills: JSON.parse(p.skills || '[]'), is_demo: Boolean(p.is_demo) });
const tokenFor = (u) => jwt.sign({ id: u.id, name: u.name, email: u.email, role: u.role }, SECRET, { expiresIn: '7d' });

app.get('/api/health', wrap(async (req, res) => res.json({ ok: true, service: 'lance-free-backend', database: db.kind })));
app.get('/api/meta', (req, res) => res.json({ skills: SKILLS, domains: DOMAINS, domainSkills: DOMAIN_SKILLS }));

// ---------- Auth ----------
app.post('/api/auth/register', wrap(async (req, res) => {
  const { name, email, password, role } = req.body || {};
  if (!name || !email || !password || password.length < 6)
    return res.status(400).json({ error: 'Name, email and password (min 6 chars) required' });
  if (!['student', 'client'].includes(role)) return res.status(400).json({ error: 'Role must be student or client' });
  const em = String(email).toLowerCase().trim();
  if (await db.get('SELECT id FROM users WHERE email=?', [em])) return res.status(409).json({ error: 'Email already registered' });
  const hash = await bcrypt.hash(password, 10);
  const r = await db.run('INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)', [name, em, hash, role]);
  const user = { id: r.id, name, email: em, role };
  res.status(201).json({ token: tokenFor(user), user });
}));
app.post('/api/auth/login', wrap(async (req, res) => {
  const { email, password } = req.body || {};
  const u = await db.get('SELECT * FROM users WHERE email=?', [String(email || '').toLowerCase().trim()]);
  if (!u || !(await bcrypt.compare(password || '', u.password_hash)))
    return res.status(401).json({ error: 'Invalid email or password' });
  const user = { id: u.id, name: u.name, email: u.email, role: u.role };
  res.json({ token: tokenFor(user), user });
}));
app.get('/api/auth/me', auth, (req, res) => res.json({ user: req.user }));

// ---------- Students ----------
app.get('/api/students', wrap(async (req, res) => {
  let rows = (await db.all('SELECT * FROM students ORDER BY score DESC')).map(parseStudent);
  const { q, domain, skill } = req.query;
  if (domain) rows = rows.filter((s) => s.domain === domain);
  if (skill) rows = rows.filter((s) => s.skills.includes(skill));
  if (q) { const t = q.toLowerCase(); rows = rows.filter((s) => (s.name + s.domain + s.skills.join(' ')).toLowerCase().includes(t)); }
  res.json({ students: rows });
}));
app.get('/api/students/:id', wrap(async (req, res) => {
  const s = parseStudent(await db.get('SELECT * FROM students WHERE id=?', [req.params.id]));
  if (!s) return res.status(404).json({ error: 'Student not found' });
  res.json({ student: s });
}));
app.post('/api/students', auth, wrap(async (req, res) => {
  const { name, domain, skills, bio, github, portfolio } = req.body || {};
  if (!name || !DOMAINS.includes(domain)) return res.status(400).json({ error: 'Name and valid domain required' });
  const cleanSkills = (Array.isArray(skills) ? skills : []).filter((s) => SKILLS.includes(s));
  const r = await db.run(
    'INSERT INTO students (user_id,name,domain,skills,bio,github,portfolio) VALUES (?,?,?,?,?,?,?)',
    [req.user.id, name, domain, JSON.stringify(cleanSkills), bio || '', github || '', portfolio || '']);
  res.status(201).json({ student: parseStudent(await db.get('SELECT * FROM students WHERE id=?', [r.id])) });
}));
app.delete('/api/students/:id', auth, wrap(async (req, res) => {
  const s = await db.get('SELECT * FROM students WHERE id=?', [req.params.id]);
  if (!s) return res.status(404).json({ error: 'Student not found' });
  if (req.user.role !== 'admin' && s.user_id !== req.user.id) return res.status(403).json({ error: 'Not your profile' });
  await db.run('DELETE FROM students WHERE id=?', [req.params.id]);
  res.json({ ok: true });
}));

// ---------- Screening (server-graded) ----------
app.get('/api/screening/:domain', (req, res) => {
  const qs = QUESTIONS[req.params.domain];
  if (!qs) return res.status(404).json({ error: 'Unknown domain' });
  res.json({ questions: qs.map(({ q, options }) => ({ q, options })) });
});
app.post('/api/screening/submit', auth, wrap(async (req, res) => {
  const { student_id, domain, answers } = req.body || {};
  const qs = QUESTIONS[domain];
  if (!qs || !Array.isArray(answers)) return res.status(400).json({ error: 'Domain and answers required' });
  const student = await db.get('SELECT * FROM students WHERE id=?', [student_id]);
  if (!student) return res.status(404).json({ error: 'Create your student profile first' });
  if (req.user.role !== 'admin' && student.user_id !== req.user.id) return res.status(403).json({ error: 'Not your profile' });
  const correct = qs.reduce((a, q, i) => a + (answers[i] === q.answer ? 1 : 0), 0);
  const score = Math.round((correct / qs.length) * 100);
  const verified = score >= 60 ? 1 : 0;
  const skills = JSON.parse(student.skills || '[]');
  const summary = genAiSummary({ name: student.name, domain, skills, score, bio: student.bio });
  await db.run('UPDATE students SET score=?, verified=?, summary=? WHERE id=?', [score, verified, summary, student_id]);
  await db.run('INSERT INTO screening_attempts (student_id,user_id,domain,score,total) VALUES (?,?,?,?,?)',
    [student_id, req.user.id, domain, score, qs.length]);
  res.json({ score, correct, total: qs.length, verified: Boolean(verified), summary,
    student: parseStudent(await db.get('SELECT * FROM students WHERE id=?', [student_id])) });
}));

// ---------- Projects ----------
app.get('/api/projects', wrap(async (req, res) => {
  let rows = (await db.all('SELECT * FROM projects ORDER BY id DESC')).map(parseProject);
  const { q, domain } = req.query;
  if (domain) rows = rows.filter((p) => p.domain === domain);
  if (q) { const t = q.toLowerCase(); rows = rows.filter((p) => (p.title + p.description + p.skills.join(' ')).toLowerCase().includes(t)); }
  res.json({ projects: rows });
}));
app.post('/api/projects/extract-skills', (req, res) => {
  res.json({ skills: extractSkills(`${req.body?.title || ''} ${req.body?.description || ''}`) });
});
app.post('/api/projects', auth, wrap(async (req, res) => {
  const { title, description, domain, skills, budget, duration } = req.body || {};
  if (!title || !description || !DOMAINS.includes(domain)) return res.status(400).json({ error: 'Title, description and valid domain required' });
  let cleanSkills = (Array.isArray(skills) ? skills : []).filter((s) => SKILLS.includes(s));
  if (!cleanSkills.length) cleanSkills = extractSkills(`${title} ${description}`);
  const r = await db.run(
    'INSERT INTO projects (user_id,title,description,domain,skills,budget,duration) VALUES (?,?,?,?,?,?,?)',
    [req.user.id, title, description, domain, JSON.stringify(cleanSkills), Number(budget) || 0, duration || '']);
  res.status(201).json({ project: parseProject(await db.get('SELECT * FROM projects WHERE id=?', [r.id])) });
}));
app.delete('/api/projects/:id', auth, wrap(async (req, res) => {
  const p = await db.get('SELECT * FROM projects WHERE id=?', [req.params.id]);
  if (!p) return res.status(404).json({ error: 'Project not found' });
  if (req.user.role !== 'admin' && p.user_id !== req.user.id) return res.status(403).json({ error: 'Not your project' });
  await db.run('DELETE FROM projects WHERE id=?', [req.params.id]);
  res.json({ ok: true });
}));

// ---------- ML–QML pipeline + recommendations ----------
app.post('/api/pipeline/run', optionalAuth, wrap(async (req, res) => {
  const students = (await db.all('SELECT * FROM students ORDER BY id')).map(parseStudent);
  const { assignments } = runPipeline(students);
  for (let i = 0; i < students.length; i++)
    await db.run('UPDATE students SET cluster_id=? WHERE id=?', [assignments[i], students[i].id]);
  const clusters = [0, 1, 2, 3, 4].map((c) => ({
    cluster: c + 1,
    students: students.filter((_, i) => assignments[i] === c)
      .map((s) => ({ id: s.id, name: s.name, domain: s.domain, score: s.score, skills: s.skills }))
  }));
  res.json({ ok: true, simulator: true, note: 'ZZFeatureMap fidelity-kernel spectral clustering (statevector-style simulator, no quantum hardware)', clusters });
}));
app.get('/api/clusters', wrap(async (req, res) => {
  const students = (await db.all('SELECT * FROM students ORDER BY id')).map(parseStudent);
  const clusters = [0, 1, 2, 3, 4].map((c) => ({
    cluster: c + 1,
    students: students.filter((s) => s.cluster_id === c)
      .map((s) => ({ id: s.id, name: s.name, domain: s.domain, score: s.score, skills: s.skills }))
  }));
  res.json({ clusters, unassigned: students.filter((s) => s.cluster_id === null || s.cluster_id === undefined).length });
}));
app.post('/api/projects/:id/recommendations', optionalAuth, wrap(async (req, res) => {
  const project = parseProject(await db.get('SELECT * FROM projects WHERE id=?', [req.params.id]));
  if (!project) return res.status(404).json({ error: 'Project not found' });
  const students = (await db.all('SELECT * FROM students')).map(parseStudent);
  const ranked = recommend(project, students).slice(0, 10);
  await db.run('DELETE FROM recommendations WHERE project_id=?', [project.id]);
  for (const r of ranked)
    await db.run('INSERT INTO recommendations (project_id,student_id,match_pct,reasons) VALUES (?,?,?,?)',
      [project.id, r.student.id, r.match_pct, JSON.stringify(r.reasons)]);
  res.json({ project, recommendations: ranked.map((r) => ({ student: r.student, match_pct: r.match_pct, reasons: r.reasons })) });
}));

// ---------- Applications + shortlists ----------
app.post('/api/projects/:id/apply', auth, wrap(async (req, res) => {
  const project = await db.get('SELECT * FROM projects WHERE id=?', [req.params.id]);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  const mine = await db.get('SELECT * FROM students WHERE user_id=? ORDER BY id DESC', [req.user.id]);
  const r = await db.run('INSERT INTO applications (project_id,student_id,user_id,message) VALUES (?,?,?,?)',
    [project.id, mine ? mine.id : null, req.user.id, req.body?.message || '']);
  res.status(201).json({ ok: true, application_id: r.id });
}));
app.get('/api/applications/mine', auth, wrap(async (req, res) => {
  const rows = await db.all(
    `SELECT a.*, p.title AS project_title FROM applications a JOIN projects p ON p.id=a.project_id
     WHERE a.user_id=? ORDER BY a.id DESC`, [req.user.id]);
  res.json({ applications: rows });
}));
app.post('/api/shortlists', auth, wrap(async (req, res) => {
  const { student_id } = req.body || {};
  if (!(await db.get('SELECT id FROM students WHERE id=?', [student_id])))
    return res.status(404).json({ error: 'Student not found' });
  if (await db.get('SELECT id FROM shortlists WHERE user_id=? AND student_id=?', [req.user.id, student_id]))
    return res.json({ ok: true, already: true });
  await db.run('INSERT INTO shortlists (user_id,student_id) VALUES (?,?)', [req.user.id, student_id]);
  res.status(201).json({ ok: true });
}));
app.get('/api/shortlists/mine', auth, wrap(async (req, res) => {
  const rows = await db.all(
    `SELECT s.* FROM shortlists sh JOIN students s ON s.id=sh.student_id WHERE sh.user_id=? ORDER BY sh.id DESC`,
    [req.user.id]);
  res.json({ students: rows.map(parseStudent) });
}));
app.delete('/api/shortlists/:studentId', auth, wrap(async (req, res) => {
  await db.run('DELETE FROM shortlists WHERE user_id=? AND student_id=?', [req.user.id, req.params.studentId]);
  res.json({ ok: true });
}));

// ---------- Dashboard / admin ----------
app.get('/api/dashboard', wrap(async (req, res) => {
  const count = async (t) => Number((await db.get(`SELECT COUNT(*) AS c FROM ${t}`)).c);
  const students = (await db.all('SELECT * FROM students')).map(parseStudent);
  const byDomain = DOMAINS.map((d) => ({ domain: d, students: students.filter((s) => s.domain === d).length }));
  res.json({
    students: await count('students'), projects: await count('projects'),
    applications: await count('applications'), users: await count('users'),
    verified: students.filter((s) => s.verified).length,
    avgScore: students.length ? Math.round(students.reduce((a, s) => a + (s.score || 0), 0) / students.length) : 0,
    byDomain, database: db.kind
  });
}));
app.get('/api/admin/overview', auth, wrap(async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  const users = await db.all('SELECT id,name,email,role,created_at FROM users ORDER BY id');
  const applications = await db.all(
    `SELECT a.*, p.title AS project_title FROM applications a JOIN projects p ON p.id=a.project_id ORDER BY a.id DESC`);
  res.json({ users, applications });
}));

// Serve built frontend (one Render service, like Terraa)
const dist = path.join(__dirname, '..', '..', 'frontend', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(dist, 'index.html'));
  });
}
const PORT = process.env.PORT || 4000;
if (require.main === module) {
  db.init()
    .then(() => app.listen(PORT, () => console.log(`lance-free backend on :${PORT} (database: ${db.kind})`)))
    .catch((e) => { console.error('DB init failed', e); process.exit(1); });
}
module.exports = { app, db };
