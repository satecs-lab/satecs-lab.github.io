(() => {
  const menu = document.querySelector('.mobile-menu');
  if (menu) {
    const toggle = menu.querySelector('summary');
    menu.addEventListener('toggle', () => {
      toggle.setAttribute('aria-label', menu.open ? '메뉴 닫기' : '메뉴 열기');
    });
    menu.addEventListener('click', event => {
      if (event.target.closest('a')) menu.open = false;
    });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !menu.open) return;
      menu.open = false;
      toggle.focus();
    });
    document.addEventListener('pointerdown', event => {
      if (!menu.contains(event.target)) menu.open = false;
    });
    document.addEventListener('focusin', event => {
      if (!menu.contains(event.target)) menu.open = false;
    });
  }

  document.addEventListener('click', async event => {
    const button = event.target.closest('.copy-button');
    if (!button) return;
    const source = document.getElementById(button.dataset.copy);
    if (!source) return;
    try {
      await navigator.clipboard.writeText(source.textContent.trim());
      button.textContent = '복사했습니다';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(source);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      button.textContent = '선택한 내용을 복사해 주세요';
    }
    window.setTimeout(() => { button.textContent = button.dataset.label; }, 2000);
  });

  window.addEventListener('pagehide', () => {
    document.querySelectorAll('video').forEach(video => video.pause());
  });

  if (!document.getElementById('lab-films')) return;
  const player = document.getElementById('lab-player');
  const cover = document.querySelector('.film-cover');
  const filmLink = document.querySelector('.film-link');
  const message = document.querySelector('.film-message');

  function showVideoError() {
    message.textContent = '영상을 열 수 없습니다. 제목을 눌러 다시 시도해 주세요.';
    message.hidden = false;
  }

  function toggleFilm(event) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const keyboard = event.detail === 0;
    message.hidden = true;
    cover.hidden = true;
    player.hidden = false;
    if (!player.hasAttribute('src') || player.error) {
      player.src = cover.href;
    } else if (!player.paused) {
      player.pause();
      return;
    }
    player.play().catch(error => {
      if (error.name === 'NotAllowedError') {
        message.textContent = '영상 아래쪽의 재생 버튼을 눌러 주세요.';
        message.hidden = false;
      } else if (error.name !== 'AbortError') {
        showVideoError();
      }
    });
    if (event.currentTarget === cover || keyboard) player.focus({ preventScroll: true });
    const bounds = player.getBoundingClientRect();
    if (bounds.top < 0 || bounds.bottom > window.innerHeight) {
      player.scrollIntoView({ block: 'center' });
    }
  }

  cover.addEventListener('click', toggleFilm);
  filmLink.addEventListener('click', toggleFilm);
  player.addEventListener('error', showVideoError);
  player.addEventListener('playing', () => { message.hidden = true; });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && !player.paused && !document.fullscreenElement && !document.pictureInPictureElement) {
        player.pause();
      }
    });
    observer.observe(player);
  }

  const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  const twoDigits = n => String(n).padStart(2, '0');

  function bindFilters(selector, key, update) {
    const buttons = [...document.querySelectorAll(selector)];
    for (const button of buttons) {
      button.addEventListener('click', () => {
        for (const item of buttons) {
          item.classList.toggle('is-active', item === button);
          item.setAttribute('aria-pressed', String(item === button));
        }
        update(button.dataset[key]);
      });
    }
  }

  const projectGrid = document.getElementById('project-grid');
  const projectRanges = {
    all: () => true,
    2024: year => year >= 2024,
    2022: year => year >= 2022 && year <= 2023,
    older: year => year < 2022
  };

  function renderProjects(period) {
    const rows = projects.filter(project => projectRanges[period](project.year));
    projectGrid.innerHTML = rows.map(project => {
      const href = './projects/' + project.id + '.html';
      const title = escape(project.title);
      const number = twoDigits(projects.indexOf(project) + 1);
      const imageClass = project.imageFit === 'contain' ? ' is-slide' : '';
      const media = project.image
        ? `<a class="project-media has-image${imageClass}" href="${href}" tabindex="-1" aria-hidden="true">
             <img src="${project.image}" alt="" loading="lazy" />
           </a>` : '';
      return `<article class="project-card${project.image ? ' is-featured-project' : ''}">
        ${media}
        <span class="project-index">과제 ${number}</span>
        <h3><a href="${href}">${title}</a></h3>
        <p>${escape(project.funder)}</p>
        <div class="project-meta"><strong>${escape(project.period || project.year)}</strong>
          <a class="card-link" href="${href}" aria-label="${title} 자세히 보기">자세히 보기 <span aria-hidden="true">↗</span></a>
        </div>
      </article>`;
    }).join('');
    document.getElementById('project-empty').hidden = rows.length !== 0;
  }
  bindFilters('[data-filter]', 'filter', renderProjects);
  renderProjects('2024');

  const list = document.getElementById('publication-list');
  const search = document.getElementById('publication-search');
  const year = document.getElementById('publication-year');
  const count = document.getElementById('publication-count');
  const groups = Object.entries(publications);
  const records = Object.values(publications).flat();
  const years = [...new Set(records.map(item => item.year))].sort((a, b) => b - a);
  year.add(new Option('전체 연도', ''));
  for (const value of years) year.add(new Option(value, value));
  let type = 'all';
  const normalize = text => text.normalize('NFKC').toLowerCase().replace(/[\s\-‐‑–—·.,()]/g, '');
  const index = new Map(records.map(item => [
    item, normalize([item.title, item.cite, item.doi, item.year].filter(Boolean).join(' '))
  ]));

  function publicationItem(item, number) {
    const href = './publications/' + item.id + '.html';
    const title = escape(item.title);
    const media = item.image
      ? `<a class="publication-media has-image" href="${href}" tabindex="-1" aria-hidden="true">
          <img src="${item.image}" alt="" loading="lazy" />
        </a>` : '';
    const links = [];
    function external(url, label) {
      links.push(`<a class="publication-link" href="${escape(url)}" target="_blank" rel="noopener"
        aria-label="${title} ${label} 새 창에서 열기">${label} <span aria-hidden="true">↗</span></a>`);
    }
    if (item.doi) external('https://doi.org/' + item.doi, 'DOI');
    if (item.pdf) external(item.pdf, 'PDF');
    else if (item.url && !item.doi) external(item.url, '원문');
    return `<article class="publication-item${item.image ? '' : ' no-media'}">
      <span>${twoDigits(number)}</span>${media}
      <div class="publication-item-content">
        <p class="publication-title"><a href="${href}">${title}</a></p>
        <p class="publication-meta">${escape(item.cite)}</p>
        <div class="publication-links">${links.join('')}
          <a class="card-link" href="${href}" aria-label="${title} 자세히 보기">자세히 보기 <span aria-hidden="true">↗</span></a>
        </div>
      </div>
    </article>`;
  }

  function renderPublications() {
    const words = search.value.trim().split(/\s+/).map(normalize).filter(Boolean);
    const filtered = Boolean(words.length || year.value || type !== 'all');
    const expanded = new Set([...list.querySelectorAll('.publication-more[aria-expanded="true"]')].map(btn => btn.dataset.group));
    let shown = 0;
    list.innerHTML = groups.map(([name, items], i) => {
      if (type !== 'all' && type !== name) return '';
      const hits = items.filter(item => (!year.value || year.value === item.year)
        && words.every(word => index.get(item).includes(word)));
      if (!hits.length) return '';
      const latest = hits[0].year;
      const current = hits.filter(item => item.year === latest);
      const previous = hits.filter(item => item.year !== latest);
      const fold = !filtered && previous.length > 0;
      const isOpen = expanded.has(name);
      shown += hits.length;
      const rows = group => group.map(item => publicationItem(item, items.indexOf(item) + 1)).join('');
      const archive = fold ? `<div id="earlier-${i}" ${isOpen ? '' : 'hidden'}>${rows(previous)}</div>
        <button type="button" class="publication-more" aria-controls="earlier-${i}" data-group="${name}"
          data-count="${previous.length}" aria-expanded="${isOpen}">${isOpen ? '이전 실적 접기' : '이전 실적 ' + previous.length + '건 더 보기'}</button>` : '';
      return `<details class="publication-group" open>
        <summary>${name}<span>${hits.length}건</span></summary>
        <div class="publication-items">${rows(fold ? current : hits)}${archive}</div>
      </details>`;
    }).join('');
    count.textContent = filtered ? `검색 결과 ${shown}건 · 전체 ${records.length}건` : `전체 ${records.length}건`;
    document.getElementById('publication-empty').hidden = shown !== 0;
  }

  list.addEventListener('click', event => {
    const button = event.target.closest('.publication-more');
    if (!button) return;
    const archive = document.getElementById(button.getAttribute('aria-controls'));
    const opening = archive.hidden;
    archive.hidden = !opening;
    button.setAttribute('aria-expanded', String(opening));
    button.textContent = opening ? '이전 실적 접기' : `이전 실적 ${button.dataset.count}건 더 보기`;
    if (opening) {
      const first = archive.querySelector('.publication-title a');
      if (event.detail === 0) first.focus({ preventScroll: true });
      archive.scrollIntoView({ block: 'start' });
    } else {
      button.scrollIntoView({ block: 'center' });
    }
  });
  search.addEventListener('input', renderPublications);
  year.addEventListener('change', renderPublications);
  bindFilters('[data-pub-type]', 'pubType', value => {
    type = value;
    renderPublications();
  });
  renderPublications();
})();
