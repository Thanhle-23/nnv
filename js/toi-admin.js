/* =========================================================
   TOI-ADMIN.JS — KHÔNG GIAN QUẢN TRỊ HỆ THỐNG (ADMIN 6 MỤC)
   (Phụ thuộc toi-core.js — chỉ tải trên pages/toi.html)
========================================================= */
(() => {
  'use strict';

  const ToiApp = window.ToiApp;
  if (!ToiApp) return;

  ToiApp.registerAdmin(function initAdmin() {
    const {
      KEYS: {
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
      artists,
      products,
      experiences,
      dom: {
        adminDashboard,
        adminArtistFilter,
        txSearchInput,
        txStatusSelect,
        userRoleFilter,
        addUserForm
      },
      escapeHtml,
      readJson,
      writeJson,
      pushAdminLog,
      getLocalStorageSizeText,
      applyArtisanOverridesToData,
      makeSlugEmail,
      isBookingOfArtist,
      isOrderOfArtist,
      resolveBookingArtist,
      resolveOrderArtist,
      refreshRoleSelectCounts
    } = ToiApp;

    /* =====================================================
       2. RENDER BẢNG QUẢN TRỊ HỆ THỐNG DẠNG BẢNG CÔNG VIỆC (ADMIN WORKSPACE)
    ===================================================== */
    function renderAdminDashboard() {
      if (!adminDashboard) return;
      applyArtisanOverridesToData();
      refreshRoleSelectCounts();

      const filterVal = adminArtistFilter ? adminArtistFilter.value : 'all';
      const selectedArtist =
        filterVal !== 'all'
          ? artists.find(a => Number(a.id) === Number(filterVal)) || null
          : null;

      const allBookings = readJson(BOOKING_KEY, []);
      const allOrders = readJson(ORDER_KEY, []);
      const allWorkshopSettings = readJson(WORKSHOP_KEY, {});
      const savedQuestions = readJson(QUESTIONS_KEY, []);
      const repliesMap = readJson(REPLY_KEY, {});
      const customAccounts = readJson(USERS_KEY, []);
      const activityLogs = readJson(LOGS_KEY, []);

      const scopedBookings = selectedArtist
        ? allBookings.filter(b => isBookingOfArtist(b, selectedArtist))
        : allBookings;
      const scopedOrders = selectedArtist
        ? allOrders.filter(o => isOrderOfArtist(o, selectedArtist))
        : allOrders;
      const scopedArtists = selectedArtist ? [selectedArtist] : artists;

      const statArtists = document.getElementById('admin-stat-artists');
      const statArtistsSub = document.getElementById('admin-stat-artists-sub');
      const statOrders = document.getElementById('admin-stat-orders');
      const statOrdersSub = document.getElementById('admin-stat-orders-sub');
      const statBookings = document.getElementById('admin-stat-bookings');
      const statBookingsSub = document.getElementById('admin-stat-bookings-sub');
      const statFeedback = document.getElementById('admin-stat-feedback');
      const statFeedbackSub = document.getElementById('admin-stat-feedback-sub');

      const pendingOrders = scopedOrders.filter(o => o.status !== 'confirmed' && o.status !== 'crafting').length;
      const pendingBookings = scopedBookings.filter(b => b.status !== 'approved').length;

      const pad2 = n => String(n).padStart(2, '0');
      if (statArtists) statArtists.textContent = pad2(scopedArtists.length);
      if (statArtistsSub) {
        statArtistsSub.textContent = selectedArtist
          ? `${selectedArtist.craft} · ${selectedArtist.province}`
          : `${products.length} sản phẩm · ${experiences.length} trải nghiệm`;
      }
      if (statOrders) statOrders.textContent = pad2(scopedOrders.length);
      if (statOrdersSub) statOrdersSub.textContent = `${pendingOrders} đơn chờ xử lý`;
      if (statBookings) statBookings.textContent = pad2(scopedBookings.length);
      if (statBookingsSub) statBookingsSub.textContent = `${pendingBookings} lịch chờ duyệt`;

      const navOrdersCountEl = document.getElementById('admin-nav-orders-count');
      if (navOrdersCountEl) {
        const txTotal = scopedOrders.length + scopedBookings.length;
        navOrdersCountEl.textContent = `(${txTotal})`;
        navOrdersCountEl.hidden = txTotal === 0;
      }

      const moderationMap = readJson(MODERATION_KEY, {});
      const allReviews = [];
      scopedArtists.forEach(art => {
        const prodObj = products.find(p => Number(p.artistId) === Number(art.id));
        const expObj = experiences.find(e => Number(e.artistId) === Number(art.id));
        const savedProdRevs = prodObj ? readJson(`ngheNhanViet.reviews.prod.${prodObj.id}`, []) : [];
        const savedExpRevs = expObj ? readJson(`ngheNhanViet.reviews.exp.${expObj.id}`, []) : [];

        if (prodObj) {
          savedProdRevs.forEach((r, i) =>
            allReviews.push({
              ...r,
              category: 'product',
              itemTitle: prodObj.shortName || prodObj.name,
              artistName: art.name,
              sourceLabel: `SP: ${prodObj.shortName}`,
              key: `up-${prodObj.id}-${i}`
            })
          );
          (prodObj.reviews || []).forEach((r, i) =>
            allReviews.push({
              ...r,
              category: 'product',
              itemTitle: prodObj.shortName || prodObj.name,
              artistName: art.name,
              sourceLabel: `SP: ${prodObj.shortName}`,
              key: `dp-${prodObj.id}-${i}`
            })
          );
        }
        if (expObj) {
          savedExpRevs.forEach((r, i) =>
            allReviews.push({
              ...r,
              category: 'experience',
              itemTitle: expObj.shortTitle || expObj.title,
              artistName: art.name,
              sourceLabel: `TN: ${expObj.shortTitle}`,
              key: `ue-${expObj.id}-${i}`
            })
          );
          (expObj.reviews || []).forEach((r, i) =>
            allReviews.push({
              ...r,
              category: 'experience',
              itemTitle: expObj.shortTitle || expObj.title,
              artistName: art.name,
              sourceLabel: `TN: ${expObj.shortTitle}`,
              key: `de-${expObj.id}-${i}`
            })
          );
        }
      });

      const activeReviews = allReviews.filter(r => !moderationMap[r.key]?.deleted);

      const fbTotal = activeReviews.length + savedQuestions.length;
      if (statFeedback) statFeedback.textContent = pad2(fbTotal);
      if (statFeedbackSub) statFeedbackSub.textContent = `${activeReviews.length} đánh giá · ${savedQuestions.length} câu hỏi`;

      const navRevCountEl = document.getElementById('admin-nav-reviews-count');
      if (navRevCountEl) {
        navRevCountEl.textContent = `(${fbTotal})`;
        navRevCountEl.hidden = fbTotal === 0;
      }

      // 2 BIỂU ĐỒ HỆ THỐNG TẠI TAB TỔNG QUAN ADMIN
      const adminChartsEl = document.getElementById('admin-overview-charts');
      if (adminChartsEl) {
        const openWorkshops = scopedArtists.filter(art => {
          const st = allWorkshopSettings[art.id]?.openStatus || 'Đang mở cửa đón khách';
          return !st.includes('Tạm ngưng');
        }).length;
        const openPct = scopedArtists.length ? Math.round((openWorkshops / scopedArtists.length) * 100) : 100;

        const totalTx = scopedOrders.length + scopedBookings.length;
        const doneTx =
          scopedOrders.filter(o => o.status === 'confirmed' || o.status === 'crafting').length +
          scopedBookings.filter(b => b.status === 'approved').length;
        const txPct = totalTx ? Math.round((doneTx / totalTx) * 100) : 100;

        const repliedRevCount = activeReviews.filter(r => Boolean(repliesMap[r.key])).length;
        const revReplyPct = activeReviews.length ? Math.round((repliedRevCount / activeReviews.length) * 100) : 100;

        const workshopStats = scopedArtists.map(art => {
          const oCnt = allOrders.filter(o => isOrderOfArtist(o, art)).length;
          const bCnt = allBookings.filter(b => isBookingOfArtist(b, art)).length;
          const rCnt = activeReviews.filter(r => r.artistName === art.name).length;
          return { name: art.name, tx: oCnt + bCnt, reviews: rCnt };
        });
        const useTxMetric = workshopStats.some(w => w.tx > 0);
        const topWorkshops = [...workshopStats]
          .sort((a, b) => (useTxMetric ? b.tx - a.tx : b.reviews - a.reviews))
          .slice(0, 5);
        const maxVal = Math.max(1, ...topWorkshops.map(w => (useTxMetric ? w.tx : w.reviews)));

        adminChartsEl.innerHTML = `
          <article class="artisan-chart-card">
            <div class="artisan-chart-head">
              <h3>Hiệu suất vận hành hệ thống</h3>
              <span>${selectedArtist ? escapeHtml(selectedArtist.name) : 'Toàn hệ thống'}</span>
            </div>
            <div class="artisan-progress-list">
              <div class="artisan-prog-item">
                <div class="artisan-prog-top">
                  <span>Xưởng đang mở cửa đón khách</span>
                  <strong>${openWorkshops}/${scopedArtists.length} (${openPct}%)</strong>
                </div>
                <div class="artisan-prog-track"><span class="artisan-prog-bar is-green" style="width:${openPct}%"></span></div>
              </div>
              <div class="artisan-prog-item">
                <div class="artisan-prog-top">
                  <span>Đơn hàng &amp; lịch hẹn đã xử lý</span>
                  <strong>${doneTx}/${totalTx} (${txPct}%)</strong>
                </div>
                <div class="artisan-prog-track"><span class="artisan-prog-bar is-amber" style="width:${txPct}%"></span></div>
              </div>
              <div class="artisan-prog-item">
                <div class="artisan-prog-top">
                  <span>Đánh giá đã có nghệ nhân phản hồi</span>
                  <strong>${repliedRevCount}/${activeReviews.length} (${revReplyPct}%)</strong>
                </div>
                <div class="artisan-prog-track"><span class="artisan-prog-bar is-slate" style="width:${revReplyPct}%"></span></div>
              </div>
            </div>
          </article>

          <article class="artisan-chart-card">
            <div class="artisan-chart-head">
              <h3>${useTxMetric ? 'Top xưởng theo đơn &amp; lịch hẹn' : 'Phân bổ đánh giá theo xưởng'}</h3>
              <span>${useTxMetric ? 'Đơn + Lịch' : 'Số nhận xét'}</span>
            </div>
            <div class="artisan-progress-list">
              ${topWorkshops
                .map(w => {
                  const val = useTxMetric ? w.tx : w.reviews;
                  const pct = Math.max(8, Math.round((val / maxVal) * 100));
                  return `
                    <div class="artisan-prog-item">
                      <div class="artisan-prog-top">
                        <span>${escapeHtml(w.name)}</span>
                        <strong>${val} ${useTxMetric ? 'lượt' : 'đánh giá'}</strong>
                      </div>
                      <div class="artisan-prog-track"><span class="artisan-prog-bar is-amber" style="width:${pct}%"></span></div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </article>
        `;
      }

      const workshopsListEl = document.getElementById('admin-workshops-list');
      if (workshopsListEl) {
        workshopsListEl.innerHTML = scopedArtists
          .map(art => {
            const artOrders = allOrders.filter(o => isOrderOfArtist(o, art));
            const artBookings = allBookings.filter(b => isBookingOfArtist(b, art));
            const settings = allWorkshopSettings[art.id] || {
              openStatus: 'Đang mở cửa đón khách',
              openHours: '08:00 – 17:00 hằng ngày'
            };
            const isPaused = settings.openStatus.includes('Tạm ngưng');

            return `
              <tr>
                <td><strong>#${art.id}</strong></td>
                <td>
                  <a class="admin-cell-title" href="./chi-tiet-nghe-nhan.html?id=${art.id}">${escapeHtml(art.name)}</a>
                  <span class="admin-workshop-craft-sub">${escapeHtml(art.craft)}</span>
                </td>
                <td>${escapeHtml(art.province)}</td>
                <td><strong>${artOrders.length}</strong> đơn</td>
                <td><strong>${artBookings.length}</strong> lịch</td>
                <td>
                  <span class="admin-badge ${isPaused ? 'is-warn' : 'is-ok'}">${escapeHtml(settings.openStatus)}</span>
                </td>
                <td class="col-actions">
                  <button type="button" class="admin-mini-btn" data-admin-filter-artist="${art.id}">
                    Xem giao dịch
                  </button>
                </td>
              </tr>
            `;
          })
          .join('');
      }

      const logsEl = document.getElementById('admin-activity-logs');
      if (logsEl) {
        // Lọc bỏ các dòng log đăng nhập lặp lại và Việt hóa hoàn toàn nội dung nhật ký
        const cleanedLogs = activityLogs
          .filter(item => item && item.text && !String(item.text).startsWith('Đăng nhập hệ thống:'))
          .map(item => ({
            time: item.time || 'Gần đây',
            text: String(item.text)
              .replace(/- Vai trò: admin/gi, '— Vai trò: Quản lý')
              .replace(/- Vai trò: artisan/gi, '— Vai trò: Nghệ nhân')
              .replace(/- Vai trò: tourist/gi, '— Vai trò: Du khách')
              .replace(/\[([a-z]{2}-\d+-\d+)\]/gi, '')
              .replace(/(đơn[^#\n]{0,30}mã\s*)#(\d{6,}-\d+)/gi, (_, p, code) => `${p}#SP-${code.slice(-5)}`)
              .replace(/(lịch[^#\n]{0,35}mã\s*)#(\d{6,}-\d+)/gi, (_, p, code) => `${p}#TN-${code.slice(-5)}`)
              .replace(/#(\d{8,}-\d+)/g, (_, code) => `#${code.slice(-5)}`)
          }));

        if (cleanedLogs.length !== activityLogs.length) {
          writeJson(LOGS_KEY, cleanedLogs);
        }

        const autoEvents = [
          ...cleanedLogs,
          ...allOrders.slice(0, 6).map(o => ({
            time: o.createdAt ? new Date(o.createdAt).toLocaleString('vi-VN') : 'Gần đây',
            text: `Đơn đặt sản phẩm: Khách hàng ${o.customerName} đặt ${o.quantity} × ${o.shortName || o.name} (${o.statusLabel || 'Chờ xác nhận'}).`
          })),
          ...allBookings.slice(0, 6).map(b => ({
            time: b.createdAt ? new Date(b.createdAt).toLocaleString('vi-VN') : 'Gần đây',
            text: `Lịch trải nghiệm: Đoàn ${b.name} đăng ký ${b.people} khách tham gia "${b.shortTitle || b.title}" ngày ${b.date}.`
          })),
          {
            time: 'Hệ thống',
            text: `Đã đồng bộ dữ liệu 9 hồ sơ nghệ nhân, 9 sản phẩm thủ công và 9 hoạt động trải nghiệm làng nghề.`
          }
        ];

        logsEl.innerHTML = autoEvents
          .slice(0, 12)
          .map(
            item => `
            <li class="admin-log-item">
              <span class="admin-log-text">${escapeHtml(item.text)}</span>
              <span class="admin-log-time">${escapeHtml(item.time)}</span>
            </li>
          `
          )
          .join('');
      }

      const txQuery = String(txSearchInput?.value || '').trim().toLowerCase();
      const txStatus = String(txStatusSelect?.value || 'all');

      const filteredOrdersTable = scopedOrders.filter(o => {
        const isApproved = o.status === 'confirmed' || o.status === 'crafting';
        if (txStatus === 'pending' && isApproved) return false;
        if (txStatus === 'approved' && !isApproved) return false;
        if (!txQuery) return true;
        const hay = `${o.customerName || ''} ${o.phone || ''} ${o.name || ''} ${o.shortName || ''} ${o.address || ''}`.toLowerCase();
        return hay.includes(txQuery);
      });

      const filteredBookingsTable = scopedBookings.filter(b => {
        const isApproved = b.status === 'approved';
        if (txStatus === 'pending' && isApproved) return false;
        if (txStatus === 'approved' && !isApproved) return false;
        if (!txQuery) return true;
        const hay = `${b.name || ''} ${b.phone || ''} ${b.title || ''} ${b.shortTitle || ''} ${b.place || ''}`.toLowerCase();
        return hay.includes(txQuery);
      });

      const adminOrdersList = document.getElementById('admin-orders-list');
      const adminOrdersEmpty = document.getElementById('admin-orders-empty');
      if (adminOrdersList) {
        if (!filteredOrdersTable.length) {
          adminOrdersList.innerHTML = '';
          if (adminOrdersEmpty) adminOrdersEmpty.hidden = false;
        } else {
          if (adminOrdersEmpty) adminOrdersEmpty.hidden = true;
          adminOrdersList.innerHTML = filteredOrdersTable
            .map(o => {
              const art = resolveOrderArtist(o);
              const prodRef = products.find(p => Number(p.id) === Number(o.productId));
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
                  <td>${escapeHtml(art ? art.name : o.artistName || 'Nghệ nhân')}</td>
                  <td>
                    <span class="admin-cell-title">SL: ${escapeHtml(o.quantity)}</span>
                    <span class="admin-cell-sub">${escapeHtml(prodRef?.price || 'Theo báo giá xưởng')}</span>
                  </td>
                  <td>
                    <span class="admin-cell-title">${escapeHtml(o.address || 'Nhận tại xưởng')}</span>
                    ${o.note ? `<span class="admin-cell-sub">Ghi chú: ${escapeHtml(o.note)}</span>` : ''}
                  </td>
                  <td>
                    <span class="admin-badge ${isConfirmed || isCrafting ? 'is-ok' : 'is-warn'}">${escapeHtml(statusBadge)}</span>
                  </td>
                  <td class="col-actions">
                    <div class="admin-row-actions">
                      <button type="button" class="admin-mini-btn is-approve" data-artisan-confirm-order="${escapeHtml(o.orderId)}">Xác nhận</button>
                      <button type="button" class="admin-mini-btn is-craft" data-artisan-craft-order="${escapeHtml(o.orderId)}">Chế tác</button>
                      <button type="button" class="admin-mini-btn is-delete" data-artisan-delete-order="${escapeHtml(o.orderId)}">Xóa</button>
                    </div>
                  </td>
                </tr>
              `;
            })
            .join('');
        }
      }

      const adminBookingsList = document.getElementById('admin-bookings-list');
      const adminBookingsEmpty = document.getElementById('admin-bookings-empty');
      if (adminBookingsList) {
        if (!filteredBookingsTable.length) {
          adminBookingsList.innerHTML = '';
          if (adminBookingsEmpty) adminBookingsEmpty.hidden = false;
        } else {
          if (adminBookingsEmpty) adminBookingsEmpty.hidden = true;
          adminBookingsList.innerHTML = filteredBookingsTable
            .map(b => {
              const art = resolveBookingArtist(b);
              const expRef = experiences.find(e => Number(e.id) === Number(b.experienceId));
              const isApproved = b.status === 'approved';

              return `
                <tr>
                  <td>
                    <span class="admin-cell-title">${escapeHtml(b.name)}</span>
                    <span class="admin-cell-sub">${escapeHtml(b.phone)}${b.email ? ` · ${escapeHtml(b.email)}` : ''}</span>
                  </td>
                  <td>
                    <a class="admin-cell-title" href="./chi-tiet-trai-nghiem.html?id=${encodeURIComponent(b.experienceId)}">${escapeHtml(b.shortTitle || b.title)}</a>
                    <span class="admin-cell-sub">${escapeHtml(b.place)}</span>
                  </td>
                  <td>${escapeHtml(art ? art.name : b.artistName || 'Nghệ nhân')}</td>
                  <td>
                    <span class="admin-cell-title">${escapeHtml(b.date)}</span>
                    <span class="admin-cell-sub">${escapeHtml(b.people)} người</span>
                  </td>
                  <td>
                    <span class="admin-cell-title">${escapeHtml(expRef?.price || 'Theo chương trình')}</span>
                    ${b.note ? `<span class="admin-cell-sub">Ghi chú: ${escapeHtml(b.note)}</span>` : ''}
                  </td>
                  <td>
                    <span class="admin-badge ${isApproved ? 'is-ok' : 'is-warn'}">${isApproved ? 'Đã duyệt lịch' : 'Chờ duyệt'}</span>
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

      const contentBody = document.getElementById('admin-content-table-body');
      if (contentBody) {
        contentBody.innerHTML = scopedArtists
          .map(art => {
            const prod = products.find(p => Number(p.artistId) === Number(art.id));
            const exp = experiences.find(e => Number(e.artistId) === Number(art.id));
            const ws = allWorkshopSettings[art.id] || {
              openStatus: 'Đang mở cửa đón khách',
              openHours: '08:00 – 17:00 (Thứ 2 – Chủ nhật)'
            };

            return `
              <tr data-workshop-row="${art.id}">
                <td><strong>#${art.id}</strong></td>
                <td>
                  <a class="admin-cell-title" href="./chi-tiet-nghe-nhan.html?id=${art.id}">${escapeHtml(art.name)}</a>
                  <span class="admin-cell-sub">${escapeHtml(art.craft)} · ${escapeHtml(art.place)}</span>
                </td>
                <td>
                  <a class="admin-cell-title" href="./chi-tiet-san-pham.html?id=${prod?.id || art.id}">${escapeHtml(prod?.shortName || prod?.name || '—')}</a>
                  <span class="admin-cell-sub">${escapeHtml(prod?.price || 'Liên hệ')}</span>
                </td>
                <td>
                  <a class="admin-cell-title" href="./chi-tiet-trai-nghiem.html?id=${exp?.id || art.id}">${escapeHtml(exp?.shortTitle || exp?.title || '—')}</a>
                  <span class="admin-cell-sub">${escapeHtml(exp?.price || 'Miễn phí tham quan')}</span>
                </td>
                <td>
                  <select class="admin-select" data-admin-ws-status="${art.id}" style="min-width:148px;height:32px;font-size:12px;">
                    <option value="Đang mở cửa đón khách" ${ws.openStatus === 'Đang mở cửa đón khách' ? 'selected' : ''}>Đang mở cửa đón khách</option>
                    <option value="Chỉ nhận đoàn đặt lịch trước" ${ws.openStatus === 'Chỉ nhận đoàn đặt lịch trước' ? 'selected' : ''}>Chỉ nhận đoàn đặt lịch trước</option>
                    <option value="Đang bận mùa vụ / Tạm ngưng đón đoàn" ${ws.openStatus.includes('Tạm ngưng') ? 'selected' : ''}>Tạm ngưng đón đoàn</option>
                  </select>
                </td>
                <td>
                  <input type="text" class="admin-input" data-admin-ws-hours="${art.id}" value="${escapeHtml(ws.openHours)}" style="min-width:136px;height:32px;font-size:12px;">
                </td>
                <td>
                  <button type="button" class="admin-mini-btn is-approve" data-admin-save-ws="${art.id}">Lưu</button>
                </td>
              </tr>
            `;
          })
          .join('');
      }

      const usersBody = document.getElementById('admin-users-table-body');
      if (usersBody) {
        const profileData = readJson(PROFILE_KEY, {});
        const builtInUsers = [
          {
            uid: 'sys-admin',
            name: 'Ban Quản Lý Hệ Thống',
            email: 'admin@nghenhanviet.vn',
            phone: '0294 3855 246',
            role: 'admin',
            roleLabel: 'Quản lý (Admin)',
            unit: 'Quản trị toàn bộ 9 xưởng làng nghề',
            active: true,
            builtin: true
          },
          ...artists.map(a => ({
            uid: `art-${a.id}`,
            name: a.name,
            email: makeSlugEmail(a.name),
            phone: `090${a.id} 234 56${a.id}`,
            role: 'artisan',
            roleLabel: 'Nghệ nhân',
            unit: `Xưởng ${a.craft} (${a.province})`,
            active: true,
            builtin: true
          }))
        ];

        if (profileData && (profileData.name || profileData.email)) {
          builtInUsers.push({
            uid: 'local-tourist',
            name: profileData.name || 'Du khách hiện tại',
            email: profileData.email || 'dukhach@nghenhanviet.vn',
            phone: profileData.phone || 'Chưa cập nhật',
            role: 'tourist',
            roleLabel: 'Du khách',
            unit: profileData.address || 'Tài khoản lưu trên trình duyệt',
            active: true,
            builtin: true
          });
        }

        allOrders.forEach((o, i) => {
          if (!o.customerName) return;
          builtInUsers.push({
            uid: `ord-user-${i}`,
            name: o.customerName,
            email: o.email || 'khachhang@example.com',
            phone: o.phone || '—',
            role: 'tourist',
            roleLabel: 'Du khách',
            unit: `Đặt mua: ${o.shortName || o.name}`,
            active: true,
            builtin: true
          });
        });

        const combinedUsers = [
          ...customAccounts.map((u, idx) => ({
            ...u,
            uid: `custom-${idx}`,
            customIndex: idx,
            roleLabel: u.role === 'admin' ? 'Quản lý (Admin)' : u.role === 'artisan' ? 'Nghệ nhân' : 'Du khách'
          })),
          ...builtInUsers
        ];

        const roleFilterVal = userRoleFilter ? userRoleFilter.value : 'all';
        const visibleUsers = combinedUsers.filter(u => roleFilterVal === 'all' || u.role === roleFilterVal);

        usersBody.innerHTML = visibleUsers
          .map(u => `
            <tr>
              <td><span class="admin-cell-title">${escapeHtml(u.name)}</span></td>
              <td>
                <span class="admin-cell-title">${escapeHtml(u.email)}</span>
                <span class="admin-cell-sub">${escapeHtml(u.phone || '—')}</span>
              </td>
              <td><span class="admin-badge is-role">${escapeHtml(u.roleLabel)}</span></td>
              <td>${escapeHtml(u.unit || 'Tài khoản hệ thống')}</td>
              <td>
                <span class="admin-badge ${u.active === false ? 'is-warn' : 'is-ok'}">
                  ${u.active === false ? 'Tạm khóa' : 'Đang hoạt động'}
                </span>
              </td>
              <td>
                ${
                  typeof u.customIndex === 'number'
                    ? `
                      <div class="admin-row-actions">
                        <button type="button" class="admin-mini-btn" data-admin-toggle-user="${u.customIndex}">
                          ${u.active === false ? 'Mở khóa' : 'Khóa'}
                        </button>
                        <button type="button" class="admin-mini-btn is-delete" data-admin-delete-user="${u.customIndex}">Xóa</button>
                      </div>
                    `
                    : `<span class="admin-cell-sub">Mặc định</span>`
                }
              </td>
            </tr>
          `)
          .join('');
      }

      const adminQuestionsEl = document.getElementById('admin-questions-list');
      if (adminQuestionsEl) {
        if (!savedQuestions.length) {
          adminQuestionsEl.innerHTML = `
            <div class="admin-empty-row">
              Chưa có câu hỏi nào gửi từ du khách trên trang Thông tin chi tiết.
            </div>
          `;
        } else {
          adminQuestionsEl.innerHTML = `
            <div class="admin-table-wrap">
              <table class="admin-table">
                <thead>
                  <tr>
                    <th>Chủ đề</th>
                    <th>Nội dung câu hỏi từ du khách</th>
                    <th>Thời gian</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  ${savedQuestions
                    .map(
                      (q, idx) => `
                      <tr>
                        <td><span class="admin-badge is-role">${escapeHtml(q.topic || 'Chung')}</span></td>
                        <td>${escapeHtml(q.question || q.text || '')}</td>
                        <td><span class="admin-cell-sub">${escapeHtml(q.createdAt || 'Mới gửi')}</span></td>
                        <td>
                          <button type="button" class="admin-mini-btn is-delete" data-admin-delete-question="${idx}">Xóa</button>
                        </td>
                      </tr>
                    `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          `;
        }
      }

      const revSearchInput = document.getElementById('admin-review-search');
      const revFilterSelect = document.getElementById('admin-review-filter');
      const revQuery = String(revSearchInput?.value || '').trim().toLowerCase();
      const revFilter = String(revFilterSelect?.value || 'all');

      function filterReviewList(list) {
        return list.filter(rev => {
          const isHidden = Boolean(moderationMap[rev.key]?.hidden);
          const hasReply = Boolean(repliesMap[rev.key]);
          if (revFilter === 'unreplied' && hasReply) return false;
          if (revFilter === 'replied' && !hasReply) return false;
          if (revFilter === 'hidden' && !isHidden) return false;
          if (!revQuery) return true;
          const hay = `${rev.name || ''} ${rev.artistName || ''} ${rev.itemTitle || ''} ${rev.comment || ''} ${repliesMap[rev.key] || ''}`.toLowerCase();
          return hay.includes(revQuery);
        });
      }

      function renderModerationRows(list, emptyMsg) {
        if (!list.length) {
          return `
            <tr>
              <td colspan="6" class="admin-empty-row">${escapeHtml(emptyMsg)}</td>
            </tr>
          `;
        }
        return list
          .map(rev => {
            const existingReply = repliesMap[rev.key] || '';
            const isHidden = Boolean(moderationMap[rev.key]?.hidden);
            return `
              <tr class="${isHidden ? 'admin-review-row-hidden' : ''}">
                <td><span class="admin-cell-title">${escapeHtml(rev.name)}</span></td>
                <td>
                  <span class="admin-cell-title">${escapeHtml(rev.itemTitle)}</span>
                  <span class="admin-cell-sub">Xưởng: ${escapeHtml(rev.artistName)}</span>
                </td>
                <td><span class="admin-badge is-ok">${escapeHtml(rev.score || '9,8')}</span></td>
                <td>
                  <div>“${escapeHtml(rev.comment)}”</div>
                  ${
                    existingReply
                      ? `<div class="admin-artisan-reply-note"><strong>Nghệ nhân phản hồi:</strong> ${escapeHtml(existingReply)}</div>`
                      : `<span class="admin-cell-sub" style="margin-top:3px;">Chưa có phản hồi từ nghệ nhân</span>`
                  }
                </td>
                <td>
                  <div class="admin-status-stack">
                    <span class="admin-badge ${isHidden ? 'is-warn' : 'is-ok'}">
                      ${isHidden ? 'Đang tạm ẩn' : 'Đang hiển thị'}
                    </span>
                    <span class="admin-badge ${existingReply ? 'is-ok' : 'is-role'}">
                      ${existingReply ? '✓ Đã phản hồi' : 'Chờ nghệ nhân'}
                    </span>
                  </div>
                </td>
                <td class="col-actions">
                  <div class="admin-row-actions">
                    <button
                      type="button"
                      class="admin-mini-btn ${isHidden ? 'is-approve' : 'is-craft'}"
                      data-admin-toggle-review="${escapeHtml(rev.key)}"
                      data-review-author="${escapeHtml(rev.name)}"
                      data-review-item="${escapeHtml(rev.itemTitle)}"
                    >
                      ${isHidden ? 'Hiện lại' : 'Tạm ẩn'}
                    </button>
                    <button
                      type="button"
                      class="admin-mini-btn is-delete"
                      data-admin-delete-review="${escapeHtml(rev.key)}"
                      data-review-author="${escapeHtml(rev.name)}"
                      data-review-item="${escapeHtml(rev.itemTitle)}"
                    >
                      Xóa
                    </button>
                  </div>
                </td>
              </tr>
            `;
          })
          .join('');
      }

      const prodReviews = filterReviewList(activeReviews.filter(r => r.category === 'product'));
      const expReviews = filterReviewList(activeReviews.filter(r => r.category === 'experience'));

      const prodRevCountEl = document.getElementById('admin-prod-reviews-count');
      const expRevCountEl = document.getElementById('admin-exp-reviews-count');
      if (prodRevCountEl) {
        const prodReplied = prodReviews.filter(r => Boolean(repliesMap[r.key])).length;
        prodRevCountEl.textContent = `${prodReviews.length} đánh giá (${prodReplied} đã có nghệ nhân phản hồi)`;
      }
      if (expRevCountEl) {
        const expReplied = expReviews.filter(r => Boolean(repliesMap[r.key])).length;
        expRevCountEl.textContent = `${expReviews.length} đánh giá (${expReplied} đã có nghệ nhân phản hồi)`;
      }

      const adminProdReviewsEl = document.getElementById('admin-product-reviews-list');
      if (adminProdReviewsEl) {
        adminProdReviewsEl.innerHTML = renderModerationRows(
          prodReviews,
          'Không có đánh giá sản phẩm nào khớp với bộ lọc hiện tại.'
        );
      }

      const adminExpReviewsEl = document.getElementById('admin-experience-reviews-list');
      if (adminExpReviewsEl) {
        adminExpReviewsEl.innerHTML = renderModerationRows(
          expReviews,
          'Không có đánh giá hoạt động trải nghiệm nào khớp với bộ lọc hiện tại.'
        );
      }

      // --- MODULE 6: XUẤT BÁO CÁO TỔNG HỢP HỆ THỐNG (HIỂN THỊ SẴN TRONG TAB 6) ---
      populateAdminReportTab();
    }

    // Chuyển tab trong bảng điều khiển Quản lý (Admin)
    const adminTabBtns = Array.from(document.querySelectorAll('[data-admin-tab]'));
    const adminTabPanels = Array.from(document.querySelectorAll('[data-admin-panel]'));

    function activateAdminTab(target) {
      adminTabBtns.forEach(b => {
        const active = b.dataset.adminTab === target;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      adminTabPanels.forEach(p => {
        const active = p.dataset.adminPanel === target;
        p.hidden = !active;
        p.classList.toggle('is-active', active);
      });
    }

    adminTabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        activateAdminTab(btn.dataset.adminTab);
      });
    });

    document.querySelectorAll('[data-admin-jump-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.adminJumpTab;
        if (target) activateAdminTab(target);
      });
    });

    adminArtistFilter?.addEventListener('change', renderAdminDashboard);
    txSearchInput?.addEventListener('input', renderAdminDashboard);
    txStatusSelect?.addEventListener('change', renderAdminDashboard);
    userRoleFilter?.addEventListener('change', renderAdminDashboard);
    document.getElementById('admin-review-search')?.addEventListener('input', renderAdminDashboard);
    document.getElementById('admin-review-filter')?.addEventListener('change', renderAdminDashboard);

    // Thêm tài khoản mới trong Tab 4 của Admin
    addUserForm?.addEventListener('submit', event => {
      event.preventDefault();
      const fd = new FormData(addUserForm);
      const name = String(fd.get('name') || '').trim();
      const email = String(fd.get('email') || '').trim();
      const phone = String(fd.get('phone') || '').trim();
      const role = String(fd.get('role') || 'tourist');
      if (!name || !email) return;

      const list = readJson(USERS_KEY, []);
      list.unshift({
        name,
        email,
        phone,
        role,
        unit: 'Tạo bởi Quản trị viên',
        active: true
      });
      writeJson(USERS_KEY, list);
      const roleVi = role === 'admin' ? 'Quản lý' : role === 'artisan' ? 'Nghệ nhân' : 'Du khách';
      pushAdminLog(`Quản trị viên đã thêm tài khoản mới: ${name} (${email}) — Vai trò: ${roleVi}.`);
      addUserForm.reset();
      renderAdminDashboard();
    });

    // POPUP BÁO CÁO TỔNG HỢP HỆ THỐNG & XUẤT VĂN BẢN
    const reportModal = document.getElementById('admin-report-modal');
    const reportSummaryCards = document.getElementById('admin-report-summary-cards');
    const reportSubtitle = document.getElementById('admin-report-subtitle');
    const reportTextarea = document.getElementById('admin-report-textarea');
    const reportCopyStatus = document.getElementById('admin-report-copy-status');

    function buildAdminReportData() {
      applyArtisanOverridesToData();
      const filterVal = adminArtistFilter ? adminArtistFilter.value : 'all';
      const selectedArtist =
        filterVal !== 'all'
          ? artists.find(a => Number(a.id) === Number(filterVal)) || null
          : null;

      const scopedArtists = selectedArtist ? [selectedArtist] : artists;
      const allOrders = readJson(ORDER_KEY, []);
      const allBookings = readJson(BOOKING_KEY, []);
      const allWorkshopSettings = readJson(WORKSHOP_KEY, {});
      const savedQuestions = readJson(QUESTIONS_KEY, []);
      const repliesMap = readJson(REPLY_KEY, {});

      const scopedOrders = selectedArtist
        ? allOrders.filter(o => isOrderOfArtist(o, selectedArtist))
        : allOrders;
      const scopedBookings = selectedArtist
        ? allBookings.filter(b => isBookingOfArtist(b, selectedArtist))
        : allBookings;

      const totalProductQty = scopedOrders.reduce((sum, o) => sum + Math.max(1, Number(o.quantity || 1)), 0);
      const confirmedOrders = scopedOrders.filter(o => o.status === 'confirmed' || o.status === 'crafting').length;
      const pendingOrders = scopedOrders.length - confirmedOrders;

      const totalGuests = scopedBookings.reduce((sum, b) => sum + Math.max(1, Number(b.people || 1)), 0);
      const approvedBookings = scopedBookings.filter(b => b.status === 'approved').length;
      const pendingBookings = scopedBookings.length - approvedBookings;

      let totalReviews = 0;
      let repliedReviews = 0;
      scopedArtists.forEach(art => {
        const prodObj = products.find(p => Number(p.artistId) === Number(art.id));
        const expObj = experiences.find(e => Number(e.artistId) === Number(art.id));
        const savedProdRevs = prodObj ? readJson(`ngheNhanViet.reviews.prod.${prodObj.id}`, []) : [];
        const savedExpRevs = expObj ? readJson(`ngheNhanViet.reviews.exp.${expObj.id}`, []) : [];

        if (prodObj) {
          savedProdRevs.forEach((_, i) => {
            totalReviews += 1;
            if (repliesMap[`up-${prodObj.id}-${i}`]) repliedReviews += 1;
          });
          (prodObj.reviews || []).forEach((_, i) => {
            totalReviews += 1;
            if (repliesMap[`dp-${prodObj.id}-${i}`]) repliedReviews += 1;
          });
        }
        if (expObj) {
          savedExpRevs.forEach((_, i) => {
            totalReviews += 1;
            if (repliesMap[`ue-${expObj.id}-${i}`]) repliedReviews += 1;
          });
          (expObj.reviews || []).forEach((_, i) => {
            totalReviews += 1;
            if (repliesMap[`de-${expObj.id}-${i}`]) repliedReviews += 1;
          });
        }
      });

      const activeWorkshopsCount = scopedArtists.filter(art => {
        const st = allWorkshopSettings[art.id]?.openStatus || 'Đang mở cửa đón khách';
        return !st.includes('Tạm ngưng');
      }).length;

      const nowStr = new Intl.DateTimeFormat('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      }).format(new Date());

      const scopeTitle = selectedArtist
        ? `Xưởng nghệ nhân ${selectedArtist.name} (${selectedArtist.craft} — ${selectedArtist.place})`
        : `Toàn hệ thống (9 xưởng nghệ nhân truyền thống)`;

      const lines = [
        `====================================================================`,
        `         BÁO CÁO TỔNG HỢP HOẠT ĐỘNG HỆ THỐNG NGHỆ NHÂN VIỆT`,
        `====================================================================`,
        `Thời gian lập báo cáo : ${nowStr}`,
        `Phạm vi thống kê      : ${scopeTitle}`,
        `Đơn vị vận hành       : Ban Quản Lý Hệ Thống — Nghệ nhân Việt`,
        ``,
        `I. TỔNG HỢP SỐ LIỆU CHÍNH`,
        `--------------------------------------------------------------------`,
        `1. Số xưởng nghệ nhân trong phạm vi : ${scopedArtists.length} xưởng (${activeWorkshopsCount} xưởng đang mở cửa đón khách)`,
        `2. Đơn đặt mua sản phẩm thủ công    : ${scopedOrders.length} đơn (Tổng số lượng: ${totalProductQty} sản phẩm)`,
        `   - Đã xác nhận / Đang chế tác     : ${confirmedOrders} đơn`,
        `   - Đang chờ xác nhận              : ${pendingOrders} đơn`,
        `3. Lịch đăng ký trải nghiệm         : ${scopedBookings.length} lịch hẹn (Tổng quy mô: ${totalGuests} lượt khách)`,
        `   - Đã duyệt lịch đón đoàn         : ${approvedBookings} lịch hẹn`,
        `   - Đang chờ duyệt lịch            : ${pendingBookings} lịch hẹn`,
        `4. Tương tác & Đánh giá từ du khách : ${totalReviews} đánh giá (${repliedReviews} đã phản hồi) · ${savedQuestions.length} câu hỏi gửi về`,
        ``,
        `II. THỐNG KÊ THEO TỪNG XƯỞNG NGHỆ NHÂN`,
        `--------------------------------------------------------------------`
      ];

      scopedArtists.forEach((art, idx) => {
        const prod = products.find(p => Number(p.artistId) === Number(art.id));
        const exp = experiences.find(e => Number(e.artistId) === Number(art.id));
        const artOrders = allOrders.filter(o => isOrderOfArtist(o, art));
        const artBookings = allBookings.filter(b => isBookingOfArtist(b, art));
        const artQty = artOrders.reduce((s, o) => s + Math.max(1, Number(o.quantity || 1)), 0);
        const artGuests = artBookings.reduce((s, b) => s + Math.max(1, Number(b.people || 1)), 0);
        const st = allWorkshopSettings[art.id]?.openStatus || 'Đang mở cửa đón khách';

        lines.push(
          `${idx + 1}. Nghệ nhân ${art.name} — ${art.craft} (${art.place})`,
          `   - Trạng thái xưởng   : ${st}`,
          `   - Sản phẩm tiêu biểu : ${prod ? `${prod.name} (${prod.price})` : 'Đang cập nhật'}`,
          `   - Chuyến trải nghiệm : ${exp ? `${exp.shortTitle || exp.title} (${exp.price})` : 'Đang cập nhật'}`,
          `   - Kết quả đăng ký    : ${artOrders.length} đơn đặt SP (${artQty} SP) | ${artBookings.length} lịch hẹn (${artGuests} khách)`
        );
      });

      lines.push(
        ``,
        `III. CHI TIẾT ĐƠN ĐẶT SẢN PHẨM (${scopedOrders.length} ĐƠN)`,
        `--------------------------------------------------------------------`
      );

      if (!scopedOrders.length) {
        lines.push(`(Chưa có đơn đặt mua sản phẩm nào được ghi nhận trong phạm vi này)`);
      } else {
        scopedOrders.forEach((o, idx) => {
          const stText =
            o.status === 'crafting'
              ? 'Đang chế tác'
              : o.status === 'confirmed'
              ? 'Đã xác nhận'
              : 'Chờ xác nhận';
          lines.push(
            `${idx + 1}. Khách hàng: ${o.customerName} (${o.phone}${o.email ? ` - ${o.email}` : ''})`,
            `   - Sản phẩm : ${o.shortName || o.name} | Số lượng: ${o.quantity} sản phẩm`,
            `   - Nhận tại : ${o.address || 'Nhận trực tiếp tại xưởng'} | Trạng thái: ${stText}${o.note ? ` | Ghi chú: ${o.note}` : ''}`
          );
        });
      }

      lines.push(
        ``,
        `IV. CHI TIẾT LỊCH ĐĂNG KÝ TRẢI NGHIỆM (${scopedBookings.length} LỊCH HẸN)`,
        `--------------------------------------------------------------------`
      );

      if (!scopedBookings.length) {
        lines.push(`(Chưa có lịch đăng ký trải nghiệm nào được ghi nhận trong phạm vi này)`);
      } else {
        scopedBookings.forEach((b, idx) => {
          const stText = b.status === 'approved' ? 'Đã duyệt lịch' : 'Chờ nghệ nhân duyệt';
          lines.push(
            `${idx + 1}. Người đăng ký: ${b.name} (${b.phone}${b.email ? ` - ${b.email}` : ''})`,
            `   - Trải nghiệm : ${b.shortTitle || b.title} (${b.place})`,
            `   - Ngày hẹn    : ${b.date} | Quy mô: ${b.people} người | Trạng thái: ${stText}${b.note ? ` | Ghi chú: ${b.note}` : ''}`
          );
        });
      }

      lines.push(
        `====================================================================`,
        `                  KẾT THÚC BÁO CÁO TỔNG HỢP`,
        `====================================================================`
      );

      return {
        nowStr,
        scopeTitle,
        workshopsTotal: scopedArtists.length,
        activeWorkshopsCount,
        ordersTotal: scopedOrders.length,
        totalProductQty,
        confirmedOrders,
        pendingOrders,
        bookingsTotal: scopedBookings.length,
        totalGuests,
        approvedBookings,
        pendingBookings,
        totalReviews,
        repliedReviews,
        questionsTotal: savedQuestions.length,
        textReport: lines.join('\n')
      };
    }

    function populateAdminReportTab() {
      const rep = buildAdminReportData();

      if (reportSubtitle) {
        reportSubtitle.textContent = `Phạm vi: ${rep.scopeTitle} · Cập nhật lúc ${rep.nowStr}`;
      }

      if (reportSummaryCards) {
        reportSummaryCards.innerHTML = `
          <div class="admin-report-stat">
            <span>Xưởng hoạt động</span>
            <strong>${rep.activeWorkshopsCount}/${rep.workshopsTotal}</strong>
            <small>Xưởng đang mở cửa đón khách</small>
          </div>
          <div class="admin-report-stat">
            <span>Đơn đặt sản phẩm</span>
            <strong>${rep.ordersTotal} đơn</strong>
            <small>Tổng ${rep.totalProductQty} SP (${rep.confirmedOrders} đã duyệt)</small>
          </div>
          <div class="admin-report-stat">
            <span>Lịch trải nghiệm</span>
            <strong>${rep.bookingsTotal} lịch</strong>
            <small>Tổng ${rep.totalGuests} khách (${rep.approvedBookings} đã duyệt)</small>
          </div>
          <div class="admin-report-stat">
            <span>Đánh giá &amp; Câu hỏi</span>
            <strong>${rep.totalReviews} đánh giá</strong>
            <small>${rep.repliedReviews} đã phản hồi · ${rep.questionsTotal} câu hỏi</small>
          </div>
        `;
      }



      if (reportTextarea) {
        reportTextarea.value = rep.textReport;
      }
    }

    function closeAdminReportModal() {}

    // Nút Xuất báo cáo, Sao chép và In báo cáo ở Tab 8 của Nghệ nhân

    document.querySelectorAll('[data-admin-report-close]').forEach(btn => {
      btn.addEventListener('click', closeAdminReportModal);
    });

    document.getElementById('btn-copy-report-text')?.addEventListener('click', async () => {
      const content = String(reportTextarea?.value || '');
      if (!content) return;
      try {
        await navigator.clipboard.writeText(content);
      } catch (err) {
        reportTextarea?.select();
        document.execCommand('copy');
      }
      if (reportCopyStatus) {
        reportCopyStatus.textContent = '✓ Đã sao chép văn bản báo cáo vào bộ nhớ tạm!';
        setTimeout(() => {
          reportCopyStatus.textContent = '';
        }, 3000);
      }
      pushAdminLog('Quản trị viên đã sao chép văn bản báo cáo tổng hợp.');
      renderAdminDashboard();
    });

    document.getElementById('btn-download-report-txt')?.addEventListener('click', () => {
      const content = String(reportTextarea?.value || '');
      if (!content) return;
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bao-cao-nghe-nhan-viet-${new Date().toISOString().slice(0, 10)}.txt`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      if (reportCopyStatus) {
        reportCopyStatus.textContent = '✓ Đã tải xuống tệp văn bản báo cáo (.txt)!';
      }
      pushAdminLog('Quản trị viên đã xuất tệp báo cáo tổng hợp (.txt).');
      renderAdminDashboard();
    });

    document.getElementById('btn-download-report-word')?.addEventListener('click', () => {
      const rep = buildAdminReportData();
      const filterVal = adminArtistFilter ? adminArtistFilter.value : 'all';
      const selectedArtist =
        filterVal !== 'all'
          ? artists.find(a => Number(a.id) === Number(filterVal)) || null
          : null;
      const scopedArtists = selectedArtist ? [selectedArtist] : artists;
      const allOrders = readJson(ORDER_KEY, []);
      const allBookings = readJson(BOOKING_KEY, []);
      const allWorkshopSettings = readJson(WORKSHOP_KEY, {});
      const scopedOrders = selectedArtist
        ? allOrders.filter(o => isOrderOfArtist(o, selectedArtist))
        : allOrders;
      const scopedBookings = selectedArtist
        ? allBookings.filter(b => isBookingOfArtist(b, selectedArtist))
        : allBookings;

      const workshopRows = scopedArtists
        .map((art, idx) => {
          const artOrders = allOrders.filter(o => isOrderOfArtist(o, art));
          const artBookings = allBookings.filter(b => isBookingOfArtist(b, art));
          const st = allWorkshopSettings[art.id]?.openStatus || 'Đang mở cửa đón khách';
          return `<tr>
            <td style="text-align:center;">${idx + 1}</td>
            <td><b>${escapeHtml(art.name)}</b><br><span style="font-size:10.5pt;color:#555;">${escapeHtml(art.craft)}</span></td>
            <td>${escapeHtml(art.province)}</td>
            <td style="text-align:center;">${artOrders.length}</td>
            <td style="text-align:center;">${artBookings.length}</td>
            <td>${escapeHtml(st)}</td>
          </tr>`;
        })
        .join('');

      const orderRows = scopedOrders.length
        ? scopedOrders
            .map((o, i) => {
              const st = o.status === 'crafting' ? 'Đang chế tác' : o.status === 'confirmed' ? 'Đã xác nhận' : 'Chờ xác nhận';
              return `<tr>
                <td style="text-align:center;">${i + 1}</td>
                <td>${escapeHtml(o.customerName)}<br><span style="font-size:10.5pt;color:#555;">${escapeHtml(o.phone || '')}</span></td>
                <td>${escapeHtml(o.shortName || o.name)}</td>
                <td style="text-align:center;">${escapeHtml(o.quantity)}</td>
                <td>${escapeHtml(o.address || 'Tại xưởng')}</td>
                <td>${escapeHtml(st)}</td>
              </tr>`;
            })
            .join('')
        : '<tr><td colspan="6" style="text-align:center;color:#666;">Chưa có đơn đặt mua sản phẩm nào.</td></tr>';

      const bookingRows = scopedBookings.length
        ? scopedBookings
            .map((b, i) => {
              const st = b.status === 'approved' ? 'Đã duyệt lịch' : 'Chờ duyệt';
              return `<tr>
                <td style="text-align:center;">${i + 1}</td>
                <td>${escapeHtml(b.name || b.customerName)}<br><span style="font-size:10.5pt;color:#555;">${escapeHtml(b.phone || '')}</span></td>
                <td>${escapeHtml(b.shortTitle || b.title)}</td>
                <td style="text-align:center;">${escapeHtml(b.date)}</td>
                <td style="text-align:center;">${escapeHtml(b.people)}</td>
                <td>${escapeHtml(st)}</td>
              </tr>`;
            })
            .join('')
        : '<tr><td colspan="6" style="text-align:center;color:#666;">Chưa có lịch đăng ký trải nghiệm nào.</td></tr>';

      const wordHtml = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office"
              xmlns:w="urn:schemas-microsoft-com:office:word"
              xmlns="http://www.w3.org/TR/REC-html40">
        <head>
          <meta charset="utf-8">
          <title>Báo cáo tổng hợp hệ thống — Nghệ nhân Việt</title>
          <style>
            @page { size: A4; margin: 2cm 2cm 2cm 2.5cm; }
            body { font-family: "Times New Roman", serif; font-size: 13pt; line-height: 1.45; color: #111; }
            h1 { font-size: 16pt; text-align: center; text-transform: uppercase; margin: 0 0 4pt; }
            .sub { text-align: center; font-style: italic; color: #444; margin: 0 0 14pt; font-size: 12pt; }
            h2 { font-size: 13.5pt; margin: 14pt 0 6pt; text-transform: uppercase; color: #222; border-bottom: 1pt solid #999; padding-bottom: 3pt; }
            table { width: 100%; border-collapse: collapse; margin: 8pt 0 12pt; font-size: 11.5pt; }
            th, td { border: 1pt solid #888; padding: 5pt 7pt; vertical-align: top; }
            th { background-color: #f2f2f2; font-weight: bold; text-align: left; }
            .meta td { border: none; padding: 2pt 4pt; }
          </style>
        </head>
        <body>
          <h1>BÁO CÁO TỔNG HỢP HOẠT ĐỘNG HỆ THỐNG</h1>
          <p class="sub">Hệ thống Nghệ nhân Việt — Di sản &amp; Làng nghề · Lập lúc ${escapeHtml(rep.nowStr)}</p>

          <table class="meta">
            <tr><td style="width:150pt;"><b>Đơn vị lập báo cáo:</b></td><td>Ban Quản Lý Hệ Thống — Nghệ nhân Việt</td></tr>
            <tr><td><b>Phạm vi thống kê:</b></td><td>${escapeHtml(rep.scopeTitle)}</td></tr>
          </table>

          <h2>I. Tổng hợp số liệu chính</h2>
          <table>
            <thead>
              <tr>
                <th>Xưởng hoạt động</th>
                <th>Đơn đặt sản phẩm</th>
                <th>Lịch trải nghiệm</th>
                <th>Đánh giá &amp; Câu hỏi</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>${rep.activeWorkshopsCount}/${rep.workshopsTotal} xưởng đang mở cửa</td>
                <td>${rep.ordersTotal} đơn (${rep.totalProductQty} SP · ${rep.confirmedOrders} đã duyệt)</td>
                <td>${rep.bookingsTotal} lịch (${rep.totalGuests} khách · ${rep.approvedBookings} đã duyệt)</td>
                <td>${rep.totalReviews} đánh giá (${rep.repliedReviews} phản hồi) · ${rep.questionsTotal} câu hỏi</td>
              </tr>
            </tbody>
          </table>

          <h2>II. Thống kê theo từng xưởng nghệ nhân</h2>
          <table>
            <thead>
              <tr>
                <th style="width:30pt;text-align:center;">STT</th>
                <th>Nghệ nhân &amp; Nghề</th>
                <th>Địa phương</th>
                <th style="width:48pt;text-align:center;">Đơn SP</th>
                <th style="width:48pt;text-align:center;">Lịch hẹn</th>
                <th>Trạng thái đón khách</th>
              </tr>
            </thead>
            <tbody>${workshopRows}</tbody>
          </table>

          <h2>III. Danh sách đơn đặt sản phẩm (${scopedOrders.length} đơn)</h2>
          <table>
            <thead>
              <tr>
                <th style="width:30pt;text-align:center;">STT</th>
                <th>Khách hàng &amp; SĐT</th>
                <th>Sản phẩm</th>
                <th style="width:40pt;text-align:center;">SL</th>
                <th>Địa chỉ nhận</th>
                <th style="width:80pt;">Trạng thái</th>
              </tr>
            </thead>
            <tbody>${orderRows}</tbody>
          </table>

          <h2>IV. Danh sách lịch đăng ký trải nghiệm (${scopedBookings.length} lịch)</h2>
          <table>
            <thead>
              <tr>
                <th style="width:30pt;text-align:center;">STT</th>
                <th>Người đăng ký &amp; SĐT</th>
                <th>Trải nghiệm</th>
                <th style="width:74pt;text-align:center;">Ngày hẹn</th>
                <th style="width:46pt;text-align:center;">Số khách</th>
                <th style="width:80pt;">Trạng thái</th>
              </tr>
            </thead>
            <tbody>${bookingRows}</tbody>
          </table>
        </body>
        </html>
      `;

      const blob = new Blob(['\ufeff', wordHtml], { type: 'application/msword;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bao-cao-he-thong-nghe-nhan-viet-${new Date().toISOString().slice(0, 10)}.doc`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      if (reportCopyStatus) {
        reportCopyStatus.textContent = '✓ Đã xuất file Word (.doc) chuẩn A4 thành công!';
      }
      pushAdminLog('Quản lý hệ thống đã xuất báo cáo tổng hợp dạng Word (.doc).');
      renderAdminDashboard();
    });

    document.getElementById('btn-print-report')?.addEventListener('click', () => {
      const content = String(reportTextarea?.value || '');
      if (!content) return;
      const printWin = window.open('', '_blank', 'width=840,height=720');
      if (!printWin) return;
      printWin.document.write(`
        <!doctype html>
        <html lang="vi">
        <head>
          <meta charset="utf-8">
          <title>Báo cáo tổng hợp — Nghệ nhân Việt</title>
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
      pushAdminLog('Quản trị viên đã mở bản in báo cáo tổng hợp.');
      renderAdminDashboard();
    });

    document.getElementById('admin-clear-logs-btn')?.addEventListener('click', () => {
      writeJson(LOGS_KEY, []);
      renderAdminDashboard();
    });

    document.getElementById('admin-reset-data-btn')?.addEventListener('click', () => {
      writeJson(ORDER_KEY, []);
      writeJson(BOOKING_KEY, []);
      writeJson(QUESTIONS_KEY, []);
      writeJson(LOGS_KEY, []);
      pushAdminLog('Đã làm mới toàn bộ dữ liệu giao dịch thử nghiệm về trạng thái ban đầu.');
      document.dispatchEvent(new CustomEvent('ngheNhanViet:productOrdersChanged'));
      document.dispatchEvent(new CustomEvent('ngheNhanViet:experienceBookingsChanged'));
      renderAdminDashboard();
    });

    document.addEventListener('click', event => {
      const adminLogoutBtn = event.target.closest('[data-admin-logout]');
      if (adminLogoutBtn) {
        ToiApp.clearSession?.();
        window.location.reload();
        return;
      }

      const filterArtistBtn = event.target.closest('[data-admin-filter-artist]');
      if (filterArtistBtn && adminArtistFilter) {
        adminArtistFilter.value = String(filterArtistBtn.dataset.adminFilterArtist);
        renderAdminDashboard();
        activateAdminTab('orders');
        return;
      }

      const saveWsBtn = event.target.closest('[data-admin-save-ws]');
      if (saveWsBtn) {
        const artId = Number(saveWsBtn.dataset.adminSaveWs);
        const statusSel = document.querySelector(`[data-admin-ws-status="${artId}"]`);
        const hoursInp = document.querySelector(`[data-admin-ws-hours="${artId}"]`);
        const allSettings = readJson(WORKSHOP_KEY, {});
        const prev = allSettings[artId] || {};
        allSettings[artId] = {
          ...prev,
          openStatus: String(statusSel?.value || 'Đang mở cửa đón khách'),
          openHours: String(hoursInp?.value || '08:00 – 17:00 hằng ngày')
        };
        writeJson(WORKSHOP_KEY, allSettings);
        const artObj = artists.find(a => Number(a.id) === artId);
        pushAdminLog(`Cập nhật xưởng #${artId} (${artObj?.name || ''}): ${allSettings[artId].openStatus}`);
        saveWsBtn.textContent = '✓ Đã lưu';
        setTimeout(() => {
          renderAdminDashboard();
        }, 500);
        return;
      }

      const toggleUserBtn = event.target.closest('[data-admin-toggle-user]');
      if (toggleUserBtn) {
        const idx = Number(toggleUserBtn.dataset.adminToggleUser);
        const list = readJson(USERS_KEY, []);
        if (list[idx]) {
          list[idx].active = list[idx].active === false ? true : false;
          writeJson(USERS_KEY, list);
          pushAdminLog(`${list[idx].active ? 'Mở khóa' : 'Tạm khóa'} tài khoản: ${list[idx].email}`);
          renderAdminDashboard();
        }
        return;
      }

      const deleteUserBtn = event.target.closest('[data-admin-delete-user]');
      if (deleteUserBtn) {
        const idx = Number(deleteUserBtn.dataset.adminDeleteUser);
        const list = readJson(USERS_KEY, []);
        const removed = list[idx];
        writeJson(USERS_KEY, list.filter((_, i) => i !== idx));
        if (removed) pushAdminLog(`Đã xóa tài khoản: ${removed.email}`);
        renderAdminDashboard();
        return;
      }

      const toggleReviewBtn = event.target.closest('[data-admin-toggle-review]');
      if (toggleReviewBtn) {
        const key = toggleReviewBtn.dataset.adminToggleReview;
        const author = toggleReviewBtn.dataset.reviewAuthor || 'du khách';
        const itemTitle = toggleReviewBtn.dataset.reviewItem || '';
        const modMap = readJson(MODERATION_KEY, {});
        const cur = modMap[key] || {};
        const nextHidden = !cur.hidden;
        modMap[key] = { ...cur, hidden: nextHidden };
        writeJson(MODERATION_KEY, modMap);
        pushAdminLog(
          `Quản trị viên đã ${nextHidden ? 'tạm ẩn' : 'hiển thị lại'} đánh giá của ${author} tại mục "${itemTitle}".`
        );
        renderAdminDashboard();
        return;
      }

      const deleteReviewBtn = event.target.closest('[data-admin-delete-review]');
      if (deleteReviewBtn) {
        const key = deleteReviewBtn.dataset.adminDeleteReview;
        const author = deleteReviewBtn.dataset.reviewAuthor || 'du khách';
        const itemTitle = deleteReviewBtn.dataset.reviewItem || '';
        const modMap = readJson(MODERATION_KEY, {});
        modMap[key] = { ...(modMap[key] || {}), deleted: true };
        writeJson(MODERATION_KEY, modMap);
        pushAdminLog(
          `Quản trị viên đã xóa đánh giá của ${author} tại mục "${itemTitle}".`
        );
        renderAdminDashboard();
        return;
      }

      const deleteQuestionBtn = event.target.closest('[data-admin-delete-question]');
      if (deleteQuestionBtn) {
        const idx = Number(deleteQuestionBtn.dataset.adminDeleteQuestion);
        const list = readJson(QUESTIONS_KEY, []).filter((_, i) => i !== idx);
        writeJson(QUESTIONS_KEY, list);
        pushAdminLog('Đã xóa 1 câu hỏi của du khách.');
        renderAdminDashboard();
        return;
      }
    });

    ToiApp.renderAdminDashboard = renderAdminDashboard;
    ToiApp.activateAdminTab = activateAdminTab;
    ToiApp.closeAdminReportModal = closeAdminReportModal;
  });
})();