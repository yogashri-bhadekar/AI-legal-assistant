// ===== STATE =====
let currentModel = 'llama-3.3-70b-versatile';
let currentLang = 'English';
let compareMode = false;
let doc1Loaded = false;
let doc2Loaded = false;
let previousPage = 'homePage';
let chatHistory = []; // { role, text, isCompare }

// ===== PAGE NAVIGATION =====
function showPage(pageId) {
  const current = document.querySelector('.page.active');
  if (current) previousPage = current.id;
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById(pageId).classList.add('active');
}

function goBack() {
  showPage(previousPage || 'homePage');
}

function scrollToFeatures() {
  document.getElementById('featuresSection').scrollIntoView({ behavior: 'smooth' });
}

// ===== FILE UPLOAD =====
document.getElementById('fileInput').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  await uploadFile(file, 1);
});

document.getElementById('fileInput2').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  await uploadFile(file, 2);
});

// Drag & drop for upload area 1
const uploadArea = document.getElementById('uploadArea');
uploadArea.addEventListener('dragover', (e) => { e.preventDefault(); uploadArea.style.borderColor = 'var(--accent)'; });
uploadArea.addEventListener('dragleave', () => { uploadArea.style.borderColor = ''; });
uploadArea.addEventListener('drop', async (e) => {
  e.preventDefault();
  uploadArea.style.borderColor = '';
  const file = e.dataTransfer.files[0];
  if (file && file.type === 'application/pdf') await uploadFile(file, 1);
});

async function uploadFile(file, docNum) {
  const uploadAreaEl = document.getElementById(docNum === 1 ? 'uploadArea' : 'uploadArea2');
  const statusEl = document.getElementById(docNum === 1 ? 'docStatus' : 'docStatus2');
  const nameEl = document.getElementById(docNum === 1 ? 'docName' : 'docName2');
  const chunksEl = document.getElementById(docNum === 1 ? 'docChunks' : 'docChunks2');

  // Show loading state
  uploadAreaEl.querySelector('.upload-text').textContent = '⏳ Uploading...';
  uploadAreaEl.querySelector('.upload-icon').textContent = '⏳';

  const formData = new FormData();
  formData.append('file', file);

  try {
    const endpoint = docNum === 1 ? '/upload' : '/upload2';
    const res = await fetch(endpoint, { method: 'POST', body: formData });
    const data = await res.json();

    nameEl.textContent = file.name;
    chunksEl.textContent = data.message;
    statusEl.style.display = 'block';

    uploadAreaEl.querySelector('.upload-text').textContent = '✅ Document loaded';
    uploadAreaEl.querySelector('.upload-icon').textContent = '✅';

    if (docNum === 1) {
      doc1Loaded = true;
      document.getElementById('headerStatus').textContent = `📄 ${file.name} · Ready`;
      document.getElementById('welcomeScreen').style.display = 'none';
    } else {
      doc2Loaded = true;
    }
  } catch (err) {
    uploadAreaEl.querySelector('.upload-text').textContent = '❌ Upload failed. Try again.';
    uploadAreaEl.querySelector('.upload-icon').textContent = '❌';
    console.error(err);
  }
}

// ===== REMOVE DOCUMENT =====
async function removeDoc(docNum) {
  try {
    await fetch(`/remove/${docNum}`, { method: 'POST' });
  } catch (err) {
    console.error(err);
  }

  const uploadAreaEl = document.getElementById(docNum === 1 ? 'uploadArea' : 'uploadArea2');
  const statusEl = document.getElementById(docNum === 1 ? 'docStatus' : 'docStatus2');
  const fileInputEl = document.getElementById(docNum === 1 ? 'fileInput' : 'fileInput2');

  statusEl.style.display = 'none';
  fileInputEl.value = '';
  uploadAreaEl.querySelector('.upload-text').textContent = docNum === 1
    ? 'Drop PDF here or click to upload'
    : 'Upload 2nd PDF to compare';
  uploadAreaEl.querySelector('.upload-icon').textContent = '📄';

  if (docNum === 1) {
    doc1Loaded = false;
    document.getElementById('headerStatus').textContent = 'Upload a document to begin';
  } else {
    doc2Loaded = false;
  }
  showToast(`Document ${docNum} removed`);
}

// ===== CHAT =====
function addMessage(role, text, isCompare = false) {
  const chatArea = document.getElementById('chatArea');

  // Hide welcome screen on first message
  const welcome = document.getElementById('welcomeScreen');
  if (welcome) welcome.style.display = 'none';

  const wrapper = document.createElement('div');
  wrapper.className = `msg-wrapper ${role}`;

  const label = document.createElement('div');
  label.className = 'msg-label';
  label.textContent = role === 'user' ? 'You' : '⚖️ LexAI';

  const msg = document.createElement('div');
  msg.className = `msg ${role}${isCompare ? ' compare' : ''}`;
  msg.innerHTML = formatMessage(text);

  wrapper.appendChild(label);
  wrapper.appendChild(msg);
  chatArea.appendChild(wrapper);
  chatArea.scrollTop = chatArea.scrollHeight;

  chatHistory.push({ role, text, isCompare });
  return wrapper;
}

function addLoadingMessage() {
  const chatArea = document.getElementById('chatArea');
  const wrapper = document.createElement('div');
  wrapper.className = 'msg-wrapper bot';
  wrapper.id = 'loadingMsg';

  const label = document.createElement('div');
  label.className = 'msg-label';
  label.textContent = '⚖️ LexAI';

  const msg = document.createElement('div');
  msg.className = 'msg bot loading';
  msg.innerHTML = `<div class="typing-dots"><span></span><span></span><span></span></div> Thinking...`;

  wrapper.appendChild(label);
  wrapper.appendChild(msg);
  chatArea.appendChild(wrapper);
  chatArea.scrollTop = chatArea.scrollHeight;
}

function removeLoadingMessage() {
  const el = document.getElementById('loadingMsg');
  if (el) el.remove();
}

function addSources(sources) {
  if (!sources || sources.length === 0) return;
  const chatArea = document.getElementById('chatArea');

  const wrapper = document.createElement('div');
  wrapper.className = 'sources-wrapper';

  const title = document.createElement('div');
  title.className = 'sources-title';
  title.textContent = '📌 Source References';

  const grid = document.createElement('div');
  grid.className = 'sources-grid';

  sources.forEach((src, i) => {
    const card = document.createElement('div');
    card.className = 'source-card';
    card.innerHTML = `<span class="source-num">#${i + 1}</span>${escapeHtml(src)}`;
    grid.appendChild(card);
  });

  wrapper.appendChild(title);
  wrapper.appendChild(grid);
  chatArea.appendChild(wrapper);
  chatArea.scrollTop = chatArea.scrollHeight;
}

function formatMessage(text) {
  // Bold **text**
  text = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  // Italic *text*
  text = text.replace(/\*(.*?)\*/g, '<em>$1</em>');
  // Line breaks
  text = text.replace(/\n/g, '<br/>');
  return text;
}

function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function askQuestion() {
  const input = document.getElementById('questionInput');
  const question = input.value.trim();
  if (!question) return;

  if (!doc1Loaded) {
    addMessage('bot', '⚠️ Please upload a document first before asking questions.');
    return;
  }

  input.value = '';
  input.style.height = 'auto';

  addMessage('user', question);
  addLoadingMessage();

  const langSuffix = currentLang !== 'English' ? ` (Please respond in ${currentLang})` : '';

  try {
    let data;
    if (compareMode) {
      if (!doc2Loaded) {
        removeLoadingMessage();
        addMessage('bot', '⚠️ Please upload Document 2 to use Compare Mode.');
        return;
      }
      const res = await fetch('/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: question + langSuffix, model: currentModel })
      });
      data = await res.json();
      removeLoadingMessage();
      addMessage('bot', data.answer, true);
    } else {
      const res = await fetch('/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: question + langSuffix, model: currentModel })
      });
      data = await res.json();
      removeLoadingMessage();
      addMessage('bot', data.answer);
      if (data.sources && data.sources.length > 0) addSources(data.sources);
    }
  } catch (err) {
    removeLoadingMessage();
    addMessage('bot', '❌ Something went wrong. Please check the server and try again.');
    console.error(err);
  }
}

function quickAsk(question) {
  if (!doc1Loaded) {
    showPage('appPage');
    addMessage('bot', '⚠️ Please upload a document first.');
    return;
  }
  document.getElementById('questionInput').value = question;
  askQuestion();
}

// Enter to send, Shift+Enter for newline
document.getElementById('questionInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    askQuestion();
  }
});

// Auto-resize textarea
document.getElementById('questionInput').addEventListener('input', function () {
  this.style.height = 'auto';
  this.style.height = Math.min(this.scrollHeight, 120) + 'px';
});

// ===== ANALYTICS =====
async function showAnalytics() {
  if (!doc1Loaded) {
    addMessage('bot', '⚠️ Please upload a document first to view analytics.');
    return;
  }
  const panel = document.getElementById('analyticsPanel');
  const grid = document.getElementById('analyticsGrid');
  panel.style.display = 'block';
  grid.innerHTML = '<div class="analytics-loading">⏳ Analyzing document...</div>';

  try {
    const res = await fetch('/analytics');
    const data = await res.json();

    if (data.error) {
      grid.innerHTML = `<div class="analytics-loading">❌ ${data.error}</div>`;
      return;
    }

    const riskClass = data.risk_level === 'Low' ? 'risk-low' : data.risk_level === 'Medium' ? 'risk-medium' : 'risk-high';
    const riskWidth = Math.round((data.risk_score / 10) * 100);
    const topicsHtml = (data.topics || []).map(t => `<span class="topic-tag">${escapeHtml(t)}</span>`).join('');
    const entitiesHtml = (data.key_entities || []).map(e => `<span class="topic-tag">${escapeHtml(e)}</span>`).join('');

    grid.innerHTML = `
      <div class="analytics-card">
        <div class="analytics-card-title">Word Count</div>
        <div class="analytics-card-value">${(data.word_count || 0).toLocaleString()}</div>
        <div class="analytics-card-sub">${(data.char_count || 0).toLocaleString()} characters</div>
      </div>
      <div class="analytics-card">
        <div class="analytics-card-title">Risk Score</div>
        <div class="analytics-card-value">${data.risk_score}/10 · ${data.risk_level}</div>
        <div class="risk-bar"><div class="risk-fill ${riskClass}" style="width:${riskWidth}%"></div></div>
      </div>
      <div class="analytics-card">
        <div class="analytics-card-title">Document Type</div>
        <div class="analytics-card-value" style="font-size:0.85rem">${escapeHtml(data.document_type || 'Unknown')}</div>
        <div class="analytics-card-sub">${escapeHtml(data.summary_one_line || '')}</div>
      </div>
      <div class="analytics-card">
        <div class="analytics-card-title">Topics</div>
        <div class="topics-list">${topicsHtml}</div>
      </div>

      <!-- Charts row -->
      <div class="analytics-card" style="grid-column: span 2">
        <div class="analytics-card-title">📊 Document Composition</div>
        <div style="display:flex; align-items:center; gap:16px; margin-top:8px;">
          <canvas id="pieChart" width="110" height="110"></canvas>
          <div id="pieLegend" style="display:flex;flex-direction:column;gap:6px;font-size:0.72rem;"></div>
        </div>
      </div>
      <div class="analytics-card" style="grid-column: span 2">
        <div class="analytics-card-title">📈 Risk & Readability Breakdown</div>
        <canvas id="barChart" width="100%" height="90" style="margin-top:8px;width:100%"></canvas>
      </div>

      <div class="analytics-card" style="grid-column: span 4">
        <div class="analytics-card-title">Key Entities</div>
        <div class="topics-list">${entitiesHtml}</div>
      </div>
    `;

    // Draw charts after DOM is ready
    requestAnimationFrame(() => {
      drawPieChart(data);
      drawBarChart(data);
    });

  } catch (err) {
    grid.innerHTML = '<div class="analytics-loading">❌ Failed to load analytics.</div>';
    console.error(err);
  }
}

function drawPieChart(data) {
  const canvas = document.getElementById('pieChart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const words = data.word_count || 500;
  const chars = data.char_count || 2500;
  // Derive rough segments: words, whitespace/punctuation (chars - words*5), and "other"
  const avgWordLen = words > 0 ? Math.round(chars / words) : 5;
  const topics = (data.topics || []).length;
  const entities = (data.key_entities || []).length;

  // Use topics count, entities count, risk score as proportional slices
  const slices = [
    { label: 'Topics', value: Math.max(topics, 1), color: '#6366f1' },
    { label: 'Entities', value: Math.max(entities, 1), color: '#10b981' },
    { label: 'Risk Weight', value: Math.max(data.risk_score || 1, 1), color: data.risk_level === 'Low' ? '#34d399' : data.risk_level === 'Medium' ? '#f59e0b' : '#ef4444' },
    { label: 'Avg Word Len', value: Math.max(avgWordLen, 1), color: '#8b5cf6' },
  ];

  const total = slices.reduce((s, sl) => s + sl.value, 0);
  const cx = 55, cy = 55, r = 48;
  let startAngle = -Math.PI / 2;

  slices.forEach(sl => {
    const sweep = (sl.value / total) * 2 * Math.PI;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, startAngle, startAngle + sweep);
    ctx.closePath();
    ctx.fillStyle = sl.color;
    ctx.fill();
    // gap
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    startAngle += sweep;
  });

  // Center hole (donut)
  ctx.beginPath();
  ctx.arc(cx, cy, 28, 0, 2 * Math.PI);
  ctx.fillStyle = '#0d0d0d';
  ctx.fill();

  // Legend
  const legend = document.getElementById('pieLegend');
  if (legend) {
    legend.innerHTML = slices.map(sl => `
      <div style="display:flex;align-items:center;gap:6px;">
        <span style="width:10px;height:10px;border-radius:2px;background:${sl.color};flex-shrink:0;display:inline-block"></span>
        <span style="color:#94a3b8">${sl.label}</span>
        <span style="color:#f1f5f9;margin-left:auto;font-weight:600">${sl.value}</span>
      </div>`).join('');
  }
}

function drawBarChart(data) {
  const canvas = document.getElementById('barChart');
  if (!canvas) return;

  // Make canvas fill its container width
  const containerWidth = canvas.parentElement.clientWidth - 24;
  canvas.width = containerWidth;
  canvas.height = 90;

  const ctx = canvas.getContext('2d');
  const accentColor = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#6366f1';

  const bars = [
    { label: 'Risk', value: data.risk_score || 0, max: 10, color: data.risk_level === 'High' ? '#ef4444' : data.risk_level === 'Medium' ? '#f59e0b' : '#10b981' },
    { label: 'Topics', value: (data.topics || []).length, max: 10, color: '#6366f1' },
    { label: 'Entities', value: (data.key_entities || []).length, max: 10, color: '#8b5cf6' },
    { label: 'Avg Word', value: data.word_count > 0 ? Math.min(Math.round(data.char_count / data.word_count), 10) : 5, max: 10, color: '#3b82f6' },
  ];

  const barH = 14;
  const gap = 10;
  const labelW = 56;
  const padding = 8;
  const chartW = canvas.width - labelW - padding * 2;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  bars.forEach((bar, i) => {
    const y = padding + i * (barH + gap);
    const fillW = Math.round((bar.value / bar.max) * chartW);

    // Label
    ctx.font = '500 10px Inter, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.textBaseline = 'middle';
    ctx.fillText(bar.label, padding, y + barH / 2);

    // Track
    ctx.beginPath();
    ctx.roundRect(padding + labelW, y, chartW, barH, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fill();

    // Fill
    if (fillW > 0) {
      ctx.beginPath();
      ctx.roundRect(padding + labelW, y, fillW, barH, 4);
      ctx.fillStyle = bar.color;
      ctx.fill();
    }

    // Value label
    ctx.font = '600 10px Inter, sans-serif';
    ctx.fillStyle = '#f1f5f9';
    ctx.fillText(bar.value, padding + labelW + fillW + 6, y + barH / 2);
  });
}

function hideAnalytics() {
  document.getElementById('analyticsPanel').style.display = 'none';
}

// ===== COMPARE MODE =====
function showCompareMode() {
  compareMode = true;
  document.getElementById('compareBanner').style.display = 'flex';
}

function hideCompareMode() {
  compareMode = false;
  document.getElementById('compareBanner').style.display = 'none';
}

// ===== EXPORT / CLEAR =====
function exportChat() {
  if (chatHistory.length === 0) {
    showToast('⚠️ No chat history to export.');
    return;
  }

  const date = new Date();
  const dateStr = date.toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });
  const timeStr = date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  const totalMsgs = chatHistory.length;
  const userMsgs = chatHistory.filter(m => m.role === 'user').length;
  const botMsgs = chatHistory.filter(m => m.role === 'bot').length;

  const messagesHtml = chatHistory.map((m, i) => {
    const isUser = m.role === 'user';
    const isCompare = m.isCompare;
    const label = isUser ? '👤 You' : '⚖️ LexAI';
    const badgeHtml = isCompare ? '<span class="compare-badge">Compare Mode</span>' : '';
    const formattedText = m.text
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\n/g, '<br/>');
    return `
      <div class="msg-block ${isUser ? 'user-block' : 'bot-block'}">
        <div class="msg-meta">
          <span class="msg-sender">${label}</span>
          ${badgeHtml}
          <span class="msg-num">#${i + 1}</span>
        </div>
        <div class="msg-content">${formattedText}</div>
      </div>`;
  }).join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <title>LexAI Research Report</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Inter', sans-serif;
      background: #f8fafc;
      color: #1e293b;
      font-size: 13px;
    }

    /* COVER PAGE */
    .cover {
      min-height: 100vh;
      background: linear-gradient(135deg, #080808 0%, #0f0f1a 50%, #1a0533 100%);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 60px 40px;
      page-break-after: always;
      position: relative;
      overflow: hidden;
    }
    .cover::before {
      content: '';
      position: absolute;
      width: 500px; height: 500px;
      background: radial-gradient(circle, rgba(99,102,241,0.15), transparent 70%);
      top: -100px; left: -100px;
    }
    .cover::after {
      content: '';
      position: absolute;
      width: 400px; height: 400px;
      background: radial-gradient(circle, rgba(139,92,246,0.12), transparent 70%);
      bottom: -80px; right: -80px;
    }
    .cover-logo {
      font-size: 4rem;
      margin-bottom: 16px;
      position: relative; z-index: 1;
    }
    .cover-title {
      font-size: 3.2rem;
      font-weight: 700;
      color: #ffffff;
      margin-bottom: 8px;
      position: relative; z-index: 1;
    }
    .cover-title span {
      background: linear-gradient(135deg, #6366f1, #8b5cf6);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    .cover-sub {
      font-size: 1rem;
      color: #94a3b8;
      margin-bottom: 48px;
      position: relative; z-index: 1;
    }
    .cover-divider {
      width: 80px; height: 3px;
      background: linear-gradient(90deg, #6366f1, #8b5cf6);
      border-radius: 2px;
      margin: 0 auto 40px;
      position: relative; z-index: 1;
    }
    .cover-stats {
      display: flex;
      gap: 32px;
      justify-content: center;
      margin-bottom: 48px;
      position: relative; z-index: 1;
    }
    .cover-stat {
      background: rgba(255,255,255,0.05);
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 12px;
      padding: 16px 24px;
      text-align: center;
      min-width: 100px;
    }
    .cover-stat-num {
      font-size: 1.8rem;
      font-weight: 700;
      color: #a5b4fc;
    }
    .cover-stat-label {
      font-size: 0.72rem;
      color: #475569;
      margin-top: 4px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }
    .cover-meta {
      position: relative; z-index: 1;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .cover-meta-row {
      font-size: 0.82rem;
      color: #64748b;
    }
    .cover-meta-row strong { color: #94a3b8; }
    .cover-badge {
      display: inline-block;
      background: rgba(99,102,241,0.15);
      border: 1px solid rgba(99,102,241,0.3);
      border-radius: 20px;
      padding: 6px 18px;
      font-size: 0.75rem;
      color: #a5b4fc;
      margin-bottom: 32px;
      position: relative; z-index: 1;
    }
    .cover-footer {
      position: absolute;
      bottom: 28px;
      left: 0; right: 0;
      text-align: center;
      font-size: 0.72rem;
      color: #334155;
      z-index: 1;
    }
    .cover-footer strong { color: #6366f1; }

    /* CHAT PAGE */
    .chat-page {
      max-width: 860px;
      margin: 0 auto;
      padding: 48px 40px;
    }
    .page-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 20px;
      border-bottom: 2px solid #e2e8f0;
      margin-bottom: 32px;
    }
    .page-header-left { display: flex; align-items: center; gap: 12px; }
    .page-header-logo { font-size: 1.6rem; }
    .page-header-title { font-size: 1.1rem; font-weight: 700; color: #1e293b; }
    .page-header-sub { font-size: 0.75rem; color: #94a3b8; }
    .page-header-date { font-size: 0.78rem; color: #94a3b8; text-align: right; }

    .section-heading {
      font-size: 0.7rem;
      font-weight: 600;
      color: #94a3b8;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      margin-bottom: 16px;
      padding-left: 4px;
    }

    /* MESSAGE BLOCKS */
    .msg-block {
      margin-bottom: 16px;
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 0 1px 4px rgba(0,0,0,0.06);
      page-break-inside: avoid;
    }
    .user-block { background: linear-gradient(135deg, #6366f1, #8b5cf6); }
    .bot-block { background: #ffffff; border: 1px solid #e2e8f0; }

    .msg-meta {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 16px;
      font-size: 0.72rem;
      font-weight: 600;
    }
    .user-block .msg-meta { background: rgba(0,0,0,0.15); color: rgba(255,255,255,0.8); }
    .bot-block .msg-meta { background: #f8fafc; color: #64748b; border-bottom: 1px solid #e2e8f0; }

    .msg-num {
      margin-left: auto;
      font-size: 0.68rem;
      opacity: 0.5;
    }
    .compare-badge {
      background: rgba(245,158,11,0.2);
      border: 1px solid rgba(245,158,11,0.4);
      border-radius: 10px;
      padding: 2px 8px;
      font-size: 0.65rem;
      color: #d97706;
    }
    .msg-content {
      padding: 12px 16px;
      line-height: 1.7;
      font-size: 0.85rem;
    }
    .user-block .msg-content { color: rgba(255,255,255,0.95); }
    .bot-block .msg-content { color: #334155; }

    /* FOOTER */
    .report-footer {
      margin-top: 48px;
      padding-top: 20px;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.72rem;
      color: #94a3b8;
    }
    .report-footer strong { color: #6366f1; }
    .disclaimer {
      margin-top: 16px;
      padding: 12px 16px;
      background: #fffbeb;
      border: 1px solid #fde68a;
      border-radius: 8px;
      font-size: 0.75rem;
      color: #92400e;
      line-height: 1.6;
    }

    @media print {
      body { background: white; }
      .cover { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .user-block { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  </style>
</head>
<body>

  <!-- COVER PAGE -->
  <div class="cover">
    <div class="cover-badge">🏆 Indian Servers AI Model Development Contest 2026</div>
    <div class="cover-logo">⚖️</div>
    <div class="cover-title">Lex<span>AI</span></div>
    <div class="cover-sub">Legal & Tax Research Assistant</div>
    <div class="cover-divider"></div>
    <div class="cover-stats">
      <div class="cover-stat">
        <div class="cover-stat-num">${totalMsgs}</div>
        <div class="cover-stat-label">Messages</div>
      </div>
      <div class="cover-stat">
        <div class="cover-stat-num">${userMsgs}</div>
        <div class="cover-stat-label">Questions</div>
      </div>
      <div class="cover-stat">
        <div class="cover-stat-num">${botMsgs}</div>
        <div class="cover-stat-label">Answers</div>
      </div>
    </div>
    <div class="cover-meta">
      <div class="cover-meta-row"><strong>Date:</strong> ${dateStr} · ${timeStr}</div>
      <div class="cover-meta-row"><strong>Model:</strong> ${currentModel}</div>
      <div class="cover-meta-row"><strong>Language:</strong> ${currentLang}</div>
    </div>
    <div class="cover-footer">
      ⚖️ LexAI · For research support only · Not a substitute for professional legal advice<br/>
      <strong>Developed by Yogashri Bhadekar</strong>
    </div>
  </div>

  <!-- CHAT TRANSCRIPT -->
  <div class="chat-page">
    <div class="page-header">
      <div class="page-header-left">
        <div class="page-header-logo">⚖️</div>
        <div>
          <div class="page-header-title">LexAI — Research Session Transcript</div>
          <div class="page-header-sub">Powered by LLaMA 3 · Groq · RAG · FAISS</div>
        </div>
      </div>
      <div class="page-header-date">${dateStr}<br/>${timeStr}</div>
    </div>

    <div class="section-heading">💬 Conversation — ${totalMsgs} messages</div>
    ${messagesHtml}

    <div class="disclaimer">
      ⚠️ <strong>Disclaimer:</strong> This document is generated by LexAI for research support purposes only.
      It is not a substitute for professional legal or tax advice. Always consult a qualified professional before making legal or financial decisions.
    </div>

    <div class="report-footer">
      <span>⚖️ <strong>LexAI</strong> · Legal & Tax Research Assistant</span>
      <span>Developed by <strong>Yogashri Bhadekar</strong></span>
    </div>
  </div>

  <script>window.onload = () => window.print();</script>
</body>
</html>`;

  const win = window.open('', '_blank');
  win.document.write(html);
  win.document.close();
}

function clearChat() {
  const chatArea = document.getElementById('chatArea');
  chatArea.innerHTML = `
    <div class="welcome-screen" id="welcomeScreen">
      <div class="welcome-icon">⚖️</div>
      <h2>Welcome to LexAI</h2>
      <p>Upload a legal, tax, or compliance document on the left to get started.</p>
      <div class="feature-grid">
        <div class="feature-card">📄<br/>Document Analysis</div>
        <div class="feature-card">🔍<br/>Citation Search</div>
        <div class="feature-card">📊<br/>Analytics</div>
        <div class="feature-card">💡<br/>Doc Comparison</div>
      </div>
    </div>`;
  chatHistory = [];
  if (doc1Loaded) document.getElementById('welcomeScreen').style.display = 'none';
}

// ===== SETTINGS =====
function setModel(modelName, el) {
  currentModel = modelName;
  document.querySelectorAll('.model-opt').forEach(o => o.classList.remove('active'));
  el.classList.add('active');

  // Update model badge in app header
  const labels = {
    'llama-3.3-70b-versatile': '🤖 LLaMA 3.3 70B · Groq',
    'llama-3.1-8b-instant': '🤖 LLaMA 3.1 8B · Groq',
    'mixtral-8x7b-32768': '🤖 Mixtral 8x7B · Groq'
  };
  document.getElementById('modelBadge').textContent = labels[modelName] || `🤖 ${modelName}`;

  // Sync with backend
  fetch('/set-model', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: modelName })
  }).catch(console.error);
}

function setTheme(theme) {
  document.body.className = document.body.className
    .replace(/theme-\S+/g, '').trim();
  if (theme !== 'midnight') document.body.classList.add(`theme-${theme}`);
  document.querySelectorAll('.theme-opt').forEach(o => o.classList.remove('active'));
  document.querySelector(`[data-theme="${theme}"]`)?.classList.add('active');
  localStorage.setItem('lexai-theme', theme);
}

function setAccent(accent) {
  document.body.className = document.body.className
    .replace(/accent-\S+/g, '').trim();
  if (accent !== 'indigo') document.body.classList.add(`accent-${accent}`);
  document.querySelectorAll('.accent-opt').forEach(o => o.classList.remove('active'));
  document.querySelector(`[data-accent="${accent}"]`)?.classList.add('active');
  localStorage.setItem('lexai-accent', accent);
}

function setFont(size) {
  document.body.className = document.body.className
    .replace(/font-\S+/g, '').trim();
  if (size !== 'medium') document.body.classList.add(`font-${size}`);
  document.querySelectorAll('.font-btn').forEach(b => b.classList.remove('active'));
  document.querySelector(`.font-btn[onclick="setFont('${size}')"]`)?.classList.add('active');
  localStorage.setItem('lexai-font', size);
}

function setLang(lang, el) {
  currentLang = lang;
  document.querySelectorAll('.lang-btn').forEach(b => b.classList.remove('active'));
  el.classList.add('active');
  localStorage.setItem('lexai-lang', lang);
}

function saveSettings() {
  localStorage.setItem('lexai-model', currentModel);
  showToast('✅ Settings saved!');
}

function resetSettings() {
  setTheme('midnight');
  setAccent('indigo');
  setFont('medium');
  currentLang = 'English';
  document.querySelectorAll('.lang-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('.lang-btn[onclick="setLang(\'English\', this)"]')?.classList.add('active');
  localStorage.clear();
  showToast('↺ Settings reset to default');
}

// ===== TOAST NOTIFICATION =====
function showToast(msg) {
  let toast = document.getElementById('lexai-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'lexai-toast';
    toast.style.cssText = `
      position: fixed; bottom: 28px; left: 50%; transform: translateX(-50%);
      background: rgba(30,30,30,0.95); border: 1px solid rgba(99,102,241,0.4);
      color: #a5b4fc; padding: 10px 22px; border-radius: 10px;
      font-size: 0.82rem; font-family: 'Inter', sans-serif;
      z-index: 9999; opacity: 0; transition: opacity 0.3s;
      box-shadow: 0 4px 20px rgba(0,0,0,0.4);
    `;
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.style.opacity = '1';
  setTimeout(() => { toast.style.opacity = '0'; }, 2500);
}

// ===== RESTORE SETTINGS ON LOAD =====
function restoreSettings() {
  const theme = localStorage.getItem('lexai-theme') || 'midnight';
  const accent = localStorage.getItem('lexai-accent') || 'indigo';
  const font = localStorage.getItem('lexai-font') || 'medium';
  const lang = localStorage.getItem('lexai-lang') || 'English';
  const model = localStorage.getItem('lexai-model') || 'llama-3.3-70b-versatile';

  if (theme !== 'midnight') document.body.classList.add(`theme-${theme}`);
  if (accent !== 'indigo') document.body.classList.add(`accent-${accent}`);
  if (font !== 'medium') document.body.classList.add(`font-${font}`);

  document.querySelectorAll('.theme-opt').forEach(o => o.classList.remove('active'));
  document.querySelector(`[data-theme="${theme}"]`)?.classList.add('active');

  document.querySelectorAll('.accent-opt').forEach(o => o.classList.remove('active'));
  document.querySelector(`[data-accent="${accent}"]`)?.classList.add('active');

  document.querySelectorAll('.font-btn').forEach(b => b.classList.remove('active'));
  document.querySelector(`.font-btn[onclick="setFont('${font}')"]`)?.classList.add('active');

  currentLang = lang;
  document.querySelectorAll('.lang-btn').forEach(b => b.classList.remove('active'));
  document.querySelector(`.lang-btn[onclick="setLang('${lang}', this)"]`)?.classList.add('active');

  currentModel = model;
  const modelEls = document.querySelectorAll('.model-opt');
  const modelValues = ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'mixtral-8x7b-32768'];
  modelEls.forEach((el, i) => {
    el.classList.toggle('active', modelValues[i] === model);
  });

  const labels = {
    'llama-3.3-70b-versatile': '🤖 LLaMA 3.3 70B · Groq',
    'llama-3.1-8b-instant': '🤖 LLaMA 3.1 8B · Groq',
    'mixtral-8x7b-32768': '🤖 Mixtral 8x7B · Groq'
  };
  const badge = document.getElementById('modelBadge');
  if (badge) badge.textContent = labels[model] || `🤖 ${model}`;
}

// ===== INIT =====
document.addEventListener('DOMContentLoaded', restoreSettings);