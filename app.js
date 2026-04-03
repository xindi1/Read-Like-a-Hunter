\
const STORAGE_KEY = 'read-like-a-hunter-v1';

const defaultState = {
  targets: [],
  insights: [],
  sessions: [],
  activeTargetId: '',
  timer: {
    isRunning: false,
    startTime: null,
    elapsedMs: 0
  }
};

let state = loadState();
let timerInterval = null;

const els = {
  pills: [...document.querySelectorAll('.pill')],
  panels: [...document.querySelectorAll('.panel')],
  sourceTitle: document.getElementById('sourceTitle'),
  sourceAuthor: document.getElementById('sourceAuthor'),
  readingMode: document.getElementById('readingMode'),
  readingStatus: document.getElementById('readingStatus'),
  huntObjective: document.getElementById('huntObjective'),
  targetTriggers: document.getElementById('targetTriggers'),
  saveTargetBtn: document.getElementById('saveTargetBtn'),
  resetTargetBtn: document.getElementById('resetTargetBtn'),
  timerDisplay: document.getElementById('timerDisplay'),
  currentSource: document.getElementById('currentSource'),
  startTimerBtn: document.getElementById('startTimerBtn'),
  pauseTimerBtn: document.getElementById('pauseTimerBtn'),
  stopTimerBtn: document.getElementById('stopTimerBtn'),
  sessionNotes: document.getElementById('sessionNotes'),
  extractSource: document.getElementById('extractSource'),
  insightType: document.getElementById('insightType'),
  pageLocation: document.getElementById('pageLocation'),
  applicationHorizon: document.getElementById('applicationHorizon'),
  insightText: document.getElementById('insightText'),
  whyItMatters: document.getElementById('whyItMatters'),
  nextAction: document.getElementById('nextAction'),
  saveInsightBtn: document.getElementById('saveInsightBtn'),
  copyInsightBtn: document.getElementById('copyInsightBtn'),
  targetsList: document.getElementById('targetsList'),
  insightsList: document.getElementById('insightsList'),
  targetSearch: document.getElementById('targetSearch'),
  insightSearch: document.getElementById('insightSearch'),
  statTargets: document.getElementById('statTargets'),
  statInsights: document.getElementById('statInsights'),
  statSessions: document.getElementById('statSessions'),
  statToday: document.getElementById('statToday'),
  todayActions: document.getElementById('todayActions'),
  exportBtn: document.getElementById('exportBtn'),
  importFile: document.getElementById('importFile'),
  resetAllBtn: document.getElementById('resetAllBtn'),
  seedBtn: document.getElementById('seedBtn')
};

init();

function init() {
  bindEvents();
  renderAll();
  restoreTimer();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('service-worker.js').catch(console.error);
  }
}

function bindEvents() {
  els.pills.forEach(pill => {
    pill.addEventListener('click', () => setView(pill.dataset.view));
  });

  els.saveTargetBtn.addEventListener('click', saveTarget);
  els.resetTargetBtn.addEventListener('click', clearTargetForm);

  els.startTimerBtn.addEventListener('click', startTimer);
  els.pauseTimerBtn.addEventListener('click', pauseTimer);
  els.stopTimerBtn.addEventListener('click', stopTimerAndLog);

  els.saveInsightBtn.addEventListener('click', saveInsight);
  els.copyInsightBtn.addEventListener('click', copyLatestInsight);

  els.targetSearch.addEventListener('input', renderTargets);
  els.insightSearch.addEventListener('input', renderInsights);

  els.exportBtn.addEventListener('click', exportData);
  els.importFile.addEventListener('change', importData);
  els.resetAllBtn.addEventListener('click', resetAll);
  els.seedBtn.addEventListener('click', loadDemoData);
}

function setView(viewName) {
  els.pills.forEach(p => p.classList.toggle('active', p.dataset.view === viewName));
  els.panels.forEach(panel => panel.classList.toggle('active', panel.id === `view-${viewName}`));
}

function saveTarget() {
  const title = els.sourceTitle.value.trim();
  if (!title) {
    alert('Add a source or title first.');
    return;
  }

  const target = {
    id: crypto.randomUUID(),
    title,
    author: els.sourceAuthor.value.trim(),
    mode: els.readingMode.value,
    status: els.readingStatus.value,
    objective: els.huntObjective.value.trim(),
    triggers: els.targetTriggers.value.trim(),
    createdAt: new Date().toISOString()
  };

  state.targets.unshift(target);
  state.activeTargetId = target.id;
  persist();
  clearTargetForm();
  renderAll();
  setView('hunt');
}

function clearTargetForm() {
  els.sourceTitle.value = '';
  els.sourceAuthor.value = '';
  els.readingMode.value = 'Tactical';
  els.readingStatus.value = 'Active';
  els.huntObjective.value = '';
  els.targetTriggers.value = '';
}

function getActiveTarget() {
  return state.targets.find(t => t.id === state.activeTargetId) || state.targets[0] || null;
}

function startTimer() {
  const activeTarget = getActiveTarget();
  if (!activeTarget) {
    alert('Save a reading target first.');
    return;
  }
  if (state.timer.isRunning) return;

  state.activeTargetId = activeTarget.id;
  state.timer.isRunning = true;
  state.timer.startTime = Date.now();
  persist();
  renderHeaderTarget();
  timerInterval = setInterval(updateTimerDisplay, 1000);
  updateTimerDisplay();
}

function pauseTimer() {
  if (!state.timer.isRunning) return;
  const now = Date.now();
  state.timer.elapsedMs += now - state.timer.startTime;
  state.timer.isRunning = false;
  state.timer.startTime = null;
  clearInterval(timerInterval);
  timerInterval = null;
  persist();
  updateTimerDisplay();
}

function stopTimerAndLog() {
  const activeTarget = getActiveTarget();
  if (!activeTarget) return;

  if (state.timer.isRunning) {
    const now = Date.now();
    state.timer.elapsedMs += now - state.timer.startTime;
  }

  const elapsedMs = state.timer.elapsedMs;
  if (elapsedMs < 1000) {
    state.timer = { isRunning: false, startTime: null, elapsedMs: 0 };
    persist();
    updateTimerDisplay();
    return;
  }

  state.sessions.unshift({
    id: crypto.randomUUID(),
    targetId: activeTarget.id,
    title: activeTarget.title,
    durationMs: elapsedMs,
    notes: els.sessionNotes.value.trim(),
    createdAt: new Date().toISOString()
  });

  state.timer = { isRunning: false, startTime: null, elapsedMs: 0 };
  els.sessionNotes.value = '';
  clearInterval(timerInterval);
  timerInterval = null;
  persist();
  renderAll();
  updateTimerDisplay();
}

function restoreTimer() {
  if (state.timer.isRunning && state.timer.startTime) {
    timerInterval = setInterval(updateTimerDisplay, 1000);
  }
  updateTimerDisplay();
}

function updateTimerDisplay() {
  let elapsed = state.timer.elapsedMs;
  if (state.timer.isRunning && state.timer.startTime) {
    elapsed += Date.now() - state.timer.startTime;
  }
  els.timerDisplay.textContent = formatDuration(elapsed);
  renderHeaderTarget();
}

function renderHeaderTarget() {
  const activeTarget = getActiveTarget();
  els.currentSource.textContent = activeTarget ? `${activeTarget.title} · ${activeTarget.mode}` : 'No active target';
}

function saveInsight() {
  const sourceId = els.extractSource.value;
  const insightText = els.insightText.value.trim();
  if (!sourceId || !insightText) {
    alert('Choose a source and add the insight.');
    return;
  }

  const source = state.targets.find(t => t.id === sourceId);
  const insight = {
    id: crypto.randomUUID(),
    sourceId,
    sourceTitle: source?.title || 'Unknown Source',
    type: els.insightType.value,
    pageLocation: els.pageLocation.value.trim(),
    horizon: els.applicationHorizon.value,
    insightText,
    whyItMatters: els.whyItMatters.value.trim(),
    nextAction: els.nextAction.value.trim(),
    createdAt: new Date().toISOString()
  };

  state.insights.unshift(insight);
  persist();

  els.insightType.value = 'Heuristic';
  els.pageLocation.value = '';
  els.applicationHorizon.value = 'Today';
  els.insightText.value = '';
  els.whyItMatters.value = '';
  els.nextAction.value = '';

  renderAll();
  setView('library');
}

async function copyLatestInsight() {
  const latest = state.insights[0];
  if (!latest) {
    alert('No insight to copy yet.');
    return;
  }
  const payload = [
    `Source: ${latest.sourceTitle}`,
    `Type: ${latest.type}`,
    latest.pageLocation ? `Location: ${latest.pageLocation}` : '',
    `Insight: ${latest.insightText}`,
    latest.whyItMatters ? `Why it matters: ${latest.whyItMatters}` : '',
    latest.nextAction ? `Next action: ${latest.nextAction}` : ''
  ].filter(Boolean).join('\n');
  await navigator.clipboard.writeText(payload);
  alert('Latest insight copied.');
}

function renderAll() {
  renderSourceOptions();
  renderTargets();
  renderInsights();
  renderReview();
  renderHeaderTarget();
}

function renderSourceOptions() {
  const currentValue = els.extractSource.value;
  els.extractSource.innerHTML = '';
  if (!state.targets.length) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = 'No reading targets yet';
    els.extractSource.appendChild(option);
    return;
  }

  state.targets.forEach(target => {
    const option = document.createElement('option');
    option.value = target.id;
    option.textContent = `${target.title} · ${target.mode}`;
    els.extractSource.appendChild(option);
  });

  els.extractSource.value = currentValue || state.activeTargetId || state.targets[0].id;
}

function renderTargets() {
  const q = els.targetSearch.value.trim().toLowerCase();
  const filtered = state.targets.filter(t => {
    const blob = `${t.title} ${t.author} ${t.mode} ${t.objective} ${t.triggers}`.toLowerCase();
    return blob.includes(q);
  });

  if (!filtered.length) {
    els.targetsList.className = 'stack-list empty-state';
    els.targetsList.textContent = 'No matching reading targets.';
    return;
  }

  els.targetsList.className = 'stack-list';
  els.targetsList.innerHTML = '';
  filtered.forEach(target => {
    const item = document.createElement('div');
    item.className = 'list-item';
    item.innerHTML = `
      <h3>${escapeHtml(target.title)}</h3>
      <div class="meta">${escapeHtml(target.author || 'Unknown source')} · ${escapeHtml(target.mode)} · ${escapeHtml(target.status)} · ${formatDate(target.createdAt)}</div>
      <div class="target-body">${escapeHtml(target.objective || 'No objective captured.')}</div>
      ${target.triggers ? `<div class="tag-row">${target.triggers.split(',').map(t => `<span class="tag">${escapeHtml(t.trim())}</span>`).join('')}</div>` : ''}
      <div class="item-actions">
        <button class="secondary" data-action="activate" data-id="${target.id}">Set Active</button>
        <button class="secondary" data-action="deleteTarget" data-id="${target.id}">Delete</button>
      </div>
    `;
    els.targetsList.appendChild(item);
  });

  els.targetsList.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', handleListAction);
  });
}

function renderInsights() {
  const q = els.insightSearch.value.trim().toLowerCase();
  const filtered = state.insights.filter(i => {
    const blob = `${i.sourceTitle} ${i.type} ${i.insightText} ${i.whyItMatters} ${i.nextAction}`.toLowerCase();
    return blob.includes(q);
  });

  if (!filtered.length) {
    els.insightsList.className = 'stack-list empty-state';
    els.insightsList.textContent = 'No matching insights.';
    return;
  }

  els.insightsList.className = 'stack-list';
  els.insightsList.innerHTML = '';
  filtered.forEach(insight => {
    const item = document.createElement('div');
    item.className = 'list-item';
    item.innerHTML = `
      <h3>${escapeHtml(insight.sourceTitle)}</h3>
      <div class="meta">${escapeHtml(insight.type)} · ${escapeHtml(insight.horizon)}${insight.pageLocation ? ` · ${escapeHtml(insight.pageLocation)}` : ''} · ${formatDate(insight.createdAt)}</div>
      <div class="insight-body">${escapeHtml(insight.insightText)}</div>
      ${insight.whyItMatters ? `<div class="insight-body"><strong>Why it matters:</strong> ${escapeHtml(insight.whyItMatters)}</div>` : ''}
      ${insight.nextAction ? `<div class="insight-body"><strong>Next action:</strong> ${escapeHtml(insight.nextAction)}</div>` : ''}
      <div class="item-actions">
        <button class="secondary" data-action="reuse" data-id="${insight.id}">Reuse in Extract</button>
        <button class="secondary" data-action="deleteInsight" data-id="${insight.id}">Delete</button>
      </div>
    `;
    els.insightsList.appendChild(item);
  });

  els.insightsList.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', handleListAction);
  });
}

function renderReview() {
  els.statTargets.textContent = String(state.targets.length);
  els.statInsights.textContent = String(state.insights.length);
  els.statSessions.textContent = String(state.sessions.length);
  const todayCount = state.insights.filter(i => i.horizon === 'Today' && i.nextAction.trim()).length;
  els.statToday.textContent = String(todayCount);

  const todayItems = state.insights.filter(i => i.horizon === 'Today' && i.nextAction.trim());
  if (!todayItems.length) {
    els.todayActions.className = 'stack-list empty-state';
    els.todayActions.textContent = 'No “Today” actions yet.';
    return;
  }

  els.todayActions.className = 'stack-list';
  els.todayActions.innerHTML = '';
  todayItems.forEach(item => {
    const div = document.createElement('div');
    div.className = 'list-item';
    div.innerHTML = `
      <h3>${escapeHtml(item.sourceTitle)}</h3>
      <div class="meta">${escapeHtml(item.type)} · ${formatDate(item.createdAt)}</div>
      <div class="insight-body">${escapeHtml(item.nextAction)}</div>
    `;
    els.todayActions.appendChild(div);
  });
}

function handleListAction(e) {
  const id = e.currentTarget.dataset.id;
  const action = e.currentTarget.dataset.action;

  if (action === 'activate') {
    state.activeTargetId = id;
    persist();
    renderAll();
    setView('hunt');
  }

  if (action === 'deleteTarget') {
    if (!confirm('Delete this reading target?')) return;
    state.targets = state.targets.filter(t => t.id !== id);
    state.insights = state.insights.filter(i => i.sourceId !== id);
    if (state.activeTargetId === id) {
      state.activeTargetId = state.targets[0]?.id || '';
    }
    persist();
    renderAll();
  }

  if (action === 'reuse') {
    const insight = state.insights.find(i => i.id === id);
    if (!insight) return;
    els.extractSource.value = insight.sourceId;
    els.insightType.value = insight.type;
    els.pageLocation.value = insight.pageLocation || '';
    els.applicationHorizon.value = insight.horizon;
    els.insightText.value = insight.insightText;
    els.whyItMatters.value = insight.whyItMatters || '';
    els.nextAction.value = insight.nextAction || '';
    setView('extract');
  }

  if (action === 'deleteInsight') {
    if (!confirm('Delete this insight?')) return;
    state.insights = state.insights.filter(i => i.id !== id);
    persist();
    renderAll();
  }
}

function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `read-like-a-hunter-export-${new Date().toISOString().slice(0,10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function importData(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (event) => {
    try {
      const parsed = JSON.parse(event.target.result);
      state = {
        ...defaultState,
        ...parsed,
        timer: { isRunning: false, startTime: null, elapsedMs: 0 }
      };
      persist();
      renderAll();
      updateTimerDisplay();
      alert('Import complete.');
    } catch (err) {
      alert('That file could not be imported.');
    } finally {
      els.importFile.value = '';
    }
  };
  reader.readAsText(file);
}

function loadDemoData() {
  if (state.targets.length || state.insights.length || state.sessions.length) {
    if (!confirm('Demo data will be added to your existing data. Continue?')) return;
  }

  const targetId = crypto.randomUUID();
  const targetId2 = crypto.randomUUID();

  state.targets.unshift(
    {
      id: targetId,
      title: 'Good Strategy / Bad Strategy',
      author: 'Richard Rumelt',
      mode: 'Structural',
      status: 'Active',
      objective: 'Hunt for framing that improves prioritization and strategic clarity.',
      triggers: 'diagnosis, guiding policy, coherent action',
      createdAt: new Date().toISOString()
    },
    {
      id: targetId2,
      title: 'Biotech PR packet',
      author: 'Market feed',
      mode: 'Tactical',
      status: 'Active',
      objective: 'Hunt for signal quality rules and vague-language tells.',
      triggers: 'specificity, endpoints, ambiguity, reaction setup',
      createdAt: new Date().toISOString()
    }
  );

  state.insights.unshift(
    {
      id: crypto.randomUUID(),
      sourceId: targetId,
      sourceTitle: 'Good Strategy / Bad Strategy',
      type: 'Framework',
      pageLocation: 'Core idea',
      horizon: 'Today',
      insightText: 'A strategy is not a goal. It needs diagnosis, guiding policy, and coherent action.',
      whyItMatters: 'This prevents vague planning and forces tighter operating choices.',
      nextAction: 'Rewrite one current priority using diagnosis → policy → action.',
      createdAt: new Date().toISOString()
    },
    {
      id: crypto.randomUUID(),
      sourceId: targetId2,
      sourceTitle: 'Biotech PR packet',
      type: 'Pattern',
      pageLocation: 'Press release language',
      horizon: 'This Week',
      insightText: 'Vague topline language without endpoint specificity often weakens durability.',
      whyItMatters: 'The market may initially react, but unclear detail undermines conviction.',
      nextAction: 'Tag future PRs for specificity before scoring follow-through.',
      createdAt: new Date().toISOString()
    }
  );

  state.sessions.unshift({
    id: crypto.randomUUID(),
    targetId,
    title: 'Good Strategy / Bad Strategy',
    durationMs: 22 * 60 * 1000,
    notes: 'Strong distinction between goals and actual strategy.',
    createdAt: new Date().toISOString()
  });

  state.activeTargetId = targetId2;
  persist();
  renderAll();
}

function resetAll() {
  if (!confirm('Reset the full app? This cannot be undone.')) return;
  localStorage.removeItem(STORAGE_KEY);
  state = structuredClone(defaultState);
  clearInterval(timerInterval);
  timerInterval = null;
  renderAll();
  updateTimerDisplay();
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultState);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(defaultState),
      ...parsed,
      timer: {
        isRunning: false,
        startTime: null,
        elapsedMs: parsed?.timer?.elapsedMs || 0
      }
    };
  } catch {
    return structuredClone(defaultState);
  }
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function formatDuration(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600).toString().padStart(2, '0');
  const minutes = Math.floor((totalSeconds % 3600) / 60).toString().padStart(2, '0');
  const seconds = Math.floor(totalSeconds % 60).toString().padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
}

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleString([], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
}

function escapeHtml(str='') {
  return str
    .replaceAll('&','&amp;')
    .replaceAll('<','&lt;')
    .replaceAll('>','&gt;')
    .replaceAll('"','&quot;')
    .replaceAll("'",'&#039;');
}
