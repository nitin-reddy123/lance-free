import React, { useEffect, useMemo, useRef, useState } from 'react';
import { api, getToken, setToken } from './api.js';

export function Logo({ size = 30, dark = false }) {
  return (
    <svg className="logo-mark" width={size} height={size} viewBox="0 0 100 100" aria-label="lance-free logo">
      <g stroke={dark ? '#000' : '#fff'} strokeWidth="11" strokeLinecap="square">
        <line x1="52" y1="10" x2="46" y2="90" />
        <line x1="14" y1="34" x2="86" y2="62" />
        <line x1="84" y1="30" x2="20" y2="72" />
      </g>
    </svg>
  );
}
const Stars = () => (
  <span className="stars" aria-hidden="true">
    {Array.from({ length: 26 }).map((_, i) => (
      <i key={i} style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 100}%`, animationDelay: `${(i % 7) * 0.35}s` }} />
    ))}
  </span>
);
function useReveal(dep) {
  useEffect(() => {
    const els = document.querySelectorAll('.reveal:not(.in)');
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add('in')), { threshold: 0.12 });
    els.forEach((el) => io.observe(el));
    const t = setTimeout(() => els.forEach((el) => el.classList.add('in')), 350);
    return () => { io.disconnect(); clearTimeout(t); };
  }, [dep]);
}
function Counter({ value, suffix = '' }) {
  const [n, setN] = useState(0); const ref = useRef(null);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      const t0 = performance.now();
      const tick = (t) => { const p = Math.min(1, (t - t0) / 1200); setN(Math.round(value * p)); if (p < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, [value]);
  return <span ref={ref}>{n}{suffix}</span>;
}

export default function App() {
  const [view, setView] = useState('home');
  const [user, setUser] = useState(null);
  const [meta, setMeta] = useState({ skills: [], domains: [], domainSkills: {} });
  const [students, setStudents] = useState([]);
  const [projects, setProjects] = useState([]);
  const [clusters, setClusters] = useState([]);
  const [dash, setDash] = useState(null);
  const [toast, setToast] = useState('');
  const [query, setQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState('');
  const [recs, setRecs] = useState(null);
  const [shortlisted, setShortlisted] = useState([]);
  const [myApps, setMyApps] = useState([]);
  const [scrollPct, setScrollPct] = useState(0);
  useReveal(view + students.length + projects.length + domainFilter + query);

  const say = (m) => { setToast(m); setTimeout(() => setToast(''), 3500); };
  const loadAll = async () => {
    const [m, s, p, c, d] = await Promise.all([
      api('/api/meta'), api('/api/students'), api('/api/projects'), api('/api/clusters'), api('/api/dashboard')]);
    setMeta(m); setStudents(s.students); setProjects(p.projects); setClusters(c.clusters); setDash(d);
  };
  useEffect(() => {
    loadAll().catch((e) => say(e.message));
    if (getToken()) api('/api/auth/me').then((r) => setUser(r.user)).catch(() => setToken(null));
    const onScroll = () => {
      const h = document.documentElement;
      setScrollPct(h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    if (!user) { setShortlisted([]); setMyApps([]); return; }
    api('/api/shortlists/mine').then((r) => setShortlisted(r.students.map((s) => s.id))).catch(() => {});
    api('/api/applications/mine').then((r) => setMyApps(r.applications)).catch(() => {});
  }, [user, view]);
  const changeDomain = (d) => { setDomainFilter(d); setRecs(null); };
  const go = (v) => { setView(v); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const logout = () => { setToken(null); setUser(null); say('Logged out'); go('home'); };

  const filteredStudents = useMemo(() => students.filter((s) =>
    (!domainFilter || s.domain === domainFilter) &&
    (!query || (s.name + s.domain + s.skills.join(' ')).toLowerCase().includes(query.toLowerCase()))), [students, query, domainFilter]);
  const filteredProjects = useMemo(() => projects.filter((p) =>
    (!domainFilter || p.domain === domainFilter) &&
    (!query || (p.title + p.description + p.skills.join(' ')).toLowerCase().includes(query.toLowerCase()))), [projects, query, domainFilter]);

  const nav = [['home', 'Home'], ['students', 'Students'], ['projects', 'Projects'], ['clusters', 'Clusters'], ['research', 'Research'], ['dashboard', 'Dashboard']];
  return (
    <div className="app">
      <div className="scroll-progress" style={{ transform: `scaleX(${scrollPct})` }} />
      <header className="topbar">
        <button className="brand" onClick={() => go('home')}><Logo /> lance-free</button>
        <nav className="pill-nav">
          {nav.map(([v, label]) => (
            <button key={v} className={view === v ? 'active' : ''} onClick={() => go(v)}>{label}</button>
          ))}
        </nav>
        <div className="auth-actions">
          {user ? (<>
            <span className="user-chip">{user.name} · {user.role}</span>
            <button className="btn ghost" onClick={logout}>Logout</button>
          </>) : (<>
            <button className="btn ghost" onClick={() => go('join')}>Login</button>
            <button className="btn white" onClick={() => go('join')}>Sign up</button>
          </>)}
        </div>
      </header>

      <main key={view} className="view">
        {view === 'home' && <Home go={go} students={students} dash={dash} />}
        {view === 'students' && (
          <section className="page">
            <h1>Verified students</h1>
            <Filters query={query} setQuery={setQuery} domainFilter={domainFilter} setDomainFilter={changeDomain} domains={meta.domains} />
            <div className="grid">
              {filteredStudents.map((s, i) => (
                <StudentCard key={s.id} s={s} i={i} user={user} say={say}
                  shortlisted={shortlisted.includes(s.id)}
                  onShortlist={async () => {
                    if (!user) return go('join');
                    try {
                      if (shortlisted.includes(s.id)) { await api(`/api/shortlists/${s.id}`, { method: 'DELETE' }); setShortlisted(shortlisted.filter((x) => x !== s.id)); }
                      else { await api('/api/shortlists', { method: 'POST', body: { student_id: s.id } }); setShortlisted([...shortlisted, s.id]); say('Shortlisted ✓'); }
                    } catch (e) { say(e.message); }
                  }} />
              ))}
            </div>
            {!filteredStudents.length && <p className="empty">No students match. Try clearing filters.</p>}
          </section>
        )}
        {view === 'projects' && (
          <section className="page">
            <div className="page-head"><h1>Client projects</h1>
              <button className="btn black" onClick={() => (user ? go('post') : go('join'))}>+ Post a project</button></div>
            <Filters query={query} setQuery={setQuery} domainFilter={domainFilter} setDomainFilter={changeDomain} domains={meta.domains} />
            {recs && (
              <div className="rec-panel reveal in">
                <h2>Best matches for “{recs.project.title}”</h2>
                <p className="muted">ML–QML recommendation (simulator) — ranked by skill match, domain, verified score and cluster.</p>
                {recs.recommendations.slice(0, 5).map((r) => (
                  <div className="rec-row" key={r.student.id}>
                    <div><strong>{r.student.name}</strong> <span className="muted">{r.student.domain}</span>
                      <div className="muted small">{r.reasons.join(' · ')}</div></div>
                    <div className="match">{r.match_pct}%</div>
                  </div>
                ))}
                <button className="btn ghost light" onClick={() => setRecs(null)}>Close</button>
              </div>
            )}
            <div className="grid">
              {filteredProjects.map((p, i) => (
                <article className="card reveal" key={p.id} style={{ transitionDelay: `${(i % 6) * 60}ms` }}>
                  <div className="card-top"><span className="tag">{p.domain}</span>{p.is_demo && <span className="demo">Demo</span>}</div>
                  <h3>{p.title}</h3><p>{p.description}</p>
                  <div className="chips">{p.skills.map((s) => <span key={s}>{s}</span>)}</div>
                  <p className="muted">₹{Number(p.budget).toLocaleString('en-IN')} · {p.duration || 'Flexible'} · {p.status}</p>
                  <div className="row">
                    <button className="btn black" onClick={async () => {
                      try { setRecs(await api(`/api/projects/${p.id}/recommendations`, { method: 'POST', body: {} })); window.scrollTo({ top: 0, behavior: 'smooth' }); }
                      catch (e) { say(e.message); }
                    }}>Recommend students</button>
                    <button className="btn ghost dark" onClick={async () => {
                      if (!user) return go('join');
                      try { await api(`/api/projects/${p.id}/apply`, { method: 'POST', body: { message: 'Interested' } }); say('Applied ✓'); }
                      catch (e) { say(e.message); }
                    }}>Apply</button>
                  </div>
                </article>
              ))}
            </div>
            {!filteredProjects.length && <p className="empty">No projects match.</p>}
          </section>
        )}
        {view === 'clusters' && <Clusters clusters={clusters} say={say} reload={loadAll} />}
        {view === 'research' && <Research />}
        {view === 'dashboard' && <Dashboard dash={dash} user={user} myApps={myApps} shortlisted={shortlisted} students={students} go={go} />}
        {view === 'join' && <Join setUser={setUser} go={go} say={say} />}
        {view === 'profile' && <ProfileForm meta={meta} user={user} go={go} say={say} reload={loadAll} />}
        {view === 'post' && <ProjectForm meta={meta} go={go} say={say} reload={loadAll} />}
      </main>

      <footer>
        <div className="brand"><Logo size={24} /> lance-free</div>
        <p>Hybrid Quantum–Classical Student Freelancing Platform · Quantum &amp; GenAI run as simulator/demo in this version.</p>
      </footer>
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function Filters({ query, setQuery, domainFilter, setDomainFilter, domains }) {
  return (
    <div className="filters">
      <input placeholder="Search name, skill, project…" value={query} onChange={(e) => setQuery(e.target.value)} />
      <select value={domainFilter} onChange={(e) => setDomainFilter(e.target.value)}>
        <option value="">All domains</option>
        {domains.map((d) => <option key={d}>{d}</option>)}
      </select>
    </div>
  );
}
function StudentCard({ s, i, shortlisted, onShortlist }) {
  return (
    <article className="card reveal tilt" style={{ transitionDelay: `${(i % 6) * 60}ms` }}>
      <div className="card-top"><span className="tag">{s.domain}</span>{s.is_demo && <span className="demo">Demo</span>}</div>
      <h3>{s.name} {s.verified && <span className="verified" title="Verified screening">✓ Verified</span>}</h3>
      <p className="muted">{s.summary || s.bio || 'Student freelancer'}</p>
      <div className="chips">{s.skills.map((x) => <span key={x}>{x}</span>)}</div>
      <div className="scorebar"><i style={{ width: `${s.score}%` }} /></div>
      <p className="muted small">Screening {s.score}%{s.cluster_id !== null && s.cluster_id !== undefined ? ` · Cluster ${Number(s.cluster_id) + 1}` : ''}</p>
      <button className={`btn ${shortlisted ? 'black' : 'ghost dark'}`} onClick={onShortlist}>
        {shortlisted ? '★ Shortlisted' : '☆ Shortlist'}
      </button>
    </article>
  );
}

function Home({ go, students, dash }) {
  const heroRef = useRef(null);
  const onMove = (e) => {
    const el = heroRef.current; if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
    el.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
  };
  const top = [...students].sort((a, b) => b.score - a.score).slice(0, 3);
  const tones = ['tone-red', 'tone-orange', 'tone-dark'];
  return (
    <>
      <section className="hero" ref={heroRef} onMouseMove={onMove}>
        <div className="streaks" aria-hidden="true"><i /><i /><i /><i /></div>
        <div className="hero-inner">
          <span className="announce">✳ AI screening · GenAI profiles · ML–QML matching</span>
          <h1>
            {'Verified skills.'.split(' ').map((w, i) => <span className="word" style={{ animationDelay: `${i * 0.12}s` }} key={i}>{w} </span>)}
            <br />
            <span className="light-line">
              {'Perfect matches.'.split(' ').map((w, i) => <span className="word" style={{ animationDelay: `${0.3 + i * 0.12}s` }} key={i}>{w} </span>)}
            </span>
          </h1>
          <p>Students prove skills through AI screening. Clients post projects.
             Our hybrid ML–QML engine recommends the right student — with reasons.</p>
          <div className="row center">
            <button className="btn space magnetic" onClick={() => go('join')}><Stars />Start today →</button>
            <button className="btn ghost light" onClick={() => go('projects')}>Browse projects</button>
          </div>
        </div>
        <div className="hero-cards">
          {top.map((s, i) => (
            <article className={`profile-card ${tones[i]}`} key={s.id}>
              <div className="pc-top"><Logo size={20} /><span>{s.verified ? '✓ Verified' : 'Student'}</span></div>
              <h3>{s.name}</h3><p>{s.domain}</p>
              <div className="chips light">{s.skills.slice(0, 3).map((x) => <span key={x}>{x}</span>)}</div>
              <div className="pc-score">{s.score}%<small>screening score</small></div>
            </article>
          ))}
        </div>
      </section>

      <div className="marquee" aria-hidden="true"><div>
        {['Python', 'React', 'Machine Learning', 'Figma', 'Qiskit', 'Flutter', 'SQL', 'Node.js', 'NLP', 'Power BI', 'Docker', 'UI/UX']
          .concat(['Python', 'React', 'Machine Learning', 'Figma', 'Qiskit', 'Flutter', 'SQL', 'Node.js', 'NLP', 'Power BI', 'Docker', 'UI/UX'])
          .map((s, i) => <span key={i}>{s} ✳</span>)}
      </div></div>

      <section className="section reveal">
        <h2>The problem</h2>
        <p className="lead">Freelancing platforms trust self-declared skills and ratings. Skilled students with no work
          history face a cold-start problem — clients cannot tell who is actually good.</p>
        <div className="grid three">
          {[['1 · AI screening', 'Domain MCQs and assessments verify real competency before enrolment.'],
            ['2 · GenAI profile', 'Screening, resume and portfolio become a structured verified profile.'],
            ['3 · ML–QML matching', '40 skills → PCA → quantum-kernel clustering → ranked recommendations.']]
            .map(([t, d]) => <article className="card reveal" key={t}><h3>{t}</h3><p>{d}</p></article>)}
        </div>
      </section>

      <section className="section dark reveal">
        <h2>Results from our study</h2>
        <div className="stats">
          <div><strong><Counter value={90} suffix="%" /></strong><span>Screening F1 (0.90)</span></div>
          <div><strong><Counter value={92} suffix="%" /></strong><span>Screening agreement</span></div>
          <div><strong><Counter value={84} suffix="%" /></strong><span>Recommendation Precision@5 (0.84)</span></div>
          <div><strong><Counter value={89} suffix="%" /></strong><span>NDCG@10 (0.89)</span></div>
        </div>
        <p className="muted">Preliminary evaluation: 20 student profiles, 10 client projects, statevector simulator.
          {dash ? ` Live now: ${dash.students} students · ${dash.projects} projects · database: ${dash.database}.` : ''}</p>
        <button className="btn white" onClick={() => go('research')}>See full research →</button>
      </section>

    </>
  );
}

function Clusters({ clusters, say, reload }) {
  const [busy, setBusy] = useState(false);
  return (
    <section className="page">
      <div className="page-head"><h1>Skill clusters</h1>
        <button className="btn black" disabled={busy} onClick={async () => {
          setBusy(true);
          try { const r = await api('/api/pipeline/run', { method: 'POST', body: {} }); say('ML–QML pipeline ran ✓'); await reload(); }
          catch (e) { say(e.message); } finally { setBusy(false); }
        }}>{busy ? 'Running…' : 'Run ML–QML pipeline'}</button></div>
      <p className="muted">40 skill features → standardisation → PCA (6) → 6-qubit ZZFeatureMap fidelity kernel
        (reps 2, full entanglement) → spectral clustering. Simulator — no quantum hardware.</p>
      <div className="cluster-map" aria-hidden="true">
        <svg viewBox="0 0 600 180">
          {clusters.map((c, i) => <line key={'l' + i} x1="300" y1="90" x2={70 + i * 115} y2={i % 2 ? 140 : 40} className="cluster-line" />)}
          <circle cx="300" cy="90" r="16" className="cluster-core" />
          {clusters.map((c, i) => <g key={i}><circle cx={70 + i * 115} cy={i % 2 ? 140 : 40} r="24" className="cluster-node" />
            <text x={70 + i * 115} y={(i % 2 ? 140 : 40) + 5} textAnchor="middle">{c.students.length}</text></g>)}
        </svg>
      </div>
      <div className="grid">
        {clusters.map((c) => (
          <article className="card reveal" key={c.cluster}>
            <h3>Cluster {c.cluster}</h3>
            {c.students.length ? c.students.map((s) => (
              <p key={s.id}><strong>{s.name}</strong> <span className="muted">· {s.domain} · {s.score}%</span></p>
            )) : <p className="muted">Empty — run the pipeline.</p>}
          </article>
        ))}
      </div>
    </section>
  );
}

function Research() {
  const rows = [
    ['Objectives', 'AI screening before enrolment; GenAI verified profiles; hybrid ML–QML skill clustering; intelligent project recommendation; compare hybrid vs classical ML.'],
    ['Methodology', 'Register → AI screening (MCQ/coding/technical) → GenAI competency profile → 40 skill features, StandardScaler, PCA to 6 → 6-qubit ZZFeatureMap (reps 2, full entanglement) → Fidelity Quantum Kernel → Spectral Clustering → recommendation ranking by competency, cluster relevance, verified score and experience.'],
    ['Experimental setup', '20 student profiles · 10 client projects · 40 skill features · 6 domains · 30 screening samples · 80:20 split · 5 clusters · 6 PCA components · statevector simulator. Baselines: K-Means, GMM, QK-Spectral; Content-Based, KNN, GNN.'],
    ['Results', 'Screening F1 0.90, precision 91%, recall 89%, agreement 92%. Hybrid ML–QML Davies–Bouldin Index 0.56 (lowest). Recommendation Precision@5 0.84, Recall@5 0.78, NDCG@10 0.89. Ablation NDCG@10: 0.78 (ML only) → 0.89 (full framework).'],
    ['Existing vs proposed', 'Existing: self-declared skills, ratings, collaborative filtering — cold-start problem. Proposed: verified screening + GenAI profiles + quantum-kernel similarity for better cold-start matching.'],
    ['Limitations', 'Preliminary: limited dataset, statevector simulator, no real quantum hardware yet. This website runs the pipeline as a simulator and GenAI summaries locally (demo).'],
    ['Future scope', 'Real quantum devices, larger diverse datasets, richer feature maps, adaptive assessments, multilingual analysis, scalability/fairness/security evaluation.']
  ];
  return (
    <section className="page">
      <h1>Research</h1>
      <p className="lead">Hybrid Quantum–Classical Learning-Based Intelligent Student Freelancing Platform
        for Skill Verification and Project Recommendation.</p>
      {rows.map(([t, d]) => (
        <article className="card reveal research-card" key={t}><h3>{t}</h3><p>{d}</p></article>
      ))}
    </section>
  );
}

function Dashboard({ dash, user, myApps, shortlisted, students, go }) {
  if (!dash) return <section className="page"><p>Loading…</p></section>;
  return (
    <section className="page">
      <h1>Dashboard</h1>
      <div className="stats light-stats">
        <div><strong><Counter value={dash.students} /></strong><span>Students</span></div>
        <div><strong><Counter value={dash.verified} /></strong><span>Verified</span></div>
        <div><strong><Counter value={dash.projects} /></strong><span>Projects</span></div>
        <div><strong><Counter value={dash.applications} /></strong><span>Applications</span></div>
        <div><strong><Counter value={dash.avgScore} suffix="%" /></strong><span>Avg screening</span></div>
      </div>
      <h2>Students by domain</h2>
      {dash.byDomain.map((d) => (
        <div className="bar-row" key={d.domain}><span>{d.domain}</span>
          <div className="scorebar grow"><i style={{ width: `${dash.students ? (d.students / dash.students) * 100 : 0}%` }} /></div>
          <strong>{d.students}</strong></div>
      ))}
      {user ? (<>
        <h2>My applications</h2>
        {myApps.length ? myApps.map((a) => <p key={a.id}>• {a.project_title} — {a.status}</p>)
          : <p className="muted">No applications yet. <button className="link" onClick={() => go('projects')}>Browse projects</button></p>}
        <h2>My shortlist</h2>
        {shortlisted.length ? students.filter((s) => shortlisted.includes(s.id)).map((s) => <p key={s.id}>★ {s.name} · {s.domain}</p>)
          : <p className="muted">Nothing shortlisted yet.</p>}
        <div className="row">
          <button className="btn black" onClick={() => go('profile')}>Create / update student profile</button>
          <button className="btn ghost dark" onClick={() => go('post')}>Post a project</button>
        </div>
      </>) : <p className="muted">Login to see your applications and shortlist. <button className="link" onClick={() => go('join')}>Login</button></p>}
    </section>
  );
}

function Join({ setUser, go, say }) {
  const [mode, setMode] = useState('register');
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'student' });
  const submit = async (e) => {
    e.preventDefault();
    try {
      const r = await api(mode === 'register' ? '/api/auth/register' : '/api/auth/login',
        { method: 'POST', body: mode === 'register' ? form : { email: form.email, password: form.password } });
      setToken(r.token); setUser(r.user); say(`Welcome, ${r.user.name} ✓`);
      go(r.user.role === 'student' ? 'profile' : 'projects');
    } catch (err) { say(err.message); }
  };
  return (
    <section className="page narrow">
      <div className="auth-card reveal in">
        <Logo size={44} dark />
        <h1>{mode === 'register' ? 'Join lance-free' : 'Welcome back'}</h1>
        <div className="tabs">
          <button className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')}>Sign up</button>
          <button className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>Login</button>
        </div>
        <form onSubmit={submit}>
          {mode === 'register' && <>
            <label>Name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label>I am a
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                <option value="student">Student freelancer</option><option value="client">Client</option>
              </select></label>
          </>}
          <label>Email<input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
          <label>Password<input type="password" required minLength="6" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
          <button className="btn space wide"><Stars />{mode === 'register' ? 'Create account' : 'Login'} →</button>
        </form>
      </div>
    </section>
  );
}

function ProfileForm({ meta, user, go, say, reload }) {
  const [form, setForm] = useState({ name: user?.name || '', domain: meta.domains[0] || 'Web Development', skills: [], bio: '', github: '', portfolio: '' });
  const [student, setStudent] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState([]);
  const [result, setResult] = useState(null);
  if (!user) return <section className="page narrow"><p>Please <button className="link" onClick={() => go('join')}>login</button> first.</p></section>;
  const toggleSkill = (s) => setForm({ ...form, skills: form.skills.includes(s) ? form.skills.filter((x) => x !== s) : [...form.skills, s] });
  const create = async (e) => {
    e.preventDefault();
    try {
      const r = await api('/api/students', { method: 'POST', body: form });
      setStudent(r.student);
      const q = await api(`/api/screening/${encodeURIComponent(form.domain)}`);
      setQuestions(q.questions); setAnswers(Array(q.questions.length).fill(-1));
      say('Profile created — now take the screening quiz');
      await reload();
    } catch (err) { say(err.message); }
  };
  const submitQuiz = async () => {
    if (answers.includes(-1)) return say('Answer all questions');
    try {
      const r = await api('/api/screening/submit', { method: 'POST', body: { student_id: student.id, domain: form.domain, answers } });
      setResult(r); say(r.verified ? `Verified ✓ Score ${r.score}%` : `Score ${r.score}% — try again to verify`);
      await reload();
    } catch (err) { say(err.message); }
  };
  return (
    <section className="page narrow">
      <h1>Student profile + AI screening</h1>
      {!student && (
        <form className="form-card" onSubmit={create}>
          <label>Name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label>Domain<select value={form.domain} onChange={(e) => setForm({ ...form, domain: e.target.value })}>
            {meta.domains.map((d) => <option key={d}>{d}</option>)}</select></label>
          <label>Skills (tap to select)</label>
          <div className="chips selectable">
            {(meta.domainSkills[form.domain] || meta.skills).map((s) => (
              <button type="button" key={s} className={form.skills.includes(s) ? 'sel' : ''} onClick={() => toggleSkill(s)}>{s}</button>
            ))}
          </div>
          <label>About you<textarea value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="Projects, interests…" /></label>
          <label>GitHub<input value={form.github} onChange={(e) => setForm({ ...form, github: e.target.value })} placeholder="github.com/you" /></label>
          <label>Portfolio<input value={form.portfolio} onChange={(e) => setForm({ ...form, portfolio: e.target.value })} /></label>
          <button className="btn black wide">Create profile → screening quiz</button>
        </form>
      )}
      {student && !result && (
        <div className="form-card">
          <h2>{form.domain} screening</h2>
          {questions.map((q, qi) => (
            <fieldset key={qi}><legend>{qi + 1}. {q.q}</legend>
              {q.options.map((o, oi) => (
                <label className="option" key={oi}>
                  <input type="radio" name={`q${qi}`} checked={answers[qi] === oi}
                    onChange={() => setAnswers(answers.map((a, i) => (i === qi ? oi : a)))} /> {o}
                </label>
              ))}
            </fieldset>
          ))}
          <button className="btn space wide" onClick={submitQuiz}><Stars />Submit screening</button>
        </div>
      )}
      {result && (
        <div className="form-card center-text">
          <h2>{result.verified ? '✓ Verified!' : 'Screening complete'}</h2>
          <div className="big-score">{result.score}%</div>
          <p>{result.correct}/{result.total} correct</p>
          <p className="muted">{result.summary}</p>
          <div className="row center">
            <button className="btn black" onClick={() => go('students')}>See my profile</button>
            <button className="btn ghost dark" onClick={() => go('projects')}>Browse projects</button>
          </div>
        </div>
      )}
    </section>
  );
}

function ProjectForm({ meta, go, say, reload }) {
  const [form, setForm] = useState({ title: '', description: '', domain: meta.domains[0] || 'Web Development', skills: [], budget: '', duration: '' });
  const toggleSkill = (s) => setForm({ ...form, skills: form.skills.includes(s) ? form.skills.filter((x) => x !== s) : [...form.skills, s] });
  const autoExtract = async () => {
    try {
      const r = await api('/api/projects/extract-skills', { method: 'POST', body: { title: form.title, description: form.description } });
      setForm({ ...form, skills: r.skills }); say(r.skills.length ? `Extracted: ${r.skills.join(', ')}` : 'No skills found in text');
    } catch (e) { say(e.message); }
  };
  const submit = async (e) => {
    e.preventDefault();
    try {
      await api('/api/projects', { method: 'POST', body: { ...form, budget: Number(form.budget) || 0 } });
      say('Project posted ✓'); await reload(); go('projects');
    } catch (err) { say(err.message); }
  };
  return (
    <section className="page narrow">
      <h1>Post a project</h1>
      <form className="form-card" onSubmit={submit}>
        <label>Title<input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. React website for my shop" /></label>
        <label>Description<textarea required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder="Describe the work. Mention skills like React, Python, Figma…" /></label>
        <button type="button" className="btn ghost dark" onClick={autoExtract}>✨ Auto-extract skills from description</button>
        <label>Domain<select value={form.domain} onChange={(e) => setForm({ ...form, domain: e.target.value })}>
          {meta.domains.map((d) => <option key={d}>{d}</option>)}</select></label>
        <label>Required skills</label>
        <div className="chips selectable">
          {meta.skills.map((s) => (
            <button type="button" key={s} className={form.skills.includes(s) ? 'sel' : ''} onClick={() => toggleSkill(s)}>{s}</button>
          ))}
        </div>
        <div className="row">
          <label className="grow">Budget (₹)<input type="number" min="0" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} /></label>
          <label className="grow">Duration<input value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} placeholder="2 weeks" /></label>
        </div>
        <button className="btn space wide"><Stars />Post project</button>
      </form>
    </section>
  );
}
