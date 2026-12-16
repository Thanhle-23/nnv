/* =========================================================================
   NGHỆ NHÂN VIỆT — BỘ 4 TÍNH NĂNG HTML5 & WEB API HIỆN ĐẠI (ZERO BACKEND)
   1. Web Speech API (speechSynthesis): Thuyết minh tự động (Audio Guide)
   2. Web Share API & Clipboard API: Chia sẻ trang & Thẻ ảnh di sản
   3. Geolocation API: Định vị GPS & Tìm làng nghề gần nhất (Haversine)
   4. IntersectionObserver API: Cuộn trang mượt & Ghi nhận đọc thực tế
   ========================================================================= */
(() => {
  'use strict';

  const isInHtmlDir = /\/html\//i.test(window.location.pathname);
  const ROOT_PREFIX = isInHtmlDir ? '../' : './';

  // -----------------------------------------------------------------------
  // 0. TIỆN ÍCH CHUNG & CSS TỰ NHÚNG GỌN NHẸ
  // -----------------------------------------------------------------------
  function injectStyles() {
    if (document.getElementById('nnv-webapis-style')) return;
    const style = document.createElement('style');
    style.id = 'nnv-webapis-style';
    style.textContent = `
      .nnv-api-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 10px;
        padding: 0 0 14px;
        margin: 0 0 24px;
        background: transparent;
        border: 0;
        border-bottom: 1px solid #ece7df;
        border-radius: 0;
        font-family: inherit;
      }
      .nnv-api-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 6px 13px;
        border-radius: 999px;
        border: 1px solid #ddd6cc;
        background: #ffffff;
        color: #1f1915;
        font-size: 12.5px;
        font-weight: 600;
        line-height: 1.3;
        cursor: pointer;
        transition: background 0.18s ease, border-color 0.18s ease, color 0.18s ease;
      }
      .nnv-api-btn[hidden] {
        display: none !important;
      }
      .nnv-api-btn:hover {
        background: #faf8f4;
        border-color: #1f1915;
      }
      .nnv-api-btn.is-primary {
        background: #1f1915;
        color: #ffffff;
        border-color: #1f1915;
      }
      .nnv-api-btn.is-primary:hover {
        background: #a12228;
        border-color: #a12228;
      }
      .nnv-api-select {
        padding: 6px 10px;
        border-radius: 999px;
        border: 1px solid #ddd6cc;
        background: #ffffff;
        color: #4f463f;
        font-size: 12.5px;
        line-height: 1.3;
        cursor: pointer;
      }
      .nnv-api-status {
        font-size: 12px;
        color: #8c8277;
        margin-left: auto;
      }
      @media (max-width: 540px) {
        .nnv-api-bar {
          gap: 8px;
          padding-bottom: 12px;
          margin-bottom: 18px;
        }
        .nnv-api-status {
          margin-left: 0;
          width: 100%;
          font-size: 11.5px;
        }
      }
      .exp-card-top-meta {
        flex-wrap: wrap;
        gap: 6px 10px;
      }
      .nnv-distance-badge {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 4px 10px;
        border-radius: 999px;
        background: #f4ebde;
        border: 1px solid #e3d1b7;
        color: #7c4d18;
        font-size: 12px;
        font-weight: 600;
        line-height: 1.2;
        white-space: nowrap;
        flex-shrink: 0;
      }
      .map-pin.is-nearest-geo {
        transform: translate(-50%, -100%) scale(1.22);
        z-index: 25;
        filter: drop-shadow(0 0 8px rgba(154, 101, 40, 0.7));
      }
      .nnv-toast {
        position: fixed;
        bottom: 24px;
        left: 50%;
        transform: translateX(-50%) translateY(16px);
        background: #221a14;
        color: #ffffff;
        padding: 10px 18px;
        border-radius: 999px;
        font-size: 13.5px;
        font-weight: 500;
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.22);
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.22s ease, transform 0.22s ease;
        z-index: 9999;
      }
      .nnv-toast.is-visible {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }
      .nnv-reveal-item {
        opacity: 0;
        transform: translateY(18px);
        transition: opacity 0.45s ease, transform 0.45s ease;
      }
      .nnv-reveal-item.is-revealed {
        opacity: 1;
        transform: translateY(0);
      }
      @media (prefers-reduced-motion: reduce) {
        .nnv-reveal-item {
          opacity: 1;
          transform: none;
          transition: none;
        }
      }
    `;
    document.head.appendChild(style);
  }

  let toastTimer = null;
  function showToast(message) {
    let el = document.getElementById('nnv-webapi-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'nnv-webapi-toast';
      el.className = 'nnv-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-visible'), 3000);
  }

  // Expose utility so toi-dk.js / content-pages.js can reuse cleanly
  window.NNVWebAPIs = window.NNVWebAPIs || {};
  window.NNVWebAPIs.showToast = showToast;

  // -----------------------------------------------------------------------
  // 1. WEB SHARE API & CLIPBOARD FALLBACK
  // -----------------------------------------------------------------------
  async function shareCurrentPage() {
    const shareData = {
      title: document.title || 'Nghệ nhân Việt — Di sản & làng nghề',
      text: 'Khám phá nghệ nhân và làng nghề truyền thống Việt Nam trên Nghệ nhân Việt:',
      url: window.location.href
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Đã sao chép liên kết trang vào bộ nhớ tạm!');
    } catch {
      showToast('Trình duyệt chưa hỗ trợ sao chép tự động — hãy sao chép trên thanh địa chỉ.');
    }
  }
  window.NNVWebAPIs.shareCurrentPage = shareCurrentPage;

  // -----------------------------------------------------------------------
  // 2. WEB SPEECH API (AUDIO GUIDE — THUYẾT MINH TỰ ĐỘNG)
  // -----------------------------------------------------------------------
  function initAudioGuide() {
    const storyArticle = document.querySelector('article.story-article');
    const artistArticle = document.querySelector('article.detail-content');
    const targetArticle = storyArticle || artistArticle;
    if (!targetArticle) return;

    // Chờ content-pages.js kết xuất xong nội dung
    const tryMount = (attempt = 0) => {
      const paragraphs = Array.from(targetArticle.querySelectorAll('h1, h2, h3, p, blockquote'))
        .map(el => (el.textContent || '').replace(/\s+/g, ' ').trim())
        .filter(text => text.length > 15);

      if (!paragraphs.length && attempt < 15) {
        setTimeout(() => tryMount(attempt + 1), 180);
        return;
      }
      if (!paragraphs.length || document.getElementById('nnv-audio-guide')) return;

      const supportsSpeech = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
      const hasNativeShareBtn = Boolean(
        document.querySelector('#artist-share-btn, #product-share-btn, #experience-share-btn')
      );
      if (!supportsSpeech && hasNativeShareBtn) return;

      const bar = document.createElement('div');
      bar.id = 'nnv-audio-guide';
      bar.className = 'nnv-api-bar';
      bar.setAttribute('aria-label', hasNativeShareBtn ? 'Công cụ thuyết minh' : 'Công cụ thuyết minh và chia sẻ');

      bar.innerHTML = `
        ${supportsSpeech ? `
          <button type="button" class="nnv-api-btn is-primary" id="nnv-tts-toggle">Nghe thuyết minh</button>
          <button type="button" class="nnv-api-btn" id="nnv-tts-stop" hidden>Dừng</button>
          <select id="nnv-tts-rate" class="nnv-api-select" aria-label="Tốc độ đọc">
            <option value="0.9">0.9x (Chậm)</option>
            <option value="1" selected>1.0x (Chuẩn)</option>
            <option value="1.2">1.2x (Nhanh)</option>
          </select>
        ` : ''}
        ${!hasNativeShareBtn ? '<button type="button" class="nnv-api-btn" id="nnv-page-share">Chia sẻ trang</button>' : ''}
        <span class="nnv-api-status" id="nnv-tts-status">${supportsSpeech ? `Audio Guide • ${paragraphs.length} đoạn` : 'Chia sẻ nhanh'}</span>
      `;

      targetArticle.insertBefore(bar, targetArticle.firstChild);
      document.getElementById('nnv-page-share')?.addEventListener('click', shareCurrentPage);

      if (!supportsSpeech) return;

      const synth = window.speechSynthesis;
      const btnToggle = document.getElementById('nnv-tts-toggle');
      const btnStop = document.getElementById('nnv-tts-stop');
      const rateSelect = document.getElementById('nnv-tts-rate');
      const statusEl = document.getElementById('nnv-tts-status');

      let currentIndex = 0;
      let isPlaying = false;
      let isPaused = false;

      function pickVietnameseVoice() {
        const voices = synth.getVoices() || [];
        return voices.find(v => /^vi\b/i.test(v.lang)) || voices.find(v => /vietnam/i.test(v.name)) || null;
      }

      function stopReading() {
        synth.cancel();
        isPlaying = false;
        isPaused = false;
        currentIndex = 0;
        btnToggle.textContent = 'Nghe thuyết minh';
        btnStop.hidden = true;
        statusEl.textContent = `Audio Guide • ${paragraphs.length} đoạn`;
      }

      function speakSegment(index) {
        if (index >= paragraphs.length) {
          stopReading();
          statusEl.textContent = 'Đã đọc xong toàn bộ bài.';
          return;
        }
        currentIndex = index;
        const utter = new SpeechSynthesisUtterance(paragraphs[index]);
        utter.lang = 'vi-VN';
        utter.rate = Number(rateSelect.value) || 1;
        const viVoice = pickVietnameseVoice();
        if (viVoice) utter.voice = viVoice;

        utter.onstart = () => {
          statusEl.textContent = `Đang đọc đoạn ${index + 1}/${paragraphs.length}...`;
        };
        utter.onend = () => {
          if (isPlaying && !isPaused) speakSegment(index + 1);
        };
        utter.onerror = () => {
          if (isPlaying) stopReading();
        };
        synth.speak(utter);
      }

      btnToggle.addEventListener('click', () => {
        if (!isPlaying) {
          synth.cancel();
          isPlaying = true;
          isPaused = false;
          btnToggle.textContent = 'Tạm dừng';
          btnStop.hidden = false;
          speakSegment(0);
        } else if (!isPaused) {
          synth.pause();
          isPaused = true;
          btnToggle.textContent = 'Tiếp tục';
          statusEl.textContent = `Đang tạm dừng (đoạn ${currentIndex + 1}/${paragraphs.length})`;
        } else {
          synth.resume();
          isPaused = false;
          btnToggle.textContent = 'Tạm dừng';
          statusEl.textContent = `Đang đọc đoạn ${currentIndex + 1}/${paragraphs.length}...`;
        }
      });

      btnStop.addEventListener('click', stopReading);
      rateSelect.addEventListener('change', () => {
        if (isPlaying && !isPaused) {
          synth.cancel();
          speakSegment(currentIndex);
        }
      });
      window.addEventListener('beforeunload', () => synth.cancel());
    };

    tryMount();
  }

  // -----------------------------------------------------------------------
  // 3. GEOLOCATION API — TÌM LÀNG NGHỀ GẦN TÔI (TRANG TRẢI NGHIỆM)
  // -----------------------------------------------------------------------
  const PROVINCE_COORDS = {
    'bac ninh': { name: 'Bắc Ninh', lat: 21.1861, lng: 106.0763 },
    'ha noi': { name: 'Hà Nội', lat: 20.7200, lng: 105.7500 },
    'hue': { name: 'Huế', lat: 16.4890, lng: 107.6180 },
    'da nang': { name: 'Đà Nẵng', lat: 15.8750, lng: 108.3160 },
    'khanh hoa': { name: 'Khánh Hòa', lat: 11.5450, lng: 108.9320 },
    'an giang': { name: 'An Giang', lat: 10.7010, lng: 105.1250 },
    'vinh long': { name: 'Vĩnh Long', lat: 9.9347, lng: 106.3456 },
    'ha giang': { name: 'Hà Giang', lat: 23.0950, lng: 104.9850 }
  };

  function normalizeProvince(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/gi, 'd')
      .toLowerCase()
      .trim();
  }

  function haversineKm(lat1, lng1, lat2, lng2) {
    const toRad = deg => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  function initNearestCraftGeo() {
    const actionsBar = document.querySelector('.experience-panel-actions');
    if (!actionsBar || document.getElementById('nnv-geo-nearest-btn')) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'nnv-geo-nearest-btn';
    btn.className = 'nnv-api-btn';
    btn.textContent = 'Làng nghề gần tôi';
    actionsBar.insertBefore(btn, actionsBar.firstChild);

    let geoActive = false;
    let originalOrder = [];

    function clearGeoMode(restoreOrder = true) {
      geoActive = false;
      btn.classList.remove('is-primary');
      btn.textContent = 'Làng nghề gần tôi';
      btn.setAttribute('aria-pressed', 'false');

      document.querySelectorAll('.nnv-distance-badge').forEach(el => el.remove());
      document.querySelectorAll('.map-pin.is-nearest-geo').forEach(pin => pin.classList.remove('is-nearest-geo'));

      if (restoreOrder && originalOrder.length) {
        const container = originalOrder[0]?.parentElement;
        if (container) {
          originalOrder.forEach(card => container.appendChild(card));
        }
        const statusEl = document.getElementById('experience-filter-status');
        if (statusEl) {
          const total = originalOrder.filter(c => !c.hidden).length || originalOrder.length;
          statusEl.innerHTML = `Đang hiển thị: <strong>Tất cả địa điểm (${total} trải nghiệm)</strong>`;
        }
      }
    }

    // Tự tắt chế độ lọc gần tôi nếu người dùng đổi sắp xếp hoặc bấm Xem tất cả
    document.getElementById('experience-sort')?.addEventListener('change', () => {
      if (geoActive) clearGeoMode(false);
    });
    document.getElementById('experience-reset-map')?.addEventListener('click', () => {
      if (geoActive) clearGeoMode(true);
    });

    btn.addEventListener('click', () => {
      // Nếu đang bật -> bấm lại để hủy ngay mà không cần tải lại trang
      if (geoActive) {
        clearGeoMode(true);
        showToast('Đã hủy sắp xếp theo vị trí.');
        return;
      }

      if (!('geolocation' in navigator)) {
        showToast('Trình duyệt của bạn không hỗ trợ định vị GPS.');
        return;
      }
      btn.disabled = true;
      btn.textContent = 'Đang định vị...';

      navigator.geolocation.getCurrentPosition(
        pos => {
          btn.disabled = false;
          const { latitude, longitude } = pos.coords;
          const cards = Array.from(document.querySelectorAll('.experience-card'));
          if (!cards.length) {
            btn.textContent = 'Làng nghề gần tôi';
            return;
          }

          if (!originalOrder.length) {
            originalOrder = cards.slice();
          }

          const container = cards[0].parentElement;
          let nearestProv = null;
          let nearestKm = Infinity;

          const ranked = cards.map(card => {
            const key = normalizeProvince(card.dataset.province);
            const coord = PROVINCE_COORDS[key];
            const km = coord ? haversineKm(latitude, longitude, coord.lat, coord.lng) : 99999;
            if (km < nearestKm && coord) {
              nearestKm = km;
              nearestProv = coord.name;
            }
            // Đặt badge gọn gàng ngay trong dòng tiêu đề meta của thẻ (trước sao đánh giá)
            let badge = card.querySelector('.nnv-distance-badge');
            if (!badge) {
              badge = document.createElement('span');
              badge.className = 'nnv-distance-badge';
              const topMeta = card.querySelector('.exp-card-top-meta');
              const ratingPill = topMeta?.querySelector('.exp-rating-pill');
              if (topMeta && ratingPill) {
                topMeta.insertBefore(badge, ratingPill);
              } else if (topMeta) {
                topMeta.appendChild(badge);
              } else {
                const body = card.querySelector('.content-card-body') || card;
                body.insertBefore(badge, body.firstChild);
              }
            }
            badge.textContent = km < 99999 ? `Cách bạn ~${km.toLocaleString('vi-VN')} km` : '';
            return { card, km };
          });

          ranked.sort((a, b) => a.km - b.km);
          ranked.forEach(item => container.appendChild(item.card));

          document.querySelectorAll('.map-pin').forEach(pin => {
            pin.classList.toggle(
              'is-nearest-geo',
              normalizeProvince(pin.dataset.province) === normalizeProvince(nearestProv)
            );
          });

          geoActive = true;
          btn.classList.add('is-primary');
          btn.textContent = 'Gần tôi nhất ×';
          btn.setAttribute('aria-pressed', 'true');

          const statusEl = document.getElementById('experience-filter-status');
          if (statusEl && nearestProv) {
            statusEl.innerHTML = `Đã sắp xếp theo vị trí của bạn — Gần nhất: <strong>${nearestProv} (~${nearestKm.toLocaleString('vi-VN')} km)</strong>`;
          }
          showToast(`Làng nghề gần bạn nhất: ${nearestProv} (~${nearestKm.toLocaleString('vi-VN')} km)`);
        },
        err => {
          btn.disabled = false;
          btn.textContent = 'Làng nghề gần tôi';
          const reason = err.code === 1
            ? 'Bạn đã từ chối quyền truy cập vị trí.'
            : 'Không thể lấy tọa độ GPS lúc này.';
          showToast(reason);
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
      );
    });
  }

  // -----------------------------------------------------------------------
  // 4. INTERSECTION OBSERVER — HIỆU ỨNG CUỘN MƯỢT & GHI NHẬN ĐỌC THỰC TẾ
  // -----------------------------------------------------------------------
  function initIntersectionFeatures() {
    if (!('IntersectionObserver' in window)) return;

    // 4a. Hiệu ứng hiện mượt khi cuộn vào khung nhìn
    const revealTargets = document.querySelectorAll(
      '.experience-card, .artist-card, .story-card, .pillar-card, .faq-item'
    );
    if (revealTargets.length) {
      const revealObserver = new IntersectionObserver(
        entries => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-revealed');
              revealObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
      );
      revealTargets.forEach(el => {
        el.classList.add('nnv-reveal-item');
        revealObserver.observe(el);
      });
    }

    // 4b. Ghi nhận "Đã khám phá di sản" khi người dùng thực sự cuộn đọc bài chi tiết
    const detailContainer = document.querySelector('article.story-article, article.detail-content');
    if (detailContainer) {
      const params = new URLSearchParams(window.location.search);
      const itemId = Number(params.get('id'));
      const bucket = detailContainer.classList.contains('story-article') ? 'stories' : 'artists';

      if (!Number.isNaN(itemId) && itemId > 0) {
        const sentinel = document.createElement('div');
        sentinel.setAttribute('aria-hidden', 'true');
        sentinel.style.height = '1px';
        detailContainer.appendChild(sentinel);

        const readObserver = new IntersectionObserver(
          entries => {
            if (!entries[0].isIntersecting) return;
            readObserver.disconnect();
            try {
              const key = 'ngheNhanViet.exploredHeritage';
              const parsed = JSON.parse(localStorage.getItem(key) || 'null');
              const state = parsed && typeof parsed === 'object' ? parsed : {};
              const list = Array.isArray(state[bucket]) ? state[bucket].map(Number).filter(n => !Number.isNaN(n)) : [];
              if (!list.includes(itemId)) {
                list.push(itemId);
                state[bucket] = list;
                localStorage.setItem(key, JSON.stringify(state));
                showToast('Đã ghi nhận vào Hành trình khám phá di sản của bạn!');
              }
            } catch {
              // Bỏ qua nếu trình duyệt chặn localStorage
            }
          },
          { threshold: 0.1 }
        );
        readObserver.observe(sentinel);
      }
    }
  }

  // Gỡ Service Worker & cache PWA cũ nếu trình duyệt từng đăng ký trước đó
  function cleanupLegacyServiceWorker() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations()
        .then(regs => regs.forEach(reg => reg.unregister()))
        .catch(() => {});
    }
    if ('caches' in window) {
      caches.keys()
        .then(keys => keys.filter(k => /^nnv-pwa-/i.test(k)).forEach(k => caches.delete(k)))
        .catch(() => {});
    }
  }

  // Khởi chạy 4 tính năng Web API khi DOM sẵn sàng
  function boot() {
    injectStyles();
    cleanupLegacyServiceWorker();
    initAudioGuide();
    initNearestCraftGeo();
    setTimeout(initIntersectionFeatures, 350);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();