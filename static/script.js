const $ = id => document.getElementById(id);
// colour, emoji, horizontal drift, vertical speed, jitter
const M = {
  sadness:['#6f9dff','😢', 0, 2.2, 0],
  joy:    ['#ffd35c','😄', 0,-1.6, .4],
  love:   ['#ff7eb0','❤️', 0,-.6, .2],
  anger:  ['#ff6a4d','😠', 0, 0, 4],
  fear:   ['#b18cff','😨', .3, .2, 1.8],
  surprise:['#4fe0c8','😮', 0, 0, .3]
};
const samples = {
  'Good news':'I finally got the job and I cannot stop smiling',
  'Bad day':'I feel so alone and nothing seems to matter today',
  'Traffic':'I am furious that they cancelled on me again',
  'Night noise':'I am terrified of that strange sound downstairs'
};

for (const k in M) {
  const d = document.createElement('div');
  d.className = 'bar'; d.id = 'b-' + k;
  d.innerHTML = `<span>${k}</span><i style="--k:${M[k][0]}"></i><span>0%</span>`;
  $('bars').append(d);
}
function chip(label, fn, parent) {
  const b = document.createElement('button');
  b.textContent = label; b.onclick = fn; parent.append(b); return b;
}
const fill = t => { $('text').value = t; $('count').textContent = t.length; };
for (const k in samples) chip(k, () => { fill(samples[k]); analyze(); }, $('samples'));

// particle field: each emotion moves differently
const cv = $('sky'), g = cv.getContext('2d');
let W, H, mood = null, mouse = {x:-999, y:-999};
const size = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; };
size(); addEventListener('resize', size);
addEventListener('pointermove', e => mouse = {x:e.clientX, y:e.clientY});
const P = Array.from({length:90}, () => ({x:Math.random()*W, y:Math.random()*H, vx:0, vy:0, r:1+Math.random()*3}));
(function tick() {
  g.clearRect(0, 0, W, H);
  const [col,, dx, dy, j] = mood ? M[mood] : ['#8fa6ff', '', .15, -.2, .1];
  g.fillStyle = g.strokeStyle = col; g.globalAlpha = .55;
  for (const p of P) {
    const mx = p.x - mouse.x, my = p.y - mouse.y, d = Math.hypot(mx, my);
    if (d < 120 && d > 0) { p.vx += mx/d*.5; p.vy += my/d*.5; }
    p.vx *= .95; p.vy *= .95;
    p.x = (p.x + p.vx + dx + (Math.random()-.5)*j + W) % W;
    p.y = (p.y + p.vy + dy*p.r/2 + (Math.random()-.5)*j + H) % H;
    g.beginPath();
    if (mood === 'sadness') { g.moveTo(p.x, p.y); g.lineTo(p.x, p.y + p.r*6); g.stroke(); }
    else if (mood === 'love') { g.font = p.r*5 + 'px serif'; g.fillText('♥', p.x, p.y); }
    else { g.arc(p.x, p.y, p.r, 0, 7); g.fill(); }
  }
  requestAnimationFrame(tick);
})();
function burst() {
  for (const p of P) {
    const a = Math.random()*7, s = 4 + Math.random()*10;
    p.x = W/2; p.y = H/3; p.vx = Math.cos(a)*s; p.vy = Math.sin(a)*s;
  }
}

function show(r) {
  mood = r.predicted_emotion;
  const [col, face] = M[mood];
  document.documentElement.style.setProperty('--c', col);
  $('face').textContent = face;
  $('face').className = ''; void $('face').offsetWidth; $('face').className = 'pop';
  $('name').textContent = mood;
  const pct = r.confidence * 100;
  $('sub').textContent = (pct < 50 ? 'A mixed signal: ' : 'Confidence: ') + pct.toFixed(1) + '%';
  for (const k in M) {
    const v = ((r.all_probabilites[k] || 0) * 100).toFixed(1) + '%';
    const row = $('b-' + k);
    row.children[1].style.setProperty('--w', v);
    row.children[2].textContent = v;
  }
  burst();
}

async function analyze() {
  const text = $('text').value.trim();
  $('error').textContent = '';
  if (!text) { $('error').textContent = 'Type a sentence first.'; return $('text').focus(); }
  if ($('go').disabled) return;
  $('go').disabled = true; $('go').textContent = 'Analyzing…';
  try {
    const res = await fetch('/predict', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({text})});
    if (!res.ok) throw new Error(res.status === 503 ? 'The model is still loading. Try again in a moment.' : `The server returned error ${res.status}. Try again.`);
    const r = await res.json();
    show(r);
    const b = chip(M[r.predicted_emotion][1] + ' ' + text, () => { fill(text); show(r); }, $('history'));
    $('history').prepend(b);
    if ($('history').children.length > 6) $('history').lastChild.remove();
  } catch (e) {
    $('error').textContent = e instanceof TypeError ? 'Could not reach the server. Check your connection and try again.' : e.message;
  } finally {
    $('go').disabled = false; $('go').textContent = 'Analyze feeling';
  }
}
$('go').onclick = analyze;
$('text').oninput = e => $('count').textContent = e.target.value.length;
$('text').onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) analyze(); };

fetch('/health').then(r => r.json())
  .then(h => $('status').textContent = h.model_loaded ? 'Model ready' : 'Model loading')
  .catch(() => $('status').textContent = 'Server offline');
