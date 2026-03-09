'use strict';

const API = 'http://localhost:5000/api';

// ─── Auth Guard ───────────────────────────────────────
const token = localStorage.getItem('token');
const user  = JSON.parse(localStorage.getItem('user') || 'null');

if (!token || !user) {
  window.location.href = 'index.html';
}

// ─── State ────────────────────────────────────────────
let allTasks     = [];
let activeFilter = 'all';

// ─── Auth Header ──────────────────────────────────────
const authHeaders = () => ({
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${token}`
});

// ─── DOM Refs ─────────────────────────────────────────
const activeList      = document.getElementById('activeList');
const completedList   = document.getElementById('completedList');
const activeEmpty     = document.getElementById('activeEmpty');
const completedEmpty  = document.getElementById('completedEmpty');
const activeCount     = document.getElementById('activeCount');
const completedCount  = document.getElementById('completedCount');
const totalCount      = document.getElementById('totalCount');
const userGreeting    = document.getElementById('userGreeting');
const toast           = document.getElementById('toast');

const taskTitle       = document.getElementById('taskTitle');
const taskDesc        = document.getElementById('taskDesc');
const taskPriority    = document.getElementById('taskPriority');
const taskDue         = document.getElementById('taskDue');
const addTaskBtn      = document.getElementById('addTaskBtn');
const clearFormBtn    = document.getElementById('clearFormBtn');

const formToggleBtn   = document.getElementById('formToggleBtn');
const formBody        = document.getElementById('formBody');

const modalOverlay    = document.getElementById('modalOverlay');
const modalClose      = document.getElementById('modalClose');
const cancelEditBtn   = document.getElementById('cancelEditBtn');
const saveEditBtn     = document.getElementById('saveEditBtn');
const editId          = document.getElementById('editId');
const editTitle       = document.getElementById('editTitle');
const editDesc        = document.getElementById('editDesc');
const editPriority    = document.getElementById('editPriority');
const editDue         = document.getElementById('editDue');

const themeToggle     = document.getElementById('themeToggle');
const themeLabel      = document.getElementById('themeLabel');
const logoutBtn       = document.getElementById('logoutBtn');
const clearCompBtn    = document.getElementById('clearCompletedBtn');

// ─── Init ─────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  loadTheme();
  if (user) userGreeting.textContent = `HELLO, ${user.name.toUpperCase()}`;
  fetchTasks();
  bindEvents();
});

// ─── Theme ────────────────────────────────────────────
function loadTheme() {
  applyTheme(localStorage.getItem('theme') || 'light');
}

function applyTheme(mode) {
  document.documentElement.setAttribute('data-theme', mode);
  themeLabel.textContent = mode === 'dark' ? 'NIGHT' : 'DAY';
  localStorage.setItem('theme', mode);
}

themeToggle.addEventListener('click', () => {
  const cur = document.documentElement.getAttribute('data-theme');
  applyTheme(cur === 'dark' ? 'light' : 'dark');
});

// ─── Logout ───────────────────────────────────────────
logoutBtn.addEventListener('click', () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = 'index.html';
});

// ─── Events ───────────────────────────────────────────
function bindEvents() {
  // Form toggle
  formToggleBtn.addEventListener('click', () => {
    formBody.classList.toggle('open');
    formToggleBtn.classList.toggle('open');
  });

  addTaskBtn.addEventListener('click', handleAddTask);
  taskTitle.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) handleAddTask();
  });

  clearFormBtn.addEventListener('click', clearForm);

  // Modal
  modalClose.addEventListener('click',   closeModal);
  cancelEditBtn.addEventListener('click', closeModal);
  saveEditBtn.addEventListener('click',   handleSaveEdit);
  modalOverlay.addEventListener('click',  e => { if (e.target === modalOverlay) closeModal(); });

  // Clear completed
  clearCompBtn.addEventListener('click', handleClearCompleted);

  // Filters
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active-filter'));
      btn.classList.add('active-filter');
      activeFilter = btn.dataset.filter;
      renderTasks();
    });
  });
}

// ─── API Calls ────────────────────────────────────────
async function fetchTasks() {
  try {
    const res = await fetch(`${API}/tasks`, { headers: authHeaders() });
    if (res.status === 401) { logout(); return; }
    allTasks = await res.json();
    renderTasks();
  } catch (err) {
    showToast('Cannot connect to server');
  }
}

async function handleAddTask() {
  const title = taskTitle.value.trim();
  if (!title) {
    taskTitle.focus();
    taskTitle.style.borderColor = 'var(--priority-high)';
    setTimeout(() => { taskTitle.style.borderColor = ''; }, 1400);
    return;
  }

  try {
    const res  = await fetch(`${API}/tasks`, {
      method:  'POST',
      headers: authHeaders(),
      body:    JSON.stringify({
        title,
        description: taskDesc.value.trim(),
        priority:    taskPriority.value,
        dueDate:     taskDue.value || null
      })
    });
    if (res.status === 401) { logout(); return; }
    const task = await res.json();
    allTasks.unshift(task);
    renderTasks();
    clearForm();
    showToast('Task added');
  } catch (err) {
    showToast('Failed to add task');
  }
}

async function markComplete(id) {
  try {
    const res     = await fetch(`${API}/tasks/${id}`, {
      method:  'PATCH',
      headers: authHeaders(),
      body:    JSON.stringify({ status: 'completed' })
    });
    const updated = await res.json();
    updateLocal(updated);
    renderTasks();
    showToast('Moved to completed');
  } catch (err) {
    showToast('Failed to update');
  }
}

async function markActive(id) {
  try {
    const res     = await fetch(`${API}/tasks/${id}`, {
      method:  'PATCH',
      headers: authHeaders(),
      body:    JSON.stringify({ status: 'active' })
    });
    const updated = await res.json();
    updateLocal(updated);
    renderTasks();
    showToast('Task restored');
  } catch (err) {
    showToast('Failed to restore');
  }
}

async function deleteTask(id) {
  try {
    await fetch(`${API}/tasks/${id}`, { method: 'DELETE', headers: authHeaders() });
    allTasks = allTasks.filter(t => t._id !== id);
    renderTasks();
    showToast('Task deleted');
  } catch (err) {
    showToast('Failed to delete');
  }
}

async function handleSaveEdit() {
  const id    = editId.value;
  const title = editTitle.value.trim();
  if (!title) return;

  try {
    const res     = await fetch(`${API}/tasks/${id}`, {
      method:  'PATCH',
      headers: authHeaders(),
      body:    JSON.stringify({
        title,
        description: editDesc.value.trim(),
        priority:    editPriority.value,
        dueDate:     editDue.value || null
      })
    });
    const updated = await res.json();
    updateLocal(updated);
    renderTasks();
    closeModal();
    showToast('Task updated');
  } catch (err) {
    showToast('Failed to update');
  }
}

async function handleClearCompleted() {
  const completed = allTasks.filter(t => t.status === 'completed');
  if (!completed.length) return;
  try {
    await Promise.all(completed.map(t =>
      fetch(`${API}/tasks/${t._id}`, { method: 'DELETE', headers: authHeaders() })
    ));
    allTasks = allTasks.filter(t => t.status !== 'completed');
    renderTasks();
    showToast('Cleared completed tasks');
  } catch (err) {
    showToast('Failed to clear');
  }
}

// ─── Render ───────────────────────────────────────────
function renderTasks() {
  const active    = allTasks.filter(t => t.status === 'active');
  const completed = allTasks.filter(t => t.status === 'completed');

  activeCount.textContent    = active.length;
  completedCount.textContent = completed.length;
  totalCount.textContent     = allTasks.length;

  const filtered = activeFilter === 'all'
    ? active
    : active.filter(t => t.priority === activeFilter);

  renderList(activeList,    filtered,  'active');
  renderList(completedList, completed, 'completed');

  activeEmpty.style.display    = filtered.length  ? 'none' : 'block';
  completedEmpty.style.display = completed.length ? 'none' : 'block';
}

function renderList(container, tasks, type) {
  container.querySelectorAll('.task-card').forEach(el => el.remove());
  tasks.forEach(task => container.appendChild(buildCard(task, type)));
}

function buildCard(task, type) {
  const card = document.createElement('div');
  card.className = `task-card${type === 'completed' ? ' completed-card' : ''}`;
  card.dataset.id = task._id;

  const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && type === 'active';

  card.innerHTML = `
    <div class="task-card-top">
      <div class="task-title-text">${escHtml(task.title)}</div>
      <span class="task-priority-badge badge-${task.priority}">${task.priority.toUpperCase()}</span>
    </div>
    ${task.description ? `<div class="task-desc">${escHtml(task.description)}</div>` : ''}
    <div class="task-card-meta">
      <div>
        ${task.dueDate ? `<span class="task-due${isOverdue ? ' overdue' : ''}">DUE ${formatDate(task.dueDate)}${isOverdue ? ' — OVERDUE' : ''}</span>` : ''}
        ${task.completedAt ? `<span class="task-completed-at">Completed ${formatDate(task.completedAt)}</span>` : ''}
      </div>
      <div class="task-actions">
        ${type === 'active'
          ? `<button class="task-btn task-btn-complete" data-action="complete">DONE</button>
             <button class="task-btn" data-action="edit">EDIT</button>
             <button class="task-btn task-btn-delete" data-action="delete">DEL</button>`
          : `<button class="task-btn task-btn-restore" data-action="restore">RESTORE</button>
             <button class="task-btn task-btn-delete" data-action="delete">DEL</button>`
        }
      </div>
    </div>
  `;

  card.addEventListener('click', e => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const id     = task._id;
    if (action === 'complete') markComplete(id);
    if (action === 'restore')  markActive(id);
    if (action === 'delete')   deleteTask(id);
    if (action === 'edit')     openEditModal(task);
  });

  return card;
}

// ─── Modal ────────────────────────────────────────────
function openEditModal(task) {
  editId.value       = task._id;
  editTitle.value    = task.title;
  editDesc.value     = task.description || '';
  editPriority.value = task.priority;
  editDue.value      = task.dueDate ? task.dueDate.split('T')[0] : '';
  modalOverlay.classList.add('open');
}

function closeModal() { modalOverlay.classList.remove('open'); }

// ─── Helpers ──────────────────────────────────────────
function clearForm() {
  taskTitle.value    = '';
  taskDesc.value     = '';
  taskPriority.value = 'medium';
  taskDue.value      = '';
}

function updateLocal(updated) {
  const idx = allTasks.findIndex(t => t._id === updated._id);
  if (idx !== -1) allTasks[idx] = updated;
}

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric'
  });
}

function escHtml(str) {
  return str
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = 'index.html';
}

let toastTimer;
function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2500);
}