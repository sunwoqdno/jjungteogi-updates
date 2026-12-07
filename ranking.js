(() => {
  'use strict';
  const tabs = Array.from(document.querySelectorAll('[role=tab]'));
  const panel = document.getElementById('ranking');
  const table = document.getElementById('board');
  const tbody = document.getElementById('rows');
  const label = document.getElementById('period-label');
  const scoreLabel = document.getElementById('score-label');
  const state = document.getElementById('state');
  let endpoint;
  const configured = document.querySelector('meta[name=ranking-endpoint]').content.trim();
  if (configured) {
    try {
      const target = new URL(configured, location.href);
      if (!target.username && !target.password && (target.protocol === 'https:' || target.origin === location.origin && target.protocol === 'http:')) endpoint = target;
    } catch {}
  }
  let active = tabs[0];
  let request;
  let scheduled = 0;
  const formatter = new Intl.NumberFormat('ko-KR');
  const cleanString = (v, max) => typeof v === 'string' && v === v.trim() && v.length > 0 && v.length <= max && !/[\u0000-\u001F\u007F]/u.test(v);
  function showState(message) {
    table.hidden = true;
    tbody.replaceChildren();
    state.hidden = false;
    state.textContent = message;
  }
  function render(rows, period) {
    const ranks = new Set();
    const limited = rows.filter(row => row && Number.isSafeInteger(row.rank) && row.rank >= 1 && row.rank <= 50
      && Number.isSafeInteger(row.score) && row.score >= 0 && cleanString(row.display_name, 80) && cleanString(row.server, 40))
      .sort((a,b) => a.rank-b.rank).filter(row => !ranks.has(row.rank) && ranks.add(row.rank)).slice(0,50);
    if (!limited.length) {
      showState('표시할 랭킹이 아직 없어요.');
      return;
    }
    const fragment = document.createDocumentFragment();
    for (const row of limited) {
      const tr = document.createElement('tr');
      for (const value of [row.rank, row.display_name, row.server, formatter.format(row.score)]) {
        const cell = document.createElement('td');
        cell.textContent = value;
        tr.append(cell);
      }
      fragment.append(tr);
    }
    scoreLabel.textContent = period === 'cube' ? '개봉 수' : period.startsWith('assist-') ? '어시스트' : '처치';
    tbody.replaceChildren(fragment);
    state.hidden = true;
    table.hidden = false;
  }
  async function refresh(showLoading = false) {
    clearTimeout(scheduled);
    request?.abort();
    if (!endpoint) {
      showState('공개 랭킹 집계 준비 중이에요.');
      return;
    }
    const current = new AbortController();
    request = current;
    const period = active.dataset.period;
    const target = new URL(endpoint);
    target.searchParams.set('period', period);
    if (showLoading) showState('랭킹을 불러오는 중이에요.');
    const timeout = setTimeout(() => current.abort(), 10000);
    try {
      const response = await fetch(target,{signal:current.signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',headers:{Accept:'application/json'}});
      if (!response.ok) throw new Error('Unavailable');
      const data = await response.json();
      if (!Array.isArray(data.rows)) throw new Error('Invalid response');
      if (request === current) render(data.rows,period);
    } catch {
      if (request === current) showState('랭킹을 불러오지 못했어요. 잠시 후 다시 확인해 주세요.');
    } finally {
      clearTimeout(timeout);
      if (request === current && !document.hidden) scheduled = setTimeout(refresh,30000);
    }
  }
  function select(tab) {
    if (tab === active) return;
    active = tab;
    tabs.forEach(t => {
      t.setAttribute('aria-selected', t === tab ? 'true' : 'false');
      t.tabIndex = t === tab ? 0 : -1;
    });
    label.textContent = tab.textContent;
    panel.setAttribute('aria-labelledby', tab.id);
    refresh(true);
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', event => {
      const next = {ArrowRight:(i+1)%tabs.length,ArrowLeft:(i+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1}[event.key];
      if (next === undefined) return;
      event.preventDefault();
      select(tabs[next]);
      tabs[next].focus();
    });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearTimeout(scheduled);
    else if (endpoint) refresh();
  });
  refresh(true);
})();
