/* ===================================================================
   CO-ORDINATE GEOMETRY — THE ARRIVAL  (played on START)
   -------------------------------------------------------------------
   THE SECOND OF TWO CINEMATICS. js/intro.js is the first: the aircraft
   climbing into frame while the world materialises around it, before
   the introduction screen. This one runs when the learner presses
   START, and carries them into the first mission.

   THREE SCENES, TWO FADES. Not one continuous shot:

     SEA       four seconds inbound above open water, climbing north
     - fade -
     RUNWAY    the aircraft is over the NEAR threshold, runs up the
               strip, touches down, rolls out and stops at the far end
     CROSS     it leaves the strip for its station on the chart, in
               full view, and stops on the point it plays from
     - fade -   two seconds; the game assembles underneath it
     GAME

   WHY IT IS CUT AND NOT DISSOLVED
   Fading the runway up through the ocean means watching the background
   itself morph — green land bleeding out of blue water, with both
   readable at once for most of a second. A fade to a veil and back is
   how a change of place is normally shown, and it lets the camera be
   somewhere else on the other side: over the sea it is tucked in
   behind the aircraft, and on the runway it is looking along the whole
   length of the strip. Neither shot has to compromise to make a join
   with the other.

   FOUR THINGS THAT ARE THE WAY THEY ARE ON PURPOSE

   1. IT FLIES UP THE FRAME, heading 0 for the entire flight: in from
      the bottom, north the whole way, and it lands still going north.
      This whole cinematic is the mirror of the one it replaced, which
      came in from the TOP of frame nose-down and landed toward the
      camera.

      IT NOW AGREES WITH js/intro.js, which was always flown this way —
      that one climbs into frame from below at heading 0. So both
      cinematics carry the same idea of which way north is, and the
      aircraft no longer turns through 180 degrees between the two.

      THE COST, stated because it is real: running away up the strip
      means the aircraft shrinks through the rollout rather than growing,
      and comes to rest at the point furthest from the viewer. That is
      the price of the direction. W_PARK is chosen to pay as little of
      it as possible — see there.

   2. IT ONLY EVER SLOWS DOWN once the wheels are on. The rollout's
      easing is chosen so its velocity falls monotonically; an aircraft
      that accelerates out of touchdown reads as a bounce. That
      constraint is what fixes V_TOUCH — see slopes().

   3. THE RUNWAY IS SHOWN WHOLE, AT FULL SCREEN, and never moves. It
      is a fixed camera looking down the entire strip. There is no
      dolly: any zoom above 1 crops the artwork — the 1.28 this
      replaced was cutting 22% of it away — and the whole point of the
      shot is that you can see the runway end to end. The motion is
      the aircraft travelling the frame, and the artwork's own painted
      perspective does the rest: the strip is 258px wide at the far
      threshold against 300px at the near one, so the aircraft shrinks
      as it runs away up it. The speed lines went with the dolly; against a
      fixed camera, ground streaking the whole frame would be claiming
      motion the shot does not have.

   4. THE AIRCRAFT IS THE ONE THING THAT NEVER DISSOLVES. It fades on
      both sides of the FIRST fade, because that one is a cut to another
      place and the aircraft is in a different spot and size on the far
      side of it.

      THE SECOND FADE NO LONGER HIDES IT, and that is the point of the
      CROSS beat. The aircraft used to fade out at the end of the
      rollout, jump to its station while invisible, and be brought back
      by the veil — so the learner never saw it arrive at the point it
      then plays from. Now it stays at full opacity and travels there in
      view, and the veil dissolves the runway into the chart AROUND it.

      WHICH MEANS IT HAS TO PAINT ABOVE THE VEIL. .layer-cine is z-index
      10 against the aircraft's 9, and the veil peaks at 0.92 — so left
      where it was, the crossing would happen behind a near-opaque wash
      and none of it would be seen. .plane-holder.above-veil lifts it to
      11 for the whole of the second fade and is taken off only when the
      veil is removed, so it never drops back under a veil that is still
      up. See the class in styles.css.

      It is on north from the first frame to the last, so unlike the
      flight this replaced there is no 180-degree turn to hide anywhere.

   frame(t) is a pure function of the clock: it returns the complete
   visual state at time t and touches nothing. tick() is the only thing
   that writes to the DOM. That split is what makes the whole timeline
   checkable without rendering a single pixel.
   =================================================================== */
window.CG = window.CG || {};

CG.Arrival = (function () {
  'use strict';

  /* ---- the beat table ---------------------------------------------
     Milliseconds from the click. The whole cinematic reads its timing
     from here, so nothing can drift out of step; scale these to make it
     shorter. SEA is deliberately exactly four seconds. */
  var BEAT = {
    approach: 0,       /* inbound, high over open water               */
    veil:     4000,    /* the first fade — the aircraft goes first     */
    runway:   4300,    /* veil peak: the runway scene begins           */
    touch:    5000,    /* the wheels meet the tarmac                   */
    stop:     7200,    /* rolled out to a standstill                   */
    /* IT LEAVES FOR ITS STATION 300ms after the wheels stop turning —
       long enough to read as parked (it has been all but stationary
       since about 7000), short enough that the crossing gets the rest
       of the cinematic's tail and does not have to hurry.

       This beat costs nothing in length: it is carved out of the 500ms
       settle that used to run from `stop` to `close`, so the whole
       arrival is still 9.7s end to end. What it buys is the 1160ms from
       here to `hand`, which is the crossing's entire budget. */
    cross:    7500,
    close:    7700,    /* the second fade begins — 2000ms, end to end   */
    /* THE HANDOVER, at the veil's peak rather than at its end. The
       game's own reveals take up to 620ms (the panel tint; the dock is
       360, the chart 420, the interface 460), and if control changes
       hands only once the veil has cleared then all of that fades in
       AFTERWARDS, in the open — which is the translucent stuff arriving
       after the transition is supposed to be over. Handing over here
       puts every one of those reveals underneath the veil, finished and
       solid before it lifts. */
    hand:     8660,
    end:      9700     /* the veil reaches zero and is taken away      */
  };

  /* ---- geometry, measured out of the runway artwork ------------------------
     Stage pixels on the 1920x1080 canvas. The artwork is 1672x941 —
     exactly 16:9 — so it fills the canvas with no crop, and reading its
     pixels gives the tarmac centreline at x = 0.497w and the strip
     running from y = 53px (far threshold) to y = 1041px (near one). */
  var CENTRELINE = 954;
  /* It flies up the frame the whole way, so it points north the whole
     way. The supplied art already points north at 0 degrees, which is
     why this is a bare 0 and no artwork had to be flipped to get it. */
  var HEADING = 0;

  /* SCENE 1 — above the sea. Dead straight UP the centreline, and
     slow: 220px over four seconds is 55px/s, against the game's own
     cruise of 175px/s. The aircraft is almost stationary in frame on
     purpose; the cloud streaming DOWN past it is what carries the
     speed, which is how a tracking shot works. That is also why every
     puff in CLOUDS runs the opposite way to the flight: the world falls
     away behind an aircraft, and reversing the flight without reversing
     the weather would have the two disagreeing about which way it is
     going — with the weather winning, because it is what moves.

     It climbs the lower half of the frame, 830 up to 610: the mirror of
     the 470-down-to-250 descent this replaced, so the composition is
     the one that was already signed off, only pointed the other way.
     With the nose up it is the TAIL that has to clear the frame rather
     than the nose — at the start, 176px of span is 205px of height,
     which leaves 142px under the tail at the lowest point of the drift.

     It is the biggest the aircraft ever is — bigger, deliberately, than
     anything in the runway scene. This is a close tracking shot on the
     aircraft alone; that is a wide shot of a whole strip. The cut
     between them happens at zero opacity, so the two sizes are never on
     screen together and nothing has to reconcile them. */
  var SEA = { y0: 830, y1: 610, w0: 176, w1: 224 };

  /* SCENE 2 — the runway, end to end, at full screen and 1:1. The
     aircraft enters over the NEAR threshold and runs the whole length
     of the strip away from the viewer. Because the artwork is now
     unscaled, these are positions on the painted runway itself: the
     near threshold is at y=1041 and the far one at y=53, so it enters
     97px in and rests 97px short of the far end — 794px of tarmac, four
     fifths of the strip, which is about what a landing uses.

     THE ARTWORK NEEDED NO CHANGE to be landed on this way round. It is
     symmetrical end to end — a threshold bar block at each end and a
     dashed centreline between them — so the strip reads as a strip from
     either direction, and it is only the aircraft that is reversed.

     Largest over the near threshold, smallest parked at the far one:
     something shrinking is something going away, and there is no frame
     in the scene that contradicts it. Every one of these positions sits
     over painted tarmac, x = CENTRELINE +/- half a wingspan against a
     strip 258px wide at its narrowest. */
  var RW_START_Y = 944, RW_START_W = 192;
  var TOUCH_Y    = 734, TOUCH_W    = 172;
  /* Where it comes to rest, 97px short of the painted far threshold at
     y=53: a 132px aircraft is 154px tall, so its nose reaches y=73 and
     overhangs the bar block by the 20px the near-end park it replaced
     overhung its own.

     W_PARK IS HELD AT 132 rather than mirrored all the way down to the
     118 the far end used to receive. This is the last clear look at the
     aircraft before the chart takes it over, and 132 hands off to the
     ~98px station without a jump — so the whole cinematic now steps
     down 224 -> 192 -> 132 -> 98 and never contradicts itself. */
  var PARK_Y = 150, W_PARK = 132;

  /* Speed at the moment the wheels meet, in px/ms. It is the fastest
     the aircraft ever moves, and it is fixed from below rather than
     chosen: the cubic meeting it can only decelerate all the way to a
     stop if its opening slope clears (3 - m1) / 2, and any slower a
     touchdown drops it under that bar and puts a brief acceleration —
     a bounce — right after the wheels are down. */
  var V_TOUCH = 0.39;

  /* Where the game wants the aircraft: stage 1's origin, at the
     wingspan syncPlaneScale() asks for. Read from the same config the
     game reads, so the two cannot drift apart — and that matters more
     now than it did, because the CROSS beat flies to this point in full
     view instead of jumping to it unseen. If it were off by a few
     pixels or a few px of span, the handover would show as a twitch at
     the exact moment the veil lifts and the learner is looking at it.

     It is also why the crossing ends at h.w rather than at any figure
     of its own: 98.6px is what syncPlaneScale() will set a frame later,
     so the aircraft is already the size it plays at before the game is
     handed the controls. */
  function station() {
    var s = (CG.STAGES && CG.STAGES[1]) || { cell: 116, origin: { x: 612, y: 870 } };
    return {
      x: s.origin.x,
      y: s.origin.y,
      w: Math.max(88, Math.min(108, 0.85 * s.cell))
    };
  }

  /* ---- easing ------------------------------------------------------ */
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function easeOut(u) { u = clamp01(u); return 1 - Math.pow(1 - u, 3); }
  function easeIO(u)  {
    u = clamp01(u);
    return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
  }
  function mix(a, b, u) { return a + (b - a) * u; }

  /* ---- velocity-matched easing --------------------------------------
     Eases laid end to end do not make a smooth flight. Each one opens
     and closes at whatever velocity its own curve happens to have, so
     the joins lurch — measured, on the takeoff this replaced, an
     easeOut opened at 834px/s against the phase before it exiting at
     252px/s: a 3.3x jump at exactly the frame the player is watching.

     hermite(u, m0, m1) is the cubic through (0,0) and (1,1) whose end
     slopes are m0 and m1, expressed as multiples of the phase's own
     average speed. Give a phase the slope its neighbour hands over at
     and velocity is continuous across the join. */
  function hermite(u, m0, m1) {
    u = clamp01(u);
    var a = m0 - 2 + m1, b = 3 - 2 * m0 - m1;
    return ((a * u + b) * u + m0) * u;
  }

  function rate(dist, ms) { return dist / ms; }

  /* Every slope here is DERIVED from the beat table and the distances,
     never written down, so retiming a beat keeps the joins smooth
     rather than quietly reintroducing a lurch.

     The runway descent opens from a CUT, so there is no incoming
     velocity to match — 0.9 reads as a stabilised approach that then
     accelerates into the flare. Everything after that is pinned: the
     descent has to close at touchdown speed, the rollout has to open
     there and close at whatever the settle opens at. */
  function slopes() {
    /* THE DISTANCES ARE MAGNITUDES, and have to be now the aircraft
       runs UP the frame: every one of these deltas is negative, a
       negative rate flips the sign of both slopes, and a hermite handed
       negative end slopes leaves the runway backwards before it ever
       moves forwards. Math.abs is the whole fix — hermite works on
       progress and mix() carries the direction — and it leaves these
       numbers identical to the ones the old direction produced, so the
       flight is retimed nowhere and the no-bounce bound below still
       clears by the same margin. */
    var desD = Math.abs(TOUCH_Y - RW_START_Y),   desMs = BEAT.touch - BEAT.runway;
    var rolD = Math.abs((PARK_Y + 6) - TOUCH_Y), rolMs = BEAT.stop - BEAT.touch;
    /* The settle now runs to `cross` rather than to `close`, so it has
       300ms instead of 500 for the same 6px. Derived, not written down,
       so it simply follows: the creep is quicker, the rollout's closing
       slope rises to meet it, and the no-bounce bound below is cleared
       by MORE than it was — 1.4844 against 1.3858. */
    var setD = 6,                                setMs = BEAT.cross - BEAT.stop;
    var vSettle = 3 * rate(setD, setMs);      /* easeOut opens at 3x average */
    return {
      des: [0.9, V_TOUCH / rate(desD, desMs)],
      rol: [V_TOUCH / rate(rolD, rolMs), vSettle / rate(rolD, rolMs)]
    };
  }

  /* ===================================================================
     frame(t) — the complete visual state at time t, and nothing else.
     Pure: no DOM, no side effects, no clock of its own.

     o is the aircraft's opacity; runway is null while there is no
     runway on screen. deg is 0 for the whole flight, because the
     aircraft never turns: it is on north from the first frame to the
     last, the crossing included.

     o only ever leaves 1 for the first fade. From `runway` onward the
     aircraft is solid for the rest of the cinematic — there is no
     second fade-out any more, because there is no longer a hidden move
     to cover.
     =================================================================== */
  function frame(t) {
    var u, e, f = { t: t, phase: '', deg: HEADING, bank: 0, o: 1, runway: null };

    if (t < BEAT.veil) {
      /* SCENE 1 — FOUR SECONDS ABOVE THE SEA, dead straight and linear.
         A cruise holds its speed, and easing it would have the aircraft
         coasting to a halt in mid-air. It climbs the frame and grows as
         it descends toward the field. There is no runway on screen at
         all: this is the open-water shot the start screen dissolves
         onto.

         The bob is windowed by sin(pi*u), which is zero at both ends.
         Without that window the aircraft would step by however much the
         bob happened to be worth at the boundary. */
      u = clamp01((t - BEAT.approach) / (BEAT.veil - BEAT.approach));
      var win = Math.sin(u * Math.PI);
      var secs = (t - BEAT.approach) / 1000;
      f.phase = 'approach';
      f.x = CENTRELINE + Math.sin(secs * 2 * Math.PI * 0.19 + 1.1) * 4 * win;
      f.y = mix(SEA.y0, SEA.y1, u) + Math.sin(secs * 2 * Math.PI * 0.30) * 5 * win;
      f.w = mix(SEA.w0, SEA.w1, u);

    } else if (t < BEAT.runway) {
      /* THE FIRST FADE, first half. The aircraft fades out where the
         sea shot left it while the veil comes up over the top. Nothing
         else moves; the change of place happens at the peak, with the
         frame already covered. */
      u = clamp01((t - BEAT.veil) / (BEAT.runway - BEAT.veil));
      f.phase = 'veil';
      f.x = CENTRELINE;
      f.y = SEA.y1;
      f.w = SEA.w1;
      f.o = 1 - easeIO(u);

    } else if (t < BEAT.touch) {
      /* SCENE 2 — THE RUNWAY, from the near threshold. The aircraft
         and the strip fade up together over the first 300ms as the veil
         falls away, so the cut is never seen from either side.

         It is already descending as it fades in: an aircraft hanging
         motionless in the air for a third of a second, however faint,
         reads as a still frame rather than as an approach. */
      u = clamp01((t - BEAT.runway) / (BEAT.touch - BEAT.runway));
      var sd = slopes();
      e = hermite(u, sd.des[0], sd.des[1]);
      var fadeIn = easeIO(clamp01((t - BEAT.runway) / 300));
      f.phase = 'descent';
      f.x = CENTRELINE;
      f.y = mix(RW_START_Y, TOUCH_Y, e);
      f.w = mix(RW_START_W, TOUCH_W, e);
      f.o = fadeIn;
      f.runway = { o: fadeIn };

    } else if (t < BEAT.stop) {
      /* THE ROLLOUT, decelerating the whole way up the strip. The
         runway does not move — it is a fixed camera on the whole strip
         — so the travel IS the aircraft crossing the frame. It stops
         6px short of the park and 2px above the park width, and the
         settle below closes both of those gaps: the creep is still
         forwards along the direction of travel, which up the frame
         means PARK_Y + 6 rather than the PARK_Y - 6 it read before. */
      u = clamp01((t - BEAT.touch) / (BEAT.stop - BEAT.touch));
      var sr = slopes();
      e = hermite(u, sr.rol[0], sr.rol[1]);
      f.phase = 'rollout';
      f.x = CENTRELINE;
      f.y = mix(TOUCH_Y, PARK_Y + 6, e);
      f.w = mix(TOUCH_W, W_PARK + 2, e);
      f.runway = { o: 1 };

    } else if (t < BEAT.cross) {
      /* SETTLED at the far end of the strip. The last 6px of creep
         further up it as the brakes take hold, eased so it reaches a
         genuine standstill rather than stopping dead — and easeOut
         closes at zero slope, which is what lets the crossing below
         open from a standstill without a lurch at the join. */
      u = clamp01((t - BEAT.stop) / (BEAT.cross - BEAT.stop));
      e = easeOut(u);
      f.phase = 'stop';
      f.x = CENTRELINE;
      f.y = mix(PARK_Y + 6, PARK_Y, e);
      f.w = mix(W_PARK + 2, W_PARK, e);
      f.runway = { o: 1 };

    } else {
      /* THE CROSSING — the aircraft goes to the point it plays from,
         and it is SEEN doing it. 797px from the far end of the strip
         down to stage 1's origin, shrinking 132px of span to the 98.6
         the chart wants, at full opacity the whole way.

         hermite(u, 0, 0) IS THE SMOOTHSTEP, and both zeroes are doing a
         job. The 0 at the start matches the standstill it is leaving —
         the settle above closes at zero slope, so there is no kick off
         the parking spot. The 0 at the end matches the station, which
         is somewhere the aircraft has to be genuinely stopped: the game
         takes the controls one frame later and any residual velocity
         would show as a twitch under the lifting veil. Between them it
         peaks at 1.5x its own average, 1030px/s, which is brisk but is
         the whole 797px inside the tail the cinematic already had.

         IT STAYS ON NORTH AND DOES NOT BANK. The station is south-west
         of the parking spot, so a heading taken from the path's own
         tangent would swing the nose 205 degrees round and back inside
         1160ms — busier than the beat it sits in, and it would undo the
         one thing the reversed flight now guarantees, which is that the
         aircraft is on north from the first frame to the last. Held on
         north it reads as what it is: not a fresh flight, but the
         aircraft being carried to its mark while the world dissolves
         around it. Turning it properly is a heading line and about
         900ms more of tail, if the cinematic is ever allowed to grow.

         THE RUNWAY GOES WITH THE AIRCRAFT, not with the veil, and that
         is worth a paragraph because the obvious wiring is wrong. Tied
         to `close` on a 700ms ramp — the veil's own clock — the tarmac
         is still at 91% two hundred milliseconds into the crossing, and
         what you see for those frames is an aircraft sliding BACKWARDS
         down a solid runway it has just landed on. Tied to `cross` on a
         500ms ramp it dissolves as the aircraft leaves: the smoothstep
         is nearly flat over its first 200ms, so by the time the
         aircraft has moved its own length the tarmac is down to 26%,
         and there is nothing left to read the backwards drift against.

         It has to go regardless — a full-frame island of green land
         left underneath a lifting veil would be revealed sitting on top
         of the chart — and at 500ms from `cross` it is gone by 8000ms,
         540ms before the veil peaks and 660ms before the game is handed
         the controls. The cost is 200ms of island fading in the clear
         before the veil starts. That is a fade-out to the open water
         already painted underneath, not the runway-into-chart
         cross-dissolve this file rejects at the top; and the headlands
         still start their fly-in at close-400 behind tarmac that is
         then at full strength, so they are part-seated before anything
         reveals them. */
      u = clamp01((t - BEAT.cross) / (BEAT.hand - BEAT.cross));
      var h = station();
      e = hermite(u, 0, 0);
      f.phase = 'cross';
      f.x = mix(CENTRELINE, h.x, e);
      f.y = mix(PARK_Y,     h.y, e);
      f.w = mix(W_PARK,     h.w, e);
      f.o = 1;
      f.runway = { o: 1 - easeIO(clamp01((t - BEAT.cross) / 500)) };
    }
    return f;
  }

  /* ===================================================================
     PLAYBACK
     =================================================================== */
  var el = {}, raf = null, timers = [], settle = null, running = false;
  /* the in-flight run()'s promise, handed back to any second caller */
  var pending = null;
  var t0 = 0, reduced = false;

  function grab() {
    el.stage    = document.getElementById('stage');
    el.runway   = document.getElementById('layerRunway');
    el.art      = document.getElementById('runwayArt');
    el.wake     = document.getElementById('rwWake');
    el.back     = document.getElementById('cineBack');
    el.front    = document.getElementById('cineFront');
    el.flash    = document.getElementById('cineFlash');
    el.plane    = document.getElementById('plane');
    /* the HOLDER, not the image: z-index has to go on the positioned
       ancestor that .layer-cine is a sibling of */
    el.holder   = document.getElementById('planeHolder');
    el.heat     = el.runway ? el.runway.querySelector('.rw-heat') : null;
  }

  function later(ms, fn) { timers.push(window.setTimeout(fn, ms)); }
  function clearTimers() { timers.forEach(window.clearTimeout); timers = []; }

  /* ---- the effects, spawned rather than authored one by one -------- */

  function puff(x, y, big) {
    if (reduced || !el.wake) return;
    var d = document.createElement('div');
    d.className = big ? 'rw-puff big' : 'rw-puff';
    d.style.left = x + 'px';
    d.style.top = y + 'px';
    el.wake.appendChild(d);
    window.setTimeout(function () {
      if (d.parentNode) d.parentNode.removeChild(d);
    }, 1200);
  }

  /* Cloud drifting DOWN past the aircraft, which is what makes an
     almost-stationary aircraft read as one flying UP the frame. This is
     the flight's direction cue, not decoration: the aircraft only moves
     220px in four seconds, so the weather is doing nearly all of the
     talking, and a puff going the wrong way would simply overrule the
     nose. Every y and dy here is the mirror of the set this replaced —
     y' = 1080 - y and dy' = -dy — so each puff enters and leaves at the
     same distance from its own edge of the frame as before, and the
     timings, the lateral drift and the depth are all untouched.

     `front` decides which side of the aircraft each puff passes, and
     that is the whole depth cue. Every one finishes before the descent
     begins, so none is ever snapped away mid-drift. */
  var CLOUDS = [
    { at:    0, x: 1180, y: 320, dx:  180, dy:  760, k: 1.9, o: 0.44, d: 2800, front: true  },
    { at:  240, x:  720, y: 260, dx: -220, dy:  700, k: 1.7, o: 0.36, d: 2900, front: false },
    { at:  560, x: 1420, y: 500, dx:  260, dy:  640, k: 2.1, o: 0.40, d: 2600, front: true  },
    { at:  800, x:  880, y: 580, dx: -120, dy:  820, k: 1.6, o: 0.30, d: 2900, front: false },
    { at: 1000, x: 1060, y: 200, dx:   60, dy:  880, k: 1.8, o: 0.34, d: 2700, front: false }
  ];

  function cloud(c) {
    if (reduced) return;
    var host = c.front ? el.front : el.back;
    if (!host) return;
    var d = document.createElement('div');
    d.className = 'cine-puff';
    d.style.left = c.x + 'px';
    d.style.top = c.y + 'px';
    d.style.setProperty('--dx', c.dx + 'px');
    d.style.setProperty('--dy', c.dy + 'px');
    d.style.setProperty('--k', c.k);
    d.style.setProperty('--o', c.o);
    d.style.setProperty('--d', c.d + 'ms');
    d.appendChild(document.createElement('i'));
    d.appendChild(document.createElement('i'));
    d.appendChild(document.createElement('i'));
    host.appendChild(d);
    window.setTimeout(function () {
      if (d.parentNode) d.parentNode.removeChild(d);
    }, c.d + 60);
  }

  /* THE TWO FADES. One element, two animations: the mid fade has to
     reach near-opacity because it is hiding a change of place, while
     the closing one only softens a dissolve whose moving parts have
     already faded themselves out. Restarting an animation needs the
     class off, a reflow, and the class back on — without the reflow
     the browser coalesces the two and nothing plays. */
  var MID_MS = 700;
  function veil(kind) {
    if (!el.flash) return;
    el.flash.classList.remove('mid', 'go');
    void el.flash.offsetWidth;
    el.flash.classList.add(kind);
  }

  /* ---- the writing end -------------------------------------------- */
  function tick() {
    var f = frame(Date.now() - t0);
    var pc = CG.planeControl;
    if (pc) {
      pc.atStage(f.x, f.y);
      pc.width(f.w);
      pc.heading(f.deg, f.bank);
      pc.opacity(f.o);
    }
    /* On the LAYER, not the image: the heat haze is a sibling of the
       artwork inside it, and fading only the image would leave the haze
       shimmering over the open sea in the first scene. */
    if (f.runway && el.runway) el.runway.style.opacity = f.runway.o.toFixed(3);
    if (f.t >= BEAT.hand) { finish(false); return; }
    raf = window.requestAnimationFrame(tick);
  }

  function finish(skipped) {
    if (!running) return;
    running = false;
    if (raf) { window.cancelAnimationFrame(raf); raf = null; }
    clearTimers();

    /* A skip must not leave the headlands still flying in over the top
       of the first mission, so the class comes off and they are simply
       there. */
    if (skipped && el.stage) el.stage.classList.remove('intro-land');

    if (el.runway) {
      el.runway.hidden = true;
      el.runway.style.opacity = '';
      if (el.art) { el.art.style.transform = ''; el.art.style.opacity = ''; }
    }
    if (el.wake)  el.wake.innerHTML = '';
    if (el.plane) el.plane.classList.remove('flying');

    /* only the spawned cloud: cineFlash lives in these
       layers permanently and must survive the clear */
    [el.back, el.front].forEach(function (host) {
      if (!host) return;
      var p = host.querySelectorAll('.cine-puff'), i;
      for (i = p.length - 1; i >= 0; i--) p[i].parentNode.removeChild(p[i]);
    });
    if (el.back) el.back.hidden = true;

    /* THE VEIL FINISHES ITS OWN FADE AND THEN GOES, and it is the last
       thing on screen either way: everything the game reveals is
       already solid underneath it by the time control changes hands.
       So there is never a translucent layer sitting over a playable
       game — only a veil on its way to zero, reaching it exactly when
       it is removed.

       The remaining time is read from the beat table rather than
       written down, so retiming the fade cannot leave the veil being
       cut off part-way. A plain timer, not later(): clearTimers() must
       not take this one. */
    var veiling = !!(el.flash && el.flash.classList.contains('go'));
    /* THE AIRCRAFT COMES DOWN OFF z-index 11 WITH THE VEIL, never
       before it: while the veil is up the aircraft is the only thing not
       dissolving, and the two have to stop being true at the same
       moment. On the skip path there is no veil to wait for. */
    function releasePlane() {
      if (el.holder) el.holder.classList.remove('above-veil');
    }
    if (el.front) {
      if (veiling) {
        window.setTimeout(function () {
          el.front.hidden = true;
          el.flash.classList.remove('mid', 'go');
          releasePlane();
        }, BEAT.end - BEAT.hand);
      } else {
        el.front.hidden = true;
        if (el.flash) el.flash.classList.remove('mid', 'go');
        releasePlane();
      }
    } else {
      releasePlane();
    }

    CG.Audio.duck('flight', false);
    CG.Audio.engineStop();
    if (CG.planeControl) CG.planeControl.home();
    if (settle) { settle(); settle = null; }
    pending = null;
  }

  /* ---- the reduced-motion cut --------------------------------------
     The same story with nothing moving: the aircraft down on the
     runway, the clearance, and then the game. */
  function runStill() {
    if (el.runway) { el.runway.hidden = false; el.runway.style.opacity = '1'; }
    if (el.art) el.art.style.transform = 'none';
    if (CG.planeControl) {
      CG.planeControl.atStage(CENTRELINE, PARK_Y);
      CG.planeControl.width(W_PARK);
      CG.planeControl.heading(HEADING, 0);
      CG.planeControl.opacity(1);
    }
    later(900, function () {
      if (el.stage) el.stage.classList.add('intro-land');
      CG.Audio.play('landfall');
    });
    later(1300, function () { finish(false); });
  }

  /* ===================================================================
     run() — resolves when control should pass to the game
     =================================================================== */
  function run() {
    grab();
    /* A SECOND CALL JOINS THE FIRST, it does not cut it short. This
       used to read finish(true) — a skip by another name, reachable by
       anything that called run() twice. Nothing does today, and if
       something ever does it should wait for the landing, not cancel
       it. */
    if (running) return pending;
    running = true;
    reduced = !!(window.matchMedia &&
                 window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    if (el.stage) el.stage.classList.remove('intro-land');
    if (el.back)  el.back.innerHTML = '';
    if (el.wake)  el.wake.innerHTML = '';
    if (el.front) el.front.hidden = false;
    if (el.back)  el.back.hidden = false;
    if (el.flash) el.flash.classList.remove('mid', 'go');

    /* NOTHING SKIPS THIS. The pointer listener went first — a stray tap
       or accidental touch is not a decision the player was trying to
       make — and the keydown listener has now followed it for the same
       reason: a hand resting on the arrow keys, or an early press
       reaching for the first mission, was cutting the landing short by
       accident. The cinematic plays once per session and is under ten
       seconds, so it simply plays. CG.Arrival.skip() remains for tests
       and the console. */

    return (pending = new Promise(function (resolve) {
      settle = resolve;

      if (reduced) { runStill(); return; }

      /* The runway layer goes up straight away but at zero opacity, so
         that frame() owns its whole life: it is invisible through the
         sea shot and fades up with the aircraft on the far side of the
         cut. Raising it later would race the animation frame. */
      if (el.runway) {
        el.runway.hidden = false;
        el.runway.style.opacity = '0';
      }

      /* SCENE 1 — the engine bed and cloud rushing up. The arrival is
         wordless and silent of speech: no caption, no voice line. The
         aircraft, the water and the runway say where you are, and the
         game does its own talking once it has control. */
      CG.Audio.duck('flight', true);          /* the bed steps back */
      CG.Audio.engineStart();
      CLOUDS.forEach(function (c) {
        later(BEAT.approach + c.at, function () { cloud(c); });
      });

      /* THE FIRST FADE. Every delay below is measured from the first
         frame, never from the beat it belongs to: nesting one later()
         inside another adds the two offsets together and silently
         pushes the effect out of step with the flight it belongs to. */
      later(BEAT.veil, function () {
        veil('mid');
        CG.Audio.play('airframeRush');
      });
      /* the mid veil's class has to be off again before the closing one
         goes on, or the second animation never starts */
      later(BEAT.veil + MID_MS + 40, function () {
        if (el.flash) el.flash.classList.remove('mid');
      });

      /* SCENE 2 — up the strip. TOUCH: the wheels, a burst of smoke
         off both mains, then reverse thrust while it is still fast.

         THE SMOKE NEEDED NO NEW MATHS and reads better than it did.
         Every puff is spawned at f.y + 18 or f.y + 20 — down the frame
         from the aircraft — into a wake layer that does not move. Under
         the old direction that was AHEAD of a machine travelling down
         the frame, so it rolled through its own smoke; travelling up,
         the same offset is BEHIND it, and the smoke is left on the
         tarmac where the wheels made it. */
      later(BEAT.runway, function () { if (el.plane) el.plane.classList.add('flying'); });
      later(BEAT.touch, function () {
        CG.Audio.play('touchdown');
        var f = frame(Date.now() - t0), i;
        for (i = 0; i < 3; i++) {
          puff(CENTRELINE - 30 - i * 10, f.y + 18 + i * 5, true);
          puff(CENTRELINE + 30 + i * 10, f.y + 18 + i * 5, true);
        }
        if (el.plane) el.plane.classList.remove('flying');
      });
      later(BEAT.touch + 180, function () { CG.Audio.play('reverseThrust'); });
      var n;
      /* trailing smoke, thinning out as it slows */
      for (n = 0; n < 10; n++) {
        later(BEAT.touch + 140 + n * 150, function () {
          var f = frame(Date.now() - t0);
          puff(CENTRELINE - 30, f.y + 20);      /* one per main wheel */
          puff(CENTRELINE + 30, f.y + 20);
        });
      }

      /* STOP — down, stopped, engines winding down. The heat haze is
         painted at a fixed point on screen, so it can only be on once
         the ground has stopped moving underneath it. */
      later(BEAT.stop, function () {
        CG.Audio.engineStop();
        CG.Audio.play('spoolDown');
      });

      /* LANDFALL — the headlands are behind the runway layer, so their
         fly-in starts hidden and is already part-seated by the time the
         runway fades out and reveals them. */
      later(BEAT.close - 400, function () {
        if (el.stage) el.stage.classList.add('intro-land');
        CG.Audio.play('landfall');
      });

      /* THE CROSSING RIDES ABOVE THE VEIL. Put on here rather than at
         `close` because the crossing starts first, and taken off only
         when the veil is removed — see finish(). Dropping it at the
         handover instead would send a fully solid aircraft back under a
         veil still sitting at its 0.92 peak, which is a pop on the one
         frame the learner is watching hardest.

         NO ENGINE, AND NO .flying. The engines spooled down at `stop`
         and this is not a second departure — it is a reposition under a
         dissolve. Restarting them for 1160ms, or lifting the sprite on
         .flying, would both claim a flight the shot is not selling. */
      later(BEAT.cross, function () {
        if (el.holder) el.holder.classList.add('above-veil');
      });

      /* THE SECOND FADE, into the game */
      later(BEAT.close, function () {
        veil('go');
        CG.Audio.play('reveal');
        CG.Audio.duck('flight', false);
      });

      /* THE BACKSTOP. requestAnimationFrame stops completely in a
         backgrounded tab, so without this a player who presses PLAY and
         switches away comes back to a game that never started. A timer
         is throttled there but never stopped, and finish() is
         idempotent, so whichever of the two arrives first wins. */
      later(BEAT.hand + 60, function () { finish(false); });

      t0 = Date.now();
      if (CG.planeControl) CG.planeControl.free(true);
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
    CLOUDS: CLOUDS,
    SEA: SEA,
    station: station,
    hermite: hermite,
    slopes: slopes,
    CENTRELINE: CENTRELINE,
    HEADING: HEADING,
    RW_START_Y: RW_START_Y,
    FAR_THRESHOLD: 53,
    NEAR_THRESHOLD: 1041,
    RW_START_W: RW_START_W,
    TOUCH_Y: TOUCH_Y,
    TOUCH_W: TOUCH_W,
    PARK_Y: PARK_Y,
    W_PARK: W_PARK,
    V_TOUCH: V_TOUCH
  };
})();
