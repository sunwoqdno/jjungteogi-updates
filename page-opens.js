(() => {
  'use strict';
  const base = '/jjungteogi-updates/';
  const route = location.pathname;
  const page = route === base || route === base + 'index.html' ? 'home' : route === base + 'ranking.html' ? 'ranking' : '';
  if (!page || location.origin !== 'https://sunwoqdno.github.io' || self !== top ||
      navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
  // This is the project's public anonymous key, not a service credential.
  const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRxaHJocmtrdWNkbnJ2b3RtZGVhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQyMjMyMjIsImV4cCI6MjEwOTc5OTIyMn0.orkzMqLr_WQMF5Pf8B1g_IUE8xN0DjADSfb3oT6jzyg';
  let counted = false;
  function countVisibleOpen() {
    if (counted || document.prerendering || document.visibilityState !== 'visible') return;
    counted = true;
    fetch('https://tqhrhrkkucdnrvotmdea.supabase.co/functions/v1/jjung-ranking-page-open?page=' + page, {
      method: 'POST',
      headers: {apikey: key, Authorization: 'Bearer ' + key},
      credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
      keepalive: true,
    }).catch(() => {}); // Counting cannot affect the page.
  }
  addEventListener('pageshow', countVisibleOpen);
  document.addEventListener('visibilitychange', countVisibleOpen);
  document.addEventListener('prerenderingchange', countVisibleOpen);
  countVisibleOpen();
})();
