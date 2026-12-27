(() => {
  const ITEMS = '.l-content li.badgeList__item, .l-content li.soundList__item';
  const TITLE = 'a.playableTile__mainHeading, a.playableTile__heading, a.soundTitle__title, a.soundBadge__title';
  const css = 'background:#1c1c1f;color:#eee;border:1px solid #f50;border-radius:6px;padding:6px 8px;cursor:pointer';
  const make = (tag, props) => {
    const node = Object.assign(document.createElement(tag), props);
    node.style.cssText = css;
    return node;
  };

  const box = document.createElement('div');
  box.style.cssText = 'position:absolute;z-index:30;display:none;gap:6px;font:13px sans-serif';
  const select = make('select');
  for (const [value, text] of [['', 'По умолчанию'], ['az', 'Название А → Я'], ['za', 'Название Я → А'],
                               ['new', 'Сначала новые'], ['old', 'Сначала старые'], ['year', 'По годам']]) {
    select.append(new Option(text, value));
  }
  const loadAll = make('button', { textContent: 'Загрузить все' });
  box.append(select, loadAll);
  document.body.append(box);

  // Даты лайков сохраняет расширение «Дата лайка» (версия 1.3 и новее)
  function likeDates() {
    const dates = new Map();
    try {
      for (const [, list] of JSON.parse(localStorage.getItem('sc-like-dates') || '[]')) {
        for (const [path, date] of list) dates.set(path, date);
      }
    } catch {}
    return dates;
  }
  const headers = new Map(), collapsed = new Set();

  // Порядок меняется только визуально (CSS order), сами элементы не переставляются
  function sort() {
    const items = [...document.querySelectorAll(ITEMS)];
    const list = items[0]?.parentElement;
    if (!list) return;
    const mode = select.value;
    if (mode && !getComputedStyle(list).display.match(/flex|grid/)) {
      list.style.display = 'flex';
      list.style.flexWrap = 'wrap';
      list.dataset.sorted = '1';
    } else if (!mode && list.dataset.sorted) {
      list.style.display = list.style.flexWrap = '';
      delete list.dataset.sorted;
    }
    if (mode !== 'year') {
      headers.forEach(h => h.remove());
      headers.clear();
      items.forEach(item => (item.style.display = ''));
    }
    if (mode === 'year') return byYear(items, list);
    const name = item => item.querySelector(TITLE)?.textContent.trim() || '';
    // Карточки без названия (заготовки сайта) всегда в конце
    let sorted = items.filter(name);
    const empty = items.filter(item => !name(item));
    if (mode === 'az' || mode === 'za') sorted.sort((a, b) => name(a).localeCompare(name(b), 'ru'));
    if (mode === 'za' || mode === 'old') sorted.reverse(); // сайт отдаёт новые первыми
    sorted = [...sorted, ...empty];
    sorted.forEach((item, i) => (item.style.order = mode ? i : ''));
  }

  function byYear(items, list) {
    const dates = likeDates(), groups = new Map();
    for (const item of items) {
      // Пустые заготовки без трека просто прячем
      if (!item.querySelector(TITLE)?.textContent.trim()) {
        item.style.display = 'none';
        continue;
      }
      const date = dates.get(item.querySelector(TITLE)?.pathname);
      const year = date ? String(new Date(date).getFullYear()) : 'Без даты';
      if (!groups.has(year)) groups.set(year, []);
      groups.get(year).push(item);
    }
    const years = [...groups.keys()].sort((a, b) => (a === 'Без даты') - (b === 'Без даты') || b.localeCompare(a));
    let order = 0;
    for (const year of years) {
      let header = headers.get(year);
      if (!header?.isConnected) {
        header = document.createElement('li');
        header.style.cssText = 'width:100%;flex-basis:100%;grid-column:1/-1;list-style:none;cursor:pointer;padding:10px 0;margin:8px 0;border-bottom:1px solid #555;font:bold 16px sans-serif';
        header.onclick = () => {
          collapsed.has(year) ? collapsed.delete(year) : collapsed.add(year);
          sort();
        };
        list.append(header);
        headers.set(year, header);
      }
      const text = `${collapsed.has(year) ? '▸' : '▾'} ${year} (${groups.get(year).length})`;
      if (header.textContent !== text) header.textContent = text;
      header.style.order = order++;
      for (const item of groups.get(year)) {
        item.style.order = order++;
        item.style.display = collapsed.has(year) ? 'none' : '';
      }
    }
    headers.forEach((header, year) => { if (!groups.has(year)) { header.remove(); headers.delete(year); } });
  }

  let loading = false;
  loadAll.onclick = async () => {
    if (loading) return (loading = false);
    loading = true;
    loadAll.textContent = 'Остановить';
    for (let same = 0; loading && same < 4 && location.pathname.endsWith('/likes'); ) {
      const height = document.documentElement.scrollHeight;
      scrollTo(0, height);
      await new Promise(r => setTimeout(r, 800));
      same = document.documentElement.scrollHeight === height ? same + 1 : 0;
    }
    loading = false;
    loadAll.textContent = 'Загрузить все';
    scrollTo(0, 0);
    sort();
  };
  select.onchange = sort;

  // Ставим меню справа от вкладки History
  function place() {
    const tab = document.querySelector('.l-content a[href$="/history"]');
    const rect = tab?.getBoundingClientRect();
    box.style.left = (rect ? rect.right + scrollX + 40 : 16) + 'px';
    box.style.top = (rect ? rect.top + rect.height / 2 + scrollY - 16 : 150) + 'px';
  }
  addEventListener('resize', place);

  setInterval(() => {
    place();
    box.style.display = location.pathname.endsWith('/likes') ? 'flex' : 'none';
    if (box.style.display === 'flex' && select.value) sort();
  }, 1000);

  // Убираем всё сразу, как только страница перестала быть лайками
  const leave = () => {
    if (location.pathname.endsWith('/likes')) return;
    box.style.display = 'none';
    document.querySelectorAll('[data-sorted]').forEach(list => (list.style.display = list.style.flexWrap = ''));
  };
  new MutationObserver(leave).observe(document.body, { childList: true, subtree: true });
  addEventListener('popstate', leave);
  document.addEventListener('click', () => setTimeout(leave, 100), true);
})();
