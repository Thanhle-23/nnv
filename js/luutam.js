(() => {
  'use strict';

  const STORAGE_KEY = 'ngheNhanViet.favoriteArtists';

  /* =========================================================
     1. ĐỌC DANH SÁCH NGHỆ NHÂN YÊU THÍCH
  ========================================================= */
  function getFavoriteIds() {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      if (!Array.isArray(data)) return [];
      return [
        ...new Set(
          data
            .map(Number)
            .filter(id => Number.isSafeInteger(id) && id > 0)
        )
      ];
    } catch (error) {
      return [];
    }
  }

  function saveFavoriteIds(ids) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...new Set(ids)]));
    } catch (error) {
      console.warn('Không thể lưu nghệ nhân yêu thích.', error);
    }
  }

  function isFavorite(id) {
    const artistId = Number(id);
    return getFavoriteIds().includes(artistId);
  }

  function addFavorite(id) {
    const artistId = Number(id);
    if (!Number.isSafeInteger(artistId) || artistId <= 0) return;

    const ids = getFavoriteIds();
    if (!ids.includes(artistId)) {
      ids.push(artistId);
      saveFavoriteIds(ids);
    }

    document.dispatchEvent(new CustomEvent('ngheNhanViet:favoritesChanged'));
  }

  function removeFavorite(id) {
    const artistId = Number(id);
    const ids = getFavoriteIds().filter(item => item !== artistId);
    saveFavoriteIds(ids);
    document.dispatchEvent(new CustomEvent('ngheNhanViet:favoritesChanged'));
  }

  function toggleFavorite(id) {
    if (isFavorite(id)) {
      removeFavorite(id);
      return false;
    }
    addFavorite(id);
    return true;
  }

  function getArtists() {
    if (!window.NgheNhanVietData || !Array.isArray(window.NgheNhanVietData.artists)) {
      return [];
    }
    return window.NgheNhanVietData.artists;
  }

  function findArtist(id) {
    const artistId = Number(id);
    return getArtists().find(artist => Number(artist.id) === artistId) || null;
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function artistDetailUrl(id) {
    return './chi-tiet-nghe-nhan.html?id=' + encodeURIComponent(id);
  }

  function heartSvg() {
    return `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 20.4 4.2 13 A5.3 5.3 0 0 1 11.7 5.5 L12 5.8 l.3-.3 A5.3 5.3 0 0 1 19.8 13 L12 20.4Z"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linecap="round"
          stroke-linejoin="round"
        ></path>
      </svg>
    `;
  }

  function updateHeartButton(button, active) {
    button.classList.toggle('is-favorite', active);
    button.setAttribute('aria-pressed', String(active));
    const artistName = button.dataset.artistName || 'nghệ nhân';

    if (active) {
      button.setAttribute('aria-label', `Bỏ ${artistName} khỏi danh sách yêu thích`);
      button.title = 'Đã yêu thích';
    } else {
      button.setAttribute('aria-label', `Thêm ${artistName} vào danh sách yêu thích`);
      button.title = 'Thêm vào yêu thích';
    }
  }

  function setupArtistDetailFavorite() {
    if (document.body.dataset.page !== 'artist-detail') return;

    const params = new URLSearchParams(window.location.search);
    const artistId = Number(params.get('id') || '1');
    if (!Number.isSafeInteger(artistId) || artistId <= 0) return;

    const artist = findArtist(artistId);
    if (!artist) return;

    const actions = document.querySelector('.detail-side .artist-actions');
    if (!actions || actions.querySelector('.artist-favorite-button')) return;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button artist-favorite-button';
    button.dataset.artistId = String(artistId);
    button.dataset.artistName = artist.name;

    function renderButton() {
      const active = isFavorite(artistId);
      button.classList.toggle('is-favorite', active);
      button.setAttribute('aria-pressed', String(active));
      button.setAttribute(
        'aria-label',
        active
          ? `Bỏ ${artist.name} khỏi danh sách yêu thích`
          : `Thêm ${artist.name} vào danh sách yêu thích`
      );
      button.innerHTML = `
        ${heartSvg()}
        <span class="favorite-button-text">
          ${active ? 'Đã yêu thích' : 'Yêu thích'}
        </span>
      `;
    }

    renderButton();

    button.addEventListener('click', () => {
      toggleFavorite(artistId);
      renderButton();
      button.classList.remove('favorite-pop');
      void button.offsetWidth;
      button.classList.add('favorite-pop');
    });

    actions.appendChild(button);
  }

  function updateFavoriteSummary(count) {
    const summary = document.getElementById('me-summary');
    const favoriteSummary = document.getElementById('favorite-summary');
    const favoriteCount = document.getElementById('favorite-count');

    if (favoriteCount) favoriteCount.textContent = String(count);
    if (favoriteSummary) favoriteSummary.hidden = count === 0;
    if (!summary) return;

    const orderSummary = document.getElementById('order-summary');
    const bookingSummary = document.getElementById('booking-summary');
    const hasOrder = orderSummary && !orderSummary.hidden;
    const hasBooking = bookingSummary && !bookingSummary.hidden;

    summary.hidden = !(count > 0 || hasOrder || hasBooking);
  }

  function favoriteCard(artist) {
    const id = Number(artist.id);
    const name = escapeHtml(artist.name);
    const image = escapeHtml(artist.image);
    const detailUrl = artistDetailUrl(id);

    return `
      <article class="me-card favorite-artist-card" data-favorite-id="${id}">
        <a class="me-card-image" href="${detailUrl}" aria-label="Xem hồ sơ ${name}">
          <img src="${image}" alt="Nghệ nhân ${name}" loading="lazy">
        </a>
        <div class="me-card-content">
          <h3><a href="${detailUrl}">${name}</a></h3>
          <div class="me-card-actions">
            <span class="me-status favorite-status" style="margin-top: 0;">♥ Đã yêu thích</span>
            <button class="remove-favorite" type="button" data-remove-favorite="${id}">
              Bỏ yêu thích
            </button>
          </div>
        </div>
      </article>
    `;
  }

  function renderFavoriteArtists() {
    const list = document.getElementById('favorite-artists');
    const empty = document.getElementById('favorites-empty');
    if (!list && !empty) return;

    const ids = getFavoriteIds();
    const artists = ids.map(id => findArtist(id)).filter(Boolean);

    if (artists.length !== ids.length) {
      saveFavoriteIds(artists.map(artist => Number(artist.id)));
    }

    if (list) {
      list.innerHTML = artists.map(favoriteCard).join('');
      list.querySelectorAll('[data-remove-favorite]').forEach(button => {
        button.addEventListener('click', () => {
          const artistId = Number(button.dataset.removeFavorite);
          removeFavorite(artistId);
          renderFavoriteArtists();
        });
      });
    }

    if (empty) empty.hidden = artists.length !== 0;
    updateFavoriteSummary(artists.length);
  }

  function start() {
    setupArtistDetailFavorite();
    renderFavoriteArtists();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }

  document.addEventListener('ngheNhanViet:favoritesChanged', renderFavoriteArtists);

  window.addEventListener('storage', event => {
    if (event.key !== STORAGE_KEY) return;
    renderFavoriteArtists();
    const button = document.querySelector('.artist-favorite-button');
    if (button) {
      const artistId = Number(button.dataset.artistId);
      updateHeartButton(button, isFavorite(artistId));
    }
  });

  window.NgheNhanVietFavorites = {
    getIds: getFavoriteIds,
    isFavorite,
    add: addFavorite,
    remove: removeFavorite,
    toggle: toggleFavorite
  };
})();

/* =========================================================
   SẢN PHẨM YÊU THÍCH
========================================================= */
(() => {
  'use strict';

  const STORAGE_KEY = 'ngheNhanViet.favoriteProducts';

  function getFavorites() {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(data) ? data : [];
    } catch (error) {
      return [];
    }
  }

  function saveFavorites(products) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
    } catch (error) {
      console.error('Không lưu được sản phẩm yêu thích:', error);
    }
  }

  function getProducts() {
    if (window.NgheNhanVietData && Array.isArray(window.NgheNhanVietData.products)) {
      return window.NgheNhanVietData.products;
    }
    return [];
  }

  function findProduct(id) {
    const productId = Number(id);
    return getProducts().find(product => Number(product.id) === productId) || null;
  }

  function isFavorite(id) {
    const productId = Number(id);
    return getFavorites().some(product => Number(product.id) === productId);
  }

  function addFavorite(product) {
    if (!product || !product.id) return;
    const favorites = getFavorites();
    if (favorites.some(item => Number(item.id) === Number(product.id))) return;

    favorites.push({
      id: Number(product.id),
      name: product.name || '',
      shortName: product.shortName || product.name || '',
      craft: product.craft || '',
      place: product.place || '',
      material: product.material || '',
      image: product.image || '',
      description: product.description || ''
    });

    saveFavorites(favorites);
    document.dispatchEvent(new CustomEvent('ngheNhanViet:productFavoritesChanged'));
  }

  function removeFavorite(id) {
    const productId = Number(id);
    const favorites = getFavorites().filter(product => Number(product.id) !== productId);
    saveFavorites(favorites);
    document.dispatchEvent(new CustomEvent('ngheNhanViet:productFavoritesChanged'));
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function heartSvg() {
    return `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 20.4 4.2 13 A5.3 5.3 0 0 1 11.7 5.5 L12 5.8 l.3-.3 A5.3 5.3 0 0 1 19.8 13 L12 20.4Z"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linecap="round"
          stroke-linejoin="round"
        ></path>
      </svg>
    `;
  }

  function setupProductDetail() {
    if (document.body.dataset.page !== 'product-detail') return;

    const params = new URLSearchParams(window.location.search);
    const productId = Number(params.get('id') || 1);
    if (!Number.isSafeInteger(productId) || productId <= 0) return;

    const product = findProduct(productId);
    if (!product) return;

    const slot = document.querySelector('.product-favorite-slot');
    if (!slot || slot.querySelector('.product-favorite-button')) return;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'product-favorite-button';

    function renderButton() {
      const active = isFavorite(productId);
      button.classList.toggle('is-favorite', active);
      button.setAttribute('aria-pressed', String(active));
      button.setAttribute(
        'aria-label',
        active
          ? `Bỏ ${product.shortName || product.name} khỏi danh sách yêu thích`
          : `Thêm ${product.shortName || product.name} vào danh sách yêu thích`
      );
      button.innerHTML = `
        ${heartSvg()}
        <span class="favorite-button-text">
          ${active ? 'Đã yêu thích' : 'Yêu thích'}
        </span>
      `;
    }

    renderButton();

    button.addEventListener('click', () => {
      if (isFavorite(productId)) {
        removeFavorite(productId);
      } else {
        addFavorite(product);
      }
      renderButton();
      button.classList.remove('favorite-pop');
      void button.offsetWidth;
      button.classList.add('favorite-pop');
    });

    slot.appendChild(button);
  }

  function createProductCard(product) {
    const id = Number(product.id);
    const name = escapeHtml(product.name);
    const image = escapeHtml(product.image);
    const url = './chi-tiet-san-pham.html?id=' + encodeURIComponent(id);

    return `
      <article class="me-card favorite-product-card">
        <a class="me-card-image" href="${url}">
          <img src="${image}" alt="${name}" loading="lazy">
        </a>
        <div class="me-card-content">
          <h3><a href="${url}">${name}</a></h3>
          <div class="me-card-actions">
            <span class="me-status product-favorite-status" style="margin-top: 0;">♥ Đã yêu thích</span>
            <button
              class="remove-product-favorite"
              type="button"
              data-remove-product-favorite="${id}"
            >
              Bỏ yêu thích
            </button>
          </div>
        </div>
      </article>
    `;
  }

  function renderFavoriteProducts() {
    const container = document.getElementById('favorite-products');
    const empty = document.getElementById('product-favorites-empty');
    if (!container && !empty) return;

    const favorites = getFavorites();

    if (container) {
      container.innerHTML = favorites.map(createProductCard).join('');
    }
    if (empty) {
      empty.hidden = favorites.length > 0;
    }

    container?.querySelectorAll('[data-remove-product-favorite]').forEach(button => {
      button.addEventListener('click', () => {
        const id = Number(button.dataset.removeProductFavorite);
        removeFavorite(id);
        renderFavoriteProducts();
      });
    });
  }

  function start() {
    setupProductDetail();
    renderFavoriteProducts();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }

  document.addEventListener('ngheNhanViet:productFavoritesChanged', renderFavoriteProducts);

  window.addEventListener('storage', event => {
    if (event.key === STORAGE_KEY) renderFavoriteProducts();
  });
})();

/* =========================================================
   TRẢI NGHIỆM: YÊU THÍCH & LỊCH SỬ ĐĂNG KÝ
========================================================= */
(() => {
  'use strict';

  const BOOKING_KEY = 'ngheNhanViet.experienceBookings';
  const FAVORITE_KEY = 'ngheNhanViet.favoriteExperiences';

  function getData() {
    return window.NgheNhanVietData || {};
  }

  function getExperiences() {
    const data = getData();
    return Array.isArray(data.experiences) ? data.experiences : [];
  }

  function getArtists() {
    const data = getData();
    return Array.isArray(data.artists) ? data.artists : [];
  }

  function findExperience(id) {
    const experienceId = Number(id);
    return getExperiences().find(item => Number(item.id) === experienceId) || null;
  }

  function findArtist(id) {
    const artistId = Number(id);
    return getArtists().find(item => Number(item.id) === artistId) || null;
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function readStorage(key) {
    try {
      const data = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(data) ? data : [];
    } catch (error) {
      return [];
    }
  }

  function saveStorage(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch (error) {
      console.warn('Không lưu được dữ liệu:', error);
    }
  }

  function getCurrentExperienceId() {
    const params = new URLSearchParams(window.location.search);
    const id = Number(params.get('id') || 1);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }

  function experienceDetailUrl(id) {
    return './chi-tiet-trai-nghiem.html?id=' + encodeURIComponent(id);
  }

  function heartSvg() {
    return `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 20.4 4.2 13 A5.3 5.3 0 0 1 11.7 5.5 L12 5.8 l.3-.3 A5.3 5.3 0 0 1 19.8 13 L12 20.4Z"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linecap="round"
          stroke-linejoin="round"
        ></path>
      </svg>
    `;
  }

  function getFavoriteExperienceIds() {
    return [
      ...new Set(
        readStorage(FAVORITE_KEY)
          .map(Number)
          .filter(id => Number.isSafeInteger(id) && id > 0)
      )
    ];
  }

  function isExperienceFavorite(id) {
    return getFavoriteExperienceIds().includes(Number(id));
  }

  function toggleExperienceFavorite(id) {
    const experienceId = Number(id);
    let ids = getFavoriteExperienceIds();

    if (ids.includes(experienceId)) {
      ids = ids.filter(item => item !== experienceId);
    } else {
      ids.push(experienceId);
    }

    saveStorage(FAVORITE_KEY, ids);
    document.dispatchEvent(new CustomEvent('ngheNhanViet:experienceFavoritesChanged'));
    return ids.includes(experienceId);
  }

  function getBookings() {
    return readStorage(BOOKING_KEY);
  }

  function formatDate(value) {
    if (!value) return 'Chưa chọn ngày';
    const date = new Date(value + 'T00:00:00');
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }).format(date);
  }

  function saveBooking(experience, form) {
    const formData = new FormData(form);
    const artist = experience.artistId ? findArtist(experience.artistId) : null;

    const booking = {
      bookingId: Date.now() + '-' + experience.id,
      experienceId: Number(experience.id),
      artistId: Number(experience.artistId || (artist ? artist.id : 0)),
      title: experience.title || '',
      shortTitle: experience.shortTitle || experience.title || '',
      place: experience.place || '',
      duration: experience.duration || '',
      image: experience.image || '',
      artistName: artist ? artist.name : '',
      name: String(formData.get('name') || '').trim(),
      email: String(formData.get('email') || '').trim(),
      phone: String(formData.get('phone') || '').trim(),
      date: String(formData.get('date') || ''),
      timeSlot: String(formData.get('timeSlot') || 'Buổi sáng (08:30 – 11:30)').trim(),
      people: Math.max(1, Number(formData.get('people') || 1)),
      visitType: String(formData.get('visitType') || 'Tham quan & tự tay thực hành nghề').trim(),
      contactChannel: String(formData.get('contactChannel') || 'Gọi điện / Zalo qua SĐT').trim(),
      note: String(formData.get('note') || '').trim(),
      artisanNote: '',
      artisanReplyAt: '',
      customerReplies: [],
      status: 'pending',
      statusLabel: 'Đã gửi lịch hẹn · Chờ nghệ nhân xác nhận',
      createdAt: new Date().toISOString()
    };

    const bookings = getBookings();
    bookings.unshift(booking);
    saveStorage(BOOKING_KEY, bookings);
    try {
      const logs = JSON.parse(localStorage.getItem('ngheNhanViet.adminActivityLogs') || '[]');
      const timeStr = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date());
      logs.unshift({ time: timeStr, text: `Khách hàng ${booking.name} đã đăng ký lịch trải nghiệm "${booking.shortTitle || booking.title}" (${booking.people} người, ngày ${booking.date}).` });
      localStorage.setItem('ngheNhanViet.adminActivityLogs', JSON.stringify(logs.slice(0, 40)));
    } catch (e) {}
    document.dispatchEvent(new CustomEvent('ngheNhanViet:experienceBookingsChanged'));
    return booking;
  }

  function removeBooking(bookingId) {
    const bookings = getBookings().filter(
      item => String(item.bookingId) !== String(bookingId)
    );
    saveStorage(BOOKING_KEY, bookings);
    document.dispatchEvent(new CustomEvent('ngheNhanViet:experienceBookingsChanged'));
  }

  function setupExperienceDetail() {
    if (document.body.dataset.page !== 'experience-detail') return;

    const experienceId = getCurrentExperienceId();
    if (!experienceId) return;

    const experience = findExperience(experienceId);
    if (!experience) return;

    const bookingButton = document.getElementById('show-booking');
    const favoriteButton = document.getElementById('favorite-experience');
    const notice = document.getElementById('experience-notice');
    const modal = document.getElementById('booking-modal');
    const form = document.getElementById('booking-form');
    const modalName = document.getElementById('booking-experience-name');
    const dateInput = form?.querySelector('input[name="date"]');

    if (modalName) modalName.textContent = experience.title;

    if (dateInput) {
      const now = new Date();
      dateInput.min = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 10);
    }

    function showNotice(message) {
      if (!notice) return;
      notice.textContent = message;
      notice.hidden = false;
    }

    function renderFavoriteButton() {
      if (!favoriteButton) return;
      const active = isExperienceFavorite(experienceId);
      favoriteButton.classList.toggle('is-favorite', active);
      favoriteButton.setAttribute('aria-pressed', String(active));
      favoriteButton.innerHTML = `
        ${heartSvg()}
        <span>${active ? 'Đã yêu thích' : 'Yêu thích'}</span>
      `;
    }

    function populateBookingModalMeta() {
      const artist = experience.artistId ? findArtist(experience.artistId) : null;
      const artisanMeta = document.getElementById('booking-artisan-meta');
      const priceMeta = document.getElementById('booking-price-meta');
      const workshopMeta = document.getElementById('booking-workshop-meta');
      const priceText = experience.price || window.NgheNhanVietSync?.DEFAULT_EXP_PRICES?.[experience.id] || 'Miễn phí tham quan';
      if (artisanMeta) {
        artisanMeta.textContent = `Nghệ nhân hướng dẫn: ${artist ? artist.name : 'Đang cập nhật'}`;
      }
      if (priceMeta) {
        priceMeta.textContent = `Chi phí tham khảo: ${priceText}`;
      }
      if (workshopMeta && artist) {
        try {
          const wsMap = JSON.parse(localStorage.getItem('ngheNhanViet.artisanWorkshopSettings') || '{}');
          const ws = wsMap[artist.id];
          const openStatus = ws?.openStatus || 'Đang mở cửa đón khách';
          const openHours = ws?.openHours || '08:00 – 17:00 (Thứ 2 – Chủ nhật)';
          workshopMeta.textContent = `Trạng thái xưởng: ${openStatus} · ${openHours}`;
        } catch {
          workshopMeta.textContent = '';
        }
      }
    }

    function autoFillBookingFromProfile() {
      if (!form) return;
      try {
        const settings = JSON.parse(localStorage.getItem('ngheNhanViet.userSettings') || '{}');
        if (settings && settings.autoFillProfile === false) return;
        const profile = JSON.parse(localStorage.getItem('ngheNhanViet.userProfile') || '{}');
        if (!profile || typeof profile !== 'object') return;
        const setIfEmpty = (fieldName, val) => {
          const inp = form.querySelector(`[name="${fieldName}"]`);
          if (inp && !inp.value.trim() && val) inp.value = String(val).trim();
        };
        setIfEmpty('name', profile.name);
        setIfEmpty('email', profile.email);
        setIfEmpty('phone', profile.phone);
      } catch {}
    }

    function openBookingModal() {
      if (!modal) return;
      populateBookingModalMeta();
      autoFillBookingFromProfile();
      modal.hidden = false;
      document.body.classList.add('modal-open');
      requestAnimationFrame(() => {
        form?.querySelector('input[name="name"]')?.focus();
      });
    }

    function closeBookingModal() {
      if (!modal) return;
      modal.hidden = true;
      document.body.classList.remove('modal-open');
    }

    bookingButton?.addEventListener('click', openBookingModal);

    favoriteButton?.addEventListener('click', () => {
      const active = toggleExperienceFavorite(experienceId);
      renderFavoriteButton();
      showNotice(
        active
          ? 'Đã lưu trải nghiệm vào mục Tôi.'
          : 'Đã bỏ trải nghiệm khỏi danh sách yêu thích.'
      );
    });

    modal?.querySelectorAll('[data-booking-close]').forEach(button => {
      button.addEventListener('click', closeBookingModal);
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && modal && !modal.hidden) {
        closeBookingModal();
      }
    });

    form?.addEventListener('submit', event => {
      event.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      saveBooking(experience, form);
      form.reset();

      if (dateInput) {
        const now = new Date();
        dateInput.min = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 10);
      }

      closeBookingModal();
      showNotice('Đã gửi yêu cầu đặt lịch trải nghiệm tới nghệ nhân. Theo dõi xác nhận tại mục Tôi → Lịch sử đăng ký.');
    });

    renderFavoriteButton();
  }

  function bookingCard(booking) {
    const isApproved = booking.status === 'approved';
    const statusText = booking.statusLabel || (isApproved ? 'Đã duyệt lịch' : 'Chờ xác nhận');
    const shortCode = `#TN-${String(booking.bookingId || '').slice(-5).toUpperCase()}`;
    const hasReply = Boolean(booking.artisanNote);
    const searchBlob = [
      shortCode,
      booking.shortTitle || booking.title,
      booking.place,
      booking.artistName,
      booking.customerName,
      booking.phone,
      booking.date,
      booking.timeSlot,
      booking.visitType,
      booking.contactChannel,
      booking.note,
      statusText
    ].filter(Boolean).join(' ');

    return `
      <article
        class="me-card booking-experience-card history-compact-card is-ticket-card"
        data-open-history-detail="booking"
        data-record-id="${escapeHtml(booking.bookingId)}"
        data-hist-status="${isApproved ? 'approved' : 'pending'}"
        data-search-text="${escapeHtml(searchBlob)}"
        tabindex="0"
        role="button"
        aria-label="Mở vé trải nghiệm ${escapeHtml(booking.shortTitle || booking.title)}"
      >
        <div class="me-card-image history-compact-thumb">
          <img
            src="${escapeHtml(booking.image)}"
            alt="${escapeHtml(booking.shortTitle || booking.title)}"
            loading="lazy"
          >
          <span class="history-thumb-code">${escapeHtml(shortCode)}</span>
          ${hasReply ? '<span class="history-thumb-reply">Có phản hồi</span>' : ''}
        </div>
        <div class="me-card-content history-compact-body">
          <p class="card-kicker">${escapeHtml(booking.place || 'Trải nghiệm làng nghề')}</p>
          <h3>${escapeHtml(booking.shortTitle || booking.title)}</h3>
          <p class="history-compact-summary">
            ${escapeHtml(formatDate(booking.date))} · ${escapeHtml(booking.people)} khách
          </p>
          <span class="me-status booking-status ${isApproved ? 'is-approved' : 'is-pending'}">
            ${escapeHtml(statusText)}
          </span>
          <div class="me-card-actions history-compact-actions">
            <button
              class="history-open-btn is-ticket"
              type="button"
              data-open-history-detail="booking"
              data-record-id="${escapeHtml(booking.bookingId)}"
            >
              Xem vé <span aria-hidden="true">↗</span>
            </button>
            <button
              class="remove-booking"
              type="button"
              data-remove-experience-booking="${escapeHtml(booking.bookingId)}"
            >
              Xóa
            </button>
          </div>
        </div>
      </article>
    `;
  }

  function favoriteExperienceCard(experience) {
    const url = experienceDetailUrl(experience.id);
    const title = escapeHtml(experience.shortTitle || experience.title);
    const image = escapeHtml(experience.image);

    return `
      <article class="me-card favorite-experience-card">
        <a class="me-card-image" href="${url}">
          <img src="${image}" alt="${title}" loading="lazy">
        </a>
        <div class="me-card-content">
          <h3><a href="${url}">${title}</a></h3>
          <div class="me-card-actions">
            <span class="me-status experience-favorite-status" style="margin-top: 0;">♥ Đã yêu thích</span>
            <button
              class="remove-experience-favorite"
              type="button"
              data-remove-experience-favorite="${experience.id}"
            >
              Bỏ yêu thích
            </button>
          </div>
        </div>
      </article>
    `;
  }

  function updateExperienceSummary() {
    const summary = document.getElementById('me-summary');
    const bookingSummary = document.getElementById('booking-summary');
    const bookingCount = document.getElementById('booking-count');
    const favoriteSummary = document.getElementById('experience-favorite-summary');
    const favoriteCount = document.getElementById('experience-favorite-count');

    const bookings = getBookings();
    const favorites = getFavoriteExperienceIds();

    if (bookingCount) bookingCount.textContent = String(bookings.length);
    if (bookingSummary) bookingSummary.hidden = bookings.length === 0;
    if (favoriteCount) favoriteCount.textContent = String(favorites.length);
    if (favoriteSummary) favoriteSummary.hidden = favorites.length === 0;

    if (summary) {
      const visibleItems = [...summary.querySelectorAll('article')].filter(item => !item.hidden);
      summary.hidden = visibleItems.length === 0;
    }
  }

  function renderExperienceBookings() {
    const list = document.getElementById('my-bookings');
    const empty = document.getElementById('bookings-empty');
    if (!list && !empty) return;

    const bookings = getBookings();

    if (list) {
      list.innerHTML = bookings.map(bookingCard).join('');
      list.querySelectorAll('[data-remove-experience-booking]').forEach(button => {
        button.addEventListener('click', event => {
          event.stopPropagation();
          removeBooking(button.dataset.removeExperienceBooking);
        });
      });
    }

    if (empty) empty.hidden = bookings.length > 0;
    updateExperienceSummary();
  }

  function renderFavoriteExperiences() {
    const list = document.getElementById('favorite-experiences');
    const empty = document.getElementById('experience-favorites-empty');
    if (!list && !empty) return;

    const experiences = getFavoriteExperienceIds()
      .map(id => findExperience(id))
      .filter(Boolean);

    if (list) {
      list.innerHTML = experiences.map(favoriteExperienceCard).join('');
      list.querySelectorAll('[data-remove-experience-favorite]').forEach(button => {
        button.addEventListener('click', () => {
          const id = Number(button.dataset.removeExperienceFavorite);
          if (isExperienceFavorite(id)) {
            toggleExperienceFavorite(id);
          }
        });
      });
    }

    if (empty) empty.hidden = experiences.length > 0;
    updateExperienceSummary();
  }

  function startExperienceStorage() {
    setupExperienceDetail();
    renderExperienceBookings();
    renderFavoriteExperiences();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startExperienceStorage, { once: true });
  } else {
    startExperienceStorage();
  }

  document.addEventListener('ngheNhanViet:experienceBookingsChanged', renderExperienceBookings);

  document.addEventListener('ngheNhanViet:experienceFavoritesChanged', () => {
    renderFavoriteExperiences();
    if (document.body.dataset.page === 'experience-detail') {
      const button = document.getElementById('favorite-experience');
      const id = getCurrentExperienceId();
      if (button && id) {
        const active = isExperienceFavorite(id);
        button.classList.toggle('is-favorite', active);
        button.setAttribute('aria-pressed', String(active));
        button.innerHTML = `
          ${heartSvg()}
          <span>${active ? 'Đã yêu thích' : 'Yêu thích'}</span>
        `;
      }
    }
  });

  window.addEventListener('storage', event => {
    if (event.key === BOOKING_KEY) renderExperienceBookings();
    if (event.key === FAVORITE_KEY) renderFavoriteExperiences();
  });
})();

/* =========================================================
   SẢN PHẨM: ĐĂNG KÝ MUA HÀNG & LƯU VÀO TRANG TÔI (toi.html)
========================================================= */
(() => {
  'use strict';

  const ORDER_KEY = 'ngheNhanViet.productOrders';

  function getData() {
    return window.NgheNhanVietData || {};
  }

  function getProducts() {
    const data = getData();
    return Array.isArray(data.products) ? data.products : [];
  }

  function getArtists() {
    const data = getData();
    return Array.isArray(data.artists) ? data.artists : [];
  }

  function findProduct(id) {
    const productId = Number(id);
    return getProducts().find(item => Number(item.id) === productId) || null;
  }

  function findArtist(id) {
    const artistId = Number(id);
    return getArtists().find(item => Number(item.id) === artistId) || null;
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function readOrders() {
    try {
      const data = JSON.parse(localStorage.getItem(ORDER_KEY) || '[]');
      return Array.isArray(data) ? data : [];
    } catch (error) {
      return [];
    }
  }

  function saveOrders(orders) {
    try {
      localStorage.setItem(ORDER_KEY, JSON.stringify(orders));
    } catch (error) {
      console.warn('Không lưu được đơn đặt hàng:', error);
    }
  }

  function getCurrentProductId() {
    const params = new URLSearchParams(window.location.search);
    const id = Number(params.get('id') || 1);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }

  function productDetailUrl(id) {
    return './chi-tiet-san-pham.html?id=' + encodeURIComponent(id);
  }

  function saveProductOrder(product, form) {
    const formData = new FormData(form);
    const artist = product.artistId ? findArtist(product.artistId) : null;

    const order = {
      orderId: Date.now() + '-' + product.id,
      productId: Number(product.id),
      artistId: Number(product.artistId || (artist ? artist.id : 0)),
      name: product.name || '',
      shortName: product.shortName || product.name || '',
      craft: product.craft || '',
      place: product.place || product.origin || '',
      image: product.image || '',
      artistName: artist ? artist.name : '',
      customerName: String(formData.get('name') || '').trim(),
      email: String(formData.get('email') || '').trim(),
      phone: String(formData.get('phone') || '').trim(),
      quantity: Math.max(1, Number(formData.get('quantity') || 1)),
      requestType: String(formData.get('requestType') || 'Mua mẫu có sẵn tại xưởng').trim(),
      contactChannel: String(formData.get('contactChannel') || 'Gọi điện / Zalo qua SĐT').trim(),
      address: String(formData.get('address') || '').trim(),
      note: String(formData.get('note') || '').trim(),
      artisanNote: '',
      artisanReplyAt: '',
      customerReplies: [],
      status: 'pending',
      statusLabel: 'Đã gửi yêu cầu · Chờ nghệ nhân phản hồi',
      createdAt: new Date().toISOString()
    };

    const orders = readOrders();
    orders.unshift(order);
    saveOrders(orders);

    try {
      const logs = JSON.parse(localStorage.getItem('ngheNhanViet.adminActivityLogs') || '[]');
      const timeStr = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date());
      logs.unshift({ time: timeStr, text: `Khách hàng ${order.customerName} đã đặt mua ${order.quantity} sản phẩm "${order.shortName || order.name}".` });
      localStorage.setItem('ngheNhanViet.adminActivityLogs', JSON.stringify(logs.slice(0, 40)));
    } catch (e) {}
    document.dispatchEvent(new CustomEvent('ngheNhanViet:productOrdersChanged'));
    return order;
  }

  function removeProductOrder(orderId) {
    const orders = readOrders().filter(
      item => String(item.orderId) !== String(orderId)
    );
    saveOrders(orders);
    document.dispatchEvent(new CustomEvent('ngheNhanViet:productOrdersChanged'));
  }

  function setupProductOrderDetail() {
    if (document.body.dataset.page !== 'product-detail') return;

    const productId = getCurrentProductId();
    if (!productId) return;

    const product = findProduct(productId);
    if (!product) return;

    const modal = document.getElementById('product-order-modal');
    const form = document.getElementById('product-order-form');
    const modalName = document.getElementById('order-product-name');

    if (modalName) {
      modalName.textContent = product.shortName || product.name;
    }

    function showNotice(message) {
      const notice = document.getElementById('product-order-notice');
      if (!notice) return;
      notice.textContent = message;
      notice.hidden = false;
    }

    function populateOrderModalMeta() {
      const artist = product.artistId ? findArtist(product.artistId) : null;
      const artisanMeta = document.getElementById('order-artisan-meta');
      const priceMeta = document.getElementById('order-price-meta');
      const priceText = product.price || window.NgheNhanVietSync?.DEFAULT_PRODUCT_PRICES?.[product.id] || 'Liên hệ trực tiếp nghệ nhân';
      if (artisanMeta) {
        artisanMeta.textContent = `Nghệ nhân phụ trách: ${artist ? artist.name : 'Đang cập nhật'}`;
      }
      if (priceMeta) {
        priceMeta.textContent = `Giá tham khảo: ${priceText}`;
      }
    }

    function autoFillFromProfile() {
      if (!form) return;
      try {
        const settings = JSON.parse(localStorage.getItem('ngheNhanViet.userSettings') || '{}');
        if (settings && settings.autoFillProfile === false) return;
        const profile = JSON.parse(localStorage.getItem('ngheNhanViet.userProfile') || '{}');
        if (!profile || typeof profile !== 'object') return;
        const setIfEmpty = (fieldName, val) => {
          const inp = form.querySelector(`[name="${fieldName}"]`);
          if (inp && !inp.value.trim() && val) inp.value = String(val).trim();
        };
        setIfEmpty('name', profile.name);
        setIfEmpty('email', profile.email);
        setIfEmpty('phone', profile.phone);
        setIfEmpty('address', profile.address);
      } catch {}
    }

    function openOrderModal() {
      if (!modal) return;
      if (modalName) {
        modalName.textContent = product.shortName || product.name;
      }
      populateOrderModalMeta();
      autoFillFromProfile();
      modal.hidden = false;
      document.body.classList.add('modal-open');
      requestAnimationFrame(() => {
        form?.querySelector('input[name="name"]')?.focus();
      });
    }

    function closeOrderModal() {
      if (!modal) return;
      modal.hidden = true;
      document.body.classList.remove('modal-open');
    }

    document.addEventListener('click', event => {
      const openBtn = event.target.closest('#show-product-order');
      if (openBtn) {
        event.preventDefault();
        openOrderModal();
        return;
      }

      const closeBtn = event.target.closest('[data-order-close]');
      if (closeBtn) {
        event.preventDefault();
        closeOrderModal();
      }
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && modal && !modal.hidden) {
        closeOrderModal();
      }
    });

    form?.addEventListener('submit', event => {
      event.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      saveProductOrder(product, form);
      form.reset();
      closeOrderModal();
      showNotice('Đã gửi yêu cầu liên hệ đặt sản phẩm tới nghệ nhân. Theo dõi phản hồi tại mục Tôi → Lịch sử đăng ký.');
    });
  }

  function productOrderCard(order) {
    const isApproved = order.status === 'confirmed' || order.status === 'crafting';
    const statusText = order.statusLabel || (isApproved ? 'Đã xác nhận' : 'Chờ phản hồi');
    const shortCode = `#SP-${String(order.orderId || '').slice(-5).toUpperCase()}`;
    const hasReply = Boolean(order.artisanNote);
    const searchBlob = [
      shortCode,
      order.shortName || order.name,
      order.craft,
      order.place,
      order.artistName,
      order.customerName,
      order.phone,
      order.requestType,
      order.contactChannel,
      order.address,
      order.note,
      statusText
    ].filter(Boolean).join(' ');

    return `
      <article
        class="me-card booking-experience-card history-compact-card is-order-card"
        data-open-history-detail="order"
        data-record-id="${escapeHtml(order.orderId)}"
        data-hist-status="${isApproved ? 'approved' : 'pending'}"
        data-search-text="${escapeHtml(searchBlob)}"
        tabindex="0"
        role="button"
        aria-label="Mở phiếu đặt sản phẩm ${escapeHtml(order.shortName || order.name)}"
      >
        <div class="me-card-image history-compact-thumb">
          <img
            src="${escapeHtml(order.image)}"
            alt="${escapeHtml(order.shortName || order.name)}"
            loading="lazy"
          >
          <span class="history-thumb-code">${escapeHtml(shortCode)}</span>
          ${hasReply ? '<span class="history-thumb-reply">Có phản hồi</span>' : ''}
        </div>
        <div class="me-card-content history-compact-body">
          <p class="card-kicker">${escapeHtml(order.craft || order.place || 'Sản phẩm thủ công')}</p>
          <h3>${escapeHtml(order.shortName || order.name)}</h3>
          <p class="history-compact-summary">
            SL: ${escapeHtml(order.quantity)} · ${escapeHtml(order.requestType || 'Liên hệ đặt chế tác')}
          </p>
          <span class="me-status booking-status ${isApproved ? 'is-approved' : 'is-pending'}">
            ${escapeHtml(statusText)}
          </span>
          <div class="me-card-actions history-compact-actions">
            <button
              class="history-open-btn"
              type="button"
              data-open-history-detail="order"
              data-record-id="${escapeHtml(order.orderId)}"
            >
              Xem phiếu <span aria-hidden="true">↗</span>
            </button>
            <button
              class="remove-order"
              type="button"
              data-remove-product-order="${escapeHtml(order.orderId)}"
            >
              Xóa
            </button>
          </div>
        </div>
      </article>
    `;
  }

  function updateOrderSummary() {
    const summary = document.getElementById('me-summary');
    const orderSummary = document.getElementById('order-summary');
    const orderCount = document.getElementById('order-count');
    const bookingSummaryWrap = document.getElementById('me-booking-summary');
    const orders = readOrders();

    if (orderCount) {
      orderCount.textContent = String(orders.length);
    }
    if (orderSummary) {
      orderSummary.hidden = orders.length === 0;
    }
    if (bookingSummaryWrap) {
      const visibleItems = [...bookingSummaryWrap.querySelectorAll('article')].filter(
        item => !item.hidden
      );
      bookingSummaryWrap.hidden = visibleItems.length === 0;
    }
    if (summary) {
      const visibleItems = [...summary.querySelectorAll('article')].filter(
        item => !item.hidden
      );
      summary.hidden = visibleItems.length === 0;
    }
  }

  function renderProductOrders() {
    const list = document.getElementById('my-orders');
    const empty = document.getElementById('orders-empty');
    if (!list && !empty) return;

    const orders = readOrders();

    if (list) {
      list.innerHTML = orders.map(productOrderCard).join('');
      list.querySelectorAll('[data-remove-product-order]').forEach(button => {
        button.addEventListener('click', event => {
          event.stopPropagation();
          removeProductOrder(button.dataset.removeProductOrder);
        });
      });
    }

    if (empty) {
      empty.hidden = orders.length > 0;
    }

    updateOrderSummary();
  }

  function startProductOrderStorage() {
    setupProductOrderDetail();
    renderProductOrders();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startProductOrderStorage, { once: true });
  } else {
    startProductOrderStorage();
  }

  document.addEventListener('ngheNhanViet:productOrdersChanged', renderProductOrders);

  window.addEventListener('storage', event => {
    if (event.key === ORDER_KEY) {
      renderProductOrders();
    }
  });
})();

/* =========================================================
   ĐỒNG BỘ DỮ LIỆU CHỈNH SỬA TỪ NGHỆ NHÂN SANG CÁC TRANG CHI TIẾT
   (Chạy tự động trên mọi trang có tải content-data.js)
========================================================= */
(() => {
  'use strict';

  const ARTISAN_PROFILE_KEY = 'ngheNhanViet.artisanProfileOverrides';
  const ARTISAN_PRODUCT_KEY = 'ngheNhanViet.artisanProductOverrides';
  const ARTISAN_EXP_KEY = 'ngheNhanViet.artisanExperienceOverrides';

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

  function readJson(key, fallback) {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || 'null');
      return parsed ?? fallback;
    } catch (error) {
      return fallback;
    }
  }

  function applyArtisanOverridesToData() {
    const data = window.NgheNhanVietData || {};
    const profMap = readJson(ARTISAN_PROFILE_KEY, {});
    const prodMap = readJson(ARTISAN_PRODUCT_KEY, {});
    const expMap = readJson(ARTISAN_EXP_KEY, {});

    if (Array.isArray(data.artists)) {
      data.artists.forEach(a => {
        if (profMap[a.id]) Object.assign(a, profMap[a.id]);
      });
    }
    if (Array.isArray(data.products)) {
      data.products.forEach(p => {
        if (!p.price && DEFAULT_PRODUCT_PRICES[p.id]) p.price = DEFAULT_PRODUCT_PRICES[p.id];
        if (prodMap[p.id]) Object.assign(p, prodMap[p.id]);
      });
    }
    if (Array.isArray(data.experiences)) {
      data.experiences.forEach(e => {
        if (!e.price && DEFAULT_EXP_PRICES[e.id]) e.price = DEFAULT_EXP_PRICES[e.id];
        if (expMap[e.id]) Object.assign(e, expMap[e.id]);
      });
    }
  }

  applyArtisanOverridesToData();

  window.NgheNhanVietSync = {
    DEFAULT_PRODUCT_PRICES,
    DEFAULT_EXP_PRICES,
    applyArtisanOverridesToData
  };
})();