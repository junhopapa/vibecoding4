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
let currentFilter = 'all';
let editingId = null;

const todoForm = document.getElementById('todoForm');
const todoInput = document.getElementById('todoInput');
const todoList = document.getElementById('todoList');
const todoCount = document.getElementById('todoCount');
const clearCompletedBtn = document.getElementById('clearCompleted');
const editModal = document.getElementById('editModal');
const editInput = document.getElementById('editInput');
const modalBackdrop = document.getElementById('modalBackdrop');
const cancelEditBtn = document.getElementById('cancelEdit');
const saveEditBtn = document.getElementById('saveEdit');
const filterBtns = document.querySelectorAll('.filter-btn');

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

async function addTodo(text) {
  const trimmed = text.trim();
  if (!trimmed) return;

  await push(todosRef, {
    text: trimmed,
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

async function updateTodo(id, text) {
  const trimmed = text.trim();
  if (!trimmed) return;

  await update(ref(db, `${TODOS_PATH}/${id}`), {
    text: trimmed,
  });
}

async function clearCompleted() {
  const updates = {};

  todos
    .filter((todo) => todo.completed)
    .forEach((todo) => {
      updates[`${TODOS_PATH}/${todo.id}`] = null;
    });

  if (Object.keys(updates).length === 0) return;

  await update(ref(db), updates);
}

function getFilteredTodos() {
  switch (currentFilter) {
    case 'active':
      return todos.filter((t) => !t.completed);
    case 'completed':
      return todos.filter((t) => t.completed);
    default:
      return todos;
  }
}

function openEditModal(id) {
  const todo = todos.find((t) => t.id === id);
  if (!todo) return;

  editingId = id;
  editInput.value = todo.text;
  editModal.classList.add('open');
  editModal.setAttribute('aria-hidden', 'false');
  editInput.focus();
  editInput.select();
}

function closeEditModal() {
  editingId = null;
  editInput.value = '';
  editModal.classList.remove('open');
  editModal.setAttribute('aria-hidden', 'true');
}

function render() {
  const filtered = getFilteredTodos();
  const activeCount = todos.filter((t) => !t.completed).length;
  const hasCompleted = todos.some((t) => t.completed);

  todoCount.textContent = `${activeCount}개 남음`;
  clearCompletedBtn.classList.toggle('hidden', !hasCompleted);

  if (filtered.length === 0) {
    const message =
      currentFilter === 'all'
        ? '할일이 없습니다. 새 할일을 추가해보세요!'
        : currentFilter === 'active'
          ? '진행중인 할일이 없습니다.'
          : '완료된 할일이 없습니다.';

    todoList.innerHTML = `
      <li class="empty-state">
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"
            d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
        </svg>
        <p>${message}</p>
      </li>`;
    return;
  }

  todoList.innerHTML = filtered
    .map(
      (todo) => `
    <li class="todo-item ${todo.completed ? 'completed' : ''}" data-id="${todo.id}">
      <input
        type="checkbox"
        class="todo-checkbox"
        ${todo.completed ? 'checked' : ''}
        aria-label="완료 표시"
      >
      <span class="todo-text">${escapeHtml(todo.text)}</span>
      <div class="todo-actions">
        <button class="btn-icon edit" aria-label="수정">
          <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
              d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
          </svg>
        </button>
        <button class="btn-icon delete" aria-label="삭제">
          <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        </button>
      </div>
    </li>`
    )
    .join('');
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

todoForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  await addTodo(todoInput.value);
  todoInput.value = '';
  todoInput.focus();
});

todoList.addEventListener('click', async (e) => {
  const item = e.target.closest('.todo-item');
  if (!item) return;

  const id = item.dataset.id;

  if (e.target.classList.contains('todo-checkbox')) {
    await toggleTodo(id);
  } else if (e.target.closest('.edit')) {
    openEditModal(id);
  } else if (e.target.closest('.delete')) {
    await deleteTodo(id);
  }
});

filterBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    filterBtns.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    render();
  });
});

clearCompletedBtn.addEventListener('click', clearCompleted);

cancelEditBtn.addEventListener('click', closeEditModal);
modalBackdrop.addEventListener('click', closeEditModal);

saveEditBtn.addEventListener('click', async () => {
  if (editingId) {
    await updateTodo(editingId, editInput.value);
    closeEditModal();
  }
});

editInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    saveEditBtn.click();
  } else if (e.key === 'Escape') {
    closeEditModal();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && editModal.classList.contains('open')) {
    closeEditModal();
  }
});
