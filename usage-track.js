/* Anonymous aggregate usage analytics for KruWi Science.
 * No identity, IP, device fingerprint, cookies, or persistent visitor ID is sent.
 * Analytics becomes active only after D1 binding + migration on Cloudflare Pages.
 */
(() => {
  'use strict';
  const path = location.pathname.replace(/\/$/,'') || '/';
  const pageMap = {
    '/':'home','/index.html':'home',
    '/onet-2561.html':'onet-2561','/onet-2562.html':'onet-2562',
    '/onet-2563.html':'onet-2563','/onet-2565.html':'onet-2565',
    '/teacher.html':'teacher-tools','/p2-science.html':'p2-science'
  };
  const page = pageMap[path] || 'home';
  const supported = new Set(['page_view','lesson_open','exam_start','exam_finish']);
  function track(event, extra = {}) {
    if (!supported.has(event)) return;
    const data = {page:page === 'home' && event.startsWith('exam_') ? 'onet-practice' : page, event};
    if (event === 'exam_finish') data.percent = Math.max(0, Math.min(100, Math.round(Number(extra.percent) || 0)));
    try {
      fetch('/api/analytics-event', {
        method:'POST', credentials:'omit', keepalive:true,
        headers:{'content-type':'application/json'},
        body:JSON.stringify(data)
      }).catch(() => {});
    } catch { /* never interrupt lessons or exams */ }
  }
  window.KruWiUsage = Object.freeze({track});
  try {
    const key = 'kruwi-usage-view:' + page;
    const previous = Number(sessionStorage.getItem(key) || 0);
    // A page reload within 10 min is not another visit. Only an elapsed timestamp is saved.
    if (Date.now() - previous > 10 * 60 * 1000) {
      sessionStorage.setItem(key,String(Date.now()));
      track('page_view');
    }
  } catch { track('page_view') }
})();
