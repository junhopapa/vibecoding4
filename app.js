import { db } from './firebase.js';
import {
  ref,
  push,
  onValue,
  remove,
  update,
} from 'https://www.gstatic.com/firebasejs/12.15.0/firebase-database.js';

const TODOS_PATH = 'todos';
const CATEGORIES = ['시공', '견적', '공부', '운동', '약속'];
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

let todos = [];
let currentView = 'weekly';
let filters = { weekly: 'all', daily: 'all', monthly: 'all' };
let selectedDate = formatDate(new Date());
let weekStart = getWeekStart(new Date());
let selectedMonth = { year: new Date().getFullYear(), month: new Date().getMonth() };
let calendarSelectedDate = selectedDate;
let editingId = null;

const weeklyView = document.getElementById('weeklyView');
const dailyView = document.getElementById('dailyView');
const monthlyView = document.getElementById('monthlyView');
const weekGrid = document.getElementById('weekGrid');
const weekTitle = document.getElementById('weekTitle');
const weekCount = document.getElementById('weekCount');
const heroTitle = document.getElementById('heroTitle');
const heroSubtitle = document.getElementById('heroSubtitle');
const todoList = document.getElementById('todoList');
const todoCount = document.getElementById('todoCount');
const datePicker = document.getElementById('datePicker');
const dateLabel = document.getElementById('dateLabel');
const calendarGrid = document.getElementById('calendarGrid');
const monthTitle = document.getElementById('monthTitle');
const monthSummary = document.getElementById('monthSummary');
const monthDetailTitle = document.getElementById('monthDetailTitle');
const monthDetailList = document.getElementById('monthDetailList');
const editModal = document.getElementById('editModal');
const editInput = document.getElementById('editInput');
const editCategory = document.getElementById('editCategory');
const editDate = document.getElementById('editDate');
const statTotal = document.getElementById('statTotal');
const statActive = document.getElementById('statActive');
const statDone = document.getElementById('statDone');

const todosRef = ref(db, TODOS_PATH);

onValue(todosRef, (snapshot) => {
  const data = snapshot.val();
  todos = data
    ? Object.entries(data)
        .map(([id, todo]) => ({ id, ...todo }))
        .sort((a, b) => b.createdAt - a.createdAt)
    : [];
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

function getWeekStart(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - d.getDay());
  return d;
}

function getWeekDates(start) {
  const dates = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    dates.push(formatDate(d));
  }
  return dates;
}

function getWeekEnd(start) {
  const d = new Date(start);
  d.setDate(start.getDate() + 6);
  return d;
}

function formatWeekLabel(start) {
  const end = getWeekEnd(start);
  const sy = start.getFullYear();
  const sm = start.getMonth() + 1;
  const sd = start.getDate();
  const em = end.getMonth() + 1;
  const ed = end.getDate();

  if (start.getMonth() === end.getMonth()) {
    return `${sy}년 ${sm}월 ${sd}일 ~ ${ed}일`;
  }
  return `${sy}년 ${sm}월 ${sd}일 ~ ${em}월 ${ed}일`;
}

function formatDateLabel(str) {
  const date = parseDate(str);
  const today = formatDate(new Date());
  const label = `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일 (${WEEKDAYS[date.getDay()]})`;
  return str === today ? `오늘 · ${label}` : label;
}

function formatMonthLabel(year, month) {
  return `${year}년 ${month + 1}월`;
}

function getTodoDate(todo) {
  if (todo.date) return todo.date;
  if (todo.createdAt) return formatDate(new Date(todo.createdAt));
  return formatDate(new Date());
}

function getTodoCategory(todo) {
  return CATEGORIES.includes(todo.category) ? todo.category : '공부';
}

function getTodosForDate(dateStr) {
  return todos.filter((t) => getTodoDate(t) === dateStr);
}

function getTodosForWeek(start) {
  const dates = new Set(getWeekDates(start));
  return todos.filter((t) => dates.has(getTodoDate(t)));
}

function getTodosForMonth(year, month) {
  const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  return todos.filter((t) => getTodoDate(t).startsWith(prefix));
}

function applyFilter(list, view) {
  switch (filters[view]) {
    case 'active':
      return list.filter((t) => !t.completed);
    case 'completed':
      return list.filter((t) => t.completed);
    default:
      return list;
  }
}

function generateRepeatDates(startDateStr, repeat) {
  const dates = [startDateStr];
  if (repeat === 'none') return dates;

  const start = parseDate(startDateStr);
  const count = repeat === 'daily' ? 30 : 12;

  for (let i = 1; i < count; i++) {
    const d = new Date(start);
    if (repeat === 'daily') d.setDate(start.getDate() + i);
    else if (repeat === 'weekly') d.setDate(start.getDate() + i * 7);
    else if (repeat === 'monthly') d.setMonth(start.getMonth() + i);
    dates.push(formatDate(d));
  }
  return dates;
}

async function addTodo(text, date, category, repeat) {
  const trimmed = text.trim();
  if (!trimmed) return;

  const dates = generateRepeatDates(date, repeat);
  const groupId = repeat !== 'none' ? `grp_${Date.now()}` : null;

  await Promise.all(
    dates.map((d) =>
      push(todosRef, {
        text: trimmed,
        date: d,
        category,
        repeat: repeat === 'none' ? null : repeat,
        repeatGroupId: groupId,
        completed: false,
        createdAt: Date.now(),
      })
    )
  );
}

async function deleteTodo(id) {
  await remove(ref(db, `${TODOS_PATH}/${id}`));
}

async function toggleTodo(id) {
  const todo = todos.find((t) => t.id === id);
  if (!todo) return;
  await update(ref(db, `${TODOS_PATH}/${id}`), { completed: !todo.completed });
}

async function updateTodo(id, text, date, category) {
  const trimmed = text.trim();
  if (!trimmed) return;
  await update(ref(db, `${TODOS_PATH}/${id}`), { text: trimmed, date, category });
}

async function clearCompletedForDate(dateStr) {
  const updates = {};
  getTodosForDate(dateStr)
    .filter((t) => t.completed)
    .forEach((t) => { updates[`${TODOS_PATH}/${t.id}`] = null; });
  if (Object.keys(updates).length === 0) return;
  await update(ref(db), updates);
}

function openEditModal(id) {
  const todo = todos.find((t) => t.id === id);
  if (!todo) return;
  editingId = id;
  editInput.value = todo.text;
  editCategory.value = getTodoCategory(todo);
  editDate.value = getTodoDate(todo);
  editModal.classList.add('open');
  editModal.setAttribute('aria-hidden', 'false');
  editInput.focus();
}

function closeEditModal() {
  editingId = null;
  editModal.classList.remove('open');
  editModal.setAttribute('aria-hidden', 'true');
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function categoryClass(cat) {
  const map = { 시공: 'cat-sigong', 견적: 'cat-gyeonjeok', 공부: 'cat-gongbu', 운동: 'cat-undong', 약속: 'cat-yaksok' };
  return map[cat] || 'cat-gongbu';
}

function renderTodoItem(todo, compact = false) {
  const cat = getTodoCategory(todo);
  const repeatBadge = todo.repeat ? `<span class="repeat-badge">🔁 ${todo.repeat === 'daily' ? '매일' : todo.repeat === 'weekly' ? '매주' : '매월'}</span>` : '';

  return `
    <li class="todo-item ${todo.completed ? 'completed' : ''} ${compact ? 'compact' : ''}" data-id="${todo.id}">
      <input type="checkbox" class="todo-checkbox" ${todo.completed ? 'checked' : ''} aria-label="완료">
      <div class="todo-body">
        <div class="todo-top">
          <span class="category-badge ${categoryClass(cat)}">${cat}</span>
          ${repeatBadge}
        </div>
        <span class="todo-text">${escapeHtml(todo.text)}</span>
      </div>
      <div class="todo-actions">
        <button class="btn-icon edit" aria-label="수정">
          <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
        </button>
        <button class="btn-icon delete" aria-label="삭제">
          <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
        </button>
      </div>
    </li>`;
}

function renderEmpty(message) {
  return `<li class="empty-state"><span class="emoji">📝</span><p>${message}</p></li>`;
}

function updateStats(list) {
  const total = list.length;
  const done = list.filter((t) => t.completed).length;
  statTotal.textContent = total;
  statActive.textContent = total - done;
  statDone.textContent = done;
}

function filterMessage(view, empty) {
  if (filters[view] === 'active') return '미완료 할일이 없습니다.';
  if (filters[view] === 'completed') return '완료된 할일이 없습니다.';
  return empty;
}

function renderWeekly() {
  const weekDates = getWeekDates(weekStart);
  const weekTodos = getTodosForWeek(weekStart);
  const filteredByDate = weekDates.map((d) => ({
    date: d,
    todos: applyFilter(getTodosForDate(d), 'weekly'),
  }));

  weekTitle.textContent = formatWeekLabel(weekStart);
  document.getElementById('weeklyDate').value = selectedDate;

  const activeCount = weekTodos.filter((t) => !t.completed).length;
  weekCount.textContent = `이번 주 ${activeCount}개 남음`;
  heroTitle.textContent = '이번 주 할일';
  heroSubtitle.textContent = `${weekTodos.length}개 · 미완료 ${activeCount}개`;
  updateStats(weekTodos);

  const today = formatDate(new Date());

  weekGrid.innerHTML = filteredByDate.map(({ date, todos: dayTodos }) => {
    const d = parseDate(date);
    const isToday = date === today;
    const dayLabel = `${d.getMonth() + 1}/${d.getDate()} (${WEEKDAYS[d.getDay()]})`;

    const items = dayTodos.length
      ? dayTodos.map((t) => renderTodoItem(t, true)).join('')
      : `<li class="day-empty">${filterMessage('weekly', '할일 없음')}</li>`;

    return `
      <div class="week-col ${isToday ? 'today-col' : ''}">
        <button class="week-day-header" data-date="${date}">
          <span class="day-name">${WEEKDAYS[d.getDay()]}</span>
          <span class="day-num">${d.getDate()}</span>
          <span class="day-count">${dayTodos.length}개</span>
        </button>
        <ul class="todo-list week-day-list">${items}</ul>
      </div>`;
  }).join('');
}

function renderDaily() {
  const dayTodos = getTodosForDate(selectedDate);
  const filtered = applyFilter(dayTodos, 'daily');
  const activeCount = dayTodos.filter((t) => !t.completed).length;

  datePicker.value = selectedDate;
  dateLabel.textContent = formatDateLabel(selectedDate);
  heroTitle.textContent = selectedDate === formatDate(new Date()) ? '오늘의 할일' : '선택한 날의 할일';
  heroSubtitle.textContent = `${dayTodos.length}개 · ${activeCount}개 남음`;
  updateStats(dayTodos);
  todoCount.textContent = `${activeCount}개 남음`;
  document.getElementById('clearCompleted').classList.toggle('hidden', !dayTodos.some((t) => t.completed));

  todoList.innerHTML = filtered.length
    ? filtered.map((t) => renderTodoItem(t)).join('')
    : renderEmpty(filterMessage('daily', '이 날짜에 할일이 없습니다.'));
}

function renderCalendar() {
  const { year, month } = selectedMonth;
  monthTitle.textContent = formatMonthLabel(year, month);

  const monthTodos = applyFilter(getTodosForMonth(year, month), 'monthly');
  const allMonthTodos = getTodosForMonth(year, month);
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const today = formatDate(new Date());

  let html = '';
  for (let i = 0; i < firstDay.getDay(); i++) html += '<div class="cal-day empty"></div>';

  for (let day = 1; day <= lastDay.getDate(); day++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dayAll = allMonthTodos.filter((t) => getTodoDate(t) === dateStr);
    const dayFiltered = monthTodos.filter((t) => getTodoDate(t) === dateStr);
    const active = dayFiltered.filter((t) => !t.completed).length;
    const done = dayFiltered.filter((t) => t.completed).length;

    const classes = ['cal-day'];
    if (dateStr === today) classes.push('today');
    if (dateStr === calendarSelectedDate) classes.push('selected');

    let dots = '';
    if (active || done) {
      dots = '<div class="cal-dots">';
      if (active) dots += `<span class="cal-dot active-dot"></span>`;
      if (done) dots += `<span class="cal-dot done-dot"></span>`;
      dots += '</div>';
    }

    html += `<div class="${classes.join(' ')}" data-date="${dateStr}"><span>${day}</span>${dots}<span class="cal-count">${dayAll.length || ''}</span></div>`;
  }

  calendarGrid.innerHTML = html;

  const total = monthTodos.length;
  const doneCount = monthTodos.filter((t) => t.completed).length;

  monthSummary.innerHTML = `
    <div class="summary-card total"><div class="num">${total}</div><div class="label">이번 달 (필터)</div></div>
    <div class="summary-card active"><div class="num">${total - doneCount}</div><div class="label">미완료</div></div>
    <div class="summary-card done"><div class="num">${doneCount}</div><div class="label">완료</div></div>`;

  heroTitle.textContent = '월별 전체 일정';
  heroSubtitle.textContent = `${formatMonthLabel(year, month)} · ${allMonthTodos.length}개`;
  updateStats(monthTodos);
  renderMonthDetail();
}

function renderMonthDetail() {
  const dayTodos = applyFilter(getTodosForDate(calendarSelectedDate), 'monthly');
  monthDetailTitle.textContent = formatDateLabel(calendarSelectedDate);
  monthDetailList.innerHTML = dayTodos.length
    ? dayTodos.map((t) => renderTodoItem(t, true)).join('')
    : renderEmpty(filterMessage('monthly', '선택한 날짜에 할일이 없습니다.'));
}

function render() {
  syncFilterButtons();
  if (currentView === 'weekly') renderWeekly();
  else if (currentView === 'daily') renderDaily();
  else renderCalendar();
}

function syncFilterButtons() {
  document.querySelectorAll('.view-filter-bar').forEach((bar) => {
    const view = bar.dataset.viewFilter;
    bar.querySelectorAll('.view-filter-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.filter === filters[view]);
    });
  });
}

function switchView(view) {
  currentView = view;
  document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
  weeklyView.classList.toggle('active', view === 'weekly');
  dailyView.classList.toggle('active', view === 'daily');
  monthlyView.classList.toggle('active', view === 'monthly');

  if (view === 'monthly') {
    const d = parseDate(selectedDate);
    selectedMonth = { year: d.getFullYear(), month: d.getMonth() };
    calendarSelectedDate = selectedDate;
  }
  if (view === 'weekly') {
    weekStart = getWeekStart(parseDate(selectedDate));
  }
  render();
}

function switchFilter(view, filter) {
  filters[view] = filter;
  render();
}

function goToDaily(dateStr) {
  selectedDate = dateStr;
  weekStart = getWeekStart(parseDate(dateStr));
  switchView('daily');
}

function handleTodoClick(e) {
  const item = e.target.closest('.todo-item');
  if (!item) return;
  const id = item.dataset.id;
  if (e.target.classList.contains('todo-checkbox')) toggleTodo(id);
  else if (e.target.closest('.edit')) openEditModal(id);
  else if (e.target.closest('.delete')) deleteTodo(id);
}

document.querySelectorAll('.nav-btn').forEach((btn) => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

document.querySelectorAll('.view-filter-bar').forEach((bar) => {
  const view = bar.dataset.viewFilter;
  bar.querySelectorAll('.view-filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchFilter(view, btn.dataset.filter));
  });
});

document.getElementById('weeklyTodoForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = document.getElementById('weeklyInput');
  const date = document.getElementById('weeklyDate').value || selectedDate;
  await addTodo(input.value, date, document.getElementById('weeklyCategory').value, document.getElementById('weeklyRepeat').value);
  input.value = '';
  input.focus();
});

document.getElementById('dailyTodoForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = document.getElementById('todoInput');
  await addTodo(input.value, selectedDate, document.getElementById('dailyCategory').value, document.getElementById('dailyRepeat').value);
  input.value = '';
  input.focus();
});

weekGrid.addEventListener('click', (e) => {
  if (e.target.closest('.todo-item')) { handleTodoClick(e); return; }
  const header = e.target.closest('.week-day-header');
  if (header) goToDaily(header.dataset.date);
});

todoList.addEventListener('click', handleTodoClick);
monthDetailList.addEventListener('click', handleTodoClick);

document.getElementById('prevWeek').addEventListener('click', () => {
  weekStart.setDate(weekStart.getDate() - 7);
  render();
});
document.getElementById('nextWeek').addEventListener('click', () => {
  weekStart.setDate(weekStart.getDate() + 7);
  render();
});
document.getElementById('goThisWeek').addEventListener('click', () => {
  weekStart = getWeekStart(new Date());
  selectedDate = formatDate(new Date());
  render();
});

document.getElementById('prevDay').addEventListener('click', () => {
  const d = parseDate(selectedDate);
  d.setDate(d.getDate() - 1);
  selectedDate = formatDate(d);
  render();
});
document.getElementById('nextDay').addEventListener('click', () => {
  const d = parseDate(selectedDate);
  d.setDate(d.getDate() + 1);
  selectedDate = formatDate(d);
  render();
});
document.getElementById('goToday').addEventListener('click', () => {
  selectedDate = formatDate(new Date());
  weekStart = getWeekStart(new Date());
  render();
});
datePicker.addEventListener('change', () => {
  selectedDate = datePicker.value;
  weekStart = getWeekStart(parseDate(selectedDate));
  render();
});

document.getElementById('prevMonth').addEventListener('click', () => {
  let { year, month } = selectedMonth;
  month--;
  if (month < 0) { month = 11; year--; }
  selectedMonth = { year, month };
  render();
});
document.getElementById('nextMonth').addEventListener('click', () => {
  let { year, month } = selectedMonth;
  month++;
  if (month > 11) { month = 0; year++; }
  selectedMonth = { year, month };
  render();
});

calendarGrid.addEventListener('click', (e) => {
  const day = e.target.closest('.cal-day:not(.empty)');
  if (!day) return;
  calendarSelectedDate = day.dataset.date;
  selectedDate = calendarSelectedDate;
  renderCalendar();
});
calendarGrid.addEventListener('dblclick', (e) => {
  const day = e.target.closest('.cal-day:not(.empty)');
  if (day) goToDaily(day.dataset.date);
});

document.getElementById('clearCompleted').addEventListener('click', () => clearCompletedForDate(selectedDate));
document.getElementById('cancelEdit').addEventListener('click', closeEditModal);
document.getElementById('modalBackdrop').addEventListener('click', closeEditModal);
document.getElementById('saveEdit').addEventListener('click', async () => {
  if (editingId) {
    await updateTodo(editingId, editInput.value, editDate.value, editCategory.value);
    closeEditModal();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && editModal.classList.contains('open')) closeEditModal();
});

document.getElementById('weeklyDate').value = selectedDate;
datePicker.value = selectedDate;
render();
