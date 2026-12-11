(() => {
  'use strict';
  const tabs = Array.from(document.querySelectorAll('[role=tab]'));
  const panel = document.getElementById('ranking');
  const table = document.getElementById('board');
  const podium = document.getElementById('podium');
  let podiumKey = '';
  let portraitCards = new Map();
  const tbody = document.getElementById('rows');
  const label = document.getElementById('period-label');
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
  let inFlightPeriod;
  let failures = 0;
  let notBefore = 0;
  const retryKey = 'jjung-ranking-retry-until-v1';
  const retryMax = 300000;
  function sharedRetryUntil() {
    try {
      const value = Number(localStorage.getItem(retryKey));
      return Number.isFinite(value) && value <= Date.now() + retryMax ? value : 0;
    } catch { return 0; }
  }
  function retryDelay() { return Math.max(0, notBefore - Date.now(), sharedRetryUntil() - Date.now()); }
  function pauseRetries(response) {
    failures = Math.min(failures + 1, 4);
    let hinted = 0;
    const value = response?.headers?.get('Retry-After');
    if (value && /^\d+$/.test(value)) hinted = Number(value) * 1000;
    else if (value) hinted = Date.parse(value) - Date.now();
    const delay = Math.min(retryMax, Math.max(60000 * (2 ** (failures - 1)), Number.isFinite(hinted) ? hinted : 0) + Math.floor(Math.random() * 8000));
    notBefore = Date.now() + delay;
    try { localStorage.setItem(retryKey, String(Math.max(notBefore, sharedRetryUntil()))); } catch {}
  }
  function planRefresh(delay) {
    if (!document.hidden) scheduled = setTimeout(() => refresh(), delay);
  }
  const formatter = new Intl.NumberFormat('ko-KR');
  const cleanString = (v, max) => typeof v === 'string' && v === v.trim() && v.length > 0 && v.length <= max && !/[\u0000-\u001F\u007F]/u.test(v);
  function showState(message) {
    table.hidden = true;
    podium.hidden = true;
    podium.replaceChildren();
    podiumKey = '';
    portraitCards.clear();
    tbody.replaceChildren();
    state.hidden = false;
    state.textContent = message;
  }
  const emblems = {
    1: 'M3 7l4.5 4.5L12 4l4.5 7.5L21 7l-2 12H5L3 7z',
    2: 'M5 2h5l2 5 2-5h5l-4 8m-6 0L5 2 M18 15a6 6 0 1 1-12 0 6 6 0 0 1 12 0z',
    3: 'M5 2h5l2 5 2-5h5l-4 8m-6 0L5 2 M18 15a6 6 0 1 1-12 0 6 6 0 0 1 12 0z'
  };
  function node(tag, cls, content) {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = content;
    return el;
  }
  const rankJob = row => cleanString(row.job,24) && !/[\p{C}]/u.test(row.job) ? row.job : '';
  function renderPodium(top, unit) {
    const signature = JSON.stringify([unit, top.map(row => [row.rank,row.display_name,row.server,row.score])]);
    if (signature === podiumKey) return;
    podiumKey = signature;
    portraitCards = new Map();
    const svgNS = 'http://www.w3.org/2000/svg';
    const cards = top.map(row => {
      const card = node('li','rank-card','');
      card.value = row.rank;
      card.dataset.rank = String(row.rank);
      const masked = row.display_name.includes('*');
      const portrait = node('div',masked ? 'rank-portrait is-private' : 'rank-portrait','');
      portrait.hidden = !masked;
      if (masked) {
        card.dataset.portrait = 'private';
        portrait.append(node('span','rank-private-label','비공개'));
      } else {
        portrait.setAttribute('aria-hidden','true');
        portraitCards.set(row.rank,{card,portrait,name:row.display_name,server:row.server});
      }
      card.append(portrait);
      const medal = node('span','rank-medal',row.rank + '위');
      const icon = document.createElementNS(svgNS,'svg');
      const path = document.createElementNS(svgNS,'path');
      icon.setAttribute('viewBox','0 0 24 24');
      icon.setAttribute('aria-hidden','true');
      icon.setAttribute('focusable','false');
      path.setAttribute('d',emblems[row.rank]);
      path.setAttribute('fill','none');
      path.setAttribute('stroke','currentColor');
      path.setAttribute('stroke-width','1.5');
      path.setAttribute('stroke-linejoin','round');
      icon.append(path);
      medal.prepend(icon);
      const points = node('span','rank-total',formatter.format(row.score));
      points.append(node('span','rank-unit',unit));
      card.append(medal,node('strong','rank-name',row.display_name));
      card.append(node('span','rank-server',row.server),points);
      return card;
    });
    podium.replaceChildren(...cards);
    podium.hidden = !cards.length;
  }
  function render(rows) {
    const ranks = new Set();
    const limited = rows.filter(row => row && Number.isSafeInteger(row.rank) && row.rank >= 1 && row.rank <= 50
      && Number.isSafeInteger(row.score) && row.score > 0 && Number.isSafeInteger(row.kills) && row.kills>=0 && Number.isSafeInteger(row.assists) && row.assists>=0 && cleanString(row.display_name, 80) && cleanString(row.server, 40))
      .sort((a,b) => a.rank-b.rank).filter(row => !ranks.has(row.rank) && ranks.add(row.rank)).slice(0,50);
    if (!limited.length) {
      showState('아직 집계된 RP가 없습니다. 획득 RP는 매시 정각에 반영됩니다.');
      table.hidden = false;
      return;
    }
    const unit = 'RP';
    renderPodium(limited.filter(row => row.rank <= 3), unit);
    const fragment = document.createDocumentFragment();
    for (const row of limited) {
      const tr = document.createElement('tr');
      const job = rankJob(row);
      tr.append(
        node('td','',row.rank),
        node('td','',row.display_name),
        node('td',job ? 'rank-table-job' : 'rank-table-job is-unknown',job || '–'),
        node('td','',row.server),
        node('td','',formatter.format(row.score)),
        node('td','',formatter.format(row.kills)),
        node('td','',formatter.format(row.assists))
      );
      fragment.append(tr);
    }
    tbody.replaceChildren(fragment);
    state.hidden = true;
    table.hidden = false;
  }
  function applyPortraits(rows, cards) {
    for (const [rank, target] of cards) {
      const image = rows.find(row => row && row.rank === rank && row.display_name === target.name &&
        row.server === target.server && typeof row.url === 'string' &&
        /^https:\/\/profileimg\.plaync\.com\/game_profile_images\/aion2\/images\?gameServerKey=\d{4}&charKey=\d{1,25}$/.test(row.url));
      if (!image) {
        target.portrait.hidden = true;
        target.portrait.replaceChildren();
        target.card.classList.remove('has-portrait');
        continue;
      }
      if (target.portrait.firstElementChild?.src === image.url) continue;
      const img = node('img','','');
      img.alt = '';
      img.referrerPolicy = 'no-referrer';
      img.decoding = 'async';
      const show = visible => {
        if (target.portrait.firstElementChild !== img) return;
        target.portrait.hidden = !visible;
        target.card.classList.toggle('has-portrait',visible);
      };
      img.addEventListener('load',() => show(true),{once:true});
      img.addEventListener('error',() => show(false),{once:true});
      target.portrait.replaceChildren(img);
      img.src = image.url;
    }
  }
  async function refresh(showLoading = false) {
    clearTimeout(scheduled);
    const period = active.dataset.period;
    if (!endpoint) {
      showState('공개 랭킹 집계 준비 중이에요.');
      return;
    }
    if (document.hidden) return;
    const remaining = retryDelay();
    if (remaining) {
      if (showLoading || table.hidden) showState('쭝터기에 많은 트래픽이 몰려 일시적으로 일시중지 했습니다. 확인해서 랭킹시스템이 될 수 있도록 조치하겠습니다.');
      planRefresh(remaining);
      return;
    }
    if (request && inFlightPeriod === period) return;
    request?.abort();
    const current = new AbortController();
    request = current;
    inFlightPeriod = period;
    const target = new URL(endpoint);
    target.searchParams.set('period', period);
    if (showLoading) showState('랭킹을 불러오는 중이에요.');
    const timeout = setTimeout(() => current.abort(), 10000);
    let response;
    try {
      response = await fetch(target,{signal:current.signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',headers:{Accept:'application/json'}});
      if (!response.ok) throw new Error('Unavailable');
      const data = await response.json();
      if (!Array.isArray(data.rows)) throw new Error('Invalid response');
      if (request !== current) return;
      failures = 0;
      notBefore = 0;
      render(data.rows);
      const cards = portraitCards;
      if (cards.size) {
        try {
          target.searchParams.set('portraits','1');
          const portraits = await fetch(target,{signal:current.signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',headers:{Accept:'application/json'}});
          if (!portraits.ok) return;
          const images = await portraits.json();
          if (request === current && portraitCards === cards && Array.isArray(images.rows)) applyPortraits(images.rows,cards);
        } catch { /* The leaderboard remains usable even if portraits cannot be loaded. */ }
      }
    } catch {
      if (request === current) {
        pauseRetries(response);
        showState('쭝터기에 많은 트래픽이 몰려 일시적으로 일시중지 했습니다. 확인해서 랭킹시스템이 될 수 있도록 조치하겠습니다.');
      }
    } finally {
      clearTimeout(timeout);
      if (request === current) {
        request = undefined;
        inFlightPeriod = undefined;
        planRefresh(retryDelay() || 30000);
      }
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
  tabs.forEach(tab => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', event => {
      const peers = [...tab.closest('[role=tablist]').querySelectorAll('[role=tab]')];
      const i = peers.indexOf(tab);
      const next = {ArrowRight:(i+1)%peers.length,ArrowLeft:(i+peers.length-1)%peers.length,Home:0,End:peers.length-1}[event.key];
      if (next === undefined) return;
      event.preventDefault();
      select(peers[next]);
      peers[next].focus();
    });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearTimeout(scheduled);
    else if (endpoint) refresh();
  });
  refresh(true);
})();
