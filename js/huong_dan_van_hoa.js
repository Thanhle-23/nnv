/* THÔNG TIN CHI TIẾT — quản lý chuyển tab, lọc FAQ và gửi câu hỏi đồng bộ với trang Tôi.
 * Phiên bản minh họa giao diện gửi câu hỏi (không lưu vào localStorage).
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

  // 2. Form gửi câu hỏi (chế độ minh họa giao diện — không lưu localStorage)
  const form = document.getElementById('question-form');
  const topicSelect = document.getElementById('question-topic');
  const textarea = document.getElementById('question-text');
  const counter = document.getElementById('question-length');
  const status = document.getElementById('question-status');
  const box = document.getElementById('saved-questions');
  const list = document.getElementById('saved-question-list');
  const allowedTopics = ['Nghệ nhân', 'Sản phẩm & Nghề', 'Câu chuyện văn hóa', 'Trải nghiệm', 'Sử dụng website', 'Khác'];

  if (box) box.hidden = true;
  if (list) list.replaceChildren();

  function updateCounter() {
    if (counter && textarea) counter.textContent = `${textarea.value.length}/500`;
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

  form?.addEventListener('submit', event => {
    event.preventDefault();
    const question = textarea.value.trim();
    const topicValue = topicSelect?.value || 'Khác';

    if (question.length < 10 || question.length > 500 || !allowedTopics.includes(topicValue)) {
      if (status) {
        status.textContent = 'Vui lòng nhập câu hỏi dài từ 10 đến 500 ký tự và chọn chủ đề phù hợp.';
        status.className = 'question-status is-error';
      }
      textarea.focus();
      return;
    }

    form.reset();
    updateCounter();
    if (status) {
      status.textContent = '';
      status.className = 'question-status';
    }
  });
});