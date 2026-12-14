/* =========================================================
   HOME-FLOW.JS — TRANG CHỦ NGHỆ NHÂN VIỆT
   - Thanh chọn nhanh 3 ô dưới Hero
   - Bản đồ Việt Nam SVG chia 3 miền (bấm miền -> đổi màu đỏ + mosaic ảnh bên phải + tỉnh bấm được)
   - Dải Sản phẩm thủ công cuộn ngang
   - Khối Nghệ nhân & Câu chuyện văn hóa (tab ngang)
   ========================================================= */
(() => {
  'use strict';

  const CRAFT_GROUPS = {
    'det-tho-cam': { label: 'Dệt lụa & Thổ cẩm', ids: [1, 7, 9] },
    'moc-son-mai': { label: 'Mộc & Sơn mài', ids: [2, 4] },
    'tranh-hoa-giay': { label: 'Tranh & Hoa giấy', ids: [3, 5] },
    'cham-bac-mat-na': { label: 'Chạm bạc & Mặt nạ', ids: [6, 8] }
  };

  const PROVINCES = [
    {
      name: 'Hà Nội',
      image: './images/hanoi.jpg',
      fallback: './images/tosen1.jpg',
      fact: 'Cái nôi của hơn 1.350 làng nghề truyền thống, nơi nghệ nhân Phùng Xá dệt nên những sợi tơ sen quý hiếm đầu tiên của Việt Nam và làng cổ Đường Lâm giữ trọn hồn sơn mài thuần Việt.'
    },
    {
      name: 'Hà Giang',
      image: './images/hagiang.jpg',
      fallback: './images/mai.jpg',
      fact: 'Trên cao nguyên đá Lùng Tám, phụ nữ Mông vẫn tự tay trồng lanh, tước sợi, vẽ sáp ong và nhuộm chàm tự nhiên — mỗi tấm vải lanh mất hàng tháng trời chế tác thủ công.'
    },
    {
      name: 'Bắc Ninh',
      image: './images/bacninh.jpg',
      fallback: './images/oanh.jpg',
      fact: 'Vùng đất Kinh Bắc lưu giữ dòng tranh dân gian Đông Hồ in trên giấy điệp lấp lánh vỏ sò, với toàn bộ sắc màu chiết xuất từ hoa hòe, lá chàm, sỏi son và than rơm.'
    },
    {
      name: 'Huế',
      image: './images/hue.jpg',
      fallback: './images/nguyenhoa.jpg',
      fact: 'Hơn 300 năm bên hạ nguồn sông Hương, làng Thanh Tiên vẫn tỉ mỉ uốn từng cánh hoa giấy ngũ sắc từ tre và phẩm màu thảo mộc để giữ nếp lễ nghi xứ Huế.'
    },
    {
      name: 'Đà Nẵng',
      image: './images/danang.jpg',
      fallback: './images/huynhsuong.jpg',
      fact: 'Làng mộc Kim Bồng bên sông Thu Bồn từng góp phần kiến tạo kiến trúc gỗ di sản miền Trung, nổi tiếng với nghệ thuật chạm lộng tinh xảo hoàn toàn bằng đục tay.'
    },
    {
      name: 'Khánh Hòa',
      image: './images/khanhhoa.jpg',
      fallback: './images/tram.jpg',
      fact: 'Nghề chạm bạc cổ truyền của đồng bào Chăm lưu giữ kỹ thuật gò, thúc nổi hoa văn truyền thống tinh tế, được truyền lửa qua nhiều thế hệ trong các gia đình nghệ nhân.'
    },
    {
      name: 'An Giang',
      image: './images/angiang.jpg',
      fallback: './images/moha.jpg',
      fact: 'Bên dòng Hậu Giang, làng Chăm Châu Phong vẫn vang nhịp khung cửi dệt thổ cẩm thủ công với kỹ thuật cài hoa văn sắc sảo và màu nhuộm tự nhiên từ vỏ cây, trái mặc nưa.'
    },
    {
      name: 'Vĩnh Long',
      image: './images/vinhlong.jpg',
      fallback: './images/phen.jpg',
      fact: 'Nơi hội tụ di sản nghệ thuật Khmer Nam Bộ với những chiếc mão và mặt nạ sân khấu Dù Kê, Rô Băm được bồi giấy, đắp nổi và thếp màu hoàn toàn thủ công.'
    }
  ];

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function norm(str) {
    return String(str ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/gi, 'd')
      .toLowerCase()
      .trim();
  }

  function fixRootImg(imgPath) {
    if (!imgPath) return './images/hero-ceramics.jpg';
    const s = String(imgPath).trim();
    if (/^https?:\/\//i.test(s) || s.startsWith('./') || s.startsWith('/')) return s;
    if (s.startsWith('../')) return './' + s.slice(3);
    return './' + s;
  }

  function shortPrice(raw) {
    if (!raw) return 'Liên hệ xưởng';
    return String(raw).split('(')[0].trim();
  }

  function init() {
    const data = window.NgheNhanVietData;
    if (!data) return;

    const artists = Array.isArray(data.artists) ? data.artists : [];
    const products = Array.isArray(data.products) ? data.products : [];
    const experiences = Array.isArray(data.experiences) ? data.experiences : [];
    const stories = Array.isArray(data.stories) ? data.stories : [];

    const findArtist = id => artists.find(a => Number(a.id) === Number(id)) || null;

    /* =====================================================
       1. THANH CHỌN NHU CẦU NHANH DƯỚI HERO
    ===================================================== */
    const finderForm = document.getElementById('vt-finder-form');
    const finderGoal = document.getElementById('vt-finder-goal');
    const finderProvince = document.getElementById('vt-finder-province');
    const finderGroup = document.getElementById('vt-finder-group');

    finderForm?.addEventListener('submit', event => {
      event.preventDefault();
      const goal = finderGoal?.value || 'experience';
      const prov = finderProvince?.value || '';
      const group = finderGroup?.value || '';

      if (goal === 'product') {
        window.location.href = group
          ? `./html/san-pham.html?group=${encodeURIComponent(group)}`
          : './html/san-pham.html';
      } else {
        window.location.href = prov
          ? `./html/trai-nghiem.html?province=${encodeURIComponent(prov)}`
          : './html/trai-nghiem.html';
      }
    });

    /* =====================================================
       2. KHÁM PHÁ ĐIỂM ĐẾN TOÀN CẢNH + KHUNG KÍNH MỜ + CỘT TỈNH CUỘN DỌC
    ===================================================== */
    const destSection = document.getElementById('vt-explore-region');
    const destBg = document.getElementById('vn-dest-bg');
    const destTitle = document.getElementById('vn-dest-title');
    const destFact = document.getElementById('vn-dest-fact');
    const destSubtitle = document.getElementById('vn-dest-subtitle');
    const destItemsEl = document.getElementById('vn-dest-items');
    const destScrollHint = document.getElementById('vn-dest-scroll-hint');
    const destGuideLink = document.getElementById('vn-dest-guide-link');
    const destRail = document.getElementById('vn-dest-rail');

    function setImgWithFallback(imgEl, primarySrc, fallbackSrc, altText) {
      if (!imgEl) return;
      imgEl.onerror = () => {
        if (imgEl.dataset.fallbackApplied) return;
        imgEl.dataset.fallbackApplied = '1';
        imgEl.src = fallbackSrc;
      };
      delete imgEl.dataset.fallbackApplied;
      imgEl.src = primarySrc;
      if (altText) imgEl.alt = altText;
    }

    // Gắn fallback ảnh an toàn cho từng thẻ tỉnh bên phải nếu ảnh địa danh chưa chép vào thư mục images/
    if (destRail) {
      destRail.querySelectorAll('.vn-dest-card[data-province]').forEach(card => {
        const cfg = PROVINCES.find(p => norm(p.name) === norm(card.dataset.province));
        const img = card.querySelector('img');
        if (cfg && img) {
          img.addEventListener('error', () => {
            if (img.dataset.fallbackApplied) return;
            img.dataset.fallbackApplied = '1';
            img.src = cfg.fallback;
          });
        }
      });
    }

    function selectProvince(provinceName, options = {}) {
      const cfg = PROVINCES.find(p => norm(p.name) === norm(provinceName)) || PROVINCES[0];
      const normProv = norm(cfg.name);

      // Đổi ảnh nền toàn cảnh có hiệu ứng chuyển mượt
      if (destBg) {
        destBg.classList.add('is-fading');
        setTimeout(() => {
          setImgWithFallback(destBg, cfg.image, cfg.fallback, `Phong cảnh ${cfg.name}`);
          destBg.classList.remove('is-fading');
        }, 120);
      }

      if (destTitle) {
        destTitle.textContent = cfg.name.toUpperCase();
      }
      if (destFact) {
        destFact.textContent = cfg.fact || '';
      }

      // Ẩn tỉnh đang hiện nền lớn khỏi cột phải (để cột phải hiện các tỉnh còn lại giống bản thiết kế)
      if (destRail) {
        const cards = Array.from(destRail.querySelectorAll('.vn-dest-card[data-province]'));
        cards.forEach(card => {
          const isOn = norm(card.dataset.province) === normProv;
          card.classList.toggle('is-active', isOn);
          card.hidden = isOn;
          card.setAttribute('aria-selected', String(isOn));
        });
        destRail.scrollTop = 0;
      }

      // Lọc Trải nghiệm, Sản phẩm và Nghệ nhân thuộc tỉnh này
      const provArtists = artists.filter(a => norm(a.province) === normProv);
      const provArtistIds = provArtists.map(a => Number(a.id));
      const provExps = experiences.filter(e => {
        const art = findArtist(e.artistId);
        return norm(e.province || (art && art.province) || '') === normProv;
      });
      const provProds = products.filter(p => provArtistIds.includes(Number(p.artistId)));

      const rows = [];

      provExps.forEach(exp => {
        rows.push(`
          <a class="vn-glass-row" href="./html/chi-tiet-trai-nghiem.html?id=${encodeURIComponent(exp.id)}">
            <img src="${esc(fixRootImg(exp.image))}" alt="${esc(exp.title)}" loading="lazy">
            <div class="vn-glass-copy">
              <span class="vn-glass-badge is-exp">Trải nghiệm</span>
              <strong>${esc(exp.shortTitle || exp.title)}</strong>
              <small>${esc(exp.place || cfg.name)}${exp.fee ? ` · ${esc(shortPrice(exp.fee))}` : ''}</small>
            </div>
            <span class="vn-glass-arrow" aria-hidden="true">→</span>
          </a>
        `);
      });

      provProds.forEach(prod => {
        const art = findArtist(prod.artistId);
        rows.push(`
          <a class="vn-glass-row" href="./html/chi-tiet-san-pham.html?id=${encodeURIComponent(prod.id)}">
            <img src="${esc(fixRootImg(prod.image))}" alt="${esc(prod.name)}" loading="lazy">
            <div class="vn-glass-copy">
              <span class="vn-glass-badge is-prod">Sản phẩm</span>
              <strong>${esc(prod.name)}</strong>
              <small>${art ? `Nghệ nhân ${esc(art.name)} · ` : ''}${esc(shortPrice(prod.price))}</small>
            </div>
            <span class="vn-glass-arrow" aria-hidden="true">→</span>
          </a>
        `);
      });

      // Nếu tổng Trải nghiệm + Sản phẩm ít hơn 3 dòng, bổ sung thêm Nghệ nhân của tỉnh để đủ 3 dòng kính mờ cân đối
      if (rows.length < 3) {
        provArtists.forEach(art => {
          rows.push(`
            <a class="vn-glass-row" href="./html/chi-tiet-nghe-nhan.html?id=${encodeURIComponent(art.id)}">
              <img src="${esc(fixRootImg(art.image))}" alt="Nghệ nhân ${esc(art.name)}" loading="lazy">
              <div class="vn-glass-copy">
                <span class="vn-glass-badge is-art">Nghệ nhân</span>
                <strong>Nghệ nhân ${esc(art.name)}</strong>
                <small>${esc(art.craft)}</small>
              </div>
              <span class="vn-glass-arrow" aria-hidden="true">→</span>
            </a>
          `);
        });
      }

      if (destItemsEl) {
        destItemsEl.innerHTML = rows.join('');
        destItemsEl.scrollTop = 0;
      }

      if (destSubtitle) {
        destSubtitle.textContent = `${provExps.length} trải nghiệm làng nghề · ${provProds.length} sản phẩm thủ công tiêu biểu`;
      }

      if (destScrollHint) {
        destScrollHint.textContent = rows.length > 3
          ? `Có ${rows.length} mục · Cuộn xuống để xem thêm ↓`
          : `${rows.length} điểm nhấn tại ${cfg.name}`;
      }

      if (destGuideLink) {
        destGuideLink.href = `./html/trai-nghiem.html?province=${encodeURIComponent(cfg.name)}`;
        destGuideLink.textContent = `Đặt lịch trải nghiệm tại ${cfg.name} →`;
      }
    }

    if (destRail) {
      destRail.querySelectorAll('.vn-dest-card[data-province]').forEach(card => {
        card.addEventListener('click', () => {
          selectProvince(card.dataset.province || 'Hà Nội', { scrollCard: true });
        });
      });
    }

    // Tự động nhận ?province=... khi người dùng bấm tên tỉnh từ các trang con (vd: DỆT LỤA · HÀ NỘI)
    const urlParams = new URLSearchParams(window.location.search);
    const initialProv = (urlParams.get('province') || '').trim();
    if (initialProv) {
      selectProvince(initialProv, { scrollCard: true });
      if (destSection) {
        setTimeout(() => {
          destSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 120);
      }
    } else {
      selectProvince('Hà Nội');
    }

    /* =====================================================
       3. SẢN PHẨM THỦ CÔNG NỔI BẬT (CUỘN NGANG + LỌC NHÓM)
    ===================================================== */
    const prodTrack = document.getElementById('vt-products-track');
    const prodFilterBtns = Array.from(document.querySelectorAll('.vt-prod-filter[data-group]'));
    const prodPrevBtn = document.getElementById('vt-prod-prev');
    const prodNextBtn = document.getElementById('vt-prod-next');
    const prodMoreLink = document.getElementById('vt-prod-more-link');

    function renderProductsRail(groupId) {
      if (!prodTrack) return;

      prodFilterBtns.forEach(btn => {
        const isActive = (btn.dataset.group || '') === groupId;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
      });

      const cfg = groupId ? CRAFT_GROUPS[groupId] : null;
      const list = cfg ? products.filter(p => cfg.ids.includes(Number(p.id))) : products;

      if (prodMoreLink) {
        prodMoreLink.href = groupId
          ? `./html/san-pham.html?group=${encodeURIComponent(groupId)}`
          : './html/san-pham.html';
        prodMoreLink.innerHTML = cfg
          ? `Xem nhóm ${esc(cfg.label)} <span aria-hidden="true">↗</span>`
          : 'Xem tất cả 9 sản phẩm <span aria-hidden="true">↗</span>';
      }

      prodTrack.innerHTML = list
        .map(p => {
          const art = findArtist(p.artistId);
          const artistName = art ? art.name : 'Nghệ nhân bản địa';
          return `
            <article class="vt-poster-card">
              <a class="vt-poster-link" href="./html/chi-tiet-san-pham.html?id=${encodeURIComponent(p.id)}">
                <img src="${esc(fixRootImg(p.image))}" alt="${esc(p.name)}" loading="lazy">
                <div class="vt-poster-shade" aria-hidden="true"></div>
                <div class="vt-poster-content">
                  <span class="vt-poster-tag">${esc(p.craft)}</span>
                  <h3>${esc(p.name)}</h3>
                  <p class="vt-poster-sub">Nghệ nhân ${esc(artistName)} · ${esc(shortPrice(p.price))}</p>
                  <span class="vt-poster-cta">Xem &amp; đặt chế tác →</span>
                </div>
              </a>
            </article>
          `;
        })
        .join('');

      prodTrack.scrollTo({ left: 0, behavior: 'smooth' });
    }

    prodFilterBtns.forEach(btn => {
      btn.addEventListener('click', () => renderProductsRail(btn.dataset.group || ''));
    });

    prodPrevBtn?.addEventListener('click', () => {
      prodTrack?.scrollBy({ left: -340, behavior: 'smooth' });
    });

    prodNextBtn?.addEventListener('click', () => {
      prodTrack?.scrollBy({ left: 340, behavior: 'smooth' });
    });

    renderProductsRail('');

    /* =====================================================
       4. TẦNG SÂU VĂN HÓA: NGHỆ NHÂN & CÂU CHUYỆN (TAB NGANG)
    ===================================================== */
    const cultureModeBtns = Array.from(document.querySelectorAll('.vt-culture-tab[data-mode]'));
    const spotlightEl = document.getElementById('vt-culture-spotlight');
    const thumbsEl = document.getElementById('vt-culture-thumbs');

    let cultureMode = 'artists';
    let cultureIndex = 0;

    function renderCultureSpotlight() {
      if (!spotlightEl || !thumbsEl) return;

      cultureModeBtns.forEach(btn => {
        const isActive = btn.dataset.mode === cultureMode;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
      });

      const list = cultureMode === 'stories' ? stories : artists;
      if (!list.length) return;
      if (cultureIndex >= list.length) cultureIndex = 0;

      const item = list[cultureIndex];

      if (cultureMode === 'artists') {
        const relatedExp = experiences.find(e => Number(e.artistId) === Number(item.id));
        spotlightEl.innerHTML = `
          <div class="vt-spotlight-media">
            <img src="${esc(fixRootImg(item.image))}" alt="Nghệ nhân ${esc(item.name)}" loading="lazy">
          </div>
          <div class="vt-spotlight-copy">
            <span class="vt-spotlight-kicker">${esc(item.craft)} · ${esc(item.province)}</span>
            <h3>Nghệ nhân ${esc(item.name)}</h3>
            <p class="vt-spotlight-desc">${esc(item.description || item.summary || '')}</p>
            ${
              item.quote
                ? `<blockquote class="vt-spotlight-quote">“${esc(item.quote)}”</blockquote>`
                : ''
            }
            <div class="vt-spotlight-actions">
              <a class="button button-light" href="./html/chi-tiet-nghe-nhan.html?id=${encodeURIComponent(item.id)}">
                Xem hồ sơ nghệ nhân <span>↗</span>
              </a>
              ${
                relatedExp
                  ? `<a class="vt-gold-link" href="./html/chi-tiet-trai-nghiem.html?id=${encodeURIComponent(relatedExp.id)}">Đặt lịch tại xưởng →</a>`
                  : ''
              }
            </div>
          </div>
        `;
      } else {
        const art = findArtist(item.artistId);
        spotlightEl.innerHTML = `
          <div class="vt-spotlight-media">
            <img src="${esc(fixRootImg(item.image))}" alt="${esc(item.title)}" loading="lazy">
          </div>
          <div class="vt-spotlight-copy">
            <span class="vt-spotlight-kicker">${esc(item.category || 'Câu chuyện văn hóa')}${art ? ` · Nghệ nhân ${esc(art.name)}` : ''}</span>
            <h3>${esc(item.title)}</h3>
            <p class="vt-spotlight-desc">${esc(item.summary || item.excerpt || '')}</p>
            <div class="vt-spotlight-actions">
              <a class="button button-light" href="./html/chi-tiet-cau-chuyen.html?id=${encodeURIComponent(item.id)}">
                Đọc trọn câu chuyện <span>↗</span>
              </a>
              <a class="vt-gold-link" href="./html/cau-chuyen-van-hoa.html">Xem tất cả 9 câu chuyện →</a>
            </div>
          </div>
        `;
      }

      thumbsEl.innerHTML = list
        .map((entry, idx) => {
          const title = cultureMode === 'artists' ? entry.name : entry.title;
          const sub = cultureMode === 'artists' ? entry.province : (entry.category || 'Di sản');
          return `
            <button
              type="button"
              class="vt-thumb-btn ${idx === cultureIndex ? 'is-active' : ''}"
              data-idx="${idx}"
              aria-pressed="${idx === cultureIndex}"
            >
              <img src="${esc(fixRootImg(entry.image))}" alt="" loading="lazy">
              <span class="vt-thumb-text">
                <strong>${esc(title)}</strong>
                <small>${esc(sub)}</small>
              </span>
            </button>
          `;
        })
        .join('');

      thumbsEl.querySelectorAll('.vt-thumb-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          cultureIndex = Number(btn.dataset.idx || 0);
          renderCultureSpotlight();
        });
      });
    }

    cultureModeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        cultureMode = btn.dataset.mode || 'artists';
        cultureIndex = 0;
        renderCultureSpotlight();
      });
    });

    renderCultureSpotlight();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();