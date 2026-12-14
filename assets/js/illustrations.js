/* Interactive project-card illustrations.
   A card gets one with `illustration: snapshot` or `illustration: emd`
   in _data/projects.yml. Drawn on a <canvas>, in white on the blue card. */
(function () {
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var WHITE = "rgba(255,255,255,";

  function setup(canvas, draw) {
    var ctx = canvas.getContext("2d");
    var state = { w: 0, h: 0, visible: true, running: false, last: 0 };
    function resize() {
      var r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      state.w = r.width; state.h = r.height;
      canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(ctx, state, 0);
    }
    function frame(t) {
      if (!state.visible || reduceMotion) { state.running = false; return; }
      var dt = state.last ? Math.min(t - state.last, 100) : 16;
      state.last = t;
      if (draw(ctx, state, dt) === false) { state.running = false; return; }   // nothing left to animate
      requestAnimationFrame(frame);
    }
    state.start = function () {
      if (state.running || reduceMotion) return;
      state.running = true; state.last = 0; requestAnimationFrame(frame);
    };
    state.redraw = function () { draw(ctx, state, 0); };
    new ResizeObserver(resize).observe(canvas);
    // canvas text only uses Roboto once it has loaded: ask for it, then redraw
    if (document.fonts) {
      Promise.all(["300", "400", "500", "700"].map(function (wt) { return document.fonts.load(wt + " 16px Roboto"); }))
        .then(function () { return document.fonts.ready; })
        .then(function () { draw(ctx, state, 0); }, function () {});
    }
    new IntersectionObserver(function (es) {
      state.visible = es[0].isIntersecting;
      if (state.visible) state.start();
    }).observe(canvas);
    return state;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  /* ---------- Beyond snapshot vision: one motion, four conditions ----------
     Plays once when first seen, and once more each time a condition is clicked.
     Left: the clip and its frames. Right: EEG channels while it plays. */
  function snapshot(canvas) {
    var N = 5, FRAME = 520, D = N * FRAME;          // frames, ms per frame, clip length
    var mode = "forward", t = D, playing = false, seen = false, order = [0, 1, 2, 3, 4];
    var buttons = canvas.parentNode.querySelectorAll(".illus-modes button");

    function shuffle() {
      do {
        for (var i = N - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1)), tmp = order[i]; order[i] = order[j]; order[j] = tmp;
        }
      } while (order.join() === "0,1,2,3,4" || order.join() === "4,3,2,1,0");
    }
    function play(m) {
      mode = m; t = 0; playing = true; seen = true;
      if (m === "scrambled") shuffle();
      buttons.forEach(function (b) { b.classList.toggle("on", b.dataset.mode === m); });
      if (reduceMotion) { t = D; playing = false; st.redraw(); } else st.start();
    }
    buttons.forEach(function (b) {
      b.addEventListener("click", function (e) { e.preventDefault(); play(b.dataset.mode); });
    });

    // which frame is on screen at time ms (continuous for smooth motion)
    function frameAt(ms) {
      if (mode === "forward") return Math.min(N - 1, ms / FRAME);
      if (mode === "backward") return Math.max(0, N - 1 - ms / FRAME);
      if (mode === "static") return 2;
      return order[Math.min(N - 1, Math.floor(ms / FRAME))];
    }
    // ball position in a frame (f = 0 .. N-1)
    function ball(f) {
      var u = f / (N - 1);
      return { x: 0.14 + 0.72 * u, y: 0.78 - 0.55 * Math.abs(Math.sin(u * Math.PI * 1.5)) };
    }
    function scene(ctx, x, y, w, h, f, alpha, trail) {
      ctx.strokeStyle = WHITE + 0.35 * alpha + ")"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x + w * 0.06, y + h * 0.86); ctx.lineTo(x + w * 0.94, y + h * 0.86); ctx.stroke();
      for (var k = trail ? 4 : 0; k >= 1; k--) {
        var g = f - k * 0.1 * trail;
        if (g < 0 || g > N - 1) continue;
        var q = ball(g);
        ctx.fillStyle = WHITE + (0.2 - k * 0.04) * alpha + ")";
        ctx.beginPath(); ctx.arc(x + q.x * w, y + q.y * h, h * 0.09, 0, 7); ctx.fill();
      }
      var p = ball(f);
      ctx.fillStyle = WHITE + 0.95 * alpha + ")";
      ctx.beginPath(); ctx.arc(x + p.x * w, y + p.y * h, h * 0.09, 0, 7); ctx.fill();
    }

    // the EEG while the clip plays, per condition (deterministic, so it looks the same each time)
    function bump(ms, c, wd) { var z = (ms - c) / wd; return Math.exp(-z * z); }
    function onsetResp(ms) { return ms < 0 ? 0 : 0.9 * bump(ms, 110, 35) - 1.1 * bump(ms, 190, 45) + 0.45 * bump(ms, 330, 90); }
    function wave(ms) {
      var v = onsetResp(ms), ripple = 0.06 * Math.sin(ms / 23) + 0.05 * Math.sin(ms / 41 + 1);
      if (mode === "scrambled") {
        for (var k = 1; k < N; k++) v += 0.75 * onsetResp(ms - k * FRAME);      // a jolt at every jump
      } else if (mode === "static") {
        v *= 1; ripple *= 0.6;                                                 // one response, then quiet
      } else {
        var ramp = Math.min(1, Math.max(0, (ms - 300) / 400));                 // smooth motion: sustained rhythm
        v += ramp * 0.35 * Math.sin(ms / 95 + (mode === "backward" ? 1.3 : 0));
      }
      return v + ripple;
    }
    // EEG channels: how strongly each follows the response, plus its own small noise
    var CH = [
      { gain: 0.55, ph: 0.0 }, { gain: 0.8, ph: 1.1 }, { gain: 1.0, ph: 2.3 },
      { gain: 0.9, ph: 3.7 }, { gain: 0.7, ph: 4.4 }, { gain: 0.45, ph: 5.6 }
    ];
    function chanWave(c, ms) {
      var C = CH[c];
      return C.gain * wave(ms + c * 6) + 0.12 * Math.sin(ms / (17 + c * 3) + C.ph) + 0.08 * Math.sin(ms / (53 + c * 7) + 2 * C.ph);
    }

    var st = setup(canvas, function (ctx, s, dt) {
      var w = s.w, h = s.h;
      if (!w) return;
      if (!seen && dt) play("forward");                           // first time on screen: play once
      if (playing) { t += dt; if (t >= D + 300) { t = D + 300; playing = false; } }
      ctx.clearRect(0, 0, w, h);

      // ---- left: the clip ----
      var vw = w * 0.44, vh = vw * 9 / 16, vx = w * 0.055, vy = h * 0.11;
      roundRect(ctx, vx, vy, vw, vh, 6);
      ctx.fillStyle = WHITE + "0.10)"; ctx.fill();
      ctx.strokeStyle = WHITE + "0.55)"; ctx.lineWidth = 1.2; ctx.stroke();
      var ft = Math.min(t, D - 1), f = frameAt(ft);
      var trail = !playing ? 0 : mode === "forward" ? 1 : mode === "backward" ? -1 : 0;
      ctx.save(); roundRect(ctx, vx, vy, vw, vh, 6); ctx.clip();
      scene(ctx, vx, vy, vw, vh, mode === "scrambled" || mode === "static" ? Math.round(f) : f, 1, trail);
      ctx.restore();

      // film strip (frames used in this condition are brighter; the one on screen is outlined)
      var gap = vw * 0.03, fw = (vw - gap * (N - 1)) / N, fh = fw * 9 / 16, sy = vy + vh + h * 0.055;
      var cur = Math.round(f);
      for (var i = 0; i < N; i++) {
        var fx = vx + i * (fw + gap), on = playing && i === cur, used = mode !== "static" || i === 2;
        roundRect(ctx, fx, sy, fw, fh, 3);
        ctx.fillStyle = WHITE + (on ? 0.25 : 0.06) + ")"; ctx.fill();
        ctx.strokeStyle = WHITE + (on ? 0.95 : 0.3) + ")"; ctx.lineWidth = on ? 1.5 : 1; ctx.stroke();
        scene(ctx, fx, sy, fw, fh, i, used ? (on ? 1 : 0.5) : 0.15, 0);
      }

      // ---- right: EEG channels, drawn up to the current moment ----
      var ex = w * 0.58, ew = w * 0.37, ey = vy, eh = sy + fh - vy, nC = CH.length, rowH = eh / nC;
      var upto = Math.min(t, D);
      for (var c = 0; c < nC; c++) {
        var mid = ey + rowH * (c + 0.5);
        ctx.strokeStyle = WHITE + "0.18)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(ex, mid); ctx.lineTo(ex + ew, mid); ctx.stroke();
        if (upto <= 0) continue;
        ctx.strokeStyle = WHITE + (0.6 + 0.06 * c) + ")"; ctx.lineWidth = 1.2; ctx.beginPath();
        for (var px = 0; px <= ew; px += 1.2) {
          var ms = px / ew * D; if (ms > upto) break;
          var yv = mid - chanWave(c, ms) * rowH * 0.42;
          if (px) ctx.lineTo(ex + px, yv); else ctx.moveTo(ex + px, yv);
        }
        ctx.stroke();
      }
      if (playing && t < D) {                                     // playhead
        var hx = ex + upto / D * ew;
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(hx, ey); ctx.lineTo(hx, ey + eh); ctx.stroke();
      }
      return playing;                                             // false: stop animating until the next click
    });
    if (reduceMotion) { seen = true; t = D; }
  }

  /* ---------- EEG Moments Dataset (EMD): a video plays, the brain responds ----------
     Video frames are from Fig. 1a of the Scientific Data paper
     (assets/img/projects/emd-frames.jpg: 4 videos x 3 frames at 0, 1, 2 s). */
  function emd(canvas) {
    var VIDEOS = 4, CLIP = 3000;                   // ms
    var sheet = new Image(), ready = false;
    sheet.onload = function () { ready = true; st.redraw(); };

    // real EMD videos (`videos:` in _data/projects.yml); the frames above are the fallback
    var vlist = [];
    try { vlist = JSON.parse(canvas.dataset.videos || "[]"); } catch (err) {}
    var labels = vlist.map(function (x) { return (x.labels || []).filter(function (l) { return l; }); });
    var LABEL_COLOURS = ["#1f77b4", "#ff7f0e", "#2ca02c"];   // object blue, scene orange, action green (as the featured card)
    var els = vlist.map(function (x) { return x.src; }).filter(Boolean).map(function (src) {
      var v = document.createElement("video");
      v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = src;
      v.setAttribute("muted", ""); v.setAttribute("playsinline", "");
      v.className = "illus-video"; v.setAttribute("aria-hidden", "true");
      v.addEventListener("loadeddata", function () { if (reduceMotion && v === els[0]) v.currentTime = 0.45; st.redraw(); });
      v.addEventListener("seeked", function () { st.redraw(); });
      canvas.parentNode.appendChild(v);
      return v;
    });
    var useVideo = els.length > 0;
    if (useVideo) VIDEOS = els.length; else sheet.src = canvas.dataset.frames;
    function cur() { return els[vid]; }
    function nextVideo() {
      if (useVideo) cur().pause();
      vid = (vid + 1) % VIDEOS; t = 0;
      if (useVideo) cur().currentTime = 0;
    }
    function pauseVideo() { if (useVideo) cur().pause(); }
    new IntersectionObserver(function (es) { if (!es[0].isIntersecting) pauseVideo(); }).observe(canvas);

    var vid = 0, t = 0, paused = true, scrub = false, geo = {};

    // 128 electrodes, evenly spread over the top of the head (sunflower layout)
    var elec = [];
    for (var i = 0; i < 128; i++) {
      var r = 0.93 * Math.sqrt((i + 0.5) / 128), a = i * 2.39996;
      elec.push([r * Math.cos(a), r * Math.sin(a)]);
    }
    // response sources: [x, y (down = back of head), width, latency, duration, sign]
    var sources = [
      [0, 0.72, 0.38, 60, 100, 1],      // occipital, early positive (P1, ~110 ms)
      [0, 0.65, 0.42, 140, 130, -1.2],  // occipital negative (N1, ~200 ms)
      [-0.45, 0.45, 0.32, 160, 180, -1],// left occipito-temporal (N1)
      [0.45, 0.45, 0.32, 160, 180, -1], // right occipito-temporal (N1)
      [0, 0.15, 0.45, 300, 350, 1],     // parietal, later (P3)
      [0, -0.55, 0.42, 420, 400, -0.6]  // frontal, latest
    ];
    function bump(ms, lat, dur) { var z = (ms - lat - dur / 2) / (dur / 2); return Math.exp(-z * z * 1.6); }
    // each video gets its own response profile (cycled if there are more videos):
    //   amp:     strength of each source above (P1, N1, left, right, parietal, frontal)
    //   shift:   latency shift in ms
    //   events:  later moments in the clip that evoke a response [ms, strength]
    //   sustain: sustained posterior activity; wobble: its period (ms); tilt: left (-) / right (+) bias
    var profiles = [
      { amp: [1.0, 1.0, 1.1, 0.9, 0.9, 0.5], shift: 0,   events: [[1550, 0.85]],                       sustain: 0.25, wobble: 300, tilt: 0 },
      { amp: [0.8, 1.3, 0.5, 1.2, 0.6, 0.8], shift: 25,  events: [[700, 0.35], [1400, 0.35], [2100, 0.35]], sustain: 0.45, wobble: 170, tilt: 0.35 },
      { amp: [1.2, 0.7, 1.3, 0.6, 1.3, 1.0], shift: -15, events: [[2250, 0.6]],                        sustain: 0.15, wobble: 450, tilt: -0.3 },
      { amp: [1.0, 1.0, 1.0, 1.0, 0.8, 0.6], shift: 10,  events: [[1000, 0.45], [2000, 0.45]],         sustain: 0.3,  wobble: 260, tilt: 0 }
    ];
    // field value at head position (x, y) at time ms into the clip
    function field(x, y, ms) {
      if (ms < 0 || ms > CLIP + 400) return 0;
      var P = profiles[vid % profiles.length], v = 0;
      var onsets = [[0, 1]].concat(P.events);
      for (var k = 0; k < onsets.length; k++) {
        var m = ms - onsets[k][0]; if (m < 0) continue;
        for (var s = 0; s < sources.length; s++) {
          var S = sources[s], dx = x - S[0], dy = y - S[1];
          v += S[5] * P.amp[s] * onsets[k][1] * bump(m, S[3] + P.shift, S[4]) * Math.exp(-(dx * dx + dy * dy) / (S[2] * S[2]));
        }
      }
      // sustained posterior activity while the video plays
      var sx = x - P.tilt;
      if (ms < CLIP) v += P.sustain * Math.exp(-(sx * sx + (y - 0.6) * (y - 0.6)) / 0.25) * Math.sin(ms / P.wobble + vid * 1.7);   // swings above and below zero
      return v;
    }
    // late posterior activity, shown in green: builds up in the last second of each clip
    var GREEN = [60, 210, 60];
    function late(x, y, ms) {
      var r = Math.max(0, Math.min(1, (ms - 1900) / 600));
      if (!r || ms > CLIP) return 0;
      r = r * r * (3 - 2 * r);                                   // smooth start
      return Math.min(1, 1.25 * r * Math.exp(-(x * x + (y - 0.62) * (y - 0.62)) / 0.16) * (0.88 + 0.12 * Math.sin(ms / 150)));
    }
    function colour(v, alpha) {         // diverging: cyan <- white -> orange
      v = Math.max(-1, Math.min(1, v));
      var c = v >= 0 ? [255, 255 - 128 * v, 255 - 241 * v] : [255 + 215 * v, 255 + 45 * v, 255];
      return "rgba(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + "," + alpha + ")";
    }

    // topomap drawn at low resolution, then scaled up smoothly
    var topo = document.createElement("canvas"), TN = 48;
    topo.width = topo.height = TN;
    var tctx = topo.getContext("2d"), img = tctx.createImageData(TN, TN);

    function setTimeFromX(x) {
      var u = Math.max(0, Math.min(1, (x - geo.tx) / geo.tw));
      t = u * CLIP;
      if (useVideo) { cur().pause(); cur().currentTime = Math.min(t / 1000, cur().duration - 0.05 || 0); }
      st.redraw();
    }
    canvas.addEventListener("pointerdown", function (e) {
      var r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      if (y > geo.ty - 6 && y < geo.ty + geo.th + 8 && x > geo.tx - 6 && x < geo.tx + geo.tw + 6) {
        scrub = true; paused = true; setTimeFromX(x); canvas.setPointerCapture(e.pointerId);
      } else if (x >= geo.vx && x <= geo.vx + geo.vs && y >= geo.vy && y <= geo.vy + geo.vs) {
        paused = !paused;                                              // click the video: pause / play
        if (paused) { pauseVideo(); st.redraw(); } else st.start();
      }
    });
    canvas.addEventListener("pointermove", function (e) {
      if (scrub) setTimeFromX(e.clientX - canvas.getBoundingClientRect().left);
    });
    canvas.addEventListener("pointerup", function () { if (scrub) { scrub = false; paused = false; st.start(); } });

    var st = setup(canvas, function (ctx, s, dt) {
      var w = s.w, h = s.h;
      if (!w) return;
      if (useVideo) {
        var v0 = cur();
        if (v0.duration) CLIP = v0.duration * 1000;
        if (!paused && !reduceMotion) {
          if (t < CLIP) {
            if (v0.paused && !v0.ended) v0.play().catch(function () {});
            t = v0.ended ? CLIP : v0.currentTime * 1000;
          } else nextVideo();                                // straight on to the next video
        } else if (!scrub && v0.readyState >= 1 && !v0.seeking) t = Math.min(v0.currentTime * 1000, CLIP);
      } else if (!paused) {
        t += dt;
        if (t >= CLIP) nextVideo();
      }
      if (reduceMotion && !dt && t === 0) t = 450;   // a still picture, mid-response
      ctx.clearRect(0, 0, w, h);
      var font = function (wt, px) { return wt + " " + Math.max(9, px) + "px Roboto, sans-serif"; };

      // ---- video (left) ----
      // layout: the right column (topoplot + ERP) runs from Y0 (nose tip) to Y1 (ERP bottom).
      // On the left the title's top is level with Y0, and the video is centred below it.
      var Y0 = h * 0.06, Y1 = h * 0.77, gapT = h * 0.025, LABEL = "EMD", NOTE = canvas.dataset.note || "";
      var titleFont = "700 " + Math.max(10, h * 0.075) + "px Roboto, sans-serif";
      ctx.font = titleFont;
      var titleH = ctx.measureText(LABEL).actualBoundingBoxAscent || h * 0.055;
      var titleBottom = Y0 + titleH, space = Y1 - titleBottom - gapT;
      // under the video: the labels (object, scene, action) as coloured pills, one per line.
      // The left side may run down to the baseline of the ERP's "0 s / 3 s" labels.
      var labFont = Math.max(9, h * 0.042), pillH = labFont * 1.55, lineH = pillH + labFont * 0.2, nLab = 3, gapP = h * 0.022;
      var leftBottom = Y1 + h * 0.065, spaceL = leftBottom - titleBottom - gapT;
      var noteFont = Math.max(8, h * 0.036), noteH = NOTE ? noteFont * 1.45 : 0;   // small footnote under the labels
      var vs = Math.min(space, spaceL - gapP - nLab * lineH - noteH), vx = w * 0.06;
      var vy = titleBottom + gapT + (spaceL - (vs + gapP + nLab * lineH + noteH)) / 2;
      geo.vx = vx; geo.vy = vy; geo.vs = vs;
      ctx.save(); roundRect(ctx, vx, vy, vs, vs, 6); ctx.clip();
      ctx.fillStyle = "rgba(10,20,60,0.35)"; ctx.fillRect(vx, vy, vs, vs);
      if (useVideo && cur().readyState >= 2) {
        var zv = 1 + 0.03 * (t / CLIP), dv = vs * zv, ov = (dv - vs) / 2;
        ctx.drawImage(cur(), vx - ov, vy - ov, dv, dv);
      } else if (!useVideo && ready) {
        var f = Math.min(t, CLIP - 1) / 1000, k = Math.min(2, Math.floor(f)), next = Math.min(2, k + 1);
        var blend = k < 2 ? Math.max(0, (f - k - 0.7) / 0.3) : 0;
        var fw = sheet.width / 3, fh = sheet.height / 4, z = 1 + 0.06 * (t / CLIP);
        var dw = vs * z, off = (dw - vs) / 2;
        ctx.drawImage(sheet, k * fw, vid * fh, fw, fh, vx - off, vy - off, dw, dw);
        if (blend > 0) { ctx.globalAlpha = blend; ctx.drawImage(sheet, next * fw, vid * fh, fw, fh, vx - off, vy - off, dw, dw); ctx.globalAlpha = 1; }
      }
      ctx.restore();
      roundRect(ctx, vx, vy, vs, vs, 6); ctx.strokeStyle = WHITE + "0.7)"; ctx.lineWidth = 1.2; ctx.stroke();
      // title, centred above the video
      ctx.fillStyle = WHITE + "0.9)"; ctx.textAlign = "center";
      ctx.font = titleFont;
      // "EMD" with a small raised asterisk when there is a footnote; centred together over the video
      var starFont = "700 " + Math.max(7, h * 0.045) + "px Roboto, sans-serif";
      var wL = ctx.measureText(LABEL).width, wS = 0;
      if (NOTE) { ctx.font = starFont; wS = ctx.measureText("*").width + 1; ctx.font = titleFont; }
      var lx = vx + vs / 2 - (wL + wS) / 2;
      ctx.textAlign = "left";
      ctx.fillText(LABEL, lx, titleBottom);                       // baseline = bottom of capitals
      if (NOTE) { ctx.font = starFont; ctx.fillText("*", lx + wL + 1, titleBottom - titleH * 0.45); }
      if (paused && !scrub) {                               // paused: a play symbol on the video
        var pcx = vx + vs / 2, pcy = vy + vs / 2, pr = vs * 0.11;
        ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.beginPath(); ctx.arc(pcx, pcy, pr, 0, 7); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.beginPath();
        ctx.moveTo(pcx - pr * 0.3, pcy - pr * 0.45); ctx.lineTo(pcx + pr * 0.5, pcy); ctx.lineTo(pcx - pr * 0.3, pcy + pr * 0.45); ctx.fill();
      }

      // labels for the current video: same-width pills in the featured card's gradient colours
      var lab = labels[vid] || [];
      if (lab.length) {
        ctx.font = "400 " + labFont + "px Roboto, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        var pw = Math.max.apply(null, lab.map(function (l) { return ctx.measureText(l).width; })) + labFont * 1.4;
        var pxl = vx + vs / 2 - pw / 2;
        for (var li = 0; li < lab.length; li++) {
          var pyl = vy + vs + gapP + li * lineH;
          roundRect(ctx, pxl, pyl, pw, pillH, pillH / 2);
          ctx.fillStyle = LABEL_COLOURS[li % 3]; ctx.fill();
          ctx.strokeStyle = WHITE + "0.6)"; ctx.lineWidth = 1; ctx.stroke();
          ctx.fillStyle = "#fff"; ctx.fillText(lab[li], vx + vs / 2, pyl + pillH / 2 + 0.5);
        }
        ctx.textBaseline = "alphabetic";
      }
      if (NOTE) {                                                 // footnote, small, under the labels
        ctx.font = "400 " + noteFont + "px Roboto, sans-serif"; ctx.textAlign = "center";
        ctx.fillStyle = WHITE + "0.7)";
        ctx.fillText(NOTE, vx + vs / 2, vy + vs + gapP + nLab * lineH + noteFont * 1.25);
      }

      // ---- right column: topoplot above, ERP below ----
      // the column: nose tip at Y0, ERP bottom at Y1
      var th = h * 0.11, ty = Y1 - th, gapH = h * 0.05;
      var R = Math.min((Y1 - Y0 - th - gapH) / 2.16, vs * 0.5), rcx = w * 0.74, hcx = rcx, hcy = Y0 + 1.16 * R, ms2 = t;
      var tw = w * 0.34, tx = rcx - tw / 2;
      geo.tx = tx; geo.tw = tw; geo.ty = ty; geo.th = th;

      // arrow: video -> brain (short and subtle, centred in the gap)
      // spans the middle half of the gap between the video and the head's left ear,
      // at the height midway between the centres of the video and the topoplot
      var gx0 = vx + vs, gx1 = hcx - R * 1.12, alen = (gx1 - gx0) * 0.5;
      var ax0 = gx0 + (gx1 - gx0 - alen) / 2, ax1 = ax0 + alen, ay = (vy + vs / 2 + hcy) / 2;
      var sh = h * 0.011, hh = h * 0.04, hl = h * 0.05;
      ctx.fillStyle = WHITE + "0.45)"; ctx.beginPath();
      ctx.moveTo(ax0, ay - sh); ctx.lineTo(ax1 - hl, ay - sh); ctx.lineTo(ax1 - hl, ay - hh);
      ctx.lineTo(ax1, ay); ctx.lineTo(ax1 - hl, ay + hh); ctx.lineTo(ax1 - hl, ay + sh); ctx.lineTo(ax0, ay + sh);
      ctx.closePath(); ctx.fill();

      // topoplot with 128 electrodes
      var d = img.data, p = 0;
      for (var yy = 0; yy < TN; yy++) for (var xx = 0; xx < TN; xx++) {
        var ux = (xx + 0.5) / TN * 2 - 1, uy = (yy + 0.5) / TN * 2 - 1, inside = ux * ux + uy * uy <= 1;
        var v = inside ? Math.max(-1, Math.min(1, field(ux, uy, ms2))) : 0;
        var rgb = v >= 0 ? [255, 255 - 128 * v, 255 - 241 * v] : [255 + 215 * v, 255 + 45 * v, 255];
        var al = 40 + 200 * Math.abs(v), g = inside ? late(ux, uy, ms2) : 0;
        if (g > 0) {                                  // blend in the late (green) posterior activity
          rgb = [rgb[0] + (GREEN[0] - rgb[0]) * g, rgb[1] + (GREEN[1] - rgb[1]) * g, rgb[2] + (GREEN[2] - rgb[2]) * g];
          al = Math.max(al, 40 + 215 * g);
        }
        d[p++] = rgb[0]; d[p++] = rgb[1]; d[p++] = rgb[2]; d[p++] = inside ? al : 0;
      }
      tctx.putImageData(img, 0, 0);
      ctx.save(); ctx.beginPath(); ctx.arc(hcx, hcy, R, 0, 7); ctx.clip();
      ctx.fillStyle = "rgba(10,20,60,0.35)"; ctx.fillRect(hcx - R, hcy - R, 2 * R, 2 * R);
      ctx.imageSmoothingEnabled = true; ctx.drawImage(topo, hcx - R, hcy - R, 2 * R, 2 * R);
      ctx.restore();
      ctx.strokeStyle = WHITE + "0.85)"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(hcx, hcy, R, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hcx - R * 0.14, hcy - R * 0.985); ctx.lineTo(hcx, hcy - R * 1.16); ctx.lineTo(hcx + R * 0.14, hcy - R * 0.985); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(hcx - R * 1.04, hcy, R * 0.07, R * 0.2, 0, Math.PI / 2, Math.PI * 1.5); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(hcx + R * 1.04, hcy, R * 0.07, R * 0.2, 0, -Math.PI / 2, Math.PI / 2); ctx.stroke();
      var er = Math.max(0.9, R * 0.03);
      for (i = 0; i < elec.length; i++) {
        var e = elec[i], ev = field(e[0], e[1], ms2), eg = late(e[0], e[1], ms2);
        ctx.fillStyle = eg > 0.35 ? "rgb(" + GREEN.join(",") + ")" : Math.abs(ev) > 0.25 ? colour(ev * 1.2, 1) : WHITE + "0.55)";
        ctx.beginPath(); ctx.arc(hcx + e[0] * R, hcy + e[1] * R, er, 0, 7); ctx.fill();
      }

      // ERP: the signal at an occipital electrode, with a playhead (drag to scrub)
      var mid = ty + th / 2, upto = Math.min(t, CLIP);
      ctx.strokeStyle = WHITE + "0.25)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(tx, mid); ctx.lineTo(tx + tw, mid); ctx.stroke();
      ctx.strokeStyle = WHITE + "0.9)"; ctx.lineWidth = 1.3; ctx.beginPath();
      for (var px = 0; px <= tw; px += 1.5) {
        var ms = px / tw * CLIP; if (ms > upto) break;
        var yv = mid - field(0, 0.68, ms) * th * 0.42;
        if (px) ctx.lineTo(tx + px, yv); else ctx.moveTo(tx + px, yv);
      }
      ctx.stroke();
      var hx = tx + upto / CLIP * tw;
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(hx, ty - 2); ctx.lineTo(hx, ty + th + 2); ctx.stroke();
      ctx.fillStyle = WHITE + "0.7)"; ctx.font = font(300, h * 0.05);
      ctx.textAlign = "left"; ctx.fillText("0 s", tx, ty + th + h * 0.065);
      ctx.textAlign = "right"; ctx.fillText("3 s", tx + tw, ty + th + h * 0.065);
    });
  }
  document.querySelectorAll("canvas.illus").forEach(function (cv) {
    if (cv.dataset.illus === "snapshot") snapshot(cv);
    else if (cv.dataset.illus === "emd") emd(cv);
  });
})();
