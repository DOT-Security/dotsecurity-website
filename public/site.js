/* DOT Security site — shared behavior
   Production notes:
   - GA4: load gtag in <head> (Next.js: @next/third-parties GoogleAnalytics). Events below push to window.dataLayer.
   - Forms: POST JSON to /api/lead (Cloudflare Worker) which creates a Halo ticket.
       lead_type "client"  → Halo ticket type "Client interest (website)"
       lead_type "partner" → Halo ticket type "Partner interest (website)"
     The Worker holds the Halo API credentials; never expose them in the browser. */
(function(){
  window.dataLayer = window.dataLayer || [];
  function track(event, params){ try{ if(window.gtag) gtag('event', event, params||{}); }catch(e){} }

  /* Page jumps. The viewer may restore an old scroll position or drop the #hash between pages,
     so: remember the target before leaving, take manual control of scroll on arrival,
     and skip the jump when the target is already visible on first view (desktop forms). */
  try{ if('scrollRestoration' in history) history.scrollRestoration='manual'; }catch(e){}
  var KEY='dot-jump';
  function headerH(){ var h=document.querySelector('.site-header'); return h?h.offsetHeight:0; }
  var arrivalHash=location.hash;
  if(!arrivalHash||arrivalHash.length<2){ try{ arrivalHash=sessionStorage.getItem(KEY)||''; }catch(e){ arrivalHash=''; } }
  try{ sessionStorage.removeItem(KEY); }catch(e){}
  var userScrolled=false;
  ['wheel','touchstart','keydown'].forEach(function(ev){ window.addEventListener(ev,function(){userScrolled=true;},{passive:true,once:true}); });
  function target(){
    var hash=arrivalHash;
    return hash&&hash.length>1?document.getElementById(decodeURIComponent(hash.slice(1))):null;
  }
  function settle(){
    if(userScrolled) return;
    var el=target();
    if(!el){ window.scrollTo(0,0); return; }
    var top=el.getBoundingClientRect().top+window.pageYOffset;
    var visible = top + Math.min(el.offsetHeight,320) < window.innerHeight; // already in view at the top of the page
    window.scrollTo(0, visible?0:Math.max(0, top-headerH()-16));
  }
  function arrive(){ settle(); setTimeout(settle,150); setTimeout(settle,500); setTimeout(settle,1200); }
  if(document.readyState==='complete') arrive(); else window.addEventListener('load',arrive);
  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(settle);
  window.addEventListener('hashchange',function(){ arrivalHash=location.hash; userScrolled=false; settle(); });
  document.addEventListener('click',function(e){
    var a=e.target.closest('a[href]'); if(!a) return;
    var href=a.getAttribute('href'); var i=href.indexOf('#');
    var page=i>=0?href.slice(0,i):href, hash=i>=0?href.slice(i):'';
    var here=location.pathname;
    if(hash && (page===''||page===here)){
      e.preventDefault();
      var el=document.getElementById(hash.slice(1));
      if(el) window.scrollTo({top:el.getBoundingClientRect().top+window.pageYOffset-headerH()-16,behavior:'smooth'});
      var hdr=document.querySelector('.site-header'); if(hdr) hdr.setAttribute('data-menu','closed');
      return;
    }
    try{ if(hash) sessionStorage.setItem(KEY,hash); else sessionStorage.removeItem(KEY); }catch(err){}
  });

  /* Mobile menu */
  var header=document.querySelector('.site-header');
  var menuBtn=document.querySelector('.menu-btn');
  if(menuBtn&&header){
    menuBtn.addEventListener('click',function(){
      var open=header.getAttribute('data-menu')==='open';
      header.setAttribute('data-menu',open?'closed':'open');
      menuBtn.setAttribute('aria-expanded',String(!open));
    });
  }

  /* Services dropdown */
  document.querySelectorAll('.dd').forEach(function(dd){
    var btn=dd.querySelector('button');
    function set(v){dd.setAttribute('data-open',String(v));btn.setAttribute('aria-expanded',String(v));}
    btn.addEventListener('click',function(e){e.stopPropagation();set(dd.getAttribute('data-open')!=='true');});
    dd.addEventListener('keydown',function(e){if(e.key==='Escape'){set(false);btn.focus();}});
    document.addEventListener('click',function(e){if(!dd.contains(e.target))set(false);});
  });

  /* Insights filters */
  var filters=document.querySelector('.filters');
  if(filters){
    filters.addEventListener('click',function(e){
      var b=e.target.closest('button'); if(!b) return;
      filters.querySelectorAll('button').forEach(function(x){x.setAttribute('aria-pressed',String(x===b));});
      var f=b.getAttribute('data-filter');
      document.querySelectorAll('.posts [data-type]').forEach(function(card){
        card.hidden = !(f==='all' || card.getAttribute('data-type')===f);
      });
    });
  }

  /* CTA click tracking */
  document.addEventListener('click',function(e){
    var a=e.target.closest('a[data-cta]'); if(a) track('cta_click',{cta:a.getAttribute('data-cta')});
  });

})();

/* ===== Scroll effects + interactive outcome ring ===== */
(function(){
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;

  /* 1) Reveal-on-scroll for content that starts below the fold */
  if(hasIO && !reduce){
    var sel = '.section-head,.trigger,.pillar,.prog,.modular,.svc-card,.why-list li,.quote-card,.post-card,.diff,.steps li,.cat,.program,.table-wrap,.faq details,.final-cta .wrap > *,.split > .stack,.outcome-list li';
    var vh = window.innerHeight;
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(en){ if(en.isIntersecting){ en.target.classList.remove('pre'); io.unobserve(en.target); } });
    },{threshold:0.12, rootMargin:'0px 0px -6% 0px'});
    document.querySelectorAll(sel).forEach(function(el){
      if(el.getBoundingClientRect().top < vh*0.92) return;      // visible on load: leave as is
      var sibs = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
      el.style.setProperty('--rd', Math.min(sibs, 5)*90 + 'ms');
      el.classList.add('rv','pre'); io.observe(el);
    });
  }

  /* 1b) "Where most providers stop / A DOT program" lines: draw when they reach the middle of the screen, replay on return */
  var scope = document.querySelector('.pillars-scope');
  if(scope && hasIO && !reduce){
    scope.classList.add('pre');
    new IntersectionObserver(function(es){ es.forEach(function(en){
      if(en.isIntersecting) scope.classList.remove('pre');
      else if(en.boundingClientRect.top > 0) scope.classList.add('pre');   // reset only when it drops back below
    }); },{rootMargin:'0px 0px -40% 0px', threshold:0}).observe(scope);
  }

  /* 1c) Proof stats roll like an odometer when they scroll into view */
  document.querySelectorAll('.proof b').forEach(function(b){
    b.querySelectorAll('[data-count]').forEach(function(sp){ sp.replaceWith(document.createTextNode(sp.textContent)); });
    var txt = b.textContent, k = 0;
    function span(parent, text){ var s = document.createElement('span'); if(text != null) s.textContent = text; parent.appendChild(s); return s; }
    b.textContent = '';
    for(var i = 0; i < txt.length; i++){ var ch = txt[i], cell = span(b);
      cell.setAttribute('aria-hidden', 'true');
      if(/[0-9]/.test(ch)){ cell.className = 'odo'; cell.style.setProperty('--d', (k++ * 90) + 'ms'); cell.style.setProperty('--to', 10 + +ch);
        var col = span(cell); col.className = 'odo-s';
        for(var n = 0; n <= 10 + +ch; n++) span(col, n % 10); }
      else cell.textContent = ch === ' ' ? '\u00a0' : ch; }
    b.setAttribute('aria-label', txt); b.classList.add('odo-wrap');
  });
  var proof = document.querySelector('.proof');
  if(proof){ if(hasIO && !reduce){ var rollT = 0;
      new IntersectionObserver(function(es){ es.forEach(function(en){
        clearTimeout(rollT);
        if(en.isIntersecting) rollT = setTimeout(function(){ proof.classList.add('roll'); }, 450);   // replays every time it comes back into view
        else proof.classList.remove('roll');
      }); },{threshold:.6}).observe(proof); } else proof.classList.add('roll','instant'); }

  /* 2) Count-up numbers */
  function countUp(el){
    var to = +el.getAttribute('data-count'), t0 = null, dur = 1100;
    if(reduce){ el.textContent = to; return; }
    function step(ts){ if(!t0) t0 = ts; var k = Math.min(1,(ts-t0)/dur); el.textContent = Math.round(to*(1-Math.pow(1-k,3))); if(k<1) requestAnimationFrame(step); }
    el.textContent = '0'; requestAnimationFrame(step);
  }
  var counters = document.querySelectorAll('[data-count]:not(.proof [data-count])');
  if(counters.length){
    if(hasIO){ var cio = new IntersectionObserver(function(es){ es.forEach(function(en){ if(en.isIntersecting){ countUp(en.target); cio.unobserve(en.target); } }); },{threshold:0.6}); counters.forEach(function(c){ cio.observe(c); }); }
  }

  /* 3) Hero parallax */
  var hero = document.querySelector('.hero'), hc = document.querySelector('.hero-copy'), hv = document.querySelector('.hero-visual');
  if(hero && hc && hv && !reduce){
    var ticking = false;
    window.addEventListener('scroll', function(){
      if(ticking) return; ticking = true;
      requestAnimationFrame(function(){
        var y = Math.min(window.pageYOffset, hero.offsetHeight);
        hv.style.transform = y > 0 ? 'translateY(' + Math.round(y*-0.12) + 'px)' : '';
        hc.style.transform = y > 0 ? 'translateY(' + Math.round(y*0.10) + 'px)' : '';
        hc.style.opacity = String(Math.max(0, 1 - y/(hero.offsetHeight*0.9)));
        ticking = false;
      });
    }, {passive:true});
  }

  /* 3b) SOC footage: open-up on scroll, pause/play control, respect reduced motion, pause off-screen */
  Array.prototype.forEach.call(document.querySelectorAll('.sf-toggle'), function(btn){
    if(btn.closest('[data-chapters]')) return;
    var v = btn.parentNode.querySelector('video'); if(!v) return;
    function set(paused){ btn.textContent = paused ? 'Play' : 'Pause'; btn.setAttribute('aria-label', (paused ? 'Play' : 'Pause') + ' background video'); }
    btn.addEventListener('click', function(){ if(v.paused){ v.play(); v.dataset.user=''; set(false); } else { v.pause(); v.dataset.user='paused'; set(true); } });
    if(reduce){ v.removeAttribute('autoplay'); v.pause(); set(true); }
    if(hasIO) new IntersectionObserver(function(es){ es.forEach(function(en){ if(reduce || v.dataset.user === 'paused') return; if(en.isIntersecting) v.play().catch(function(){}); else v.pause(); }); },{threshold:0.1}).observe(v);
  });
  var sf = document.querySelector('[data-socfilm]');
  if(sf && !reduce){
    var sfTick = false;
    function sfPaint(){ sfTick = false; var r = sf.getBoundingClientRect(), vh = window.innerHeight;
      var p = Math.min(1, Math.max(0, (r.top - vh * 0.1) / (vh * 0.7)));  // 1 = just entering, 0 = settled
      sf.style.setProperty('--sfp', p.toFixed(3)); }
    window.addEventListener('scroll', function(){ if(!sfTick){ sfTick = true; requestAnimationFrame(sfPaint); } }, {passive:true});
    sfPaint();
  }

  /* 3b2) Videos marked data-restart start from the first frame (the building exterior) every time they come into view */
  Array.prototype.forEach.call(document.querySelectorAll('video[data-restart]'), function(v){
    if(!hasIO){ v.play().catch(function(){}); return; }
    var inView = false;
    new IntersectionObserver(function(es){ es.forEach(function(en){
      if(en.isIntersecting && !inView){ inView = true; if(v.dataset.user === 'paused' || reduce) return; try{ v.currentTime = 0; }catch(e){} v.play().catch(function(){}); }
      else if(!en.isIntersecting){ inView = false; v.pause(); }
    }); },{threshold:0.2}).observe(v);
  });

  /* 3c) Home tour: grows to full width as it scrolls in; scene label follows the footage */
  var tour = document.querySelector('[data-tour]');
  if(tour){
    var tm = tour.querySelector('.tour-media'), tv = tour.querySelector('video'), sc = tour.querySelector('.tour-scene');
    if(!reduce){
      var tTick = false;
      function tPaint(){ tTick = false; var r = tm.getBoundingClientRect(), vh = window.innerHeight;
        var p = Math.min(1, Math.max(0, (r.top - 74) / (vh * 0.55))); tour.style.setProperty('--tp', p.toFixed(3)); }
      window.addEventListener('scroll', function(){ if(!tTick){ tTick = true; requestAnimationFrame(tPaint); } }, {passive:true});
      window.addEventListener('resize', tPaint); tPaint();
    }
    var SCENES = [[0,'Our headquarters'],[3,'Entering the SOC'],[6,'Analysts on watch'],[8.6,'The SOC floor, 24/7/365']], lastScene = '';
    if(tv && sc) tv.addEventListener('timeupdate', function(){
      var label = SCENES[0][1]; SCENES.forEach(function(s){ if(tv.currentTime >= s[0]) label = s[1]; });
      if(label !== lastScene){ lastScene = label; sc.classList.add('swap'); setTimeout(function(){ sc.textContent = label; sc.classList.remove('swap'); }, 300); }
    });
  }

  /* 3d) SOC page chapters: sticky footage that cross-fades as each chapter scrolls into the middle */
  var chs = document.querySelector('[data-chapters]');
  if(chs){
    var cSteps = Array.prototype.slice.call(chs.querySelectorAll('.ch-step')), cMedia = Array.prototype.slice.call(chs.querySelectorAll('.ch-media')), cBtn = chs.querySelector('.sf-toggle'), cUser = false, cCur = -1;
    function cShow(i){ if(i === cCur) return; cCur = i;
      cSteps.forEach(function(s, k){ s.classList.toggle('on', k === i); });
      cMedia.forEach(function(m, k){ var on = k === i, v = m.querySelector('video'); m.classList.toggle('on', on);
        if(v){ if(on && !reduce && !cUser){ v.currentTime = 0; v.play().catch(function(){}); } else if(!on) v.pause(); } }); }
    if(cBtn) cBtn.addEventListener('click', function(){ var v = cMedia[cCur] && cMedia[cCur].querySelector('video'); if(!v) return;
      if(v.paused){ cUser = false; v.play(); cBtn.textContent = 'Pause'; } else { cUser = true; v.pause(); cBtn.textContent = 'Play'; } });
    if(reduce && cBtn) cBtn.textContent = 'Play';
    if(hasIO){ var cio = new IntersectionObserver(function(es){ es.forEach(function(en){ if(en.isIntersecting) cShow(+en.target.getAttribute('data-ch')); }); },{rootMargin:'-45% 0px -45% 0px'});
      cSteps.forEach(function(s){ cio.observe(s); }); }
    cShow(0);
  }

  /* 4) Outcome wheel: auto-advances every few seconds; hover or click a segment or dot to choose */
  var wh = document.querySelector('[data-wheel]');
  if(wh){
    var wsegs = [].slice.call(wh.querySelectorAll('.wseg')), wpanes = [].slice.call(wh.querySelectorAll('.wpane')), wdots = [].slice.call(wh.querySelectorAll('.wdot'));
    var wcur = 0, wtimer = null, wstop = false, whov = false, wvis = false;
    function wshow(n){ wcur = n;
      wsegs.forEach(function(s){ s.classList.toggle('on', +s.dataset.i === n); });
      wpanes.forEach(function(p){ p.classList.toggle('on', +p.dataset.i === n); });
      wdots.forEach(function(d){ var on = +d.dataset.i === n; d.classList.toggle('on', on); d.setAttribute('aria-selected', on); var b = d.querySelector('i'); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; });
      wh.classList.toggle('auto', !wstop && !reduce); }
    function wtick(){ clearTimeout(wtimer); if(wstop || reduce) return; wtimer = setTimeout(function(){ if(wvis && !whov) wshow((wcur + 1) % 5); wtick(); }, 4500); }
    function pick(n){ wstop = true; wshow(n); clearTimeout(wtimer); }
    wsegs.concat(wdots).forEach(function(el){ var n = +el.dataset.i;
      el.addEventListener('click', function(){ pick(n); });
      el.addEventListener('mouseenter', function(){ if(el.classList.contains('wseg')){ whov = true; wshow(n); } });
      el.addEventListener('mouseleave', function(){ whov = false; });
      el.addEventListener('keydown', function(e){ if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); pick(n); } }); });
    if(hasIO) new IntersectionObserver(function(es){ wvis = es[0].isIntersecting; },{threshold:.35}).observe(wh); else wvis = true;
    wshow(0); wtick();
  }
})();
