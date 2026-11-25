(() => {

  'use strict';

  const data = window.NepVietData;

  if (!data) {

    console.error('Thiếu file content-data.js. Kiểm tra đường dẫn ../js/content-data.js');

    return;

  }

  // Tránh đưa ký tự HTML trong nội dung dữ liệu vào thành thẻ HTML thật.
  const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));

  const findById = (group, id) => data[group].find(item => item.id === id);

  const url = (type, id) => `./chi-tiet-${type}.html?id=${encodeURIComponent(id)}`;

  const normalize = value => String(value ?? '').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();

  // Chuyển đổi linh hoạt mọi định dạng link YouTube (watch, youtu.be, shorts, embed) từ content-data.js sang link nhúng iframe
  function toYoutubeEmbedUrl(rawUrl) {
    const text = String(rawUrl || '').trim();
    if (!text) return '';
    if (text.includes('youtube.com/embed/')) return text;

    const shortMatch = text.match(/youtu\.be\/([a-zA-Z0-9_-]{6,})/);
    if (shortMatch) return `https://www.youtube.com/embed/${shortMatch[1]}`;

    const watchMatch = text.match(/[?&]v=([a-zA-Z0-9_-]{6,})/);
    if (watchMatch) return `https://www.youtube.com/embed/${watchMatch[1]}`;

    const shortsMatch = text.match(/youtube\.com\/shorts\/([a-zA-Z0-9_-]{6,})/);
    if (shortsMatch) return `https://www.youtube.com/embed/${shortsMatch[1]}`;

    return text;
  }

  const card = (image, alt, label, title, description, link, action, extras = '') => `
    <article class="content-card reveal is-visible ${extras}">
      <a class="content-card-image" href="${esc(link)}">
        <img src="${esc(image)}" alt="${esc(alt)}" loading="lazy">
      </a>
      <div class="content-card-body">
        <p class="card-kicker">${esc(label)}</p>
        <h2><a href="${esc(link)}">${esc(title)}</a></h2>
        <p>${esc(description)}</p>
      </div>
    </article>`;

  function installImageFallback(scope, customFallback) {
    if (!scope) return;
    const altExtensions = ['.JPG', '.png', '.PNG', '.jpeg', '.JPEG', '.webp'];

    scope.querySelectorAll('img').forEach(img => {
      if (img.dataset.fallbackReady) return;
      img.dataset.fallbackReady = '1';

      const handleImgError = () => {
        const currentAttr = img.getAttribute('src') || '';
        const baseMatch = currentAttr.match(/^(.*)\.(jpg|jpeg|png|webp|jpgg)$/i);

        // Tự động thử các đuôi .JPG, .png, .PNG, .jpeg, .webp nếu trên GitHub Pages phân biệt chữ hoa/thường
        if (baseMatch) {
          const basePath = baseMatch[1];
          const tryIdx = Number(img.dataset.extTryIndex || '0');
          if (tryIdx < altExtensions.length) {
            img.dataset.extTryIndex = String(tryIdx + 1);
            const candidate = basePath + altExtensions[tryIdx];
            if (candidate !== currentAttr) {
              img.src = candidate;
              return;
            }
          }
        }

        if (img.dataset.fallbackStage === '2') return;
        if (!img.dataset.fallbackStage && customFallback && img.src !== customFallback) {
          img.dataset.fallbackStage = '1';
          img.src = customFallback;
          return;
        }
        img.dataset.fallbackStage = '2';
        img.src = '../images/minh-hoa-chung.svg';
      };

      img.addEventListener('error', handleImgError);
      if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) {
        handleImgError();
      }
    });
  }

  function setupArtistFilters(grid) {
    const search = document.getElementById('artist-search');
    const craft = document.getElementById('artist-craft');
    const province = document.getElementById('artist-place');
    const empty = document.getElementById('artist-empty');

    if (!search || !craft || !province) return;

    // Tự động đồng bộ danh sách Nghề và Tỉnh/Thành phố trong bộ lọc theo dữ liệu content-data.js
    const uniqueCrafts = [...new Set(data.artists.map(a => a.craft).filter(Boolean))];
    const uniqueProvinces = [...new Set(data.artists.map(a => a.province).filter(Boolean))];

    if (uniqueCrafts.length) {
      const currentCraft = craft.value;
      craft.innerHTML =
        '<option value="">Tất cả nghề thủ công</option>' +
        uniqueCrafts.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
      craft.value = uniqueCrafts.includes(currentCraft) ? currentCraft : '';
    }

    if (uniqueProvinces.length) {
      const currentProv = province.value;
      province.innerHTML =
        '<option value="">Tất cả địa phương</option>' +
        uniqueProvinces.map(p => `<option value="${esc(p)}">${esc(p)}</option>`).join('');
      province.value = uniqueProvinces.includes(currentProv) ? currentProv : '';
    }

    function applyFilters() {
      const q = normalize(search.value);
      const c = normalize(craft.value);
      const p = normalize(province.value);

      let count = 0;

      grid.querySelectorAll('.artist-list-card').forEach(el => {
        const searchable = normalize(`
          ${el.dataset.name || ''}
          ${el.dataset.craft || ''}
          ${el.dataset.place || ''}
          ${el.dataset.province || ''}
        `);

        const matches =
          (!q || searchable.includes(q)) &&
          (!c || normalize(el.dataset.craft) === c) &&
          (!p || normalize(el.dataset.province) === p);

        el.hidden = !matches;
        el.style.display = matches ? '' : 'none';

        if (matches) {
          count += 1;
        }
      });

      if (empty) {
        empty.hidden = count !== 0;
      }
    }

    search.addEventListener('input', applyFilters);
    search.addEventListener('search', applyFilters);
    craft.addEventListener('change', applyFilters);
    province.addEventListener('change', applyFilters);

    applyFilters();
  }

  function renderList(group) {
    const grid = document.querySelector('#artist-grid, #product-grid, #story-grid');
    if (!grid) return;

    if (group === 'artists') {
      grid.innerHTML = data.artists.map(a => card(
        a.image,
        `Minh họa nghề ${a.craft.toLowerCase()} của ${a.name}`,
        `${a.craft} · ${a.place}`,
        a.name,
        a.description,
        url('nghe-nhan', a.id),
        ' ',
        'artist-list-card'
      )).join('');

      grid.querySelectorAll('.artist-list-card').forEach((el, i) => {
        const a = data.artists[i];
        el.dataset.name = a.name;
        el.dataset.craft = a.craft;
        el.dataset.place = a.place;
        el.dataset.province = a.province;
      });

      setupArtistFilters(grid);
    } else if (group === 'products') {
      grid.innerHTML = data.products.map(p => card(
        p.image,
        `Hình minh họa ${p.name}`,
        `${p.craft} · ${p.place}`,
        p.name,
        `${p.description} Chất liệu: ${p.material}.`,
        url('san-pham', p.id),
        'Xem chi tiết'
      )).join('');
    } else {
      const featuredMain = document.getElementById('story-featured-main');
      const featuredSub = document.getElementById('story-featured-sub');
      const moreList = document.getElementById('story-more-list');
      const stories = Array.isArray(data.stories) ? data.stories : [];

      if (featuredMain && featuredSub && moreList) {
        const heroStory = stories[0];
        const subStories = stories.slice(1, 4);
        const moreStories = stories.slice(4);

        const getStoryArtistName = s => {
          const art = s && s.artistId ? findById('artists', s.artistId) : null;
          return art ? `Nghệ nhân ${art.name}` : '';
        };

        if (heroStory) {
          const heroLink = url('cau-chuyen', heroStory.id);
          const heroArtist = getStoryArtistName(heroStory);
          featuredMain.innerHTML = `
            <article class="story-hero-card reveal is-visible">
              <a class="story-hero-image" href="${esc(heroLink)}">
                <img
                  src="${esc(heroStory.image)}"
                  alt="${esc(heroStory.title)}"
                  loading="eager"
                >
              </a>
              <p class="story-kicker">${esc(heroStory.category)}</p>
              <h3 class="story-hero-title">
                <a href="${esc(heroLink)}">${esc(heroStory.title)}</a>
              </h3>
              ${heroArtist ? `<p class="story-author-line">${esc(heroArtist)}</p>` : ''}
              <p class="story-hero-desc">${esc(heroStory.description)}</p>
            </article>
          `;
        }

        featuredSub.innerHTML = subStories.map(s => {
          const storyLink = url('cau-chuyen', s.id);
          const artistLabel = getStoryArtistName(s);
          return `
            <article class="story-sub-card reveal is-visible">
              <a class="story-sub-image" href="${esc(storyLink)}">
                <img
                  src="${esc(s.image)}"
                  alt="${esc(s.title)}"
                  loading="lazy"
                >
              </a>
              <p class="story-kicker">${esc(s.category)}</p>
              <h3 class="story-sub-title">
                <a href="${esc(storyLink)}">${esc(s.title)}</a>
              </h3>
              ${artistLabel ? `<p class="story-author-line" style="margin:5px 0 0;">${esc(artistLabel)}</p>` : ''}
              <p class="story-sub-desc">${esc(s.description)}</p>
            </article>
          `;
        }).join('');

        moreList.innerHTML = moreStories.map(s => {
          const storyLink = url('cau-chuyen', s.id);
          const artistLabel = getStoryArtistName(s);
          return `
            <article class="story-more-item reveal is-visible">
              <a class="story-more-thumb" href="${esc(storyLink)}">
                <img
                  src="${esc(s.image)}"
                  alt="${esc(s.title)}"
                  loading="lazy"
                >
              </a>
              <div class="story-more-body">
                <p class="story-kicker">${esc(s.category)}</p>
                <h3 class="story-more-title">
                  <a href="${esc(storyLink)}">${esc(s.title)}</a>
                </h3>
                ${artistLabel ? `<p class="story-more-author">${esc(artistLabel)}</p>` : ''}
              </div>
            </article>
          `;
        }).join('');

        // Hộp Lời tâm huyết từ nghệ nhân ở cuối cột phải
        const quoteBox = document.getElementById('story-quote-box');
        const quotedStories = stories.filter(s => s && s.quote);
        if (quoteBox && quotedStories.length) {
          let qIdx = 0;
          const renderQuoteWidget = () => {
            const cur = quotedStories[qIdx];
            const curArtist = getStoryArtistName(cur) || cur.category;
            quoteBox.innerHTML = `
              <div class="story-quote-head">
                <p class="story-kicker">Lời tâm huyết từ nghệ nhân</p>
                <button type="button" class="story-quote-next" id="story-quote-next-btn">Câu khác ↻</button>
              </div>
              <blockquote class="story-quote-text">“${esc(cur.quote)}”</blockquote>
              <div class="story-quote-footer">
                <span class="story-quote-author">— ${esc(curArtist)}</span>
                <a class="story-quote-link" href="${esc(url('cau-chuyen', cur.id))}">Đọc câu chuyện ↗</a>
              </div>
            `;
            quoteBox.querySelector('#story-quote-next-btn')?.addEventListener('click', () => {
              qIdx = (qIdx + 1) % quotedStories.length;
              renderQuoteWidget();
            });
          };
          renderQuoteWidget();
        }
      } else {
        grid.innerHTML = stories.map(s => card(
          s.image,
          `Hình minh họa ${s.title}`,
          s.category,
          s.title,
          s.description,
          url('cau-chuyen', s.id),
          'Đọc câu chuyện'
        )).join('');
      }
    }

    installImageFallback(grid);
  }

  function requestedId() {
    const params = new URLSearchParams(location.search);
    if (!params.has('id')) return 1;
    const text = params.get('id');
    if (!/^\d+$/.test(text || '')) return null;
    const parsed = Number(text);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }

  function pageMissing(kind, backLink) {
    const main = document.querySelector('main');
    if (!main) return;
    main.innerHTML = `<section class="section-pad"><div class="container">
      <h1>Không tìm thấy ${esc(kind)} này</h1>
      <p>ID không hợp lệ hoặc nội dung chưa có trong dữ liệu minh họa.</p>
      <a class="card-link" href="${esc(backLink)}">← Quay lại danh sách</a>
    </div></section>`;
    document.title = `Không tìm thấy ${kind} | Nghệ nhân Việt`;
  }

  function setPageIdentity(name, title) {
    document.title = `${title} | Nghệ nhân Việt`;
    const headline = document.querySelector('.page-hero h1');
    const crumb = document.querySelector('.breadcrumb [aria-current="page"]');
    if (headline) headline.textContent = title;
    if (crumb) crumb.textContent = name;
  }

  /* =====================================================
     CHI TIẾT NGHỆ NHÂN (ĐỒNG BỘ TỪ CONTENT-DATA & TOI.HTML:
     DẢI THÔNG TIN XƯỞNG + ALBUM THUMBNAIL + MỐC HÀNH TRÌNH & Q&A
     + SẢN PHẨM TIÊU BIỂU + VIDEO + TRẢI NGHIỆM + NGHỆ NHÂN KHÁC)
  ===================================================== */
  function renderArtistDetail() {
    const readLocalJson = (key, fallback) => {
      try {
        const parsed = JSON.parse(localStorage.getItem(key) || 'null');
        return parsed ?? fallback;
      } catch (err) {
        return fallback;
      }
    };

    const artist = findById('artists', requestedId());

    if (!artist) {
      return pageMissing('nghệ nhân', './nghe-nhan.html');
    }

    // Đồng bộ chỉnh sửa mới nhất từ bảng điều khiển Nghệ nhân (toi.html)
    const profOverrides = readLocalJson('ngheNhanViet.artisanProfileOverrides', {});
    const prodOverrides = readLocalJson('ngheNhanViet.artisanProductOverrides', {});
    const workshopSettings = readLocalJson('ngheNhanViet.artisanWorkshopSettings', {});
    if (profOverrides[artist.id]) {
      Object.assign(artist, profOverrides[artist.id]);
    }

    setPageIdentity(artist.name, artist.name);

    const side = document.querySelector('.detail-side');
    const content = document.querySelector('.detail-content');

    if (!side || !content) {
      return;
    }

    const product =
      (artist.productId ? findById('products', artist.productId) : null) ||
      (Array.isArray(data.products)
        ? data.products.find(item => Number(item.artistId) === Number(artist.id))
        : null);

    if (product && prodOverrides[product.id]) {
      Object.assign(product, prodOverrides[product.id]);
    }

    const productHref = product
      ? url('san-pham', product.id)
      : './san-pham.html';

    const story =
      (artist.storyId ? findById('stories', artist.storyId) : null) ||
      (Array.isArray(data.stories)
        ? data.stories.find(item => Number(item.artistId) === Number(artist.id))
        : null);

    const storyHref = story
      ? url('cau-chuyen', story.id)
      : './cau-chuyen-van-hoa.html';

    const experience = Array.isArray(data.experiences)
      ? data.experiences.find(item => Number(item.artistId) === Number(artist.id))
      : null;

    const experienceHref = experience
      ? url('trai-nghiem', experience.id)
      : './trai-nghiem.html';

    const ws = workshopSettings[artist.id] || {
      openStatus: 'Đang mở cửa đón khách',
      openHours: '08:00 – 17:00 (Thứ 2 – Chủ nhật)',
      maxGuests: 'Tối đa 15 – 20 khách / lượt'
    };
    const isWorkshopOpen = !String(ws.openStatus || '').includes('Tạm ngưng');

    const avgRating = (product && product.rating) || (experience && experience.rating) || '9,8';
    const totalReviews =
      Number(product?.reviewCount || 0) + Number(experience?.reviewCount || 0) || 150;

    const mapQuery = (experience && experience.mapQuery) || `${artist.craft}, ${artist.place}`;
    const mapHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`;

    const albumImages = Array.isArray(artist.album) && artist.album.length
      ? artist.album
      : [artist.image];

    const videoSrc = artist.video || (product && product.video) || '';

    // 1. HERO VIDEO FULL MÀN HÌNH Ở ĐẦU TRANG
    const mainEl = document.querySelector('main');
    let heroSection = document.getElementById('artist-hero');
    if (!heroSection && mainEl) {
      heroSection = document.createElement('section');
      heroSection.id = 'artist-hero';
      heroSection.className = 'artist-hero';
      heroSection.setAttribute('aria-label', 'Video giới thiệu nghệ nhân');
      mainEl.insertAdjacentElement('afterbegin', heroSection);
    }

    if (heroSection) {
      heroSection.innerHTML = `
        <video
          class="artist-hero-video"
          id="artist-hero-video"
          autoplay
          muted
          loop
          playsinline
          poster="${esc(artist.image)}"
        >
          ${videoSrc ? `<source src="${esc(videoSrc)}" type="video/mp4">` : ''}
        </video>
        <div class="artist-hero-shade"></div>
        <div class="container artist-hero-content" id="artist-hero-content">
          <p class="artist-hero-kicker">${esc(artist.craft)} · ${esc(artist.place)}</p>
          <h1 class="artist-hero-title">${esc(artist.name)}</h1>
          <p class="artist-hero-desc">${esc(artist.subtitle)}</p>
        </div>
      `;

      const heroVideo = heroSection.querySelector('#artist-hero-video');
      if (heroVideo && videoSrc) {
        heroVideo.muted = true;
        heroVideo.load();
        const playPromise = heroVideo.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {});
        }
      }
    }

    // 1.5. DẢI THÔNG TIN NHANH VỀ XƯỞNG (4 THẺ NGANG)
    const factStrip = document.getElementById('artist-fact-strip');
    if (factStrip) {
      factStrip.innerHTML = `
        <div class="artist-fact-card">
          <span class="artist-fact-label">Làng nghề &amp; địa chỉ</span>
          <strong class="artist-fact-value">${esc(artist.place)}</strong>
          <small class="artist-fact-sub">${esc(artist.craft)}</small>
        </div>
        <div class="artist-fact-card">
          <span class="artist-fact-label">Danh hiệu &amp; thâm niên</span>
          <strong class="artist-fact-value">${esc(artist.subtitle)}</strong>
          <small class="artist-fact-sub">Hồ sơ nghệ nhân xác thực</small>
        </div>
        <div class="artist-fact-card">
          <span class="artist-fact-label">Trạng thái đón khách</span>
          <span class="artist-status-badge ${isWorkshopOpen ? 'is-open' : 'is-paused'}">
            ${esc(ws.openStatus)}
          </span>
          <small class="artist-fact-sub">${esc(ws.openHours)}</small>
        </div>
        <div class="artist-fact-card">
          <span class="artist-fact-label">Đánh giá từ du khách</span>
          <strong class="artist-fact-value artist-fact-score">${esc(avgRating)} / 10 · Xuất sắc</strong>
          <small class="artist-fact-sub">${esc(totalReviews)} lượt đánh giá sản phẩm &amp; trải nghiệm</small>
        </div>
      `;
    }

    // 2. HÀNG 1 BÊN TRÁI (.detail-content): TIÊU ĐỀ, HÀNH TRÌNH THEO NGHỀ, KỸ NĂNG & KINH NGHIỆM
    content.innerHTML = `
      <h2>
        ${esc(artist.headline)}
        <br>
        <em>${esc(artist.accent)}</em>
      </h2>
      <h3>Hành trình theo nghề</h3>
      <p>${esc(artist.journey)}</p>
      <h3>Kỹ năng và kinh nghiệm</h3>
      <ul class="check-list">
        ${artist.skills.map(item => `<li>${esc(item)}</li>`).join('')}
      </ul>
      ${artist.quote ? `<blockquote class="pull-quote">“${esc(artist.quote)}”</blockquote>` : ''}
    `;

    // 3. HÀNG 1 BÊN PHẢI (.detail-side): ALBUM 5 ẢNH KÈM DẢI THUMBNAIL + NÚT HÀNH ĐỘNG
    side.innerHTML = `
      <div class="artist-media-col">
        <div
          class="artist-album"
          id="artist-album"
          aria-label="Album hình ảnh nghệ nhân ${esc(artist.name)}"
        >
          <div class="artist-album-slides">
            ${albumImages.map((imgSrc, index) => `
              <figure class="artist-album-slide ${index === 0 ? 'is-active' : ''}">
                <img
                  src="${esc(imgSrc)}"
                  alt="${esc(artist.name)} - Hình ${index + 1}"
                  loading="lazy"
                >
              </figure>
            `).join('')}
          </div>

          <span class="artist-album-badge">
            Album ảnh · <strong class="artist-album-counter">1 / ${albumImages.length}</strong>
          </span>
        </div>

        ${
          albumImages.length > 1
            ? `
              <div class="artist-album-thumbs" id="artist-album-thumbs" aria-label="Chọn ảnh xem nhanh">
                ${albumImages.map((imgSrc, index) => `
                  <button
                    type="button"
                    class="artist-album-thumb ${index === 0 ? 'is-active' : ''}"
                    data-thumb-index="${index}"
                    aria-label="Xem hình ${index + 1}"
                  >
                    <img src="${esc(imgSrc)}" alt="${esc(artist.name)} thu nhỏ ${index + 1}" loading="lazy">
                  </button>
                `).join('')}
              </div>
            `
            : ''
        }
      </div>

      <div class="artist-actions">
        <a class="button button-dark" href="${esc(productHref)}">
          Xem sản phẩm <span aria-hidden="true">↗</span>
        </a>
        <a class="button button-dark" href="${esc(storyHref)}">
          Câu chuyện văn hóa <span aria-hidden="true">↗</span>
        </a>
        <button
          class="artist-share-btn"
          type="button"
          id="artist-share-btn"
          title="Sao chép liên kết hồ sơ nghệ nhân"
        >
          Chia sẻ
        </button>
      </div>
    `;

    // Nút Chia sẻ hồ sơ
    const shareBtn = side.querySelector('#artist-share-btn');
    if (shareBtn) {
      shareBtn.addEventListener('click', async () => {
        const shareUrl = window.location.href;
        try {
          await navigator.clipboard.writeText(shareUrl);
        } catch (err) {
          const temp = document.createElement('input');
          temp.value = shareUrl;
          document.body.appendChild(temp);
          temp.select();
          document.execCommand('copy');
          temp.remove();
        }
        shareBtn.textContent = '✓ Đã sao chép';
        shareBtn.classList.add('is-copied');
        setTimeout(() => {
          shareBtn.textContent = 'Chia sẻ';
          shareBtn.classList.remove('is-copied');
        }, 2400);
      });
    }

    // Điều khiển Album ảnh bằng dải thumbnail
    const albumEl = side.querySelector('#artist-album');
    const thumbBtns = Array.from(side.querySelectorAll('.artist-album-thumb'));
    if (albumEl) {
      const slides = Array.from(albumEl.querySelectorAll('.artist-album-slide'));
      const counterEl = albumEl.querySelector('.artist-album-counter');
      let currentIndex = 0;

      const showSlide = nextIndex => {
        if (!slides.length) return;
        currentIndex = (nextIndex + slides.length) % slides.length;
        slides.forEach((slide, idx) => {
          slide.classList.toggle('is-active', idx === currentIndex);
        });
        thumbBtns.forEach((btn, idx) => {
          btn.classList.toggle('is-active', idx === currentIndex);
        });
        if (counterEl) {
          counterEl.textContent = `${currentIndex + 1} / ${slides.length}`;
        }
      };

      thumbBtns.forEach(btn => {
        btn.addEventListener('click', () => showSlide(Number(btn.dataset.thumbIndex || 0)));
      });
    }

    // 4. PHẦN MỞ RỘNG BÊN DƯỚI: MỐC HÀNH TRÌNH & Q&A + SẢN PHẨM TIÊU BIỂU + YOUTUBE + TRẢI NGHIỆM + NGHỆ NHÂN KHÁC
    let extraContainer = document.getElementById('artist-extra-sections');
    if (!extraContainer) {
      const detailLayout = document.querySelector('.detail-layout');
      if (detailLayout && detailLayout.parentElement) {
        extraContainer = document.createElement('div');
        extraContainer.id = 'artist-extra-sections';
        extraContainer.className = 'container artist-extra-sections';
        detailLayout.insertAdjacentElement('afterend', extraContainer);
      }
    }

    if (extraContainer) {
      const youtubeEmbed = toYoutubeEmbedUrl(artist.youtubeUrl);
      const milestones = Array.isArray(artist.milestones) ? artist.milestones : [];
      const qaList = Array.isArray(artist.qa) ? artist.qa : [];

      const otherArtists = (Array.isArray(data.artists) ? data.artists : []).filter(
        a => Number(a.id) !== Number(artist.id)
      );
      const startPos = (Number(artist.id) - 1) % Math.max(1, otherArtists.length);
      const relatedArtists = [];
      for (let i = 0; i < Math.min(3, otherArtists.length); i += 1) {
        relatedArtists.push(otherArtists[(startPos + i) % otherArtists.length]);
      }

      const expPrice = experience && experience.price ? experience.price : 'Liên hệ đặt lịch tham quan';
      const expDuration = experience && experience.duration ? experience.duration : 'Theo lịch của xưởng';

      extraContainer.innerHTML = `
        ${
          milestones.length || qaList.length
            ? `
              <section class="artist-story-grid" aria-label="Cột mốc hành trình và trò chuyện cùng nghệ nhân">
                ${
                  milestones.length
                    ? `
                      <div class="artist-milestones-card">
                        <p class="card-kicker">Dấu ấn giữ nghề</p>
                        <h3>Cột mốc hành trình</h3>
                        <ol class="artist-milestone-list">
                          ${milestones.map(([year, desc]) => `
                            <li>
                              <span class="artist-milestone-year">${esc(year)}</span>
                              <p>${esc(desc)}</p>
                            </li>
                          `).join('')}
                        </ol>
                      </div>
                    `
                    : ''
                }

                ${
                  qaList.length
                    ? `
                      <div class="artist-qa-card">
                        <p class="card-kicker">Góc trò chuyện</p>
                        <h3>Hỏi – đáp nhanh cùng nghệ nhân</h3>
                        <div class="artist-qa-list">
                          ${qaList.map(([q, a]) => `
                            <div class="artist-qa-item">
                              <h4>${esc(q)}</h4>
                              <p>${esc(a)}</p>
                            </div>
                          `).join('')}
                        </div>
                      </div>
                    `
                    : ''
                }
              </section>
            `
            : ''
        }

        ${
          youtubeEmbed
            ? `
              <div class="artist-youtube-section" aria-label="Video giới thiệu nghệ nhân ${esc(artist.name)}">
                <div class="artist-section-head">
                  <div>
                    <p class="card-kicker">Tư liệu tại xưởng</p>
                    <h3>Không gian làm nghề của Nghệ nhân ${esc(artist.name)}</h3>
                  </div>
                </div>
                <div class="artist-youtube-frame">
                  <iframe
                    class="artist-youtube-iframe"
                    src="${esc(youtubeEmbed)}"
                    title="Video giới thiệu nghệ nhân ${esc(artist.name)}"
                    frameborder="0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    referrerpolicy="strict-origin-when-cross-origin"
                    allowfullscreen
                  ></iframe>
                </div>
              </div>
            `
            : ''
        }

        ${
          product
            ? `
              <div class="artist-bottom-row artist-product-row" aria-label="Sản phẩm tiêu biểu của nghệ nhân">
                <div class="artist-experience-box">
                  <div class="artist-experience-card">
                    <p class="card-kicker">Tác phẩm đại diện · ${esc(product.origin)}</p>
                    <h3>${esc(product.name)}</h3>
                    <div class="artist-exp-pills">
                      <span class="artist-exp-pill is-price">${esc(product.price || 'Liên hệ nghệ nhân')}</span>
                      <span class="artist-exp-pill">Chất liệu: ${esc(product.material)}</span>
                    </div>
                    <p>${esc(product.description)}</p>
                    <div class="artist-exp-actions">
                      <a class="button button-dark" href="${esc(productHref)}">
                        Xem chi tiết &amp; đặt mua <span aria-hidden="true">↗</span>
                      </a>
                      <a class="button button-outline-warm" href="${esc(storyHref)}">
                        Đọc câu chuyện nghề <span aria-hidden="true">↗</span>
                      </a>
                    </div>
                  </div>
                </div>

                <figure class="artist-bottom-photo">
                  <a href="${esc(productHref)}" class="artist-bottom-photo-link">
                    <img
                      src="${esc(product.image)}"
                      alt="${esc(product.name)}"
                      loading="lazy"
                    >
                  </a>
                </figure>
              </div>
            `
            : ''
        }

        <div class="artist-bottom-row">

          <figure class="artist-bottom-photo">
            <img
              src="${esc(artist.image)}"
              alt="Minh họa nghề ${esc(artist.craft.toLowerCase())} của ${esc(artist.name)}"
              loading="lazy"
            >
          </figure>

          <div class="artist-experience-box">
            <div class="artist-experience-card">
              <p class="card-kicker">Hoạt động gắn kết</p>
              <h3>Trải nghiệm cùng nghệ nhân</h3>
              <div class="artist-exp-pills">
                <span class="artist-exp-pill is-price">${esc(expPrice)}</span>
                <span class="artist-exp-pill">Thời lượng: ${esc(expDuration)}</span>
                <span class="artist-exp-pill ${isWorkshopOpen ? 'is-open' : ''}">${esc(ws.openStatus)}</span>
              </div>
              <p>${esc(artist.experience)}</p>
              <div class="artist-exp-actions">
                <a class="button button-dark" href="${esc(experienceHref)}">
                  Khám phá trải nghiệm <span aria-hidden="true">↗</span>
                </a>
                <a class="button button-outline-warm" href="${esc(mapHref)}" target="_blank" rel="noopener noreferrer">
                  Chỉ đường tới xưởng <span aria-hidden="true">↗</span>
                </a>
              </div>
            </div>
          </div>

        </div>

        ${
          relatedArtists.length
            ? `
              <section class="artist-related-section" aria-label="Khám phá nghệ nhân khác">
                <div class="artist-section-head">
                  <div>
                    <p class="card-kicker">Kết nối làng nghề Việt</p>
                    <h3>Khám phá nghệ nhân khác</h3>
                  </div>
                </div>
                <div class="related-artists-grid">
                  ${relatedArtists.map(item => `
                    <article class="related-artist-card">
                      <a class="related-artist-thumb" href="${url('nghe-nhan', item.id)}">
                        <img src="${esc(item.image)}" alt="Nghệ nhân ${esc(item.name)}" loading="lazy">
                      </a>
                      <div class="related-artist-body">
                        <p class="card-kicker">${esc(item.craft)} · ${esc(item.province)}</p>
                        <h4><a href="${url('nghe-nhan', item.id)}">${esc(item.name)}</a></h4>
                        <p>${esc(item.subtitle)}</p>
                      </div>
                    </article>
                  `).join('')}
                </div>
              </section>
            `
            : ''
        }

        <p class="back-link">
          <a href="./nghe-nhan.html">← Quay lại danh sách nghệ nhân</a>
        </p>
      `;
    }

    installImageFallback(document.querySelector('main'), artist.image);
  }

  /* =====================================================
     CHI TIẾT SẢN PHẨM (LẤY VIDEO & ẢNH TRỰC TIẾP TỪ CONTENT-DATA.JS
     + QUY TRÌNH CHẾ TÁC + BẢO QUẢN + KẾT NỐI NGHỆ NHÂN + ĐỒNG BỘ ĐÁNH GIÁ)
  ===================================================== */
  function renderProductDetail() {
    const readLocalJson = (key, fallback) => {
      try {
        const parsed = JSON.parse(localStorage.getItem(key) || 'null');
        return parsed ?? fallback;
      } catch (err) {
        return fallback;
      }
    };

    const product = findById('products', requestedId());

    if (!product) {
      return pageMissing('sản phẩm', './san-pham.html');
    }

    // Đồng bộ chỉnh sửa mới nhất từ không gian Nghệ nhân (toi.html)
    const prodOverrides = readLocalJson('ngheNhanViet.artisanProductOverrides', {});
    const profOverrides = readLocalJson('ngheNhanViet.artisanProfileOverrides', {});
    const workshopSettings = readLocalJson('ngheNhanViet.artisanWorkshopSettings', {});
    if (prodOverrides[product.id]) {
      Object.assign(product, prodOverrides[product.id]);
    }

    setPageIdentity(product.shortName || product.name, product.shortName || product.name);

    const area = document.querySelector('.product-detail');
    if (!area) return;

    const artist = product.artistId
      ? findById('artists', product.artistId)
      : null;

    if (artist && profOverrides[artist.id]) {
      Object.assign(artist, profOverrides[artist.id]);
    }

    const experience = Array.isArray(data.experiences)
      ? data.experiences.find(item => Number(item.artistId) === Number(product.artistId))
      : null;

    const personText = artist ? artist.name : 'Chưa cập nhật';

    const albumImages = Array.isArray(product.album) && product.album.length
      ? product.album
      : [product.image];

    const videoSrc = product.video || '';
    const stockStatus = product.stockStatus || 'Có sẵn tại xưởng & Nhận đặt chế tác';
    const isPreorder = stockStatus.toLowerCase().includes('đặt trước') || stockStatus.toLowerCase().includes('tạm hết');

    // 1. HERO VIDEO FULL MÀN HÌNH Ở ĐẦU TRANG
    const mainEl = document.querySelector('main');
    let heroSection = document.getElementById('product-hero');
    if (!heroSection && mainEl) {
      heroSection = document.createElement('section');
      heroSection.id = 'product-hero';
      heroSection.className = 'product-hero';
      heroSection.setAttribute('aria-label', 'Video giới thiệu sản phẩm');
      mainEl.insertAdjacentElement('afterbegin', heroSection);
    }

    if (heroSection) {
      heroSection.innerHTML = `
        <video
          class="product-hero-video"
          id="product-hero-video"
          autoplay
          muted
          loop
          playsinline
          poster="${esc(product.image)}"
        >
          ${videoSrc ? `<source src="${esc(videoSrc)}" type="video/mp4">` : ''}
        </video>
        <div class="product-hero-shade"></div>
        <div class="container product-hero-content" id="product-hero-content">
          <p class="product-hero-kicker">${esc(product.craft)} · ${esc(product.place)}</p>
          <h1 class="product-hero-title">${esc(product.shortName || product.name)}</h1>
          <p class="product-hero-desc">${esc(product.detail)}</p>
        </div>
      `;

      const heroVideo = heroSection.querySelector('#product-hero-video');
      if (heroVideo && videoSrc) {
        heroVideo.muted = true;
        heroVideo.load();
        const playPromise = heroVideo.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {});
        }
      }
    }

    // 2. KHUNG THÔNG TIN CHI TIẾT (TRÁI) + ALBUM 5 ẢNH KÈM THUMBNAIL (PHẢI)
    area.innerHTML = `
      <div class="product-middle-row">

        <div class="product-info-col">

          <div class="product-price-banner">
            <div class="product-price-top">
              <span class="product-price-label">Giá thành tham khảo</span>
              <span class="product-stock-pill ${isPreorder ? 'is-preorder' : ''}">
                ${esc(stockStatus)}
              </span>
            </div>
            <p class="product-price-value">${esc(product.price || 'Liên hệ trực tiếp nghệ nhân')}</p>
          </div>

          <dl class="product-facts">
            <div>
              <dt>Chất liệu</dt>
              <dd>${esc(product.material)}</dd>
            </div>
            <div>
              <dt>Nghệ nhân</dt>
              <dd>${esc(personText)}</dd>
            </div>
            <div>
              <dt>Nguồn gốc</dt>
              <dd>${esc(product.origin)}</dd>
            </div>
            <div>
              <dt>Ý nghĩa</dt>
              <dd>${esc(product.meaning)}</dd>
            </div>
          </dl>

          <div class="product-actions">
            <button
              class="product-action-button product-action-order"
              type="button"
              id="show-product-order"
            >
              Đăng ký mua hàng
              <span aria-hidden="true">↗</span>
            </button>
            ${
              artist
                ? `
                  <a
                    class="product-action-button product-action-primary"
                    href="${url('nghe-nhan', artist.id)}"
                  >
                    Xem nghệ nhân
                    <span aria-hidden="true">↗</span>
                  </a>
                `
                : ''
            }
            <div class="product-favorite-slot"></div>
            <button
              class="product-share-btn"
              type="button"
              id="product-share-btn"
              title="Sao chép liên kết sản phẩm"
            >
              Chia sẻ
            </button>
          </div>

          <p class="product-order-notice" id="product-order-notice" hidden></p>

        </div>

        <div class="product-media-col">
          <div
            class="product-album"
            id="product-album"
            aria-label="Album hình ảnh ${esc(product.shortName)}"
          >
            <div class="product-album-slides">
              ${albumImages.map((imgSrc, index) => `
                <figure class="product-album-slide ${index === 0 ? 'is-active' : ''}">
                  <img
                    src="${esc(imgSrc)}"
                    alt="${esc(product.shortName)} - Hình ${index + 1}"
                    loading="lazy"
                  >
                </figure>
              `).join('')}
            </div>

            <span class="product-album-badge">
              Album ảnh · <strong class="product-album-counter">1 / ${albumImages.length}</strong>
            </span>


          </div>

          ${
            albumImages.length > 1
              ? `
                <div class="product-album-thumbs" id="product-album-thumbs" aria-label="Chọn ảnh xem nhanh">
                  ${albumImages.map((imgSrc, index) => `
                    <button
                      type="button"
                      class="product-album-thumb ${index === 0 ? 'is-active' : ''}"
                      data-thumb-index="${index}"
                      aria-label="Xem hình ${index + 1}"
                    >
                      <img src="${esc(imgSrc)}" alt="${esc(product.shortName)} thu nhỏ ${index + 1}" loading="lazy">
                    </button>
                  `).join('')}
                </div>
              `
              : ''
          }
        </div>

      </div>
    `;

    // Nút Chia sẻ / Sao chép liên kết sản phẩm
    const shareBtn = area.querySelector('#product-share-btn');
    if (shareBtn) {
      shareBtn.addEventListener('click', async () => {
        const shareUrl = window.location.href;
        try {
          await navigator.clipboard.writeText(shareUrl);
        } catch (err) {
          const temp = document.createElement('input');
          temp.value = shareUrl;
          document.body.appendChild(temp);
          temp.select();
          document.execCommand('copy');
          temp.remove();
        }
        shareBtn.textContent = '✓ Đã sao chép';
        shareBtn.classList.add('is-copied');
        setTimeout(() => {
          shareBtn.textContent = 'Chia sẻ';
          shareBtn.classList.remove('is-copied');
        }, 2400);
      });
    }

    // Điều khiển Album ảnh + Dải thumbnail
    const albumEl = area.querySelector('#product-album');
    const thumbBtns = Array.from(area.querySelectorAll('.product-album-thumb'));
    if (albumEl) {
      const slides = Array.from(albumEl.querySelectorAll('.product-album-slide'));
      const prevBtn = albumEl.querySelector('.product-album-prev');
      const nextBtn = albumEl.querySelector('.product-album-next');
      const counterEl = albumEl.querySelector('.artist-album-counter, .product-album-counter');
      let currentIndex = 0;

      const showSlide = nextIndex => {
        if (!slides.length) return;
        currentIndex = (nextIndex + slides.length) % slides.length;
        slides.forEach((slide, idx) => {
          slide.classList.toggle('is-active', idx === currentIndex);
        });
        thumbBtns.forEach((btn, idx) => {
          btn.classList.toggle('is-active', idx === currentIndex);
        });
        if (counterEl) {
          counterEl.textContent = `${currentIndex + 1} / ${slides.length}`;
        }
      };

      if (prevBtn) prevBtn.addEventListener('click', () => showSlide(currentIndex - 1));
      if (nextBtn) nextBtn.addEventListener('click', () => showSlide(currentIndex + 1));
      thumbBtns.forEach(btn => {
        btn.addEventListener('click', () => showSlide(Number(btn.dataset.thumbIndex || 0)));
      });
    }

    // 3. KHỐI QUY TRÌNH CHẾ TÁC THỦ CÔNG (TỪ product.steps)
    const processSection = document.getElementById('product-process-section');
    if (processSection && Array.isArray(product.steps) && product.steps.length) {
      processSection.innerHTML = `
        <div class="product-section-head">
          <div>
            <p class="product-section-kicker">Giá trị thủ công</p>
            <h2 class="product-section-title">Quy trình chế tác ${esc(product.shortName || product.name)}</h2>
            <p class="product-section-sub">Mỗi sản phẩm đều trải qua nhiều công đoạn thủ công tỉ mỉ tại ${esc(product.origin)}, tạo nên nét độc bản khác biệt hoàn toàn với hàng công nghiệp.</p>
          </div>
        </div>
        <ol class="process-steps-grid ${product.steps.length === 5 ? 'is-five-steps' : ''}">
          ${product.steps.map((step, index) => {
            const heading = step[0] || '';
            const description = step[1] || '';
            const stepImg = step[2] || product.album?.[index] || product.image || '';
            return `
              <li class="process-step-card">
                <div class="process-step-media">
                  <img
                    src="${esc(stepImg)}"
                    alt="Bước ${index + 1}: ${esc(heading)}"
                    loading="lazy"
                  >
                  <span class="process-step-num">Bước ${String(index + 1).padStart(2, '0')}</span>
                </div>
                <div class="process-step-body">
                  <h3>${esc(heading)}</h3>
                  <p>${esc(description)}</p>
                </div>
              </li>
            `;
          }).join('')}
        </ol>
      `;
    } else if (processSection) {
      processSection.hidden = true;
    }

    // 4. KHỐI THÔNG SỐ KỸ THUẬT, QUY CÁCH & HƯỚNG DẪN BẢO QUẢN (ĐỌC TỪ CONTENT-DATA.JS)
    const careSection = document.getElementById('product-care-section');
    if (careSection) {
      const specs = product.specs || {};
      const specItems = [
        specs.dimensions ? `<li><strong>Kích thước / Phiên bản:</strong> ${esc(specs.dimensions)}</li>` : '',
        specs.leadTime ? `<li><strong>Thời gian chế tác:</strong> ${esc(specs.leadTime)}</li>` : '',
        specs.packaging ? `<li><strong>Đóng gói &amp; chứng nhận:</strong> ${esc(specs.packaging)}</li>` : '',
        specs.note ? `<li><strong>Lưu ý thủ công:</strong> ${esc(specs.note)}</li>` : ''
      ].filter(Boolean);

      if (!specItems.length) {
        specItems.push(
          `<li><strong>Trạng thái hiện tại:</strong> ${esc(stockStatus)}.</li>`,
          `<li><strong>Xác nhận trực tiếp:</strong> Yêu cầu đặt mua sẽ gửi thẳng tới xưởng của nghệ nhân ${esc(personText)}.</li>`
        );
      }

      const careList = Array.isArray(product.care) && product.care.length
        ? product.care
        : [
            'Đặt sản phẩm ở nơi khô thoáng, tránh ánh nắng trực tiếp kéo dài hoặc nơi ẩm ướt.',
            'Vệ sinh nhẹ nhàng bằng khăn mềm khô, không dùng hóa chất tẩy rửa mạnh.'
          ];

      careSection.innerHTML = `
        <div class="product-care-grid">
          <div class="product-care-card">
            <h3>Thông số kỹ thuật &amp; quy cách</h3>
            <ul class="product-care-list">
              ${specItems.join('')}
            </ul>
          </div>

          <div class="product-care-card">
            <h3>Hướng dẫn bảo quản sản phẩm</h3>
            <ul class="product-care-list">
              ${careList.map(tip => `<li>${esc(tip)}</li>`).join('')}
            </ul>
          </div>
        </div>
      `;
    }

    // 5. KHỐI KẾT NỐI NGHỆ NHÂN & TRẢI NGHIỆM TẠI XƯỞNG
    const connectSection = document.getElementById('product-artisan-connect');
    if (connectSection && artist) {
      const ws = workshopSettings[artist.id] || {
        openStatus: 'Đang mở cửa đón khách',
        openHours: '08:00 – 17:00 (Thứ 2 – Chủ nhật)'
      };
      const isOpen = !String(ws.openStatus || '').includes('Tạm ngưng');
      const expHref = experience ? url('trai-nghiem', experience.id) : './trai-nghiem.html';
      const expTitle = experience ? (experience.shortTitle || experience.title) : 'Tham quan xưởng nghề';
      const expPrice = experience && experience.price ? experience.price : 'Liên hệ đặt lịch tham quan';

      connectSection.innerHTML = `
        <div class="artisan-connect-card">
          <div class="artisan-connect-avatar">
            <img src="${esc(artist.image)}" alt="Nghệ nhân ${esc(artist.name)}" loading="lazy">
          </div>

          <div class="artisan-connect-body">
            <p class="product-section-kicker">Người giữ lửa làng nghề</p>
            <h3>Nghệ nhân ${esc(artist.name)}</h3>
            <p class="artisan-connect-meta">${esc(artist.subtitle || artist.craft)} · ${esc(artist.place)}</p>
            <div class="artisan-connect-badges">
              <span class="artisan-connect-pill ${isOpen ? 'is-open' : ''}">${esc(ws.openStatus)}</span>
              <span class="artisan-connect-pill">Giờ mở cửa: ${esc(ws.openHours)}</span>
            </div>
            <p class="artisan-connect-exp-note">
              Muốn tận mắt xem quy trình chế tác <strong>${esc(product.shortName || product.name)}</strong>?
              Tham gia chương trình <strong>${esc(expTitle)}</strong> (${esc(expPrice)}).
            </p>
          </div>

          <div class="artisan-connect-actions">
            <a class="button button-dark" href="${esc(expHref)}">
              Khám phá trải nghiệm <span aria-hidden="true">↗</span>
            </a>
            <a class="button button-secondary" href="${url('nghe-nhan', artist.id)}">
              Xem hồ sơ nghệ nhân <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
      `;
    } else if (connectSection) {
      connectSection.hidden = true;
    }

    // 6. PHẦN ĐÁNH GIÁ SẢN PHẨM + ĐỒNG BỘ PHẢN HỒI NGHỆ NHÂN & KIỂM DUYỆT ADMIN
    const reviewsSection = document.getElementById('product-reviews-section');
    if (reviewsSection) {
      const REVIEW_STORAGE_KEY = `ngheNhanViet.reviews.prod.${product.id}`;

      const getSavedUserReviews = () => {
        const parsed = readLocalJson(REVIEW_STORAGE_KEY, []);
        return Array.isArray(parsed) ? parsed : [];
      };

      const saveUserReviews = list => {
        try {
          localStorage.setItem(REVIEW_STORAGE_KEY, JSON.stringify(list));
        } catch (err) {
          console.warn('Không lưu được đánh giá sản phẩm:', err);
        }
      };

      const relatedExp =
        (Array.isArray(data.experiences)
          ? data.experiences.find(
              item =>
                Number(item.artistId) === Number(product.artistId) &&
                Array.isArray(item.reviews) &&
                item.reviews.length
            )
          : null) ||
        (Array.isArray(data.experiences) ? data.experiences[0] : null);

      const defaultReviews = Array.isArray(product.reviews) && product.reviews.length
        ? product.reviews
        : [
            {
              name: 'Ngọc Hân',
              score: '9,8',
              comment: `${product.shortName || product.name} được chế tác rất tỉ mỉ, chất liệu ${product.material.toLowerCase()} cầm chắc tay và giàu giá trị truyền thống.`
            },
            {
              name: 'Minh Quân',
              score: '9,7',
              comment: `Đường nét thủ công của nghệ nhân ${personText} rất có hồn, nhìn thực tế bên ngoài còn sắc sảo và đẹp hơn trên hình.`
            },
            {
              name: 'Thanh Thảo',
              score: '9,6',
              comment: `Mình rất ấn tượng với nguồn gốc từ ${product.origin}. Sản phẩm vừa dùng bền vừa mang câu chuyện văn hóa ý nghĩa.`
            }
          ];

      let userReviews = getSavedUserReviews();
      let startIdx = 0;
      let isExpandedAll = false;

      const buildVisibleReviews = () => {
        const moderationMap = readLocalJson('ngheNhanViet.reviewModeration', {});
        const repliesMap = readLocalJson('ngheNhanViet.artisanReviewReplies', {});

        const taggedUser = userReviews.map((r, i) => ({
          ...r,
          replyKey: `up-${product.id}-${i}`,
          replyText: repliesMap[`up-${product.id}-${i}`] || ''
        }));

        const taggedDefault = defaultReviews.map((r, i) => ({
          ...r,
          replyKey: `dp-${product.id}-${i}`,
          replyText: repliesMap[`dp-${product.id}-${i}`] || ''
        }));

        return [...taggedUser, ...taggedDefault].filter(rev => {
          const mod = moderationMap[rev.replyKey];
          return !(mod && (mod.deleted || mod.hidden));
        });
      };

      let reviewsList = buildVisibleReviews();

      const baseScoreText = String(product.rating || (relatedExp && relatedExp.rating) || '9,7');
      const ratingLabel = product.reviewLabel || (relatedExp && relatedExp.reviewLabel) || 'Xuất sắc';
      const baseCount = Number(product.reviewCount || (relatedExp && relatedExp.reviewCount) || 128);

      const formatScore = val => {
        if (val === undefined || val === null || val === '') return '';
        const num = Number(String(val).replace(',', '.'));
        if (Number.isNaN(num)) return String(val);
        return Number.isInteger(num) ? String(num) : num.toFixed(1).replace('.', ',');
      };

      const renderReviewCards = () => {
        if (!reviewsList.length) {
          return `<p class="product-section-sub">Hiện chưa có đánh giá nào hiển thị cho sản phẩm này.</p>`;
        }

        const visible = [];
        if (isExpandedAll) {
          visible.push(...reviewsList);
        } else {
          const total = Math.min(3, reviewsList.length);
          for (let i = 0; i < total; i += 1) {
            visible.push(reviewsList[(startIdx + i) % reviewsList.length]);
          }
        }

        return visible.map(rev => {
          const initial = String(rev.name || 'K').trim().charAt(0).toUpperCase();
          const scoreBadge = rev.score
            ? `<span class="review-item-score">${esc(formatScore(rev.score))}</span>`
            : '';

          return `
            <article class="review-card">
              <div class="review-user">
                <div class="review-user-left">
                  <span class="review-avatar" aria-hidden="true">${esc(initial)}</span>
                  <div class="review-user-meta">
                    <strong>${esc(rev.name)}</strong>
                  </div>
                </div>
                ${scoreBadge}
              </div>
              <p class="review-quote">“${esc(rev.comment)}”</p>
              ${
                rev.replyText
                  ? `
                    <div class="review-artisan-reply">
                      <strong>Phản hồi từ nghệ nhân ${esc(personText)}</strong>
                      <span>${esc(rev.replyText)}</span>
                    </div>
                  `
                  : ''
              }
            </article>
          `;
        }).join('');
      };

      const updateReviewsUI = () => {
        reviewsList = buildVisibleReviews();
        const totalCount = baseCount + userReviews.length;
        reviewsSection.innerHTML = `
          <h2 class="reviews-section-title">Đánh giá sản phẩm</h2>
          <div class="reviews-summary-bar">
            <span class="reviews-score-badge">${esc(baseScoreText)}</span>
            <span class="reviews-summary-text">
              ${esc(ratingLabel)} · <span class="reviews-summary-count">${esc(totalCount)} đánh giá</span>
            </span>
            <button class="reviews-read-all" type="button">
              ${isExpandedAll ? 'Thu gọn đánh giá' : `Đọc tất cả đánh giá (${reviewsList.length})`}
            </button>
          </div>
          <div class="reviews-carousel-wrap">
            <div class="reviews-grid ${isExpandedAll ? 'is-expanded' : ''}" id="reviews-grid-list">
              ${renderReviewCards()}
            </div>
            ${
              !isExpandedAll && reviewsList.length > 3
                ? `
                  <button
                    class="reviews-next-btn"
                    id="reviews-next-btn"
                    type="button"
                    aria-label="Xem đánh giá tiếp theo"
                  >
                    ›
                  </button>
                `
                : ''
            }
          </div>
          <div class="reviews-bottom-actions">
            <button
              class="review-write-btn"
              id="open-review-modal"
              type="button"
            >
              Viết đánh giá của bạn
            </button>
          </div>
        `;

        const nextReviewBtn = reviewsSection.querySelector('#reviews-next-btn');
        const readAllBtn = reviewsSection.querySelector('.reviews-read-all');
        const gridListEl = reviewsSection.querySelector('#reviews-grid-list');
        const openModalBtn = reviewsSection.querySelector('#open-review-modal');

        if (nextReviewBtn) {
          nextReviewBtn.addEventListener('click', () => {
            if (!gridListEl || !reviewsList.length) return;
            startIdx = (startIdx + 1) % reviewsList.length;
            gridListEl.innerHTML = renderReviewCards();
          });
        }
        if (readAllBtn) {
          readAllBtn.addEventListener('click', () => {
            isExpandedAll = !isExpandedAll;
            updateReviewsUI();
          });
        }
        if (openModalBtn) openModalBtn.addEventListener('click', openReviewModal);
      };

      const reviewModal = document.getElementById('review-modal');
      const reviewForm = document.getElementById('review-form');
      const reviewProductName = document.getElementById('review-experience-name');

      if (reviewProductName) {
        reviewProductName.textContent = product.shortName || product.name;
      }

      function openReviewModal() {
        if (!reviewModal) return;
        reviewModal.hidden = false;
        document.body.classList.add('modal-open');
        requestAnimationFrame(() => {
          reviewForm?.querySelector('input[name="reviewerName"]')?.focus();
        });
      }

      function closeReviewModal() {
        if (!reviewModal) return;
        reviewModal.hidden = true;
        document.body.classList.remove('modal-open');
      }

      if (reviewModal && !reviewModal.dataset.bound) {
        reviewModal.dataset.bound = '1';

        reviewModal.querySelectorAll('[data-review-close]').forEach(btn => {
          btn.addEventListener('click', closeReviewModal);
        });

        document.addEventListener('keydown', event => {
          if (event.key === 'Escape' && !reviewModal.hidden) {
            closeReviewModal();
          }
        });

        reviewForm?.addEventListener('submit', event => {
          event.preventDefault();
          if (!reviewForm.checkValidity()) {
            reviewForm.reportValidity();
            return;
          }

          const formData = new FormData(reviewForm);
          const name = String(formData.get('reviewerName') || '').trim();
          const scoreRaw = String(formData.get('reviewerScore') || '10').trim();
          const comment = String(formData.get('reviewerComment') || '').trim();

          if (!name || !comment) return;

          userReviews.unshift({
            name,
            score: scoreRaw,
            comment
          });
          saveUserReviews(userReviews);
          startIdx = 0;

          reviewForm.reset();
          closeReviewModal();
          updateReviewsUI();
        });
      }

      updateReviewsUI();
    }

    // 7. KHỐI "KHÁM PHÁ SẢN PHẨM THỦ CÔNG KHÁC"
    const relatedSection = document.getElementById('product-related-section');
    if (relatedSection && Array.isArray(data.products)) {
      const others = data.products.filter(item => Number(item.id) !== Number(product.id));
      const startPos = (Number(product.id) - 1) % Math.max(1, others.length);
      const picks = [];
      for (let i = 0; i < Math.min(3, others.length); i += 1) {
        picks.push(others[(startPos + i) % others.length]);
      }

      relatedSection.innerHTML = `
        <div class="product-section-head">
          <div>
            <p class="product-section-kicker">Bộ sưu tập làng nghề</p>
            <h2 class="product-section-title">Khám phá sản phẩm thủ công khác</h2>
          </div>
        </div>
        <div class="related-products-grid">
          ${picks.map(item => `
            <article class="related-product-card">
              <a class="related-product-thumb" href="${url('san-pham', item.id)}">
                <img src="${esc(item.image)}" alt="${esc(item.name)}" loading="lazy">
              </a>
              <div class="related-product-body">
                <p class="related-product-kicker">${esc(item.craft)} · ${esc(item.place)}</p>
                <h3><a href="${url('san-pham', item.id)}">${esc(item.shortName || item.name)}</a></h3>
                <p class="related-product-price">${esc(item.price || 'Liên hệ nghệ nhân')}</p>
              </div>
            </article>
          `).join('')}
        </div>
      `;
    }

    installImageFallback(document.querySelector('main'), product.image);
  }

  /* =====================================================
     CHI TIẾT CÂU CHUYỆN (BỐ CỤC 2 CỘT)
  ===================================================== */
  function renderStoryDetail() {
    const story = findById('stories', requestedId());
    if (!story) return pageMissing('câu chuyện', './cau-chuyen-van-hoa.html');

    setPageIdentity(story.shortTitle, story.title);

    const root = document.querySelector('.story-article');
    if (!root) return;

    const artist = story.artistId ? findById('artists', story.artistId) : null;
    const product = story.artistId
      ? (Array.isArray(data.products)
          ? data.products.find(item => Number(item.artistId) === Number(story.artistId))
          : null)
      : null;

    const sections = Array.isArray(story.sections) ? story.sections : [];
    const image1 = story.image;
    const image2 = story.inlineImage || (product ? product.image : story.image);

    let content1HTML = '';
    let content2HTML = '';
    let content3HTML = '';

    if (sections.length >= 3) {
      content1HTML = `
        <div class="story-content-block">
          <p class="article-lead">${esc(story.lead)}</p>
          <p>${esc(story.opening)}</p>
          <h3>${esc(sections[0].title)}</h3>
          <p>${esc(sections[0].text)}</p>
        </div>
      `;

      content2HTML = `
        <div class="story-content-block">
          <h3>${esc(sections[1].title)}</h3>
          <p>${esc(sections[1].text)}</p>
        </div>
      `;

      content3HTML = `
        <div class="story-content-block">
          ${sections.slice(2).map(s => `
            <h3>${esc(s.title)}</h3>
            <p>${esc(s.text)}</p>
          `).join('')}
        </div>
      `;
    } else {
      content1HTML = `
        <div class="story-content-block">
          <p class="article-lead">${esc(story.lead)}</p>
          <p>${esc(story.opening)}</p>
        </div>
      `;

      content2HTML = sections[0]
        ? `
          <div class="story-content-block">
            <h3>${esc(sections[0].title)}</h3>
            <p>${esc(sections[0].text)}</p>
          </div>
        `
        : '';

      content3HTML = sections[1]
        ? `
          <div class="story-content-block">
            <h3>${esc(sections[1].title)}</h3>
            <p>${esc(sections[1].text)}</p>
          </div>
        `
        : '';
    }

    const sourcesHTML = Array.isArray(story.sources) && story.sources.length
      ? `
        <div class="story-sources">
          <h3>Nguồn tham khảo</h3>
          <ul class="story-source-list">
            ${story.sources.map(src => `
              <li>
                <a href="${esc(src.url)}" target="_blank" rel="noopener noreferrer">
                  ${esc(src.title)}
                </a>
                <span class="story-source-publisher">${esc(src.publisher)}</span>
              </li>
            `).join('')}
          </ul>
        </div>
      `
      : '';

    root.innerHTML = `
      <header class="article-header">
        <p class="card-kicker">${esc(story.category)}</p>
        <h1 class="article-title">${esc(story.title)}</h1>
        <div class="article-meta">
          <span class="article-meta-dot" aria-hidden="true"></span>
          <span>${artist ? `Nghệ nhân ${esc(artist.name)} · ${esc(artist.place)}` : esc(story.category)}</span>
        </div>
      </header>

      <div class="article-body">
        ${content1HTML}

        <figure class="article-figure">
          <img src="${esc(image1)}" alt="Hình minh họa 1: ${esc(story.title)}" loading="eager">
          <figcaption>${artist ? `Hình ảnh gắn với câu chuyện nghề của nghệ nhân ${esc(artist.name)}.` : `Hình ảnh minh họa câu chuyện ${esc(story.shortTitle)}.`}</figcaption>
        </figure>

        ${content2HTML}

        <figure class="article-figure">
          <img src="${esc(image2)}" alt="Hình minh họa 2: ${esc(story.title)}" loading="lazy">
          <figcaption>${product ? `Sản phẩm thủ công tiêu biểu: ${esc(product.name)}.` : `Không gian thực hành và gìn giữ nghề truyền thống.`}</figcaption>
        </figure>

        ${content3HTML}

        ${story.quote ? `<blockquote class="pull-quote">“${esc(story.quote)}”</blockquote>` : ''}

        ${artist ? `
          <aside class="story-related" aria-label="Thông tin liên quan">
            <div>
              <p class="related-label">Khám phá thêm</p>
              <h3>Nhân vật trong câu chuyện</h3>
              <p>Nghệ nhân: <strong>${esc(artist.name)}</strong> · Nghề: ${esc(artist.craft.toLowerCase())}.</p>
            </div>
            <a class="card-link" href="${url('nghe-nhan', artist.id)}">
              Xem hồ sơ nghệ nhân <span aria-hidden="true">↗</span>
            </a>
          </aside>
        ` : ''}

        ${sourcesHTML}

        <p class="back-link">
          <a href="./cau-chuyen-van-hoa.html">← Quay lại danh sách câu chuyện</a>
        </p>
      </div>
    `;

    const moreContainer = document.getElementById('story-detail-more');
    if (moreContainer && Array.isArray(data.stories)) {
      const otherStories = data.stories.filter(item => item.id !== story.id);
      moreContainer.innerHTML = otherStories.map(s => {
        const storyLink = url('cau-chuyen', s.id);
        return `
          <article class="story-more-item reveal is-visible">
            <a class="story-more-thumb" href="${esc(storyLink)}">
              <img
                src="${esc(s.image)}"
                alt="${esc(s.title)}"
                loading="lazy"
              >
            </a>
            <div class="story-more-body">
              <p class="story-kicker">${esc(s.category)}</p>
              <h3 class="story-more-title">
                <a href="${esc(storyLink)}">${esc(s.title)}</a>
              </h3>
            </div>
          </article>
        `;
      }).join('');
    }

    installImageFallback(document.querySelector('main'), story.image);
  }

  /* =====================================================
     DANH SÁCH TRẢI NGHIỆM + TÌM KIẾM / LỌC 3 MIỀN / SẮP XẾP
     + TƯƠNG TÁC 2 CHIỀU VỚI BẢN ĐỒ VIỆT NAM 8 MỐC
  ===================================================== */
  function renderExperiences() {
    const grid = document.getElementById('experience-grid');
    if (!grid) return;

    const readLocalJson = (key, fallback) => {
      try {
        const parsed = JSON.parse(localStorage.getItem(key) || 'null');
        return parsed ?? fallback;
      } catch (err) {
        return fallback;
      }
    };

    const workshopSettings = readLocalJson('ngheNhanViet.artisanWorkshopSettings', {});
    const expOverrides = readLocalJson('ngheNhanViet.artisanExperienceOverrides', {});

    const experiences = (Array.isArray(data.experiences) ? data.experiences : []).map(item =>
      expOverrides[item.id] ? { ...item, ...expOverrides[item.id] } : item
    );

    const REGION_MAP = {
      bac: ['ha giang', 'ha noi', 'bac ninh'],
      trung: ['hue', 'da nang', 'khanh hoa'],
      nam: ['an giang', 'vinh long']
    };

    const getRegionKey = prov => {
      const p = normalize(prov);
      if (REGION_MAP.bac.includes(p)) return 'bac';
      if (REGION_MAP.trung.includes(p)) return 'trung';
      if (REGION_MAP.nam.includes(p)) return 'nam';
      return 'other';
    };

    const parseMinPrice = priceStr => {
      const txt = normalize(priceStr || '');
      if (!txt || txt.includes('mien phi')) return 0;
      const m = txt.match(/(\d[\d\.]*)/);
      if (!m) return 9999999;
      return Number(m[1].replace(/\./g, '')) || 9999999;
    };

    const parseRatingNum = r => {
      const num = Number(String(r || '0').replace(',', '.'));
      return Number.isNaN(num) ? 0 : num;
    };

    const renderCards = list => {
      grid.innerHTML = list.map(experience => {
        const artist = experience.artistId
          ? findById('artists', experience.artistId)
          : null;
        const guide = artist ? artist.name : 'Nghệ nhân làng nghề';
        const provinceName = experience.province || (artist && artist.province) || '';
        const regionKey = getRegionKey(provinceName);
        const ws = artist ? workshopSettings[artist.id] : null;
        const openStatus = (ws && ws.openStatus) || 'Đang mở cửa đón khách';
        const isPaused = String(openStatus).includes('Tạm ngưng');
        const priceText = experience.price || 'Liên hệ đặt lịch';
        const ratingText = experience.rating || '9,7';
        const reviewCount = experience.reviewCount || 120;

        return `
          <article
            class="content-card experience-card reveal is-visible"
            data-province="${esc(provinceName)}"
            data-region="${esc(regionKey)}"
            data-place="${esc(experience.place)}"
            data-search="${esc(normalize(`${experience.title} ${experience.place} ${provinceName} ${guide} ${experience.summary}`))}"
          >
            <a class="content-card-image" href="${url('trai-nghiem', experience.id)}">
              <img src="${esc(experience.image)}" alt="Hình minh họa: ${esc(experience.title)}" loading="lazy">
            </a>
            <div class="content-card-body">
              <div class="exp-card-top-meta">
                <p class="card-kicker">${esc(experience.place)} · ${esc(experience.duration)}</p>
                <span class="exp-rating-pill" title="${esc(reviewCount)} lượt đánh giá">★ ${esc(ratingText)}</span>
              </div>
              <h2><a href="${url('trai-nghiem', experience.id)}">${esc(experience.title)}</a></h2>
              <p><strong>Nghệ nhân hướng dẫn:</strong> ${esc(guide)}<br>${esc(experience.summary)}</p>
              <div class="exp-card-footer-meta">
                <span class="exp-price-tag">${esc(priceText)}</span>
                <span class="exp-status-pill ${isPaused ? 'is-paused' : ''}">${esc(openStatus)}</span>
              </div>
              <a class="card-link" href="${url('trai-nghiem', experience.id)}">Xem chi tiết <span aria-hidden="true">↗</span></a>
            </div>
          </article>`;
      }).join('');

      installImageFallback(grid);
      bindCardHoverToMap();
    };

    // Tự động dự phòng tên ảnh bản đồ
    const mapImg = document.getElementById('vietnam-map-img');
    if (mapImg) {
      mapImg.addEventListener('error', () => {
        if (!mapImg.dataset.triedOriginalName) {
          mapImg.dataset.triedOriginalName = '1';
          mapImg.src = '../images/Thiết kế chưa cgó tên.png';
        }
      });
    }

    const pins = Array.from(document.querySelectorAll('.map-pin[data-province]'));
    const provinceChips = Array.from(document.querySelectorAll('.map-province-chip[data-province-chip]'));
    const regionBtns = Array.from(document.querySelectorAll('.region-tab-btn[data-region]'));
    const searchInput = document.getElementById('experience-search');
    const sortSelect = document.getElementById('experience-sort');
    const statusEl = document.getElementById('experience-filter-status');
    const resetBtn = document.getElementById('experience-reset-map');
    const emptyEl = document.getElementById('experience-empty');

    let selectedProvince = '';
    let selectedRegion = 'all';
    let searchQuery = '';
    let sortMode = 'default';

    function bindCardHoverToMap() {
      grid.querySelectorAll('.experience-card').forEach(cardEl => {
        const prov = normalize(cardEl.dataset.province || '');
        cardEl.addEventListener('mouseenter', () => {
          pins.forEach(pin => {
            pin.classList.toggle('is-hovered', normalize(pin.dataset.province) === prov);
          });
        });
        cardEl.addEventListener('mouseleave', () => {
          pins.forEach(pin => pin.classList.remove('is-hovered'));
        });
      });
    }

    function applyAllFilters() {
      const normProv = normalize(selectedProvince);
      const normQuery = normalize(searchQuery);

      // Lọc danh sách
      let filtered = experiences.filter(exp => {
        const artist = exp.artistId ? findById('artists', exp.artistId) : null;
        const prov = exp.province || (artist && artist.province) || '';
        const normItemProv = normalize(prov);
        const normPlace = normalize(exp.place || '');
        const region = getRegionKey(prov);

        if (normProv && normItemProv !== normProv && !normPlace.includes(normProv)) {
          return false;
        }
        if (selectedRegion !== 'all' && region !== selectedRegion) {
          return false;
        }
        if (normQuery) {
          const hay = normalize(`${exp.title} ${exp.place} ${prov} ${artist ? artist.name : ''} ${exp.summary} ${exp.price || ''}`);
          if (!hay.includes(normQuery)) return false;
        }
        return true;
      });

      // Sắp xếp
      if (sortMode === 'rating-desc') {
        filtered = [...filtered].sort((a, b) => parseRatingNum(b.rating) - parseRatingNum(a.rating));
      } else if (sortMode === 'price-asc') {
        filtered = [...filtered].sort((a, b) => parseMinPrice(a.price) - parseMinPrice(b.price));
      }

      renderCards(filtered);

      // Đồng bộ ghim bản đồ & chip địa phương
      pins.forEach(pin => {
        const pinProv = normalize(pin.dataset.province);
        const pinRegion = getRegionKey(pin.dataset.province);
        const isActive = Boolean(normProv) && pinProv === normProv;
        const isDimmed =
          (Boolean(normProv) && !isActive) ||
          (!normProv && selectedRegion !== 'all' && pinRegion !== selectedRegion);
        pin.classList.toggle('is-active', isActive);
        pin.classList.toggle('is-dimmed', isDimmed);
        pin.setAttribute('aria-pressed', String(isActive));
      });

      provinceChips.forEach(chip => {
        const isActive = Boolean(normProv) && normalize(chip.dataset.provinceChip) === normProv;
        chip.classList.toggle('is-active', isActive);
      });

      regionBtns.forEach(btn => {
        btn.classList.toggle('is-active', btn.dataset.region === selectedRegion);
      });

      const regionLabels = {
        all: 'Tất cả địa điểm',
        bac: 'Miền Bắc',
        trung: 'Miền Trung',
        nam: 'Miền Nam'
      };

      const scopeText = selectedProvince || regionLabels[selectedRegion] || 'Tất cả địa điểm';
      if (statusEl) {
        statusEl.innerHTML = `Đang hiển thị: <strong>${esc(scopeText)} (${filtered.length} trải nghiệm)</strong>`;
      }

      const hasFilter = Boolean(selectedProvince || selectedRegion !== 'all' || normQuery);
      if (resetBtn) {
        resetBtn.textContent = `Xem tất cả (${experiences.length})`;
        resetBtn.hidden = !hasFilter;
      }

      if (emptyEl) {
        emptyEl.hidden = filtered.length > 0;
      }

      grid.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function toggleProvince(prov) {
      if (normalize(selectedProvince) === normalize(prov)) {
        selectedProvince = '';
      } else {
        selectedProvince = prov;
        selectedRegion = 'all';
      }
      applyAllFilters();
    }

    pins.forEach(pin => {
      pin.addEventListener('click', () => toggleProvince(pin.dataset.province || ''));
    });

    provinceChips.forEach(chip => {
      chip.addEventListener('click', () => toggleProvince(chip.dataset.provinceChip || ''));
    });

    regionBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        selectedRegion = btn.dataset.region || 'all';
        selectedProvince = '';
        applyAllFilters();
      });
    });

    searchInput?.addEventListener('input', () => {
      searchQuery = searchInput.value || '';
      applyAllFilters();
    });

    sortSelect?.addEventListener('change', () => {
      sortMode = sortSelect.value || 'default';
      applyAllFilters();
    });

    resetBtn?.addEventListener('click', () => {
      selectedProvince = '';
      selectedRegion = 'all';
      searchQuery = '';
      sortMode = 'default';
      if (searchInput) searchInput.value = '';
      if (sortSelect) sortSelect.value = 'default';
      applyAllFilters();
    });

    applyAllFilters();
  }

  /* =====================================================
     CHI TIẾT TRẢI NGHIỆM (ĐỒNG BỘ TOI.HTML + LỊCH TRÌNH & CHUẨN BỊ
     + PHẢN HỒI NGHỆ NHÂN + CHIA SẺ + TRẢI NGHIỆM KHÁC)
  ===================================================== */
  function renderExperienceDetail() {
    const readLocalJson = (key, fallback) => {
      try {
        const parsed = JSON.parse(localStorage.getItem(key) || 'null');
        return parsed ?? fallback;
      } catch (err) {
        return fallback;
      }
    };

    const experience = findById('experiences', requestedId());

    if (!experience) {
      return pageMissing('trải nghiệm', './trai-nghiem.html');
    }

    // Đồng bộ chỉnh sửa từ bảng điều khiển Nghệ nhân (toi.html)
    const expOverrides = readLocalJson('ngheNhanViet.artisanExperienceOverrides', {});
    const workshopSettings = readLocalJson('ngheNhanViet.artisanWorkshopSettings', {});
    if (expOverrides[experience.id]) {
      Object.assign(experience, expOverrides[experience.id]);
    }

    setPageIdentity(experience.shortTitle, experience.title);

    const cover = document.getElementById('experience-cover');
    const content = document.getElementById('experience-info');
    const tripPanel = document.getElementById('experience-trip-panel');
    const map = document.getElementById('experience-map');
    const mapLink = document.getElementById('experience-map-link');
    const heroDescription = document.querySelector('.page-hero p:not(.eyebrow)');
    const detailsSection = document.getElementById('experience-details-section');
    const reviewsSection = document.getElementById('experience-reviews-section');
    const nearbySection = document.getElementById('experience-nearby-section');
    const relatedSection = document.getElementById('experience-related-section');

    const artist = experience.artistId
      ? findById('artists', experience.artistId)
      : null;

    const product = artist
      ? (Array.isArray(data.products)
          ? data.products.find(p => Number(p.artistId) === Number(artist.id))
          : null)
      : null;

    const guide = artist ? artist.name : 'Chưa cập nhật';
    const ws = artist && workshopSettings[artist.id]
      ? workshopSettings[artist.id]
      : {
          openStatus: 'Đang mở cửa đón khách',
          openHours: '08:00 – 17:00 (Thứ 2 – Chủ nhật)',
          maxGuests: 'Tối đa 15 – 20 khách / lượt'
        };
    const isPaused = String(ws.openStatus || '').includes('Tạm ngưng');

    // Gọn dòng mô tả tiêu đề để tránh lặp ý với đoạn intro bên dưới
    if (heroDescription) {
      heroDescription.textContent = `${experience.place} · ${experience.duration} · Đánh giá ${experience.rating || '9,7'}/10`;
    }

    if (cover) {
      cover.src = experience.image;
      cover.alt = `Hình minh họa: ${experience.title}`;
    }

    const baseExp =
      (Array.isArray(data.experiences)
        ? data.experiences.find(
            item =>
              Number(item.artistId) === Number(experience.artistId) &&
              Array.isArray(item.reviews) &&
              item.nearby
          )
        : null) || data.experiences[0];

    // 1. TẦNG 1 BÊN PHẢI: NỘI DUNG LIỀN MẠCH
    if (content) {
      content.innerHTML = `
        <p class="experience-intro">${esc(experience.intro)}</p>
        <h3>Bạn sẽ trải nghiệm gì?</h3>
        <ul class="check-list">
          ${experience.activities.map(item => `<li>${esc(item)}</li>`).join('')}
        </ul>
      `;
    }

    // 2. TẦNG 2 BÊN TRÁI: KHUNG THÔNG TIN CHUYẾN ĐI (ĐỒNG BỘ TRẠNG THÁI XƯỞNG) + 3 NÚT
    const actionsHTML = `
      <div class="experience-actions">
        <button class="button button-dark" type="button" id="show-booking">
          Đăng ký trải nghiệm <span aria-hidden="true">↗</span>
        </button>
        <button class="button experience-favorite-button" type="button" id="favorite-experience" aria-pressed="false">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path
              d="M12 20.4 4.2 13 A5.3 5.3 0 0 1 11.7 5.5 L12 5.8 l.3-.3 A5.3 5.3 0 0 1 19.8 13 L12 20.4Z"
              fill="none"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
              stroke-linejoin="round"
            ></path>
          </svg>
          <span>Yêu thích</span>
        </button>
        <button class="experience-share-btn" type="button" id="experience-share-btn" title="Sao chép liên kết chuyến đi">
          Chia sẻ
        </button>
      </div>
      <p class="experience-notice" id="experience-notice" hidden></p>
    `;

    if (tripPanel) {
      tripPanel.innerHTML = `
        <div class="trip-panel-card">
          <div class="trip-panel-head">
            <p class="trip-kicker">Thông tin chuyến đi</p>
            <span class="trip-status-pill ${isPaused ? 'is-paused' : ''}">${esc(ws.openStatus)}</span>
          </div>
          <h2>Trải nghiệm làng nghề</h2>
          <dl class="trip-facts">
            <div>
              <dt>Địa điểm</dt>
              <dd>${esc(experience.place)}</dd>
            </div>
            <div>
              <dt>Thời lượng</dt>
              <dd>${esc(experience.duration)} · Mở cửa ${esc(ws.openHours)}</dd>
            </div>
            <div>
              <dt>Giá trải nghiệm</dt>
              <dd class="trip-price-dd">${esc(experience.price || 'Miễn phí tham quan · Liên hệ đặt lịch')}</dd>
            </div>
            <div>
              <dt>Nghệ nhân</dt>
              <dd>${esc(guide)}</dd>
            </div>
          </dl>
          <div class="trip-links-row">
            ${
              artist
                ? `<a class="trip-artist-link" href="${url('nghe-nhan', artist.id)}">Xem hồ sơ nghệ nhân <span aria-hidden="true">↗</span></a>`
                : ''
            }
            ${
              product
                ? `<a class="trip-artist-link" href="${url('san-pham', product.id)}">Xem sản phẩm tiêu biểu <span aria-hidden="true">↗</span></a>`
                : ''
            }
          </div>
        </div>
        ${actionsHTML}
      `;

      // Nút Chia sẻ chuyến đi
      const shareBtn = tripPanel.querySelector('#experience-share-btn');
      if (shareBtn) {
        shareBtn.addEventListener('click', async () => {
          const shareUrl = window.location.href;
          try {
            await navigator.clipboard.writeText(shareUrl);
          } catch (err) {
            const temp = document.createElement('input');
            temp.value = shareUrl;
            document.body.appendChild(temp);
            temp.select();
            document.execCommand('copy');
            temp.remove();
          }
          shareBtn.textContent = '✓ Đã sao chép';
          shareBtn.classList.add('is-copied');
          setTimeout(() => {
            shareBtn.textContent = 'Chia sẻ';
            shareBtn.classList.remove('is-copied');
          }, 2400);
        });
      }
    }

    if (map && experience.mapQuery) {
      map.title = `Bản đồ khu vực tham khảo: ${experience.place}`;
      map.src = `https://www.google.com/maps?q=${encodeURIComponent(experience.mapQuery)}&output=embed`;
    }

    if (mapLink && experience.mapQuery) {
      mapLink.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(experience.mapQuery)}`;
    }

    // 2.5. TẦNG 2.5: LỊCH TRÌNH DỰ KIẾN + BAO GỒM & LƯU Ý CHUẨN BỊ (ĐỌC TỪ CONTENT-DATA.JS)
    if (detailsSection) {
      const itinerary = Array.isArray(experience.itinerary) ? experience.itinerary : [];
      const includes = Array.isArray(experience.includes) ? experience.includes : [];
      const bestTime = experience.bestTime || 'Phù hợp tham quan quanh năm vào khung giờ hành chính.';

      detailsSection.innerHTML = `
        ${
          itinerary.length
            ? `
              <p class="exp-section-kicker">Trải nghiệm thực tế</p>
              <h2 class="exp-section-title">Lịch trình dự kiến tại xưởng</h2>
              <ol class="exp-itinerary-grid">
                ${itinerary.map(([stepTitle, stepDesc], idx) => `
                  <li class="exp-itinerary-card">
                    <span class="exp-itinerary-num">${String(idx + 1).padStart(2, '0')}</span>
                    <h3>${esc(stepTitle)}</h3>
                    <p>${esc(stepDesc)}</p>
                  </li>
                `).join('')}
              </ol>
            `
            : ''
        }

        <div class="exp-prep-grid">
          <div class="exp-prep-card">
            <h3>Chi phí bao gồm &amp; dịch vụ</h3>
            <ul class="exp-prep-list">
              ${(includes.length ? includes : [
                'Hướng dẫn trực tiếp của nghệ nhân và tham quan không gian làm nghề.',
                'Nguyên liệu thực hành cơ bản theo từng chương trình trải nghiệm.'
              ]).map(item => `<li>${esc(item)}</li>`).join('')}
            </ul>
          </div>

          <div class="exp-prep-card">
            <h3>Thời điểm lý tưởng &amp; lưu ý chuẩn bị</h3>
            <ul class="exp-prep-list">
              <li><strong>Thời điểm đẹp nhất:</strong> ${esc(bestTime)}</li>
              <li><strong>Quy mô đón đoàn:</strong> ${esc(ws.maxGuests || 'Tối đa 15 – 20 khách / lượt')}.</li>
              <li><strong>Trang phục:</strong> Nên mặc đồ gọn gàng, thoải mái để thuận tiện thực hành thủ công.</li>
              <li><strong>Đổi / hủy lịch:</strong> Miễn phí thay đổi ngày hẹn khi báo trước cho xưởng nghệ nhân.</li>
            </ul>
          </div>
        </div>
      `;
    }

    // 3. TẦNG 3: PHẦN ĐÁNH GIÁ CỦA DU KHÁCH (ĐỒNG BỘ PHẢN HỒI NGHỆ NHÂN & KIỂM DUYỆT ADMIN)
    if (reviewsSection) {
      const REVIEW_STORAGE_KEY = `ngheNhanViet.reviews.exp.${experience.id}`;

      const getSavedUserReviews = () => {
        const parsed = readLocalJson(REVIEW_STORAGE_KEY, []);
        return Array.isArray(parsed) ? parsed : [];
      };

      const saveUserReviews = list => {
        try {
          localStorage.setItem(REVIEW_STORAGE_KEY, JSON.stringify(list));
        } catch (err) {
          console.warn('Không lưu được đánh giá:', err);
        }
      };

      const defaultReviews = Array.isArray(experience.reviews) && experience.reviews.length
        ? experience.reviews
        : (baseExp && Array.isArray(baseExp.reviews) ? baseExp.reviews : []);

      let userReviews = getSavedUserReviews();
      let startIdx = 0;
      let isExpandedAll = false;

      const buildVisibleReviews = () => {
        const moderationMap = readLocalJson('ngheNhanViet.reviewModeration', {});
        const repliesMap = readLocalJson('ngheNhanViet.artisanReviewReplies', {});

        const taggedUser = userReviews.map((r, i) => ({
          ...r,
          replyKey: `ue-${experience.id}-${i}`,
          replyText: repliesMap[`ue-${experience.id}-${i}`] || ''
        }));

        const taggedDefault = defaultReviews.map((r, i) => ({
          ...r,
          replyKey: `de-${experience.id}-${i}`,
          replyText: repliesMap[`de-${experience.id}-${i}`] || ''
        }));

        return [...taggedUser, ...taggedDefault].filter(rev => {
          const mod = moderationMap[rev.replyKey];
          return !(mod && (mod.deleted || mod.hidden));
        });
      };

      let reviewsList = buildVisibleReviews();

      const baseScoreText = String(experience.rating || (baseExp && baseExp.rating) || '9,7');
      const ratingLabel = experience.reviewLabel || (baseExp && baseExp.reviewLabel) || 'Xuất sắc';
      const baseCount = Number(experience.reviewCount || (baseExp && baseExp.reviewCount) || 161);

      const formatScore = val => {
        if (val === undefined || val === null || val === '') return '';
        const num = Number(String(val).replace(',', '.'));
        if (Number.isNaN(num)) return String(val);
        return Number.isInteger(num) ? String(num) : num.toFixed(1).replace('.', ',');
      };

      const renderReviewCards = () => {
        if (!reviewsList.length) {
          return `<p class="experience-intro">Hiện chưa có đánh giá nào hiển thị cho trải nghiệm này.</p>`;
        }
        const visible = [];
        if (isExpandedAll) {
          visible.push(...reviewsList);
        } else {
          const total = Math.min(3, reviewsList.length);
          for (let i = 0; i < total; i += 1) {
            visible.push(reviewsList[(startIdx + i) % reviewsList.length]);
          }
        }

        return visible.map(rev => {
          const initial = String(rev.name || 'K').trim().charAt(0).toUpperCase();
          const scoreBadge = rev.score
            ? `<span class="review-item-score">${esc(formatScore(rev.score))}</span>`
            : '';

          return `
            <article class="review-card">
              <div class="review-user">
                <div class="review-user-left">
                  <span class="review-avatar" aria-hidden="true">${esc(initial)}</span>
                  <div class="review-user-meta">
                    <strong>${esc(rev.name)}</strong>
                  </div>
                </div>
                ${scoreBadge}
              </div>
              <p class="review-quote">“${esc(rev.comment)}”</p>
              ${
                rev.replyText
                  ? `
                    <div class="review-artisan-reply">
                      <strong>Phản hồi từ nghệ nhân ${esc(guide)}</strong>
                      <span>${esc(rev.replyText)}</span>
                    </div>
                  `
                  : ''
              }
            </article>
          `;
        }).join('');
      };

      const updateReviewsUI = () => {
        reviewsList = buildVisibleReviews();
        const totalCount = baseCount + userReviews.length;
        reviewsSection.innerHTML = `
          <h2 class="reviews-section-title">Đánh giá của du khách</h2>
          <div class="reviews-summary-bar">
            <span class="reviews-score-badge">${esc(baseScoreText)}</span>
            <span class="reviews-summary-text">
              ${esc(ratingLabel)} · <span class="reviews-summary-count">${esc(totalCount)} đánh giá</span>
            </span>
            <button class="reviews-read-all" type="button">
              ${isExpandedAll ? 'Thu gọn đánh giá' : `Đọc tất cả đánh giá (${reviewsList.length})`}
            </button>
          </div>
          <div class="reviews-carousel-wrap">
            <div class="reviews-grid ${isExpandedAll ? 'is-expanded' : ''}" id="reviews-grid-list">
              ${renderReviewCards()}
            </div>
            ${
              !isExpandedAll && reviewsList.length > 3
                ? `
                  <button
                    class="reviews-next-btn"
                    id="reviews-next-btn"
                    type="button"
                    aria-label="Xem đánh giá tiếp theo"
                  >
                    ›
                  </button>
                `
                : ''
            }
          </div>
          <div class="reviews-bottom-actions">
            <button
              class="review-write-btn"
              id="open-review-modal"
              type="button"
            >
              Viết đánh giá của bạn
            </button>
          </div>
        `;

        const nextReviewBtn = reviewsSection.querySelector('#reviews-next-btn');
        const readAllBtn = reviewsSection.querySelector('.reviews-read-all');
        const gridListEl = reviewsSection.querySelector('#reviews-grid-list');
        const openModalBtn = reviewsSection.querySelector('#open-review-modal');

        if (nextReviewBtn) {
          nextReviewBtn.addEventListener('click', () => {
            if (!gridListEl || !reviewsList.length) return;
            startIdx = (startIdx + 1) % reviewsList.length;
            gridListEl.innerHTML = renderReviewCards();
          });
        }
        if (readAllBtn) {
          readAllBtn.addEventListener('click', () => {
            isExpandedAll = !isExpandedAll;
            updateReviewsUI();
          });
        }
        if (openModalBtn) openModalBtn.addEventListener('click', openReviewModal);
      };

      const reviewModal = document.getElementById('review-modal');
      const reviewForm = document.getElementById('review-form');
      const reviewExpName = document.getElementById('review-experience-name');

      if (reviewExpName) {
        reviewExpName.textContent = experience.title;
      }

      function openReviewModal() {
        if (!reviewModal) return;
        reviewModal.hidden = false;
        document.body.classList.add('modal-open');
        requestAnimationFrame(() => {
          reviewForm?.querySelector('input[name="reviewerName"]')?.focus();
        });
      }

      function closeReviewModal() {
        if (!reviewModal) return;
        reviewModal.hidden = true;
        document.body.classList.remove('modal-open');
      }

      if (reviewModal && !reviewModal.dataset.bound) {
        reviewModal.dataset.bound = '1';

        reviewModal.querySelectorAll('[data-review-close]').forEach(btn => {
          btn.addEventListener('click', closeReviewModal);
        });

        document.addEventListener('keydown', event => {
          if (event.key === 'Escape' && !reviewModal.hidden) {
            closeReviewModal();
          }
        });

        reviewForm?.addEventListener('submit', event => {
          event.preventDefault();
          if (!reviewForm.checkValidity()) {
            reviewForm.reportValidity();
            return;
          }

          const formData = new FormData(reviewForm);
          const name = String(formData.get('reviewerName') || '').trim();
          const scoreRaw = String(formData.get('reviewerScore') || '10').trim();
          const comment = String(formData.get('reviewerComment') || '').trim();

          if (!name || !comment) return;

          userReviews.unshift({
            name,
            score: scoreRaw,
            comment
          });
          saveUserReviews(userReviews);
          startIdx = 0;

          reviewForm.reset();
          closeReviewModal();
          updateReviewsUI();
        });
      }

      updateReviewsUI();
    }

    // 4. TẦNG 4: ĐỊA ĐIỂM XUNG QUANH LÀNG NGHỀ
    if (nearbySection) {
      const nearbyData = experience.nearby || (baseExp && baseExp.nearby) || {
        around: [],
        dining: [],
        topAttractions: [],
        scenic: [],
        transport: []
      };

      const renderPlaceItems = items =>
        (items || []).map(([placeName, dist]) => `
          <li>
            <span class="nearby-place-name">${esc(placeName)}</span>
            <span class="nearby-place-dist">${esc(dist)}</span>
          </li>
        `).join('');

      nearbySection.innerHTML = `
        <h2 class="nearby-main-title">Địa điểm xung quanh làng nghề</h2>

        <div class="nearby-columns">

          <div class="nearby-col">
            <div class="nearby-group">
              <h3 class="nearby-group-title">
                <span class="nearby-icon" aria-hidden="true">🚶</span>
                Xung quanh có gì?
              </h3>
              <ul class="nearby-list">
                ${renderPlaceItems(nearbyData.around)}
              </ul>
            </div>
          </div>

          <div class="nearby-col">
            <div class="nearby-group">
              <h3 class="nearby-group-title">
                <span class="nearby-icon" aria-hidden="true">🍴</span>
                Nhà hàng &amp; quán cà phê
              </h3>
              <ul class="nearby-list">
                ${renderPlaceItems(nearbyData.dining)}
              </ul>
            </div>

            <div class="nearby-group">
              <h3 class="nearby-group-title">
                <span class="nearby-icon" aria-hidden="true">🏛️</span>
                Địa điểm tham quan hàng đầu
              </h3>
              <ul class="nearby-list">
                ${renderPlaceItems(nearbyData.topAttractions)}
              </ul>
            </div>
          </div>

          <div class="nearby-col">
            <div class="nearby-group">
              <h3 class="nearby-group-title">
                <span class="nearby-icon" aria-hidden="true">🌿</span>
                Không gian cảnh quan trong khu vực
              </h3>
              <ul class="nearby-list">
                ${renderPlaceItems(nearbyData.scenic)}
              </ul>
            </div>

            <div class="nearby-group">
              <h3 class="nearby-group-title">
                <span class="nearby-icon" aria-hidden="true">🚌</span>
                Phương tiện công cộng &amp; di chuyển
              </h3>
              <ul class="nearby-list">
                ${renderPlaceItems(nearbyData.transport)}
              </ul>
            </div>
          </div>

        </div>
      `;
    }

    // 5. TẦNG 5: KHÁM PHÁ TRẢI NGHIỆM KHÁC
    if (relatedSection && Array.isArray(data.experiences)) {
      const others = data.experiences.filter(item => Number(item.id) !== Number(experience.id));
      const startPos = (Number(experience.id) - 1) % Math.max(1, others.length);
      const picks = [];
      for (let i = 0; i < Math.min(3, others.length); i += 1) {
        picks.push(others[(startPos + i) % others.length]);
      }

      relatedSection.innerHTML = `
        <p class="exp-section-kicker">Hành trình làng nghề Việt</p>
        <h2 class="exp-section-title">Khám phá trải nghiệm khác</h2>
        <div class="related-experiences-grid">
          ${picks.map(item => `
            <article class="related-exp-card">
              <a class="related-exp-thumb" href="${url('trai-nghiem', item.id)}">
                <img src="${esc(item.image)}" alt="${esc(item.title)}" loading="lazy">
              </a>
              <div class="related-exp-body">
                <div class="related-exp-top">
                  <p class="related-exp-kicker">${esc(item.province || item.place)}</p>
                  <span class="related-exp-score">★ ${esc(item.rating || '9,7')}</span>
                </div>
                <h3><a href="${url('trai-nghiem', item.id)}">${esc(item.shortTitle || item.title)}</a></h3>
                <p class="related-exp-price">${esc(item.price || 'Liên hệ đặt lịch')}</p>
              </div>
            </article>
          `).join('')}
        </div>
      `;
    }

    installImageFallback(document.querySelector('main'));
  }

  function start() {
    const page = document.body.dataset.page;
    switch (page) {
      case 'artists': renderList('artists'); break;
      case 'products': renderList('products'); break;
      case 'stories': renderList('stories'); break;
      case 'artist-detail': renderArtistDetail(); break;
      case 'product-detail': renderProductDetail(); break;
      case 'story-detail': renderStoryDetail(); break;
      case 'experiences': renderExperiences(); break;
      case 'experience-detail': renderExperienceDetail(); break;
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();

})();