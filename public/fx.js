/* DOT Security interactive canvas pieces: hero dot field, threat globe, signal burst, pillar minis.
   Every piece: retina-aware, pauses off-screen, reacts to the pointer, and renders one still frame for reduced motion. */
(function(){
  'use strict';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var BLUE = [18,50,245], GREEN = [0,255,189], LAV = [142,157,251], NAVY = [32,38,53];
  function rgba(c, a){ return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }

  /* Generic runner: sizes the canvas to its box, tracks the pointer, runs draw(t) only while visible */
  function run(canvas, opts){
    var ctx = canvas.getContext('2d'), dpr = Math.min(window.devicePixelRatio || 1, 2);
    var st = { w: 0, h: 0, mx: -9999, my: -9999, inside: false, t: 0, ctx: ctx, canvas: canvas };
    var host = opts.host || canvas, visible = false, raf = 0, last = 0;
    function size(){ var r = canvas.getBoundingClientRect(); st.w = r.width; st.h = r.height;
      canvas.width = Math.max(1, Math.round(r.width * dpr)); canvas.height = Math.max(1, Math.round(r.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); if(opts.resize) opts.resize(st); if(reduce || !visible) frame(performance.now(), true); }
    function frame(now, once){
      var dt = Math.min(50, now - (last || now)); last = now; st.t += dt / 1000;
      ctx.clearRect(0, 0, st.w, st.h); opts.draw(st, dt / 1000);
      if(!once && visible && !reduce) raf = requestAnimationFrame(frame);
    }
    host.addEventListener('pointermove', function(e){ var r = canvas.getBoundingClientRect(); st.mx = e.clientX - r.left; st.my = e.clientY - r.top; st.inside = true; });
    host.addEventListener('pointerleave', function(){ st.inside = false; st.mx = st.my = -9999; });
    if('ResizeObserver' in window) new ResizeObserver(size).observe(canvas); else window.addEventListener('resize', size);
    if('IntersectionObserver' in window){
      new IntersectionObserver(function(es){ es.forEach(function(en){ var was = visible; visible = en.isIntersecting;
        if(visible && !was && !reduce){ last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); }
        if(!visible) cancelAnimationFrame(raf); }); }, { rootMargin: '80px' }).observe(canvas);
    } else { visible = true; }
    size(); if(opts.init) opts.init(st);
    if(reduce) frame(performance.now() + 4000, true);
    return st;
  }

  /* 1) Hero dot field: a quiet grid that wakes up around the cursor; random "pings" get caught */
  function heroField(canvas){
    var dots = [], pings = [], nextPing = 0, SP = 26;
    run(canvas, {
      host: canvas.parentElement,
      resize: function(s){ dots = []; for(var y = SP/2; y < s.h; y += SP) for(var x = SP/2; x < s.w; x += SP) dots.push({ x: x, y: y, ox: 0, oy: 0, a: 0 }); },
      draw: function(s, dt){
        var ctx = s.ctx, t = s.t, R = 120;
        if(t > nextPing && dots.length){ var d = dots[(Math.random() * dots.length) | 0]; if(d.y < s.h * 0.2 || d.y > s.h * 0.84 || (d.x > s.w * 0.44 && d.x < s.w * 0.53)){ pings.push({ x: d.x, y: d.y, age: 0, caught: Math.random() < 0.85 }); } nextPing = t + 0.35 + Math.random() * 0.6; }
        for(var i = 0; i < dots.length; i++){
          var d = dots[i], dx = d.x - s.mx, dy = d.y - s.my, dist = Math.sqrt(dx*dx + dy*dy), k = dist < R ? 1 - dist / R : 0;
          var push = k * k * 5, tx = dist ? dx / dist * push : 0, ty = dist ? dy / dist * push : 0;
          d.ox += (tx - d.ox) * 0.12; d.oy += (ty - d.oy) * 0.12;
          var wave = 0.5 + 0.5 * Math.sin(t * 0.9 - d.x * 0.006 - d.y * 0.004);
          var fade = Math.min(1, Math.max(0, (d.x / s.w - 0.25) * 1.6));
          var a = (0.06 + wave * 0.08) * fade + k * k * 0.22, r = 1 + k * 0.6;
          ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(d.x + d.ox, d.y + d.oy, r, 0, 6.283); ctx.fill();
        }
        for(var j = pings.length - 1; j >= 0; j--){
          var p = pings[j]; p.age += dt; var u = p.age / 1.6; if(u >= 1){ pings.splice(j, 1); continue; }
          var col = p.caught && u > 0.45 ? GREEN : [255,255,255];
          ctx.strokeStyle = rgba(col, (1 - u) * 0.8); ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3 + u * 22, 0, 6.283); ctx.stroke();
          ctx.fillStyle = rgba(col, 1 - u); ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, 6.283); ctx.fill();
        }
      }
    });
  }

  /* 2) Threat globe: land as dots, signals arc in from around the world to the US SOC, drag to spin */
  function globe(canvas){
    var raw = window.DOT_LAND || [], land = [];
    for(var i = 0; i < raw.length; i += 2) land.push([raw[i] / 10 * Math.PI / 180, raw[i+1] / 10 * Math.PI / 180]);
    var SOC = [42.24 * Math.PI / 180, -87.92 * Math.PI / 180];
    var gBase = null, lon0 = -100 * Math.PI / 180, lat0 = 0.38, vel = 0.12, drag = null, arcs = [], rings = [], nextArc = 0;
    function proj(lat, lon, R, cx, cy, lift){
      var cl = Math.cos(lat), x = cl * Math.sin(lon - lon0), y = Math.cos(lat0) * Math.sin(lat) - Math.sin(lat0) * cl * Math.cos(lon - lon0);
      var z = Math.sin(lat0) * Math.sin(lat) + Math.cos(lat0) * cl * Math.cos(lon - lon0), m = R * (1 + (lift || 0));
      return [cx + x * m, cy - y * m, z];
    }
    function slerp(a, b, u){ // great-circle interpolation between [lat,lon] points
      var A = [Math.cos(a[0]) * Math.cos(a[1]), Math.cos(a[0]) * Math.sin(a[1]), Math.sin(a[0])], B = [Math.cos(b[0]) * Math.cos(b[1]), Math.cos(b[0]) * Math.sin(b[1]), Math.sin(b[0])];
      var d = Math.acos(Math.max(-1, Math.min(1, A[0]*B[0] + A[1]*B[1] + A[2]*B[2]))) || 1e-6, s1 = Math.sin((1 - u) * d) / Math.sin(d), s2 = Math.sin(u * d) / Math.sin(d);
      var x = A[0]*s1 + B[0]*s2, y = A[1]*s1 + B[1]*s2, z = A[2]*s1 + B[2]*s2; return [Math.atan2(z, Math.sqrt(x*x + y*y)), Math.atan2(y, x)];
    }
    canvas.addEventListener('pointerdown', function(e){ drag = { x: e.clientX, y: e.clientY, lon: lon0, lat: lat0 }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('grabbing'); });
    canvas.addEventListener('pointermove', function(e){ if(!drag) return; var nl = drag.lon - (e.clientX - drag.x) * 0.006; vel = (nl - lon0) * 60 * 0.5; lon0 = nl; lat0 = Math.max(-0.6, Math.min(0.9, drag.lat + (e.clientY - drag.y) * 0.004)); });
    function end(){ drag = null; canvas.classList.remove('grabbing'); }
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    run(canvas, {
      draw: function(s, dt){
        var ctx = s.ctx, R = Math.min(s.w, s.h) * 0.42, cx = s.w / 2, cy = s.h / 2;
        if(!drag){
          if(s.inside){   // direct follow: the globe turns with the cursor, no momentum
            if(gBase === null) gBase = lon0 + ((s.mx - s.w / 2) / (s.w / 2)) * 1.3;
            var nx = (s.mx - s.w / 2) / (s.w / 2), ny = (s.my - s.h / 2) / (s.h / 2);
            lon0 += ((gBase - nx * 1.3) - lon0) * 0.35; lat0 += ((0.38 + ny * 0.45) - lat0) * 0.35; vel = 0;
          } else {
            if(gBase !== null){ gBase = null; }
            vel += (0.12 - vel) * 0.03; lon0 += vel * dt; lat0 += (0.38 - lat0) * 0.03;
          }
        }
        var halo = ctx.createRadialGradient(cx, cy, R * 0.85, cx, cy, R * 1.25);
        halo.addColorStop(0, 'rgba(18,50,245,0.07)'); halo.addColorStop(1, 'rgba(18,50,245,0)');
        ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, R * 1.25, 0, 6.283); ctx.fill();
        ctx.fillStyle = 'rgba(18,50,245,0.035)'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.fill();
        for(var i = 0; i < land.length; i++){
          var p = proj(land[i][0], land[i][1], R, cx, cy), z = p[2];
          if(z < -0.05){ ctx.fillStyle = 'rgba(142,157,251,0.10)'; ctx.fillRect(p[0], p[1], 1.2, 1.2); continue; }
          var dx = p[0] - s.mx, dy = p[1] - s.my, k = Math.max(0, 1 - Math.sqrt(dx*dx + dy*dy) / 70);
          var r = 0.8 + z * 1.0 + k * 1.6, a = 0.25 + z * 0.65;
          ctx.fillStyle = k > 0.05 ? 'rgba(' + (18 + (0 - 18) * k | 0) + ',' + (50 + (255 - 50) * k | 0) + ',' + (245 + (189 - 245) * k | 0) + ',' + Math.min(1, a + k) + ')' : rgba(BLUE, a.toFixed(3));
          ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 6.283); ctx.fill();
        }
        // spawn signals from land points that face the viewer
        if(s.t > nextArc){ for(var tries = 0; tries < 12; tries++){ var o = land[(Math.random() * land.length) | 0], po = proj(o[0], o[1], R, cx, cy);
            if(po[2] > 0.15 && Math.abs(o[1] - SOC[1]) > 0.5){ arcs.push({ from: o, age: 0, dur: 1.8 + Math.random() * 1.2 }); rings.push({ ll: o, age: 0, kind: 0 }); break; } }
          nextArc = s.t + 0.22 + Math.random() * 0.35; }
        var soc = proj(SOC[0], SOC[1], R, cx, cy);
        for(var j = arcs.length - 1; j >= 0; j--){
          var A = arcs[j]; A.age += dt; var u = A.age / A.dur; if(u >= 1.25){ arcs.splice(j, 1); continue; }
          if(u >= 1 && !A.hit){ A.hit = true; rings.push({ ll: SOC, age: 0, kind: 1 }); }
          var head = Math.min(1, u), tail = Math.max(0, head - 0.35), steps = 28;
          ctx.lineWidth = 2;
          for(var q = 0; q < steps; q++){
            var u1 = tail + (head - tail) * q / steps, u2 = tail + (head - tail) * (q + 1) / steps;
            var l1 = slerp(A.from, SOC, u1), l2 = slerp(A.from, SOC, u2);
            var p1 = proj(l1[0], l1[1], R, cx, cy, Math.sin(Math.PI * u1) * 0.22), p2 = proj(l2[0], l2[1], R, cx, cy, Math.sin(Math.PI * u2) * 0.22);
            if(p1[2] < -0.2 && Math.sin(Math.PI * u1) < 0.3) continue;
            var fadeOut = u > 1 ? Math.max(0, 1 - (u - 1) * 4) : 1;
            ctx.strokeStyle = rgba(BLUE, (q / steps) * 0.95 * fadeOut); ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke();
          }
          if(u < 1){ var hl = slerp(A.from, SOC, head), hp = proj(hl[0], hl[1], R, cx, cy, Math.sin(Math.PI * head) * 0.22);
            ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hp[0], hp[1], 2.4, 0, 6.283); ctx.fill();
            ctx.strokeStyle = rgba(BLUE, 0.9); ctx.lineWidth = 1.2; ctx.stroke(); }
        }
        for(var k2 = rings.length - 1; k2 >= 0; k2--){
          var g = rings[k2]; g.age += dt; var v = g.age / (g.kind ? 1.1 : 0.9); if(v >= 1){ rings.splice(k2, 1); continue; }
          var pr = proj(g.ll[0], g.ll[1], R, cx, cy); if(pr[2] < 0) continue;
          ctx.strokeStyle = rgba(g.kind ? GREEN : LAV, (1 - v) * 0.9); ctx.lineWidth = g.kind ? 2 : 1.2;
          ctx.beginPath(); ctx.arc(pr[0], pr[1], 3 + v * (g.kind ? 22 : 10), 0, 6.283); ctx.stroke();
        }
        if(soc[2] > 0){ // the SOC beacon
          ctx.fillStyle = rgba(GREEN, 0.25 + 0.15 * Math.sin(s.t * 3)); ctx.beginPath(); ctx.arc(soc[0], soc[1], 9, 0, 6.283); ctx.fill();
          ctx.fillStyle = '#00FFBD'; ctx.beginPath(); ctx.arc(soc[0], soc[1], 4, 0, 6.283); ctx.fill();
          ctx.strokeStyle = '#202635'; ctx.lineWidth = 1.5; ctx.stroke();
        }
      }
    });
  }

  /* 3) Signal burst: hundreds of rays fan out from one point and lean toward the cursor */
  function burst(canvas){
    var rays = [];
    run(canvas, {
      host: canvas.parentElement,
      resize: function(s){ rays = []; var n = Math.round(Math.min(260, s.w / 5));
        for(var i = 0; i < n; i++){ var ang = Math.PI + 0.12 + Math.random() * (Math.PI - 0.24); rays.push({ ang: ang, len: 0.35 + Math.pow(Math.random(), 0.7) * 0.75, ph: Math.random() * 6.28, sp: 0.4 + Math.random() * 0.8, dot: Math.random() < 0.6, mid: Math.random() < 0.25, g: Math.random() < 0.05, w: Math.random() < 0.15 ? 1.2 : 0.6 }); } },
      draw: function(s){
        var ctx = s.ctx, ox = s.w * 0.78 + (s.inside ? (s.mx - s.w * 0.78) * 0.08 : 0), oy = s.h + 30, L = Math.max(s.h * 1.05, s.w * 0.45);
        var mAng = s.inside ? Math.atan2(s.my - oy, s.mx - ox) : -99;
        for(var i = 0; i < rays.length; i++){
          var r = rays[i], da = Math.abs(r.ang - mAng), near = mAng > -50 ? Math.max(0, 1 - da / 0.18) : 0;
          var len = L * r.len * (0.92 + 0.08 * Math.sin(s.t * r.sp + r.ph)) * (1 + near * 0.12);
          var ex = ox + Math.cos(r.ang) * len, ey = oy + Math.sin(r.ang) * len;
          var gr = ctx.createLinearGradient(ox, oy, ex, ey); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, r.g ? rgba(GREEN, 0.5 + near * 0.5) : 'rgba(255,255,255,' + (0.22 + near * 0.6) + ')');
          ctx.strokeStyle = gr; ctx.lineWidth = r.w + near; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ex, ey); ctx.stroke();
          if(r.dot){ var tw = 0.45 + 0.55 * Math.abs(Math.sin(s.t * r.sp * 1.7 + r.ph)); ctx.fillStyle = rgba(r.g ? GREEN : [255,255,255], Math.min(1, tw * 0.8 + near));
            ctx.beginPath(); ctx.arc(ex, ey, (r.w > 1 ? 2.4 : 1.6) + near * 1.5, 0, 6.283); ctx.fill(); }
          if(r.mid){ var mx2 = ox + Math.cos(r.ang) * len * 0.62, my2 = oy + Math.sin(r.ang) * len * 0.62; ctx.fillStyle = rgba(LAV, 0.5); ctx.beginPath(); ctx.arc(mx2, my2, 1.3, 0, 6.283); ctx.fill(); }
        }
      }
    });
  }

  /* 4) Pillar minis */
  function defendMini(canvas){ // signals rush in; the shield follows your cursor and stops them
    var parts = [], sparks = [], cx = 0, cy = 0, hit = 0, next = 0;
    run(canvas, {
      init: function(s){ cx = s.w / 2; cy = s.h / 2; },
      draw: function(s, dt){
        var ctx = s.ctx, tx = s.inside ? s.mx : s.w / 2, ty = s.inside ? s.my : s.h / 2, R = 30;
        cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08;
        if(s.t > next){ var side = Math.random() * 6.283, d = Math.max(s.w, s.h) * 0.7; parts.push({ x: s.w / 2 + Math.cos(side) * d, y: s.h / 2 + Math.sin(side) * d, v: 70 + Math.random() * 60 }); next = s.t + 0.12 + Math.random() * 0.2; }
        for(var i = parts.length - 1; i >= 0; i--){ var p = parts[i], dx = cx - p.x, dy = cy - p.y, dist = Math.sqrt(dx*dx + dy*dy);
          if(dist < R + 3){ for(var k = 0; k < 6; k++){ var a = Math.atan2(-dy, -dx) + (Math.random() - 0.5) * 1.6; sparks.push({ x: p.x, y: p.y, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, age: 0 }); } parts.splice(i, 1); hit = 1; continue; }
          var px = p.x, py = p.y; p.x += dx / dist * p.v * dt; p.y += dy / dist * p.v * dt;
          ctx.strokeStyle = rgba(LAV, 0.5); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px - dx / dist * 8, py - dy / dist * 8); ctx.lineTo(p.x, p.y); ctx.stroke();
          ctx.fillStyle = rgba(NAVY, 0.8); ctx.beginPath(); ctx.arc(p.x, p.y, 1.8, 0, 6.283); ctx.fill(); }
        for(var j = sparks.length - 1; j >= 0; j--){ var sp = sparks[j]; sp.age += dt; if(sp.age > 0.5){ sparks.splice(j, 1); continue; } sp.x += sp.vx * dt; sp.y += sp.vy * dt;
          ctx.fillStyle = rgba(GREEN, 1 - sp.age * 2); ctx.fillRect(sp.x, sp.y, 2, 2); }
        hit *= 0.9;
        ctx.fillStyle = rgba(BLUE, 0.06 + hit * 0.1); ctx.beginPath(); ctx.arc(cx, cy, R + hit * 4, 0, 6.283); ctx.fill();
        ctx.strokeStyle = rgba(BLUE, 0.9); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, R + hit * 4, 0, 6.283); ctx.stroke();
        ctx.strokeStyle = rgba(BLUE, 0.25); ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.arc(cx, cy, R + 10, s.t, s.t + 6.283); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = rgba(BLUE, 1); ctx.beginPath(); ctx.arc(cx, cy, 4, 0, 6.283); ctx.fill();
      }
    });
  }
  function planMini(canvas){ // scattered dots fall into an orderly plan; a scan line checks them off; your cursor stirs them up
    var dots = [], cols = 12, rows = 4;
    run(canvas, {
      resize: function(s){ dots = []; var gx = s.w * 0.12, gw = s.w * 0.76, gy = s.h * 0.24, gh = s.h * 0.52;
        for(var r = 0; r < rows; r++) for(var c = 0; c < cols; c++) dots.push({ hx: gx + gw * c / (cols - 1), hy: gy + gh * r / (rows - 1), x: Math.random() * s.w, y: Math.random() * s.h, sx: Math.random() * s.w, sy: Math.random() * s.h }); },
      draw: function(s){
        var ctx = s.ctx, cyc = s.t % 7, order = cyc < 1.2 ? 0 : Math.min(1, (cyc - 1.2) / 1.6), scan = cyc > 3 ? (cyc - 3) / 3 : -1;
        if(cyc > 6.6) order = 1 - (cyc - 6.6) / 0.4;
        var e = order < 0.5 ? 2 * order * order : 1 - Math.pow(-2 * order + 2, 2) / 2;
        for(var i = 0; i < dots.length; i++){ var d = dots[i], tx = d.sx + (d.hx - d.sx) * e, ty = d.sy + (d.hy - d.sy) * e;
          var dx = tx - s.mx, dy = ty - s.my, dist = Math.sqrt(dx*dx + dy*dy); if(dist < 40){ tx += dx / dist * (40 - dist); ty += dy / dist * (40 - dist); }
          d.x += (tx - d.x) * 0.15; d.y += (ty - d.y) * 0.15;
          var checked = scan >= 0 && d.hx < s.w * (0.12 + 0.76 * scan) && e > 0.95;
          ctx.fillStyle = checked ? rgba(BLUE, 1) : rgba(LAV, 0.7); ctx.beginPath(); ctx.arc(d.x, d.y, checked ? 3.2 : 2.4, 0, 6.283); ctx.fill();
          if(checked && i % cols < cols - 1 && e > 0.95){ var n = dots[i + 1]; if(n.hx < s.w * (0.12 + 0.76 * scan)){ ctx.strokeStyle = rgba(BLUE, 0.35); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(n.x, n.y); ctx.stroke(); } } }
        if(scan >= 0 && scan <= 1){ var x = s.w * (0.12 + 0.76 * scan); ctx.strokeStyle = rgba(GREEN, 0.9); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, s.h * 0.14); ctx.lineTo(x, s.h * 0.86); ctx.stroke(); }
      }
    });
  }
  function guideMini(canvas){ // a constellation of experts; your cursor becomes a node they connect to
    var nodes = [];
    run(canvas, {
      resize: function(s){ nodes = []; for(var i = 0; i < 18; i++) nodes.push({ x: Math.random() * s.w, y: Math.random() * s.h, vx: (Math.random() - 0.5) * 18, vy: (Math.random() - 0.5) * 18, big: i < 3 }); },
      draw: function(s, dt){
        var ctx = s.ctx, i, j;
        for(i = 0; i < nodes.length; i++){ var n = nodes[i];
          if(s.inside){ var ax = s.mx - n.x, ay = s.my - n.y, ad = Math.sqrt(ax*ax + ay*ay); if(ad < 120 && ad > 30){ n.vx += ax / ad * 12 * dt; n.vy += ay / ad * 12 * dt; } }
          n.vx *= 0.995; n.vy *= 0.995; n.x += n.vx * dt; n.y += n.vy * dt;
          if(n.x < 6 || n.x > s.w - 6) n.vx *= -1; if(n.y < 6 || n.y > s.h - 6) n.vy *= -1;
          n.x = Math.max(6, Math.min(s.w - 6, n.x)); n.y = Math.max(6, Math.min(s.h - 6, n.y)); }
        for(i = 0; i < nodes.length; i++) for(j = i + 1; j < nodes.length; j++){ var dx = nodes[i].x - nodes[j].x, dy = nodes[i].y - nodes[j].y, d = Math.sqrt(dx*dx + dy*dy);
          if(d < 80){ ctx.strokeStyle = rgba(BLUE, (1 - d / 80) * 0.45); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(nodes[i].x, nodes[i].y); ctx.lineTo(nodes[j].x, nodes[j].y); ctx.stroke(); } }
        if(s.inside){ for(i = 0; i < nodes.length; i++){ var mx = nodes[i].x - s.mx, my = nodes[i].y - s.my, md = Math.sqrt(mx*mx + my*my);
            if(md < 120){ ctx.strokeStyle = rgba(GREEN, (1 - md / 120) * 0.9); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(s.mx, s.my); ctx.lineTo(nodes[i].x, nodes[i].y); ctx.stroke(); } }
          ctx.fillStyle = '#00FFBD'; ctx.beginPath(); ctx.arc(s.mx, s.my, 4, 0, 6.283); ctx.fill(); }
        for(i = 0; i < nodes.length; i++){ ctx.fillStyle = nodes[i].big ? rgba(BLUE, 1) : rgba(LAV, 0.9); ctx.beginPath(); ctx.arc(nodes[i].x, nodes[i].y, nodes[i].big ? 4 : 2.4, 0, 6.283); ctx.fill(); }
      }
    });
  }


  /* 5) Outcome minis */
  function radarMini(canvas){ // manage cyber events: a sweep finds signals; each one is handled as the beam passes
    var blips = [], next = 0;
    run(canvas, {
      draw: function(s, dt){
        var ctx = s.ctx, cx = s.w / 2, cy = s.h / 2, R = Math.min(s.w, s.h) * 0.42, ang = (s.t * 1.3) % 6.283;
        ctx.strokeStyle = rgba(LAV, 0.35); ctx.lineWidth = 1;
        for(var r = 1; r <= 3; r++){ ctx.beginPath(); ctx.arc(cx, cy, R * r / 3, 0, 6.283); ctx.stroke(); }
        ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();
        for(var k = 0; k < 24; k++){ var a0 = ang - k * 0.035; ctx.strokeStyle = rgba(BLUE, 0.5 * (1 - k / 24)); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R); ctx.stroke(); }
        if(s.t > next){ var ba = Math.random() * 6.283, br = R * (0.25 + Math.random() * 0.7); blips.push({ x: cx + Math.cos(ba) * br, y: cy + Math.sin(ba) * br, a: ba, age: 0, done: 0 }); next = s.t + 0.5 + Math.random() * 0.6; }
        for(var i = blips.length - 1; i >= 0; i--){ var b = blips[i]; b.age += dt;
          var diff = ((ang - ((b.a + 6.283) % 6.283)) + 6.283) % 6.283; if(!b.done && diff < 0.12 && b.age > 0.3) b.done = 0.001;
          if(b.done){ b.done += dt; if(b.done > 1){ blips.splice(i, 1); continue; }
            ctx.strokeStyle = rgba(GREEN, 1 - b.done); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b.x, b.y, 4 + b.done * 14, 0, 6.283); ctx.stroke();
            ctx.fillStyle = rgba(GREEN, 1 - b.done); ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, 6.283); ctx.fill(); }
          else { var dx = b.x - s.mx, dy = b.y - s.my, near = Math.sqrt(dx*dx + dy*dy) < 26; ctx.fillStyle = rgba(NAVY, 0.85); ctx.beginPath(); ctx.arc(b.x, b.y, near ? 4.5 : 3, 0, 6.283); ctx.fill();
            if(near){ ctx.strokeStyle = rgba(BLUE, 0.9); ctx.lineWidth = 1; ctx.strokeRect(b.x - 9, b.y - 9, 18, 18); } } }
        ctx.fillStyle = rgba(BLUE, 1); ctx.beginPath(); ctx.arc(cx, cy, 4, 0, 6.283); ctx.fill();
      }
    });
  }
  function riskMini(canvas){ // reduce cyber risk: open weaknesses (dark cells) get found and fixed; hover to fix them yourself
    var cells = [], cols = 0, rows = 0, cw = 0, ox = 0, oy = 0, scan = 0;
    run(canvas, {
      resize: function(s){ cw = 14; cols = Math.floor((s.w - 40) / (cw + 4)); rows = Math.floor((s.h - 30) / (cw + 4)); ox = (s.w - cols * (cw + 4)) / 2; oy = (s.h - rows * (cw + 4)) / 2; cells = [];
        for(var i = 0; i < cols * rows; i++) cells.push({ v: Math.random() < 0.28 ? 1 : 0, f: 0 }); },
      draw: function(s, dt){
        var ctx = s.ctx; scan = (s.t * 0.25) % 1.15; var sx = ox + scan * cols * (cw + 4);
        if(Math.random() < dt * 2.2){ var c = cells[(Math.random() * cells.length) | 0]; if(!c.v){ c.v = 1; c.f = 0; } }
        for(var i = 0; i < cells.length; i++){ var c = cells[i], x = ox + (i % cols) * (cw + 4), y = oy + ((i / cols) | 0) * (cw + 4);
          var hov = s.mx > x - 6 && s.mx < x + cw + 6 && s.my > y - 6 && s.my < y + cw + 6;
          if(c.v && (hov || (x < sx && x > sx - (cw + 4) * 1.2 && Math.random() < 0.5))){ c.v = 0; c.f = 1; }
          c.f = Math.max(0, c.f - dt * 1.2);
          ctx.fillStyle = c.v ? rgba(NAVY, 0.85) : (c.f > 0 ? rgba(GREEN, 0.3 + c.f * 0.7) : rgba(LAV, 0.22));
          ctx.fillRect(x, y, cw, cw); }
        if(scan < 1){ ctx.fillStyle = rgba(BLUE, 0.9); ctx.fillRect(sx, oy - 6, 2, rows * (cw + 4) + 8); }
        var open = cells.filter(function(c){ return c.v; }).length / cells.length;
        ctx.fillStyle = rgba(LAV, 0.3); ctx.fillRect(ox, s.h - 10, cols * (cw + 4) - 4, 3); ctx.fillStyle = rgba(BLUE, 1); ctx.fillRect(ox, s.h - 10, (cols * (cw + 4) - 4) * open, 3);
      }
    });
  }
  function pathMini(canvas){ // validate cyber efforts: a tester probes paths through the network; blocked hops prove the controls work
    var nodes = [], edges = [], probe = null;
    function plan(s){ var path = [0], cur = 0; while(nodes[cur].col < 3){ var nx = edges.filter(function(e){ return e[0] === cur; }); var pick = nx[(Math.random() * nx.length) | 0]; cur = pick[1]; path.push(cur); }
      probe = { path: path, seg: 0, u: 0, block: 1 + ((Math.random() * (path.length - 1)) | 0), stopped: 0 }; }
    run(canvas, {
      resize: function(s){ nodes = []; edges = []; var layout = [1, 3, 3, 1];
        layout.forEach(function(n, col){ for(var k = 0; k < n; k++) nodes.push({ col: col, x: s.w * (0.12 + col * 0.25), y: s.h * (n === 1 ? 0.5 : 0.2 + k * 0.3) }); });
        nodes.forEach(function(a, i){ nodes.forEach(function(b, j){ if(b.col === a.col + 1) edges.push([i, j]); }); }); plan(s); },
      draw: function(s, dt){
        var ctx = s.ctx;
        edges.forEach(function(e){ var a = nodes[e[0]], b = nodes[e[1]], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, near = Math.hypot(mx - s.mx, my - s.my) < 40;
          ctx.strokeStyle = rgba(near ? BLUE : LAV, near ? 0.7 : 0.35); ctx.lineWidth = near ? 1.6 : 1; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); });
        var p = probe;
        if(p.stopped){ p.stopped += dt; if(p.stopped > 1.2) plan(s); }
        else { p.u += dt * 1.4; if(p.u >= 1){ p.u = 0; p.seg++; if(p.seg >= p.block){ p.stopped = 0.001; } } }
        for(var q = 0; q < Math.min(p.seg, p.path.length - 1); q++){ var a = nodes[p.path[q]], b = nodes[p.path[q + 1]]; ctx.strokeStyle = rgba(BLUE, 0.9); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
        if(!p.stopped && p.seg < p.path.length - 1){ var a2 = nodes[p.path[p.seg]], b2 = nodes[p.path[p.seg + 1]], hx = a2.x + (b2.x - a2.x) * p.u, hy = a2.y + (b2.y - a2.y) * p.u;
          ctx.strokeStyle = rgba(BLUE, 0.9); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a2.x, a2.y); ctx.lineTo(hx, hy); ctx.stroke();
          ctx.fillStyle = rgba(NAVY, 1); ctx.beginPath(); ctx.arc(hx, hy, 3.5, 0, 6.283); ctx.fill(); }
        nodes.forEach(function(n, i){ var isT = n.col === 3, isS = n.col === 0; ctx.fillStyle = isT ? rgba(NAVY, 1) : '#fff'; ctx.strokeStyle = rgba(BLUE, 1); ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(n.x, n.y, isT || isS ? 7 : 5, 0, 6.283); ctx.fill(); ctx.stroke(); });
        if(p.stopped){ var bn = nodes[p.path[p.block]], k = Math.min(1, p.stopped * 2); ctx.strokeStyle = rgba(GREEN, 1 - p.stopped / 1.3); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(bn.x, bn.y, 7 + k * 10, 0, 6.283); ctx.stroke();
          ctx.strokeStyle = rgba(GREEN, 1); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(bn.x - 4, bn.y); ctx.lineTo(bn.x - 1, bn.y + 3); ctx.lineTo(bn.x + 4, bn.y - 3); ctx.stroke(); }
      }
    });
  }
  function maturityMini(canvas){ // improve cyber maturity: a score climbs quarter by quarter; hover to read it like a chart
    var pts = [0.18, 0.24, 0.31, 0.37, 0.46, 0.52, 0.6, 0.66, 0.73, 0.78, 0.84];
    run(canvas, {
      draw: function(s){
        var ctx = s.ctx, L = 28, Rr = s.w - 20, T = 18, B = s.h - 24, n = pts.length, prog = Math.min(1, (s.t % 7) / 4.5);
        ctx.strokeStyle = rgba(LAV, 0.25); ctx.lineWidth = 1; for(var g = 0; g < 4; g++){ var gy = T + (B - T) * g / 3; ctx.beginPath(); ctx.moveTo(L, gy); ctx.lineTo(Rr, gy); ctx.stroke(); }
        function X(i){ return L + (Rr - L) * i / (n - 1); } function Y(v){ return B - (B - T) * v; }
        var upto = prog * (n - 1), grd = ctx.createLinearGradient(0, T, 0, B); grd.addColorStop(0, rgba(BLUE, 0.18)); grd.addColorStop(1, rgba(BLUE, 0));
        ctx.beginPath(); ctx.moveTo(X(0), B); for(var i = 0; i <= Math.floor(upto); i++) ctx.lineTo(X(i), Y(pts[i]));
        var fi = Math.floor(upto), fr = upto - fi; if(fi < n - 1){ ctx.lineTo(X(fi) + (X(fi + 1) - X(fi)) * fr, Y(pts[fi] + (pts[fi + 1] - pts[fi]) * fr)); }
        var ex = fi < n - 1 ? X(fi) + (X(fi + 1) - X(fi)) * fr : X(n - 1); ctx.lineTo(ex, B); ctx.closePath(); ctx.fillStyle = grd; ctx.fill();
        ctx.strokeStyle = rgba(BLUE, 1); ctx.lineWidth = 2.2; ctx.beginPath(); for(i = 0; i <= fi; i++){ if(i) ctx.lineTo(X(i), Y(pts[i])); else ctx.moveTo(X(i), Y(pts[i])); }
        if(fi < n - 1) ctx.lineTo(ex, Y(pts[fi] + (pts[fi + 1] - pts[fi]) * fr)); ctx.stroke();
        for(i = 0; i <= fi; i += 2){ ctx.fillStyle = '#fff'; ctx.strokeStyle = rgba(BLUE, 1); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X(i), Y(pts[i]), 3, 0, 6.283); ctx.fill(); ctx.stroke(); }
        if(s.inside && s.mx > L && s.mx < Rr){ var hi = Math.round((s.mx - L) / (Rr - L) * (n - 1)); if(hi <= fi){ var hx = X(hi), hy = Y(pts[hi]);
            ctx.strokeStyle = rgba(NAVY, 0.3); ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(hx, T); ctx.lineTo(hx, B); ctx.stroke(); ctx.setLineDash([]);
            ctx.fillStyle = rgba(GREEN, 1); ctx.beginPath(); ctx.arc(hx, hy, 5, 0, 6.283); ctx.fill(); ctx.strokeStyle = rgba(NAVY, 1); ctx.lineWidth = 1.5; ctx.stroke(); } }
        ctx.fillStyle = rgba(NAVY, 0.5); ctx.font = '600 10px Figtree, sans-serif'; ctx.fillText('MATURITY', L, s.h - 8);
      }
    });
  }
  function complianceMini(canvas){ // meet compliance needs: controls are checked off one by one as the ring fills
    var N = 12;
    run(canvas, {
      draw: function(s){
        var ctx = s.ctx, cyc = s.t % 8, done = Math.min(N, Math.floor(Math.max(0, cyc - 0.6) / 0.42)), cx = s.w * 0.24, cy = s.h / 2, R = Math.min(s.h * 0.34, s.w * 0.16);
        ctx.strokeStyle = rgba(LAV, 0.3); ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.stroke();
        ctx.strokeStyle = done === N ? rgba(GREEN, 1) : rgba(BLUE, 1); ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(cx, cy, R, -1.571, -1.571 + 6.283 * done / N); ctx.stroke(); ctx.lineCap = 'butt';
        ctx.fillStyle = rgba(NAVY, 1); ctx.font = '300 22px KoHo, Figtree, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(done + '/' + N, cx, cy + 7); ctx.textAlign = 'start';
        var gx = s.w * 0.46, gw = s.w * 0.48, cols = 3, rows = 4, bw = (gw - 10 * (cols - 1)) / cols, bh = 16, gy = (s.h - rows * (bh + 9)) / 2;
        for(var i = 0; i < N; i++){ var x = gx + (i % cols) * (bw + 10), y = gy + ((i / cols) | 0) * (bh + 9), ok = i < done, hov = s.mx > x && s.mx < x + bw && s.my > y && s.my < y + bh;
          ctx.fillStyle = hov ? rgba(BLUE, 0.12) : rgba(LAV, ok ? 0.12 : 0.18); ctx.fillRect(x, y, bw, bh);
          ctx.strokeStyle = ok ? rgba(GREEN, 1) : rgba(LAV, 0.8); ctx.lineWidth = 1.5; ctx.strokeRect(x + 3, y + 3, 10, 10);
          if(ok){ ctx.strokeStyle = rgba(NAVY, 1); ctx.beginPath(); ctx.moveTo(x + 5, y + 8); ctx.lineTo(x + 7.5, y + 10.5); ctx.lineTo(x + 11.5, y + 5.5); ctx.stroke(); }
          ctx.fillStyle = ok ? rgba(NAVY, 0.55) : rgba(LAV, 0.6); ctx.fillRect(x + 18, y + 7, (bw - 26) * (0.5 + 0.4 * ((i * 37) % 10) / 10), 2.5); }
      }
    });
  }

  /* 6) Light ray burst (above the final CTA): blue rays rise out of the blue box below */
  function burstLight(canvas){ // 3D fan of rays from a fixed point; the whole fan tilts toward the cursor in perspective.
    // One continuous gradient across the fan (violet -> DOT blue -> sky), depth fades far rays.
    var rays = [], yaw = 0, pitch = 0, tyaw = 0, tpitch = 0, gx = null, gy = null, pulses = [];
    window.addEventListener('pointermove', function(e){ var r = canvas.getBoundingClientRect(); gx = (e.clientX - r.left) / r.width; gy = (e.clientY - r.top) / r.height; }, { passive: true });
    var C0 = [124,92,246], C1 = [18,50,245], C2 = [56,170,255];
    function mix(a, b, u){ return [a[0] + (b[0] - a[0]) * u | 0, a[1] + (b[1] - a[1]) * u | 0, a[2] + (b[2] - a[2]) * u | 0]; }
    run(canvas, {
      host: canvas.parentElement,
      resize: function(s){ rays = []; var n = 320;
        for(var i = 0; i < n; i++){ // directions on the upper hemisphere, biased toward the viewer plane
          var a = Math.PI * (0.04 + 0.92 * Math.random()), el = (Math.random() - 0.5) * 1.1;
          var x = Math.cos(a) * Math.cos(el), y = -Math.sin(a) * Math.cos(el), z = Math.sin(el);
          rays.push({ x: x, y: y, z: z, len: 0.45 + Math.pow(Math.random(), 0.7) * 0.6, dot: Math.random() < 0.55, w: Math.random() < 0.12 ? 1.3 : 0.7 }); } },
      draw: function(s){
        var ctx = s.ctx, ox = s.w / 2, oy = s.h - 2, L = Math.min(s.h * 1.25, s.w * 0.5), F = 900;
        // follows the cursor anywhere on screen; drifts gently on its own when the cursor is still
        var idle = Math.sin(s.t * 0.35) * 0.18;
        tyaw = gx === null ? idle : (gx - 0.5) * 1.9 + idle * 0.3; tpitch = gy === null ? 0 : Math.max(-0.5, Math.min(0.5, (gy - 0.5) * 0.9));
        yaw += (tyaw - yaw) * 0.1; pitch += (tpitch - pitch) * 0.1;
        var cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
        var list = [];
        for(var i = 0; i < rays.length; i++){ var r = rays[i];
          var x1 = r.x * cy + r.z * sy, z1 = -r.x * sy + r.z * cy, y2 = r.y * cp - z1 * sp, z2 = r.y * sp + z1 * cp;
          var k = F / (F + z2 * L * 0.9), ex = ox + x1 * L * r.len * k, ey = oy + y2 * L * r.len * k;
          if(ey > oy) continue;
          list.push([z2, ex, ey, r, x1]); }
        list.sort(function(a, b){ return b[0] - a[0]; });
        for(var q = 0; q < list.length; q++){ var it = list[q], z = it[0], ex = it[1], ey = it[2], r = it[3];
          var u = Math.max(0, Math.min(1, (it[4] + 1) / 2)), col = u < 0.5 ? mix(C0, C1, u * 2) : mix(C1, C2, (u - 0.5) * 2);
          var depth = Math.max(0.15, Math.min(1, 0.6 - z * 0.6));
          var gr = ctx.createLinearGradient(ox, oy, ex, ey); gr.addColorStop(0, rgba(C1, 0.55 * depth)); gr.addColorStop(1, rgba(col, 0.05 + 0.4 * depth));
          ctx.strokeStyle = gr; ctx.lineWidth = r.w * (0.6 + depth * 0.6); ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ex, ey); ctx.stroke();
          if(r.pu !== undefined){ r.pu += 0.012; if(r.pu > 1){ delete r.pu; } else { var px = ox + (ex - ox) * r.pu, py = oy + (ey - oy) * r.pu;
              ctx.fillStyle = rgba(r.pg ? [0,220,180] : [255,255,255], (1 - r.pu) * 0.95); ctx.beginPath(); ctx.arc(px, py, 1.8 + depth, 0, 6.283); ctx.fill(); } }
          else if(Math.random() < 0.004){ r.pu = 0; r.pg = Math.random() < 0.3; }
          if(r.dot){ ctx.fillStyle = rgba(col, 0.25 + 0.65 * depth); ctx.beginPath(); ctx.arc(ex, ey, (r.w > 1 ? 2.4 : 1.6) * (0.6 + depth * 0.7), 0, 6.283); ctx.fill(); } }
      }
    });
  }

  var map = { radar: radarMini, risk: riskMini, path: pathMini, maturity: maturityMini, compliance: complianceMini, burstlight: burstLight, field: heroField, globe: globe, burst: burst, defend: defendMini, plan: planMini, guide: guideMini };
  function boot(){ document.querySelectorAll('canvas[data-fx]').forEach(function(c){ var f = map[c.getAttribute('data-fx')]; if(f && !c._fx){ c._fx = 1; f(c); } }); }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.DOT_FX_BOOT = boot;
})();
