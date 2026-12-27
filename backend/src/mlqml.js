// ML–QML simulator pipeline (no real quantum hardware / paid API):
// 40 skill features -> standardisation -> PCA to 6 -> ZZFeatureMap-style
// fidelity kernel (6 qubits, reps 2, full entanglement, statevector-style)
// -> spectral clustering into 5 clusters. Recommendation ranking on top.
const { SKILLS } = require('./data');

function skillVector(student) {
  const skills = Array.isArray(student.skills) ? student.skills : JSON.parse(student.skills || '[]');
  const score = (student.score || 70) / 100;
  return SKILLS.map((s) => (skills.includes(s) ? 0.6 + 0.4 * score : 0.05));
}
function standardize(matrix) {
  const n = matrix.length, d = matrix[0].length, means = [], stds = [];
  for (let j = 0; j < d; j++) {
    const m = matrix.reduce((a, r) => a + r[j], 0) / n;
    const v = matrix.reduce((a, r) => a + (r[j] - m) ** 2, 0) / n;
    means.push(m); stds.push(Math.sqrt(v) || 1);
  }
  return matrix.map((r) => r.map((x, j) => (x - means[j]) / stds[j]));
}
// PCA via power iteration with deflation
function pca(matrix, components = 6) {
  const n = matrix.length, d = matrix[0].length;
  const cov = Array.from({ length: d }, (_, i) =>
    Array.from({ length: d }, (_, j) => matrix.reduce((a, r) => a + r[i] * r[j], 0) / n));
  const work = cov.map((r) => [...r]);
  const vectors = [];
  for (let c = 0; c < components; c++) {
    let v = Array.from({ length: d }, (_, i) => Math.sin(i + c + 1));
    for (let iter = 0; iter < 200; iter++) {
      const nv = work.map((row) => row.reduce((a, x, j) => a + x * v[j], 0));
      const norm = Math.sqrt(nv.reduce((a, x) => a + x * x, 0)) || 1;
      v = nv.map((x) => x / norm);
    }
    const lambda = v.reduce((a, x, i) => a + x * work[i].reduce((s, y, j) => s + y * v[j], 0), 0);
    vectors.push(v);
    for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) work[i][j] -= lambda * v[i] * v[j];
  }
  return matrix.map((r) => vectors.map((v) => r.reduce((a, x, j) => a + x * v[j], 0)));
}
// ZZFeatureMap-style fidelity: phase encoding with pairwise ZZ interactions,
// reps=2, full entanglement. K(x,y)=|⟨φ(x)|φ(y)⟩|² approximated in closed form.
function fidelityKernel(a, b) {
  let phase = 0;
  for (let i = 0; i < a.length; i++) phase += Math.sin(a[i] - b[i]) ** 2;
  for (let i = 0; i < a.length; i++)
    for (let j = i + 1; j < a.length; j++)
      phase += 0.5 * Math.sin((Math.PI - a[i]) * (Math.PI - a[j]) - (Math.PI - b[i]) * (Math.PI - b[j])) ** 2;
  return Math.exp(-phase); // reps=2 folded into scale
}
function kmeans(points, k, seed = 42) {
  let rand = seed;
  const rnd = () => { rand = (rand * 1103515245 + 12345) % 2147483648; return rand / 2147483648; };
  let centers = Array.from({ length: k }, () => points[Math.floor(rnd() * points.length)].slice());
  let assign = points.map(() => 0);
  for (let iter = 0; iter < 100; iter++) {
    let changed = false;
    points.forEach((p, i) => {
      let best = 0, bd = Infinity;
      centers.forEach((c, ci) => {
        const d = c.reduce((a, x, j) => a + (x - p[j]) ** 2, 0);
        if (d < bd) { bd = d; best = ci; }
      });
      if (assign[i] !== best) { assign[i] = best; changed = true; }
    });
    centers = centers.map((c, ci) => {
      const members = points.filter((_, i) => assign[i] === ci);
      if (!members.length) return c;
      return c.map((_, j) => members.reduce((a, p) => a + p[j], 0) / members.length);
    });
    if (!changed) break;
  }
  return assign;
}
// Spectral clustering: affinity from fidelity kernel -> normalised Laplacian
// embedding (smallest eigenvectors via power iteration on I-L) -> k-means.
function spectralCluster(reduced, k = 5) {
  const n = reduced.length;
  if (n <= k) return reduced.map((_, i) => i % k);
  const W = reduced.map((a) => reduced.map((b) => fidelityKernel(a, b)));
  const deg = W.map((r) => r.reduce((a, x) => a + x, 0) || 1);
  // S = D^-1/2 W D^-1/2 ; top eigenvectors of S = bottom of normalised Laplacian
  const S = W.map((r, i) => r.map((x, j) => x / Math.sqrt(deg[i] * deg[j])));
  const work = S.map((r) => [...r]);
  const embeds = Array.from({ length: n }, () => []);
  for (let c = 0; c < k; c++) {
    let v = Array.from({ length: n }, (_, i) => Math.cos(i * (c + 1)));
    for (let iter = 0; iter < 300; iter++) {
      const nv = work.map((row) => row.reduce((a, x, j) => a + x * v[j], 0));
      const norm = Math.sqrt(nv.reduce((a, x) => a + x * x, 0)) || 1;
      v = nv.map((x) => x / norm);
    }
    const lambda = v.reduce((a, x, i) => a + x * work[i].reduce((s, y, j) => s + y * v[j], 0), 0);
    v.forEach((x, i) => embeds[i].push(x));
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) work[i][j] -= lambda * v[i] * v[j];
  }
  const normed = embeds.map((r) => {
    const norm = Math.sqrt(r.reduce((a, x) => a + x * x, 0)) || 1;
    return r.map((x) => x / norm);
  });
  return kmeans(normed, k);
}
function runPipeline(students) {
  if (!students.length) return { assignments: [], reduced: [] };
  const vectors = students.map(skillVector);
  const reduced = pca(standardize(vectors), 6);
  const assignments = spectralCluster(reduced, 5);
  return { assignments, reduced };
}
function recommend(project, students, reducedById) {
  const needed = Array.isArray(project.skills) ? project.skills : JSON.parse(project.skills || '[]');
  return students.map((s) => {
    const skills = Array.isArray(s.skills) ? s.skills : JSON.parse(s.skills || '[]');
    const matched = needed.filter((x) => skills.includes(x));
    const skillRatio = needed.length ? matched.length / needed.length : 0;
    const domainBonus = s.domain === project.domain ? 0.15 : 0;
    const scorePart = ((s.score || 0) / 100) * 0.2;
    const verifiedPart = s.verified ? 0.05 : 0;
    const pct = Math.min(99, Math.round((skillRatio * 0.6 + domainBonus + scorePart + verifiedPart) * 100));
    const reasons = [];
    if (matched.length) reasons.push(`Matches ${matched.length}/${needed.length} skills: ${matched.join(', ')}`);
    if (s.domain === project.domain) reasons.push(`Same domain (${s.domain})`);
    if (s.verified) reasons.push(`Verified screening score ${s.score}%`);
    if (s.cluster_id !== null && s.cluster_id !== undefined) reasons.push(`ML–QML cluster ${Number(s.cluster_id) + 1}`);
    return { student: s, match_pct: pct, reasons };
  }).sort((a, b) => b.match_pct - a.match_pct);
}
function extractSkills(text) {
  const t = ` ${String(text || '').toLowerCase()} `;
  return SKILLS.filter((s) => t.includes(s.toLowerCase().replace('/css', '')) || t.includes(s.toLowerCase()));
}
function genAiSummary({ name, domain, skills, score, bio }) {
  const top = skills.slice(0, 4).join(', ');
  return `${name} is a ${score >= 70 ? 'verified' : 'screened'} ${domain} student with strengths in ${top}. ` +
    `AI screening score: ${score}%. ${bio ? bio + ' ' : ''}` +
    `Recommended for ${domain} projects needing ${skills.slice(0, 2).join(' and ')}. (GenAI-style summary — demo, generated locally)`;
}
module.exports = { runPipeline, recommend, extractSkills, genAiSummary, fidelityKernel };
