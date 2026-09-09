/* ===================================================================
   CO-ORDINATE GEOMETRY — THE BRIEFING  (played on START, first)
   -------------------------------------------------------------------
   THE THIRD CINEMATIC, AND NOW THE FIRST ONE AFTER THE BUTTON.

     js/intro.js      at boot     the aircraft climbs into frame and
                                  the world materialises around it
     THIS FILE        on START    Swifty flies in, the water goes
                                  soft behind her, she says who is
                                  coming and what the job is
     js/arrival.js    then        out over the sea, the runway, the
                                  landing, and into the first mission

   Swifty comes in from off-frame on the left, settles into a hover,
   talks, and leaves the way she came. The ocean blurs while she has
   the floor and sharpens again as she goes, so for those few seconds
   there is exactly one thing to look at.

   WHY IT SITS HERE AND NOT BEFORE THE APPROACH
   js/intro.js runs before any user gesture, and two things follow from
   that: browsers block audio that a gesture did not start, and §D
   forbids speech before the learner's first one. Swifty has a line to
   say, so she cannot go there. She also cannot go there for a second
   reason — §E asks for the environment to materialise AROUND the
   aircraft during the approach, which means the ocean must not already
   be on screen, and Swifty needs the ocean to fly over.

   START is the first gesture. Speech is unlocked, the music has begun,
   and the water is up. So the briefing plays there, and it plays
   BEFORE the arrival because what it says — the aircraft are coming in
   — is a thing to say before they come in, not during.

   ---- THE SPRITE ---------------------------------------------------
   assets/flying swifty.webp is a SHEET, not a picture: 1448x1086
   holding eight poses. Nothing here ever shows the sheet — POSE below
   carries each pose's own measured box, and one pose is on screen.

   THERE IS NO CELL GRID, and assuming one is the trap. 1448x1086 over
   4x2 looks exactly like 362x543 cells, and it is wrong: the poses are
   laid out by eye, they are different sizes, and several of them CROSS
   the line a cell grid would draw. Pose 1's wingtip reaches 24px past
   x=724 into what would be cell 2, so clipping pose 2 to that cell
   brought a slice of pose 1's wing with it — a teal shard hanging in
   the air beside Swifty, detached from her, for the two frames out of
   four that used that column.

   SO EVERY BOX IS MEASURED OFF THE ALPHA CHANNEL, and each pose is
   clipped to ITS OWN box rather than to a grid. The real gaps between
   neighbours are 20, 12, 19, 15, 6 and 3px — the last two being why
   nothing here is allowed to round outward.

   THE POSES ARE ALSO NOT ALIGNED TO EACH OTHER: bbox centres sit
   anywhere from 191 to 573 within their own thirds and the feet vary
   by 11px inside a single row. Each pose is therefore placed by ITS
   OWN box, feet-centre onto one anchor, so the flap is a flap and not
   a hop.

   frame(t) is a pure function of the clock: it returns the complete
   visual state at time t and touches nothing. tick() is the only thing
   that writes to the DOM. That split is what makes the whole timeline
   checkable without rendering a single pixel.

   THE ONE THING FRAME(t) DOES NOT OWN is the blur, and deliberately.
   Driving `filter: blur(18px)` from the animation frame would re-blur
   a 1920x1080 image on every tick; it is a class with a CSS transition
   instead, put on once and taken off once. See .brief-live.
   =================================================================== */
window.CG = window.CG || {};

CG.Briefing = (function () {
  'use strict';

  /* ---- the beat table ---------------------------------------------
     Milliseconds from the click. `say` is one entry per line in the
     bubble, so adding a line is adding a number. */
  var BEAT = {
    arrive: 0,                    /* in from off-frame, wings going   */
    land:   700,                  /* hovering, and the bubble pops    */
    say:    [860, 1300, 1800],    /* the three lines, one at a time   */
    /* THE HOLD IS THE LINES' READING TIME, and it is the longest beat
       in any of the three cinematics because it is the only one with
       words in it. The last line lands at 1800 and the bubble shuts at
       5000, so the full message stands for 3.2 seconds after it is
       complete — and the voice, which starts at `land`, has 4.3s for a
       line the engine reads in about 4.5. */
    shut:   5000,
    leave:  5240,                 /* a wink, then away to the left    */
    end:    5900
  };

  /* ---- geometry, in stage px on the 1920x1080 canvas ---------------
     x,y is Swifty's ANCHOR — the centre of her feet — not a corner, so
     she scales about the point she is standing on and the numbers stay
     readable when the scale changes. */
  var IN  = { x: -320, y: 980, k: 1.02 };   /* off-frame, low and left  */
  var ON  = { x:  455, y: 790, k: 1.28 };   /* on station, in the clear */
  var OFF = { x: -380, y: 560, k: 1.10 };   /* away, up and out         */

  /* ---- the window, and the eight poses in the sheet ---------------
     ACROSS, SHE IS ALIGNED ON HER EYES. DOWN, ON HER FEET.

     The bounding box's own centre is the obvious anchor and it is the
     wrong one: the wings reach different distances in different poses,
     so the box centre wanders relative to the BIRD, and centring the
     box swings the face from side to side while she talks. Measured
     against each box centre, three candidate landmarks came out:

       eye centroid    5px of spread over seven poses
       pupil centroid  5px, but useless on two of them
       yellow belly   20px

     The eyes win, and it is not close. The pupils tie on the poses
     where both are open and collapse on the two where they are not —
     pose 3 winks and pose 6 squints, so there is barely any pupil left
     to average. The cream eye patches survive both, because a shut eye
     still has its patch. So the anchor across is the centroid of every
     cream pixel in the pose, which pins the face and lets the wings
     move around it, which is the right way round.

     Pose 3 is the one exception, off by about 9px because it has one
     eye instead of two. It is used for a single held frame — the wink
     on the way out — where there is no neighbouring frame to compare
     it against, so it is left alone rather than hand-corrected.

     DOWN IS STILL THE FEET, deliberately. Aligning the eyes vertically
     as well would have held the face and swung the feet by the same
     22px instead; feet that dangle are what a flying bird has, and a
     22px vertical wander is inside the hover's own 10px bob and its
     wingbeat. So: eyes across, feet down.

     THE WINDOW IS 372x382 WITH ITS ANCHOR AT 206,366, and every number
     is derived from the eight boxes. The furthest any pose reaches left
     of its eyes is 204 and right of them 163, so 206 across clears both
     inside 372; the tallest pose is 352 above its feet, so 366 down
     clears it with 16px left under her.

     THE CLIP IS THE POSE, NOT A CELL. clip-path cuts the sheet to the
     pose's own measured box and the transform then moves the result
     into place; clip-path applies in the element's own box BEFORE its
     transform, so the two travel together. Gaps between neighbours get
     as tight as 3px, so nothing here rounds outward.

     Each row is [ tx, ty, x0, y0, w, h ]: the translation that lands
     this pose on the anchor, then its box in the sheet. The two are
     measured from the same pass, so they cannot disagree. */
  var SHEET_W = 1448, SHEET_H = 1086;
  var ANCHOR_X = 206, ANCHOR_Y = 366;
  var WINDOW_W = 372, WINDOW_H = 382;

  /* [ tx, ty, x0, y0, w, h ] — the translation that lands this pose's
     eyes-across / feet-down on the anchor, then its own box in the
     sheet for the clip. Both come out of the same measuring pass, so
     they cannot disagree about which pose this is. */
  var POSE = [
    [    -9.3, -130,   19,  144, 344, 352 ],  /* 0  wings highest, beak open   */
    [  -380.8, -128,  383,  160, 365, 334 ],  /* 1  wings level, beak open     */
    [  -741.2, -130,  760,  174, 326, 322 ],  /* 2  wings down, beak small     */
    [ -1076.2, -139, 1105,  178, 329, 327 ],  /* 3  a wink, beak open          */
    [   -16.0, -582,   30,  612, 345, 336 ],  /* 4  wings high, beak round     */
    [  -387.5, -587,  390,  640, 366, 313 ],  /* 5  wings lowest, beak open    */
    [  -746.3, -587,  762,  636, 339, 317 ],  /* 6  wings down, beak wide open */
    [ -1088.4, -593, 1104,  643, 332, 316 ]   /* 7  wings low, beak small      */
  ];

  /* inset(top right bottom left) cutting the sheet to pose i's box,
     read straight off the same row that carries its translation. */
  function clipFor(i) {
    var p = POSE[i] || POSE[0];
    return 'inset(' + p[3] + 'px ' +
                      (SHEET_W - (p[2] + p[4])) + 'px ' +
                      (SHEET_H - (p[3] + p[5])) + 'px ' +
                      p[2] + 'px)';
  }

  /* TWO CYCLES OUT OF THE SAME EIGHT POSES, ORDERED BY WING HEIGHT.
     The measured box heights are what say where the wings are, because
     the wings are the only part that leaves the body's own outline:
     0 is 352 tall (wings highest), then 4 at 336, 1 at 334, 6 at 317,
     2 at 322, 7 at 316 and 5 at 313 (lowest).

     FLAP is a symmetric wingbeat — 0 high, 1 level, 5 low, 4 level —
     and because the list wraps it comes back up through 4 to 0 rather
     than snapping. It runs while she is travelling, at 90ms a pose.

     TALK runs down the same ladder and recovers on the wrap — 0, 1, 6,
     5 — which is a real wingbeat's shape: a slow power stroke down and
     a quick recovery. Every pose in it has the beak open, and 6 is the
     wide-open one, so the accent lands mid-cycle. The mouth never
     snaps shut between words because the sheet has no closed beak to
     snap to; the bubble is what says she is speaking. */
  var FLAP = [0, 1, 5, 4], FLAP_MS = 90;
  var TALK = [0, 1, 6, 5], TALK_MS = 140;
  var WINK = 3, WINK_MS = 260;   /* the goodbye, before the wings start */

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function easeOut(u) { u = clamp01(u); return 1 - Math.pow(1 - u, 3); }
  function easeIO(u)  {
    u = clamp01(u);
    return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
  }
  function mix(a, b, u) { return a + (b - a) * u; }

  /* the cubic through (0,0) and (1,1) with end slopes m0 and m1, as
     multiples of the phase's own average speed — the same one the
     arrival uses, and here for the same reason: the exit has to open at
     the hover's zero velocity and then accelerate away */
  function hermite(u, m0, m1) {
    u = clamp01(u);
    var a = m0 - 2 + m1, b = 3 - 2 * m0 - m1;
    return ((a * u + b) * u + m0) * u;
  }
  /* THE BUBBLE POPS, IT DOES NOT SWELL. A plain ease arrives at its
     final size at zero speed, which for something appearing reads as
     inflating; overshooting 1 and settling back is what makes it read
     as speech arriving. The two constants are the standard back-ease
     pair — 1.70158 and one more than it. */
  function backOut(u) {
    u = clamp01(u);
    var c1 = 1.70158, c3 = c1 + 1, v = u - 1;
    return 1 + c3 * v * v * v + c1 * v * v;
  }

  function cycle(list, ms, elapsed) {
    return list[Math.floor(elapsed / ms) % list.length];
  }

  /* ===================================================================
     frame(t) — the complete visual state at t, and nothing else.

     x, y, k place and size Swifty; cell is an index into POSE; bubble
     is the speech bubble's own opacity and scale; say is one opacity
     per line. The blur is not here — see the header.
     =================================================================== */
  function frame(t) {
    var u, e, f = { t: t, phase: '', cell: 0, x: 0, y: 0, k: 1,
                    bubble: { o: 0, k: 1 }, say: [] };

    if (t < BEAT.land) {
      /* IN FROM OFF-FRAME, easeOut, so she decelerates into her hover
         rather than arriving at speed and stopping dead. She grows on
         the way in, which is what closing on the camera looks like. */
      u = clamp01((t - BEAT.arrive) / (BEAT.land - BEAT.arrive));
      e = easeOut(u);
      f.phase = 'arrive';
      f.x = mix(IN.x, ON.x, e);
      f.y = mix(IN.y, ON.y, e);
      f.k = mix(IN.k, ON.k, e);
      f.cell = cycle(FLAP, FLAP_MS, t);

    } else if (t < BEAT.leave) {
      /* HOVERING WHILE SHE TALKS. Two sines at different rates, so the
         drift never repeats on a beat you can count — a hover that
         loops visibly reads as a looping sprite rather than as a bird.
         Small: 7px across and 10 up, against a 435px bird. */
      var secs = (t - BEAT.land) / 1000;
      f.phase = t < BEAT.shut ? 'talk' : 'shut';
      f.x = ON.x + Math.sin(secs * 2 * Math.PI * 0.21) * 7;
      f.y = ON.y + Math.sin(secs * 2 * Math.PI * 0.33) * 10;
      f.k = ON.k;
      f.cell = cycle(TALK, TALK_MS, t - BEAT.land);

    } else {
      /* AWAY, THE WAY SHE CAME. hermite(u, 0, 2.4) opens at the
         hover's zero velocity — nothing jumps at the join — and closes
         fast, so she leaves rather than drifts. The wink comes first,
         held still, and the wings only start once it is over. */
      u = clamp01((t - BEAT.leave) / (BEAT.end - BEAT.leave));
      e = hermite(u, 0, 2.4);
      f.phase = 'leave';
      f.x = mix(ON.x, OFF.x, e);
      f.y = mix(ON.y, OFF.y, e);
      f.k = mix(ON.k, OFF.k, e);
      f.cell = (t - BEAT.leave) < WINK_MS
             ? WINK
             : cycle(FLAP, FLAP_MS, t - BEAT.leave - WINK_MS);
    }

    /* THE BUBBLE. It opens with her arrival and shuts before she goes,
       so it is never on screen without her under it. */
    if (t >= BEAT.land) {
      if (t < BEAT.shut) {
        u = clamp01((t - BEAT.land) / 280);
        f.bubble.o = easeIO(u);
        f.bubble.k = backOut(u);
      } else {
        u = clamp01((t - BEAT.shut) / 240);
        f.bubble.o = 1 - easeIO(u);
        f.bubble.k = mix(1, 0.88, easeIO(u));
      }
    }

    /* THE LINES, one at a time, and they only ever go up: the bubble's
       own opacity is what takes them away, because they are inside it.
       Fading them twice would make the last 240ms a double fade. */
    BEAT.say.forEach(function (at, i) {
      f.say[i] = easeIO(clamp01((t - at) / 260));
    });
    return f;
  }

  /* ===================================================================
     PLAYBACK
     =================================================================== */
  var el = {}, raf = null, timers = [], settle = null, running = false;
  /* the in-flight run()'s promise, handed back to any second caller */
  var pending = null;
  var t0 = 0, reduced = false;
  /* the pose on screen right now. Both of the sheet's properties are
     constant for the life of a pose, so they are written when the pose
     CHANGES and not on every tick — a clip-path is a string to build
     and a shape to re-parse, and there is no reason to hand the browser
     sixty identical ones a second. */
  var lastCell = -1;

  function grab() {
    el.stage  = document.getElementById('stage');
    el.layer  = document.getElementById('layerBrief');
    el.holder = document.getElementById('swiftyHolder');
    el.bird   = document.getElementById('swifty');
    el.sheet  = document.getElementById('swiftySheet');
    el.bubble = document.getElementById('briefBubble');
    el.say    = [
      document.getElementById('briefHello'),
      document.getElementById('briefLine1'),
      document.getElementById('briefLine2')
    ];
  }

  function later(ms, fn) { timers.push(window.setTimeout(fn, ms)); }
  function clearTimers() { timers.forEach(window.clearTimeout); timers = []; }

  /* One pose onto the mark: clipped to its own cell, then translated so
     its measured feet-centre lands on the window's anchor. */
  function showPose(i) {
    if (!el.sheet) return;
    var p = POSE[i] || POSE[0];
    el.sheet.style.clipPath = clipFor(i);
    el.sheet.style.transform = 'translate3d(' + p[0] + 'px,' + p[1] + 'px,0)';
  }

  /* THE WORDS COME FROM THE SCRIPT, never from here. js/script.js is
     the one place a string the learner reads or hears is allowed to
     live, and the suite asserts it — so this writes whatever is in
     CG.SCRIPT_BRIEF and has no opinion about what that is. */
  function fill() {
    var s = CG.SCRIPT_BRIEF;
    if (!s) return;
    var lines = [s.hello].concat(s.lines || []);
    el.say.forEach(function (n, i) {
      if (n) n.textContent = lines[i] || '';
    });
  }

  function tick() {
    var f = frame(Date.now() - t0);
    if (el.holder) {
      el.holder.style.transform =
        'translate3d(' + f.x.toFixed(2) + 'px,' + f.y.toFixed(2) + 'px,0)';
    }
    if (el.bird) el.bird.style.transform = 'scale(' + f.k.toFixed(4) + ')';
    if (el.sheet && f.cell !== lastCell) {
      lastCell = f.cell;
      showPose(f.cell);
    }
    if (el.bubble) {
      el.bubble.style.opacity = f.bubble.o.toFixed(3);
      el.bubble.style.transform = 'scale(' + f.bubble.k.toFixed(4) + ')';
    }
    el.say.forEach(function (n, i) {
      if (!n) return;
      n.style.opacity = f.say[i].toFixed(3);
      n.style.transform = 'translateY(' + ((1 - f.say[i]) * 12).toFixed(2) + 'px)';
    });
    if (f.t >= BEAT.end) { finish(false); return; }
    raf = window.requestAnimationFrame(tick);
  }

  function finish(skipped) {
    if (!running) return;
    running = false;
    if (raf) { window.cancelAnimationFrame(raf); raf = null; }
    clearTimers();

    /* every inline value handed back, so nothing this file wrote is
       still sitting on an element the next screen owns */
    if (el.layer) el.layer.hidden = true;
    lastCell = -1;
    if (el.sheet) { el.sheet.style.clipPath = ''; el.sheet.style.transform = ''; }
    if (el.bubble) { el.bubble.style.opacity = ''; el.bubble.style.transform = ''; }
    el.say.forEach(function (n) {
      if (n) { n.style.opacity = ''; n.style.transform = ''; }
    });
    if (el.stage) el.stage.classList.remove('brief-live');

    /* THE AIRCRAFT COMES BACK HERE, and it has to be here rather than
       in the arrival: run() hid it because a parked aircraft sitting on
       the origin for six seconds behind a blurred ocean is not part of
       this beat. The arrival's own first frame overwrites this value,
       and there is no paint between the two — a promise's .then is a
       microtask — so setting it back cannot flash. Doing it here rather
       than there is also what keeps the game correct if the arrival is
       missing: the aircraft is simply visible, on its station. */
    if (CG.planeControl) CG.planeControl.opacity(1);

    if (settle) { settle(); settle = null; }
    pending = null;
  }

  /* reduced motion: she is simply there, and so is the line */
  function runStill() {
    if (el.holder) {
      el.holder.style.transform = 'translate3d(' + ON.x + 'px,' + ON.y + 'px,0)';
    }
    if (el.bird) el.bird.style.transform = 'scale(' + ON.k + ')';
    showPose(0);
    if (el.bubble) { el.bubble.style.opacity = '1'; el.bubble.style.transform = 'none'; }
    el.say.forEach(function (n) {
      if (n) { n.style.opacity = '1'; n.style.transform = 'none'; }
    });
    /* the reading time is kept — it is the point of the beat — and only
       the movement is dropped */
    later(BEAT.shut, function () { finish(false); });
  }

  function run() {
    grab();
    /* a second call joins the first, it does not cut it short */
    if (running) return pending;
    running = true;
    lastCell = -1;
    reduced = !!(window.matchMedia &&
                 window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    fill();

    return (pending = new Promise(function (resolve) {
      settle = resolve;

      if (el.layer) el.layer.hidden = false;
      /* THE REFLOW IS LOAD-BEARING. The layer is `hidden` until this
         line, so it has no computed style to transition FROM: unhide it
         and add the class in the same task and the scrim's first
         computed opacity is already 1, which snaps it on instead of
         fading it up. Reading offsetWidth forces layout at opacity 0
         first, and the class change then has something to animate from.
         Same trick, same reason, as restarting the arrival's veil. */
      if (el.layer) void el.layer.offsetWidth;
      /* the water goes soft, on a class with a CSS transition rather
         than per-frame — see the header */
      if (el.stage) el.stage.classList.add('brief-live');
      /* THE AIRCRAFT IS PUT AWAY, on the IMAGE rather than on the
         holder. The holder carries a 460ms opacity transition for the
         screen states, so hiding it there would fade the aircraft out
         in view and fade it back in over the sea; #plane has no opacity
         transition at all, which is what makes this instant at both
         ends. finish() puts it back. */
      if (CG.planeControl) CG.planeControl.opacity(0);

      /* SHE SPEAKS ONCE, AS ONE UTTERANCE. Three say() calls would
         cancel each other — say() cancels whatever is talking — and the
         bubble's own stagger is what paces the reading anyway.

         The timeline does not wait for the voice. Every beat in this
         file is a fixed offset from the click, which is what makes the
         whole thing checkable without rendering; hanging the exit on a
         speech engine would make its length a property of the device.
         BEAT.shut is set to cover the line with room to spare instead. */
      later(BEAT.land, function () {
        if (CG.Voice && CG.SCRIPT_BRIEF) {
          CG.Voice.say(CG.SCRIPT_BRIEF.voice || CG.SCRIPT_BRIEF.hello, true);
        }
      });

      if (reduced) { runStill(); return; }

      /* THE WATER SHARPENS AS SHE LEAVES, not after she has gone: the
         blur is what said "look here", and it should stop saying it at
         the moment there is nothing there to look at. */
      later(BEAT.leave, function () {
        if (el.stage) el.stage.classList.remove('brief-live');
      });

      /* THE BACKSTOP. requestAnimationFrame stops completely in a
         backgrounded tab, so without this a player who presses START
         and switches away comes back to a game that never started. A
         timer is throttled there but never stopped, and finish() is
         idempotent, so whichever arrives first wins. */
      later(BEAT.end + 60, function () { finish(false); });

      t0 = Date.now();
      tick();
    }));
  }

  return {
    run: run,
    skip: function () { finish(true); },
    isRunning: function () { return running; },
    /* exposed so the whole timeline can be checked without rendering */
    frame: frame,
    BEAT: BEAT,
    POSE: POSE,
    clipFor: clipFor,
    WINDOW_W: WINDOW_W,
    WINDOW_H: WINDOW_H,
    ANCHOR_X: ANCHOR_X,
    ANCHOR_Y: ANCHOR_Y,
    FLAP: FLAP,
    TALK: TALK,
    IN: IN,
    ON: ON,
    OFF: OFF
  };
})();
