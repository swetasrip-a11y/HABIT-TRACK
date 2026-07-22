const USER_KEY = 'habitflow.user';
const HABIT_KEY_BASE = 'habitflow.habits.';

const defaultHabits = [
  { id: crypto.randomUUID(), name: 'Drink water', category: 'Health', completed: false, lastCompleted: null },
  { id: crypto.randomUUID(), name: 'Read for 20 minutes', category: 'Learning', completed: false, lastCompleted: null },
  { id: crypto.randomUUID(), name: 'Evening stretch', category: 'Wellness', completed: false, lastCompleted: null },
];

const recommendations = [
  { name: 'Take a 5-minute walk', category: 'Health' },
  { name: 'Write one journal sentence', category: 'Wellness' },
  { name: 'Learn a new word', category: 'Learning' },
  { name: 'Disable notifications for 30 minutes', category: 'Focus' },
];

const state = {
  user: null,
  habits: [],
  history: [],
  activeFilter: 'All',
  chart: null,
};

const elements = {
  authButton: document.getElementById('auth-button'),
  loginPanel: document.getElementById('login-panel'),
  loginForm: document.getElementById('login-form'),
  usernameInput: document.getElementById('username-input'),
  appPanel: document.getElementById('app-panel'),
  habitSection: document.getElementById('habit-section'),
  historySection: document.getElementById('history-section'),
  habitForm: document.getElementById('habit-form'),
  habitName: document.getElementById('habit-name'),
  habitCategory: document.getElementById('habit-category'),
  habitList: document.getElementById('habit-list'),
  habitCount: document.getElementById('habit-count'),
  completeCount: document.getElementById('complete-count'),
  streakCount: document.getElementById('streak-count'),
  completionRate: document.getElementById('completion-rate'),
  resetButton: document.getElementById('reset-button'),
  categoryFilters: document.getElementById('category-filters'),
  recommendationList: document.getElementById('recommendation-list'),
  completionHistory: document.getElementById('completion-history'),
  exportButton: document.getElementById('export-button'),
  importButton: document.getElementById('import-button'),
  importFile: document.getElementById('import-file'),
};

function getHabitKey() {
  return `${HABIT_KEY_BASE}${state.user}`;
}

function loadUser() {
  state.user = localStorage.getItem(USER_KEY) || null;
}

function saveUser(name) {
  localStorage.setItem(USER_KEY, name);
  state.user = name;
}

function clearUser() {
  localStorage.removeItem(USER_KEY);
  state.user = null;
}

function loadHabits() {
  const stored = localStorage.getItem(getHabitKey());
  if (stored) {
    const payload = JSON.parse(stored);
    state.habits = payload.habits || [];
    state.history = payload.history || [];
  } else {
    state.habits = defaultHabits.map((habit) => ({ ...habit }));
    state.history = [];
  }
}

function saveHabits() {
  localStorage.setItem(getHabitKey(), JSON.stringify({ habits: state.habits, history: state.history }));
}

function formatDate(timestamp) {
  return new Date(timestamp).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getWeeklyStreak() {
  const now = new Date();
  const days = new Set();
  state.history.forEach((record) => {
    const day = new Date(record.timestamp).toDateString();
    const distance = Math.floor((now - new Date(record.timestamp)) / (1000 * 60 * 60 * 24));
    if (distance < 7) {
      days.add(day);
    }
  });
  return days.size;
}

function getCompletionRate() {
  if (!state.habits.length) return 0;
  const completed = state.habits.filter((habit) => habit.completed).length;
  return Math.round((completed / state.habits.length) * 100);
}

function updateSummary() {
  elements.habitCount.textContent = state.habits.length;
  elements.completeCount.textContent = state.habits.filter((habit) => habit.completed).length;
  elements.streakCount.textContent = `${getWeeklyStreak()} days`;
  elements.completionRate.textContent = `${getCompletionRate()}%`;
}

function buildFilters() {
  const categories = ['All', ...new Set(state.habits.map((habit) => habit.category))];
  elements.categoryFilters.innerHTML = categories
    .map(
      (category) => `
      <button class="filter-chip ${state.activeFilter === category ? 'active' : ''}" data-category="${category}">
        ${category}
      </button>`
    )
    .join('');

  elements.categoryFilters.querySelectorAll('button').forEach((button) => {
    button.addEventListener('click', () => {
      state.activeFilter = button.dataset.category;
      buildFilters();
      renderHabits();
    });
  });
}

function renderHabits() {
  const filtered =
    state.activeFilter === 'All'
      ? state.habits
      : state.habits.filter((habit) => habit.category === state.activeFilter);

  elements.habitList.innerHTML = filtered
    .map(
      (habit) => `
      <article class="habit-card">
        <div class="habit-meta">
          <strong>${habit.name}</strong>
          <span>${habit.category}</span>
        </div>
        <button class="${habit.completed ? 'complete' : ''}" data-id="${habit.id}">
          ${habit.completed ? 'Completed ✓' : 'Mark complete'}
        </button>
      </article>`
    )
    .join('');

  elements.habitList.querySelectorAll('button').forEach((button) => {
    button.addEventListener('click', () => toggleHabit(button.dataset.id));
  });
}

function renderHistory() {
  const recent = [...state.history].slice(-6).reverse();
  elements.completionHistory.innerHTML = recent
    .map(
      (item) => `
      <li>
        <strong>${item.name}</strong> · ${item.category}
        <div>${formatDate(item.timestamp)}</div>
      </li>`
    )
    .join('');
}

function renderRecommendations() {
  const existingNames = new Set(state.habits.map((habit) => habit.name.toLowerCase()));
  const available = recommendations.filter(
    (item) => !existingNames.has(item.name.toLowerCase())
  );

  elements.recommendationList.innerHTML = available
    .map(
      (item) => `
      <div class="recommendation-card">
        <div>
          <strong>${item.name}</strong>
          <p>${item.category}</p>
        </div>
        <button data-name="${item.name}" data-category="${item.category}">Add habit</button>
      </div>`
    )
    .join('');

  elements.recommendationList.querySelectorAll('button').forEach((button) => {
    button.addEventListener('click', () => addHabit(button.dataset.name, button.dataset.category));
  });
}

function renderChart() {
  const labels = [];
  const counts = [];
  const now = new Date();

  for (let i = 6; i >= 0; i--) {
    const day = new Date(now);
    day.setDate(now.getDate() - i);
    labels.push(day.toLocaleDateString('en-US', { weekday: 'short' }));
    counts.push(0);
  }

  state.history.forEach((event) => {
    const when = new Date(event.timestamp);
    const label = when.toLocaleDateString('en-US', { weekday: 'short' });
    const index = labels.indexOf(label);
    if (index >= 0) counts[index] += 1;
  });

  const ctx = document.getElementById('progress-chart');
  if (!ctx) return;

  if (state.chart) state.chart.destroy();

  state.chart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Completed habits',
          data: counts,
          backgroundColor: '#ffb4a2',
          borderRadius: 12,
          borderSkipped: false,
        },
      ],
    },
    options: {
      responsive: true,
      scales: {
        y: {
          beginAtZero: true,
          ticks: { stepSize: 1 },
        },
      },
      plugins: {
        legend: { display: false },
      },
    },
  });
}

function refreshUI() {
  buildFilters();
  renderHabits();
  renderHistory();
  renderRecommendations();
  renderChart();
  updateSummary();
}

function addHabit(name, category) {
  if (!name) return;
  state.habits.push({ id: crypto.randomUUID(), name, category, completed: false, lastCompleted: null });
  saveHabits();
  refreshUI();
}

function toggleHabit(id) {
  state.habits = state.habits.map((habit) => {
    if (habit.id !== id) return habit;
    const completed = !habit.completed;
    if (completed) {
      state.history.push({
        id: habit.id,
        name: habit.name,
        category: habit.category,
        timestamp: new Date().toISOString(),
      });
    }
    return { ...habit, completed, lastCompleted: completed ? new Date().toISOString() : null };
  });
  saveHabits();
  refreshUI();
}

function resetCompletions() {
  state.habits = state.habits.map((habit) => ({ ...habit, completed: false, lastCompleted: null }));
  saveHabits();
  refreshUI();
}

function exportData() {
  const data = JSON.stringify({ user: state.user, habits: state.habits, history: state.history }, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${state.user || 'habitflow'}-data.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function importData(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (Array.isArray(parsed.habits) && Array.isArray(parsed.history)) {
        state.habits = parsed.habits;
        state.history = parsed.history;
        saveHabits();
        refreshUI();
      }
    } catch (error) {
      console.warn('Invalid import file', error);
    }
  };
  reader.readAsText(file);
}

function showLogin() {
  elements.loginPanel.classList.remove('hidden');
  elements.appPanel.classList.add('hidden');
  elements.habitSection.classList.add('hidden');
  elements.historySection.classList.add('hidden');
  elements.authButton.textContent = 'Login';
  document.querySelector('.user-label').textContent = 'Guest';
}

function showApp() {
  elements.loginPanel.classList.add('hidden');
  elements.appPanel.classList.remove('hidden');
  elements.habitSection.classList.remove('hidden');
  elements.historySection.classList.remove('hidden');
  elements.authButton.textContent = 'Logout';
  document.querySelector('.user-label').textContent = state.user;
}

function handleAuth() {
  if (state.user) {
    clearUser();
    showLogin();
  } else {
    elements.loginPanel.classList.toggle('hidden');
  }
}

function wireEvents() {
  elements.authButton.addEventListener('click', handleAuth);
  elements.loginForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = elements.usernameInput.value.trim();
    if (!name) return;
    saveUser(name);
    loadHabits();
    showApp();
    refreshUI();
    elements.usernameInput.value = '';
  });
  elements.habitForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = elements.habitName.value.trim();
    const category = elements.habitCategory.value;
    if (!name) return;
    addHabit(name, category);
    elements.habitName.value = '';
    elements.habitName.focus();
  });
  elements.resetButton.addEventListener('click', resetCompletions);
  elements.exportButton.addEventListener('click', exportData);
  elements.importButton.addEventListener('click', () => elements.importFile.click());
  elements.importFile.addEventListener('change', (event) => {
    const file = event.target.files[0];
    if (file) {
      importData(file);
      elements.importFile.value = '';
    }
  });
}

function init() {
  loadUser();
  wireEvents();
  if (state.user) {
    loadHabits();
    showApp();
    refreshUI();
  } else {
    showLogin();
  }
}

init();
