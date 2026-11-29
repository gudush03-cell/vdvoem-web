/* First-party optional funnel events; no external analytics provider. */
(() => {
  'use strict';
  const allowed = new Set([
    'demo_start', 'demo_complete', 'checkout_click',
    'checkout_view', 'checkout_start', 'payment_redirect',
    'purchase_confirmed', 'telegram_open'
  ]);
  const ingest = 'https://perceptive-patience-production-79bfb421.up.railway.app/api/analytics/event';
  const preference = 'vdvoem.analytics.preference.v1';
  const journey = 'vdvoem.analytics.visit.v1';
  const inactivity = 30*60*1000;
  let banner = null;
  const privateMode = () => navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
  function choice() {
    try { return privateMode() ? 'no' : localStorage.getItem(preference); } catch { return 'no'; }
  }
  function readChannel() {
    const utm=new URLSearchParams(location.search).get('utm_source')?.toLowerCase();
    let host='';
    try {host=new URL(document.referrer).hostname.toLowerCase();} catch {}
    const eq=(...parts)=>!!utm && parts.includes(utm);
    const from=(domain)=>host===domain||host.endsWith('.'+domain);
    if(eq('tt','tiktok')||(!utm&&from('tiktok.com')))return 'tiktok';
    if(eq('threads','threads.net','threads.com')||(!utm&&(from('threads.net')||from('threads.com'))))return 'threads';
    if(eq('tg','telegram')||(!utm&&(from('t.me')||from('telegram.org'))))return 'telegram';
    if(eq('ig','instagram','reels')||(!utm&&from('instagram.com')))return 'instagram';
    if(eq('vk','vkontakte')||(!utm&&from('vk.com')))return 'vk';
    if(eq('youtube','yt','shorts')||(!utm&&(from('youtube.com')||from('youtu.be'))))return 'youtube';
    if(eq('yandex','google','search')||(!utm&&(from('yandex.ru')||from('google.com')||from('bing.com'))))return 'search';
    if(utm)return 'other';
    if(host&&host!==location.hostname)return 'referral';
    return 'direct';
  }
  function visit() {
    const now=Date.now();
    let current=JSON.parse(sessionStorage.getItem(journey)||'null');
    if (!current || now-current.at>=inactivity || current.at>now) {
      current={id:crypto.randomUUID(),channel:readChannel(),at:now,view:false};
    }
    current.at=now;
    sessionStorage.setItem(journey, JSON.stringify(current));
    return current;
  }
  function sendEvent(event,state,token) {
    return fetch(ingest,{
      method:'POST',credentials:'omit',keepalive:true,referrerPolicy:'no-referrer',
      headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
      body:JSON.stringify({id:state.id,channel:state.channel,event})
    }).catch(()=>null);
  }
  function emit(event,token) {
    if (location.origin!=='https://vdvoemnalegke.online' || choice()!=='yes')return;
    try {
      const state=visit();
      if(!state.view){
        state.view=true;
        sessionStorage.setItem(journey,JSON.stringify(state));
        void sendEvent('page_view',state).then(r=>{
          if(r?.ok)return;
          try{
            const old=JSON.parse(sessionStorage.getItem(journey)||'null');
            if(old?.id===state.id){old.view=false;sessionStorage.setItem(journey,JSON.stringify(old));}
          }catch{}
        });
      }
      if(event!=='page_view')void sendEvent(event,state,token);
    }catch{}
  }
  window.vdvoemAnalyticsLink = token => {
    if(typeof token==='string' && /^[A-Za-z0-9_-]{43}$/.test(token))emit('account_link',token);
  };
  function tracked(name,source) {
    if(name==='checkout_view'){
      emit('checkout_view');
      if(source==='direct')emit('checkout_direct');
      if(source==='after_demo')emit('checkout_after_demo');
    } else if(['demo_start','demo_complete','checkout_start','telegram_open'].includes(name))emit(name);
  }
  function setupPrivacy() {
    if(location.origin!=='https://vdvoemnalegke.online'||privateMode())return;
    function show() {
      if(banner)return;
      banner=document.createElement('aside');
      banner.setAttribute('aria-label','Настройки статистики');
      Object.assign(banner.style,{position:'fixed',bottom:'max(12px, env(safe-area-inset-bottom))',left:'12px',right:'12px',maxWidth:'440px',
        zIndex:'999',margin:'auto',padding:'14px 16px',borderRadius:'14px',background:'#251922',border:'1px solid #77485d',color:'#ffedf6',
        boxShadow:'0 8px 32px #0008',font:'14px/1.5 system-ui,sans-serif'});
      const copy=document.createElement('div');
      copy.textContent='Разрешить статистику? Она покажет, где люди застревают в демо или при покупке. ';
      const policy=document.createElement('a');policy.href='./privacy.html#site-analytics';policy.textContent='Подробнее';policy.style.color='#ffbddc';copy.append(policy);
      banner.append(copy);
      for (const [value,label] of [['yes','Разрешить'],['no','Нет, спасибо']]) {
        const button=document.createElement('button');button.type='button';button.textContent=label;
        Object.assign(button.style,{margin:'9px 9px 0 0',padding:'7px 12px',borderRadius:'9px',border:'1px solid #ae7891',cursor:'pointer',
          background:value==='yes'?'#ffbddc':'transparent',color:value==='yes'?'#281521':'#ffedf6',font:'inherit'});
        button.addEventListener('click',()=>{
          try{
            localStorage.setItem(preference,value);
            if(value==='no')sessionStorage.removeItem(journey);
          }catch{}
          banner.remove();banner=null;
          if(value==='yes'){
            emit('page_view');
            if(isCheckout(currentUrl))tracked('checkout_view',checkoutSource(currentUrl,'purchase_page'));
            try{window.vdvoemAnalyticsLink(sessionStorage.getItem('vdvoem.preview.token'));}catch{}
          }
        });
        banner.append(button);
      }
      document.body.append(banner);
    }
    const footer=document.querySelector('footer');
    if(footer){
      const button=document.createElement('button');button.type='button';button.textContent='Настройки статистики';
      Object.assign(button.style,{color:'inherit',background:'none',border:0,textDecoration:'underline',cursor:'pointer',
        padding:'8px',font:'12px system-ui,sans-serif'});
      button.addEventListener('click',show);
      footer.append(button);
    }
    if(choice()===null)show();
  }

  window.vdvoemTrack = function (name, properties = {}) {
    if (!allowed.has(name)) return;
    const safe = {
      event: name,
      source: String(properties.source || 'website').slice(0, 48)
    };
    if (name === 'purchase_confirmed') {
      safe.payment_mode = 'unverified';
      // A server-reported "paid" response may represent a TEST payment.
      // Do not classify as real revenue until server mode is verified.
    }
    tracked(name,safe.source);
    document.dispatchEvent(new CustomEvent('vdvoem:analytics', { detail: safe }));
    if (Array.isArray(window.dataLayer)) {
      window.dataLayer.push({ event: 'vdvoem_' + name, source: safe.source, payment_mode: safe.payment_mode });
    }
  };
  const isCheckout = url => url.origin === location.origin &&
    /\/(?:secure-)?purchase\.html$/.test(url.pathname);
  const checkoutSource = (url, fallback) => {
    const source = url.searchParams.get('checkout_source');
    return source === 'direct' || source === 'after_demo' ? source : fallback;
  };
  const currentUrl = new URL(location.href);
  document.addEventListener('click', event => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest('[data-start-demo]')) {
      window.vdvoemTrack('demo_start', { source: 'landing' });
      return;
    }
    if (target.closest('#buy')) {
      window.vdvoemTrack('checkout_start', { source: checkoutSource(currentUrl, 'purchase_page') });
      return;
    }
    const anchor = target.closest('a[href]');
    if (!anchor) return;
    const href = anchor.getAttribute('href') || '';
    try {
      const url = new URL(href, location.href);
      if (url.hostname === 't.me' && url.pathname.toLowerCase().includes('vdvoemnalegkebot')) {
        window.vdvoemTrack('telegram_open', { source: 'landing' });
      } else if (isCheckout(url)) {
        window.vdvoemTrack('checkout_click', { source: checkoutSource(url, 'website') });
      }
    } catch {}
  }, { passive: true });
  if (isCheckout(currentUrl)) {
    window.vdvoemTrack('checkout_view', { source: checkoutSource(currentUrl, 'purchase_page') });
  }
  setupPrivacy();
  emit('page_view');
})();
