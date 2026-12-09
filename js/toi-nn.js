/* =========================================================
   TOI-ARTISAN.JS — KHÔNG GIAN QUẢN LÝ 8 MỤC CỦA NGHỆ NHÂN
   (Phụ thuộc toi-core.js — chỉ tải trên pages/toi.html)
========================================================= */
(() => {
  'use strict';

  const ToiApp = window.ToiApp;
  if (!ToiApp) return;

  ToiApp.registerArtisan(function initArtisan() {
    const {
      KEYS: {
        ORDER_KEY,
        BOOKING_KEY,
        WORKSHOP_KEY,
        ARTISAN_PROFILE_KEY,
        ARTISAN_PRODUCT_KEY,
        ARTISAN_EXP_KEY,
        REPLY_KEY,
        MODERATION_KEY
      },
      DEFAULT_PRODUCT_PRICES,
      DEFAULT_EXP_PRICES,
      artists,
      products,
      experiences,
      dom: {
        artisanDashboard,
        artisanOrderSearch,
        artisanOrderStatusFilter,
        artisanBookingSearch,
        artisanBookingStatusFilter
      },
      escapeHtml,
      readSession,
      readJson,
      writeJson,
      pushAdminLog,
      applyArtisanOverridesToData,
      getActiveArtisan,
      isBookingOfArtist,
      isOrderOfArtist,
      resolveBookingArtist,
      resolveOrderArtist,
      refreshRoleSelectCounts,
      refreshActiveRoleDashboard
    } = ToiApp;

    // Đóng / Mở Popup Chỉnh sửa trong Tab 2 (Hồ sơ), Tab 3 (Sản phẩm), Tab 4 (Trải nghiệm) của Nghệ nhân
    const ARTISAN_MODAL_MAP = {
      profile: 'artisan-profile-modal',
      product: 'artisan-product-modal',
      experience: 'artisan-experience-modal'
    };

    function setArtisanEditModal(modalType, isOpen) {
      const modalId = ARTISAN_MODAL_MAP[modalType];
      const modalEl = modalId ? document.getElementById(modalId) : null;
      if (!modalEl) return;

      modalEl.hidden = !isOpen;
      modalEl.setAttribute('aria-hidden', String(!isOpen));

      const anyOpen = Object.values(ARTISAN_MODAL_MAP).some(id => {
        const el = document.getElementById(id);
        return Boolean(el && !el.hidden);
      });
      document.body.classList.toggle('artisan-modal-open', anyOpen);

      if (isOpen) {
        requestAnimationFrame(() => {
          modalEl.querySelector('input, textarea, select')?.focus();
        });
      }
    }

    function toggleArtisanEditSection(readViewId, formId, toggleBtnId, showForm) {
      if (formId.includes('profile')) {
        setArtisanEditModal('profile', Boolean(showForm));
      } else if (formId.includes('product')) {
        setArtisanEditModal('product', Boolean(showForm));
      } else if (formId.includes('experience')) {
        setArtisanEditModal('experience', Boolean(showForm));
      }
    }

    document.getElementById('btn-toggle-edit-profile')?.addEventListener('click', () => {
      setArtisanEditModal('profile', true);
    });
    document.getElementById('btn-toggle-edit-product')?.addEventListener('click', () => {
      setArtisanEditModal('product', true);
    });
    document.getElementById('btn-toggle-edit-experience')?.addEventListener('click', () => {
      setArtisanEditModal('experience', true);
    });

    document.querySelectorAll('[data-artisan-modal-close]').forEach(btn => {
      btn.addEventListener('click', () => {
        setArtisanEditModal(btn.dataset.artisanModalClose, false);
      });
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        Object.keys(ARTISAN_MODAL_MAP).forEach(key => setArtisanEditModal(key, false));
        ToiApp.closeAdminReportModal?.();
      }
    });

    /* =====================================================
       1. RENDER BẢNG ĐIỀU KHIỂN 6 MỤC CỦA NGHỆ NHÂN
    ===================================================== */
    function renderArtisanDashboard(session) {
      if (!artisanDashboard) return;
      applyArtisanOverridesToData();

      const artist = getActiveArtisan(session);
      if (!artist) return;

      refreshRoleSelectCounts();

      const myProduct = products.find(p => Number(p.artistId) === Number(artist.id)) || products[0];
      const myExp = experiences.find(e => Number(e.artistId) === Number(artist.id)) || experiences[0];

      const allWorkshopSettings = readJson(WORKSHOP_KEY, {});
      const mySettings = allWorkshopSettings[artist.id] || {
        openStatus: 'Đang mở cửa đón khách',
        openHours: '08:00 – 17:00 (Thứ 2 – Chủ nhật)',
        maxGuests: 'Tối đa 15 khách / lượt',
        visitorNote: artist.experience || `Xưởng của nghệ nhân ${artist.name} tại ${artist.place} đón du khách tham quan và tìm hiểu quy trình làm nghề.`
      };

      const allBookings = readJson(BOOKING_KEY, []);
      const allOrders = readJson(ORDER_KEY, []);

      const myBookings = allBookings.filter(b => isBookingOfArtist(b, artist));
      const myOrders = allOrders.filter(o => isOrderOfArtist(o, artist));

      const savedProdRevs = myProduct ? readJson(`ngheNhanViet.reviews.prod.${myProduct.id}`, []) : [];
      const savedExpRevs = myExp ? readJson(`ngheNhanViet.reviews.exp.${myExp.id}`, []) : [];
      const repliesMap = readJson(REPLY_KEY, {});

      const moderationMap = readJson(MODERATION_KEY, {});
      const combinedReviews = [
        ...savedProdRevs.map((r, i) => ({
          ...r,
          category: 'product',
          itemTitle: myProduct?.shortName || myProduct?.name || 'Sản phẩm',
          sourceLabel: `Sản phẩm: ${myProduct.shortName}`,
          key: `up-${myProduct.id}-${i}`,
          isNewUser: true
        })),
        ...savedExpRevs.map((r, i) => ({
          ...r,
          category: 'experience',
          itemTitle: myExp?.shortTitle || myExp?.title || 'Trải nghiệm',
          sourceLabel: `Trải nghiệm: ${myExp.shortTitle}`,
          key: `ue-${myExp.id}-${i}`,
          isNewUser: true
        })),
        ...(myProduct?.reviews || []).map((r, i) => ({
          ...r,
          category: 'product',
          itemTitle: myProduct?.shortName || myProduct?.name || 'Sản phẩm',
          sourceLabel: `Sản phẩm: ${myProduct.shortName}`,
          key: `dp-${myProduct.id}-${i}`,
          isNewUser: false
        })),
        ...(expObjReviews(myExp)).map((r, i) => ({
          ...r,
          category: 'experience',
          itemTitle: myExp?.shortTitle || myExp?.title || 'Trải nghiệm',
          sourceLabel: `Trải nghiệm: ${myExp.shortTitle}`,
          key: `de-${myExp.id}-${i}`,
          isNewUser: false
        }))
      ].filter(r => !moderationMap[r.key]?.deleted);

      function expObjReviews(expItem) {
        return Array.isArray(expItem?.reviews) ? expItem.reviews : [];
      }

      const unrepliedReviewsCount = combinedReviews.filter(r => !repliesMap[r.key]).length;
      const newUserReviewsCount = savedProdRevs.length + savedExpRevs.length;

      // --- MỤC 1: TỔNG QUAN 3 TẦNG THẺ (NHẬN DIỆN & ĐỔI TRẠNG THÁI NHANH + 4 THẺ KHÁCH ĐĂNG KÝ + VIỆC CẦN LÀM & GIAN HÀNG) ---
      const totalProdQtyOverview = myOrders.reduce((s, o) => s + Math.max(1, Number(o.quantity || 1)), 0);
      const pendingOrdersList = myOrders.filter(o => o.status !== 'confirmed' && o.status !== 'crafting');
      const confirmedProdCount = myOrders.length - pendingOrdersList.length;

      const totalExpGuestsOverview = myBookings.reduce((s, b) => s + Math.max(1, Number(b.people || 1)), 0);
      const pendingBookingsList = myBookings.filter(b => b.status !== 'approved');
      const approvedExpCount = myBookings.length - pendingBookingsList.length;

      // Cập nhật số đếm gọn trên thanh mục lục dọc bên trái
      const setArtNavCount = (id, count) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.textContent = `(${count})`;
        el.hidden = count === 0;
      };
      setArtNavCount('art-nav-orders-count', myOrders.length);
      setArtNavCount('art-nav-bookings-count', myBookings.length);
      setArtNavCount('art-nav-reviews-count', combinedReviews.length);

      const pad2 = n => String(n).padStart(2, '0');
      const prodScore = myProduct?.rating || '9,8';
      const expScore = myExp?.rating || '9,7';

      // TẦNG 1: ĐẦU TRANG XƯỞNG NGHỀ GỌN NHẸ (KHÔNG DÙNG BANNER TỐI)
      const overviewHeroEl = document.getElementById('artisan-overview-hero');
      if (overviewHeroEl) {
        overviewHeroEl.innerHTML = `
          <div class="artisan-studio-header">
            <div class="artisan-studio-identity">
              <img
                class="artisan-studio-avatar"
                src="${escapeHtml(artist.image)}"
                alt="Nghệ nhân ${escapeHtml(artist.name)}"
              >
              <div class="artisan-studio-meta">
                <h2>${escapeHtml(artist.name)}</h2>
                <p>${escapeHtml(artist.subtitle || 'Nghệ nhân truyền thống')} · ${escapeHtml(artist.craft)} · ${escapeHtml(artist.place)}</p>
              </div>
            </div>

            <div class="artisan-studio-actions">
              <div class="artisan-hero-public-links">
                <a class="artisan-public-link" href="./chi-tiet-nghe-nhan.html?id=${artist.id}">Hồ sơ ↗</a>
                ${myProduct ? `<span class="artisan-link-dot" aria-hidden="true">·</span><a class="artisan-public-link" href="./chi-tiet-san-pham.html?id=${myProduct.id}">Sản phẩm ↗</a>` : ''}
                ${myExp ? `<span class="artisan-link-dot" aria-hidden="true">·</span><a class="artisan-public-link" href="./chi-tiet-trai-nghiem.html?id=${myExp.id}">Trải nghiệm ↗</a>` : ''}
              </div>
              <button type="button" class="artisan-logout-btn" data-artisan-logout>Đăng xuất</button>
            </div>
          </div>
        `;
      }

      // TẦNG 2: DẢI 4 CHỈ SỐ KẺ CHỈ MẢNH KHÔNG KHUNG HỘP + THANH TRẠNG THÁI ĐÓN KHÁCH
      const ratingStripEl = document.getElementById('artisan-rating-alert-strip');
      if (ratingStripEl) {
        ratingStripEl.innerHTML = `
          <div class="artisan-metric-strip" aria-label="Tổng quan số liệu xưởng nghề">
            <button type="button" class="artisan-metric-col" data-artisan-jump-tab="bookings">
              <span class="artisan-metric-label">Lịch trải nghiệm</span>
              <strong class="artisan-metric-num">${pad2(pendingBookingsList.length > 0 ? pendingBookingsList.length : myBookings.length)}</strong>
              <span class="artisan-metric-sub">${
                pendingBookingsList.length > 0
                  ? `lịch chờ duyệt · ${totalExpGuestsOverview} khách`
                  : `đoàn đã đăng ký · ${totalExpGuestsOverview} khách`
              }</span>
              <span class="artisan-metric-link">Xem danh sách →</span>
            </button>

            <button type="button" class="artisan-metric-col" data-artisan-jump-tab="orders">
              <span class="artisan-metric-label">Yêu cầu đặt sản phẩm</span>
              <strong class="artisan-metric-num">${pad2(pendingOrdersList.length > 0 ? pendingOrdersList.length : myOrders.length)}</strong>
              <span class="artisan-metric-sub">${
                pendingOrdersList.length > 0
                  ? `yêu cầu chờ phản hồi · ${totalProdQtyOverview} SP`
                  : `yêu cầu đặt chế tác · ${totalProdQtyOverview} SP`
              }</span>
              <span class="artisan-metric-link">Xem danh sách →</span>
            </button>

            <button type="button" class="artisan-metric-col" data-artisan-jump-tab="reviews">
              <span class="artisan-metric-label">Bình luận chưa trả lời</span>
              <strong class="artisan-metric-num">${pad2(unrepliedReviewsCount)}</strong>
              <span class="artisan-metric-sub">${
                unrepliedReviewsCount > 0 ? `nhận xét mới cần phản hồi` : `đã phản hồi đủ ${combinedReviews.length} nhận xét`
              }</span>
              <span class="artisan-metric-link">Xem &amp; trả lời →</span>
            </button>

            <div class="artisan-metric-col is-static">
              <span class="artisan-metric-label">Điểm đánh giá</span>
              <strong class="artisan-metric-num">${escapeHtml(prodScore)} <small>/ 10</small></strong>
              <span class="artisan-metric-sub">SP ${escapeHtml(prodScore)} · Trải nghiệm ${escapeHtml(expScore)}</span>
              <span class="artisan-metric-stars" aria-label="Đánh giá xuất sắc">★★★★★</span>
            </div>
          </div>

          <div class="artisan-hero-quick-bar">
            <div class="artisan-hero-quick-controls">
              <label for="artisan-quick-open-status">Đón khách hôm nay:</label>
              <select id="artisan-quick-open-status" class="admin-select">
                <option value="Đang mở cửa đón khách" ${mySettings.openStatus === 'Đang mở cửa đón khách' ? 'selected' : ''}>Đang mở cửa đón khách</option>
                <option value="Chỉ nhận đoàn đặt lịch trước" ${mySettings.openStatus === 'Chỉ nhận đoàn đặt lịch trước' ? 'selected' : ''}>Chỉ nhận đoàn đặt lịch trước</option>
                <option value="Đang bận mùa vụ / Tạm ngưng đón đoàn" ${mySettings.openStatus.includes('Tạm ngưng') ? 'selected' : ''}>Đang bận mùa vụ / Tạm ngưng đón đoàn</option>
              </select>
              <input
                type="text"
                id="artisan-quick-open-hours"
                class="admin-input"
                value="${escapeHtml(mySettings.openHours)}"
                placeholder="Khung giờ mở cửa..."
              >
              <button type="button" class="artisan-save-status-btn" id="btn-artisan-quick-status-save">
                Lưu trạng thái
              </button>
            </div>
          </div>
        `;
      }

      // TẦNG 3: SỔ GHI CHÉP PHẲNG "SẮP TỚI TẠI XƯỞNG & YÊU CẦU GẦN ĐÂY"
      const workCardsEl = document.getElementById('artisan-overview-work-cards');
      if (workCardsEl) {
        const pendingTotal = pendingOrdersList.length + pendingBookingsList.length;

        const formatShortDate = raw => {
          if (!raw) return 'Trao đổi sau';
          const p = String(raw).split('-');
          return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : String(raw);
        };

        const timelineRows = [];

        pendingBookingsList.slice(0, 3).forEach(b => {
          timelineRows.push(`
            <div class="artisan-ledger-row">
              <div class="artisan-ledger-main">
                <span class="artisan-ledger-time">${escapeHtml(formatShortDate(b.date))}${b.timeSlot ? ` · ${escapeHtml(b.timeSlot)}` : ''}</span>
                <div class="artisan-ledger-title">
                  <i class="status-dot is-warn" aria-hidden="true"></i>
                  <strong>Lịch trải nghiệm · Chờ duyệt</strong>
                </div>
                <p>${escapeHtml(b.customerName || b.name || 'Du khách')} (${escapeHtml(b.people)} khách) — ${escapeHtml(b.shortTitle || b.title)}${b.phone ? ` · SĐT: ${escapeHtml(b.phone)}` : ''}</p>
              </div>
              <div class="artisan-ledger-actions">
                <button type="button" class="admin-mini-btn is-approve" data-artisan-approve-booking="${escapeHtml(b.bookingId)}">Duyệt lịch</button>
                <button type="button" class="artisan-ledger-link" data-artisan-jump-tab="bookings">Xem lịch →</button>
              </div>
            </div>
          `);
        });

        pendingOrdersList.slice(0, 3).forEach(o => {
          timelineRows.push(`
            <div class="artisan-ledger-row">
              <div class="artisan-ledger-main">
                <span class="artisan-ledger-time">Số lượng: ${escapeHtml(o.quantity)}</span>
                <div class="artisan-ledger-title">
                  <i class="status-dot is-warn" aria-hidden="true"></i>
                  <strong>Đặt chế tác · Chờ phản hồi</strong>
                </div>
                <p>${escapeHtml(o.customerName || 'Du khách')} — ${escapeHtml(o.shortName || o.name)}${o.phone ? ` · SĐT: ${escapeHtml(o.phone)}` : ''}</p>
              </div>
              <div class="artisan-ledger-actions">
                <button type="button" class="admin-mini-btn is-approve" data-artisan-confirm-order="${escapeHtml(o.orderId)}">Xác nhận</button>
                <button type="button" class="artisan-ledger-link" data-artisan-jump-tab="orders">Xem đơn →</button>
              </div>
            </div>
          `);
        });

        const approvedBookingsList = myBookings.filter(b => b.status === 'approved');
        const confirmedOrdersList = myOrders.filter(o => o.status === 'confirmed' || o.status === 'crafting');

        approvedBookingsList.forEach(b => {
          if (timelineRows.length >= 4) return;
          timelineRows.push(`
            <div class="artisan-ledger-row">
              <div class="artisan-ledger-main">
                <span class="artisan-ledger-time">${escapeHtml(formatShortDate(b.date))}${b.timeSlot ? ` · ${escapeHtml(b.timeSlot)}` : ''}</span>
                <div class="artisan-ledger-title">
                  <i class="status-dot is-ok" aria-hidden="true"></i>
                  <strong>Lịch đón khách · Đã duyệt</strong>
                </div>
                <p>${escapeHtml(b.customerName || b.name || 'Du khách')} (${escapeHtml(b.people)} khách) — ${escapeHtml(b.shortTitle || b.title)}${b.phone ? ` · SĐT: ${escapeHtml(b.phone)}` : ''}</p>
              </div>
              <div class="artisan-ledger-actions">
                <button type="button" class="artisan-ledger-link" data-artisan-jump-tab="bookings">Xem lịch →</button>
              </div>
            </div>
          `);
        });

        confirmedOrdersList.forEach(o => {
          if (timelineRows.length >= 4) return;
          timelineRows.push(`
            <div class="artisan-ledger-row">
              <div class="artisan-ledger-main">
                <span class="artisan-ledger-time">Số lượng: ${escapeHtml(o.quantity)}</span>
                <div class="artisan-ledger-title">
                  <i class="status-dot is-gold" aria-hidden="true"></i>
                  <strong>Đặt chế tác · ${escapeHtml(o.statusLabel || 'Nghệ nhân đã xác nhận')}</strong>
                </div>
                <p>${escapeHtml(o.customerName || 'Du khách')} — ${escapeHtml(o.shortName || o.name)}${o.phone ? ` · SĐT: ${escapeHtml(o.phone)}` : ''}</p>
              </div>
              <div class="artisan-ledger-actions">
                <button type="button" class="artisan-ledger-link" data-artisan-jump-tab="orders">Xem đơn →</button>
              </div>
            </div>
          `);
        });

        const orderRate = myOrders.length ? Math.round((confirmedProdCount / myOrders.length) * 100) : 100;
        const bookingRate = myBookings.length ? Math.round((approvedExpCount / myBookings.length) * 100) : 100;
        const repliedTotalOverview = combinedReviews.length - unrepliedReviewsCount;
        const replyRate = combinedReviews.length ? Math.round((repliedTotalOverview / combinedReviews.length) * 100) : 100;

        const maxBarVal = Math.max(1, myOrders.length, myBookings.length, combinedReviews.length);
        const orderBarPct = Math.round((myOrders.length / maxBarVal) * 100);
        const bookingBarPct = Math.round((myBookings.length / maxBarVal) * 100);
        const reviewBarPct = Math.round((combinedReviews.length / maxBarVal) * 100);

        workCardsEl.innerHTML = `
          <div class="artisan-charts-grid" aria-label="Biểu đồ tóm tắt hoạt động xưởng">
            <article class="artisan-chart-card">
              <div class="artisan-chart-head">
                <h3>Tiến độ xử lý công việc</h3>
                <span>Tự động cập nhật</span>
              </div>
              <div class="artisan-progress-list">
                <div class="artisan-prog-item">
                  <div class="artisan-prog-top">
                    <span>Đơn sản phẩm đã xác nhận</span>
                    <strong>${confirmedProdCount}/${myOrders.length} (${orderRate}%)</strong>
                  </div>
                  <div class="artisan-prog-track"><span class="artisan-prog-bar is-amber" style="width:${orderRate}%"></span></div>
                </div>
                <div class="artisan-prog-item">
                  <div class="artisan-prog-top">
                    <span>Lịch trải nghiệm đã duyệt</span>
                    <strong>${approvedExpCount}/${myBookings.length} (${bookingRate}%)</strong>
                  </div>
                  <div class="artisan-prog-track"><span class="artisan-prog-bar is-green" style="width:${bookingRate}%"></span></div>
                </div>
                <div class="artisan-prog-item">
                  <div class="artisan-prog-top">
                    <span>Bình luận đã phản hồi</span>
                    <strong>${repliedTotalOverview}/${combinedReviews.length} (${replyRate}%)</strong>
                  </div>
                  <div class="artisan-prog-track"><span class="artisan-prog-bar is-slate" style="width:${replyRate}%"></span></div>
                </div>
              </div>
            </article>

            <article class="artisan-chart-card">
              <div class="artisan-chart-head">
                <h3>Tương tác tại xưởng</h3>
                <span>Tổng hợp hiện tại</span>
              </div>
              <div class="artisan-bar-chart" role="img" aria-label="So sánh số đơn sản phẩm, lịch trải nghiệm và bình luận">
                <div class="artisan-bar-col">
                  <span class="artisan-bar-val">${myOrders.length}</span>
                  <div class="artisan-bar-well"><span class="artisan-bar-fill is-amber" style="height:${Math.max(10, orderBarPct)}%"></span></div>
                  <span class="artisan-bar-lbl">Đơn SP</span>
                </div>
                <div class="artisan-bar-col">
                  <span class="artisan-bar-val">${myBookings.length}</span>
                  <div class="artisan-bar-well"><span class="artisan-bar-fill is-green" style="height:${Math.max(10, bookingBarPct)}%"></span></div>
                  <span class="artisan-bar-lbl">Trải nghiệm</span>
                </div>
                <div class="artisan-bar-col">
                  <span class="artisan-bar-val">${combinedReviews.length}</span>
                  <div class="artisan-bar-well"><span class="artisan-bar-fill is-slate" style="height:${Math.max(10, reviewBarPct)}%"></span></div>
                  <span class="artisan-bar-lbl">Đánh giá</span>
                </div>
              </div>
            </article>
          </div>

          <div class="artisan-ledger-section">
            <div class="artisan-ledger-head">
              <h3>Sắp tới tại xưởng &amp; Yêu cầu gần đây</h3>
              <span class="artisan-ledger-summary">${
                pendingTotal > 0 ? `${pendingTotal} mục đang chờ xác nhận` : 'Mọi yêu cầu hiện tại đã được xử lý'
              }</span>
            </div>

            ${
              timelineRows.length > 0
                ? `<div class="artisan-ledger-list">${timelineRows.join('')}</div>`
                : `<p class="artisan-feed-empty">Hiện chưa có lịch hẹn trải nghiệm hay yêu cầu đặt sản phẩm nào. Khi du khách gửi yêu cầu mới, thông tin sẽ hiện ngay tại đây.</p>`
            }
          </div>
        `;
      }

      // --- MỤC 7: BÌNH LUẬN & ĐÁNH GIÁ CỦA NGHỆ NHÂN (CHIA 2 BẢNG CUỘN RIÊNG + LỌC + TRẢ LỜI NHANH) ---
      const revBadgeEl = document.getElementById('artisan-overview-review-badge');
      if (revBadgeEl) {
        revBadgeEl.textContent = `${combinedReviews.length} bình luận (${unrepliedReviewsCount} chưa trả lời)`;
      }

      const artRevSearchVal = String(document.getElementById('artisan-review-search')?.value || '').trim().toLowerCase();
      const artRevFilterVal = String(document.getElementById('artisan-review-filter')?.value || 'all');

      function filterArtisanReviews(list) {
        return list.filter(rev => {
          const hasReply = Boolean(repliesMap[rev.key]);
          if (artRevFilterVal === 'unreplied' && hasReply) return false;
          if (artRevFilterVal === 'replied' && !hasReply) return false;
          if (!artRevSearchVal) return true;
          const hay = `${rev.name || ''} ${rev.itemTitle || ''} ${rev.comment || ''} ${repliesMap[rev.key] || ''}`.toLowerCase();
          return hay.includes(artRevSearchVal);
        });
      }

      function renderArtisanReviewRows(list, isProductTable, emptyText) {
        if (!list.length) {
          return `
            <tr>
              <td colspan="5" class="admin-empty-row">${escapeHtml(emptyText)}</td>
            </tr>
          `;
        }
        const quickSample1 = isProductTable
          ? `Cảm ơn bạn đã yêu thích sản phẩm thủ công của xưởng ${artist.name}!`
          : `Cảm ơn bạn đã ghé thăm và trải nghiệm nghề truyền thống tại xưởng!`;
        const quickSample2 = isProductTable
          ? `Xưởng rất vui khi bạn hài lòng với chất liệu và đường nét chế tác thủ công.`
          : `Hẹn gặp lại bạn và gia đình trong những mùa trải nghiệm làng nghề tiếp theo!`;

        return list
          .map(rev => {
            const existingReply = repliesMap[rev.key] || '';
            const isHiddenByAdmin = Boolean(moderationMap[rev.key]?.hidden);
            return `
              <tr class="${isHiddenByAdmin ? 'admin-review-row-hidden' : ''}">
                <td>
                  <span class="admin-cell-title">${escapeHtml(rev.name)}</span>
                  <div class="admin-status-stack" style="margin-top:4px;">
                    ${rev.isNewUser ? `<span class="admin-badge is-warn">Mới gửi</span>` : ''}
                    ${
                      existingReply
                        ? `<span class="admin-badge is-ok">✓ Đã phản hồi</span>`
                        : `<span class="admin-badge is-warn">Chờ phản hồi</span>`
                    }
                    ${isHiddenByAdmin ? `<span class="admin-badge is-role">Quản lý đang tạm ẩn</span>` : ''}
                  </div>
                </td>
                <td>
                  <span class="admin-cell-title">${escapeHtml(rev.itemTitle)}</span>
                  <span class="admin-cell-sub">${escapeHtml(artist.place)}</span>
                </td>
                <td><span class="admin-badge is-ok">${escapeHtml(rev.score || '9,8')}</span></td>
                <td>
                  <div>“${escapeHtml(rev.comment)}”</div>
                  ${
                    existingReply
                      ? `<div class="admin-artisan-reply-note"><strong>Phản hồi của bạn:</strong> ${escapeHtml(existingReply)}</div>`
                      : `<span class="admin-cell-sub" style="margin-top:3px;">Bạn chưa phản hồi nhận xét này</span>`
                  }
                </td>
                <td class="artisan-reply-cell">
                  <form class="artisan-reply-form" data-reply-key="${escapeHtml(rev.key)}" style="margin-top:0;">
                    <input
                      type="text"
                      name="replyText"
                      class="admin-input"
                      value="${escapeHtml(existingReply)}"
                      placeholder="Nhập lời cảm ơn hoặc phản hồi..."
                      style="height:30px;min-width:155px;font-size:12px;"
                      required
                    >
                    <button type="submit" class="admin-mini-btn is-approve">Lưu</button>
                    ${
                      existingReply
                        ? `<button type="button" class="admin-mini-btn is-delete" data-artisan-clear-reply="${escapeHtml(rev.key)}" title="Xóa phản hồi">Xóa</button>`
                        : ''
                    }
                  </form>
                  <div class="artisan-quick-replies">
                    <button
                      type="button"
                      class="artisan-quick-chip"
                      data-artisan-quick-reply="${escapeHtml(rev.key)}"
                      data-quick-text="${escapeHtml(quickSample1)}"
                    >
                      + Cảm ơn quý khách
                    </button>
                    <button
                      type="button"
                      class="artisan-quick-chip"
                      data-artisan-quick-reply="${escapeHtml(rev.key)}"
                      data-quick-text="${escapeHtml(quickSample2)}"
                    >
                      + ${isProductTable ? 'Trân trọng sản phẩm' : 'Hẹn đón đoàn dịp tới'}
                    </button>
                  </div>
                </td>
              </tr>
            `;
          })
          .join('');
      }

      const allArtProdRevs = combinedReviews.filter(r => r.category === 'product');
      const allArtExpRevs = combinedReviews.filter(r => r.category === 'experience');
      const filteredArtProdRevs = filterArtisanReviews(allArtProdRevs);
      const filteredArtExpRevs = filterArtisanReviews(allArtExpRevs);

      const artProdBadgeEl = document.getElementById('artisan-prod-reviews-badge');
      if (artProdBadgeEl) {
        const unrepliedProd = allArtProdRevs.filter(r => !repliesMap[r.key]).length;
        artProdBadgeEl.textContent = `${filteredArtProdRevs.length} đánh giá · Điểm TB: ${myProduct?.rating || '9,8'}/10 (${unrepliedProd} chờ phản hồi)`;
      }

      const artExpBadgeEl = document.getElementById('artisan-exp-reviews-badge');
      if (artExpBadgeEl) {
        const unrepliedExp = allArtExpRevs.filter(r => !repliesMap[r.key]).length;
        artExpBadgeEl.textContent = `${filteredArtExpRevs.length} đánh giá · Điểm TB: ${myExp?.rating || '9,7'}/10 (${unrepliedExp} chờ phản hồi)`;
      }

      const artProdReviewsEl = document.getElementById('artisan-product-reviews-list');
      if (artProdReviewsEl) {
        artProdReviewsEl.innerHTML = renderArtisanReviewRows(
          filteredArtProdRevs,
          true,
          'Không có bình luận sản phẩm nào khớp với bộ lọc hiện tại.'
        );
      }

      const artExpReviewsEl = document.getElementById('artisan-experience-reviews-list');
      if (artExpReviewsEl) {
        artExpReviewsEl.innerHTML = renderArtisanReviewRows(
          filteredArtExpRevs,
          false,
          'Không có bình luận trải nghiệm nào khớp với bộ lọc hiện tại.'
        );
      }

      // --- MỤC 2: QUẢN LÝ HỒ SƠ NGHỆ NHÂN (HIỂN THỊ SẴN TỪ CONTENT-DATA + FORM CHỈNH SỬA) ---
      const profReadEl = document.getElementById('artisan-profile-ReadView');
      if (profReadEl) {
        const skillsList = Array.isArray(artist.skills) ? artist.skills : [];
        profReadEl.innerHTML = `
          <div class="artisan-read-card">
            <div class="artisan-read-top">
              <img class="artisan-read-thumb" src="${escapeHtml(artist.image)}" alt="${escapeHtml(artist.name)}">
              <dl class="artisan-read-dl">
                <div>
                  <dt>Họ và tên nghệ nhân</dt>
                  <dd>${escapeHtml(artist.name)}</dd>
                </div>
                <div>
                  <dt>Danh hiệu / Phụ đề</dt>
                  <dd>${escapeHtml(artist.subtitle || 'Nghệ nhân truyền thống')}</dd>
                </div>
                <div>
                  <dt>Nghề thủ công</dt>
                  <dd>${escapeHtml(artist.craft)}</dd>
                </div>
                <div>
                  <dt>Làng nghề / Địa phương</dt>
                  <dd>${escapeHtml(artist.place)}</dd>
                </div>
                <div>
                  <dt>Trạng thái đón khách</dt>
                  <dd>${escapeHtml(mySettings.openStatus)} (${escapeHtml(mySettings.openHours)})</dd>
                </div>
                <div>
                  <dt>Quy mô đón đoàn</dt>
                  <dd>${escapeHtml(mySettings.maxGuests)}</dd>
                </div>
              </dl>
            </div>

            <div class="artisan-read-block">
              <h3>Mô tả giới thiệu ngắn</h3>
              <p>${escapeHtml(artist.description)}</p>
            </div>

            <div class="artisan-read-block">
              <h3>Hành trình theo nghề &amp; Gìn giữ di sản</h3>
              <p>${escapeHtml(artist.journey)}</p>
            </div>

            <div class="artisan-read-block">
              <h3>Kỹ năng &amp; Kinh nghiệm truyền nghề</h3>
              <ul class="artisan-read-list">
                ${skillsList.map(s => `<li>${escapeHtml(s)}</li>`).join('')}
              </ul>
            </div>

            ${
              artist.quote
                ? `
              <div class="artisan-read-block">
                <h3>Câu nói tâm huyết</h3>
                <p><em>“${escapeHtml(artist.quote)}”</em></p>
              </div>
            `
                : ''
            }

            <div class="artisan-read-block">
              <h3>Hoạt động đón khách &amp; Lưu ý tại xưởng</h3>
              <p>${escapeHtml(mySettings.visitorNote || artist.experience)}</p>
            </div>
          </div>
        `;
      }

      const profName = document.getElementById('art-prof-name');
      const profSubtitle = document.getElementById('art-prof-subtitle');
      const profCraft = document.getElementById('art-prof-craft');
      const profPlace = document.getElementById('art-prof-place');
      const profDesc = document.getElementById('art-prof-desc');
      const profJourney = document.getElementById('art-prof-journey');
      const profSkills = document.getElementById('art-prof-skills');
      const profQuote = document.getElementById('art-prof-quote');
      const openStatusSelect = document.getElementById('workshop-open-status');
      const openHoursInput = document.getElementById('workshop-open-hours');
      const maxGuestsInput = document.getElementById('workshop-max-guests');
      const visitorNoteInput = document.getElementById('workshop-visitor-note');

      if (profName) profName.value = artist.name || '';
      if (profSubtitle) profSubtitle.value = artist.subtitle || '';
      if (profCraft) profCraft.value = artist.craft || '';
      if (profPlace) profPlace.value = artist.place || '';
      if (profDesc) profDesc.value = artist.description || '';
      if (profJourney) profJourney.value = artist.journey || '';
      if (profSkills) profSkills.value = Array.isArray(artist.skills) ? artist.skills.join('\n') : '';
      if (profQuote) profQuote.value = artist.quote || '';
      if (openStatusSelect) openStatusSelect.value = mySettings.openStatus;
      if (openHoursInput) openHoursInput.value = mySettings.openHours;
      if (maxGuestsInput) maxGuestsInput.value = mySettings.maxGuests;
      if (visitorNoteInput) visitorNoteInput.value = mySettings.visitorNote;

      // --- MỤC 3: QUẢN LÝ SẢN PHẨM & NGHỀ TRUYỀN THỐNG (HIỂN THỊ SẴN TỪ CONTENT-DATA + FORM SỬA) ---
      const prodReadEl = document.getElementById('artisan-product-ReadView');
      if (prodReadEl && myProduct) {
        const stepsList = Array.isArray(myProduct.steps) ? myProduct.steps : [];
        prodReadEl.innerHTML = `
          <div class="artisan-read-card">
            <div class="artisan-read-top">
              <img class="artisan-read-thumb" src="${escapeHtml(myProduct.image)}" alt="${escapeHtml(myProduct.name)}">
              <dl class="artisan-read-dl">
                <div>
                  <dt>Tên sản phẩm thủ công</dt>
                  <dd>${escapeHtml(myProduct.name)} (${escapeHtml(myProduct.shortName || '')})</dd>
                </div>
                <div>
                  <dt>Nghề truyền thống</dt>
                  <dd>${escapeHtml(myProduct.craft)}</dd>
                </div>
                <div>
                  <dt>Chất liệu chế tác</dt>
                  <dd>${escapeHtml(myProduct.material)}</dd>
                </div>
                <div>
                  <dt>Giá thành niêm yết</dt>
                  <dd class="artisan-read-price">${escapeHtml(myProduct.price || DEFAULT_PRODUCT_PRICES[myProduct.id] || 'Liên hệ nghệ nhân')}</dd>
                </div>
                <div>
                  <dt>Nguồn gốc xuất xứ</dt>
                  <dd>${escapeHtml(myProduct.origin)}</dd>
                </div>
                <div>
                  <dt>Tình trạng cung ứng</dt>
                  <dd>${escapeHtml(myProduct.stockStatus || 'Có sẵn tại xưởng & Nhận đặt chế tác')}</dd>
                </div>
              </dl>
            </div>

            <div class="artisan-read-block">
              <h3>Mô tả chi tiết sản phẩm</h3>
              <p>${escapeHtml(myProduct.detail || myProduct.description)}</p>
            </div>

            <div class="artisan-read-block">
              <h3>Ý nghĩa văn hóa của sản phẩm &amp; nghề</h3>
              <p>${escapeHtml(myProduct.meaning)}</p>
            </div>

            <div class="artisan-read-block">
              <h3>Các công đoạn chế tác thủ công tiêu biểu</h3>
              <ul class="artisan-read-list">
                ${stepsList.map(([stepTitle, stepDesc]) => `<li><strong>${escapeHtml(stepTitle)}:</strong> ${escapeHtml(stepDesc)}</li>`).join('')}
              </ul>
            </div>
          </div>
        `;
      }

      if (myProduct) {
        const prodNameInp = document.getElementById('art-prod-name');
        const prodCraftInp = document.getElementById('art-prod-craft');
        const prodMatInp = document.getElementById('art-prod-material');
        const prodPriceInp = document.getElementById('art-prod-price');
        const prodOriginInp = document.getElementById('art-prod-origin');
        const prodStatusSel = document.getElementById('art-prod-status');
        const prodDetailInp = document.getElementById('art-prod-detail');
        const prodMeaningInp = document.getElementById('art-prod-meaning');

        if (prodNameInp) prodNameInp.value = myProduct.name || '';
        if (prodCraftInp) prodCraftInp.value = myProduct.craft || '';
        if (prodMatInp) prodMatInp.value = myProduct.material || '';
        if (prodPriceInp) prodPriceInp.value = myProduct.price || DEFAULT_PRODUCT_PRICES[myProduct.id] || '';
        if (prodOriginInp) prodOriginInp.value = myProduct.origin || '';
        if (prodStatusSel && myProduct.stockStatus) prodStatusSel.value = myProduct.stockStatus;
        if (prodDetailInp) prodDetailInp.value = myProduct.detail || '';
        if (prodMeaningInp) prodMeaningInp.value = myProduct.meaning || '';
      }

      // --- MỤC 4: QUẢN LÝ HOẠT ĐỘNG TRẢI NGHIỆM (HIỂN THỊ SẴN TỪ CONTENT-DATA + FORM SỬA) ---
      const expReadEl = document.getElementById('artisan-experience-ReadView');
      if (expReadEl && myExp) {
        const actList = Array.isArray(myExp.activities) ? myExp.activities : [];
        expReadEl.innerHTML = `
          <div class="artisan-read-card">
            <div class="artisan-read-top">
              <img class="artisan-read-thumb" src="${escapeHtml(myExp.image)}" alt="${escapeHtml(myExp.title)}">
              <dl class="artisan-read-dl">
                <div>
                  <dt>Tên chương trình trải nghiệm</dt>
                  <dd>${escapeHtml(myExp.title)}</dd>
                </div>
                <div>
                  <dt>Địa điểm tổ chức</dt>
                  <dd>${escapeHtml(myExp.place)}</dd>
                </div>
                <div>
                  <dt>Thời lượng tham gia</dt>
                  <dd>${escapeHtml(myExp.duration)}</dd>
                </div>
                <div>
                  <dt>Chi phí / Giá trải nghiệm</dt>
                  <dd class="artisan-read-price">${escapeHtml(myExp.price || DEFAULT_EXP_PRICES[myExp.id] || 'Miễn phí tham quan')}</dd>
                </div>
                <div>
                  <dt>Người hướng dẫn</dt>
                  <dd>Nghệ nhân ${escapeHtml(artist.name)}</dd>
                </div>
                <div>
                  <dt>Điểm đánh giá từ du khách</dt>
                  <dd>${escapeHtml(myExp.rating || '9,7')} / 10 (${escapeHtml(myExp.reviewLabel || 'Xuất sắc')})</dd>
                </div>
              </dl>
            </div>

            <div class="artisan-read-block">
              <h3>Tóm tắt hoạt động</h3>
              <p>${escapeHtml(myExp.summary)}</p>
            </div>

            <div class="artisan-read-block">
              <h3>Giới thiệu không gian trải nghiệm tại làng nghề</h3>
              <p>${escapeHtml(myExp.intro)}</p>
            </div>

            <div class="artisan-read-block">
              <h3>Du khách sẽ được trải nghiệm những gì?</h3>
              <ul class="artisan-read-list">
                ${actList.map(act => `<li>${escapeHtml(act)}</li>`).join('')}
              </ul>
            </div>
          </div>
        `;
      }

      if (myExp) {
        const expTitleInp = document.getElementById('art-exp-title');
        const expDurInp = document.getElementById('art-exp-duration');
        const expPriceInp = document.getElementById('art-exp-price');
        const expPlaceInp = document.getElementById('art-exp-place');
        const expSumInp = document.getElementById('art-exp-summary');
        const expIntroInp = document.getElementById('art-exp-intro');
        const expActInp = document.getElementById('art-exp-activities');

        if (expTitleInp) expTitleInp.value = myExp.title || '';
        if (expDurInp) expDurInp.value = myExp.duration || '';
        if (expPriceInp) expPriceInp.value = myExp.price || DEFAULT_EXP_PRICES[myExp.id] || '';
        if (expPlaceInp) expPlaceInp.value = myExp.place || '';
        if (expSumInp) expSumInp.value = myExp.summary || '';
        if (expIntroInp) expIntroInp.value = myExp.intro || '';
        if (expActInp) expActInp.value = Array.isArray(myExp.activities) ? myExp.activities.join('\n') : '';
      }

      // --- MỤC 5: XEM DANH SÁCH SẢN PHẨM ĐĂNG KÝ MUA (NÚT THAO TÁC TRÊN 1 HÀNG NGANG) ---
      const ordSearchVal = String(artisanOrderSearch?.value || '').trim().toLowerCase();
      const ordStatusVal = String(artisanOrderStatusFilter?.value || 'all');

      const filteredOrders = myOrders.filter(o => {
        const isApproved = o.status === 'confirmed' || o.status === 'crafting';
        if (ordStatusVal === 'pending' && isApproved) return false;
        if (ordStatusVal === 'approved' && !isApproved) return false;
        if (!ordSearchVal) return true;
        const hay = `${o.customerName || ''} ${o.phone || ''} ${o.address || ''} ${o.note || ''}`.toLowerCase();
        return hay.includes(ordSearchVal);
      });

      const ordersListEl = document.getElementById('artisan-orders-list');
      const ordersEmptyEl = document.getElementById('artisan-orders-empty');

      if (ordersListEl) {
        if (!filteredOrders.length) {
          ordersListEl.innerHTML = '';
          if (ordersEmptyEl) ordersEmptyEl.hidden = false;
        } else {
          if (ordersEmptyEl) ordersEmptyEl.hidden = true;
          ordersListEl.innerHTML = filteredOrders
            .map(o => {
              const isConfirmed = o.status === 'confirmed';
              const isCrafting = o.status === 'crafting';
              const statusBadge = isCrafting
                ? 'Đang chế tác'
                : isConfirmed
                ? 'Đã xác nhận'
                : 'Chờ xác nhận';

              return `
                <tr>
                  <td>
                    <span class="admin-cell-title">${escapeHtml(o.customerName)}</span>
                    <span class="admin-cell-sub">${escapeHtml(o.phone)}${o.email ? ` · ${escapeHtml(o.email)}` : ''}</span>
                  </td>
                  <td>
                    <a class="admin-cell-title" href="./chi-tiet-san-pham.html?id=${encodeURIComponent(o.productId)}">${escapeHtml(o.shortName || o.name)}</a>
                    <span class="admin-cell-sub">${escapeHtml(o.craft || o.place)}</span>
                  </td>
                  <td>
                    <span class="admin-cell-title">${escapeHtml(o.quantity)} sản phẩm</span>
                    <span class="admin-cell-sub">${escapeHtml(myProduct?.price || DEFAULT_PRODUCT_PRICES[o.productId] || 'Theo giá xưởng')}</span>
                  </td>
                  <td>
                    <div>${escapeHtml(o.address || 'Chưa cung cấp / Trao đổi sau')}</div>
                    ${o.requestType ? `<span class="admin-cell-sub"><strong>Nhu cầu:</strong> ${escapeHtml(o.requestType)}</span>` : ''}
                    ${o.contactChannel ? `<span class="admin-cell-sub"><strong>Kênh:</strong> ${escapeHtml(o.contactChannel)}</span>` : ''}
                  </td>
                  <td>
                    <span class="admin-cell-sub">${escapeHtml(o.note || '—')}</span>
                    ${
                      Array.isArray(o.customerReplies) && o.customerReplies.length
                        ? `<div class="admin-cell-sub" style="margin-top:5px;color:#573e32;"><strong>Khách nhắn thêm:</strong> ${escapeHtml(o.customerReplies[o.customerReplies.length - 1].text)}</div>`
                        : ''
                    }
                    ${
                      o.artisanNote
                        ? `<div class="admin-artisan-reply-note" style="margin-top:6px;"><strong>Bạn đã phản hồi:</strong> ${escapeHtml(o.artisanNote)}</div>`
                        : ''
                    }
                    <form class="artisan-order-reply-form" data-order-reply-id="${escapeHtml(o.orderId)}" style="display:flex;gap:6px;margin-top:8px;">
                      <input
                        type="text"
                        name="artisanOrderNote"
                        class="admin-input"
                        value="${escapeHtml(o.artisanNote || '')}"
                        placeholder="Nhập báo giá / hẹn trao đổi với khách..."
                        style="height:30px;min-width:170px;font-size:12px;"
                        required
                      >
                      <button type="submit" class="admin-mini-btn is-approve">Gửi</button>
                    </form>
                  </td>
                  <td>
                    <span class="admin-badge ${isConfirmed || isCrafting ? 'is-ok' : 'is-warn'}">
                      ${escapeHtml(statusBadge)}
                    </span>
                  </td>
                  <td class="col-actions">
                    <div class="admin-row-actions">
                      <button type="button" class="admin-mini-btn is-approve" data-artisan-confirm-order="${escapeHtml(o.orderId)}">
                        Xác nhận
                      </button>
                      <button type="button" class="admin-mini-btn is-craft" data-artisan-craft-order="${escapeHtml(o.orderId)}">
                        Chế tác
                      </button>
                      <button type="button" class="admin-mini-btn is-delete" data-artisan-delete-order="${escapeHtml(o.orderId)}">
                        Xóa
                      </button>
                    </div>
                  </td>
                </tr>
              `;
            })
            .join('');
        }
      }

      // --- MỤC 6: XEM DANH SÁCH ĐĂNG KÝ TRẢI NGHIỆM (NÚT THAO TÁC TRÊN 1 HÀNG NGANG) ---
      const bkSearchVal = String(artisanBookingSearch?.value || '').trim().toLowerCase();
      const bkStatusVal = String(artisanBookingStatusFilter?.value || 'all');

      const filteredBookings = myBookings.filter(b => {
        const isApproved = b.status === 'approved';
        if (bkStatusVal === 'pending' && isApproved) return false;
        if (bkStatusVal === 'approved' && !isApproved) return false;
        if (!bkSearchVal) return true;
        const hay = `${b.name || ''} ${b.phone || ''} ${b.date || ''} ${b.note || ''}`.toLowerCase();
        return hay.includes(bkSearchVal);
      });

      const bookingsListEl = document.getElementById('artisan-bookings-list');
      const bookingsEmptyEl = document.getElementById('artisan-bookings-empty');

      if (bookingsListEl) {
        if (!filteredBookings.length) {
          bookingsListEl.innerHTML = '';
          if (bookingsEmptyEl) bookingsEmptyEl.hidden = false;
        } else {
          if (bookingsEmptyEl) bookingsEmptyEl.hidden = true;
          bookingsListEl.innerHTML = filteredBookings
            .map(b => {
              const isApproved = b.status === 'approved';
              return `
                <tr>
                  <td>
                    <span class="admin-cell-title">${escapeHtml(b.name)}</span>
                    <span class="admin-cell-sub">${escapeHtml(b.phone)}${b.email ? ` · ${escapeHtml(b.email)}` : ''}</span>
                  </td>
                  <td>
                    <a class="admin-cell-title" href="./chi-tiet-trai-nghiem.html?id=${encodeURIComponent(b.experienceId)}">${escapeHtml(b.shortTitle || b.title)}</a>
                    <span class="admin-cell-sub">${escapeHtml(myExp?.price || DEFAULT_EXP_PRICES[b.experienceId] || b.place)}</span>
                  </td>
                  <td>
                    <strong>${escapeHtml(b.date)}</strong>
                    ${b.timeSlot ? `<span class="admin-cell-sub">${escapeHtml(b.timeSlot)}</span>` : ''}
                  </td>
                  <td>
                    <div>${escapeHtml(b.people)} người</div>
                    ${b.visitType ? `<span class="admin-cell-sub">${escapeHtml(b.visitType)}</span>` : ''}
                    ${b.contactChannel ? `<span class="admin-cell-sub"><strong>Kênh:</strong> ${escapeHtml(b.contactChannel)}</span>` : ''}
                  </td>
                  <td>
                    <span class="admin-cell-sub">${escapeHtml(b.note || '—')}</span>
                    ${
                      Array.isArray(b.customerReplies) && b.customerReplies.length
                        ? `<div class="admin-cell-sub" style="margin-top:5px;color:#573e32;"><strong>Khách nhắn thêm:</strong> ${escapeHtml(b.customerReplies[b.customerReplies.length - 1].text)}</div>`
                        : ''
                    }
                    ${
                      b.artisanNote
                        ? `<div class="admin-artisan-reply-note" style="margin-top:6px;"><strong>Bạn đã phản hồi:</strong> ${escapeHtml(b.artisanNote)}</div>`
                        : ''
                    }
                    <form class="artisan-booking-reply-form" data-booking-reply-id="${escapeHtml(b.bookingId)}" style="display:flex;gap:6px;margin-top:8px;">
                      <input
                        type="text"
                        name="artisanBookingNote"
                        class="admin-input"
                        value="${escapeHtml(b.artisanNote || '')}"
                        placeholder="Nhập xác nhận giờ đón / lưu ý cho đoàn..."
                        style="height:30px;min-width:170px;font-size:12px;"
                        required
                      >
                      <button type="submit" class="admin-mini-btn is-approve">Gửi</button>
                    </form>
                  </td>
                  <td>
                    <span class="admin-badge ${isApproved ? 'is-ok' : 'is-warn'}">
                      ${isApproved ? 'Đã duyệt lịch' : 'Chờ duyệt'}
                    </span>
                  </td>
                  <td class="col-actions">
                    <div class="admin-row-actions">
                      ${
                        !isApproved
                          ? `<button type="button" class="admin-mini-btn is-approve" data-artisan-approve-booking="${escapeHtml(b.bookingId)}">Duyệt lịch</button>`
                          : `<span class="admin-badge is-ok">✓ Đã duyệt</span>`
                      }
                      <button type="button" class="admin-mini-btn is-delete" data-artisan-delete-booking="${escapeHtml(b.bookingId)}">Xóa</button>
                    </div>
                  </td>
                </tr>
              `;
            })
            .join('');
        }
      }

      // --- MỤC 8: XUẤT BÁO CÁO (HIỂN THỊ SẴN THỐNG KÊ SẢN PHẨM & TRẢI NGHIỆM CỦA NGHỆ NHÂN) ---
      const totalProdQty = myOrders.reduce((s, o) => s + Math.max(1, Number(o.quantity || 1)), 0);
      const confirmedProdOrders = myOrders.filter(o => o.status === 'confirmed' || o.status === 'crafting').length;
      const pendingProdOrders = myOrders.length - confirmedProdOrders;

      const totalExpGuests = myBookings.reduce((s, b) => s + Math.max(1, Number(b.people || 1)), 0);
      const approvedExpBookings = myBookings.filter(b => b.status === 'approved').length;
      const pendingExpBookings = myBookings.length - approvedExpBookings;

      const repliedCount = combinedReviews.length - unrepliedReviewsCount;
      const nowReportStr = new Intl.DateTimeFormat('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      }).format(new Date());

      const artRepSubEl = document.getElementById('artisan-report-subtitle');
      if (artRepSubEl) {
        artRepSubEl.textContent = `Xưởng nghệ nhân ${artist.name} (${artist.craft} — ${artist.place}) · Cập nhật lúc ${nowReportStr}`;
      }

      const artRepCardsEl = document.getElementById('artisan-report-summary-cards');
      if (artRepCardsEl) {
        artRepCardsEl.innerHTML = `
          <div class="admin-report-stat">
            <span>Sản phẩm đăng ký mua</span>
            <strong>${myOrders.length} đơn (${totalProdQty} SP)</strong>
            <small>${confirmedProdOrders} đã xác nhận · ${pendingProdOrders} chờ xử lý</small>
          </div>
          <div class="admin-report-stat">
            <span>Đăng ký trải nghiệm</span>
            <strong>${myBookings.length} lịch (${totalExpGuests} khách)</strong>
            <small>${approvedExpBookings} đã duyệt · ${pendingExpBookings} chờ duyệt</small>
          </div>
          <div class="admin-report-stat">
            <span>Điểm đánh giá trung bình</span>
            <strong>SP ${escapeHtml(myProduct?.rating || '9,8')} · TN ${escapeHtml(myExp?.rating || '9,7')}</strong>
            <small>Thang điểm 10 (${escapeHtml(myProduct?.reviewLabel || 'Xuất sắc')})</small>
          </div>
          <div class="admin-report-stat">
            <span>Bình luận &amp; Phản hồi</span>
            <strong>${combinedReviews.length} bình luận</strong>
            <small>${repliedCount} đã trả lời · ${unrepliedReviewsCount} chờ phản hồi</small>
          </div>
        `;
      }

      const artRepBreakdownEl = document.getElementById('artisan-report-breakdown-body');
      if (artRepBreakdownEl) {
        const prodReviewsTotal = (myProduct?.reviews?.length || 0) + savedProdRevs.length;
        const expReviewsTotal = (myExp?.reviews?.length || 0) + savedExpRevs.length;
        artRepBreakdownEl.innerHTML = `
          <tr>
            <td><span class="admin-badge is-role">Sản phẩm thủ công</span></td>
            <td>
              <span class="admin-cell-title">${escapeHtml(myProduct ? myProduct.name : 'Đang cập nhật')}</span>
              <span class="admin-cell-sub">Giá: ${escapeHtml(myProduct ? myProduct.price : 'Liên hệ')}</span>
            </td>
            <td><strong>${myOrders.length} đơn đặt mua</strong> (${totalProdQty} sản phẩm)</td>
            <td><span class="admin-badge is-ok">${confirmedProdOrders} đơn đã xác nhận</span></td>
            <td><span class="admin-badge ${pendingProdOrders > 0 ? 'is-warn' : 'is-ok'}">${pendingProdOrders} đơn chờ duyệt</span></td>
            <td><strong>${escapeHtml(myProduct?.rating || '9,8')}/10</strong> (${prodReviewsTotal} nhận xét)</td>
          </tr>
          <tr>
            <td><span class="admin-badge is-role">Hoạt động trải nghiệm</span></td>
            <td>
              <span class="admin-cell-title">${escapeHtml(myExp ? myExp.title : 'Đang cập nhật')}</span>
              <span class="admin-cell-sub">Chi phí: ${escapeHtml(myExp ? myExp.price : 'Miễn phí tham quan')}</span>
            </td>
            <td><strong>${myBookings.length} đoàn đăng ký</strong> (${totalExpGuests} khách)</td>
            <td><span class="admin-badge is-ok">${approvedExpBookings} lịch đã duyệt</span></td>
            <td><span class="admin-badge ${pendingExpBookings > 0 ? 'is-warn' : 'is-ok'}">${pendingExpBookings} lịch chờ duyệt</span></td>
            <td><strong>${escapeHtml(myExp?.rating || '9,7')}/10</strong> (${expReviewsTotal} nhận xét)</td>
          </tr>
        `;
      }

      const artRepTextarea = document.getElementById('artisan-report-textarea');
      if (artRepTextarea) {
        const reportLines = [
          `====================================================================`,
          `        BÁO CÁO HOẠT ĐỘNG XƯỞNG NGHỆ NHÂN — NGHỆ NHÂN VIỆT`,
          `====================================================================`,
          `Nghệ nhân phụ trách : ${artist.name} (${artist.subtitle || artist.craft})`,
          `Nghề truyền thống   : ${artist.craft}`,
          `Địa điểm xưởng      : ${artist.place}`,
          `Trạng thái mở cửa   : ${mySettings.openStatus} (${mySettings.openHours})`,
          `Thời gian lập       : ${nowReportStr}`,
          ``,
          `I. THỐNG KÊ SẢN PHẨM THỦ CÔNG`,
          `--------------------------------------------------------------------`,
          `- Sản phẩm chính    : ${myProduct ? myProduct.name : 'Đang cập nhật'}`,
          `- Chất liệu         : ${myProduct ? myProduct.material : 'Thủ công'}`,
          `- Giá niêm yết      : ${myProduct ? myProduct.price : 'Liên hệ'}`,
          `- Điểm đánh giá SP  : ${myProduct?.rating || '9,8'} / 10 (${myProduct?.reviewLabel || 'Xuất sắc'})`,
          `- Tổng đơn đặt mua  : ${myOrders.length} đơn (Tổng cộng: ${totalProdQty} sản phẩm)`,
          `  + Đã xác nhận / Đang chế tác : ${confirmedProdOrders} đơn`,
          `  + Đang chờ xác nhận          : ${pendingProdOrders} đơn`,
          ``
        ];

        if (myOrders.length) {
          reportLines.push(`  Danh sách khách đặt mua sản phẩm:`);
          myOrders.forEach((o, idx) => {
            const st = o.status === 'crafting' ? 'Đang chế tác' : o.status === 'confirmed' ? 'Đã xác nhận' : 'Chờ xác nhận';
            reportLines.push(
              `  ${idx + 1}. ${o.customerName} (${o.phone}) — Đặt ${o.quantity} × ${o.shortName || o.name} — Nhận tại: ${o.address || 'Tại xưởng'} [${st}]`
            );
          });
          reportLines.push(``);
        }

        reportLines.push(
          `II. THỐNG KÊ HOẠT ĐỘNG TRẢI NGHIỆM LÀNG NGHỀ`,
          `--------------------------------------------------------------------`,
          `- Chương trình      : ${myExp ? myExp.title : 'Đang cập nhật'}`,
          `- Thời lượng        : ${myExp ? myExp.duration : 'Theo chương trình'}`,
          `- Chi phí tham gia  : ${myExp ? myExp.price : 'Miễn phí tham quan'}`,
          `- Điểm đánh giá TN  : ${myExp?.rating || '9,7'} / 10 (${myExp?.reviewLabel || 'Xuất sắc'})`,
          `- Tổng lịch đăng ký : ${myBookings.length} đoàn (Tổng cộng: ${totalExpGuests} lượt khách)`,
          `  + Đã duyệt lịch đón đoàn : ${approvedExpBookings} lịch`,
          `  + Đang chờ duyệt         : ${pendingExpBookings} lịch`,
          ``
        );

        if (myBookings.length) {
          reportLines.push(`  Danh sách đoàn đăng ký trải nghiệm:`);
          myBookings.forEach((b, idx) => {
            const st = b.status === 'approved' ? 'Đã duyệt lịch' : 'Chờ duyệt';
            reportLines.push(
              `  ${idx + 1}. ${b.name} (${b.phone}) — Ngày hẹn: ${b.date} — Quy mô: ${b.people} người [${st}]`
            );
          });
          reportLines.push(``);
        }

        reportLines.push(
          `III. TỔNG HỢP BÌNH LUẬN & ĐÁNH GIÁ CỦA DU KHÁCH`,
          `--------------------------------------------------------------------`,
          `- Tổng số bình luận : ${combinedReviews.length} bình luận`,
          `- Đã phản hồi       : ${repliedCount} bình luận`,
          `- Chờ phản hồi      : ${unrepliedReviewsCount} bình luận`,
          `====================================================================`
        );

        artRepTextarea.value = reportLines.join('\n');
      }
    }

    // Chuyển tab trong bảng điều khiển Nghệ nhân (6 mục)
    const artisanTabBtns = Array.from(document.querySelectorAll('[data-artisan-tab]'));
    const artisanTabPanels = Array.from(document.querySelectorAll('[data-artisan-panel]'));

    function activateArtisanTab(target) {
      artisanTabBtns.forEach(b => {
        const active = b.dataset.artisanTab === target;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      artisanTabPanels.forEach(p => {
        const active = p.dataset.artisanPanel === target;
        p.hidden = !active;
        p.classList.toggle('is-active', active);
      });
    }

    artisanTabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        activateArtisanTab(btn.dataset.artisanTab);
      });
    });

    artisanOrderSearch?.addEventListener('input', () => renderArtisanDashboard(readSession()));
    artisanOrderStatusFilter?.addEventListener('change', () => renderArtisanDashboard(readSession()));
    artisanBookingSearch?.addEventListener('input', () => renderArtisanDashboard(readSession()));
    artisanBookingStatusFilter?.addEventListener('change', () => renderArtisanDashboard(readSession()));
    document.getElementById('artisan-review-search')?.addEventListener('input', () => renderArtisanDashboard(readSession()));
    document.getElementById('artisan-review-filter')?.addEventListener('change', () => renderArtisanDashboard(readSession()));

    // Lưu Mục 2 của Nghệ nhân: Quản lý hồ sơ nghệ nhân & đóng form về chế độ xem
    const artisanProfileForm = document.getElementById('artisan-profile-form');
    const artProfMsg = document.getElementById('art-prof-save-msg');
    artisanProfileForm?.addEventListener('submit', event => {
      event.preventDefault();
      const session = readSession();
      const artist = getActiveArtisan(session);
      if (!artist) return;

      const fd = new FormData(artisanProfileForm);
      const rawSkills = String(fd.get('skills') || '')
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(Boolean);

      const profOverrides = readJson(ARTISAN_PROFILE_KEY, {});
      profOverrides[artist.id] = {
        name: String(fd.get('name') || artist.name).trim(),
        subtitle: String(fd.get('subtitle') || artist.subtitle).trim(),
        craft: String(fd.get('craft') || artist.craft).trim(),
        place: String(fd.get('place') || artist.place).trim(),
        description: String(fd.get('description') || artist.description).trim(),
        journey: String(fd.get('journey') || artist.journey).trim(),
        skills: rawSkills.length ? rawSkills : artist.skills,
        quote: String(fd.get('quote') || '').trim() || null
      };
      writeJson(ARTISAN_PROFILE_KEY, profOverrides);

      const allSettings = readJson(WORKSHOP_KEY, {});
      allSettings[artist.id] = {
        openStatus: String(fd.get('openStatus') || 'Đang mở cửa đón khách'),
        openHours: String(fd.get('openHours') || '08:00 – 17:00 (Thứ 2 – Chủ nhật)'),
        maxGuests: String(fd.get('maxGuests') || 'Tối đa 15 khách / lượt'),
        visitorNote: String(fd.get('visitorNote') || '')
      };
      writeJson(WORKSHOP_KEY, allSettings);

      applyArtisanOverridesToData();
      pushAdminLog(`Nghệ nhân ${artist.name} đã cập nhật hồ sơ & lịch mở cửa xưởng.`);
      toggleArtisanEditSection('artisan-profile-ReadView', 'artisan-profile-form', 'btn-toggle-edit-profile', false);
      renderArtisanDashboard(session);

      if (artProfMsg) {
        artProfMsg.hidden = false;
        artProfMsg.textContent = '✓ Đã cập nhật hồ sơ nghệ nhân thành công!';
        setTimeout(() => {
          artProfMsg.hidden = true;
          artProfMsg.textContent = '';
        }, 3000);
      }
    });

    // Lưu Mục 3 của Nghệ nhân: Quản lý sản phẩm và nghề truyền thống & đóng form về chế độ xem
    const artisanProductForm = document.getElementById('artisan-product-form');
    const artProdMsg = document.getElementById('art-prod-save-msg');
    artisanProductForm?.addEventListener('submit', event => {
      event.preventDefault();
      const session = readSession();
      const artist = getActiveArtisan(session);
      if (!artist) return;

      const myProduct = products.find(p => Number(p.artistId) === Number(artist.id));
      if (!myProduct) return;

      const fd = new FormData(artisanProductForm);
      const prodOverrides = readJson(ARTISAN_PRODUCT_KEY, {});
      prodOverrides[myProduct.id] = {
        name: String(fd.get('name') || myProduct.name).trim(),
        craft: String(fd.get('craft') || myProduct.craft).trim(),
        material: String(fd.get('material') || myProduct.material).trim(),
        price: String(fd.get('price') || myProduct.price).trim(),
        origin: String(fd.get('origin') || myProduct.origin).trim(),
        stockStatus: String(fd.get('stockStatus') || 'Có sẵn tại xưởng & Nhận đặt chế tác').trim(),
        detail: String(fd.get('detail') || myProduct.detail).trim(),
        meaning: String(fd.get('meaning') || myProduct.meaning).trim()
      };
      writeJson(ARTISAN_PRODUCT_KEY, prodOverrides);

      applyArtisanOverridesToData();
      pushAdminLog(`Nghệ nhân ${artist.name} đã cập nhật sản phẩm "${prodOverrides[myProduct.id].name}".`);
      toggleArtisanEditSection('artisan-product-ReadView', 'artisan-product-form', 'btn-toggle-edit-product', false);
      renderArtisanDashboard(session);

      if (artProdMsg) {
        artProdMsg.hidden = false;
        artProdMsg.textContent = '✓ Đã cập nhật thông tin sản phẩm & nghề truyền thống!';
        setTimeout(() => {
          artProdMsg.hidden = true;
          artProdMsg.textContent = '';
        }, 3000);
      }
    });

    // Lưu Mục 4 của Nghệ nhân: Quản lý hoạt động trải nghiệm & đóng form về chế độ xem
    const artisanExpForm = document.getElementById('artisan-experience-form');
    const artExpMsg = document.getElementById('art-exp-save-msg');
    artisanExpForm?.addEventListener('submit', event => {
      event.preventDefault();
      const session = readSession();
      const artist = getActiveArtisan(session);
      if (!artist) return;

      const myExp = experiences.find(e => Number(e.artistId) === Number(artist.id));
      if (!myExp) return;

      const fd = new FormData(artisanExpForm);
      const rawActivities = String(fd.get('activities') || '')
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(Boolean);

      const expOverrides = readJson(ARTISAN_EXP_KEY, {});
      expOverrides[myExp.id] = {
        title: String(fd.get('title') || myExp.title).trim(),
        duration: String(fd.get('duration') || myExp.duration).trim(),
        price: String(fd.get('price') || myExp.price).trim(),
        place: String(fd.get('place') || myExp.place).trim(),
        summary: String(fd.get('summary') || myExp.summary).trim(),
        intro: String(fd.get('intro') || myExp.intro).trim(),
        activities: rawActivities.length ? rawActivities : myExp.activities
      };
      writeJson(ARTISAN_EXP_KEY, expOverrides);

      applyArtisanOverridesToData();
      pushAdminLog(`Nghệ nhân ${artist.name} đã cập nhật hoạt động trải nghiệm "${expOverrides[myExp.id].title}".`);
      toggleArtisanEditSection('artisan-experience-ReadView', 'artisan-experience-form', 'btn-toggle-edit-experience', false);
      renderArtisanDashboard(session);

      if (artExpMsg) {
        artExpMsg.hidden = false;
        artExpMsg.textContent = '✓ Đã cập nhật chương trình hoạt động trải nghiệm!';
        setTimeout(() => {
          artExpMsg.hidden = true;
          artExpMsg.textContent = '';
        }, 3000);
      }
    });


    const artisanReportTextarea = document.getElementById('artisan-report-textarea');
    const artisanReportStatus = document.getElementById('artisan-report-status');

    document.getElementById('btn-artisan-copy-report')?.addEventListener('click', async () => {
      const content = String(artisanReportTextarea?.value || '');
      if (!content) return;
      try {
        await navigator.clipboard.writeText(content);
      } catch (err) {
        artisanReportTextarea?.select();
        document.execCommand('copy');
      }
      if (artisanReportStatus) {
        artisanReportStatus.textContent = '✓ Đã sao chép nội dung báo cáo của xưởng!';
        setTimeout(() => {
          artisanReportStatus.textContent = '';
        }, 3000);
      }
    });

    document.getElementById('btn-artisan-export-report')?.addEventListener('click', () => {
      const content = String(artisanReportTextarea?.value || '');
      if (!content) return;
      const session = readSession();
      const artist = getActiveArtisan(session);
      const slug = String(artist?.name || 'nghe-nhan')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/gi, 'd')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bao-cao-xuong-${slug}-${new Date().toISOString().slice(0, 10)}.txt`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      if (artisanReportStatus) {
        artisanReportStatus.textContent = '✓ Đã xuất tệp báo cáo văn bản (.txt) thành công!';
      }
      pushAdminLog(`Nghệ nhân ${artist?.name || ''} đã xuất báo cáo hoạt động xưởng (.txt).`);
    });

    document.getElementById('btn-artisan-export-word')?.addEventListener('click', () => {
      const session = readSession();
      const artist = getActiveArtisan(session);
      if (!artist) return;

      const myProduct = products.find(p => Number(p.artistId) === Number(artist.id)) || products[0];
      const myExp = experiences.find(e => Number(e.artistId) === Number(artist.id)) || experiences[0];
      const allWorkshopSettings = readJson(WORKSHOP_KEY, {});
      const mySettings = allWorkshopSettings[artist.id] || {
        openStatus: 'Đang mở cửa đón khách',
        openHours: '08:00 – 17:00 (Thứ 2 – Chủ nhật)'
      };
      const myOrders = readJson(ORDER_KEY, []).filter(o => isOrderOfArtist(o, artist));
      const myBookings = readJson(BOOKING_KEY, []).filter(b => isBookingOfArtist(b, artist));
      const totalProdQty = myOrders.reduce((s, o) => s + Math.max(1, Number(o.quantity || 1)), 0);
      const confirmedProd = myOrders.filter(o => o.status === 'confirmed' || o.status === 'crafting').length;
      const totalExpGuests = myBookings.reduce((s, b) => s + Math.max(1, Number(b.people || 1)), 0);
      const approvedExp = myBookings.filter(b => b.status === 'approved').length;

      const nowStr = new Intl.DateTimeFormat('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      }).format(new Date());

      const orderRowsHtml = myOrders.length
        ? myOrders.map((o, i) => {
            const st = o.status === 'crafting' ? 'Đang chế tác' : o.status === 'confirmed' ? 'Đã xác nhận' : 'Chờ xác nhận';
            return `<tr>
              <td style="text-align:center;">${i + 1}</td>
              <td>${escapeHtml(o.customerName)}<br><span style="font-size:10.5pt;color:#555;">${escapeHtml(o.phone || '')}</span></td>
              <td>${escapeHtml(o.shortName || o.name)}</td>
              <td style="text-align:center;">${escapeHtml(o.quantity)}</td>
              <td>${escapeHtml(o.address || 'Trao đổi tại xưởng')}</td>
              <td>${escapeHtml(st)}</td>
            </tr>`;
          }).join('')
        : '<tr><td colspan="6" style="text-align:center;color:#666;">Chưa có đơn đặt mua sản phẩm nào.</td></tr>';

      const bookingRowsHtml = myBookings.length
        ? myBookings.map((b, i) => {
            const st = b.status === 'approved' ? 'Đã duyệt lịch' : 'Chờ duyệt';
            return `<tr>
              <td style="text-align:center;">${i + 1}</td>
              <td>${escapeHtml(b.name || b.customerName)}<br><span style="font-size:10.5pt;color:#555;">${escapeHtml(b.phone || '')}</span></td>
              <td>${escapeHtml(b.shortTitle || b.title)}</td>
              <td style="text-align:center;">${escapeHtml(b.date)}</td>
              <td style="text-align:center;">${escapeHtml(b.people)}</td>
              <td>${escapeHtml(st)}</td>
            </tr>`;
          }).join('')
        : '<tr><td colspan="6" style="text-align:center;color:#666;">Chưa có lịch đăng ký trải nghiệm nào.</td></tr>';

      const wordHtml = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office"
              xmlns:w="urn:schemas-microsoft-com:office:word"
              xmlns="http://www.w3.org/TR/REC-html40">
        <head>
          <meta charset="utf-8">
          <title>Báo cáo hoạt động xưởng ${escapeHtml(artist.name)}</title>
          <style>
            @page { size: A4; margin: 2cm 2cm 2cm 2.5cm; }
            body { font-family: "Times New Roman", serif; font-size: 13pt; line-height: 1.45; color: #111; }
            h1 { font-size: 16pt; text-align: center; text-transform: uppercase; margin: 0 0 4pt; }
            .sub { text-align: center; font-style: italic; color: #444; margin: 0 0 16pt; font-size: 12pt; }
            h2 { font-size: 13.5pt; margin: 14pt 0 6pt; text-transform: uppercase; color: #222; border-bottom: 1pt solid #999; padding-bottom: 3pt; }
            table { width: 100%; border-collapse: collapse; margin: 8pt 0 12pt; font-size: 11.5pt; }
            th, td { border: 1pt solid #888; padding: 5pt 7pt; vertical-align: top; }
            th { background-color: #f2f2f2; font-weight: bold; text-align: left; }
            .meta td { border: none; padding: 2pt 4pt; }
          </style>
        </head>
        <body>
          <h1>BÁO CÁO HOẠT ĐỘNG XƯỞNG NGHỆ NHÂN</h1>
          <p class="sub">Hệ thống Nghệ nhân Việt — Di sản &amp; Làng nghề · Lập lúc ${escapeHtml(nowStr)}</p>

          <table class="meta">
            <tr><td style="width:170pt;"><b>Nghệ nhân phụ trách:</b></td><td>${escapeHtml(artist.name)} (${escapeHtml(artist.subtitle || artist.craft)})</td></tr>
            <tr><td><b>Nghề truyền thống:</b></td><td>${escapeHtml(artist.craft)}</td></tr>
            <tr><td><b>Địa điểm xưởng:</b></td><td>${escapeHtml(artist.place)}</td></tr>
            <tr><td><b>Trạng thái đón khách:</b></td><td>${escapeHtml(mySettings.openStatus)} (${escapeHtml(mySettings.openHours)})</td></tr>
          </table>

          <h2>I. Tổng hợp kết quả hoạt động</h2>
          <table>
            <thead>
              <tr>
                <th>Hạng mục</th>
                <th>Tên gọi</th>
                <th>Lượt đăng ký</th>
                <th>Đã xác nhận</th>
                <th>Điểm đánh giá</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Sản phẩm thủ công</td>
                <td>${escapeHtml(myProduct ? myProduct.name : 'Đang cập nhật')}</td>
                <td>${myOrders.length} đơn (${totalProdQty} SP)</td>
                <td>${confirmedProd} đơn</td>
                <td>${escapeHtml(myProduct?.rating || '9,8')} / 10</td>
              </tr>
              <tr>
                <td>Hoạt động trải nghiệm</td>
                <td>${escapeHtml(myExp ? myExp.title : 'Đang cập nhật')}</td>
                <td>${myBookings.length} đoàn (${totalExpGuests} khách)</td>
                <td>${approvedExp} lịch</td>
                <td>${escapeHtml(myExp?.rating || '9,7')} / 10</td>
              </tr>
            </tbody>
          </table>

          <h2>II. Danh sách đơn đặt sản phẩm thủ công</h2>
          <table>
            <thead>
              <tr>
                <th style="width:32pt;text-align:center;">STT</th>
                <th>Khách hàng &amp; SĐT</th>
                <th>Sản phẩm</th>
                <th style="width:45pt;text-align:center;">SL</th>
                <th>Địa chỉ / Ghi chú</th>
                <th style="width:85pt;">Trạng thái</th>
              </tr>
            </thead>
            <tbody>${orderRowsHtml}</tbody>
          </table>

          <h2>III. Danh sách đoàn đăng ký trải nghiệm</h2>
          <table>
            <thead>
              <tr>
                <th style="width:32pt;text-align:center;">STT</th>
                <th>Người đăng ký &amp; SĐT</th>
                <th>Chương trình</th>
                <th style="width:76pt;text-align:center;">Ngày hẹn</th>
                <th style="width:48pt;text-align:center;">Số khách</th>
                <th style="width:85pt;">Trạng thái</th>
              </tr>
            </thead>
            <tbody>${bookingRowsHtml}</tbody>
          </table>
        </body>
        </html>
      `;

      const slug = String(artist.name || 'nghe-nhan')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/gi, 'd')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');

      const blob = new Blob(['\ufeff', wordHtml], { type: 'application/msword;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bao-cao-xuong-${slug}-${new Date().toISOString().slice(0, 10)}.doc`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      if (artisanReportStatus) {
        artisanReportStatus.textContent = '✓ Đã xuất file Word (.doc) chuẩn A4 thành công!';
      }
      pushAdminLog(`Nghệ nhân ${artist.name} đã xuất báo cáo hoạt động xưởng dạng Word (.doc).`);
    });

    document.getElementById('btn-artisan-print-report')?.addEventListener('click', () => {
      const content = String(artisanReportTextarea?.value || '');
      if (!content) return;
      const printWin = window.open('', '_blank', 'width=840,height=720');
      if (!printWin) return;
      printWin.document.write(`
        <!doctype html>
        <html lang="vi">
        <head>
          <meta charset="utf-8">
          <title>Báo cáo xưởng nghệ nhân — Nghệ nhân Việt</title>
          <style>
            body { font-family: "Times New Roman", serif; padding: 32px 40px; color: #111; line-height: 1.6; }
            pre { font-family: "Courier New", monospace; font-size: 13px; white-space: pre-wrap; word-wrap: break-word; }
          </style>
        </head>
        <body>
          <pre>${escapeHtml(content)}</pre>
          <script>window.onload = function() { window.print(); };<\/script>
        </body>
        </html>
      `);
      printWin.document.close();
    });

    document.addEventListener('click', event => {
      const quickStatusSaveBtn = event.target.closest('#btn-artisan-quick-status-save');
      if (quickStatusSaveBtn) {
        const session = readSession();
        const artist = getActiveArtisan(session);
        if (!artist) return;
        const statusSel = document.getElementById('artisan-quick-open-status');
        const hoursInp = document.getElementById('artisan-quick-open-hours');
        const allSettings = readJson(WORKSHOP_KEY, {});
        const prev = allSettings[artist.id] || {
          maxGuests: 'Tối đa 15 khách / lượt',
          visitorNote: artist.experience || ''
        };
        allSettings[artist.id] = {
          ...prev,
          openStatus: String(statusSel?.value || 'Đang mở cửa đón khách'),
          openHours: String(hoursInp?.value || '08:00 – 17:00 (Thứ 2 – Chủ nhật)').trim()
        };
        writeJson(WORKSHOP_KEY, allSettings);
        pushAdminLog(`Nghệ nhân ${artist.name} đã cập nhật trạng thái xưởng: ${allSettings[artist.id].openStatus}.`);
        quickStatusSaveBtn.textContent = '✓ Đã cập nhật';
        setTimeout(() => {
          renderArtisanDashboard(session);
        }, 450);
        return;
      }

      const quickReplyBtn = event.target.closest('[data-artisan-quick-reply]');
      if (quickReplyBtn) {
        const key = quickReplyBtn.dataset.artisanQuickReply;
        const sampleText = quickReplyBtn.dataset.quickText || '';
        const form = document.querySelector(`.artisan-reply-form[data-reply-key="${key}"]`);
        const input = form?.querySelector('input[name="replyText"]');
        if (input && sampleText) {
          input.value = sampleText;
          input.focus();
        }
        return;
      }

      const clearReplyBtn = event.target.closest('[data-artisan-clear-reply]');
      if (clearReplyBtn) {
        const key = clearReplyBtn.dataset.artisanClearReply;
        const replies = readJson(REPLY_KEY, {});
        if (replies[key]) {
          delete replies[key];
          writeJson(REPLY_KEY, replies);
          pushAdminLog('Nghệ nhân đã xóa phản hồi đánh giá để cập nhật lại.');
          refreshActiveRoleDashboard();
        }
        return;
      }

      const artisanLogoutBtn = event.target.closest('[data-artisan-logout]');
      if (artisanLogoutBtn) {
        ToiApp.clearSession?.();
        window.location.reload();
        return;
      }

      const jumpArtisanTabBtn = event.target.closest('[data-artisan-jump-tab]');
      if (jumpArtisanTabBtn) {
        activateArtisanTab(jumpArtisanTabBtn.dataset.artisanJumpTab);
        return;
      }
    });

    ToiApp.renderArtisanDashboard = renderArtisanDashboard;
    ToiApp.activateArtisanTab = activateArtisanTab;
  });
})();