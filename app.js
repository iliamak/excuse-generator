// === Категории отмазок ===
const categories = [
  { id: 'late-work',         emoji: '🏃', label: 'Опоздание на работу' },
  { id: 'no-homework',       emoji: '📚', label: 'Не сделал домашку' },
  { id: 'forgot-birthday',   emoji: '🎂', label: 'Забыл день рождения' },
  { id: 'missed-meeting',    emoji: '📅', label: 'Пропустил встречу' },
  { id: 'no-reply',          emoji: '📱', label: 'Не отвечал на сообщения' },
  { id: 'broke-diet',        emoji: '🍕', label: 'Нарушил диету' },
  { id: 'skipped-gym',       emoji: '💪', label: 'Не пошёл в зал' },
  { id: 'late-deadline',     emoji: '⏰', label: 'Сорвал дедлайн' },
  { id: 'forgot-anniversary', emoji: '💍', label: 'Забыл годовщину' },
  { id: 'messy-room',        emoji: '🧹', label: 'Не убрался дома' },
];

// === Текущая отмазка (для копирования/шаринга) ===
let currentExcuse = '';
let currentCategory = '';

// === DOM-элементы ===
const selectEl = document.getElementById('category-select');
const generateBtn = document.getElementById('generate-btn');
const loadingEl = document.getElementById('loading');
const errorEl = document.getElementById('error');
const errorTextEl = document.getElementById('error-text');
const resultEl = document.getElementById('result');
const excuseTextEl = document.getElementById('excuse-text');
const ratingBar = document.getElementById('rating-bar');
const ratingValue = document.getElementById('rating-value');
const copyBtn = document.getElementById('copy-btn');
const feedbackButtons = document.getElementById('feedback-buttons');
const feedbackThanks = document.getElementById('feedback-thanks');

// === Инициализация: заполняем дропдаун ===
function initCategories() {
  console.log('[инит] Заполняем дропдаун категориями, всего:', categories.length);
  categories.forEach(cat => {
    const option = document.createElement('option');
    option.value = cat.id;
    option.textContent = `${cat.emoji} ${cat.label}`;
    selectEl.appendChild(option);
  });
}

// === Генерация отмазки ===
async function generateExcuse() {
  const selectedId = selectEl.value;
  const category = categories.find(c => c.id === selectedId);

  if (!category) {
    console.error('[генерация] Категория не найдена:', selectedId);
    return;
  }

  console.log('[генерация] Старт, категория:', category.label);
  currentCategory = category.label;

  // UI: показываем loading
  generateBtn.disabled = true;
  loadingEl.classList.remove('hidden');
  resultEl.classList.add('hidden');
  errorEl.classList.add('hidden');

  // Сбрасываем блок оценки
  feedbackButtons.classList.remove('hidden');
  feedbackThanks.classList.add('hidden');

  try {
    console.log('[генерация] Отправляем запрос на /api/generate');
    const response = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'generate',
        categoryLabel: category.label,
      }),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || `Статус ${response.status}`);
    }

    const data = await response.json();
    console.log('[генерация] Отмазка получена, рейтинг:', data.rating);

    currentExcuse = data.excuse;
    showResult(data.excuse, data.rating);
  } catch (err) {
    console.error('[генерация] Ошибка:', err.message);
    showError(err.message);
  } finally {
    generateBtn.disabled = false;
    loadingEl.classList.add('hidden');
  }
}

// === Отображение результата ===
function showResult(excuse, rating) {
  console.log('[результат] Отображаем отмазку, длина текста:', excuse.length);

  excuseTextEl.textContent = excuse;

  // Рейтинг: ширина и цвет полоски
  const percent = (rating / 10) * 100;
  ratingBar.style.width = `${percent}%`;
  ratingBar.className = 'h-full rounded-full transition-all duration-700 ease-out';

  if (rating <= 3) {
    ratingBar.classList.add('rating-low');
  } else if (rating <= 6) {
    ratingBar.classList.add('rating-mid');
  } else {
    ratingBar.classList.add('rating-high');
  }

  ratingValue.textContent = `${rating}/10`;

  resultEl.classList.remove('hidden');
  errorEl.classList.add('hidden');
}

// === Показ ошибки ===
function showError(message) {
  console.error('[ошибка] Показываем пользователю:', message);
  errorTextEl.textContent = `Упс! ${message}`;
  errorEl.classList.remove('hidden');
  resultEl.classList.add('hidden');
}

// === Копирование ===
async function copyExcuse() {
  if (!currentExcuse) return;

  console.log('[копирование] Копируем отмазку в буфер');
  try {
    await navigator.clipboard.writeText(currentExcuse);
    copyBtn.textContent = '✅ Скопировано!';
    console.log('[копирование] Успешно');
    setTimeout(() => {
      copyBtn.textContent = '📋 Копировать';
    }, 2000);
  } catch (err) {
    console.error('[копирование] Ошибка:', err.message);
    // Fallback для HTTP
    fallbackCopy(currentExcuse);
  }
}

// === Fallback копирование ===
function fallbackCopy(text) {
  console.log('[копирование] Используем fallback через textarea');
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);
  copyBtn.textContent = '✅ Скопировано!';
  setTimeout(() => {
    copyBtn.textContent = '📋 Копировать';
  }, 2000);
}

// === Поделиться ===
async function shareExcuse() {
  if (!currentExcuse) return;

  console.log('[шаринг] Попытка поделиться');

  if (navigator.share) {
    try {
      await navigator.share({
        title: 'Генератор отмазок',
        text: currentExcuse,
      });
      console.log('[шаринг] Успешно через Web Share API');
    } catch (err) {
      // Пользователь отменил — это нормально
      if (err.name !== 'AbortError') {
        console.error('[шаринг] Ошибка:', err.message);
      }
    }
  } else {
    console.log('[шаринг] Web Share API недоступен, копируем в буфер');
    await copyExcuse();
  }
}

// === Оценка отмазки ===
async function sendFeedback(liked) {
  console.log('[оценка] Пользователь оценил:', liked ? '👍' : '👎');

  feedbackButtons.classList.add('hidden');
  feedbackThanks.classList.remove('hidden');

  try {
    await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'feedback',
        categoryLabel: currentCategory,
        excuseText: currentExcuse,
        liked: liked,
      }),
    });
    console.log('[оценка] Фидбек отправлен на сервер');
  } catch (err) {
    console.error('[оценка] Ошибка отправки фидбека:', err.message);
  }
}

// === Запуск ===
console.log('[инит] Генератор отмазок загружен');
initCategories();
