/* THÔNG TIN CHI TIẾT — quản lý chuyển tab, lọc FAQ và gửi câu hỏi đồng bộ với trang Tôi.
 * Lưu dữ liệu vào khóa 'ngheNhanViet.savedQuestions' để đồng bộ trực tiếp với bảng điều khiển Quản lý.
 */
document.addEventListener('DOMContentLoaded', () => {
  'use strict';

  const normalize = value => String(value ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd').toLowerCase().trim();

  // 0. Điều hướng tab & hỗ trợ mở trực tiếp qua ?tab= hoặc #hash.
  const tabButtons = [...document.querySelectorAll('[data-info-tab]')];
  const tabPanels = [...document.querySelectorAll('[data-info-panel]')];
  const validTabs = new Set(tabButtons.map(btn => btn.dataset.infoTab));

  function activateTab(tabName) {
    if (!validTabs.has(tabName)) return;
    tabButtons.forEach(btn => {
      const active = btn.dataset.infoTab === tabName;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    tabPanels.forEach(panel => {
      const active = panel.dataset.infoPanel === tabName;
      panel.classList.toggle('is-active', active);
      panel.hidden = !active;
    });
  }

  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => activateTab(btn.dataset.infoTab));
  });

  document.querySelectorAll('[data-switch-info-tab]').forEach(trigger => {
    trigger.addEventListener('click', () => {
      const target = trigger.getAttribute('data-switch-info-tab');
      activateTab(target);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  const params = new URLSearchParams(window.location.search);
  const initialTab = params.get('tab') || window.location.hash.replace(/^#/, '');
  if (validTabs.has(initialTab)) activateTab(initialTab);

  // 1. Tìm kiếm, lọc và mở/thu gọn câu hỏi thường gặp.
  const search = document.getElementById('faq-search');
  const topic = document.getElementById('faq-filter');
  const items = [...document.querySelectorAll('#faq-list .faq-item')];
  const count = document.getElementById('faq-count');
  const empty = document.getElementById('faq-empty');
  const toggleAllBtn = document.getElementById('faq-toggle-all');
  let allowMultiOpen = false;

  function updateToggleAllLabel() {
    if (!toggleAllBtn) return;
    const visibleItems = items.filter(item => !item.hidden);
    const allOpen = visibleItems.length > 0 && visibleItems.every(item => item.open);
    toggleAllBtn.textContent = allOpen ? 'Thu gọn tất cả' : 'Mở tất cả';
    toggleAllBtn.hidden = visibleItems.length === 0;
  }

  function filterFaqs() {
    const keyword = normalize(search?.value);
    const category = topic?.value || 'all';
    let visible = 0;

    items.forEach(item => {
      const matchesTopic = category === 'all' || item.dataset.topic === category;
      const matchesText = !keyword || normalize(item.textContent).includes(keyword);
      const match = matchesTopic && matchesText;
      item.hidden = !match;
      if (!match) item.open = false;
      if (match) visible++;
    });

    if (count) count.textContent = `${visible} / ${items.length} câu trả lời`;
    if (empty) empty.hidden = visible !== 0;
    updateToggleAllLabel();
  }

  search?.addEventListener('input', filterFaqs);
  search?.addEventListener('search', filterFaqs);
  topic?.addEventListener('change', filterFaqs);

  items.forEach(item => item.addEventListener('toggle', () => {
    if (!allowMultiOpen && item.open) {
      items.forEach(other => { if (other !== item) other.open = false; });
    }
    updateToggleAllLabel();
  }));

  toggleAllBtn?.addEventListener('click', () => {
    const visibleItems = items.filter(item => !item.hidden);
    const shouldOpen = !visibleItems.every(item => item.open);
    allowMultiOpen = true;
    visibleItems.forEach(item => { item.open = shouldOpen; });
    allowMultiOpen = false;
    updateToggleAllLabel();
  });

  filterFaqs();

  // 2. Form gửi câu hỏi — đồng bộ khóa 'ngheNhanViet.savedQuestions' với trang Tôi (Quản lý).
  const STORAGE_KEY = 'ngheNhanViet.savedQuestions';
  const LEGACY_KEY = 'nepVietDemoQuestions';
  const form = document.getElementById('question-form');
  const topicSelect = document.getElementById('question-topic');
  const senderInput = document.getElementById('question-sender');
  const textarea = document.getElementById('question-text');
  const counter = document.getElementById('question-length');
  const status = document.getElementById('question-status');
  const box = document.getElementById('saved-questions');
  const list = document.getElementById('saved-question-list');
  const savedCount = document.getElementById('saved-count');
  const allowedTopics = ['Nghệ nhân', 'Sản phẩm & Nghề', 'Câu chuyện văn hóa', 'Trải nghiệm', 'Sử dụng website', 'Khác'];

  function formatDateTime(dateInput) {
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (Number.isNaN(d.getTime())) return String(dateInput || 'Vừa gửi');
    const pad = n => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function migrateLegacyQuestions() {
    try {
      const legacyRaw = localStorage.getItem(LEGACY_KEY);
      if (!legacyRaw) return;
      const legacy = JSON.parse(legacyRaw);
      if (!Array.isArray(legacy) || !legacy.length) return;
      const currentRaw = localStorage.getItem(STORAGE_KEY);
      const current = currentRaw ? JSON.parse(currentRaw) : [];
      const merged = Array.isArray(current) ? [...current] : [];
      const seenIds = new Set(merged.map(q => q && q.id).filter(Boolean));
      legacy.forEach(item => {
        if (item && typeof item.question === 'string' && !seenIds.has(item.id)) {
          merged.push({
            id: item.id || `${Date.now()}-${Math.random().toString(36).slice(2)}`,
            topic: allowedTopics.includes(item.topic) ? item.topic : 'Khác',
            sender: item.sender || 'Du khách',
            question: item.question,
            createdAt: formatDateTime(item.createdAt)
          });
        }
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(merged.slice(0, 30)));
      localStorage.removeItem(LEGACY_KEY);
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
  }

  migrateLegacyQuestions();

  const safeRead = () => {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      if (!Array.isArray(data)) return [];
      return data
        .filter(item => item && typeof (item.question || item.text) === 'string')
        .map((item, idx) => ({
          id: typeof item.id === 'string' ? item.id : `q-${idx}-${String(item.question || item.text).slice(0, 12)}`,
          topic: allowedTopics.includes(item.topic) ? item.topic : 'Khác',
          sender: typeof item.sender === 'string' && item.sender.trim() ? item.sender.trim() : 'Du khách',
          question: String(item.question || item.text),
          createdAt: item.createdAt ? (/\d{4}-\d{2}-\d{2}T/.test(item.createdAt) ? formatDateTime(item.createdAt) : String(item.createdAt)) : 'Mới gửi'
        }))
        .slice(0, 30);
    } catch {
      return [];
    }
  };

  function updateCounter() {
    if (counter && textarea) counter.textContent = `${textarea.value.length}/500`;
  }

  function renderSaved() {
    if (!list || !box) return;
    const questions = safeRead();
    box.hidden = questions.length === 0;
    if (savedCount) savedCount.textContent = `${questions.length} câu hỏi`;
    list.replaceChildren();

    questions.forEach(item => {
      const li = document.createElement('li');
      const body = document.createElement('div');
      const meta = document.createElement('div');
      const label = document.createElement('span');
      const badge = document.createElement('span');
      const time = document.createElement('span');
      const p = document.createElement('p');
      const del = document.createElement('button');

      meta.className = 'saved-meta-line';
      label.className = 'saved-topic';
      label.textContent = item.topic;
      badge.className = 'saved-status-pill';
      badge.textContent = 'Đã tiếp nhận';
      time.className = 'saved-time';
      time.textContent = `${item.sender} · ${item.createdAt}`;

      p.textContent = item.question;
      del.type = 'button';
      del.className = 'remove-question';
      del.textContent = 'Xóa';
      del.setAttribute('aria-label', `Xóa câu hỏi: ${item.question.slice(0, 55)}`);
      del.addEventListener('click', () => {
        try {
          const remaining = safeRead().filter(q => q.id !== item.id);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(remaining));
          if (status) {
            status.textContent = 'Đã xóa câu hỏi khỏi danh sách.';
            status.className = 'question-status';
          }
          renderSaved();
        } catch {
          if (status) {
            status.textContent = 'Không thể xóa dữ liệu trên trình duyệt hiện tại.';
            status.className = 'question-status is-error';
          }
        }
      });

      meta.append(label, badge, time);
      body.append(meta, p);
      li.append(body, del);
      list.append(li);
    });
  }

  // Gợi ý câu hỏi nhanh
  document.querySelectorAll('.quick-prompt-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const promptTopic = chip.getAttribute('data-prompt-topic');
      const promptText = chip.getAttribute('data-prompt-text');
      if (topicSelect && promptTopic && allowedTopics.includes(promptTopic)) {
        topicSelect.value = promptTopic;
      }
      if (textarea && promptText) {
        textarea.value = promptText;
        updateCounter();
        textarea.focus();
      }
    });
  });

  textarea?.addEventListener('input', updateCounter);
  updateCounter();
  renderSaved();

  form?.addEventListener('submit', event => {
    event.preventDefault();
    const question = textarea.value.trim();
    const topicValue = topicSelect?.value || 'Khác';
    const senderValue = senderInput?.value.trim() || 'Du khách';

    if (question.length < 10 || question.length > 500 || !allowedTopics.includes(topicValue)) {
      if (status) {
        status.textContent = 'Vui lòng nhập câu hỏi dài từ 10 đến 500 ký tự và chọn chủ đề phù hợp.';
        status.className = 'question-status is-error';
      }
      textarea.focus();
      return;
    }

    try {
      const questions = safeRead();
      const id = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      questions.unshift({
        id,
        topic: topicValue,
        sender: senderValue,
        question,
        createdAt: formatDateTime(new Date())
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(questions.slice(0, 30)));
      form.reset();
      updateCounter();
      renderSaved();
      if (status) {
        status.textContent = 'Đã gửi câu hỏi thành công và đồng bộ sang mục Quản lý hệ thống tại trang Tôi.';
        status.className = 'question-status is-success';
      }
    } catch {
      if (status) {
        status.textContent = 'Không thể lưu câu hỏi trên trình duyệt này. Vui lòng kiểm tra quyền lưu trữ của trình duyệt.';
        status.className = 'question-status is-error';
      }
    }
  });
});