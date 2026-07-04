import { db } from './firebase.js';
import {
  ref,
  push,
  onValue,
  remove,
  update,
} from 'https://www.gstatic.com/firebasejs/12.15.0/firebase-database.js';

const TODOS_PATH = 'todos';

let todos = [];
let currentView = 'daily';
let currentFilter = 'all';
let selectedDate = formatDate(new Date());
let selectedMonth = { year: new Date().getFullYear(), month: new Date().getMonth() };
let calendarSelectedDate = selectedDate;
let editingId = null;

const todoForm = document.getElementById('todoForm');
const todoInput = document.getElementById('todoInput');
const todoList = document.getElementById('todoList');
const todoCount = document.getElementById('todoCount');
const clearCompletedBtn = document.getElementById('clearCompleted');
const datePicker = document.getElementById('datePicker');
const dateLabel = document.getElementById('dateLabel');
const heroTitle = document.getElementById('heroTitle');
const heroSubtitle = document.getElementById('heroSubtitle');
const dailyView = document.getElementById('dailyView');
const monthlyView = document.getElementById('monthlyView');
const calendarGrid = document.getElementById('calendarGrid');
const monthTitle = document.getElementById('monthTitle');
const monthSummary = document.getElementById('monthSummary');
const monthDetailTitle = document.getElementById('monthDetailTitle');
const monthDetailList = document.getElementById('monthDetailList');
const editModal = document.getElementById('editModal');
const editInput = document.getElementById('editInput');
const editDate = document.getElementById('editDate');
const modalBackdrop = document.getElementById('modalBackdrop');
const cancelEditBtn = document.getElementById('cancelEdit');
const saveEditBtn = document.getElementById('saveEdit');
const statTotal = document.getElementById('statTotal');
const statActive = document.getElementById('statActive');
const statDone = document.getElementById('statDone');

const todosRef = ref(db, TODOS_PATH);

onValue(todosRef, (snapshot) => {
  const data = snapshot.val();

  if (!data) {
    todos = [];
  } else {
    todos = Object.entries(data)
      .map(([id, todo]) => ({ id, ...todo }))
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  render();
});

function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDate(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function formatDateLabel(str) {
  const date = parseDate(str);
  const today = formatDate(new Date());
  const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
  const label = `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일 (${weekdays[date.getDay()]})`;

  if (str === today) return `오늘 · ${label}`;
  return label;
}

function formatMonthLabel(year, month) {
  return `${year}년 ${month + 1}월`;
}

function getTodoDate(todo) {
  if (todo.date) return todo.date;
  if (todo.createdAt) return formatDate(new Date(todo.createdAt));
  return formatDate(new Date());
}

function getTodosForDate(dateStr) {
  return todos.filter((t) => getTodoDate(t) === dateStr);
}

function getTodosForMonth(year, month) {
  const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  return todos.filter((t) => getTodoDate(t).startsWith(prefix));
}

function applyFilter(list) {
  switch (currentFilter) {
    case 'active':
      return list.filter((t) => !t.completed);
    case 'completed':
      return list.filter((t) => t.completed);
    default:
      return list;
  }
}

async function addTodo(text) {
  const trimmed = text.trim();
  if (!trimmed) return;

  await push(todosRef, {
    text: trimmed,
    date: selectedDate,
    completed: false,
    createdAt: Date.now(),
  });
}

async function deleteTodo(id) {
  await remove(ref(db, `${TODOS_PATH}/${id}`));
}

async function toggleTodo(id) {
  const todo = todos.find((t) => t.id === id);
  if (!todo) return;

  await update(ref(db, `${TODOS_PATH}/${id}`), {
    completed: !todo.completed,
  });
}

async function updateTodo(id, text, date) {
  const trimmed = text.trim();
  if (!trimmed) return;

  await update(ref(db, `${TODOS_PATH}/${id}`), {
    text: trimmed,
    date,
  });
}

async function clearCompletedForDate(dateStr) {
  const updates = {};

  getTodosForDate(dateStr)
    .filter((todo) => todo.completed)
    .forEach((todo) => {
      updates[`${TODOS_PATH}/${todo.id}`] = null;
    });

  if (Object.keys(updates).length === 0) return;

  await update(ref(db), updates);
}

function openEditModal(id) {
  const todo = todos.find((t) => t.id === id);
  if (!todo) return;

  editingId = id;
  editInput.value = todo.text;
  editDate.value = getTodoDate(todo);
  editModal.classList.add('open');
  editModal.setAttribute('aria-hidden', 'false');
  editInput.focus();
  editInput.select();
}

function closeEditModal() {
  editingId = null;
  editInput.value = '';
  editDate.value = '';
  editModal.classList.remove('open');
  editModal.setAttribute('aria-hidden', 'true');
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function renderTodoItem(todo, showDate = false) {
  return `
    <li class="todo-item ${todo.completed ? 'completed' : ''}" data-id="${todo.id}">
      <input type="checkbox" class="todo-checkbox" ${todo.completed ? 'checked' : ''} aria-label="완료 표시">
      <div class="todo-body">
        <span class="todo-text">${escapeHtml(todo.text)}</span>
        ${showDate ? `<span class="todo-meta">${formatDateLabel(todo.date)}</span>` : ''}
      </div>
      <div class="todo-actions">
        <button class="btn-icon edit" aria-label="수정">
          <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
              d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
          </svg>
        </button>
        <button class="btn-icon delete" aria-label="삭제">
          <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        </button>
      </div>
    </li>`;
}

function renderEmpty(message) {
  return `
    <li class="empty-state">
      <span class="emoji">📝</span>
      <p>${message}</p>
    </li>`;
}

function updateStats(list) {
  const total = list.length;
  const done = list.filter((t) => t.completed).length;
  const active = total - done;

  statTotal.textContent = total;
  statActive.textContent = active;
  statDone.textContent = done;
}

function renderDaily() {
  const dayTodos = getTodosForDate(selectedDate);
  const filtered = applyFilter(dayTodos);
  const activeCount = dayTodos.filter((t) => !t.completed).length;
  const hasCompleted = dayTodos.some((t) => t.completed);

  datePicker.value = selectedDate;
  dateLabel.textContent = formatDateLabel(selectedDate);
  heroTitle.textContent = selectedDate === formatDate(new Date()) ? '오늘의 할일' : '선택한 날의 할일';
  heroSubtitle.textContent = `${dayTodos.length}개의 할일 · ${activeCount}개 남음`;

  updateStats(dayTodos);
  todoCount.textContent = `${activeCount}개 남음`;
  clearCompletedBtn.classList.toggle('hidden', !hasCompleted);

  if (filtered.length === 0) {
    const message =
      currentFilter === 'all'
        ? '이 날짜에 할일이 없습니다. 새 할일을 추가해보세요!'
        : currentFilter === 'active'
          ? '미완료 할일이 없습니다.'
          : '완료된 할일이 없습니다.';
    todoList.innerHTML = renderEmpty(message);
    return;
  }

  todoList.innerHTML = filtered.map((todo) => renderTodoItem(todo)).join('');
}

function renderCalendar() {
  const { year, month } = selectedMonth;
  monthTitle.textContent = formatMonthLabel(year, month);

  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startPad = firstDay.getDay();
  const daysInMonth = lastDay.getDate();
  const today = formatDate(new Date());
  const monthTodos = getTodosForMonth(year, month);

  let html = '';

  for (let i = 0; i < startPad; i++) {
    html += '<div class="cal-day empty"></div>';
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dayTodos = monthTodos.filter((t) => getTodoDate(t) === dateStr);
    const active = dayTodos.filter((t) => !t.completed).length;
    const done = dayTodos.filter((t) => t.completed).length;

    const classes = ['cal-day'];
    if (dateStr === today) classes.push('today');
    if (dateStr === calendarSelectedDate) classes.push('selected');

    let dots = '';
    if (active > 0 || done > 0) {
      dots = '<div class="cal-dots">';
      if (active > 0) dots += `<span class="cal-dot active-dot" title="미완료 ${active}"></span>`;
      if (done > 0) dots += `<span class="cal-dot done-dot" title="완료 ${done}"></span>`;
      dots += '</div>';
    }

    html += `
      <div class="${classes.join(' ')}" data-date="${dateStr}">
        <span>${day}</span>
        ${dots}
      </div>`;
  }

  calendarGrid.innerHTML = html;

  const total = monthTodos.length;
  const doneCount = monthTodos.filter((t) => t.completed).length;
  const activeCount = total - doneCount;

  monthSummary.innerHTML = `
    <div class="summary-card total">
      <div class="num">${total}</div>
      <div class="label">이번 달 전체</div>
    </div>
    <div class="summary-card active">
      <div class="num">${activeCount}</div>
      <div class="label">미완료</div>
    </div>
    <div class="summary-card done">
      <div class="num">${doneCount}</div>
      <div class="label">완료</div>
    </div>`;

  renderMonthDetail();
  updateStats(monthTodos);
}

function renderMonthDetail() {
  const dayTodos = getTodosForDate(calendarSelectedDate);
  const filtered = applyFilter(dayTodos);

  monthDetailTitle.textContent = formatDateLabel(calendarSelectedDate);

  if (filtered.length === 0) {
    monthDetailList.innerHTML = renderEmpty('선택한 날짜에 해당하는 할일이 없습니다.');
    return;
  }

  monthDetailList.innerHTML = filtered.map((todo) => renderTodoItem(todo)).join('');
}

function render() {
  if (currentView === 'daily') {
    renderDaily();
  } else {
    renderCalendar();
  }
}

function shiftDate(days) {
  const date = parseDate(selectedDate);
  date.setDate(date.getDate() + days);
  selectedDate = formatDate(date);
  render();
}

function shiftMonth(delta) {
  let { year, month } = selectedMonth;
  month += delta;
  if (month < 0) { month = 11; year--; }
  if (month > 11) { month = 0; year++; }
  selectedMonth = { year, month };
  render();
}

function switchView(view) {
  currentView = view;
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === view);
  });
  dailyView.classList.toggle('active', view === 'daily');
  monthlyView.classList.toggle('active', view === 'monthly');

  if (view === 'monthly') {
    const d = parseDate(selectedDate);
    selectedMonth = { year: d.getFullYear(), month: d.getMonth() };
    calendarSelectedDate = selectedDate;
    heroTitle.textContent = '월별 일정';
    heroSubtitle.textContent = '달력에서 날짜를 선택해 할일을 확인하세요';
  }

  render();
}

function switchFilter(filter) {
  currentFilter = filter;
  document.querySelectorAll('.filter-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.filter === filter);
  });
  render();
}

todoForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  await addTodo(todoInput.value);
  todoInput.value = '';
  todoInput.focus();
});

function handleTodoListClick(e, listEl) {
  const item = e.target.closest('.todo-item');
  if (!item) return;

  const id = item.dataset.id;

  if (e.target.classList.contains('todo-checkbox')) {
    toggleTodo(id);
  } else if (e.target.closest('.edit')) {
    openEditModal(id);
  } else if (e.target.closest('.delete')) {
    deleteTodo(id);
  }
}

todoList.addEventListener('click', (e) => handleTodoListClick(e, todoList));
monthDetailList.addEventListener('click', (e) => handleTodoListClick(e, monthDetailList));

document.querySelectorAll('.nav-btn').forEach((btn) => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

document.querySelectorAll('.filter-btn').forEach((btn) => {
  btn.addEventListener('click', () => switchFilter(btn.dataset.filter));
});

document.getElementById('prevDay').addEventListener('click', () => shiftDate(-1));
document.getElementById('nextDay').addEventListener('click', () => shiftDate(1));
document.getElementById('goToday').addEventListener('click', () => {
  selectedDate = formatDate(new Date());
  render();
});

datePicker.addEventListener('change', () => {
  selectedDate = datePicker.value;
  render();
});

document.getElementById('prevMonth').addEventListener('click', () => shiftMonth(-1));
document.getElementById('nextMonth').addEventListener('click', () => shiftMonth(1));

calendarGrid.addEventListener('click', (e) => {
  const day = e.target.closest('.cal-day:not(.empty)');
  if (!day) return;

  calendarSelectedDate = day.dataset.date;
  selectedDate = calendarSelectedDate;
  renderCalendar();
});

calendarGrid.addEventListener('dblclick', (e) => {
  const day = e.target.closest('.cal-day:not(.empty)');
  if (!day) return;

  selectedDate = day.dataset.date;
  switchView('daily');
});

clearCompletedBtn.addEventListener('click', () => clearCompletedForDate(selectedDate));

cancelEditBtn.addEventListener('click', closeEditModal);
modalBackdrop.addEventListener('click', closeEditModal);

saveEditBtn.addEventListener('click', async () => {
  if (editingId) {
    await updateTodo(editingId, editInput.value, editDate.value);
    closeEditModal();
  }
});

editInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') saveEditBtn.click();
  if (e.key === 'Escape') closeEditModal();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && editModal.classList.contains('open')) {
    closeEditModal();
  }
});

datePicker.value = selectedDate;
render();
