/* How did this visitor reach rubiqfinancial.com?
   Remembers the first page they landed on and the site that sent them, so the contact
   form can tell Andreas where an inquiry came from. Kept only in the visitor's own
   browser (no cookies) and sent only if they submit the contact form.
   Loaded on every page; read by Pages/contact.html through window.rqSource(). */
(function () {
  var FIRST_KEY = 'rq_first', VISIT_KEY = 'rq_visit', KEEP_DAYS = 90;
  var first = null, visit = null;

  function clean(s, n) { return String(s == null ? '' : s).replace(/[^\w .:\/+@-]/g, '').slice(0, n); }
  function read(store, key) { try { return JSON.parse(store.getItem(key)); } catch (e) { return null; } }
  function write(store, key, val) { try { store.setItem(key, JSON.stringify(val)); } catch (e) {} }

  // The outside site that sent this page view, or '' when it came from our own site,
  // a typed address, a bookmark, or a browser that doesn't share it.
  function outsideReferrer() {
    try {
      var host = new URL(document.referrer).hostname.replace(/^www\./, '');
      return /(^|\.)rubiqfinancial\.com$/.test(host) ? '' : clean(host, 80);
    } catch (e) { return ''; }
  }
  function cameFromOwnSite() {
    try { return /(^|\.)rubiqfinancial\.com$/.test(new URL(document.referrer).hostname); } catch (e) { return false; }
  }

  function thisPageView() {
    var q; try { q = new URLSearchParams(location.search); } catch (e) { q = { get: function () { return ''; }, has: function () { return false; } }; }
    var campaign = ['utm_source', 'utm_medium', 'utm_campaign']
      .map(function (k) { return clean(q.get(k), 60); }).filter(Boolean).join(' / ');
    return {
      p: clean(location.pathname, 120),                                   // page
      r: outsideReferrer(),                                               // sending site
      c: campaign,                                                        // tagged link, if any
      a: (q.has('gclid') || q.has('gbraid') || q.has('wbraid')) ? 1 : 0,  // Google ad click
      t: Date.now()
    };
  }

  try {
    var now = thisPageView();
    var session, local;
    try { session = window.sessionStorage; } catch (e) {}
    try { local = window.localStorage; } catch (e) {}

    // First visit: kept for 90 days, then it starts over.
    first = (local && read(local, FIRST_KEY)) || (session && read(session, FIRST_KEY));
    if (!first || !first.t || now.t - first.t > KEEP_DAYS * 864e5) {
      first = now;
      if (local) write(local, FIRST_KEY, first);
      if (session) write(session, FIRST_KEY, first);
    }

    // This visit: set when the visitor arrives from outside, not while clicking around the site.
    visit = session && read(session, VISIT_KEY);
    if (!visit && !cameFromOwnSite()) {
      visit = now;
      if (session) write(session, VISIT_KEY, visit);
    }
  } catch (e) {}

  function day(t) {
    var d = new Date(t), z = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());
  }
  function describe(v) {
    return (v.p || '/') + ' from ' + (v.r || 'direct or not shared') +
      (v.c ? ', campaign ' + v.c : '') + (v.a ? ', Google ad click' : '');
  }

  // Plain-language lines for the inquiry email.
  window.rqSource = function () {
    if (!first) return null;
    var returning = visit && visit.t !== first.t;
    return {
      first_page: first.p || '/',
      came_from: first.r || '(direct or not shared)',
      campaign: first.c || '(none)',
      ad_click: first.a ? 'Yes' : 'No',
      first_seen: day(first.t),
      this_visit: returning ? describe(visit) : '(same as first visit)'
    };
  };
})();
