/* =========================================================
   TOI-DK.JS — TRANG DU KHÁCH, XÁC THỰC 3 VAI TRÒ & HÀM DÙNG CHUNG
   (Chỉ tải trên trang pages/toi.html)
========================================================= */

/* =========================================================
   QUẢN LÝ TRANG NGƯỜI DÙNG DU KHÁCH (TABS + HỒ SƠ + BỘ SƯU TẬP + LỊCH SỬ + ĐÁNH GIÁ + CÀI ĐẶT + HỖ TRỢ)
========================================================= */
(() => {
  'use strict';

  const PROFILE_KEY = 'ngheNhanViet.userProfile';
  const SETTINGS_KEY = 'ngheNhanViet.userSettings';
  const FAV_ARTISTS_KEY = 'ngheNhanViet.favoriteArtists';
  const FAV_PRODUCTS_KEY = 'ngheNhanViet.favoriteProducts';
  const FAV_EXPS_KEY = 'ngheNhanViet.favoriteExperiences';
  const ORDER_KEY = 'ngheNhanViet.productOrders';
  const BOOKING_KEY = 'ngheNhanViet.experienceBookings';
  const REPLY_KEY = 'ngheNhanViet.artisanReviewReplies';
  const MODERATION_KEY = 'ngheNhanViet.reviewModeration';
  const QUESTIONS_KEY = 'ngheNhanViet.savedQuestions';
  const EXPLORED_KEY = 'ngheNhanViet.exploredHeritage';
  const MEMORIES_KEY = 'ngheNhanViet.touristMemories';

  function readJson(key, fallback) {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || 'null');
      return parsed ?? fallback;
    } catch {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.warn('Không lưu được dữ liệu:', error);
    }
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function normalizeText(value) {
    return String(value ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/gi, 'd')
      .toLowerCase()
      .trim();
  }

  function formatDateTime(dateInput) {
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (Number.isNaN(d.getTime())) return String(dateInput || 'Vừa gửi');
    const pad = n => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function readProfile() {
    const parsed = readJson(PROFILE_KEY, {});
    return parsed && typeof parsed === 'object' ? parsed : {};
  }

  function saveProfile(profileData) {
    writeJson(PROFILE_KEY, profileData);
  }

  function collectUserReviews() {
    const data = window.NgheNhanVietData || {};
    const products = Array.isArray(data.products) ? data.products : [];
    const experiences = Array.isArray(data.experiences) ? data.experiences : [];
    const artists = Array.isArray(data.artists) ? data.artists : [];
    const replies = readJson(REPLY_KEY, {});
    const moderation = readJson(MODERATION_KEY, {});
    const collected = [];

    products.forEach(prod => {
      const list = readJson(`ngheNhanViet.reviews.prod.${prod.id}`, []);
      if (!Array.isArray(list)) return;
      const artist = artists.find(a => Number(a.id) === Number(prod.artistId));
      list.forEach((rev, idx) => {
        const key = `up-${prod.id}-${idx}`;
        if (moderation[key]?.deleted) return;
        collected.push({
          key,
          kind: 'Sản phẩm thủ công',
          title: prod.name,
          url: `./chi-tiet-san-pham.html?id=${prod.id}#reviews`,
          artistName: artist ? artist.name : '',
          name: rev.name || 'Du khách',
          score: Number(rev.score || 9).toFixed(1).replace('.', ','),
          comment: rev.comment || '',
          reply: replies[key] || ''
        });
      });
    });

    experiences.forEach(exp => {
      const list = readJson(`ngheNhanViet.reviews.exp.${exp.id}`, []);
      if (!Array.isArray(list)) return;
      const artist = artists.find(a => Number(a.id) === Number(exp.artistId));
      list.forEach((rev, idx) => {
        const key = `ue-${exp.id}-${idx}`;
        if (moderation[key]?.deleted) return;
        collected.push({
          key,
          kind: 'Trải nghiệm làng nghề',
          title: exp.shortTitle || exp.title,
          url: `./chi-tiet-trai-nghiem.html?id=${exp.id}#reviews`,
          artistName: artist ? artist.name : '',
          name: rev.name || 'Du khách',
          score: Number(rev.score || 9).toFixed(1).replace('.', ','),
          comment: rev.comment || '',
          reply: replies[key] || ''
        });
      });
    });

    return collected;
  }

  function setupMeDashboard() {
    const tabButtons = Array.from(document.querySelectorAll('[data-me-tab]'));
    const tabPanels = Array.from(document.querySelectorAll('[data-me-panel]'));
    if (!tabButtons.length || !tabPanels.length) return;

    function activateTab(tabName) {
      tabButtons.forEach(btn => {
        const isCurrent = btn.dataset.meTab === tabName;
        btn.classList.toggle('is-active', isCurrent);
        btn.setAttribute('aria-selected', String(isCurrent));
      });

      tabPanels.forEach(panel => {
        const isCurrent = panel.dataset.mePanel === tabName;
        panel.hidden = !isCurrent;
        panel.classList.toggle('is-active', isCurrent);
      });
    }

    tabButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        activateTab(btn.dataset.meTab);
      });
    });

    document.querySelectorAll('[data-jump-me-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        activateTab(btn.dataset.jumpMeTab);
      });
    });

    // Hỗ trợ mở nhanh tab qua URL ?tab=history|collection|reviews|settings|support
    const urlTab = new URLSearchParams(window.location.search).get('tab');
    if (urlTab && tabButtons.some(b => b.dataset.meTab === urlTab)) {
      activateTab(urlTab);
    }

    /* -------------------------------------------------------
       1. HỒ SƠ & POPUP CHỈNH SỬA
    ------------------------------------------------------- */
    const fields = ['name', 'phone', 'address', 'email'];
    const avatarImg = document.getElementById('profile-avatar-img');
    const avatarPlaceholder = document.getElementById('profile-avatar-placeholder');
    const avatarInput = document.getElementById('profile-avatar-input');
    const avatarChangeBtn = document.getElementById('profile-avatar-change');
    const avatarRemoveBtn = document.getElementById('profile-avatar-remove');
    const saveAllBtn = document.getElementById('profile-save-all-btn');
    const saveStatus = document.getElementById('profile-save-status');

    const editModal = document.getElementById('profile-edit-modal');
    const editForm = document.getElementById('profile-edit-form');
    const modalTitle = document.getElementById('profile-modal-title');
    const modalLabel = document.getElementById('profile-modal-label');
    const modalInput = document.getElementById('profile-modal-input');

    let currentProfile = readProfile();
    let activeFieldKey = '';

    function showSaveNotice(msg) {
      if (!saveStatus) return;
      saveStatus.textContent = msg;
      clearTimeout(showSaveNotice._timer);
      showSaveNotice._timer = setTimeout(() => {
        saveStatus.textContent = '';
      }, 3000);
    }

    function renderProfileUI() {
      fields.forEach(key => {
        const el = document.getElementById(`profile-val-${key}`);
        if (!el) return;
        const val = String(currentProfile[key] || '').trim();
        el.textContent = val;
        el.classList.toggle('is-empty', !val);
      });

      const hasAvatar = Boolean(currentProfile.avatar);
      if (avatarImg) {
        avatarImg.src = hasAvatar ? currentProfile.avatar : '';
        avatarImg.hidden = !hasAvatar;
      }
      if (avatarPlaceholder) {
        avatarPlaceholder.hidden = hasAvatar;
      }
      const heroAvatarImg = document.getElementById('hero-avatar-img');
      const heroAvatarPlaceholder = document.getElementById('hero-avatar-placeholder');
      if (heroAvatarImg) {
        heroAvatarImg.src = hasAvatar ? currentProfile.avatar : '';
        heroAvatarImg.hidden = !hasAvatar;
      }
      if (heroAvatarPlaceholder) {
        heroAvatarPlaceholder.hidden = hasAvatar;
      }
    }

    avatarChangeBtn?.addEventListener('click', () => {
      avatarInput?.click();
    });

    avatarInput?.addEventListener('change', () => {
      const file = avatarInput.files && avatarInput.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = () => {
        currentProfile.avatar = String(reader.result || '');
        saveProfile(currentProfile);
        renderProfileUI();
        showSaveNotice('Đã cập nhật ảnh hồ sơ.');
      };
      reader.readAsDataURL(file);
      avatarInput.value = '';
    });

    avatarRemoveBtn?.addEventListener('click', () => {
      delete currentProfile.avatar;
      saveProfile(currentProfile);
      renderProfileUI();
      showSaveNotice('Đã xóa ảnh hồ sơ.');
    });

    function openProfileEditModal(button) {
      if (!editModal || !modalInput) return;

      activeFieldKey = button.dataset.profileEdit || '';
      const titleText = button.dataset.profileTitle || 'Chỉnh sửa thông tin';
      const labelText = button.dataset.profileLabel || 'Thông tin';
      const placeholderText = button.dataset.profilePlaceholder || '';

      if (modalTitle) modalTitle.textContent = titleText;
      if (modalLabel) modalLabel.textContent = labelText;

      modalInput.type = activeFieldKey === 'email' ? 'email' : 'text';
      modalInput.placeholder = placeholderText;
      modalInput.value = String(currentProfile[activeFieldKey] || '');

      editModal.hidden = false;
      editModal.setAttribute('aria-hidden', 'false');
      document.body.classList.add('profile-modal-open');

      requestAnimationFrame(() => {
        modalInput.focus();
        modalInput.select();
      });
    }

    function closeProfileEditModal() {
      if (!editModal) return;
      editModal.hidden = true;
      editModal.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('profile-modal-open');
      activeFieldKey = '';
    }

    document.querySelectorAll('[data-profile-edit]').forEach(button => {
      button.addEventListener('click', () => openProfileEditModal(button));
    });

    editModal?.querySelectorAll('[data-profile-modal-close]').forEach(btn => {
      btn.addEventListener('click', closeProfileEditModal);
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && editModal && !editModal.hidden) {
        closeProfileEditModal();
      }
    });

    editForm?.addEventListener('submit', event => {
      event.preventDefault();
      if (!activeFieldKey || !modalInput) return;

      currentProfile[activeFieldKey] = modalInput.value.trim();
      saveProfile(currentProfile);
      renderProfileUI();
      closeProfileEditModal();
      showSaveNotice('Đã lưu thay đổi thông tin.');
    });

    saveAllBtn?.addEventListener('click', () => {
      saveProfile(currentProfile);
      showSaveNotice('Đã lưu hồ sơ của bạn.');
    });

    /* -------------------------------------------------------
       2. THỐNG KÊ TỔNG QUAN & SỐ ĐẾM SIDEBAR / BỘ SƯU TẬP
    ------------------------------------------------------- */
    function updateTouristStats() {
      const favArtists = readJson(FAV_ARTISTS_KEY, []);
      const favProducts = readJson(FAV_PRODUCTS_KEY, []);
      const favExps = readJson(FAV_EXPS_KEY, []);
      const orders = readJson(ORDER_KEY, []);
      const bookings = readJson(BOOKING_KEY, []);
      const reviews = collectUserReviews();

      const totalFavs = favArtists.length + favProducts.length + favExps.length;
      const totalHistory = orders.length + bookings.length;
      const repliedCount = reviews.filter(r => r.reply).length;

      const setText = (id, text) => {
        const el = document.getElementById(id);
        if (el) el.textContent = String(text);
      };
      const setBadge = (id, count) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.textContent = String(count);
        el.hidden = count === 0;
      };

      const pad2 = n => String(n).padStart(2, '0');
      setText('tourist-stat-bookings', pad2(bookings.length));
      setText('tourist-stat-orders', pad2(orders.length));
      setText('tourist-stat-favorites', pad2(totalFavs));
      setText('tourist-stat-reviews', pad2(reviews.length));
      setText('tourist-stat-reviews-sub', `${repliedCount} phản hồi từ nghệ nhân`);

      setBadge('nav-count-collection', totalFavs);
      setBadge('nav-count-history', totalHistory);
      setBadge('nav-count-reviews', reviews.length);

      setText('fav-artists-count', favArtists.length);
      setText('fav-products-count', favProducts.length);
      setText('fav-experiences-count', favExps.length);
      setText('history-orders-count', orders.length);
      setText('history-bookings-count', bookings.length);
    }

    /* -------------------------------------------------------
       3. CHIA SẺ DANH SÁCH YÊU THÍCH
    ------------------------------------------------------- */
    const copyWishlistBtn = document.getElementById('btn-copy-wishlist');
    const wishlistCopyMsg = document.getElementById('wishlist-copy-msg');

    copyWishlistBtn?.addEventListener('click', async () => {
      const data = window.NgheNhanVietData || {};
      const favArtists = readJson(FAV_ARTISTS_KEY, [])
        .map(id => (data.artists || []).find(a => Number(a.id) === Number(id)))
        .filter(Boolean);
      const favProducts = readJson(FAV_PRODUCTS_KEY, [])
        .map(id => (data.products || []).find(p => Number(p.id) === Number(id)))
        .filter(Boolean);
      const favExps = readJson(FAV_EXPS_KEY, [])
        .map(id => (data.experiences || []).find(e => Number(e.id) === Number(id)))
        .filter(Boolean);

      if (!favArtists.length && !favProducts.length && !favExps.length) {
        if (wishlistCopyMsg) wishlistCopyMsg.textContent = 'Bộ sưu tập đang trống.';
        setTimeout(() => { if (wishlistCopyMsg) wishlistCopyMsg.textContent = ''; }, 2500);
        return;
      }

      const lines = ['BỘ SƯU TẬP YÊU THÍCH — NGHỆ NHÂN VIỆT'];
      if (favArtists.length) {
        lines.push('', 'Nghệ nhân:');
        favArtists.forEach(a => lines.push(`- ${a.name} (${a.craft} · ${a.province})`));
      }
      if (favProducts.length) {
        lines.push('', 'Sản phẩm thủ công:');
        favProducts.forEach(p => lines.push(`- ${p.name} (${p.price || p.craft})`));
      }
      if (favExps.length) {
        lines.push('', 'Trải nghiệm làng nghề:');
        favExps.forEach(e => lines.push(`- ${e.shortTitle || e.title} (${e.place})`));
      }

      try {
        await navigator.clipboard.writeText(lines.join('\n'));
        if (wishlistCopyMsg) wishlistCopyMsg.textContent = 'Đã sao chép danh sách!';
      } catch {
        if (wishlistCopyMsg) wishlistCopyMsg.textContent = 'Trình duyệt không hỗ trợ sao chép tự động.';
      }
      setTimeout(() => { if (wishlistCopyMsg) wishlistCopyMsg.textContent = ''; }, 3000);
    });

    /* -------------------------------------------------------
       4. NÂNG CẤP & LỌC THẺ TRONG LỊCH SỬ ĐĂNG KÝ
    ------------------------------------------------------- */
    const historyFilterBtns = Array.from(document.querySelectorAll('[data-history-filter]'));
    const historySearchInput = document.getElementById('tourist-history-search');
    const historyFilterEmpty = document.getElementById('history-filter-empty');
    let activeHistoryFilter = 'all';

    const myOrdersEl = document.getElementById('my-orders');
    const myBookingsEl = document.getElementById('my-bookings');

    function enhanceAndFilterHistory() {
      const orders = readJson(ORDER_KEY, []);
      const bookings = readJson(BOOKING_KEY, []);

      // Áp dụng bộ lọc trạng thái & tìm kiếm (dùng data-search-text để tìm đủ mọi trường dù thẻ gọn)
      const keyword = normalizeText(historySearchInput?.value);
      const isFiltering = activeHistoryFilter !== 'all' || Boolean(keyword);
      let visibleOrders = 0;
      let visibleBookings = 0;

      [
        { container: myOrdersEl, counter: v => { visibleOrders = v; } },
        { container: myBookingsEl, counter: v => { visibleBookings = v; } }
      ].forEach(({ container, counter }) => {
        if (!container) return;
        let count = 0;
        container.querySelectorAll('.me-card').forEach(card => {
          const matchStatus = activeHistoryFilter === 'all' || card.dataset.histStatus === activeHistoryFilter;
          const haystack = normalizeText((card.dataset.searchText || '') + ' ' + card.textContent);
          const matchText = !keyword || haystack.includes(keyword);
          const show = matchStatus && matchText;
          card.hidden = !show;
          if (show) count += 1;
        });
        counter(count);
      });

      const totalRaw = orders.length + bookings.length;
      if (historyFilterEmpty) {
        historyFilterEmpty.hidden = !(isFiltering && totalRaw > 0 && (visibleOrders + visibleBookings === 0));
      }

      // Nếu modal chi tiết đang mở, đồng bộ lại nội dung mới nhất
      if (activeHistoryModalState && historyModal && !historyModal.hidden) {
        renderHistoryDetailModal(activeHistoryModalState.type, activeHistoryModalState.id);
      }
    }

    const historyModal = document.getElementById('history-detail-modal');
    const historyModalBody = document.getElementById('history-detail-body');
    let activeHistoryModalState = null;

    function cornerSvg(posClass) {
      return `
        <svg class="ticket-corner ${posClass}" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M2 22V4a2 2 0 0 1 2-2h18" fill="none" stroke="currentColor" stroke-width="1.6"/>
          <path d="M6 18V7.5A1.5 1.5 0 0 1 7.5 6H18" fill="none" stroke="currentColor" stroke-width="1.1"/>
          <circle cx="9.5" cy="9.5" r="1.4" fill="currentColor"/>
        </svg>
      `;
    }

    function heritageEmblemSvg() {
      return `
        <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
          <rect x="4" y="4" width="56" height="56" rx="6" fill="none" stroke="currentColor" stroke-width="1.6"/>
          <rect x="9" y="9" width="46" height="46" rx="4" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="3 2"/>
          <path d="M32 14 48 32 32 50 16 32 32 14Z" fill="none" stroke="#a12228" stroke-width="1.6"/>
          <circle cx="32" cy="32" r="7" fill="none" stroke="#b57c3a" stroke-width="1.5"/>
          <circle cx="32" cy="32" r="2.5" fill="#a12228"/>
          <path d="M32 18v5M32 41v5M18 32h5M41 32h5" stroke="#b57c3a" stroke-width="1.2" stroke-linecap="round"/>
        </svg>
      `;
    }

    function buildBarcodeMarkup(seed) {
      const str = String(seed || 'NNV00001');
      const widths = [2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 2, 3, 1, 2, 1, 2, 1];
      return widths
        .map((w, i) => {
          const code = str.charCodeAt(i % str.length) || 65;
          const barW = ((code + w) % 3) + 1;
          return `<i style="width:${barW}px"></i>`;
        })
        .join('');
    }

    function formatDisplayDate(raw) {
      if (!raw) return 'Trao đổi với nghệ nhân';
      const parts = String(raw).split('-');
      if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
      return String(raw);
    }

    function openHistoryDetailModal(type, id) {
      if (!historyModal || !historyModalBody) return;
      activeHistoryModalState = { type, id: String(id) };
      const ok = renderHistoryDetailModal(type, String(id));
      if (!ok) {
        activeHistoryModalState = null;
        return;
      }
      historyModal.hidden = false;
      historyModal.setAttribute('aria-hidden', 'false');
      document.body.classList.add('heritage-modal-open');
    }

    function closeHistoryDetailModal() {
      if (!historyModal) return;
      historyModal.hidden = true;
      historyModal.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('heritage-modal-open');
      activeHistoryModalState = null;
    }

    function renderExchangeSection(type, id, record) {
      const hasArtisan = Boolean(record.artisanNote);
      const replies = Array.isArray(record.customerReplies) ? record.customerReplies : [];
      const placeholder = type === 'booking'
        ? 'Nhắn thêm về giờ đến, số người, lưu ý đoàn...'
        : 'Nhắn thêm về kích thước, mẫu mã, hẹn giờ gọi...';

      return `
        <div class="heritage-exchange-panel">
          <div class="heritage-exchange-head">
            <h3>Trao đổi trực tiếp với nghệ nhân</h3>
            <span>${hasArtisan ? 'Nghệ nhân đã phản hồi' : 'Chưa thanh toán · Trao đổi hai chiều'}</span>
          </div>

          ${
            !hasArtisan && replies.length === 0
              ? '<p class="heritage-exchange-empty">Yêu cầu đã được gửi tới xưởng nghệ nhân. Bạn có thể nhắn thêm ghi chú hoặc chờ nghệ nhân xác nhận tại đây.</p>'
              : ''
          }

          ${
            hasArtisan
              ? `<div class="heritage-reply-bubble is-artisan">
                  <strong>Phản hồi từ nghệ nhân${record.artisanReplyAt ? ` · ${escapeHtml(record.artisanReplyAt)}` : ''}</strong>
                  ${escapeHtml(record.artisanNote)}
                </div>`
              : ''
          }

          ${
            replies.length
              ? replies.map(r => `
                  <div class="heritage-reply-bubble is-tourist">
                    <strong>Bạn đã nhắn thêm${r.time ? ` · ${escapeHtml(r.time)}` : ''}</strong>
                    ${escapeHtml(r.text)}
                  </div>
                `).join('')
              : ''
          }

          <form class="heritage-modal-reply-form" data-modal-reply-type="${type}" data-modal-reply-id="${escapeHtml(id)}">
            <input type="text" name="replyText" placeholder="${placeholder}" required>
            <button type="submit" class="button button-dark">Gửi tin nhắn</button>
          </form>
        </div>
      `;
    }

    function renderHistoryDetailModal(type, id) {
      if (!historyModalBody) return false;
      const data = window.NgheNhanVietData || window.NepVietData || {};

      if (type === 'booking') {
        const bookings = readJson(BOOKING_KEY, []);
        const booking = bookings.find(item => String(item.bookingId) === String(id));
        if (!booking) {
          closeHistoryDetailModal();
          return false;
        }
        const isApproved = booking.status === 'approved';
        const shortCode = `#TN-${String(booking.bookingId).slice(-5).toUpperCase()}`;
        const exp = (data.experiences || []).find(e => Number(e.id) === Number(booking.experienceId));
        const priceText = exp?.price || window.ToiApp?.DEFAULT_EXP_PRICES?.[booking.experienceId] || 'Trao đổi trực tiếp tại xưởng';
        const detailUrl = `./chi-tiet-trai-nghiem.html?id=${booking.experienceId}`;

        historyModalBody.innerHTML = `
          <div class="heritage-ticket">
            ${cornerSvg('tl')}${cornerSvg('tr')}${cornerSvg('bl')}${cornerSvg('br')}

            <div class="ticket-main">
              <div class="ticket-brand-row">
                <span class="ticket-brand-eyebrow">Nghệ nhân Việt · Vé Trải Nghiệm Làng Nghề</span>
                <span class="ticket-nonpay-tag">Đặt lịch trực tiếp · Không thanh toán online</span>
              </div>

              <div class="ticket-hero-row">
                <img class="ticket-thumb" src="${escapeHtml(booking.image)}" alt="${escapeHtml(booking.shortTitle || booking.title)}">
                <div class="ticket-title-wrap">
                  <h2 id="history-modal-title">${escapeHtml(booking.title || booking.shortTitle)}</h2>
                  <p class="ticket-place-line">${escapeHtml(booking.place || 'Làng nghề truyền thống')}${booking.artistName ? ` · Nghệ nhân ${escapeHtml(booking.artistName)}` : ''}</p>
                </div>
              </div>

              <div class="ticket-info-grid">
                <div class="ticket-field">
                  <span>Ngày hẹn tham gia</span>
                  <strong>${escapeHtml(formatDisplayDate(booking.date))}</strong>
                </div>
                <div class="ticket-field">
                  <span>Khung giờ dự kiến</span>
                  <strong>${escapeHtml(booking.timeSlot || 'Trao đổi với nghệ nhân')}</strong>
                </div>
                <div class="ticket-field">
                  <span>Số lượng khách</span>
                  <strong>${escapeHtml(booking.people)} khách</strong>
                </div>
                <div class="ticket-field">
                  <span>Hình thức tham gia</span>
                  <strong>${escapeHtml(booking.visitType || 'Tham quan & trải nghiệm nghề')}</strong>
                </div>
                <div class="ticket-field">
                  <span>Người đăng ký</span>
                  <strong>${escapeHtml(booking.customerName || 'Du khách')}</strong>
                </div>
                <div class="ticket-field">
                  <span>Liên hệ &amp; Kênh ưu tiên</span>
                  <strong>${escapeHtml([booking.phone, booking.contactChannel].filter(Boolean).join(' · ') || 'Đang cập nhật')}</strong>
                </div>
                ${
                  booking.email
                    ? `<div class="ticket-field">
                        <span>Email nhận xác nhận</span>
                        <strong>${escapeHtml(booking.email)}</strong>
                      </div>`
                    : ''
                }
                <div class="ticket-field ${booking.email ? '' : 'is-full'}">
                  <span>Chi phí tham khảo tại xưởng</span>
                  <strong class="is-price">${escapeHtml(priceText)}</strong>
                </div>
              </div>

              ${
                booking.note
                  ? `<div class="ticket-note-box"><strong>Ghi chú gửi nghệ nhân:</strong> ${escapeHtml(booking.note)}</div>`
                  : ''
              }

              <div class="heritage-seal ${isApproved ? 'is-approved' : ''}" aria-label="Trạng thái vé">
                <strong>${isApproved ? 'Đã xác nhận' : 'Chờ xác nhận'}</strong>
                <span>${isApproved ? 'Lịch đón khách' : 'Xưởng nghệ nhân'}</span>
              </div>
            </div>

            <aside class="ticket-stub" aria-label="Cuống vé trải nghiệm">
              <span class="ticket-stub-kicker">Cuống vé làng nghề</span>
              <span class="ticket-stub-code">${escapeHtml(shortCode)}</span>
              <div class="ticket-stub-meta">
                <strong>${escapeHtml(formatDisplayDate(booking.date))}</strong>
                <span>${escapeHtml(booking.people)} khách · ${isApproved ? 'Đã duyệt' : 'Chờ duyệt'}</span>
              </div>
              <div class="ticket-stub-emblem">
                ${heritageEmblemSvg()}
              </div>
              <div class="ticket-barcode" aria-hidden="true">${buildBarcodeMarkup(shortCode)}</div>
              <p class="ticket-stub-foot">Xuất trình mã vé này khi đến xưởng trải nghiệm cùng nghệ nhân.</p>
            </aside>
          </div>

          ${renderExchangeSection('booking', booking.bookingId, booking)}

          <div class="heritage-modal-footer">
            <div class="heritage-modal-footer-left">
              <a class="button button-outline" href="${detailUrl}">Xem trang trải nghiệm ↗</a>
              <a class="button button-outline" href="${detailUrl}#reviews">Viết đánh giá</a>
            </div>
            <div class="heritage-modal-footer-right">
              <button type="button" class="button button-outline" data-history-print>In / Lưu vé</button>
              <button type="button" class="remove-booking" data-modal-delete-type="booking" data-modal-delete-id="${escapeHtml(booking.bookingId)}">Hủy lịch hẹn</button>
            </div>
          </div>
        `;
        return true;
      }

      if (type === 'order') {
        const orders = readJson(ORDER_KEY, []);
        const order = orders.find(item => String(item.orderId) === String(id));
        if (!order) {
          closeHistoryDetailModal();
          return false;
        }
        const isApproved = order.status === 'confirmed' || order.status === 'crafting';
        const shortCode = `#SP-${String(order.orderId).slice(-5).toUpperCase()}`;
        const prod = (data.products || []).find(p => Number(p.id) === Number(order.productId));
        const priceText = prod?.price || window.ToiApp?.DEFAULT_PRODUCT_PRICES?.[order.productId] || 'Nghệ nhân báo giá theo yêu cầu';
        const detailUrl = `./chi-tiet-san-pham.html?id=${order.productId}`;

        historyModalBody.innerHTML = `
          <div class="heritage-slip">
            ${cornerSvg('tl')}${cornerSvg('tr')}${cornerSvg('bl')}${cornerSvg('br')}

            <div class="ticket-brand-row">
              <span class="ticket-brand-eyebrow">Nghệ nhân Việt · Phiếu Liên Hệ Đặt Chế Tác · ${escapeHtml(shortCode)}</span>
              <span class="ticket-nonpay-tag">Chưa thanh toán · Trao đổi trực tiếp xưởng</span>
            </div>

            <div class="ticket-hero-row">
              <img class="ticket-thumb" src="${escapeHtml(order.image)}" alt="${escapeHtml(order.shortName || order.name)}">
              <div class="ticket-title-wrap">
                <h2 id="history-modal-title">${escapeHtml(order.name || order.shortName)}</h2>
                <p class="ticket-place-line">${escapeHtml([order.craft, order.place].filter(Boolean).join(' · ') || 'Sản phẩm thủ công truyền thống')}</p>
              </div>
            </div>

            <div class="ticket-info-grid">
              <div class="ticket-field">
                <span>Người liên hệ</span>
                <strong>${escapeHtml(order.customerName || 'Du khách')}</strong>
              </div>
              <div class="ticket-field">
                <span>Số điện thoại &amp; Email</span>
                <strong>${escapeHtml([order.phone, order.email].filter(Boolean).join(' · ') || 'Đang cập nhật')}</strong>
              </div>
              <div class="ticket-field">
                <span>Số lượng dự kiến</span>
                <strong>${escapeHtml(order.quantity)} sản phẩm</strong>
              </div>
              <div class="ticket-field">
                <span>Nhu cầu đặt hàng</span>
                <strong>${escapeHtml(order.requestType || 'Liên hệ tư vấn & đặt chế tác')}</strong>
              </div>
              <div class="ticket-field">
                <span>Kênh liên hệ ưu tiên</span>
                <strong>${escapeHtml(order.contactChannel || 'Gọi điện / Zalo qua SĐT')}</strong>
              </div>
              <div class="ticket-field">
                <span>Giá tham khảo</span>
                <strong class="is-price">${escapeHtml(priceText)}</strong>
              </div>
              <div class="ticket-field is-full">
                <span>Khu vực / Địa chỉ nhận hàng</span>
                <strong>${escapeHtml(order.address || 'Chưa cung cấp — sẽ trao đổi trực tiếp với nghệ nhân')}</strong>
              </div>
            </div>

            ${
              order.note
                ? `<div class="ticket-note-box"><strong>Ghi chú gửi nghệ nhân:</strong> ${escapeHtml(order.note)}</div>`
                : ''
            }

            <div class="heritage-seal ${isApproved ? 'is-approved' : ''}" aria-label="Trạng thái phiếu">
              <strong>${isApproved ? 'Đã xác nhận' : 'Chờ phản hồi'}</strong>
              <span>${escapeHtml(order.statusLabel || (isApproved ? 'Xưởng tiếp nhận' : 'Phiếu liên hệ'))}</span>
            </div>
          </div>

          ${renderExchangeSection('order', order.orderId, order)}

          <div class="heritage-modal-footer">
            <div class="heritage-modal-footer-left">
              <a class="button button-outline" href="${detailUrl}">Xem sản phẩm ↗</a>
              <a class="button button-outline" href="${detailUrl}#reviews">Viết đánh giá</a>
            </div>
            <div class="heritage-modal-footer-right">
              <button type="button" class="button button-outline" data-history-print>In phiếu</button>
              <button type="button" class="remove-order" data-modal-delete-type="order" data-modal-delete-id="${escapeHtml(order.orderId)}">Xóa yêu cầu</button>
            </div>
          </div>
        `;
        return true;
      }

      return false;
    }

    historyFilterBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        activeHistoryFilter = btn.dataset.historyFilter || 'all';
        historyFilterBtns.forEach(b => b.classList.toggle('is-active', b === btn));
        enhanceAndFilterHistory();
      });
    });

    historySearchInput?.addEventListener('input', enhanceAndFilterHistory);

    // Mở popup Vé trải nghiệm / Phiếu đặt chế tác khi bấm vào thẻ gọn hoặc nút Xem vé / Xem phiếu
    [myOrdersEl, myBookingsEl].forEach(container => {
      container?.addEventListener('click', event => {
        if (event.target.closest('.remove-order, .remove-booking')) return;
        const trigger = event.target.closest('[data-open-history-detail]');
        if (!trigger) return;
        openHistoryDetailModal(trigger.dataset.openHistoryDetail, trigger.dataset.recordId);
      });

      container?.addEventListener('keydown', event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        if (event.target.closest('button')) return;
        const card = event.target.closest('.history-compact-card[data-open-history-detail]');
        if (!card) return;
        event.preventDefault();
        openHistoryDetailModal(card.dataset.openHistoryDetail, card.dataset.recordId);
      });
    });

    // Đóng modal khi bấm nền mờ, nút X hoặc phím Escape
    historyModal?.addEventListener('click', event => {
      if (event.target.closest('[data-history-modal-close]')) {
        closeHistoryDetailModal();
        return;
      }
      if (event.target.closest('[data-history-print]')) {
        window.print();
        return;
      }
      const delBtn = event.target.closest('[data-modal-delete-type]');
      if (delBtn) {
        const type = delBtn.dataset.modalDeleteType;
        const id = delBtn.dataset.modalDeleteId;
        if (type === 'order') {
          const next = readJson(ORDER_KEY, []).filter(item => String(item.orderId) !== String(id));
          writeJson(ORDER_KEY, next);
          document.dispatchEvent(new CustomEvent('ngheNhanViet:productOrdersChanged'));
        } else if (type === 'booking') {
          const next = readJson(BOOKING_KEY, []).filter(item => String(item.bookingId) !== String(id));
          writeJson(BOOKING_KEY, next);
          document.dispatchEvent(new CustomEvent('ngheNhanViet:experienceBookingsChanged'));
        }
        closeHistoryDetailModal();
      }
    });

    // Gửi tin nhắn trao đổi thêm ngay trong modal Vé / Phiếu
    historyModal?.addEventListener('submit', event => {
      const formEl = event.target.closest('.heritage-modal-reply-form');
      if (!formEl) return;
      event.preventDefault();
      const type = formEl.dataset.modalReplyType;
      const id = formEl.dataset.modalReplyId;
      const inp = formEl.querySelector('input[name="replyText"]');
      const text = String(inp?.value || '').trim();
      if (!id || !text) return;

      if (type === 'order') {
        const list = readJson(ORDER_KEY, []).map(item => {
          if (String(item.orderId) !== String(id)) return item;
          const replies = Array.isArray(item.customerReplies) ? [...item.customerReplies] : [];
          replies.push({ text, time: formatDateTime(new Date()) });
          return { ...item, customerReplies: replies };
        });
        writeJson(ORDER_KEY, list);
        document.dispatchEvent(new CustomEvent('ngheNhanViet:productOrdersChanged'));
      } else if (type === 'booking') {
        const list = readJson(BOOKING_KEY, []).map(item => {
          if (String(item.bookingId) !== String(id)) return item;
          const replies = Array.isArray(item.customerReplies) ? [...item.customerReplies] : [];
          replies.push({ text, time: formatDateTime(new Date()) });
          return { ...item, customerReplies: replies };
        });
        writeJson(BOOKING_KEY, list);
        document.dispatchEvent(new CustomEvent('ngheNhanViet:experienceBookingsChanged'));
      }
      renderHistoryDetailModal(type, id);
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && historyModal && !historyModal.hidden) {
        closeHistoryDetailModal();
      }
    });

    /* -------------------------------------------------------
       5. TAB ĐÁNH GIÁ CỦA TÔI (ĐỒNG BỘ PHẢN HỒI NGHỆ NHÂN)
    ------------------------------------------------------- */
    function renderTouristReviews() {
      const container = document.getElementById('tourist-my-reviews');
      const emptyEl = document.getElementById('tourist-reviews-empty');
      if (!container) return;

      const reviews = collectUserReviews();
      if (emptyEl) emptyEl.hidden = reviews.length > 0;
      if (!reviews.length) {
        container.innerHTML = '';
        return;
      }

      container.innerHTML = reviews
        .map(rev => `
          <article class="tourist-review-card">
            <div class="tourist-review-top">
              <div class="tourist-review-title-wrap">
                <span class="tourist-review-kind">${escapeHtml(rev.kind)}</span>
                <a href="${escapeHtml(rev.url)}">${escapeHtml(rev.title)}</a>
              </div>
              <span class="tourist-review-score">${escapeHtml(rev.score)} / 10</span>
            </div>
            <p class="tourist-review-text">“${escapeHtml(rev.comment)}”</p>
            <p class="tourist-review-author">Người gửi: ${escapeHtml(rev.name)}${rev.artistName ? ` · Xưởng nghệ nhân ${escapeHtml(rev.artistName)}` : ''}</p>
            ${
              rev.reply
                ? `<div class="tourist-review-reply"><strong>Phản hồi từ nghệ nhân</strong>${escapeHtml(rev.reply)}</div>`
                : `<span class="tourist-review-pending">Đang chờ nghệ nhân phản hồi</span>`
            }
          </article>
        `)
        .join('');
    }

    /* -------------------------------------------------------
       6. CÀI ĐẶT (LƯU TRẠNG THÁI + SAO LƯU / XÓA DỮ LIỆU)
    ------------------------------------------------------- */
    const settingsStatus = document.getElementById('settings-save-status');
    const savedSettings = readJson(SETTINGS_KEY, {});
    document.querySelectorAll('[data-setting-key]').forEach(input => {
      const key = input.dataset.settingKey;
      if (typeof savedSettings[key] === 'boolean') {
        input.checked = savedSettings[key];
      }
      input.addEventListener('change', () => {
        const latest = readJson(SETTINGS_KEY, {});
        latest[key] = input.checked;
        writeJson(SETTINGS_KEY, latest);
        if (settingsStatus) {
          settingsStatus.textContent = 'Đã lưu tùy chọn cài đặt.';
          setTimeout(() => { settingsStatus.textContent = ''; }, 2500);
        }
      });
    });

    document.getElementById('btn-export-tourist-data')?.addEventListener('click', () => {
      const payload = {
        exportedAt: formatDateTime(new Date()),
        profile: readProfile(),
        settings: readJson(SETTINGS_KEY, {}),
        favorites: {
          artists: readJson(FAV_ARTISTS_KEY, []),
          products: readJson(FAV_PRODUCTS_KEY, []),
          experiences: readJson(FAV_EXPS_KEY, [])
        },
        orders: readJson(ORDER_KEY, []),
        bookings: readJson(BOOKING_KEY, []),
        reviews: collectUserReviews(),
        exploredHeritage: readJson(EXPLORED_KEY, { artists: [], stories: [] }),
        touristMemories: readJson(MEMORIES_KEY, [])
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'nghe-nhan-viet-du-lieu-ca-nhan.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      if (settingsStatus) {
        settingsStatus.textContent = 'Đã tải xuống tệp sao lưu dữ liệu cá nhân (.json).';
        setTimeout(() => { settingsStatus.textContent = ''; }, 3500);
      }
    });

    document.getElementById('btn-reset-tourist-data')?.addEventListener('click', () => {
      const confirmed = window.confirm('Bạn có chắc muốn xóa hồ sơ, bộ sưu tập và lịch sử đăng ký của du khách trên trình duyệt này không?');
      if (!confirmed) return;
      [PROFILE_KEY, SETTINGS_KEY, FAV_ARTISTS_KEY, FAV_PRODUCTS_KEY, FAV_EXPS_KEY, ORDER_KEY, BOOKING_KEY, EXPLORED_KEY, MEMORIES_KEY].forEach(k => {
        try { localStorage.removeItem(k); } catch {}
      });
      window.location.reload();
    });

    /* -------------------------------------------------------
       7. TAB HỖ TRỢ (ĐỒNG BỘ CÂU HỎI VỚI QUẢN LÝ + HIỆN LỊCH SỬ GỬI)
    ------------------------------------------------------- */
    const supportForm = document.getElementById('me-support-form');
    const supportMsg = document.getElementById('support-status-msg');
    const supportHistoryBox = document.getElementById('tourist-support-history');
    const supportHistoryList = document.getElementById('tourist-support-list');
    const supportHistoryCount = document.getElementById('tourist-support-count');

    function renderSupportHistory() {
      if (!supportHistoryBox || !supportHistoryList) return;
      const list = readJson(QUESTIONS_KEY, []);
      const valid = Array.isArray(list) ? list.filter(q => q && (q.question || q.text)) : [];
      supportHistoryBox.hidden = valid.length === 0;
      if (supportHistoryCount) supportHistoryCount.textContent = `${valid.length} mục`;

      supportHistoryList.innerHTML = valid
        .map((q, idx) => `
          <li class="support-history-item">
            <div>
              <div class="support-history-meta">
                <span class="support-history-topic">${escapeHtml(q.topic || 'Hỗ trợ')}</span>
                <span class="support-history-status">Đã tiếp nhận</span>
                <span class="support-history-time">${escapeHtml(q.createdAt || 'Mới gửi')}</span>
              </div>
              <p>${escapeHtml(q.question || q.text || '')}</p>
            </div>
            <button type="button" class="remove-booking" data-remove-support-idx="${idx}">Xóa</button>
          </li>
        `)
        .join('');
    }

    supportHistoryList?.addEventListener('click', event => {
      const btn = event.target.closest('[data-remove-support-idx]');
      if (!btn) return;
      const idx = Number(btn.dataset.removeSupportIdx);
      const list = readJson(QUESTIONS_KEY, []);
      if (!Array.isArray(list) || Number.isNaN(idx)) return;
      list.splice(idx, 1);
      writeJson(QUESTIONS_KEY, list);
      renderSupportHistory();
      renderHeritageJourney();
    });

    supportForm?.addEventListener('submit', event => {
      event.preventDefault();
      if (!supportForm.checkValidity()) {
        supportForm.reportValidity();
        return;
      }

      const formData = new FormData(supportForm);
      const subject = String(formData.get('supportSubject') || '').trim();
      const message = String(formData.get('supportMessage') || '').trim();
      const profile = readProfile();

      const list = readJson(QUESTIONS_KEY, []);
      const next = Array.isArray(list) ? list : [];
      next.unshift({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        topic: subject ? `Hỗ trợ · ${subject}` : 'Hỗ trợ',
        sender: profile.name || 'Du khách',
        question: message,
        createdAt: formatDateTime(new Date())
      });
      writeJson(QUESTIONS_KEY, next.slice(0, 30));

      supportForm.reset();
      renderSupportHistory();
      if (supportMsg) {
        supportMsg.textContent = 'Đã gửi yêu cầu hỗ trợ và đồng bộ tới Ban Quản Lý!';
        setTimeout(() => {
          supportMsg.textContent = '';
        }, 4000);
      }
    });

    /* -------------------------------------------------------
       7.5. HÀNH TRÌNH KHÁM PHÁ DI SẢN (NGHỆ NHÂN & CÂU CHUYỆN)
    ------------------------------------------------------- */
    function renderHeritageJourney() {
      const container = document.getElementById('tourist-heritage-journey');
      if (!container) return;

      const data = window.NgheNhanVietData || window.NepVietData || {};
      const allArtists = Array.isArray(data.artists) ? data.artists : [];
      const allStories = Array.isArray(data.stories) ? data.stories : [];
      const totalArtists = allArtists.length || 9;
      const totalStories = allStories.length || 9;

      const raw = readJson(EXPLORED_KEY, {});
      const exploredArtistsIds = Array.isArray(raw?.artists)
        ? [...new Set(raw.artists.map(Number).filter(n => !Number.isNaN(n)))]
        : [];
      const exploredStoriesIds = Array.isArray(raw?.stories)
        ? [...new Set(raw.stories.map(Number).filter(n => !Number.isNaN(n)))]
        : [];

      const exploredArtists = exploredArtistsIds
        .map(id => allArtists.find(a => Number(a.id) === id))
        .filter(Boolean);
      const exploredStories = exploredStoriesIds
        .map(id => allStories.find(s => Number(s.id) === id))
        .filter(Boolean);

      const artistPct = Math.min(100, Math.round((exploredArtists.length / totalArtists) * 100));
      const storyPct = Math.min(100, Math.round((exploredStories.length / totalStories) * 100));
      const totalDone = exploredArtists.length + exploredStories.length;
      const totalAll = totalArtists + totalStories;

      container.innerHTML = `
        <div class="heritage-journey-head">
          <div>
            <span class="heritage-journey-kicker">Hành trình khám phá di sản</span>
            <h3>Dấu ấn làng nghề bạn đã tìm hiểu</h3>
          </div>
          <span class="heritage-journey-badge">${totalDone} / ${totalAll} nội dung</span>
        </div>

        <div class="heritage-progress-grid">
          <div class="heritage-progress-col">
            <div class="heritage-progress-meta">
              <span>Nghề thủ công &amp; Nghệ nhân</span>
              <strong>${exploredArtists.length} / ${totalArtists}</strong>
            </div>
            <div class="heritage-progress-bar" role="progressbar" aria-valuenow="${exploredArtists.length}" aria-valuemin="0" aria-valuemax="${totalArtists}">
              <span class="heritage-progress-fill" style="width:${artistPct}%"></span>
            </div>
            ${
              exploredArtists.length
                ? ''
                : `<p class="heritage-journey-hint">Chưa có hồ sơ nghệ nhân nào được ghi nhận. <a href="./nghe-nhan.html">Khám phá ngay →</a></p>`
            }
          </div>

          <div class="heritage-progress-col">
            <div class="heritage-progress-meta">
              <span>Câu chuyện văn hóa</span>
              <strong>${exploredStories.length} / ${totalStories}</strong>
            </div>
            <div class="heritage-progress-bar" role="progressbar" aria-valuenow="${exploredStories.length}" aria-valuemin="0" aria-valuemax="${totalStories}">
              <span class="heritage-progress-fill" style="width:${storyPct}%"></span>
            </div>
            ${
              exploredStories.length
                ? ''
                : `<p class="heritage-journey-hint">Chưa có câu chuyện văn hóa nào được đọc. <a href="./cau-chuyen-van-hoa.html">Đọc câu chuyện →</a></p>`
            }
          </div>
        </div>
      `;
    }

    /* -------------------------------------------------------
       7.6. XƯỞNG THIẾT KẾ THẺ ẢNH DI SẢN (CANVAS GHÉP ẢNH + STICKER KÉO THẢ + CAPTION)
    ------------------------------------------------------- */
    const studioModal = document.getElementById('postcard-studio-modal');
    const studioCanvas = document.getElementById('postcard-studio-canvas');
    const studioCtx = studioCanvas ? studioCanvas.getContext('2d') : null;
    const studioArtistSelect = document.getElementById('studio-artist-select');
    const studioTitleInput = document.getElementById('studio-title-input');
    const studioCaptionInput = document.getElementById('studio-caption-input');
    const studioTextPos = document.getElementById('studio-text-pos');
    const studioTextAlign = document.getElementById('studio-text-align');
    const studioStatusMsg = document.getElementById('studio-status-msg');
    const selectedControls = document.getElementById('studio-selected-controls');

    const FRAME_STYLES = {
      editorial: { name: 'Trắng tối giản', bg: '#ffffff', border: '#dcd4c8', inner: '#ece7df', title: '#171412', text: '#4f463f', kicker: '#9a6528', foot: '#7c7268' },
      paper: { name: 'Giấy dó vàng đồng', bg: '#faf4e8', border: '#b57c3a', inner: '#e2cba8', title: '#221a14', text: '#4a3f37', kicker: '#9a6528', foot: '#7c6e60' },
      lacquer: { name: 'Sơn mài trầm', bg: '#221a14', border: '#c89658', inner: 'rgba(200,150,88,0.35)', title: '#ffffff', text: '#dfd5c9', kicker: '#d6a468', foot: '#a79a8e' },
      crimson: { name: 'Tem đỏ gốm', bg: '#fffbf5', border: '#8b2635', inner: '#dfc4b8', title: '#261816', text: '#51423e', kicker: '#8b2635', foot: '#7d6862' }
    };

    const studioState = {
      layout: '1',
      frame: 'editorial',
      photos: [null, null, null],
      stickers: [],
      selectedStickerIdx: -1,
      dragging: false,
      dragOffsetX: 0,
      dragOffsetY: 0
    };

    function wrapTextLines(ctx, text, maxW, maxLines) {
      const words = String(text || '').split(/\s+/).filter(Boolean);
      const lines = [];
      let line = '';
      words.forEach(w => {
        const test = line ? `${line} ${w}` : w;
        if (ctx.measureText(test).width > maxW && line) {
          lines.push(line);
          line = w;
        } else {
          line = test;
        }
      });
      if (line) lines.push(line);
      if (lines.length > maxLines) {
        const cut = lines.slice(0, maxLines);
        cut[maxLines - 1] = cut[maxLines - 1].replace(/\s*\S*$/, '') + '…';
        return cut;
      }
      return lines;
    }

    function drawImageCover(ctx, img, x, y, w, h) {
      if (!img) {
        ctx.fillStyle = '#f2ede6';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = '#d8cfc3';
        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
        ctx.setLineDash([]);
        ctx.fillStyle = '#8c7f72';
        ctx.font = '600 22px "DM Sans", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Chọn ảnh từ máy ở cột phải', x + w / 2, y + h / 2 + 8);
        ctx.textAlign = 'left';
        return;
      }
      const ir = img.width / img.height;
      const br = w / h;
      let sx = 0, sy = 0, sw = img.width, sh = img.height;
      if (ir > br) {
        sw = img.height * br;
        sx = (img.width - sw) / 2;
      } else {
        sh = img.width / br;
        sy = (img.height - sh) / 2;
      }
      ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    }

    const STICKER_CATALOG = [
      { id: 'seal-disan', label: 'Triện Di sản' },
      { id: 'stamp-langnghe', label: 'Tem Làng nghề' },
      { id: 'lotus-silk', label: 'Sen tơ lụa' },
      { id: 'dongho-scroll', label: 'Tranh Đông Hồ' },
      { id: 'lacquer-fan', label: 'Quạt Sơn mài' },
      { id: 'thanhtien-flower', label: 'Hoa Thanh Tiên' },
      { id: 'kimbong-wood', label: 'Mộc Kim Bồng' },
      { id: 'cham-silver', label: 'Chạm bạc Chăm' },
      { id: 'cham-brocade', label: 'Thổ cẩm Chăm' },
      { id: 'khmer-crown', label: 'Mão Khmer' },
      { id: 'lungtam-indigo', label: 'Lanh chàm' },
      { id: 'date-checkin', label: 'Tem Check-in' }
    ];

    function drawStickerOnCanvas(ctx, st, isSelected) {
      ctx.save();
      ctx.translate(st.x, st.y);
      ctx.scale(st.scale, st.scale);

      let bw = 136, bh = 110;

      if (st.type === 'seal-disan') {
        bw = 144; bh = 78;
        ctx.rotate(-0.09);
        ctx.fillStyle = 'rgba(255, 249, 246, 0.95)';
        ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
        ctx.strokeStyle = '#9e2a2f';
        ctx.lineWidth = 4;
        ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
        ctx.lineWidth = 1.4;
        ctx.strokeRect(-bw / 2 + 6, -bh / 2 + 6, bw - 12, bh - 12);
        ctx.fillStyle = '#9e2a2f';
        ctx.font = '700 20px "Playfair Display", "Times New Roman", serif';
        ctx.textAlign = 'center';
        ctx.fillText('DI SẢN VIỆT', 0, -2);
        ctx.font = '700 11px "DM Sans", Arial, sans-serif';
        ctx.fillText('NGHỆ NHÂN VIỆT', 0, 20);
      } else if (st.type === 'stamp-langnghe') {
        bw = 118; bh = 118;
        ctx.beginPath();
        ctx.arc(0, 0, 56, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(252, 246, 234, 0.96)';
        ctx.fill();
        ctx.strokeStyle = '#b57c3a';
        ctx.lineWidth = 3.5;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 46, 0, Math.PI * 2);
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#8c5a20';
        ctx.font = '700 15px "Playfair Display", "Times New Roman", serif';
        ctx.textAlign = 'center';
        ctx.fillText('LÀNG NGHỀ', 0, -4);
        ctx.font = '700 10.5px "DM Sans", Arial, sans-serif';
        ctx.fillText('TRUYỀN THỐNG', 0, 16);
      } else if (st.type === 'lotus-silk') {
        bw = 130; bh = 110;
        // Lá sen xanh bên dưới
        ctx.fillStyle = '#4a7856';
        ctx.beginPath();
        ctx.ellipse(-28, 22, 26, 12, -0.25, 0, Math.PI * 2);
        ctx.ellipse(28, 22, 26, 12, 0.25, 0, Math.PI * 2);
        ctx.fill();
        // Cánh hoa sen 5 cánh
        const petals = [
          { ang: -0.78, sx: 16, sy: 34, c: '#e890a4' },
          { ang: 0.78, sx: 16, sy: 34, c: '#e890a4' },
          { ang: -0.38, sx: 17, sy: 40, c: '#f2a7b8' },
          { ang: 0.38, sx: 17, sy: 40, c: '#f2a7b8' },
          { ang: 0, sx: 18, sy: 44, c: '#f7c1ce' }
        ];
        petals.forEach(p => {
          ctx.save();
          ctx.translate(0, 16);
          ctx.rotate(p.ang);
          ctx.beginPath();
          ctx.ellipse(0, -p.sy * 0.55, p.sx, p.sy * 0.65, 0, 0, Math.PI * 2);
          ctx.fillStyle = p.c;
          ctx.fill();
          ctx.strokeStyle = '#b9546c';
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.restore();
        });
        // Nhụy vàng
        ctx.beginPath();
        ctx.arc(0, 6, 9, 0, Math.PI * 2);
        ctx.fillStyle = '#f2c14e';
        ctx.fill();
        // Nhãn nhỏ
        ctx.fillStyle = '#2c4c34';
        ctx.beginPath();
        ctx.roundRect(-48, 26, 96, 22, 11);
        ctx.fill();
        ctx.fillStyle = '#fff9ef';
        ctx.font = '700 10.5px "DM Sans", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('TƠ SEN PHÙNG XÁ', 0, 41);
      } else if (st.type === 'dongho-scroll') {
        bw = 148; bh = 90;
        // Cuộn giấy điệp
        ctx.fillStyle = '#f6ebd2';
        ctx.strokeStyle = '#9a6528';
        ctx.lineWidth = 2.2;
        ctx.fillRect(-58, -32, 116, 64);
        ctx.strokeRect(-58, -32, 116, 64);
        // Hai trục gỗ đỏ son
        ctx.fillStyle = '#8f2428';
        ctx.beginPath();
        ctx.roundRect(-68, -38, 12, 76, 5);
        ctx.roundRect(56, -38, 12, 76, 5);
        ctx.fill();
        // Khung nét trong
        ctx.strokeStyle = '#c89658';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-50, -24, 100, 48);
        ctx.fillStyle = '#8f2428';
        ctx.font = '700 16px "Playfair Display", "Times New Roman", serif';
        ctx.textAlign = 'center';
        ctx.fillText('ĐÔNG HỒ', 0, -2);
        ctx.fillStyle = '#4f3b26';
        ctx.font = '700 10px "DM Sans", Arial, sans-serif';
        ctx.fillText('TRANH DÂN GIAN', 0, 15);
      } else if (st.type === 'lacquer-fan') {
        bw = 140; bh = 98;
        // Cánh quạt sơn mài mở cung tròn
        ctx.save();
        ctx.translate(0, 26);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 62, Math.PI * 1.12, Math.PI * 1.88);
        ctx.closePath();
        ctx.fillStyle = '#241a14';
        ctx.fill();
        ctx.strokeStyle = '#d6a468';
        ctx.lineWidth = 3;
        ctx.stroke();
        // Nan quạt vàng kim
        ctx.strokeStyle = 'rgba(214, 164, 104, 0.55)';
        ctx.lineWidth = 1.2;
        for (let i = 1; i <= 5; i += 1) {
          const ang = Math.PI * (1.12 + (0.76 * i) / 6);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(ang) * 60, Math.sin(ang) * 60);
          ctx.stroke();
        }
        // Vầng trăng đỏ son trên quạt
        ctx.beginPath();
        ctx.arc(0, -34, 12, 0, Math.PI * 2);
        ctx.fillStyle = '#b93135';
        ctx.fill();
        ctx.fillStyle = '#f6e3c2';
        ctx.font = '700 11px "DM Sans", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SƠN MÀI VIỆT', 0, -10);
        ctx.restore();
      } else if (st.type === 'thanhtien-flower') {
        bw = 114; bh = 114;
        // Hoa giấy ngũ sắc Thanh Tiên
        const colors = ['#d94148', '#e89b3c', '#e6c24a', '#4d8b55', '#3d6ea8', '#a04f8c', '#d94148', '#e89b3c'];
        for (let i = 0; i < 8; i += 1) {
          ctx.save();
          ctx.rotate((Math.PI * 2 * i) / 8);
          ctx.beginPath();
          ctx.ellipse(0, -26, 11, 20, 0, 0, Math.PI * 2);
          ctx.fillStyle = colors[i];
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.restore();
        }
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fillStyle = '#fff5d6';
        ctx.fill();
        ctx.strokeStyle = '#b57c3a';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#8c5a20';
        ctx.font = '700 9.5px "DM Sans", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('HUẾ', 0, 3.5);
      } else if (st.type === 'kimbong-wood') {
        bw = 138; bh = 86;
        // Bảng gỗ chạm khắc Kim Bồng
        ctx.fillStyle = '#5c3a21';
        ctx.beginPath();
        ctx.roundRect(-66, -38, 132, 76, 12);
        ctx.fill();
        ctx.strokeStyle = '#d6a468';
        ctx.lineWidth = 2.6;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(245, 224, 189, 0.5)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-56, -28, 112, 56);
        ctx.fillStyle = '#f6e1be';
        ctx.font = '700 15px "Playfair Display", "Times New Roman", serif';
        ctx.textAlign = 'center';
        ctx.fillText('MỘC KIM BỒNG', 0, -2);
        ctx.fillStyle = '#e0be8b';
        ctx.font = '700 10px "DM Sans", Arial, sans-serif';
        ctx.fillText('CHẠM KHẮC HỘI AN', 0, 16);
      } else if (st.type === 'cham-silver') {
        bw = 114; bh = 114;
        // Huy hiệu chạm bạc Chăm
        ctx.beginPath();
        ctx.arc(0, 0, 50, 0, Math.PI * 2);
        ctx.fillStyle = '#2b2624';
        ctx.fill();
        ctx.strokeStyle = '#d8dee6';
        ctx.lineWidth = 3.5;
        ctx.stroke();
        // Hoa văn 8 cánh bạc
        for (let i = 0; i < 8; i += 1) {
          ctx.save();
          ctx.rotate((Math.PI * i) / 4);
          ctx.beginPath();
          ctx.moveTo(0, -14);
          ctx.lineTo(7, -28);
          ctx.lineTo(0, -40);
          ctx.lineTo(-7, -28);
          ctx.closePath();
          ctx.fillStyle = i % 2 === 0 ? '#e6ebf0' : '#c7a46c';
          ctx.fill();
          ctx.restore();
        }
        ctx.beginPath();
        ctx.arc(0, 0, 13, 0, Math.PI * 2);
        ctx.fillStyle = '#f2f5f8';
        ctx.fill();
        ctx.fillStyle = '#2b2624';
        ctx.font = '700 9px "DM Sans", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('BẠC', 0, 3);
      } else if (st.type === 'cham-brocade') {
        bw = 152; bh = 74;
        // Dải thổ cẩm Chăm họa tiết hình thoi
        ctx.fillStyle = '#8b1e24';
        ctx.beginPath();
        ctx.roundRect(-72, -32, 144, 64, 10);
        ctx.fill();
        ctx.strokeStyle = '#e5b85c';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        // 3 hình thoi thổ cẩm
        [-42, 0, 42].forEach(dx => {
          ctx.beginPath();
          ctx.moveTo(dx, -20);
          ctx.lineTo(dx + 16, 0);
          ctx.lineTo(dx, 20);
          ctx.lineTo(dx - 16, 0);
          ctx.closePath();
          ctx.fillStyle = '#e5b85c';
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(dx, -10);
          ctx.lineTo(dx + 8, 0);
          ctx.lineTo(dx, 10);
          ctx.lineTo(dx - 8, 0);
          ctx.closePath();
          ctx.fillStyle = '#1f4e5f';
          ctx.fill();
        });
        ctx.fillStyle = 'rgba(34, 20, 18, 0.85)';
        ctx.fillRect(-62, 14, 124, 16);
        ctx.fillStyle = '#fff5e0';
        ctx.font = '700 9.5px "DM Sans", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('THỔ CẨM CHÂU PHONG', 0, 25);
      } else if (st.type === 'khmer-crown') {
        bw = 118; bh = 118;
        // Nền tròn đỏ trầm
        ctx.beginPath();
        ctx.arc(0, 0, 52, 0, Math.PI * 2);
        ctx.fillStyle = '#6e1d22';
        ctx.fill();
        ctx.strokeStyle = '#e8c166';
        ctx.lineWidth = 3;
        ctx.stroke();
        // Tháp mão Khmer vàng kim
        ctx.fillStyle = '#f0ca6e';
        ctx.beginPath();
        ctx.moveTo(0, -38);
        ctx.lineTo(14, -14);
        ctx.lineTo(24, -10);
        ctx.lineTo(20, 12);
        ctx.lineTo(-20, 12);
        ctx.lineTo(-24, -10);
        ctx.lineTo(-14, -14);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#9a6528';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#fff7e2';
        ctx.font = '700 10px "DM Sans", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('KHMER NAM BỘ', 0, 32);
      } else if (st.type === 'lungtam-indigo') {
        bw = 120; bh = 112;
        // Vải lanh nhuộm chàm + hoa văn sáp ong
        ctx.fillStyle = '#1e3a5f';
        ctx.beginPath();
        ctx.roundRect(-54, -48, 108, 96, 12);
        ctx.fill();
        ctx.strokeStyle = '#d7e3f0';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        // Họa tiết hình học sáp ong
        ctx.strokeStyle = '#f4ede0';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, -34); ctx.lineTo(26, -8); ctx.lineTo(0, 18); ctx.lineTo(-26, -8); ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -22); ctx.lineTo(14, -8); ctx.lineTo(0, 6); ctx.lineTo(-14, -8); ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = '#f4ede0';
        ctx.font = '700 10px "DM Sans", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('LANH LÙNG TÁM', 0, 36);
      } else {
        // Tem Check-in + Ngày hôm nay
        bw = 158; bh = 68;
        const d = new Date();
        const pad = n => String(n).padStart(2, '0');
        const dateTxt = `${pad(d.getDate())} · ${pad(d.getMonth() + 1)} · ${d.getFullYear()}`;
        ctx.fillStyle = '#221a14';
        ctx.beginPath();
        ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 12);
        ctx.fill();
        ctx.strokeStyle = '#d6a468';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = '#e4c18c';
        ctx.font = '700 10.5px "DM Sans", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('CHECK-IN XƯỞNG NGHỀ', 0, -6);
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 15px "Playfair Display", "Times New Roman", serif';
        ctx.fillText(dateTxt, 0, 17);
      }

      if (isSelected) {
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(-bw / 2 - 8, -bh / 2 - 8, bw + 16, bh + 16);
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    function buildVisualStickerPalette() {
      const palette = document.getElementById('studio-sticker-palette');
      if (!palette) return;
      palette.innerHTML = '';
      STICKER_CATALOG.forEach(item => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'studio-sticker-tile';
        btn.dataset.addSticker = item.id;
        btn.title = `Bấm để dán sticker ${item.label}`;

        const mini = document.createElement('canvas');
        mini.width = 180;
        mini.height = 136;
        mini.className = 'studio-sticker-thumb';
        const mctx = mini.getContext('2d');
        drawStickerOnCanvas(mctx, { type: item.id, x: 90, y: 68, scale: 0.92 }, false);

        const cap = document.createElement('span');
        cap.textContent = item.label;

        btn.appendChild(mini);
        btn.appendChild(cap);
        palette.appendChild(btn);
      });
    }

    function renderStudioCanvas(hideSelection = false) {
      if (!studioCanvas || !studioCtx) return;
      const ctx = studioCtx;
      const W = studioCanvas.width;
      const H = studioCanvas.height;
      const pal = FRAME_STYLES[studioState.frame] || FRAME_STYLES.editorial;
      const textMode = studioTextPos?.value || 'bottom';
      const align = studioTextAlign?.value || 'left';

      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, W, H);

      // Khung viền
      ctx.strokeStyle = pal.border;
      ctx.lineWidth = studioState.frame === 'editorial' ? 2 : 4;
      ctx.strokeRect(30, 30, W - 60, H - 60);
      if (studioState.frame === 'paper' || studioState.frame === 'crimson') {
        ctx.strokeStyle = pal.inner;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(42, 42, W - 84, H - 84);
      }

      // Vùng ghép ảnh
      const px = 62;
      const py = 66;
      const pw = W - 124;
      const ph = textMode === 'overlay' ? H - 188 : 660;
      const gap = 14;

      if (studioState.layout === '1') {
        drawImageCover(ctx, studioState.photos[0], px, py, pw, ph);
      } else if (studioState.layout === '2h') {
        const cw = (pw - gap) / 2;
        drawImageCover(ctx, studioState.photos[0], px, py, cw, ph);
        drawImageCover(ctx, studioState.photos[1], px + cw + gap, py, cw, ph);
      } else if (studioState.layout === '2v') {
        const ch = (ph - gap) / 2;
        drawImageCover(ctx, studioState.photos[0], px, py, pw, ch);
        drawImageCover(ctx, studioState.photos[1], px, py + ch + gap, pw, ch);
      } else if (studioState.layout === '3') {
        const topH = Math.round(ph * 0.58);
        const botH = ph - topH - gap;
        const cw = (pw - gap) / 2;
        drawImageCover(ctx, studioState.photos[0], px, py, pw, topH);
        drawImageCover(ctx, studioState.photos[1], px, py + topH + gap, cw, botH);
        drawImageCover(ctx, studioState.photos[2], px + cw + gap, py + topH + gap, cw, botH);
      }

      // Chữ tiêu đề & cảm nhận
      const data = window.NgheNhanVietData || window.NepVietData || {};
      const artistId = Number(studioArtistSelect?.value || 0);
      const artist = (data.artists || []).find(a => Number(a.id) === artistId) || null;
      const craftKicker = (artist ? `${artist.craft} · ${artist.province}` : 'DI SẢN & LÀNG NGHỀ VIỆT').normalize('NFC');
      const titleVal = ((studioTitleInput?.value || '').trim() || 'Kỷ niệm làng nghề Việt').normalize('NFC');
      const captionVal = ((studioCaptionInput?.value || '').trim()).normalize('NFC');

      const textX = align === 'center' ? W / 2 : px;
      ctx.textAlign = align;

      if (textMode === 'overlay') {
        const grad = ctx.createLinearGradient(0, py + ph - 290, 0, py + ph);
        grad.addColorStop(0, 'rgba(20, 15, 11, 0)');
        grad.addColorStop(1, 'rgba(20, 15, 11, 0.84)');
        ctx.fillStyle = grad;
        ctx.fillRect(px, py + ph - 290, pw, 290);

        const ox = align === 'center' ? W / 2 : px + 28;
        ctx.fillStyle = '#e4c18c';
        ctx.font = '700 18px "DM Sans", Arial, sans-serif';
        ctx.fillText(craftKicker.toUpperCase(), ox, py + ph - 178);

        ctx.fillStyle = '#ffffff';
        ctx.font = '700 36px "Playfair Display", "Times New Roman", serif';
        const tLines = wrapTextLines(ctx, titleVal, pw - 56, 2);
        tLines.forEach((l, i) => ctx.fillText(l, ox, py + ph - 132 + i * 44));

        if (captionVal) {
          ctx.fillStyle = 'rgba(246, 240, 232, 0.92)';
          ctx.font = '400 22px "DM Sans", Arial, sans-serif';
          const cLines = wrapTextLines(ctx, `“${captionVal}”`, pw - 56, 2);
          cLines.forEach((l, i) => ctx.fillText(l, ox, py + ph - 46 + i * 30));
        }
      } else {
        ctx.fillStyle = pal.kicker;
        ctx.font = '700 19px "DM Sans", Arial, sans-serif';
        ctx.fillText(craftKicker.toUpperCase(), textX, py + ph + 48);

        ctx.fillStyle = pal.title;
        ctx.font = '700 38px "Playfair Display", "Times New Roman", serif';
        const tLines = wrapTextLines(ctx, titleVal, pw, 2);
        tLines.forEach((l, i) => ctx.fillText(l, textX, py + ph + 98 + i * 46));

        if (captionVal) {
          const capY = py + ph + 98 + tLines.length * 46 + 18;
          ctx.fillStyle = pal.text;
          ctx.font = '400 23px "DM Sans", Arial, sans-serif';
          const cLines = wrapTextLines(ctx, `“${captionVal}”`, pw, 3);
          cLines.forEach((l, i) => ctx.fillText(l, textX, capY + i * 34));
        }
      }

      // Chân thẻ ảnh
      ctx.textAlign = 'left';
      ctx.strokeStyle = pal.inner;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px, H - 92);
      ctx.lineTo(W - px, H - 92);
      ctx.stroke();

      ctx.fillStyle = pal.kicker;
      ctx.font = '700 18px "Playfair Display", "Times New Roman", serif';
      ctx.fillText('NGHỆ NHÂN VIỆT — DI SẢN & LÀNG NGHỀ', px, H - 56);

      ctx.fillStyle = pal.foot;
      ctx.font = '400 17px "DM Sans", Arial, sans-serif';
      ctx.textAlign = 'right';
      const nowD = new Date();
      const pad = n => String(n).padStart(2, '0');
      ctx.fillText(`${pad(nowD.getDate())}/${pad(nowD.getMonth() + 1)}/${nowD.getFullYear()}`, W - px, H - 56);
      ctx.textAlign = 'left';

      // Vẽ các sticker người dùng đã thêm
      studioState.stickers.forEach((st, idx) => {
        drawStickerOnCanvas(ctx, st, !hideSelection && idx === studioState.selectedStickerIdx);
      });

      if (selectedControls) {
        selectedControls.hidden = studioState.selectedStickerIdx < 0;
      }
    }

    function updatePhotoSlotVisibility() {
      const needed = studioState.layout === '1' ? 1 : studioState.layout === '3' ? 3 : 2;
      [0, 1, 2].forEach(idx => {
        const wrap = document.querySelector(`[data-slot-wrap="${idx}"]`);
        if (wrap) wrap.hidden = idx >= needed;
      });
    }

    function openStudioModal() {
      if (!studioModal) return;
      const data = window.NgheNhanVietData || window.NepVietData || {};
      const list = Array.isArray(data.artists) ? data.artists : [];
      if (studioArtistSelect) {
        studioArtistSelect.innerHTML =
          `<option value="">Hành trình làng nghề Việt</option>` +
          list.map(a => `<option value="${a.id}">${escapeHtml(a.name)} — ${escapeHtml(a.craft)} (${escapeHtml(a.province)})</option>`).join('');
      }
      if (studioStatusMsg) studioStatusMsg.textContent = '';
      updatePhotoSlotVisibility();
      buildVisualStickerPalette();
      renderStudioCanvas();
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
          if (studioModal && !studioModal.hidden) {
            buildVisualStickerPalette();
            renderStudioCanvas();
          }
        });
      }
      studioModal.hidden = false;
      studioModal.setAttribute('aria-hidden', 'false');
      document.body.classList.add('profile-modal-open');
    }

    function closeStudioModal() {
      if (!studioModal) return;
      studioModal.hidden = true;
      studioModal.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('profile-modal-open');
    }

    document.getElementById('btn-open-studio-modal')?.addEventListener('click', openStudioModal);
    document.querySelectorAll('[data-open-studio-trigger]').forEach(btn => btn.addEventListener('click', openStudioModal));
    studioModal?.querySelectorAll('[data-studio-close]').forEach(btn => btn.addEventListener('click', closeStudioModal));

    // Chọn bố cục ghép ảnh
    document.getElementById('studio-layout-pills')?.addEventListener('click', event => {
      const btn = event.target.closest('[data-studio-layout]');
      if (!btn) return;
      studioState.layout = btn.dataset.studioLayout || '1';
      document.querySelectorAll('[data-studio-layout]').forEach(b => b.classList.toggle('is-active', b === btn));
      updatePhotoSlotVisibility();
      renderStudioCanvas();
    });

    // Chọn khung thẻ ảnh
    document.getElementById('studio-frame-pills')?.addEventListener('click', event => {
      const btn = event.target.closest('[data-studio-frame]');
      if (!btn) return;
      studioState.frame = btn.dataset.studioFrame || 'editorial';
      document.querySelectorAll('[data-studio-frame]').forEach(b => b.classList.toggle('is-active', b === btn));
      renderStudioCanvas();
    });

    // Tải ảnh vào từng ô ghép
    [0, 1, 2].forEach(slotIdx => {
      const pickBtn = document.querySelector(`[data-slot-pick="${slotIdx}"]`);
      const fileInp = document.getElementById(`studio-file-${slotIdx}`);
      const statusEl = document.getElementById(`studio-slot-status-${slotIdx}`);
      pickBtn?.addEventListener('click', () => fileInp?.click());
      fileInp?.addEventListener('change', () => {
        const file = fileInp.files && fileInp.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            studioState.photos[slotIdx] = img;
            if (statusEl) statusEl.textContent = file.name.slice(0, 22);
            renderStudioCanvas();
          };
          img.src = String(reader.result || '');
        };
        reader.readAsDataURL(file);
        fileInp.value = '';
      });
    });

    // Thêm sticker lên Canvas
    document.getElementById('studio-sticker-palette')?.addEventListener('click', event => {
      const btn = event.target.closest('[data-add-sticker]');
      if (!btn) return;
      const offset = (studioState.stickers.length % 5) * 32;
      studioState.stickers.push({
        type: btn.dataset.addSticker,
        x: 720 - offset,
        y: 170 + offset,
        scale: 1
      });
      studioState.selectedStickerIdx = studioState.stickers.length - 1;
      renderStudioCanvas();
    });

    // Kéo thả sticker bằng chuột / chạm tay trên Canvas
    function getCanvasCoords(evt) {
      const rect = studioCanvas.getBoundingClientRect();
      const clientX = evt.touches ? evt.touches[0].clientX : evt.clientX;
      const clientY = evt.touches ? evt.touches[0].clientY : evt.clientY;
      return {
        x: ((clientX - rect.left) / rect.width) * studioCanvas.width,
        y: ((clientY - rect.top) / rect.height) * studioCanvas.height
      };
    }

    function handleCanvasDown(evt) {
      if (!studioCanvas) return;
      const pos = getCanvasCoords(evt);
      let hit = -1;
      for (let i = studioState.stickers.length - 1; i >= 0; i -= 1) {
        const st = studioState.stickers[i];
        const radius = 78 * st.scale;
        if (Math.hypot(pos.x - st.x, pos.y - st.y) <= radius) {
          hit = i;
          break;
        }
      }
      studioState.selectedStickerIdx = hit;
      if (hit >= 0) {
        studioState.dragging = true;
        studioState.dragOffsetX = pos.x - studioState.stickers[hit].x;
        studioState.dragOffsetY = pos.y - studioState.stickers[hit].y;
        if (evt.cancelable) evt.preventDefault();
      }
      renderStudioCanvas();
    }

    function handleCanvasMove(evt) {
      if (!studioState.dragging || studioState.selectedStickerIdx < 0) return;
      if (evt.cancelable) evt.preventDefault();
      const pos = getCanvasCoords(evt);
      const st = studioState.stickers[studioState.selectedStickerIdx];
      st.x = Math.max(60, Math.min(studioCanvas.width - 60, pos.x - studioState.dragOffsetX));
      st.y = Math.max(60, Math.min(studioCanvas.height - 60, pos.y - studioState.dragOffsetY));
      renderStudioCanvas();
    }

    function handleCanvasUp() {
      studioState.dragging = false;
    }

    studioCanvas?.addEventListener('mousedown', handleCanvasDown);
    window.addEventListener('mousemove', handleCanvasMove);
    window.addEventListener('mouseup', handleCanvasUp);
    studioCanvas?.addEventListener('touchstart', handleCanvasDown, { passive: false });
    window.addEventListener('touchmove', handleCanvasMove, { passive: false });
    window.addEventListener('touchend', handleCanvasUp);

    document.getElementById('btn-sticker-smaller')?.addEventListener('click', () => {
      const st = studioState.stickers[studioState.selectedStickerIdx];
      if (!st) return;
      st.scale = Math.max(0.55, Number((st.scale - 0.12).toFixed(2)));
      renderStudioCanvas();
    });

    document.getElementById('btn-sticker-bigger')?.addEventListener('click', () => {
      const st = studioState.stickers[studioState.selectedStickerIdx];
      if (!st) return;
      st.scale = Math.min(1.8, Number((st.scale + 0.12).toFixed(2)));
      renderStudioCanvas();
    });

    document.getElementById('btn-sticker-remove')?.addEventListener('click', () => {
      if (studioState.selectedStickerIdx < 0) return;
      studioState.stickers.splice(studioState.selectedStickerIdx, 1);
      studioState.selectedStickerIdx = -1;
      renderStudioCanvas();
    });

    [studioArtistSelect, studioTitleInput, studioCaptionInput, studioTextPos, studioTextAlign].forEach(el => {
      el?.addEventListener('input', () => renderStudioCanvas());
      el?.addEventListener('change', () => renderStudioCanvas());
    });

    // Tải ảnh PNG trực tiếp
    document.getElementById('btn-studio-download')?.addEventListener('click', () => {
      if (!studioCanvas) return;
      renderStudioCanvas(true);
      const a = document.createElement('a');
      a.href = studioCanvas.toDataURL('image/png');
      a.download = `the-anh-nghe-nhan-viet-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      renderStudioCanvas(false);
    });

    // Chia sẻ trực tiếp Thẻ ảnh PNG qua Web Share API (fallback sao chép ảnh/liên kết)
    document.getElementById('btn-studio-share')?.addEventListener('click', async () => {
      if (!studioCanvas) return;
      renderStudioCanvas(true);
      const titleText = (studioTitleInput?.value || '').trim() || 'Thẻ ảnh di sản — Nghệ nhân Việt';
      try {
        const blob = await new Promise(resolve => studioCanvas.toBlob(resolve, 'image/png'));
        renderStudioCanvas(false);
        if (!blob) return;

        const file = new File([blob], `the-anh-nghe-nhan-viet-${Date.now()}.png`, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: titleText,
            text: 'Kỷ niệm khám phá làng nghề truyền thống tại Nghệ nhân Việt'
          });
          return;
        }
        if (navigator.clipboard && window.ClipboardItem) {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          if (studioStatusMsg) studioStatusMsg.textContent = 'Đã sao chép thẻ ảnh vào bộ nhớ tạm — bạn có thể dán (Ctrl+V) để gửi ngay!';
          window.NNVWebAPIs?.showToast?.('Đã sao chép thẻ ảnh vào bộ nhớ tạm!');
          return;
        }
        // Fallback cuối cùng: tự động tải xuống
        const url = URL.createObjectURL(blob);
        Object.assign(document.createElement('a'), { href: url, download: file.name }).click();
        URL.revokeObjectURL(url);
        if (studioStatusMsg) studioStatusMsg.textContent = 'Trình duyệt chưa hỗ trợ chia sẻ trực tiếp — đã tải thẻ ảnh (.png) về máy.';
      } catch (err) {
        renderStudioCanvas(false);
        if (err && err.name === 'AbortError') return;
        if (studioStatusMsg) studioStatusMsg.textContent = 'Không thể chia sẻ trực tiếp lúc này, bạn có thể dùng nút Tải ảnh (.png).';
      }
    });

    // Lưu bản thiết kế nén nhẹ vào Không gian di sản (localStorage)
    document.getElementById('btn-studio-save')?.addEventListener('click', () => {
      if (!studioCanvas) return;
      renderStudioCanvas(true);
      // Tạo bản nén nhẹ 640x800 JPEG để lưu bền trong localStorage mà không tràn 5MB
      const thumb = document.createElement('canvas');
      thumb.width = 640;
      thumb.height = 800;
      thumb.getContext('2d').drawImage(studioCanvas, 0, 0, 640, 800);
      const dataUrl = thumb.toDataURL('image/jpeg', 0.8);
      renderStudioCanvas(false);

      const data = window.NgheNhanVietData || window.NepVietData || {};
      const artistId = Number(studioArtistSelect?.value || 0);
      const artist = (data.artists || []).find(a => Number(a.id) === artistId) || null;
      const list = readJson(MEMORIES_KEY, []);
      const next = Array.isArray(list) ? list : [];
      next.unshift({
        id: `mem-${Date.now()}`,
        photo: dataUrl,
        title: (studioTitleInput?.value || '').trim() || 'Thẻ ảnh di sản',
        caption: (studioCaptionInput?.value || '').trim(),
        craftLabel: artist ? `${artist.craft} · ${artist.province}` : 'Di sản & Làng nghề Việt',
        createdAt: formatDateTime(new Date())
      });
      writeJson(MEMORIES_KEY, next.slice(0, 12));
      renderTouristMemories();
      closeStudioModal();
    });

    function renderTouristMemories() {
      const grid = document.getElementById('tourist-memories-grid');
      const emptyEl = document.getElementById('tourist-memories-empty');
      if (!grid) return;

      const list = readJson(MEMORIES_KEY, []);
      const valid = Array.isArray(list) ? list : [];
      if (emptyEl) emptyEl.hidden = valid.length > 0;
      if (!valid.length) {
        grid.innerHTML = '';
        return;
      }

      grid.innerHTML = valid
        .map(m => `
          <article class="memory-card">
            <div class="memory-card-photo is-postcard">
              <img src="${escapeHtml(m.photo)}" alt="${escapeHtml(m.title)}">
            </div>
            <div class="memory-card-body">
              <span class="memory-time">${escapeHtml(m.createdAt || '')}</span>
              <div class="memory-card-actions">
                <button type="button" class="memory-action-btn is-primary" data-memory-download="${escapeHtml(m.id)}">Tải ảnh</button>
                <button type="button" class="memory-action-btn" data-memory-share="${escapeHtml(m.id)}">Chia sẻ</button>
                <button type="button" class="memory-action-btn is-danger" data-memory-delete="${escapeHtml(m.id)}">Xóa</button>
              </div>
            </div>
          </article>
        `)
        .join('');
    }

    document.getElementById('tourist-memories-grid')?.addEventListener('click', async event => {
      const dlBtn = event.target.closest('[data-memory-download]');
      if (dlBtn) {
        const found = readJson(MEMORIES_KEY, []).find(m => m.id === dlBtn.dataset.memoryDownload);
        if (!found) return;
        const a = document.createElement('a');
        a.href = found.photo;
        a.download = `the-anh-nghe-nhan-viet-${Date.now()}.jpg`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        return;
      }

      const shareBtn = event.target.closest('[data-memory-share]');
      if (shareBtn) {
        const found = readJson(MEMORIES_KEY, []).find(m => m.id === shareBtn.dataset.memoryShare);
        if (!found) return;
        const shareText = `${found.title}${found.caption ? `\n“${found.caption}”` : ''}\n— ${found.craftLabel} | Nghệ nhân Việt\n#NgheNhanViet #DiSanLangNghe #DuLichCongDong`;
        if (navigator.share) {
          try {
            await navigator.share({ title: found.title, text: shareText });
            return;
          } catch {}
        }
        try {
          await navigator.clipboard.writeText(shareText);
          const prev = shareBtn.textContent;
          shareBtn.textContent = 'Đã sao chép!';
          setTimeout(() => { shareBtn.textContent = prev; }, 2200);
        } catch {}
        return;
      }

      const delBtn = event.target.closest('[data-memory-delete]');
      if (delBtn) {
        const next = readJson(MEMORIES_KEY, []).filter(m => m.id !== delBtn.dataset.memoryDelete);
        writeJson(MEMORIES_KEY, next);
        renderTouristMemories();
      }
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && studioModal && !studioModal.hidden) {
        closeStudioModal();
      }
    });

    function refreshAllTouristViews() {
      updateTouristStats();
      enhanceAndFilterHistory();
      renderTouristReviews();
      renderSupportHistory();
      renderHeritageJourney();
      renderTouristMemories();
    }

    [
      'ngheNhanViet:favoritesChanged',
      'ngheNhanViet:productFavoritesChanged',
      'ngheNhanViet:experienceFavoritesChanged',
      'ngheNhanViet:experienceBookingsChanged',
      'ngheNhanViet:productOrdersChanged'
    ].forEach(evtName => {
      document.addEventListener(evtName, () => {
        setTimeout(refreshAllTouristViews, 0);
      });
    });

    renderProfileUI();
    // Chạy sau 1 tick để luutam.js render xong các thẻ yêu thích/đơn hàng ban đầu
    setTimeout(refreshAllTouristViews, 0);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupMeDashboard, { once: true });
  } else {
    setupMeDashboard();
  }
})();

/* =========================================================
   LÕI PHÂN QUYỀN 3 VAI TRÒ & KHÔNG GIAN CHUNG (window.ToiApp)
========================================================= */
(() => {
  'use strict';

  const SESSION_KEY = 'ngheNhanViet.authSession';
  const ORDER_KEY = 'ngheNhanViet.productOrders';
  const BOOKING_KEY = 'ngheNhanViet.experienceBookings';
  const WORKSHOP_KEY = 'ngheNhanViet.artisanWorkshopSettings';
  const ARTISAN_PROFILE_KEY = 'ngheNhanViet.artisanProfileOverrides';
  const ARTISAN_PRODUCT_KEY = 'ngheNhanViet.artisanProductOverrides';
  const ARTISAN_EXP_KEY = 'ngheNhanViet.artisanExperienceOverrides';
  const REPLY_KEY = 'ngheNhanViet.artisanReviewReplies';
  const MODERATION_KEY = 'ngheNhanViet.reviewModeration';
  const QUESTIONS_KEY = 'ngheNhanViet.savedQuestions';
  const USERS_KEY = 'ngheNhanViet.customAccounts';
  const LOGS_KEY = 'ngheNhanViet.adminActivityLogs';
  const PROFILE_KEY = 'ngheNhanViet.userProfile';

  const DEFAULT_PRODUCT_PRICES = {
    1: '7.500.000 – 10.000.000 VNĐ / chiếc (tùy kích thước)',
    2: '3.500.000 – 15.000.000 VNĐ / tác phẩm độc bản',
    3: '100.000 – 650.000 VNĐ / bức (tranh tờ điệp hoặc đóng khung)',
    4: '2.500.000 – 12.000.000 VNĐ / tác phẩm (tùy kích thước và loại gỗ)',
    5: '35.000 – 250.000 VNĐ / cành hoặc bó (tùy mẫu hoa)',
    6: '850.000 – 4.500.000 VNĐ / bộ (tùy chất liệu đồng, nhôm hoặc bạc)',
    7: '350.000 – 950.000 VNĐ / tấm (tùy hoa văn và chất sợi)',
    8: '450.000 – 1.800.000 VNĐ / chiếc (tùy mẫu mặt nạ hoặc mão)',
    9: '450.000 – 2.200.000 VNĐ / sản phẩm hoặc tấm vải'
  };

  const DEFAULT_EXP_PRICES = {
    1: '150.000 – 300.000 VNĐ / người (kèm thực hành rút tơ sen)',
    2: '200.000 – 350.000 VNĐ / người (đã gồm vật liệu & sản phẩm mang về)',
    3: '80.000 – 150.000 VNĐ / người (kèm giấy điệp & tự in tranh mang về)',
    4: '100.000 – 200.000 VNĐ / người (đã gồm phôi gỗ thực hành chạm khắc)',
    5: '80.000 – 150.000 VNĐ / người (tự tay làm hoa sen giấy mang về)',
    6: 'Miễn phí tham quan · 100.000 – 150.000 VNĐ / người (trải nghiệm gò chạm)',
    7: 'Miễn phí tham quan · 100.000 – 200.000 VNĐ / người (dệt thử & mặc trang phục Chăm)',
    8: '100.000 – 180.000 VNĐ / người (kèm phôi mặt nạ & màu vẽ thực hành)',
    9: 'Miễn phí tham quan · 120.000 – 200.000 VNĐ / người (trải nghiệm vẽ sáp ong & nhuộm chàm)'
  };

  function getData() {
    return window.NgheNhanVietData || {};
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function readSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    } catch (error) {
      return null;
    }
  }

  function saveSession(user) {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    } catch (error) {
      console.warn('Không lưu được phiên đăng nhập mô phỏng:', error);
    }
  }

  function clearSession() {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch (error) {
      console.warn(error);
    }
  }

  function readJson(key, fallback) {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || 'null');
      return parsed ?? fallback;
    } catch (error) {
      return fallback;
    }
  }

  function writeJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (error) {
      console.warn(error);
    }
  }

  function pushAdminLog(actionText) {
    const logs = readJson(LOGS_KEY, []);
    const now = new Date();
    const timeStr = new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }).format(now);
    logs.unshift({ time: timeStr, text: actionText });
    writeJson(LOGS_KEY, logs.slice(0, 40));
  }

  function getLocalStorageSizeText() {
    try {
      let totalChars = 0;
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i) || '';
        const v = localStorage.getItem(k) || '';
        totalChars += k.length + v.length;
      }
      const kb = ((totalChars * 2) / 1024).toFixed(1);
      return `Đang dùng ~${kb} KB / 5.120 KB (${localStorage.length} khóa dữ liệu)`;
    } catch (err) {
      return 'LocalStorage hoạt động bình thường';
    }
  }

  function applyArtisanOverridesToData() {
    const data = getData();
    const profMap = readJson(ARTISAN_PROFILE_KEY, {});
    const prodMap = readJson(ARTISAN_PRODUCT_KEY, {});
    const expMap = readJson(ARTISAN_EXP_KEY, {});

    if (Array.isArray(data.artists)) {
      data.artists.forEach(a => {
        if (profMap[a.id]) {
          Object.assign(a, profMap[a.id]);
        }
      });
    }
    if (Array.isArray(data.products)) {
      data.products.forEach(p => {
        if (!p.price && DEFAULT_PRODUCT_PRICES[p.id]) {
          p.price = DEFAULT_PRODUCT_PRICES[p.id];
        }
        if (prodMap[p.id]) {
          Object.assign(p, prodMap[p.id]);
        }
      });
    }
    if (Array.isArray(data.experiences)) {
      data.experiences.forEach(e => {
        if (!e.price && DEFAULT_EXP_PRICES[e.id]) {
          e.price = DEFAULT_EXP_PRICES[e.id];
        }
        if (expMap[e.id]) {
          Object.assign(e, expMap[e.id]);
        }
      });
    }
  }

  applyArtisanOverridesToData();

  const ToiApp = {
    KEYS: {
      SESSION_KEY,
      ORDER_KEY,
      BOOKING_KEY,
      WORKSHOP_KEY,
      ARTISAN_PROFILE_KEY,
      ARTISAN_PRODUCT_KEY,
      ARTISAN_EXP_KEY,
      REPLY_KEY,
      MODERATION_KEY,
      QUESTIONS_KEY,
      USERS_KEY,
      LOGS_KEY,
      PROFILE_KEY
    },
    DEFAULT_PRODUCT_PRICES,
    DEFAULT_EXP_PRICES,
    getData,
    escapeHtml,
    readSession,
    saveSession,
    clearSession,
    readJson,
    writeJson,
    pushAdminLog,
    getLocalStorageSizeText,
    applyArtisanOverridesToData,
    _ready: false,
    _artisanInited: false,
    _adminInited: false,
    // Các hàm sẽ được nạp bởi toi-nn.js và toi-admin.js
    initArtisan: null,
    renderArtisanDashboard: null,
    activateArtisanTab: null,
    initAdmin: null,
    renderAdminDashboard: null,
    activateAdminTab: null,
    closeAdminReportModal: () => {},
    registerArtisan(fn) {
      this.initArtisan = fn;
      if (this._ready && !this._artisanInited) {
        this._artisanInited = true;
        fn();
        this.renderSessionState?.();
      }
    },
    registerAdmin(fn) {
      this.initAdmin = fn;
      if (this._ready && !this._adminInited) {
        this._adminInited = true;
        fn();
        this.renderSessionState?.();
      }
    }
  };

  window.ToiApp = ToiApp;

  function setupAuthAndRoleWorkspaces() {
    const modal = document.getElementById('auth-modal');
    if (!modal) return;

    applyArtisanOverridesToData();

    const data = getData();
    const artists = Array.isArray(data.artists) ? data.artists : [];
    const products = Array.isArray(data.products) ? data.products : [];
    const experiences = Array.isArray(data.experiences) ? data.experiences : [];

    const loginPanel = document.getElementById('auth-login-panel');
    const registerPanel = document.getElementById('auth-register-panel');
    const loginForm = document.getElementById('demo-login-form');
    const registerForm = document.getElementById('demo-register-form');

    const welcomeHeading = document.getElementById('me-welcome-title') || document.querySelector('.me-welcome-text h1');
    const welcomeDesc = document.getElementById('me-welcome-desc') || document.querySelector('.me-welcome-text p');
    const verifiedPill = document.getElementById('artisan-verified-pill');
    const adminPill = document.getElementById('admin-verified-pill');
    const authActions = document.querySelector('.me-auth-actions');

    const touristDashboard = document.getElementById('tourist-dashboard');
    const artisanDashboard = document.getElementById('artisan-dashboard');
    const adminDashboard = document.getElementById('admin-dashboard');

    const loginPickerWrap = document.getElementById('login-artisan-picker-wrap');
    const registerPickerWrap = document.getElementById('register-artisan-picker-wrap');
    const loginArtistSelect = document.getElementById('login-artist-select');
    const registerArtistSelect = document.getElementById('register-artist-select');
    const adminArtistFilter = document.getElementById('admin-artist-filter');
    const loginEmailInput = document.getElementById('login-email-input');

    const txSearchInput = document.getElementById('admin-tx-search');
    const txStatusSelect = document.getElementById('admin-tx-status');
    const userRoleFilter = document.getElementById('admin-user-role-filter');
    const addUserForm = document.getElementById('admin-add-user-form');

    const artisanOrderSearch = document.getElementById('artisan-order-search');
    const artisanOrderStatusFilter = document.getElementById('artisan-order-status-filter');
    const artisanBookingSearch = document.getElementById('artisan-booking-search');
    const artisanBookingStatusFilter = document.getElementById('artisan-booking-status-filter');

    const artistOptionsHtml = artists
      .map(a => `<option value="${a.id}">${escapeHtml(a.name)} — ${escapeHtml(a.craft)} (${escapeHtml(a.province)})</option>`)
      .join('');

    if (loginArtistSelect) loginArtistSelect.innerHTML = artistOptionsHtml;
    if (registerArtistSelect) registerArtistSelect.innerHTML = artistOptionsHtml;

    function makeSlugEmail(nameStr) {
      const slug = String(nameStr || 'user')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/gi, 'd')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
      return `${slug}@nghenhanviet.vn`;
    }

    function autoFillDemoEmailByRole(role, artistId) {
      if (!loginEmailInput) return;
      if (role === 'admin') {
        loginEmailInput.value = 'admin@nghenhanviet.vn';
        return;
      }
      if (role === 'artisan') {
        const artist = artists.find(a => Number(a.id) === Number(artistId)) || artists[0];
        if (!artist) return;
        loginEmailInput.value = makeSlugEmail(artist.name);
      }
    }

    function bindRoleRadios(formEl, pickerWrap) {
      if (!formEl) return;
      const radios = Array.from(formEl.querySelectorAll('input[name="role"]'));
      const labels = Array.from(formEl.querySelectorAll('.auth-role-option'));

      radios.forEach(radio => {
        radio.addEventListener('change', () => {
          const isArtisan = radio.value === 'artisan' && radio.checked;
          labels.forEach(lbl => {
            const inp = lbl.querySelector('input[name="role"]');
            lbl.classList.toggle('is-selected', Boolean(inp && inp.checked));
          });
          if (pickerWrap) {
            pickerWrap.hidden = !isArtisan;
          }
          if (formEl === loginForm && radio.checked) {
            autoFillDemoEmailByRole(radio.value, loginArtistSelect?.value || 1);
          }
        });
      });
    }

    bindRoleRadios(loginForm, loginPickerWrap);
    bindRoleRadios(registerForm, registerPickerWrap);

    loginArtistSelect?.addEventListener('change', () => {
      autoFillDemoEmailByRole('artisan', loginArtistSelect.value);
    });

    function clearMessages() {
      modal.querySelectorAll('.auth-message').forEach(msg => {
        msg.textContent = '';
        msg.classList.remove('error');
      });
    }

    function switchPanel(mode) {
      const isRegister = mode === 'register';
      if (loginPanel) loginPanel.hidden = isRegister;
      if (registerPanel) registerPanel.hidden = !isRegister;
      clearMessages();

      requestAnimationFrame(() => {
        const activePanel = isRegister ? registerPanel : loginPanel;
        activePanel?.querySelector('input:not([type="radio"])')?.focus();
      });
    }

    function openModal(mode) {
      switchPanel(mode || 'login');
      modal.hidden = false;
      modal.setAttribute('aria-hidden', 'false');
      document.body.classList.add('auth-modal-open');
    }

    function closeModal() {
      modal.hidden = true;
      modal.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('auth-modal-open');
      clearMessages();
    }

    function getActiveArtisan(session) {
      if (!artists.length) return null;
      if (session?.artistId) {
        const byId = artists.find(a => Number(a.id) === Number(session.artistId));
        if (byId) return byId;
      }
      if (session?.name) {
        const byName = artists.find(a => a.name.toLowerCase() === String(session.name).toLowerCase());
        if (byName) return byName;
      }
      if (session?.email) {
        const byEmail = artists.find(a => makeSlugEmail(a.name) === String(session.email).toLowerCase());
        if (byEmail) return byEmail;
      }
      return artists[0];
    }

    function isBookingOfArtist(booking, artist) {
      if (!booking || !artist) return false;
      if (Number(booking.artistId) === Number(artist.id)) return true;
      const exp = experiences.find(e => Number(e.id) === Number(booking.experienceId));
      return Boolean(exp && Number(exp.artistId) === Number(artist.id));
    }

    function isOrderOfArtist(order, artist) {
      if (!order || !artist) return false;
      if (Number(order.artistId) === Number(artist.id)) return true;
      if (Number(order.productId) === Number(artist.productId)) return true;
      const prod = products.find(p => Number(p.id) === Number(order.productId));
      return Boolean(prod && Number(prod.artistId) === Number(artist.id));
    }

    function resolveBookingArtist(booking) {
      return (
        artists.find(a => isBookingOfArtist(booking, a)) ||
        artists.find(a => Number(a.id) === Number(booking?.artistId)) ||
        null
      );
    }

    function resolveOrderArtist(order) {
      return (
        artists.find(a => isOrderOfArtist(order, a)) ||
        artists.find(a => Number(a.id) === Number(order?.artistId)) ||
        null
      );
    }

    function refreshRoleSelectCounts() {
      const allBookings = readJson(BOOKING_KEY, []);
      const allOrders = readJson(ORDER_KEY, []);

      const optionsWithCounts = artists
        .map(a => {
          const bCount = allBookings.filter(b => isBookingOfArtist(b, a)).length;
          const oCount = allOrders.filter(o => isOrderOfArtist(o, a)).length;
          const total = bCount + oCount;
          const suffix = total > 0 ? ` (${oCount} đơn · ${bCount} lịch)` : '';
          return `<option value="${a.id}">${escapeHtml(a.name)} — ${escapeHtml(a.craft)}${escapeHtml(suffix)}</option>`;
        })
        .join('');

      [loginArtistSelect, registerArtistSelect].forEach(sel => {
        if (!sel) return;
        const prev = sel.value || '1';
        sel.innerHTML = optionsWithCounts;
        sel.value = String(prev);
      });

      if (adminArtistFilter) {
        const prevFilter = adminArtistFilter.value || 'all';
        adminArtistFilter.innerHTML =
          `<option value="all">Tất cả 9 xưởng nghệ nhân (Toàn hệ thống · ${allOrders.length} đơn · ${allBookings.length} lịch)</option>` +
          optionsWithCounts;
        adminArtistFilter.value = prevFilter;
      }
    }

    function refreshActiveRoleDashboard() {
      const session = readSession();
      if (session?.role === 'admin') {
        ToiApp.renderAdminDashboard?.();
      } else if (session?.role === 'artisan') {
        ToiApp.renderArtisanDashboard?.(session);
      }
    }

    // Chia sẻ ngữ cảnh DOM & hàm tiện ích cho toi-artisan.js và toi-admin.js
    Object.assign(ToiApp, {
      data,
      artists,
      products,
      experiences,
      dom: {
        modal,
        touristDashboard,
        artisanDashboard,
        adminDashboard,
        adminArtistFilter,
        txSearchInput,
        txStatusSelect,
        userRoleFilter,
        addUserForm,
        artisanOrderSearch,
        artisanOrderStatusFilter,
        artisanBookingSearch,
        artisanBookingStatusFilter
      },
      makeSlugEmail,
      getActiveArtisan,
      isBookingOfArtist,
      isOrderOfArtist,
      resolveBookingArtist,
      resolveOrderArtist,
      refreshRoleSelectCounts,
      refreshActiveRoleDashboard,
      openModal,
      closeModal
    });

    /* =====================================================
       3. ĐỒNG BỘ GIAO DIỆN THEO VAI TRÒ ĐĂNG NHẬP
    ===================================================== */
    function renderSessionState() {
      const session = readSession();
      if (!authActions) return;

      const role = session?.role || 'tourist';
      const isLogged = Boolean(session && (session.name || session.email));
      const isArtisan = isLogged && role === 'artisan';
      const isAdmin = isLogged && role === 'admin';

      if (touristDashboard) touristDashboard.hidden = isArtisan || isAdmin;
      if (artisanDashboard) artisanDashboard.hidden = !isArtisan;
      if (adminDashboard) adminDashboard.hidden = !isAdmin;

      document.body.classList.toggle('role-artisan', isArtisan);
      document.body.classList.toggle('role-admin', isAdmin);
      document.body.classList.toggle('role-tourist', !isArtisan && !isAdmin);

      if (verifiedPill) verifiedPill.hidden = !isArtisan;
      if (adminPill) adminPill.hidden = !isAdmin;

      const heroStatsEl = document.getElementById('tourist-hero-stats');
      const roleKickerEl = document.getElementById('me-role-kicker');
      if (heroStatsEl) heroStatsEl.hidden = isArtisan || isAdmin;
      if (roleKickerEl) {
        roleKickerEl.textContent = isAdmin
          ? 'Quản trị hệ thống'
          : isArtisan
          ? 'Không gian nghệ nhân'
          : 'Không gian du khách';
      }

      if (isLogged) {
        if (isAdmin) {
          if (welcomeHeading) {
            welcomeHeading.textContent = 'Ban Quản Lý · Nghệ nhân Việt';
          }
          if (welcomeDesc) {
            welcomeDesc.hidden = false;
            welcomeDesc.textContent = 'Không gian làm việc quản trị hệ thống: theo dõi số liệu, đơn đặt hàng, lịch trải nghiệm, tài khoản và dữ liệu 9 làng nghề.';
          }
          authActions.innerHTML = `
            <button class="button button-dark" type="button" id="demo-logout-btn">
              Đăng xuất
            </button>
          `;
          ToiApp.renderAdminDashboard?.();
        } else if (isArtisan) {
          const artist = getActiveArtisan(session);
          if (welcomeHeading) {
            welcomeHeading.textContent = `Xin chào nghệ nhân ${artist ? artist.name : session.name}`;
          }
          if (welcomeDesc) {
            welcomeDesc.textContent = `Không gian quản lý hồ sơ, sản phẩm thủ công và lịch đón khách trải nghiệm tại ${artist ? artist.place : 'làng nghề'}.`;
          }
          authActions.innerHTML = `
            <button class="button button-dark" type="button" id="demo-logout-btn">
              Đăng xuất
            </button>
          `;
          ToiApp.renderArtisanDashboard?.(session);
        } else {
          const displayName = session.name || session.email.split('@')[0];
          if (welcomeHeading) {
            welcomeHeading.textContent = `Xin chào, ${displayName}`;
          }
          if (welcomeDesc) {
            welcomeDesc.hidden = false;
            welcomeDesc.textContent = 'Không gian lưu giữ bộ sưu tập yêu thích và lịch trình trải nghiệm làng nghề của bạn.';
          }
          authActions.innerHTML = `
            <button class="button button-outline" type="button" id="demo-logout-btn">
              Đăng xuất
            </button>
          `;
        }

        document.getElementById('demo-logout-btn')?.addEventListener('click', () => {
          clearSession();
          window.location.reload();
        });
      } else {
        if (welcomeHeading) {
          welcomeHeading.textContent = 'Xin chào';
        }
        if (welcomeDesc) {
          welcomeDesc.hidden = false;
          welcomeDesc.textContent = 'Không gian lưu giữ bộ sưu tập yêu thích và lịch trình trải nghiệm làng nghề của bạn.';
        }
      }
    }

    ToiApp.renderSessionState = renderSessionState;

    // Đánh dấu lõi đã sẵn sàng để toi-nn.js / toi-admin.js (chạy sau do defer) tự khởi tạo ngay
    ToiApp._ready = true;
    if (ToiApp.initArtisan && !ToiApp._artisanInited) {
      ToiApp._artisanInited = true;
      ToiApp.initArtisan();
    }
    if (ToiApp.initAdmin && !ToiApp._adminInited) {
      ToiApp._adminInited = true;
      ToiApp.initAdmin();
    }

    // Xử lý sự kiện chung: Mở/đóng Auth modal & Duyệt/Xóa đơn hàng, lịch hẹn (dùng cho cả Nghệ nhân & Admin)
    document.addEventListener('click', event => {
      const openBtn = event.target.closest('[data-auth-open]');
      if (openBtn) {
        event.preventDefault();
        openModal(openBtn.dataset.authOpen);
        return;
      }

      const switchBtn = event.target.closest('[data-auth-switch]');
      if (switchBtn) {
        event.preventDefault();
        switchPanel(switchBtn.dataset.authSwitch);
        return;
      }

      const closeBtn = event.target.closest('[data-auth-close]');
      if (closeBtn) {
        event.preventDefault();
        closeModal();
        return;
      }

      const approveBookingBtn = event.target.closest('[data-artisan-approve-booking]');
      if (approveBookingBtn) {
        const id = approveBookingBtn.dataset.artisanApproveBooking;
        const list = readJson(BOOKING_KEY, []).map(item =>
          String(item.bookingId) === String(id)
            ? { ...item, status: 'approved', statusLabel: '✓ Nghệ nhân đã duyệt lịch' }
            : item
        );
        writeJson(BOOKING_KEY, list);
        pushAdminLog(`Đã duyệt lịch hẹn trải nghiệm mã #${id}.`);
        document.dispatchEvent(new CustomEvent('ngheNhanViet:experienceBookingsChanged'));
        refreshActiveRoleDashboard();
        return;
      }

      const deleteBookingBtn = event.target.closest('[data-artisan-delete-booking]');
      if (deleteBookingBtn) {
        const id = deleteBookingBtn.dataset.artisanDeleteBooking;
        const list = readJson(BOOKING_KEY, []).filter(item => String(item.bookingId) !== String(id));
        writeJson(BOOKING_KEY, list);
        pushAdminLog(`Đã xóa lịch hẹn trải nghiệm mã #${id}.`);
        document.dispatchEvent(new CustomEvent('ngheNhanViet:experienceBookingsChanged'));
        refreshActiveRoleDashboard();
        return;
      }

      const confirmOrderBtn = event.target.closest('[data-artisan-confirm-order]');
      if (confirmOrderBtn) {
        const id = confirmOrderBtn.dataset.artisanConfirmOrder;
        const list = readJson(ORDER_KEY, []).map(item =>
          String(item.orderId) === String(id)
            ? { ...item, status: 'confirmed', statusLabel: '✓ Nghệ nhân đã xác nhận' }
            : item
        );
        writeJson(ORDER_KEY, list);
        pushAdminLog(`Đã xác nhận đơn đặt hàng mã #${id}.`);
        document.dispatchEvent(new CustomEvent('ngheNhanViet:productOrdersChanged'));
        refreshActiveRoleDashboard();
        return;
      }

      const craftOrderBtn = event.target.closest('[data-artisan-craft-order]');
      if (craftOrderBtn) {
        const id = craftOrderBtn.dataset.artisanCraftOrder;
        const list = readJson(ORDER_KEY, []).map(item =>
          String(item.orderId) === String(id)
            ? { ...item, status: 'crafting', statusLabel: '🏺 Đang chế tác & đóng gói' }
            : item
        );
        writeJson(ORDER_KEY, list);
        pushAdminLog(`Chuyển đơn hàng mã #${id} sang trạng thái Đang chế tác.`);
        document.dispatchEvent(new CustomEvent('ngheNhanViet:productOrdersChanged'));
        refreshActiveRoleDashboard();
        return;
      }

      const deleteOrderBtn = event.target.closest('[data-artisan-delete-order]');
      if (deleteOrderBtn) {
        const id = deleteOrderBtn.dataset.artisanDeleteOrder;
        const list = readJson(ORDER_KEY, []).filter(item => String(item.orderId) !== String(id));
        writeJson(ORDER_KEY, list);
        pushAdminLog(`Đã xóa đơn đặt sản phẩm mã #${id}.`);
        document.dispatchEvent(new CustomEvent('ngheNhanViet:productOrdersChanged'));
        refreshActiveRoleDashboard();
      }
    });

    document.addEventListener('submit', event => {
      const bookingReplyForm = event.target.closest('.artisan-booking-reply-form');
      if (bookingReplyForm) {
        event.preventDefault();
        const bid = bookingReplyForm.dataset.bookingReplyId;
        const inp = bookingReplyForm.querySelector('input[name="artisanBookingNote"]');
        const noteText = String(inp?.value || '').trim();
        if (!bid || !noteText) return;
        const nowStr = new Intl.DateTimeFormat('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric'
        }).format(new Date());
        const list = readJson(BOOKING_KEY, []).map(item =>
          String(item.bookingId) === String(bid)
            ? {
                ...item,
                artisanNote: noteText,
                artisanReplyAt: nowStr,
                status: 'approved',
                statusLabel: '✓ Nghệ nhân đã duyệt lịch & phản hồi'
              }
            : item
        );
        writeJson(BOOKING_KEY, list);
        pushAdminLog(`Nghệ nhân đã gửi phản hồi & xác nhận lịch trải nghiệm mã #${bid}.`);
        document.dispatchEvent(new CustomEvent('ngheNhanViet:experienceBookingsChanged'));
        refreshActiveRoleDashboard();
        return;
      }

      const orderReplyForm = event.target.closest('.artisan-order-reply-form');
      if (orderReplyForm) {
        event.preventDefault();
        const oid = orderReplyForm.dataset.orderReplyId;
        const inp = orderReplyForm.querySelector('input[name="artisanOrderNote"]');
        const noteText = String(inp?.value || '').trim();
        if (!oid || !noteText) return;
        const nowStr = new Intl.DateTimeFormat('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric'
        }).format(new Date());
        const list = readJson(ORDER_KEY, []).map(item =>
          String(item.orderId) === String(oid)
            ? {
                ...item,
                artisanNote: noteText,
                artisanReplyAt: nowStr,
                status: item.status === 'pending' ? 'confirmed' : item.status,
                statusLabel: item.status === 'crafting' ? '🏺 Đang chế tác & đóng gói' : '✓ Nghệ nhân đã phản hồi & xác nhận'
              }
            : item
        );
        writeJson(ORDER_KEY, list);
        pushAdminLog(`Nghệ nhân đã gửi báo giá / phản hồi cho yêu cầu đặt sản phẩm mã #${oid}.`);
        document.dispatchEvent(new CustomEvent('ngheNhanViet:productOrdersChanged'));
        refreshActiveRoleDashboard();
        return;
      }

      const replyForm = event.target.closest('.artisan-reply-form');
      if (!replyForm) return;
      event.preventDefault();
      const key = replyForm.dataset.replyKey;
      const input = replyForm.querySelector('input[name="replyText"]');
      const text = String(input?.value || '').trim();
      if (!key || !text) return;

      const replies = readJson(REPLY_KEY, {});
      replies[key] = text;
      writeJson(REPLY_KEY, replies);
      pushAdminLog('Đã cập nhật phản hồi cho bình luận đánh giá của du khách.');
      refreshActiveRoleDashboard();
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !modal.hidden) {
        closeModal();
      }
    });

    loginForm?.addEventListener('submit', event => {
      event.preventDefault();
      const formData = new FormData(loginForm);
      const role = String(formData.get('role') || 'tourist');
      const artistId = Number(formData.get('artistId') || 1);
      const email = String(formData.get('email') || '').trim();
      const password = String(formData.get('password') || '').trim();
      const msg = loginForm.querySelector('.auth-message');

      if (!email || !password) {
        if (msg) {
          msg.textContent = 'Vui lòng nhập đầy đủ email và mật khẩu.';
          msg.classList.add('error');
        }
        return;
      }

      const selectedArtist = artists.find(a => Number(a.id) === artistId) || artists[0];
      const displayName =
        role === 'admin'
          ? 'Quản trị viên'
          : role === 'artisan' && selectedArtist
          ? selectedArtist.name
          : email.split('@')[0];

      saveSession({
        name: displayName,
        email,
        role,
        artistId: role === 'artisan' ? (selectedArtist ? selectedArtist.id : 1) : null
      });

      // Không ghi log mỗi lần chuyển đổi đăng nhập để tránh làm loãng nhật ký nghiệp vụ

      if (msg) {
        msg.classList.remove('error');
        msg.textContent =
          role === 'admin'
            ? 'Đăng nhập quyền Quản lý hệ thống thành công!'
            : role === 'artisan'
            ? `Đăng nhập thành công vào Xưởng nghề ${displayName}!`
            : 'Đăng nhập tài khoản Du khách thành công!';
      }

      setTimeout(() => {
        closeModal();
        renderSessionState();
      }, 350);
    });

    registerForm?.addEventListener('submit', event => {
      event.preventDefault();
      const formData = new FormData(registerForm);
      const role = String(formData.get('role') || 'tourist');
      const artistId = Number(formData.get('artistId') || 1);
      const name = String(formData.get('name') || '').trim();
      const email = String(formData.get('email') || '').trim();
      const phone = String(formData.get('phone') || '').trim();
      const password = String(formData.get('password') || '');
      const confirmPassword = String(formData.get('confirmPassword') || '');
      const msg = registerForm.querySelector('.auth-message');

      if (!name || !email || !password) {
        if (msg) {
          msg.textContent = 'Vui lòng điền đầy đủ các thông tin bắt buộc.';
          msg.classList.add('error');
        }
        return;
      }

      if (password !== confirmPassword) {
        if (msg) {
          msg.textContent = 'Mật khẩu nhập lại chưa khớp.';
          msg.classList.add('error');
        }
        return;
      }

      const selectedArtist = artists.find(a => Number(a.id) === artistId) || artists[0];
      const finalName =
        role === 'admin'
          ? name || 'Quản trị viên'
          : role === 'artisan' && selectedArtist
          ? selectedArtist.name
          : name;

      const customList = readJson(USERS_KEY, []);
      customList.unshift({
        name: finalName,
        email,
        phone,
        role,
        unit: 'Đăng ký qua biểu mẫu',
        active: true
      });
      writeJson(USERS_KEY, customList);

      saveSession({
        name: finalName,
        email,
        role,
        artistId: role === 'artisan' ? (selectedArtist ? selectedArtist.id : 1) : null
      });

      const roleVi = role === 'admin' ? 'Quản lý' : role === 'artisan' ? 'Nghệ nhân' : 'Du khách';
      pushAdminLog(`Đăng ký tài khoản mới: ${finalName} (${email}) — Vai trò: ${roleVi}.`);

      if (msg) {
        msg.classList.remove('error');
        msg.textContent = 'Đăng ký tài khoản thành công!';
      }

      setTimeout(() => {
        registerForm.reset();
        closeModal();
        renderSessionState();
      }, 350);
    });

    renderSessionState();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupAuthAndRoleWorkspaces, { once: true });
  } else {
    setupAuthAndRoleWorkspaces();
  }
})();