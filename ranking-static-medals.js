(() => {
  'use strict';
  const tabs = Array.from(document.querySelectorAll('[role=tab]'));
  const panel = document.getElementById('ranking');
  const table = document.getElementById('board');
  const podium = document.getElementById('podium');
  let podiumKey = '';
  const tbody = document.getElementById('rows');
  const label = document.getElementById('period-label');
  const state = document.getElementById('state');
  let active = tabs[0];
  let snapshots = null;
  let inFlight = null;
  let lastAttempt = 0;
  const REFRESH_MS = 300000;
  const MAX = 100000;
  const fields = ['assists','display_name','job','kills','rank','score','server'].join(',');
  const expectedPeriods = ['rp-today','rp-week','rp-month'];
  const timeFormat = new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
  const formatter = new Intl.NumberFormat('ko-KR');
  const cleanString = (v, max) => typeof v === 'string' && v === v.trim() && v.length > 0 && v.length <= max && !/[\u0000-\u001F\u007F]/u.test(v);
  function showState(message) {
    table.hidden = true;
    podium.hidden = true;
    podium.replaceChildren();
    podiumKey = '';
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

  function parsedSnapshot(raw) {
    if (typeof raw!=='string' || raw.length>MAX) throw Error('invalid snapshot size');
    const m=raw.match(/^\s*window\.RANKS\s*=\s*([\s\S]+?);\s*$/);
    if(!m)throw Error('invalid snapshot format');
    const data=JSON.parse(m[1]);
    if(!Array.isArray(data)||data.length!==3)throw Error('invalid snapshot groups');
    const out=new Map();
    for(const group of data){
      const d=group?.data, key=group?.p;
      if(!expectedPeriods.includes(key)||out.has(key)||typeof d?.period_key!=='string'||!d.period_key
       ||!Number.isFinite(Date.parse(d.updated_at))||Date.parse(d.updated_at)>Date.now()+60000
       ||!Array.isArray(d.rows)||d.rows.length>50||new Set(d.rows.map(r=>r?.rank)).size!==d.rows.length
       ||!d.rows.every(r=>r && Object.keys(r).sort().join()===fields && Number.isInteger(r.rank)&&r.rank>=1&&r.rank<=50
         && Number.isSafeInteger(r.score)&&r.score>0&&Number.isSafeInteger(r.kills)&&r.kills>=0
         && Number.isSafeInteger(r.assists)&&r.assists>=0&&cleanString(r.display_name,80)&&cleanString(r.server,40)))throw Error('invalid public data');
      out.set(key,d);
    }
    return out;
  }
  function draw() {
    const d=snapshots?.get(active.dataset.period);
    if(!d){showState('공개 집계 자료를 불러오지 못했어요.');return;}
    render(d.rows);
    const when=Date.parse(d.updated_at);
    const old=Date.now()-when>7200000;
    const prefix=d.rows.length?'':'마지막 공개 집계에 표시할 순위가 없어요. ';
    state.textContent=prefix+'공개 집계 기준: '+timeFormat.format(when)+' (한국 시간)'+(old?' · 새 집계 대기 중':'');
    state.hidden=false;
  }
  async function refresh() {
    if(document.hidden||inFlight)return;
    const now=Date.now();
    if(lastAttempt&&now-lastAttempt<REFRESH_MS)return;
    lastAttempt=now;
    if(!snapshots)showState('랭킹을 불러오는 중이에요.');
    const job=(async()=>{
      const raw=window.JjungPublicRankFeed?await window.JjungPublicRankFeed.fetchText():await fetch(new URL('./ranks.js',location.href),{credentials:'omit',cache:'no-cache',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)}).then(r=>{
        if(!r.ok||Number(r.headers.get('content-length')||0)>MAX)throw Error('snapshot unavailable');
        return r.text();
      });
      const parsed=parsedSnapshot(raw);
      if(snapshots&&[...parsed].some(([k,d])=>Date.parse(d.updated_at)<Date.parse(snapshots.get(k).updated_at)))throw Error('snapshot time went backward');
      snapshots=parsed;
    })();
    inFlight=job;
    try{await job;}catch{}finally{if(inFlight===job)inFlight=null;draw();}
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
    if(snapshots)draw();else if(!inFlight)refresh();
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
  document.addEventListener('visibilitychange', () => { if(!document.hidden)refresh(); });
  setInterval(refresh,REFRESH_MS);
  refresh();
})();
