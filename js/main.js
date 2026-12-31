/**
 * AMZ 视觉个人作品集 — Interactive Behaviors
 * 0. Scrollbar-safe viewport width sync (--vw) so 1440s stage never clips under Windows scrollbars
 * 1. Accessible mobile navigation drawer
 * 2. Opening entrance animation lifecycle cleanup
 * 3. Smooth scrolling for same-page hash anchors
 * 4. Infinite auto-scrolling + mouse/touch draggable portfolio showcase strip + click lightbox
 * 5. Scroll reveal for Page 2 Resume section
 */

// 0. Keep --vw synced to clientWidth (excluding vertical scrollbar width)
(function initViewportWidthVar() {
  var root = document.documentElement;
  function sync() {
    root.style.setProperty('--vw', root.clientWidth + 'px');
  }
  sync();
  window.addEventListener('resize', sync);
})();

// 1. Mobile menu disclosure pattern
(function initMobileMenu() {
  var nav = document.getElementById('nav');
  if (!nav) return;

  var btn = nav.querySelector('.menu-btn');
  var menu = document.getElementById('menu');
  if (!btn || !menu) return;

  var mobileQuery = matchMedia(
    '(max-width: 599.98px) and (max-aspect-ratio: 14/15), (max-width: 523.98px)'
  );

  function setMenuOpen(open, returnFocus) {
    nav.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');

    if (open) {
      var firstLink = menu.querySelector('a');
      if (firstLink) {
        setTimeout(function () {
          firstLink.focus({ preventScroll: true });
        }, 30);
      }
    } else if (returnFocus) {
      btn.focus();
    }
  }

  btn.addEventListener('click', function () {
    setMenuOpen(!nav.classList.contains('is-open'), false);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) {
      setMenuOpen(false, true);
    }
  });

  document.addEventListener('pointerdown', function (e) {
    if (nav.classList.contains('is-open') && !nav.contains(e.target)) {
      setMenuOpen(false, false);
    }
  });

  menu.addEventListener('click', function (e) {
    if (e.target.closest('a') && mobileQuery.matches) {
      setMenuOpen(false, false);
    }
  });

  mobileQuery.addEventListener('change', function (m) {
    if (!m.matches) setMenuOpen(false, false);
  });
})();

// 2. Remove entrance choreography class once the final reveal completes
(function initEntranceCleanup() {
  var root = document.documentElement;
  if (!root.classList.contains('has-entrance')) return;

  var lastEl = document.querySelector('.showcase') || document.querySelector('.logos');
  if (!lastEl) {
    root.classList.remove('has-entrance');
    return;
  }

  var fallback = /[?&]rec=1/.test(location.search)
    ? 0
    : setTimeout(finish, 2600);

  function finish() {
    clearTimeout(fallback);
    lastEl.removeEventListener('animationend', onEnd);
    root.classList.remove('has-entrance');
  }

  function onEnd() {
    finish();
  }

  lastEl.addEventListener('animationend', onEnd);
})();

// 3. Smooth scrolling for hash anchors pointing to same-page sections
(function initSmoothAnchors() {
  document.addEventListener('click', function (e) {
    var link = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!link) return;

    var href = link.getAttribute('href');
    if (!href || href === '#') return;

    if (href === '#top') {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    var targetId = decodeURIComponent(href.slice(1));
    var target = document.getElementById(targetId);
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
})();

// 4. Lenticular Carousel (exact video match: gap=12, borderRadius=20)
//    - Idle cards: 100% crystal-clear native photos with prominent center-spotlight scale vs subtle dimmed side cards
//    - Continuous slow right-to-left drift + drag-to-throw + bottom minimal segmented rail & prev/next controls
//    - On hover: 3D pointer-tracking tilt + ultra-fine vertical lenticular ribs + sweeping diagonal holographic
//      rainbow diffraction band + rib-sliced bottom-left editorial title reveal!
(function initPortfolioShowcase() {
  var viewport = document.getElementById('showcaseViewport');
  var track = document.getElementById('showcaseTrack');
  var pageTop = document.getElementById('top');
  var dotsWrap = document.getElementById('lenticularDots');
  var prevBtn = document.getElementById('lenticularPrev');
  var nextBtn = document.getElementById('lenticularNext');
  if (!viewport || !track) return;

  var originals = Array.prototype.slice.call(track.children);
  var itemCount = originals.length;
  if (!itemCount) return;

  // Build bottom minimal segmented indicator bars
  var dotButtons = [];
  if (dotsWrap) {
    dotsWrap.innerHTML = '';
    for (var di = 0; di < itemCount; di++) {
      (function (idx) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'lenticular-dot' + (idx === 0 ? ' is-active' : '');
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-label', '切换到第 ' + (idx + 1) + ' 个作品');
        b.addEventListener('click', function () {
          jumpToItem(idx);
        });
        dotsWrap.appendChild(b);
        dotButtons.push(b);
      })(di);
    }
  }

  // Build 5 identical groups (2 before + 1 original + 2 after) for seamless edge-to-edge looping even on ultrawide monitors
  var GROUPS = 5;
  var beforeFrag = document.createDocumentFragment();
  var afterFrag = document.createDocumentFragment();
  for (var g = 0; g < 2; g++) {
    originals.forEach(function (card) {
      var cBefore = card.cloneNode(true);
      cBefore.setAttribute('aria-hidden', 'true');
      beforeFrag.appendChild(cBefore);

      var cAfter = card.cloneNode(true);
      cAfter.setAttribute('aria-hidden', 'true');
      afterFrag.appendChild(cAfter);
    });
  }
  track.insertBefore(beforeFrag, track.firstChild);
  track.appendChild(afterFrag);

  var allCards = Array.prototype.slice.call(track.children);
  var reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var heroInView = true;

  var cardStates = allCards.map(function (el) {
    return {
      el: el,
      surface: el.querySelector('.work-card__surface'),
      imgEl: el.querySelector('img'),
      prism: el.querySelector('.lenticular-prism'),
      ribs: el.querySelector('.lenticular-ribs'),
      caption: el.querySelector('.lenticular-caption'),
      itemIdx: parseInt(el.getAttribute('data-index') || '0', 10),
      hoverMix: 0,     // 0 = pure clean idle photo, 1 = full lenticular holographic lens mode
      reveal: 0,       // 0..1 lenticular rib-sliced reveal sweep driven by cursor angle
      px: 0.5,         // smoothed local cursor X [0..1]
      py: 0.5,         // smoothed local cursor Y [0..1]
      targetPx: 0.5,
      targetPy: 0.5,
      // Per-card underdamped jelly springs (squash-stretch, shear jiggle, rubber-band lag, vertical bounce)
      jShear: 0,
      jShearVel: 0,
      jStretch: 0,
      jStretchVel: 0,
      jLagX: 0,
      jLagVel: 0,
      jPopY: 0,
      jPopVel: 0,
      activeStyled: false
    };
  });

  var loopWidth = 0;
  var viewportWidth = 0;
  var cardWidth = 272;
  var cardStep = 284;
  var offset = 0;
  var initialized = false;
  var activeDotIdx = -1;

  // Smooth jump target (when clicking prev/next or progress rail dots)
  var targetOffset = null;

  var isDragging = false;
  var isHovering = false;
  var hoveredState = null;
  var pointerClientX = -9999;
  var pointerClientY = -9999;
  var grabbedCard = null;
  var grabbedIdx = -1;
  var pointerId = null;
  var dragStartX = 0;
  var dragStartOffset = 0;
  var lastPointerX = 0;
  var lastPointerTime = 0;
  var velocity = 0;
  var lastDragVel = 0;
  var movedDistance = 0;
  var waveTime = 0;

  // Tactile global jelly force (feeds coupled per-card underdamped oscillators)
  var targetForce = 0;

  // Calm right-to-left continuous drift speed (px/sec at 1440px reference)
  var BASE_SPEED = 26;

  function setActiveDot(idx) {
    if (idx === activeDotIdx || !dotButtons.length) return;
    activeDotIdx = idx;
    for (var i = 0; i < dotButtons.length; i++) {
      dotButtons[i].classList.toggle('is-active', i === idx);
      dotButtons[i].setAttribute('aria-selected', i === idx ? 'true' : 'false');
    }
  }

  function jumpToItem(itemIdx) {
    if (!loopWidth || !viewportWidth) return;
    // Find nearest cloned instance of itemIdx to current center
    var currentCenter = offset + viewportWidth * 0.5;
    var bestTarget = offset;
    var bestDist = Infinity;
    for (var i = 0; i < cardStates.length; i++) {
      if (cardStates[i].itemIdx !== itemIdx) continue;
      var cPos = i * cardStep + cardWidth * 0.5;
      var candOffset = cPos - viewportWidth * 0.5;
      var dist = Math.abs(cPos - currentCenter);
      if (dist < bestDist) {
        bestDist = dist;
        bestTarget = candOffset;
      }
    }
    velocity = 0;
    targetOffset = bestTarget;
  }

  function stepCarousel(dir) {
    if (!loopWidth) return;
    var base = targetOffset !== null ? targetOffset : offset;
    velocity = 0;
    targetOffset = base + dir * cardStep;
  }

  if (prevBtn) prevBtn.addEventListener('click', function () { stepCarousel(-1); });
  if (nextBtn) nextBtn.addEventListener('click', function () { stepCarousel(1); });

  function measure() {
    var total = track.scrollWidth;
    if (!total) return;
    var nextLoop = total / GROUPS;
    viewportWidth = viewport.clientWidth || window.innerWidth || 1440;
    if (allCards.length >= 2) {
      cardWidth = allCards[0].offsetWidth || 272;
      cardStep = allCards[1].offsetLeft - allCards[0].offsetLeft || (cardWidth + 12);
    }

    if (!initialized && nextLoop > 0) {
      // Start in the middle group (#2) with card #2 (Outdoor Power) centered heroically in the spotlight
      offset = nextLoop * 2 + cardStep * 2 + cardWidth * 0.5 - viewportWidth * 0.5;
      initialized = true;
    } else if (loopWidth > 0 && nextLoop > 0) {
      offset = (offset / loopWidth) * nextLoop;
    }
    loopWidth = nextLoop;
    normalize();
    renderTrack();
  }

  function normalize() {
    if (loopWidth <= 0) return;
    while (offset >= loopWidth * 3) {
      offset -= loopWidth;
      if (targetOffset !== null) targetOffset -= loopWidth;
    }
    while (offset < loopWidth * 2) {
      offset += loopWidth;
      if (targetOffset !== null) targetOffset += loopWidth;
    }
  }

  function renderTrack() {
    track.style.transform = 'translate3d(' + (-offset).toFixed(2) + 'px, 0, 0)';
  }

  // Lightbox modal setup
  var lightbox = document.getElementById('lightbox');
  var lightboxImg = document.getElementById('lightboxImg');
  var lightboxTag = document.getElementById('lightboxTag');
  var lightboxTitle = document.getElementById('lightboxTitle');
  var lightboxOpen = false;

  function openLightbox(card) {
    if (!lightbox || !card) return;
    var img = card.querySelector('img');
    var src = card.getAttribute('data-src') || (img && (img.currentSrc || img.src));
    if (!src) return;
    lightboxImg.src = src;
    lightboxImg.alt = (img && img.alt) || '';
    lightboxTag.textContent = card.getAttribute('data-tag') || '';
    lightboxTitle.textContent = card.getAttribute('data-title') || '';
    lightbox.hidden = false;
    lightboxOpen = true;
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.hidden = true;
    lightboxOpen = false;
  }

  window.__openPortfolioLightbox = openLightbox;

  if (lightbox) {
    lightbox.addEventListener('click', function (e) {
      if (e.target && e.target.hasAttribute('data-close')) closeLightbox();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && lightboxOpen) {
        e.stopImmediatePropagation();
        closeLightbox();
      }
    });
    document.querySelectorAll('.bento-card:not(.bento-card--catalog-trigger)').forEach(function (card) {
      card.addEventListener('click', function () { openLightbox(card); });
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openLightbox(card);
        }
      });
    });
  }

  // Robust viewport-level pointer tracking (hit-tested against un-tilted card bounds in tick()
  // so 3D rotateX/rotateY never causes edge-shrink pointerleave flicker!)
  viewport.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch' || isDragging) return;
    isHovering = true;
    pointerClientX = e.clientX;
    pointerClientY = e.clientY;
  });

  // Pointer drag-to-throw handlers with tactile jelly squish & elastic release rebound
  viewport.addEventListener('pointerdown', function (e) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    isDragging = true;
    targetOffset = null;
    pointerId = e.pointerId;
    dragStartX = e.clientX;
    dragStartOffset = offset;
    lastPointerX = e.clientX;
    lastPointerTime = performance.now();
    velocity = 0;
    lastDragVel = 0;
    movedDistance = 0;
    targetForce = 0;

    if (grabbedCard) grabbedCard.classList.remove('is-grabbed');
    grabbedCard = e.target && e.target.closest ? e.target.closest('.work-card') : null;
    grabbedIdx = grabbedCard ? allCards.indexOf(grabbedCard) : -1;
    if (grabbedCard) grabbedCard.classList.add('is-grabbed');

    // Tactile jelly squish impulse rippling outward from the grabbed card
    if (!reducedMotion && grabbedIdx >= 0) {
      for (var si = 0; si < cardStates.length; si++) {
        var dist = Math.abs(si - grabbedIdx);
        if (dist > 4) continue;
        var falloff = Math.exp(-dist * 0.65);
        cardStates[si].jStretchVel += 1.35 * falloff;
        cardStates[si].jPopVel += 58 * falloff;
      }
    }

    viewport.classList.add('is-dragging');
    try { viewport.setPointerCapture(pointerId); } catch (err) {}
  });

  viewport.addEventListener('pointermove', function (e) {
    if (!isDragging || e.pointerId !== pointerId) return;
    var now = performance.now();
    var dxTotal = e.clientX - dragStartX;
    var dxStep = e.clientX - lastPointerX;
    var dt = Math.max(now - lastPointerTime, 1);

    movedDistance = Math.max(movedDistance, Math.abs(dxTotal));
    offset = dragStartOffset - dxTotal;
    var instVel = (dxStep / dt) * 1000;
    var prevVel = velocity;
    velocity = velocity * 0.42 + instVel * 0.58;
    lastDragVel = velocity;
    targetForce = Math.max(-1.6, Math.min(1.6, velocity / 360));

    // Sudden direction-change / yank impulse excites juicy per-card jelly wobble
    var velKick = Math.max(-1.4, Math.min(1.4, (velocity - prevVel) / 720));
    if (!reducedMotion && Math.abs(velKick) > 0.08) {
      var anchor = grabbedIdx >= 0 ? grabbedIdx : Math.round((offset + viewportWidth * 0.5) / cardStep);
      for (var ki = 0; ki < cardStates.length; ki++) {
        var d = Math.abs(ki - anchor);
        if (d > 5) continue;
        var w = Math.exp(-d * 0.35);
        cardStates[ki].jShearVel += velKick * 3.8 * w;
        cardStates[ki].jStretchVel += Math.abs(velKick) * 0.55 * w;
      }
    }

    lastPointerX = e.clientX;
    lastPointerTime = now;
    normalize();
    renderTrack();
  });

  function endDrag(e) {
    if (!isDragging || (pointerId !== null && e.pointerId !== pointerId)) return;
    isDragging = false;
    viewport.classList.remove('is-dragging');
    if (grabbedCard) {
      grabbedCard.classList.remove('is-grabbed');
      grabbedCard = null;
    }

    // Elastic jelly rebound jiggle on release (boing-boing-boing!)
    if (!reducedMotion && movedDistance >= 6) {
      var releaseDir = lastDragVel >= 0 ? 1 : -1;
      var releaseMag = Math.min(1.5, Math.max(0.35, Math.abs(lastDragVel) / 480));
      var anchor = grabbedIdx >= 0 ? grabbedIdx : Math.round((offset + viewportWidth * 0.5) / cardStep);
      for (var ri = 0; ri < cardStates.length; ri++) {
        var d = Math.abs(ri - anchor);
        if (d > 6) continue;
        var w = Math.exp(-d * 0.28);
        cardStates[ri].jShearVel += -releaseDir * releaseMag * 8.5 * w;
        cardStates[ri].jStretchVel += -releaseMag * 1.15 * w;
        cardStates[ri].jPopVel += -48 * releaseMag * w;
      }
    }
    grabbedIdx = -1;

    try {
      if (pointerId !== null) viewport.releasePointerCapture(pointerId);
    } catch (err) {}
    pointerId = null;

    if (movedDistance < 6 && e.type === 'pointerup') {
      var target = document.elementFromPoint(e.clientX, e.clientY);
      var card = target && target.closest ? target.closest('.work-card') : null;
      if (card) openLightbox(card);
    }
  }

  viewport.addEventListener('pointerup', endDrag);
  viewport.addEventListener('pointercancel', endDrag);

  viewport.addEventListener('pointerenter', function (e) {
    if (e.pointerType === 'touch') return;
    isHovering = true;
    pointerClientX = e.clientX;
    pointerClientY = e.clientY;
  });
  viewport.addEventListener('pointerleave', function () {
    isHovering = false;
    hoveredState = null;
    pointerClientX = -9999;
    pointerClientY = -9999;
  });

  viewport.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepCarousel(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepCarousel(-1);
    }
  });

  viewport.addEventListener(
    'wheel',
    function (e) {
      var delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : 0;
      if (delta !== 0) {
        e.preventDefault();
        targetOffset = null;
        offset += delta;
        targetForce = Math.max(-0.85, Math.min(0.85, -delta / 55));
        normalize();
        renderTrack();
      }
    },
    { passive: false }
  );

  if (typeof IntersectionObserver !== 'undefined' && pageTop) {
    var io = new IntersectionObserver(
      function (entries) {
        heroInView = entries[0] && entries[0].isIntersecting;
      },
      { threshold: 0.01 }
    );
    io.observe(pageTop);
  }

  if (typeof ResizeObserver !== 'undefined') {
    var ro = new ResizeObserver(measure);
    ro.observe(track);
  }
  window.addEventListener('resize', measure);
  window.addEventListener('load', measure);
  measure();

  // Main 60/120fps loop: full-bleed edge-to-edge drift + living idle jelly wobble + underdamped drag bounce + hover lenticular
  var prevTime = performance.now();
  function tick(now) {
    var dt = Math.min((now - prevTime) / 1000, 0.05);
    prevTime = now;

    if (heroInView && !lightboxOpen && loopWidth > 0) {
      if (!reducedMotion) waveTime += dt;

      if (isDragging) {
        if (now - lastPointerTime > 70) {
          velocity *= Math.pow(0.015, dt);
          targetForce *= Math.pow(0.025, dt);
        }
      } else if (targetOffset !== null) {
        var diff = targetOffset - offset;
        if (Math.abs(diff) < 0.6) {
          offset = targetOffset;
          targetOffset = null;
          targetForce = 0;
        } else {
          offset += diff * Math.min(1, dt * 8.5);
          targetForce = Math.max(-1.1, Math.min(1.1, -diff / 180));
        }
        normalize();
        renderTrack();
      } else {
        if (Math.abs(velocity) > 8) {
          offset -= velocity * dt;
          velocity *= Math.pow(0.055, dt);
          targetForce = Math.max(-1.35, Math.min(1.35, velocity / 460));
        } else {
          velocity = 0;
          targetForce *= Math.pow(0.015, dt);
          if (!reducedMotion) {
            // Smooth slow right-to-left continuous drift (pauses cleanly while inspecting a hovered card)
            var scaleFactor = Math.min(Math.max(viewportWidth / 1440, 0.55), 1.35);
            var speed = hoveredState ? 0 : BASE_SPEED * scaleFactor * (isHovering ? 0.25 : 1);
            offset += speed * dt;
          }
        }
        normalize();
        renderTrack();
      }

      var halfW = viewportWidth * 0.5;
      var scaleRef = Math.min(Math.max(viewportWidth / 1440, 0.52), 1.35);
      var closestIdx = 0;
      var closestDist = Infinity;
      var anchorIdx = grabbedIdx >= 0 ? grabbedIdx : Math.round((offset + halfW - cardWidth * 0.5) / cardStep);

      // Hit-test pointer against un-tilted card layout geometry (rock-solid, zero 3D-tilt flicker)
      var nextHovered = null;
      var vpRect = null;
      var localMouseX = -9999;
      var localMouseY = -9999;
      var cardH = allCards[0] ? (allCards[0].offsetHeight || 164) : 164;
      if (isHovering && !isDragging && pointerClientX > -9000) {
        vpRect = viewport.getBoundingClientRect();
        localMouseX = pointerClientX - vpRect.left;
        localMouseY = pointerClientY - vpRect.top;
        var cardTopInVp = (vpRect.height - cardH) * 0.5;
        if (localMouseY >= cardTopInVp - 18 && localMouseY <= cardTopInVp + cardH + 18) {
          for (var hi = 0; hi < cardStates.length; hi++) {
            var hLeft = hi * cardStep - offset;
            if (localMouseX >= hLeft - 4 && localMouseX <= hLeft + cardWidth + 4) {
              nextHovered = cardStates[hi];
              nextHovered.targetPx = Math.max(0, Math.min(1, (localMouseX - hLeft) / cardWidth));
              nextHovered.targetPy = Math.max(0, Math.min(1, (localMouseY - cardTopInVp) / cardH));
              break;
            }
          }
        }
      }
      hoveredState = nextHovered;

      for (var i = 0; i < cardStates.length; i++) {
        var st = cardStates[i];
        var centerX = i * cardStep + cardWidth * 0.5 - offset;

        if (centerX < -cardWidth * 1.6 || centerX > viewportWidth + cardWidth * 1.6) {
          if (st.activeStyled) {
            st.hoverMix = 0;
            st.reveal = 0;
            st.activeStyled = false;
            if (st.surface) {
              st.surface.style.transform = '';
              st.surface.style.borderRadius = '';
            }
            if (st.imgEl) st.imgEl.style.transform = '';
            if (st.prism) st.prism.style.opacity = '0';
            if (st.ribs) st.ribs.style.opacity = '0';
            if (st.caption) st.caption.style.opacity = '0';
          }
          // Relax offscreen springs quietly
          st.jShear = 0; st.jShearVel = 0;
          st.jStretch = 0; st.jStretchVel = 0;
          st.jLagX = 0; st.jLagVel = 0;
          st.jPopY = 0; st.jPopVel = 0;
          continue;
        }

        var distFromCenter = Math.abs(centerX - halfW);
        if (distFromCenter < closestDist) {
          closestDist = distFromCenter;
          closestIdx = st.itemIdx;
        }

        // Smooth center spotlight curve (center card notably larger & brighter, side cards subtly smaller & dimmer)
        var normDist = Math.min(1, distFromCenter / (cardStep * 1.15));
        var centerBell = 0.5 * (1 + Math.cos(normDist * Math.PI));

        var isHov = (!isDragging && hoveredState === st);
        st.hoverMix += ((isHov ? 1 : 0) - st.hoverMix) * Math.min(1, dt * (isHov ? 14 : 4.8));
        st.px += ((isHov ? st.targetPx : 0.5) - st.px) * Math.min(1, dt * 15);
        st.py += ((isHov ? st.targetPy : 0.5) - st.py) * Math.min(1, dt * 15);

        // Lenticular rib-sliced reveal follows mouse angle across the card
        var targetReveal = isHov ? Math.min(1, Math.max(0.42, st.px * 1.15 + 0.14)) : 0;
        st.reveal += (targetReveal - st.reveal) * Math.min(1, dt * (isHov ? 12 : 5.2));

        // 1) Per-card underdamped jelly springs (propagating outward from grabbed/center card!)
        var distFromAnchor = Math.abs(i - anchorIdx);
        var chainSoftness = 1 / (1 + distFromAnchor * 0.14);
        var shearK = (isDragging ? 195 : 175) * chainSoftness;
        var shearD = isDragging ? 9.5 : 6.6; // underdamped -> juicy 2-3x Jell-O jiggle on release!
        var shearTarget = targetForce * (isDragging ? 1.0 : 0.72);
        st.jShearVel += ((shearTarget - st.jShear) * shearK - st.jShearVel * shearD) * dt;
        st.jShear += st.jShearVel * dt;

        // Volume-preserving subtle squash & stretch spring (soft horizontal stretch on pull, tall rebound on release)
        var stretchTarget = Math.min(0.075, Math.abs(targetForce) * 0.048);
        var stretchK = 220 * chainSoftness;
        var stretchD = isDragging ? 10.5 : 7.0;
        st.jStretchVel += ((stretchTarget - st.jStretch) * stretchK - st.jStretchVel * stretchD) * dt;
        st.jStretch += st.jStretchVel * dt;

        // Elastic rubber-band spacing lag (cards trail progressively behind the grabbed card & spring back!)
        var lagTarget = isDragging
          ? Math.max(-26, Math.min(26, -targetForce * Math.min(3.5, distFromAnchor) * 8.5))
          : 0;
        var lagK = 165 * chainSoftness;
        var lagD = isDragging ? 9.8 : 6.8;
        st.jLagVel += ((lagTarget - st.jLagX) * lagK - st.jLagVel * lagD) * dt;
        st.jLagX += st.jLagVel * dt;

        // Vertical elastic bounce spring (squishes down on grab, springs upward on release!)
        st.jPopVel += (-st.jPopY * 210 - st.jPopVel * 7.2) * dt;
        st.jPopY += st.jPopVel * dt;

        // Clamp near-zero spring tail so cards settle completely still during calm auto-slide
        if (!isDragging && Math.abs(targetForce) < 0.001) {
          if (Math.abs(st.jShear) < 0.0006 && Math.abs(st.jShearVel) < 0.002) { st.jShear = 0; st.jShearVel = 0; }
          if (Math.abs(st.jStretch) < 0.0004 && Math.abs(st.jStretchVel) < 0.002) { st.jStretch = 0; st.jStretchVel = 0; }
          if (Math.abs(st.jLagX) < 0.01 && Math.abs(st.jLagVel) < 0.05) { st.jLagX = 0; st.jLagVel = 0; }
          if (Math.abs(st.jPopY) < 0.01 && Math.abs(st.jPopVel) < 0.05) { st.jPopY = 0; st.jPopVel = 0; }
        }

        // Combine hover lenticular 3D tilt + organic soft-body jelly deformation (ZERO rigid skewX parallelogram!)
        var hoverRotY = (st.px - 0.5) * 26 * st.hoverMix;
        var hoverRotX = -(st.py - 0.5) * 18 * st.hoverMix;
        var jellyWeight = 1 - st.hoverMix * 0.7;
        var jAmt = st.jShear * jellyWeight;

        var totalRotY = hoverRotY + jAmt * 7.5;
        var totalRotZ = jAmt * 1.6;

        // Subtle volume-preserving jelly scaleX / scaleY (keeps corners soft & natural, never sheared)
        var baseScale = 0.915 + centerBell * 0.165 + st.hoverMix * 0.05;
        var squashFactor = Math.max(-0.075, Math.min(0.085, st.jStretch * jellyWeight));
        var scaleX = baseScale * (1 + squashFactor);
        var scaleY = baseScale / (1 + squashFactor);

        var liftY = -centerBell * 2 * scaleRef - st.hoverMix * 5 * scaleRef + st.jPopY * scaleRef;
        var shiftX = st.jLagX * scaleRef * jellyWeight;

        st.el.classList.toggle('is-hovered', st.hoverMix > 0.15);
        st.el.style.transform =
          'translate3d(' + shiftX.toFixed(2) + 'px, ' + liftY.toFixed(2) + 'px, 0) ' +
          'scale(' + scaleX.toFixed(4) + ', ' + scaleY.toFixed(4) + ')';

        // Apply gentle 3D banking + organic elliptical border-radius cushion morph (NO skewX parallelogram!)
        if (st.surface) {
          if (Math.abs(hoverRotX) > 0.02 || Math.abs(totalRotY) > 0.02 || Math.abs(totalRotZ) > 0.02) {
            st.surface.style.transform =
              'rotateX(' + hoverRotX.toFixed(2) + 'deg) ' +
              'rotateY(' + totalRotY.toFixed(2) + 'deg) ' +
              'rotateZ(' + totalRotZ.toFixed(2) + 'deg)';
          } else if (st.surface.style.transform) {
            st.surface.style.transform = '';
          }

          if (Math.abs(jAmt) > 0.015 || Math.abs(squashFactor) > 0.008) {
            var baseR = 20 * scaleRef;
            var stretchPx = squashFactor * 36 * scaleRef;
            var minR = 11 * scaleRef;
            var maxR = 38 * scaleRef;
            var rTLx = Math.max(minR, Math.min(maxR, baseR - jAmt * 5.8 * scaleRef + stretchPx));
            var rTRx = Math.max(minR, Math.min(maxR, baseR + jAmt * 7.6 * scaleRef + stretchPx));
            var rBRx = Math.max(minR, Math.min(maxR, baseR + jAmt * 5.6 * scaleRef + stretchPx));
            var rBLx = Math.max(minR, Math.min(maxR, baseR - jAmt * 7.2 * scaleRef + stretchPx));
            var rTLy = Math.max(minR, Math.min(maxR, baseR - jAmt * 3.6 * scaleRef));
            var rTRy = Math.max(minR, Math.min(maxR, baseR + jAmt * 5.2 * scaleRef));
            var rBRy = Math.max(minR, Math.min(maxR, baseR + jAmt * 3.4 * scaleRef));
            var rBLy = Math.max(minR, Math.min(maxR, baseR - jAmt * 4.6 * scaleRef));
            st.surface.style.borderRadius =
              rTLx.toFixed(1) + 'px ' + rTRx.toFixed(1) + 'px ' + rBRx.toFixed(1) + 'px ' + rBLx.toFixed(1) + 'px / ' +
              rTLy.toFixed(1) + 'px ' + rTRy.toFixed(1) + 'px ' + rBRy.toFixed(1) + 'px ' + rBLy.toFixed(1) + 'px';
          } else if (st.surface.style.borderRadius) {
            st.surface.style.borderRadius = '';
          }
        }

        // Subtle peek dimming on side cards, crystal-clear (filter: none) on center card or hover
        var bright = 0.76 + centerBell * 0.24 + st.hoverMix * (1 - (0.76 + centerBell * 0.24));
        st.el.style.filter = bright >= 0.992 ? 'none' : 'brightness(' + bright.toFixed(3) + ')';
        st.el.style.zIndex = String(Math.round(centerBell * 10 + st.hoverMix * 20));

        // Drive holographic rainbow diffraction beam, vertical micro-ribs & rib-sliced title + soft inner drag parallax
        if (st.hoverMix > 0.006) {
          st.activeStyled = true;
          if (st.imgEl) {
            var imgScale = 1 + st.hoverMix * 0.065;
            var imgShiftX = (st.px - 0.5) * -14 * st.hoverMix;
            var imgShiftY = (st.py - 0.5) * -8 * st.hoverMix;
            st.imgEl.style.transform =
              'scale(' + imgScale.toFixed(4) + ') translate3d(' + imgShiftX.toFixed(2) + 'px, ' + imgShiftY.toFixed(2) + 'px, 0)';
          }
          if (st.prism) {
            st.prism.style.opacity = (st.hoverMix * 0.78).toFixed(3);
            var bgX = (14 + st.px * 74).toFixed(1) + '%';
            var bgY = (18 + st.py * 60).toFixed(1) + '%';
            st.prism.style.backgroundPosition = bgX + ' ' + bgY;
          }
          if (st.ribs) {
            st.ribs.style.opacity = (st.hoverMix * 0.82).toFixed(3);
          }
          if (st.caption) {
            st.caption.style.opacity = (st.hoverMix * st.reveal).toFixed(3);
            var slatW = (0.7 + st.reveal * 2.5).toFixed(2) + 'px';
            var maskStr =
              'repeating-linear-gradient(90deg, #000 0px, #000 ' + slatW +
              ', rgba(0,0,0,0.14) ' + slatW + ', rgba(0,0,0,0.14) 3.2px)';
            st.caption.style.webkitMaskImage = maskStr;
            st.caption.style.maskImage = maskStr;
          }
        } else {
          if (st.activeStyled) {
            st.activeStyled = false;
            if (st.prism) st.prism.style.opacity = '0';
            if (st.ribs) st.ribs.style.opacity = '0';
            if (st.caption) st.caption.style.opacity = '0';
          }
          if (st.imgEl) {
            if (Math.abs(jAmt) > 0.015) {
              var dragImgScale = 1 + Math.min(0.04, Math.abs(jAmt) * 0.025);
              var dragImgX = Math.max(-7, Math.min(7, -jAmt * 5.5)) * scaleRef;
              st.imgEl.style.transform =
                'scale(' + dragImgScale.toFixed(4) + ') translate3d(' + dragImgX.toFixed(2) + 'px, 0, 0)';
            } else if (st.imgEl.style.transform) {
              st.imgEl.style.transform = '';
            }
          }
        }
      }

      setActiveDot(closestIdx);
    }

    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
})();

// 5. Scroll reveal for Page 2 Resume, Page 3 Selected Works & Page 4 Core Strengths
(function initSectionReveals() {
  if (
    matchMedia('(prefers-reduced-motion: reduce)').matches ||
    typeof IntersectionObserver === 'undefined'
  ) {
    return;
  }

  var configs = [
    { id: 'about', cls: 'resume-reveal' },
    { id: 'work', cls: 'works-reveal' },
    { id: 'strengths', cls: 'strengths-reveal' },
    { id: 'contact', cls: 'contact-reveal' }
  ];

  configs.forEach(function (cfg) {
    var section = document.getElementById(cfg.id);
    if (!section) return;
    section.classList.add(cfg.cls);

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            section.classList.add('is-visible');
            observer.disconnect();
          }
        });
      },
      { threshold: 0.12 }
    );

    observer.observe(section);
  });
})();

// 6. Touch / Click toggle support for Core Strengths cards on mobile & touchscreens
(function initStrengthCardsTouch() {
  var cards = document.querySelectorAll('.strength-card');
  if (!cards.length) return;

  cards.forEach(function (card) {
    card.addEventListener('click', function () {
      var wasActive = card.classList.contains('is-active');
      cards.forEach(function (c) {
        c.classList.remove('is-active');
      });
      if (!wasActive && matchMedia('(hover: none)').matches) {
        card.classList.add('is-active');
      }
    });
  });
})();

// 7. GradientASCII (React Bits WebGL2 Port) — 动态 OKLab 渐变光影 + 实时 ASCII 字符矩阵背景
//    - 仅在页面滚动至第三屏「视觉作品」(#work) 时显现，并固定锚定在第三屏原位（不跟随滚动条移动）
//    - 配色已与站点暗黑黑曜石 + 日蚀橙金视觉体系统一且适当压暗，确保文字清晰易读
//    - 支持进入解码过渡（intro）、鼠标划过字符扰动（mouseInteraction）与点击涟漪波（clickEffect: 'wave'）
//    - 离屏时通过 IntersectionObserver 自动暂停渲染，0% 闲置 GPU 占用
(function initGradientAscii() {
  var section = document.getElementById('work');
  var container = document.getElementById('gradientAsciiBg');
  var canvas = document.getElementById('gradientAsciiCanvas');
  if (!section || !container || !canvas) return;

  var MAX_COLORS = 8;
  var MAX_CLICKS = 4;
  var MAX_TRAIL = 24;
  var CLICK_LIFE = 1.2;
  var TRAIL_LIFE = 0.7;
  var TRAIL_STEP = 0.015;
  var INTRO_SECONDS = 2.4;
  var ATLAS_CELL_W = 60;
  var ATLAS_CELL_H = 100;
  var ATLAS_COLUMNS = 16;
  var FONT_SCALE = 0.78;
  var DEFAULT_COLORS = ['#1e3fd8', '#f6f8ff', '#a5d8ff', '#38bdf8'];
  var DEFAULT_CHARACTERS = ' =+xX0S8#@';
  var DEFAULT_FONT = '"Geist Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  var SHAPES = { horizon: 0, pinch: 1, rise: 2, eclipse: 3 };
  var CLICK_EFFECTS = { none: 0, wave: 1, burst: 2 };

  // [可自定义] GradientASCII 效果配置项（与 React Bits Props 一一对应）
  // 锚定在第三屏「视觉作品」内，整体保持适度深暗以确保前景文字与作品卡片高对比识别
  // 如需原版冷蓝配色，将 colors 替换为 ['#1e3fd8', '#f6f8ff', '#a5d8ff', '#38bdf8']
  var config = {
    colors: ['#a63408', '#f09638', '#d96618', '#361104'],
    shape: 'horizon', // 'horizon' | 'pinch' | 'rise' | 'eclipse'
    characters: ' =+xX0S8#@',
    cellSize: 18,
    density: 0.8,
    glyphOpacity: 0.84,
    gradientOpacity: 0.52,
    glow: 0.26,
    depthOfField: 0,
    flicker: 0.22,
    softness: 0.5,
    scale: 1.05,
    flow: 0.55,
    speed: 0.9,
    grain: 0.06,
    variation: 0,
    mouseInteraction: true,
    scrambleRadius: 0.11,
    clickEffect: 'wave', // 'wave' | 'burst' | 'none'
    intro: true,
    lightMode: false,
    fontFamily: DEFAULT_FONT,
    dpr: undefined
  };

  var VERTEX = [
    '#version 300 es',
    'out vec2 vUv;',
    'void main() {',
    '  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));',
    '  vUv = p;',
    '  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);',
    '}'
  ].join('\n');

  var COMMON = [
    'float hash12(vec2 p) {',
    '  vec3 q = fract(vec3(p.xyx) * 0.1031);',
    '  q += dot(q, q.yzx + 33.33);',
    '  return fract((q.x + q.y) * q.z);',
    '}'
  ].join('\n');

  var FIELD = [
    '#version 300 es',
    'precision highp float;',
    'precision highp int;',
    'uniform float uAspect;',
    'uniform float uTime;',
    'uniform int uShape;',
    'uniform vec3 uRamp[8];',
    'uniform int uCount;',
    'uniform float uScale;',
    'uniform float uSoftness;',
    'uniform float uFlow;',
    'uniform vec2 uSeed;',
    'uniform vec4 uTrail[24];',
    'uniform float uRadius;',
    'uniform vec4 uClicks[4];',
    'uniform int uClickEffect;',
    'uniform float uIntro;',
    'uniform float uFrame;',
    'in vec2 vUv;',
    'layout(location = 0) out vec4 outColor;',
    'layout(location = 1) out vec4 outAux;',
    COMMON,
    'vec2 hash22(vec2 p) {',
    '  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.103, 0.0973));',
    '  q += dot(q, q.yzx + 33.33);',
    '  return fract((q.xx + q.yz) * q.zy) * 2.0 - 1.0;',
    '}',
    'float noise(vec2 p) {',
    '  vec2 i = floor(p);',
    '  vec2 f = fract(p);',
    '  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);',
    '  float a = dot(hash22(i), f);',
    '  float b = dot(hash22(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));',
    '  float c = dot(hash22(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));',
    '  float d = dot(hash22(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));',
    '  return 0.5 + 0.5 * mix(mix(a, b, u.x), mix(c, d, u.x), u.y);',
    '}',
    'vec3 labToRgb(vec3 lab) {',
    '  float l = lab.x + 0.3963377774 * lab.y + 0.2158037573 * lab.z;',
    '  float m = lab.x - 0.1055613458 * lab.y - 0.0638541728 * lab.z;',
    '  float s = lab.x - 0.0894841775 * lab.y - 1.2914855480 * lab.z;',
    '  l = l * l * l;',
    '  m = m * m * m;',
    '  s = s * s * s;',
    '  return vec3(',
    '    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,',
    '    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,',
    '    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s',
    '  );',
    '}',
    'vec3 encode(vec3 c) {',
    '  c = clamp(c, 0.0, 1.0);',
    '  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));',
    '}',
    'vec3 horizon(vec2 p, float time, out float order) {',
    '  float span = 0.5 * max(uAspect, 1.0);',
    '  float x = p.x / span;',
    '  float arch = -0.17 - 0.2 * x * x + 0.02 * sin(time * 0.6);',
    '  float soft = mix(0.05, 0.22, uSoftness);',
    '  float edge = p.y - arch;',
    '  float rim = 0.38 * smoothstep(-soft, 0.42, edge);',
    '  vec2 sun = vec2(0.08 * sin(time * 0.31) * span, 0.58);',
    '  float spread = length((p - sun) / vec2(0.95 * span, 0.75));',
    '  float sky = mix(0.55, 1.0, smoothstep(0.2, 0.95, spread));',
    '  order = clamp(edge * 1.3, 0.0, 1.0);',
    '  return vec3(rim, sky, smoothstep(0.18, 0.62, edge));',
    '}',
    'vec3 pinch(vec2 p, float time, out float order) {',
    '  float span = 0.5 * max(uAspect, 0.75);',
    '  float x = p.x / span;',
    '  float sway = 0.02 * sin(x * 1.7 + time * 0.55);',
    '  float breathe = 1.0 + 0.06 * sin(time * 0.8);',
    '  float width = (0.13 + 0.22 * x * x) * breathe * mix(0.85, 1.2, uSoftness);',
    '  float y = abs(p.y - sway) / width;',
    '  float t = exp(-pow(y, 2.2)) * (0.42 + 0.58 * exp(-x * x * 1.8));',
    '  order = clamp(abs(p.y - sway) * 2.4 + abs(x) * 0.3, 0.0, 1.0);',
    '  return vec3(t, t, 0.0);',
    '}',
    'vec3 rise(vec2 p, float time, out float order) {',
    '  float wide = max(uAspect, 0.9);',
    '  vec2 center = vec2(0.05 * sin(time * 0.45) * wide, -0.7);',
    '  vec2 radius = vec2(0.82 * wide, 0.64 * (1.0 + 0.04 * sin(time * 0.8)));',
    '  float d = length((p - center) / radius);',
    '  float soft = mix(0.6, 1.15, uSoftness);',
    '  float t = clamp(pow(clamp(1.0 - d, 0.0, 1.0), soft) * 1.35, 0.0, 1.0);',
    '  order = clamp((d - 0.2) * 1.3, 0.0, 1.0);',
    '  return vec3(t, t, 0.0);',
    '}',
    'vec3 eclipse(vec2 p, float time, out float order) {',
    '  float fit = min(1.0, uAspect * 1.25);',
    '  float r = 0.23 * fit * (1.0 + 0.015 * sin(time * 0.9));',
    '  float angle = atan(p.y, p.x);',
    '  float rays = noise(vec2(cos(angle), sin(angle)) * 2.2 + time * 0.08) * 0.8 + 0.6;',
    '  float d = length(p) - r;',
    '  float reach = mix(0.07, 0.15, uSoftness) * rays * fit;',
    '  float t = smoothstep(-0.006, 0.006 + 0.02 * uSoftness, d) * exp(-max(d, 0.0) / reach);',
    '  order = clamp(d * 2.0, 0.0, 1.0);',
    '  return vec3(t, t, 0.0);',
    '}',
    'vec4 tone(float t) {',
    '  float x = smoothstep(0.3, 1.0, t) * float(uCount - 1);',
    '  int index = int(floor(x));',
    '  return vec4(mix(uRamp[index], uRamp[min(index + 1, uCount - 1)], fract(x)), smoothstep(0.0, 0.38, t));',
    '}',
    'void main() {',
    '  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);',
    '  float time = uTime;',
    '  vec2 q = p / uScale;',
    '  vec2 warp = vec2(',
    '    noise(q * 1.6 + uSeed + vec2(0.0, time * 0.3)),',
    '    noise(q * 1.6 + uSeed.yx + vec2(4.3, -time * 0.24))',
    '  ) - 0.5;',
    '  q += warp * uFlow * (uShape == 3 ? 0.04 : 0.18);',
    '  float order = 0.0;',
    '  vec3 shape;',
    '  if (uShape == 0) shape = horizon(q, time, order);',
    '  else if (uShape == 1) shape = pinch(q, time, order);',
    '  else if (uShape == 2) shape = rise(q, time, order);',
    '  else shape = eclipse(q, time, order);',
    '  float reveal = clamp((uIntro * 1.45 - order) / 0.45, 0.0, 1.0);',
    '  reveal = reveal * reveal * (3.0 - 2.0 * reveal);',
    '  float scramble = 0.0;',
    '  for (int i = 0; i < 24; i++) {',
    '    vec4 point = uTrail[i];',
    '    if (point.z <= 0.0) continue;',
    '    vec2 d = p - point.xy;',
    '    scramble = max(scramble, point.z * exp(-dot(d, d) / (uRadius * uRadius)));',
    '  }',
    '  for (int i = 0; i < 4; i++) {',
    '    vec4 c = uClicks[i];',
    '    if (c.w <= 0.0) continue;',
    '    float d = length(p - c.xy);',
    '    if (uClickEffect == 1) {',
    '      scramble = max(scramble, exp(-pow((d - c.z * 0.75) / 0.06, 2.0)) * c.w);',
    '    } else if (uClickEffect == 2) {',
    '      float size = 0.08 + 0.22 * (1.0 - exp(-c.z * 5.0));',
    '      scramble = max(scramble, (1.0 - smoothstep(size * 0.6, size, d)) * c.w);',
    '    }',
    '  }',
    '  vec2 t = clamp(shape.xy * mix(0.7, 1.0, reveal), 0.0, 1.0);',
    '  vec4 mixed = mix(tone(t.x), tone(t.y), shape.z);',
    '  vec3 color = encode(labToRgb(mixed.rgb));',
    '  float alpha = mixed.a * reveal;',
    '  float dither = (hash12(gl_FragCoord.xy + uFrame * 13.7) - 0.5) / 255.0;',
    '  outColor = clamp(vec4(color * alpha + dither, alpha + dither), 0.0, 1.0);',
    '  outAux = vec4(reveal, scramble, 0.0, 1.0);',
    '}'
  ].join('\n');

  var GLYPHS = [
    'uniform sampler2D uField;',
    'uniform sampler2D uAux;',
    'uniform sampler2D uAtlas;',
    'uniform vec2 uResolution;',
    'uniform vec2 uCell;',
    'uniform vec2 uOffset;',
    'uniform vec2 uAtlasGrid;',
    'uniform float uCount;',
    'uniform float uDensity;',
    'uniform float uOpacity;',
    'uniform float uFlicker;',
    'uniform float uDepth;',
    'uniform float uGlyphTime;',
    'uniform float uSeedValue;',
    'uniform float uLight;',
    COMMON,
    'float sampleGlyph(float index, vec2 local, vec2 coord, float soft) {',
    '  float column = mod(index, uAtlasGrid.x);',
    '  float row = floor(index / uAtlasGrid.x);',
    '  vec2 atlasUv = vec2((column + local.x) / uAtlasGrid.x, (row + 1.0 - local.y) / uAtlasGrid.y);',
    '  vec2 continuous = coord / uAtlasGrid;',
    '  float scale = exp2(soft);',
    '  return textureGrad(uAtlas, atlasUv, dFdx(continuous) * scale, dFdy(continuous) * scale).a;',
    '}',
    'vec4 glyphAt(vec2 px) {',
    '  vec2 coord = (px - uOffset) / uCell;',
    '  vec2 cell = floor(coord);',
    '  vec2 local = coord - cell;',
    '  vec2 uv = clamp(((cell + 0.5) * uCell + uOffset) / uResolution, vec2(0.0), vec2(1.0));',
    '  vec4 field = texture(uField, uv);',
    '  vec4 aux = texture(uAux, uv);',
    '  vec3 visible = uLight > 0.5 ? field.rgb + (1.0 - field.a) : field.rgb;',
    '  float luma = dot(visible, vec3(0.2126, 0.7152, 0.0722));',
    '  float value = uLight > 0.5 ? clamp((1.0 - luma) * 1.5, 0.0, 1.0) : luma;',
    '  float pick = hash12(cell + uSeedValue * 7.31);',
    '  float level = hash12(cell * 1.73 + 4.1 + uSeedValue);',
    '  float tick = floor(uGlyphTime * 9.0 + level * 9.0);',
    '  float wobble = (hash12(cell * 2.31 + tick * 17.7) - 0.5) * uFlicker * 0.4 + (level - 0.5) * 0.1;',
    '  float tone = clamp(pow(value, 0.75) + wobble, 0.0, 1.0);',
    '  float index = floor(tone * (uCount - 1.0) + 0.5);',
    '  float decode = max(aux.g, 1.0 - aux.r);',
    '  if (decode > 0.02) {',
    '    float frame = floor(uGlyphTime * 20.0);',
    '    if (hash12(cell * 3.7 + frame * 5.3) < decode * 1.25) index = 1.0 + floor(hash12(cell + frame * 1.37) * (uCount - 1.0));',
    '  }',
    '  float present = step(pick, uDensity * mix(1.0, 0.3 + tone * 1.1, 0.55));',
    '  float cutoff = smoothstep(0.03, 0.1, value);',
    '  float focus = step(hash12(cell * 0.71 + 9.2 + uSeedValue), uDepth);',
    '  float coverage = sampleGlyph(index, local, coord, focus * 1.2);',
    '  float alpha = uOpacity * present * cutoff * coverage * mix(1.0, 0.35 + 0.65 * level, 0.55) * (1.0 - focus * 0.5);',
    '  if (uLight < 0.5) {',
    '    vec3 light = field.rgb * 0.55 + vec3(0.03) * field.a;',
    '    return vec4(light * alpha, 0.6 * field.a * alpha);',
    '  }',
    '  vec3 ink = visible * 0.8;',
    '  return vec4(ink * alpha, alpha);',
    '}'
  ].join('\n');

  var HALO = [
    '#version 300 es',
    'precision highp float;',
    'uniform float uDownscale;',
    'in vec2 vUv;',
    'out vec4 outColor;',
    GLYPHS,
    'void main() {',
    '  outColor = glyphAt(gl_FragCoord.xy * uDownscale);',
    '}'
  ].join('\n');

  var BLUR = [
    '#version 300 es',
    'precision highp float;',
    'uniform sampler2D uSource;',
    'uniform vec2 uStep;',
    'in vec2 vUv;',
    'out vec4 outColor;',
    'void main() {',
    '  vec4 sum = texture(uSource, vUv) * 0.2270270270;',
    '  sum += texture(uSource, vUv + uStep * 1.3846153846) * 0.3162162162;',
    '  sum += texture(uSource, vUv - uStep * 1.3846153846) * 0.3162162162;',
    '  sum += texture(uSource, vUv + uStep * 3.2307692308) * 0.0702702703;',
    '  sum += texture(uSource, vUv - uStep * 3.2307692308) * 0.0702702703;',
    '  outColor = sum;',
    '}'
  ].join('\n');

  var COMPOSITE = [
    '#version 300 es',
    'precision highp float;',
    'uniform sampler2D uHalo;',
    'uniform float uGlow;',
    'uniform float uGradient;',
    'uniform float uGrain;',
    'uniform float uFrame;',
    'in vec2 vUv;',
    'out vec4 outColor;',
    GLYPHS,
    'void main() {',
    '  vec4 base = texture(uField, vUv) * uGradient;',
    '  vec4 glyph = glyphAt(gl_FragCoord.xy);',
    '  vec4 halo = texture(uHalo, vUv) * uGlow;',
    '  vec4 color;',
    '  if (uLight < 0.5) {',
    '    color = base + glyph + halo;',
    '  } else {',
    '    color = glyph + base * (1.0 - glyph.a);',
    '    color += halo * 0.6 * (1.0 - color.a);',
    '  }',
    '  float grain = (hash12(gl_FragCoord.xy + uFrame * vec2(17.0, 59.0)) + hash12(gl_FragCoord.xy * 1.31 + uFrame * 7.0) - 1.0) * uGrain;',
    '  float body = clamp(color.a, 0.0, 1.0);',
    '  color.rgb += grain * (0.25 + body) * 0.5;',
    '  color.a = clamp(color.a, 0.0, 1.0);',
    '  color.rgb = clamp(color.rgb, 0.0, color.a);',
    '  outColor = color;',
    '}'
  ].join('\n');

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function toLinear(value) {
    return value <= 0.04045 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
  }

  function toLab(rgb) {
    var lr = toLinear(rgb[0]);
    var lg = toLinear(rgb[1]);
    var lb = toLinear(rgb[2]);
    var l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
    var m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
    var s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
    ];
  }

  function compile(gl, type, source) {
    var shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  }

  function link(gl, fragmentSource) {
    var vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
    var fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
    var program = gl.createProgram();
    if (!vertex || !fragment || !program) return null;
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    return { program: program, uniforms: {} };
  }

  function resolve(gl, item) {
    if (!gl.getProgramParameter(item.program, gl.LINK_STATUS)) return false;
    var count = gl.getProgramParameter(item.program, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < count; i++) {
      var info = gl.getActiveUniform(item.program, i);
      if (!info) continue;
      var name = info.name.replace(/\[0\]$/, '');
      item.uniforms[name] = gl.getUniformLocation(item.program, name);
    }
    return true;
  }

  function createTarget(gl, count) {
    var textures = [];
    for (var i = 0; i < count; i++) {
      var texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      textures.push(texture);
    }
    return { textures: textures, framebuffer: gl.createFramebuffer(), width: 0, height: 0 };
  }

  function sizeTarget(gl, target, width, height) {
    if (target.width === width && target.height === height) return;
    target.width = width;
    target.height = height;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
    target.textures.forEach(function (texture, i) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, texture, 0);
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function buildAtlas(gl, characters, fontFamily) {
    var seen = Object.create(null);
    var list = [];
    Array.from(characters).forEach(function (ch) {
      if (ch !== '\n' && ch !== '\r' && !seen[ch]) {
        seen[ch] = true;
        list.push(ch);
      }
    });
    if (!list.length) list.push(' ');
    var font = '300 ' + Math.round(ATLAS_CELL_H * FONT_SCALE) + 'px ' + fontFamily;
    var columns = Math.min(ATLAS_COLUMNS, list.length);
    var rows = Math.ceil(list.length / columns);
    var atlasCanvas = document.createElement('canvas');
    atlasCanvas.width = ATLAS_CELL_W * columns;
    atlasCanvas.height = ATLAS_CELL_H * rows;
    var context = atlasCanvas.getContext('2d');
    if (context) {
      context.font = font;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillStyle = '#fff';
      list.forEach(function (ch, index) {
        var column = index % columns;
        var row = Math.floor(index / columns);
        context.fillText(ch, column * ATLAS_CELL_W + ATLAS_CELL_W / 2, row * ATLAS_CELL_H + ATLAS_CELL_H / 2 + 3);
      });
    }
    var texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, atlasCanvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return { texture: texture, count: list.length, grid: [columns, rows] };
  }

  var gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false
  });
  if (!gl) {
    container.classList.add('is-fallback');
    return;
  }

  var palette = (Array.isArray(config.colors) && config.colors.length ? config.colors : DEFAULT_COLORS).slice(0, MAX_COLORS);
  var settings = {
    colors: palette.length > 1 ? palette : [palette[0], palette[0]],
    shape: SHAPES[config.shape] !== undefined ? SHAPES[config.shape] : 0,
    characters: config.characters || DEFAULT_CHARACTERS,
    cellSize: clamp(config.cellSize, 6, 64),
    density: clamp(config.density, 0, 1),
    glyphOpacity: clamp(config.glyphOpacity, 0, 1),
    glow: clamp(config.glow, 0, 2),
    depthOfField: clamp(config.depthOfField, 0, 1),
    flicker: clamp(config.flicker, 0, 1),
    softness: clamp(config.softness, 0, 1),
    scale: clamp(config.scale, 0.4, 2.5),
    flow: clamp(config.flow, 0, 2),
    speed: Math.max(0, config.speed),
    gradientOpacity: clamp(config.gradientOpacity, 0, 1),
    grain: clamp(config.grain, 0, 0.4),
    variation: Math.max(0, config.variation),
    mouseInteraction: config.mouseInteraction,
    scrambleRadius: clamp(config.scrambleRadius, 0.02, 0.4),
    clickEffect: CLICK_EFFECTS[config.clickEffect] !== undefined ? CLICK_EFFECTS[config.clickEffect] : 1,
    intro: config.intro,
    lightMode: config.lightMode,
    fontFamily: config.fontFamily || DEFAULT_FONT,
    dpr: config.dpr
  };

  var parallel = gl.getExtension('KHR_parallel_shader_compile');
  var field = link(gl, FIELD);
  var halo = link(gl, HALO);
  var blur = link(gl, BLUR);
  var composite = link(gl, COMPOSITE);
  if (!field || !halo || !blur || !composite) {
    container.classList.add('is-fallback');
    return;
  }
  var programs = [field, halo, blur, composite];
  if (!parallel && !programs.every(function (item) { return resolve(gl, item); })) {
    programs.forEach(function (item) { gl.deleteProgram(item.program); });
    container.classList.add('is-fallback');
    return;
  }

  var vao = gl.createVertexArray();
  var fieldTarget = createTarget(gl, 2);
  var haloA = createTarget(gl, 1);
  var haloB = createTarget(gl, 1);

  var probeCanvas = document.createElement('canvas');
  probeCanvas.width = 1;
  probeCanvas.height = 1;
  var probe = probeCanvas.getContext('2d', { willReadFrequently: true });
  var colorCache = new Map();
  function parseColor(value) {
    var key = String(value);
    var cached = colorCache.get(key);
    if (cached) return cached;
    var rgb = [0, 0, 0];
    if (probe) {
      probe.clearRect(0, 0, 1, 1);
      probe.fillStyle = '#000000';
      probe.fillStyle = key;
      probe.fillRect(0, 0, 1, 1);
      var data = probe.getImageData(0, 0, 1, 1).data;
      rgb = [data[0] / 255, data[1] / 255, data[2] / 255];
    }
    colorCache.set(key, rgb);
    return rgb;
  }

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var view = { width: 1, height: 1, ratio: 1 };
  var ramp = new Float32Array(MAX_COLORS * 3);
  var clickData = new Float32Array(MAX_CLICKS * 4);
  var clicks = [];
  var trailData = new Float32Array(MAX_TRAIL * 4);
  var trail = [];
  var pointer = { x: 0, y: 0, inside: false };
  var atlas = null;
  var atlasKey = '';
  var paletteKey = '';
  var time = 0;
  var glyphTime = 0;
  var introClock = settings.intro && !reduce ? 0 : 1;
  var frameSeed = 0;
  var grainClock = 0;
  var raf = 0;
  var last = 0;
  var visible = false;
  var hasEntered = false;
  var disposed = false;
  var ready = !parallel;
  var drawCount = 0;

  canvas.addEventListener('webglcontextlost', function (e) {
    e.preventDefault();
    container.classList.add('is-fallback');
  });

  function clearTransparent() {
    if (!gl || gl.isContextLost()) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  function linked() {
    return !parallel || programs.every(function (item) {
      return gl.getProgramParameter(item.program, parallel.COMPLETION_STATUS_KHR);
    });
  }

  function syncAtlas() {
    var key = settings.fontFamily + '|' + settings.characters;
    if (key === atlasKey && atlas) return;
    atlasKey = key;
    if (atlas) gl.deleteTexture(atlas.texture);
    atlas = buildAtlas(gl, settings.characters, settings.fontFamily);
    if (document.fonts && typeof document.fonts.load === 'function') {
      document.fonts.load('300 64px ' + settings.fontFamily, settings.characters).then(
        function () {
          if (disposed || atlasKey !== key) return;
          if (atlas) gl.deleteTexture(atlas.texture);
          atlas = buildAtlas(gl, settings.characters, settings.fontFamily);
          draw();
        },
        function () {}
      );
    }
  }

  function syncPalette() {
    var key = settings.colors.join(',');
    if (key === paletteKey) return;
    paletteKey = key;
    settings.colors.forEach(function (color, i) {
      ramp.set(toLab(parseColor(color)), i * 3);
    });
  }

  function bindGlyphs(program, width, height) {
    if (!atlas) return;
    var u = program.uniforms;
    var cellH = settings.cellSize * view.ratio;
    var cellW = cellH * (ATLAS_CELL_W / ATLAS_CELL_H);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, fieldTarget.textures[0]);
    gl.uniform1i(u.uField, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, fieldTarget.textures[1]);
    gl.uniform1i(u.uAux, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, atlas.texture);
    gl.uniform1i(u.uAtlas, 2);
    gl.uniform2f(u.uResolution, width, height);
    gl.uniform2f(u.uCell, cellW, cellH);
    gl.uniform2f(
      u.uOffset,
      (width - Math.ceil(width / cellW) * cellW) / 2,
      (height - Math.ceil(height / cellH) * cellH) / 2
    );
    gl.uniform2f(u.uAtlasGrid, atlas.grid[0], atlas.grid[1]);
    gl.uniform1f(u.uCount, atlas.count);
    gl.uniform1f(u.uDensity, settings.density);
    gl.uniform1f(u.uOpacity, settings.glyphOpacity);
    gl.uniform1f(u.uFlicker, reduce ? 0 : settings.flicker);
    gl.uniform1f(u.uDepth, settings.depthOfField);
    gl.uniform1f(u.uGlyphTime, glyphTime);
    gl.uniform1f(u.uSeedValue, settings.variation);
    gl.uniform1f(u.uLight, settings.lightMode ? 1 : 0);
  }

  function draw() {
    if (!ready || !fieldTarget.width || !fieldTarget.height) return;
    var aspect = view.width / view.height;
    syncAtlas();
    syncPalette();
    gl.bindVertexArray(vao);
    gl.disable(gl.BLEND);

    gl.bindFramebuffer(gl.FRAMEBUFFER, fieldTarget.framebuffer);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.viewport(0, 0, fieldTarget.width, fieldTarget.height);
    gl.useProgram(field.program);
    var fu = field.uniforms;
    gl.uniform1f(fu.uAspect, aspect);
    gl.uniform1f(fu.uTime, time);
    gl.uniform1i(fu.uShape, settings.shape);
    gl.uniform3fv(fu.uRamp, ramp);
    gl.uniform1i(fu.uCount, settings.colors.length);
    gl.uniform1f(fu.uScale, settings.scale);
    gl.uniform1f(fu.uSoftness, settings.softness);
    gl.uniform1f(fu.uFlow, settings.flow);
    gl.uniform2f(fu.uSeed, settings.variation * 3.17, settings.variation * 1.91);
    gl.uniform4fv(fu.uTrail, trailData);
    gl.uniform1f(fu.uRadius, settings.scrambleRadius);
    gl.uniform4fv(fu.uClicks, clickData);
    gl.uniform1i(fu.uClickEffect, settings.clickEffect);
    gl.uniform1f(fu.uIntro, introClock);
    gl.uniform1f(fu.uFrame, frameSeed);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    var glowing = settings.glow > 0.001;
    if (glowing) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, haloA.framebuffer);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
      gl.viewport(0, 0, haloA.width, haloA.height);
      gl.useProgram(halo.program);
      bindGlyphs(halo, canvas.width, canvas.height);
      gl.uniform1f(halo.uniforms.uDownscale, canvas.width / haloA.width);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.useProgram(blur.program);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(blur.uniforms.uSource, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, haloB.framebuffer);
      gl.bindTexture(gl.TEXTURE_2D, haloA.textures[0]);
      gl.uniform2f(blur.uniforms.uStep, 1 / haloA.width, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, haloA.framebuffer);
      gl.bindTexture(gl.TEXTURE_2D, haloB.textures[0]);
      gl.uniform2f(blur.uniforms.uStep, 0, 1 / haloA.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(composite.program);
    bindGlyphs(composite, canvas.width, canvas.height);
    var cu = composite.uniforms;
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, haloA.textures[0]);
    gl.uniform1i(cu.uHalo, 3);
    gl.uniform1f(cu.uGlow, glowing ? settings.glow : 0);
    gl.uniform1f(cu.uGradient, settings.gradientOpacity);
    gl.uniform1f(cu.uGrain, settings.grain);
    gl.uniform1f(cu.uFrame, frameSeed);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    drawCount++;
    if (drawCount === 1 || drawCount % 30 === 0) {
      container.setAttribute(
        'data-ascii-state',
        'draws=' + drawCount + ';intro=' + introClock.toFixed(2) + ';vis=' + (visible ? 1 : 0) + ';lost=' + (gl.isContextLost() ? 1 : 0)
      );
    }
  }

  function resize() {
    view.width = Math.max(1, container.clientWidth);
    view.height = Math.max(1, container.clientHeight);
    view.ratio = Math.min(settings.dpr || window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(view.width * view.ratio));
    canvas.height = Math.max(1, Math.round(view.height * view.ratio));
    sizeTarget(
      gl,
      fieldTarget,
      Math.max(1, Math.round(canvas.width / 2)),
      Math.max(1, Math.round(canvas.height / 2))
    );
    var haloWidth = Math.max(1, Math.round(canvas.width / 4));
    var haloHeight = Math.max(1, Math.round(canvas.height / 4));
    sizeTarget(gl, haloA, haloWidth, haloHeight);
    sizeTarget(gl, haloB, haloWidth, haloHeight);
    if (visible && hasEntered) {
      draw();
      wake();
    } else {
      clearTransparent();
    }
  }

  function updateInput(dt) {
    trail.forEach(function (point) {
      point.age += dt;
    });
    while (trail.length && trail[trail.length - 1].age > TRAIL_LIFE) trail.pop();
    for (var i = 0; i < MAX_TRAIL; i++) {
      var point = trail[i];
      if (!point) {
        trailData[i * 4 + 2] = 0;
        continue;
      }
      var k = 1 - point.age / TRAIL_LIFE;
      trailData.set([point.x, point.y, k * k, 0], i * 4);
    }
    clicks.forEach(function (click) {
      click.age += dt;
    });
    while (clicks.length && clicks[clicks.length - 1].age > CLICK_LIFE) clicks.pop();
    for (var j = 0; j < MAX_CLICKS; j++) {
      var click = clicks[j];
      if (!click) {
        clickData[j * 4 + 3] = 0;
        continue;
      }
      var ck = click.age / CLICK_LIFE;
      var envelope = Math.min(1, click.age / 0.08) * (1 - ck) * (1 - ck);
      clickData.set([click.x, click.y, click.age, envelope], j * 4);
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(raf);
    container.classList.add('is-fallback');
  }

  function frame(now) {
    raf = 0;
    if (disposed || !visible || document.hidden) return;
    if (!ready) {
      if (!gl.isContextLost() && !linked()) {
        raf = requestAnimationFrame(frame);
        return;
      }
      if (!programs.every(function (item) { return resolve(gl, item); })) {
        dispose();
        return;
      }
      ready = true;
    }
    var dt = last ? clamp((now - last) / 1000, 0.001, 0.05) : 1 / 60;
    last = now;
    if (!reduce) {
      time += dt * settings.speed * 0.5;
      glyphTime += dt * Math.max(settings.speed, 0.15);
    }
    if (introClock < 1) introClock = Math.min(1, introClock + dt / INTRO_SECONDS);
    grainClock += dt;
    if (!reduce && grainClock > 1 / 24) {
      grainClock = 0;
      frameSeed = (frameSeed + 1) % 97;
    }
    updateInput(dt);
    draw();
    var busy = !reduce || introClock < 1 || clicks.length > 0 || trail.length > 0;
    if (busy) raf = requestAnimationFrame(frame);
    else last = 0;
  }

  function wake() {
    if (!raf && !disposed && visible && !document.hidden) {
      raf = requestAnimationFrame(frame);
    }
  }

  function locate(event) {
    var rect = container.getBoundingClientRect();
    var x = (event.clientX - rect.left) / Math.max(1, rect.width);
    var y = 1 - (event.clientY - rect.top) / Math.max(1, rect.height);
    var aspect = rect.width / Math.max(1, rect.height);
    pointer.inside = x >= 0 && x <= 1 && y >= 0 && y <= 1;
    pointer.x = (x - 0.5) * aspect;
    pointer.y = y - 0.5;
  }

  window.addEventListener(
    'pointermove',
    function (event) {
      if (!visible || !settings.mouseInteraction || reduce) return;
      locate(event);
      if (!pointer.inside) return;
      var head = trail[0];
      var gap = head ? Math.hypot(pointer.x - head.x, pointer.y - head.y) : Infinity;
      if (gap < TRAIL_STEP) return;
      if (head && head.age < 0.1) {
        var steps = Math.min(6, Math.floor(gap / (TRAIL_STEP * 2)));
        for (var i = 1; i <= steps; i++) {
          var k = i / (steps + 1);
          trail.unshift({
            x: head.x + (pointer.x - head.x) * k,
            y: head.y + (pointer.y - head.y) * k,
            age: 0
          });
        }
      }
      trail.unshift({ x: pointer.x, y: pointer.y, age: 0 });
      trail.length = Math.min(trail.length, MAX_TRAIL);
      wake();
    },
    { passive: true }
  );

  window.addEventListener(
    'pointerdown',
    function (event) {
      if (!visible || !settings.clickEffect || reduce) return;
      locate(event);
      if (!pointer.inside) return;
      clicks.unshift({ x: pointer.x, y: pointer.y, age: 0 });
      if (clicks.length > MAX_CLICKS) clicks.pop();
      wake();
    },
    { passive: true }
  );

  document.addEventListener('visibilitychange', function () {
    last = 0;
    wake();
  });

  if (typeof ResizeObserver !== 'undefined') {
    var ro = new ResizeObserver(resize);
    ro.observe(container);
  }
  window.addEventListener('resize', resize);

  if (typeof IntersectionObserver !== 'undefined') {
    var io = new IntersectionObserver(
      function (entries) {
        var entry = entries[entries.length - 1];
        if (!entry) return;
        var inViewport = entry.isIntersecting;
        var reachedPage3 =
          inViewport &&
          (entry.intersectionRatio >= 0.22 || entry.boundingClientRect.top <= window.innerHeight * 0.72);

        if (!hasEntered && reachedPage3) {
          hasEntered = true;
          container.classList.add('is-revealed');
          introClock = settings.intro && !reduce ? 0 : 1;
        }

        visible = hasEntered && inViewport;
        container.setAttribute(
          'data-ascii-state',
          'draws=' + drawCount + ';intro=' + introClock.toFixed(2) + ';vis=' + (visible ? 1 : 0) + ';entered=' + (hasEntered ? 1 : 0) + ';ready=' + (ready ? 1 : 0) + ';lost=' + (gl.isContextLost() ? 1 : 0)
        );
        if (visible) {
          last = 0;
          wake();
        }
      },
      { threshold: [0, 0.1, 0.22, 0.35] }
    );
    io.observe(section);
  } else {
    hasEntered = true;
    container.classList.add('is-revealed');
    visible = true;
  }

  resize();
  clearTransparent();
})();

// 7. Seamless Dual-Deck Crossfade Loop for Page 1 Hero Studio Video (15s timelapse)
//    - Keeps the character pixel-aligned to the studio artwork via .bg-scene__video-box
//    - Uses two stacked <video> decks so the tail dissolves smoothly into the head over 1.65s
//      with cosine S-curve easing and zero black dip or abrupt jump!
(function initHeroVideoLoop() {
  var vidA = document.getElementById('heroVideoA');
  var vidB = document.getElementById('heroVideoB');
  var pageTop = document.getElementById('top');
  if (!vidA || !vidB) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Video file is already AI-interpolated with RIFE v4.6 to native 0.7x speed at 60fps (~21.43s),
  // so play at crisp native 1.0x rate with a silky 2.0s head-to-tail dissolve loop!
  var PLAYBACK_RATE = 1.0;
  // Trigger crossfade 1.25s before end (~20.18s) so the full slow-mo collapse plays clearly,
  // then dissolve silky-smoothly over 2.0s with zero dark dip!
  var FADE_LEAD = 1.25;
  var FADE_DURATION = 2.0;

  var active = vidA;
  var standby = vidB;
  var inView = true;
  var fading = false;
  var fadeStartMs = 0;
  var revealed = false;
  var revealStartMs = 0;
  var rafId = 0;

  // Ensure silent autoplay compliance and slow ambient playback speed across all browsers
  [vidA, vidB].forEach(function (v) {
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.loop = false;
    v.defaultPlaybackRate = PLAYBACK_RATE;
    v.playbackRate = PLAYBACK_RATE;
    v.addEventListener('loadedmetadata', function () {
      v.playbackRate = PLAYBACK_RATE;
    });
  });

  active.style.zIndex = '1';
  active.style.opacity = '0';
  standby.style.zIndex = '2';
  standby.style.opacity = '0';

  function safePlay(v) {
    try {
      v.playbackRate = PLAYBACK_RATE;
      var p = v.play();
      if (p && typeof p.catch === 'function') {
        p.catch(function () {});
      }
    } catch (e) {}
  }

  function startFade(now) {
    if (fading) return;
    fading = true;
    fadeStartMs = 0; // latches on first decoded frame of standby for zero-glitch dissolve
    standby.style.zIndex = '2';
    standby.style.opacity = '0';
    active.style.zIndex = '1';
    active.style.opacity = '1';
    try {
      if (standby.currentTime > 0.05) standby.currentTime = 0;
    } catch (e) {}
    safePlay(standby);
  }

  function finishFade() {
    fading = false;
    fadeStartMs = 0;
    var oldActive = active;
    active = standby;
    standby = oldActive;

    active.style.zIndex = '1';
    active.style.opacity = '1';
    standby.style.zIndex = '2';
    standby.style.opacity = '0';
    standby.pause();
    try {
      standby.currentTime = 0;
    } catch (e) {}
  }

  function tick(now) {
    if (!inView || document.hidden) {
      rafId = 0;
      return;
    }

    // Gentle initial fade-in once the very first frame of active video is decoded
    if (!revealed) {
      if (active.readyState >= 2 && active.currentTime > 0) {
        if (!revealStartMs) revealStartMs = now;
        var ru = Math.min(1, (now - revealStartMs) / 480);
        active.style.opacity = (0.5 - 0.5 * Math.cos(ru * Math.PI)).toFixed(3);
        if (ru >= 1) {
          active.style.opacity = '1';
          revealed = true;
        }
      }
    } else if (!fading) {
      var dur = active.duration;
      if (dur && isFinite(dur) && dur > FADE_LEAD + 1) {
        if (active.ended || active.currentTime >= dur - FADE_LEAD) {
          startFade(now);
        }
      }
    } else {
      if (!fadeStartMs) {
        if (standby.readyState >= 2 && standby.currentTime > 0) {
          fadeStartMs = now;
        }
      }
      if (fadeStartMs) {
        var u = Math.min(1, (now - fadeStartMs) / (FADE_DURATION * 1000));
        var eased = 0.5 - 0.5 * Math.cos(u * Math.PI);
        standby.style.opacity = eased.toFixed(3);
        if (u >= 1) {
          finishFade();
        }
      }
    }

    rafId = requestAnimationFrame(tick);
  }

  function ensureRunning() {
    if (!inView || document.hidden) return;
    if (active.paused && !active.ended) safePlay(active);
    if (fading && standby.paused) safePlay(standby);
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  function pauseAll() {
    active.pause();
    standby.pause();
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  // Fallback recovery if active ever hits 'ended' while throttled
  [vidA, vidB].forEach(function (v) {
    v.addEventListener('ended', function () {
      if (v === active && !fading && inView && !document.hidden) {
        startFade(performance.now());
      }
    });
  });

  // Unlock playback on first user gesture if a strict browser ever blocks initial autoplay
  function onFirstGesture() {
    ensureRunning();
    window.removeEventListener('pointerdown', onFirstGesture);
    window.removeEventListener('keydown', onFirstGesture);
  }
  window.addEventListener('pointerdown', onFirstGesture, { passive: true });
  window.addEventListener('keydown', onFirstGesture, { passive: true });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) pauseAll();
    else ensureRunning();
  });

  if (typeof IntersectionObserver !== 'undefined' && pageTop) {
    var io = new IntersectionObserver(
      function (entries) {
        inView = entries[0] && entries[0].isIntersecting;
        if (inView) ensureRunning();
        else pauseAll();
      },
      { threshold: 0.01 }
    );
    io.observe(pageTop);
  }

  safePlay(active);
  rafId = requestAnimationFrame(tick);
})();

// 8. BorderGlow (React Bits Port) — 第三屏「视觉作品」框体鼠标追踪定向边缘辉光 + 网格渐变描边
//    - 移植自 React Bits <BorderGlow /> 完整几何角度 / 边缘接近度 / 入场扫光动效算法
//    - 配色默认与站点暗黑日蚀橙金统一；如需切回原文档霓虹粉紫蓝，修改下方 colors 与 glowColor 即可
(function initBorderGlow() {
  var cards = document.querySelectorAll('#work .border-glow-card');
  if (!cards.length) return;

  // [可自定义] BorderGlow 配置项（与 React Bits Props 一一对应）
  // 原版示例配色：glowColor: '40 80 80', colors: ['#c084fc', '#f472b6', '#38bdf8']
  var config = {
    edgeSensitivity: 24,
    glowColor: '34 95 74',
    backgroundColor: '#0e0c0b',
    glowRadius: 40,
    glowIntensity: 1.18,
    coneSpread: 25,
    animated: false,
    colors: ['#ff942e', '#ffd18a', '#ff5a1f'],
    fillOpacity: 0.42
  };

  var GRADIENT_POSITIONS = ['80% 55%', '69% 34%', '8% 6%', '41% 38%', '86% 85%', '82% 18%', '51% 4%'];
  var GRADIENT_KEYS = [
    '--gradient-one',
    '--gradient-two',
    '--gradient-three',
    '--gradient-four',
    '--gradient-five',
    '--gradient-six',
    '--gradient-seven'
  ];
  var COLOR_MAP = [0, 1, 2, 0, 1, 2, 1];

  function parseHSL(hslStr) {
    var match = String(hslStr).match(/([\d.]+)\s*([\d.]+)%?\s*([\d.]+)%?/);
    if (!match) return { h: 40, s: 80, l: 80 };
    return {
      h: parseFloat(match[1]),
      s: parseFloat(match[2]),
      l: parseFloat(match[3])
    };
  }

  function buildGlowVars(glowColor, intensity) {
    var hsl = parseHSL(glowColor);
    var base = hsl.h + 'deg ' + hsl.s + '% ' + hsl.l + '%';
    var opacities = [100, 60, 50, 40, 30, 20, 10];
    var keys = ['', '-60', '-50', '-40', '-30', '-20', '-10'];
    var vars = {};
    for (var i = 0; i < opacities.length; i++) {
      vars['--glow-color' + keys[i]] = 'hsl(' + base + ' / ' + Math.min(opacities[i] * intensity, 100) + '%)';
    }
    return vars;
  }

  function buildGradientVars(colors) {
    var vars = {};
    for (var i = 0; i < 7; i++) {
      var c = colors[Math.min(COLOR_MAP[i], colors.length - 1)];
      vars[GRADIENT_KEYS[i]] = 'radial-gradient(at ' + GRADIENT_POSITIONS[i] + ', ' + c + ' 0px, transparent 50%)';
    }
    vars['--gradient-base'] = 'linear-gradient(' + colors[0] + ' 0 100%)';
    return vars;
  }

  function isLightColor(color) {
    var value = String(color).trim().replace('#', '');
    if (!/^[\da-f]{3}([\da-f]{3})?$/i.test(value)) return false;
    var hex = value.length === 3 ? value.split('').map(function (ch) { return ch + ch; }).join('') : value;
    var red = parseInt(hex.slice(0, 2), 16);
    var green = parseInt(hex.slice(2, 4), 16);
    var blue = parseInt(hex.slice(4, 6), 16);
    return red * 0.2126 + green * 0.7152 + blue * 0.0722 > 180;
  }

  function easeOutCubic(x) {
    return 1 - Math.pow(1 - x, 3);
  }

  function easeInCubic(x) {
    return x * x * x;
  }

  function animateValue(opts) {
    var start = opts.start !== undefined ? opts.start : 0;
    var end = opts.end !== undefined ? opts.end : 100;
    var duration = opts.duration !== undefined ? opts.duration : 1000;
    var delay = opts.delay !== undefined ? opts.delay : 0;
    var ease = opts.ease || easeOutCubic;
    var t0 = performance.now() + delay;
    var frame = 0;
    function tick() {
      var elapsed = performance.now() - t0;
      var t = Math.min(Math.max(elapsed / duration, 0), 1);
      opts.onUpdate(start + (end - start) * ease(t));
      if (t < 1) frame = requestAnimationFrame(tick);
      else if (opts.onEnd) opts.onEnd();
    }
    var timer = setTimeout(function () {
      frame = requestAnimationFrame(tick);
    }, delay);
    return function () {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }

  function getEdgeProximity(width, height, x, y) {
    var cx = width / 2;
    var cy = height / 2;
    var dx = x - cx;
    var dy = y - cy;
    var kx = Infinity;
    var ky = Infinity;
    if (dx !== 0) kx = cx / Math.abs(dx);
    if (dy !== 0) ky = cy / Math.abs(dy);
    return Math.min(Math.max(1 / Math.min(kx, ky), 0), 1);
  }

  function getCursorAngle(width, height, x, y) {
    var cx = width / 2;
    var cy = height / 2;
    var dx = x - cx;
    var dy = y - cy;
    if (dx === 0 && dy === 0) return 0;
    var radians = Math.atan2(dy, dx);
    var degrees = radians * (180 / Math.PI) + 90;
    if (degrees < 0) degrees += 360;
    return degrees;
  }

  var glowVars = buildGlowVars(config.glowColor, config.glowIntensity);
  var gradientVars = buildGradientVars(config.colors);
  var lightSurface = isLightColor(config.backgroundColor);
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  cards.forEach(function (card) {
    if (lightSurface) card.classList.add('border-glow-card--light');
    card.style.setProperty('--edge-sensitivity', String(config.edgeSensitivity));
    card.style.setProperty('--glow-padding', config.glowRadius + 'px');
    card.style.setProperty('--cone-spread', String(config.coneSpread));
    card.style.setProperty('--fill-opacity', String(config.fillOpacity));
    Object.keys(glowVars).forEach(function (k) {
      card.style.setProperty(k, glowVars[k]);
    });
    Object.keys(gradientVars).forEach(function (k) {
      card.style.setProperty(k, gradientVars[k]);
    });

    function updatePointerVars(e) {
      var rect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var x = e.clientX - rect.left;
      var y = e.clientY - rect.top;
      var edge = getEdgeProximity(rect.width, rect.height, x, y);
      var angle = getCursorAngle(rect.width, rect.height, x, y);
      card.style.setProperty('--pointer-x', x.toFixed(1) + 'px');
      card.style.setProperty('--pointer-y', y.toFixed(1) + 'px');
      card.style.setProperty('--edge-proximity', (edge * 100).toFixed(3));
      card.style.setProperty('--cursor-angle', angle.toFixed(3) + 'deg');
    }

    card.addEventListener('pointerenter', updatePointerVars, { passive: true });
    card.addEventListener('pointermove', updatePointerVars, { passive: true });

    if (config.animated && !reducedMotion) {
      var angleStart = 110;
      var angleEnd = 465;
      card.classList.add('sweep-active');
      card.style.setProperty('--cursor-angle', angleStart + 'deg');
      animateValue({
        duration: 500,
        onUpdate: function (v) { card.style.setProperty('--edge-proximity', v.toFixed(3)); }
      });
      animateValue({
        ease: easeInCubic,
        duration: 1500,
        end: 50,
        onUpdate: function (v) {
          card.style.setProperty('--cursor-angle', ((angleEnd - angleStart) * (v / 100) + angleStart).toFixed(3) + 'deg');
        }
      });
      animateValue({
        ease: easeOutCubic,
        delay: 1500,
        duration: 2250,
        start: 50,
        end: 100,
        onUpdate: function (v) {
          card.style.setProperty('--cursor-angle', ((angleEnd - angleStart) * (v / 100) + angleStart).toFixed(3) + 'deg');
        }
      });
      animateValue({
        ease: easeInCubic,
        delay: 2500,
        duration: 1500,
        start: 100,
        end: 0,
        onUpdate: function (v) { card.style.setProperty('--edge-proximity', v.toFixed(3)); },
        onEnd: function () { card.classList.remove('sweep-active'); }
      });
    }
  });
})();

// 9. LetterGlitch (React Bits WebGL2 Port) — 第四屏「个人优势」动态字符故障矩阵背景
//    - 完整移植 React Bits <LetterGlitch /> WebGL2 字符图集 + 状态纹理 + 光浪流动 + 鼠标扰动 + 点击撕裂（tear）
//    - 配色已调和为契合全站的日蚀暖橙 / 琥珀金 / 暖白香槟基调，克制不抢主体，顶部 S 曲线羽化无缝承接第三屏
//    - 离屏时自动暂停渲染，0% 闲置 GPU 占用
(function initLetterGlitch() {
  var section = document.getElementById('strengths');
  var container = document.getElementById('letterGlitchBg');
  var canvas = document.getElementById('letterGlitchCanvas');
  if (!section || !container || !canvas) return;

  var DEFAULT_CHARACTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ!@#$&*()-_+=/[]{};:<>.,0123456789';
  var DEFAULT_FONT = "ui-monospace, 'SF Mono', 'JetBrains Mono', Menlo, Consolas, 'Liberation Mono', monospace";
  var DARK_COLORS = ['#ffffff', '#61dca3'];
  var LIGHT_COLORS = ['#18181b', '#0f9f6e'];
  var MAX_COLORS = 8;
  var INTRO_SECONDS = 1.4;
  var REST_RATE = 0.2;
  var GLITCH_RATE = 0.1;
  var MAX_WALKERS = 48;

  // [可自定义] LetterGlitch 配置项（保留第四屏故障波浪与点击撕裂形式，细密淡雅的 x/X 视觉与暖棕橙色系）
  var config = {
    glitchColors: ['#e07b24', '#eea452', '#c85518', '#f0c492'],
    baseColor: '#cc6224',
    characters: 'xxxxXX',
    fontFamily: '"Geist Mono", ' + DEFAULT_FONT,
    fontSize: 11,
    spacing: 0.38,
    density: 0.72,
    baseOpacity: 0.28,
    glitchAmount: 0.36,
    speed: 0.85,
    flow: 0.62,
    smooth: true,
    interactive: true,
    cursorRadius: 155,
    clickEffect: 'tear', // 'tear' | 'burst' | 'none'
    edgeFade: 0,
    centerFade: 0,
    intro: true,
    lightMode: false,
    backgroundColor: undefined,
    dpr: undefined
  };

  var VERTEX = [
    '#version 300 es',
    'void main() {',
    '  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));',
    '  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);',
    '}'
  ].join('\n');

  var FRAGMENT = [
    '#version 300 es',
    'precision highp float;',
    'precision highp int;',
    'uniform sampler2D uAtlas;',
    'uniform sampler2D uState;',
    'uniform ivec2 uCell;',
    'uniform ivec2 uGrid;',
    'uniform int uAtlasColumns;',
    'uniform vec2 uResolution;',
    'uniform vec2 uOrigin;',
    'uniform vec3 uBase;',
    'uniform float uBaseOpacity;',
    'uniform vec3 uColors[8];',
    'uniform float uEdge;',
    'uniform float uCenter;',
    'uniform vec2 uPointer;',
    'uniform float uRadius;',
    'uniform float uPresence;',
    'uniform float uReveal;',
    'uniform float uTime;',
    'uniform float uFlow;',
    'uniform float uFlowScale;',
    'uniform vec4 uBackground;',
    'out vec4 outColor;',
    'float hash(vec2 p) {',
    '  vec3 q = fract(vec3(p.xyx) * 0.1031);',
    '  q += dot(q, q.yzx + 33.33);',
    '  return fract((q.x + q.y) * q.z);',
    '}',
    'float noise(vec2 p) {',
    '  vec2 i = floor(p);',
    '  vec2 f = fract(p);',
    '  vec2 w = f * f * (3.0 - 2.0 * f);',
    '  float a = hash(i);',
    '  float b = hash(i + vec2(1.0, 0.0));',
    '  float c = hash(i + vec2(0.0, 1.0));',
    '  float d = hash(i + vec2(1.0, 1.0));',
    '  return mix(mix(a, b, w.x), mix(c, d, w.x), w.y);',
    '}',
    'float smoother(float x) {',
    '  x = clamp(x, 0.0, 1.0);',
    '  return x * x * x * (x * (x * 6.0 - 15.0) + 10.0);',
    '}',
    'void main() {',
    '  vec2 frag = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y) - uOrigin;',
    '  ivec2 q = ivec2(floor(frag));',
    '  ivec2 cell = q / uCell;',
    '  vec4 color = vec4(0.0);',
    '  if (all(greaterThanEqual(q, ivec2(0))) && all(lessThan(cell, uGrid))) {',
    '    vec4 state = texelFetch(uState, cell, 0);',
    '    int glyph = int(state.r * 255.0 + 0.5);',
    '    ivec2 texel = ivec2(glyph % uAtlasColumns, glyph / uAtlasColumns) * uCell + (q - cell * uCell);',
    '    float coverage = texelFetch(uAtlas, texel, 0).a;',
    '    if (coverage > 0.0) {',
    '      vec2 center = vec2(cell * uCell) + vec2(uCell) * 0.5 + uOrigin;',
    '      float mask = 1.0;',
    '      if (uEdge > 0.0) {',
    '        vec2 edge = min(center, uResolution - center) / uEdge;',
    '        mask = smoother(edge.x) * smoother(edge.y);',
    '      }',
    '      if (uCenter > 0.0) {',
    '        vec2 room = max(abs(center - uResolution * 0.5) - uResolution * vec2(0.3, 0.24), 0.0);',
    '        float soft = min(uResolution.x, uResolution.y) * 0.24;',
    '        mask *= 1.0 - uCenter * (1.0 - smoother(length(room) / soft));',
    '      }',
    '      float seed = hash(vec2(cell) + 17.0);',
    '      float rest = state.g * uBaseOpacity * (0.8 + 0.2 * sin(uTime * (0.5 + 1.2 * seed) + seed * 40.0));',
    '      if (uFlow > 0.0) {',
    '        vec2 p = center / uFlowScale;',
    '        float n = 0.65 * noise(p + vec2(uTime * 0.05, uTime * 0.03)) + 0.35 * noise(p * 2.03 - vec2(uTime * 0.04, -uTime * 0.06));',
    '        rest *= mix(1.0, 0.1 + 1.7 * smoothstep(0.25, 0.8, n), uFlow);',
    '      }',
    '      if (uPresence > 0.0) {',
    '        float d = length(center - uPointer) / uRadius;',
    '        float f = clamp(1.0 - d * d, 0.0, 1.0);',
    '        rest = mix(rest, max(rest, uReveal * step(0.004, state.g)), f * f * uPresence);',
    '      }',
    '      float heat = state.b;',
    '      rest = min(rest, 1.0) * (1.0 - heat);',
    '      vec3 tint = uColors[int(state.a * 255.0 + 0.5)];',
    '      float weight = coverage * mask;',
    '      color = vec4((uBase * rest + tint * heat) * weight, (rest + heat) * weight);',
    '    }',
    '  }',
    '  outColor = color + uBackground * (1.0 - color.a);',
    '}'
  ].join('\n');

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function smoother(value) {
    var x = clamp(value, 0, 1);
    return x * x * x * (x * (x * 6 - 15) + 10);
  }

  function compile(gl, type, source) {
    var shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    gl.deleteShader(shader);
    return null;
  }

  function link(gl) {
    var vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
    var fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    var program = gl.createProgram();
    if (!vertex || !fragment || !program) return null;
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }
    var uniforms = {};
    var uCount = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < uCount; i++) {
      var info = gl.getActiveUniform(program, i);
      if (!info) continue;
      var name = info.name.replace(/\[0\]$/, '');
      uniforms[name] = gl.getUniformLocation(program, name);
    }
    return { program: program, uniforms: uniforms };
  }

  var gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false
  });
  if (!gl) {
    container.classList.add('is-fallback');
    return;
  }

  var program = link(gl);
  if (!program) {
    container.classList.add('is-fallback');
    return;
  }

  var customColors = Array.isArray(config.glitchColors) && config.glitchColors.length ? config.glitchColors : null;
  var settings = {
    colors: (customColors || (config.lightMode ? LIGHT_COLORS : DARK_COLORS)).slice(0, MAX_COLORS),
    baseColor: config.baseColor || (config.lightMode ? '#18181b' : '#ffffff'),
    characters: config.characters || DEFAULT_CHARACTERS,
    fontFamily: config.fontFamily || DEFAULT_FONT,
    fontSize: clamp(config.fontSize, 6, 96),
    spacing: clamp(config.spacing, 0, 2),
    density: clamp(config.density, 0, 1),
    baseOpacity: clamp(config.baseOpacity, 0, 1),
    glitchAmount: clamp(config.glitchAmount, 0, 1),
    speed: Math.max(0, config.speed),
    smooth: config.smooth,
    interactive: config.interactive,
    cursorRadius: Math.max(0, config.cursorRadius),
    clickEffect: config.clickEffect,
    flow: clamp(config.flow, 0, 1),
    edgeFade: clamp(config.edgeFade, 0, 0.5),
    centerFade: clamp(config.centerFade, 0, 1),
    intro: config.intro,
    backgroundColor: config.backgroundColor,
    dpr: config.dpr
  };

  var u = program.uniforms;
  var vao = gl.createVertexArray();
  function makeTexture() {
    var texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }
  var atlasTexture = makeTexture();
  var stateTexture = makeTexture();
  var maxSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  var atlas = document.createElement('canvas');
  var atlasContext = atlas.getContext('2d');
  var probeCanvas = document.createElement('canvas');
  probeCanvas.width = 1;
  probeCanvas.height = 1;
  var probe = probeCanvas.getContext('2d', { willReadFrequently: true });
  if (!atlasContext) {
    container.classList.add('is-fallback');
    return;
  }

  var colorCache = new Map();
  function parseColor(value) {
    var key = String(value);
    var cached = colorCache.get(key);
    if (cached) return cached;
    var rgb = [1, 1, 1];
    if (probe) {
      probe.clearRect(0, 0, 1, 1);
      probe.fillStyle = '#ffffff';
      probe.fillStyle = key;
      probe.fillRect(0, 0, 1, 1);
      var px = probe.getImageData(0, 0, 1, 1).data;
      rgb = [px[0] / 255, px[1] / 255, px[2] / 255];
    }
    colorCache.set(key, rgb);
    return rgb;
  }

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var view = { width: 1, height: 1, ratio: 1 };
  var grid = { cols: 0, rows: 0, cellW: 0, cellH: 0, originX: 0, originY: 0, atlasColumns: 1 };
  var pointer = { x: 0, y: 0, sx: 0, sy: 0, inside: false, presence: 0, stir: 0, fresh: true };
  var walkers = [];
  var palette = new Float32Array(MAX_COLORS * 3);
  var loadedFonts = new Set();
  var pool = [0];
  var typeKey = '';
  var paletteKey = '';
  var colorCount = 1;
  var count = 0;
  var data = new Uint8Array(0);
  var heat = new Float32Array(0);
  var peak = new Float32Array(0);
  var hold = new Float32Array(0);
  var fade = new Float32Array(0);
  var wait = new Float32Array(0);
  var delay = new Float32Array(0);
  var luck = new Float32Array(0);
  var level = new Float32Array(0);
  var born = new Float32Array(0);
  var slot = new Int32Array(0);
  var active = new Int32Array(0);
  var activeCount = 0;
  var introLeft = settings.intro && !reduce;
  var clock = 0;
  var time = 0;
  var density = -1;
  var restCarry = 0;
  var glitchCarry = 0;
  var cursorCarry = 0;
  var dirty = true;
  var raf = 0;
  var last = 0;
  var visible = false;
  var alive = true;
  var resizePending = false;
  var drawCount = 0;

  canvas.addEventListener('webglcontextlost', function (e) {
    e.preventDefault();
    container.classList.add('is-fallback');
  });

  function randomGlyph() {
    return pool[(Math.random() * pool.length) | 0];
  }

  function randomColor() {
    return (Math.random() * colorCount) | 0;
  }

  function restValue(i, appear) {
    var a = appear !== undefined ? appear : 1;
    return luck[i] < settings.density ? Math.round(level[i] * 255 * a) : 0;
  }

  function cellAt(x, y) {
    var c = Math.floor((x - grid.originX) / grid.cellW);
    var r = Math.floor((y - grid.originY) / grid.cellH);
    if (c < 0 || r < 0 || c >= grid.cols || r >= grid.rows) return -1;
    return r * grid.cols + c;
  }

  function ignite(i, strength, holdTime, fadeTime, color, after) {
    var delayAfter = after !== undefined ? after : 0;
    if (slot[i] < 0) {
      slot[i] = activeCount;
      active[activeCount++] = i;
      heat[i] = 0;
      hold[i] = holdTime;
      peak[i] = strength;
      fade[i] = fadeTime;
      wait[i] = 0;
      delay[i] = delayAfter;
      data[i * 4 + 3] = color;
      return;
    }
    if (heat[i] < 0.15) data[i * 4 + 3] = color;
    peak[i] = hold[i] > 0 ? Math.max(peak[i], strength) : strength;
    hold[i] = Math.max(hold[i], holdTime);
    fade[i] = Math.max(fade[i], fadeTime);
    delay[i] = Math.min(delay[i], delayAfter);
  }

  function release(k) {
    var i = active[k];
    var moved = active[--activeCount];
    active[k] = moved;
    slot[moved] = k;
    slot[i] = -1;
    heat[i] = 0;
    data[i * 4 + 2] = 0;
  }

  function buildType() {
    var size = settings.fontSize * view.ratio;
    var font = '300 ' + size + 'px ' + settings.fontFamily;
    var chars = Array.from(settings.characters);
    var seen = Object.create(null);
    var unique = [];
    for (var ci = 0; ci < chars.length && unique.length < 256; ci++) {
      if (!seen[chars[ci]]) {
        seen[chars[ci]] = true;
        unique.push(chars[ci]);
      }
    }
    if (!unique.length) unique.push(' ');
    atlasContext.font = font;
    var advance = 1;
    unique.forEach(function (ch) {
      advance = Math.max(advance, atlasContext.measureText(ch).width);
    });
    var metrics = atlasContext.measureText('M');
    var cellW = Math.max(2, Math.ceil(advance + size * settings.spacing));
    var cellH = Math.max(2, Math.ceil(size * (0.95 + settings.spacing)));
    var columns = Math.max(1, Math.min(unique.length, Math.floor(maxSize / cellW)));
    atlas.width = columns * cellW;
    atlas.height = Math.ceil(unique.length / columns) * cellH;
    atlasContext.font = font;
    atlasContext.textAlign = 'center';
    atlasContext.textBaseline = 'alphabetic';
    atlasContext.fillStyle = '#ffffff';
    atlasContext.shadowColor = 'rgba(255, 255, 255, 0.55)';
    atlasContext.shadowBlur = Math.max(1.2, size * 0.12);
    var baseline = cellH / 2 + ((metrics.actualBoundingBoxAscent || size * 0.72) - (metrics.actualBoundingBoxDescent || 0)) / 2;
    unique.forEach(function (ch, i) {
      atlasContext.fillText(ch, (i % columns) * cellW + cellW / 2, Math.floor(i / columns) * cellH + baseline);
    });
    atlasContext.shadowBlur = 0;
    gl.bindTexture(gl.TEXTURE_2D, atlasTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
    var lookup = new Map();
    unique.forEach(function (ch, i) { lookup.set(ch, i); });
    var nextPool = [];
    chars.forEach(function (ch) {
      var idx = lookup.get(ch);
      if (idx !== undefined) nextPool.push(idx);
    });
    var charsChanged = nextPool.length !== pool.length || nextPool.some(function (idx, i) { return idx !== pool[i]; });
    pool = nextPool.length ? nextPool : [0];
    var resized = cellW !== grid.cellW || cellH !== grid.cellH;
    grid.cellW = cellW;
    grid.cellH = cellH;
    grid.atlasColumns = columns;
    if (!loadedFonts.has(font) && document.fonts && typeof document.fonts.load === 'function') {
      loadedFonts.add(font);
      document.fonts
        .load(font, settings.characters)
        .then(function () {
          if (!alive) return;
          typeKey = '';
          wake();
        })
        .catch(function () {});
    }
    return { resized: resized, charsChanged: charsChanged };
  }

  function birthTime(c, r, cols, rows) {
    var dx = (c + 0.5) / cols - 0.5;
    var dy = (r + 0.5) / rows - 0.5;
    var radial = Math.min(1, Math.hypot(dx, dy * 0.8) * 1.6);
    return INTRO_SECONDS * (0.3 * radial + 0.7 * Math.pow(Math.random(), 1.3));
  }

  function buildGrid() {
    var cols = Math.ceil(canvas.width / grid.cellW) + 1;
    var rows = Math.ceil(canvas.height / grid.cellH) + 1;
    grid.originX = Math.floor((canvas.width - cols * grid.cellW) / 2);
    grid.originY = Math.floor((canvas.height - rows * grid.cellH) / 2);
    if (cols === grid.cols && rows === grid.rows) return;
    var n = cols * rows;
    var nextData = new Uint8Array(n * 4);
    var nextLuck = new Float32Array(n);
    var nextLevel = new Float32Array(n);
    var nextBorn = new Float32Array(n);
    var shiftC = Math.floor((grid.cols - cols) / 2);
    var shiftR = Math.floor((grid.rows - rows) / 2);
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var i = r * cols + c;
        var oc = c + shiftC;
        var or = r + shiftR;
        if (oc >= 0 && or >= 0 && oc < grid.cols && or < grid.rows) {
          var j = or * grid.cols + oc;
          nextData[i * 4] = data[j * 4];
          nextData[i * 4 + 1] = data[j * 4 + 1];
          nextLuck[i] = luck[j];
          nextLevel[i] = level[j];
          nextBorn[i] = born[j];
        } else {
          nextData[i * 4] = randomGlyph();
          nextLuck[i] = Math.random();
          nextLevel[i] = 0.55 + 0.45 * Math.random();
          nextBorn[i] = introLeft ? birthTime(c, r, cols, rows) : -1;
        }
      }
    }
    grid.cols = cols;
    grid.rows = rows;
    count = n;
    data = nextData;
    luck = nextLuck;
    level = nextLevel;
    born = nextBorn;
    heat = new Float32Array(n);
    peak = new Float32Array(n);
    hold = new Float32Array(n);
    fade = new Float32Array(n);
    wait = new Float32Array(n);
    delay = new Float32Array(n);
    slot = new Int32Array(n);
    slot.fill(-1);
    active = new Int32Array(n);
    activeCount = 0;
    walkers.length = 0;
    for (var idx = 0; idx < n; idx++) {
      data[idx * 4 + 1] = born[idx] >= 0 ? 0 : restValue(idx);
    }
    density = settings.density;
    gl.bindTexture(gl.TEXTURE_2D, stateTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    dirty = false;
  }

  function syncType() {
    var key = (settings.fontSize * view.ratio) + '|' + settings.fontFamily + '|' + settings.spacing + '|' + settings.characters;
    if (key === typeKey) return;
    typeKey = key;
    var res = buildType();
    if (res.resized || !grid.cols) buildGrid();
    if (res.charsChanged) {
      for (var i = 0; i < count; i++) data[i * 4] = randomGlyph();
      dirty = true;
    }
  }

  function syncPalette() {
    var key = settings.colors.join(',');
    if (key === paletteKey) return;
    paletteKey = key;
    colorCount = Math.max(1, settings.colors.length);
    for (var i = 0; i < MAX_COLORS; i++) {
      var hex = settings.colors[Math.min(i, colorCount - 1)] || '#ffffff';
      var rgb = parseColor(hex);
      palette[i * 3] = rgb[0];
      palette[i * 3 + 1] = rgb[1];
      palette[i * 3 + 2] = rgb[2];
    }
    for (var j = 0; j < count; j++) {
      if (data[j * 4 + 3] >= colorCount) data[j * 4 + 3] = randomColor();
    }
    dirty = true;
  }

  function addWalker(walker) {
    if (walkers.length >= MAX_WALKERS) return;
    walkers.push({
      x: walker.x,
      y: walker.y,
      angle: walker.angle,
      life: walker.life,
      span: walker.span,
      speed: walker.speed,
      color: walker.color,
      carry: walker.carry || 0,
      after: walker.after || 0,
      wiggle: walker.wiggle || 0,
      branch: walker.branch || 0
    });
  }

  function spawnTear(x, y) {
    var center = cellAt(x, y);
    if (center < 0) return;
    var r0 = Math.floor(center / grid.cols);
    var width = grid.cols * grid.cellW;
    for (var dr = -2; dr <= 2; dr++) {
      var r = r0 + dr;
      if (r < 0 || r >= grid.rows) continue;
      var weight = 1 - Math.abs(dr) / 3;
      if (dr !== 0 && Math.random() > 0.3 + 0.6 * weight) continue;
      var color = randomColor();
      var rowY = grid.originY + (r + 0.5) * grid.cellH;
      var shift = (Math.random() - 0.5) * 6 * grid.cellW * (1 - weight);
      [0, Math.PI].forEach(function (angle) {
        var life = width * (0.12 + 0.5 * weight * (0.4 + 0.6 * Math.random()));
        addWalker({
          x: x + shift,
          y: rowY,
          angle: angle,
          life: life,
          span: life,
          speed: (2200 + Math.random() * 1200) * view.ratio,
          after: Math.abs(dr) * 0.035 + Math.random() * 0.03,
          color: color
        });
      });
    }
  }

  function spawnRays(x, y) {
    var reach = Math.min(view.width, view.height) * view.ratio;
    var rays = 5 + ((Math.random() * 3) | 0);
    var turn = Math.random() * Math.PI * 2;
    for (var k = 0; k < rays; k++) {
      var life = reach * (0.25 + Math.random() * 0.3);
      addWalker({
        x: x,
        y: y,
        angle: turn + (k / rays) * Math.PI * 2 + (Math.random() - 0.5) * 0.4,
        life: life,
        span: life,
        speed: (700 + Math.random() * 400) * view.ratio,
        wiggle: 0.2,
        branch: 0.03,
        color: randomColor()
      });
    }
  }

  function spawnBurst(x, y) {
    var center = cellAt(x, y);
    if (center < 0) return;
    ignite(center, 1, 0.08, 0.8, randomColor());
    if (settings.clickEffect === 'burst') spawnRays(x, y);
    else spawnTear(x, y);
  }

  function stepWalkers(dt) {
    for (var k = walkers.length - 1; k >= 0; k--) {
      var w = walkers[k];
      if (w.after > 0) {
        w.after -= dt;
        continue;
      }
      var step = Math.max(
        1,
        Math.abs(Math.cos(w.angle)) * grid.cellW + Math.abs(Math.sin(w.angle)) * grid.cellH * 0.6
      );
      w.carry += w.speed * dt;
      while (w.carry >= step && w.life > 0) {
        w.carry -= step;
        w.life -= step;
        w.angle += (Math.random() - 0.5) * w.wiggle;
        w.x += Math.cos(w.angle) * step;
        w.y += Math.sin(w.angle) * step;
        var i = cellAt(w.x, w.y);
        if (i < 0) {
          w.life = 0;
          break;
        }
        var left = w.life / w.span;
        ignite(i, 0.5 + 0.5 * left, 0.03 + Math.random() * 0.05, 0.5 + 0.5 * left, w.color);
        if (w.branch && Math.random() < w.branch) {
          var side = Math.random() < 0.5 ? -1 : 1;
          var branchLife = w.life * (0.45 + Math.random() * 0.3);
          addWalker({
            x: w.x,
            y: w.y,
            angle: w.angle + side * (0.5 + Math.random() * 0.5),
            life: branchLife,
            span: w.span,
            speed: w.speed,
            wiggle: w.wiggle,
            color: w.color
          });
        }
      }
      if (w.life <= 0) walkers.splice(k, 1);
    }
  }

  function ambient(dt) {
    if (reduce || settings.speed <= 0 || !count) return;
    restCarry += count * REST_RATE * settings.speed * dt;
    var changes = Math.min(count, restCarry | 0);
    restCarry -= changes;
    while (changes-- > 0) {
      var i = (Math.random() * count) | 0;
      if (slot[i] < 0) {
        data[i * 4] = randomGlyph();
        dirty = true;
      }
    }
    var tempo = Math.max(settings.speed, 0.2);
    glitchCarry += count * Math.pow(settings.glitchAmount, 1.6) * GLITCH_RATE * settings.speed * dt;
    var events = Math.min(count, glitchCarry | 0);
    glitchCarry -= events;
    while (events-- > 0) {
      var idx = (Math.random() * count) | 0;
      var color = randomColor();
      var strength = 0.45 + 0.55 * Math.random();
      var holdTime = (0.04 + Math.random() * 0.26) / tempo;
      var fadeTime = (0.45 + Math.random() * 0.6) / tempo;
      var roll = Math.random();
      if (roll < 0.24) {
        var c = idx % grid.cols;
        var longRun = roll < 0.015;
        var length = Math.min(
          grid.cols - c,
          longRun ? 10 + ((Math.random() * 24) | 0) : 2 + ((Math.random() * 7) | 0)
        );
        var pace = (longRun ? 0.012 : 0.028) / tempo;
        for (var k = 0; k < length; k++) {
          ignite(idx + k, strength, holdTime, fadeTime, color, k * pace);
        }
      } else {
        ignite(idx, strength, holdTime, fadeTime, color);
      }
    }
  }

  function excite(dt) {
    if (pointer.presence < 0.02 || reduce || !count) return;
    var radius = settings.cursorRadius * view.ratio;
    if (radius < 1) return;
    var c0 = Math.max(0, Math.floor((pointer.sx - radius - grid.originX) / grid.cellW));
    var c1 = Math.min(grid.cols - 1, Math.floor((pointer.sx + radius - grid.originX) / grid.cellW));
    var r0 = Math.max(0, Math.floor((pointer.sy - radius - grid.originY) / grid.cellH));
    var r1 = Math.min(grid.rows - 1, Math.floor((pointer.sy + radius - grid.originY) / grid.cellH));
    var chance = pointer.presence * (3 + 9 * pointer.stir) * dt;
    for (var r = r0; r <= r1; r++) {
      var dy = (grid.originY + (r + 0.5) * grid.cellH - pointer.sy) / radius;
      for (var c = c0; c <= c1; c++) {
        var dx = (grid.originX + (c + 0.5) * grid.cellW - pointer.sx) / radius;
        var d = dx * dx + dy * dy;
        if (d >= 1) continue;
        var i = r * grid.cols + c;
        if (slot[i] < 0 && Math.random() < (1 - d) * (1 - d) * chance) {
          data[i * 4] = randomGlyph();
          dirty = true;
        }
      }
    }
    var cells = (Math.PI * radius * radius) / (grid.cellW * grid.cellH);
    cursorCarry += cells * pointer.presence * (0.15 + 4 * pointer.stir) * dt;
    var sparks = Math.min(512, cursorCarry | 0);
    cursorCarry -= sparks;
    while (sparks-- > 0) {
      var angle = Math.random() * Math.PI * 2;
      var distance = Math.sqrt(Math.random());
      var falloff = Math.pow(1 - distance * distance, 2);
      if (Math.random() > falloff) continue;
      var idx = cellAt(
        pointer.sx + Math.cos(angle) * distance * radius,
        pointer.sy + Math.sin(angle) * distance * radius
      );
      if (idx < 0) continue;
      ignite(
        idx,
        (0.3 + 0.7 * Math.random()) * (0.45 + 0.55 * pointer.stir),
        0.02 + Math.random() * 0.08,
        0.35 + Math.random() * 0.4,
        randomColor()
      );
    }
  }

  function settle(dt) {
    var tempo = Math.max(settings.speed, 0.5);
    var attack = 1 - Math.exp(-dt / 0.05);
    for (var k = 0; k < activeCount; ) {
      var i = active[k];
      if (delay[i] > 0) {
        delay[i] -= dt;
        k++;
        continue;
      }
      var h = heat[i];
      if (hold[i] > 0) {
        hold[i] -= dt;
        h = settings.smooth ? h + (peak[i] - h) * attack : peak[i];
      } else {
        h = settings.smooth ? h * Math.exp((-dt * 4) / Math.max(fade[i], 0.05)) : 0;
      }
      if (h < 0.012 && hold[i] <= 0) {
        release(k);
        dirty = true;
        continue;
      }
      heat[i] = h;
      wait[i] -= dt;
      if (wait[i] <= 0) {
        data[i * 4] = randomGlyph();
        wait[i] = ((0.045 + 0.45 * (1 - h) * (1 - h)) * (0.6 + 0.8 * Math.random())) / tempo;
      }
      data[i * 4 + 2] = Math.round(h * 255);
      dirty = true;
      k++;
    }
  }

  function reveal(dt) {
    if (!introLeft) return;
    var pending = false;
    for (var i = 0; i < count; i++) {
      var t = born[i];
      if (t < 0) continue;
      var age = clock - t;
      if (age < 0) {
        pending = true;
        continue;
      }
      if (age < dt && Math.random() < (luck[i] < settings.density ? 0.45 : 0.12)) {
        ignite(i, 0.4 + 0.5 * Math.random(), 0.02, 0.35 + Math.random() * 0.35, randomColor());
      }
      var appear = settings.smooth ? smoother(age / 0.35) : 1;
      data[i * 4 + 1] = restValue(i, appear);
      if (appear >= 1) born[i] = -1;
      else pending = true;
    }
    dirty = true;
    if (!pending) introLeft = false;
  }

  function applyResize() {
    view.width = Math.max(1, container.clientWidth);
    view.height = Math.max(1, container.clientHeight);
    view.ratio = Math.min(settings.dpr || window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(view.width * view.ratio));
    canvas.height = Math.max(1, Math.round(view.height * view.ratio));
    syncType();
    if (grid.cols) buildGrid();
  }

  function frame(now) {
    raf = 0;
    if (resizePending) {
      resizePending = false;
      applyResize();
    }
    if (!visible || document.hidden || gl.isContextLost()) return;
    var dt = last ? clamp((now - last) / 1000, 0.0005, 0.05) : 1 / 60;
    last = now;
    clock += dt;
    if (!reduce) time += dt * settings.speed;
    syncType();
    syncPalette();
    if (settings.density !== density) {
      density = settings.density;
      for (var i = 0; i < count; i++) {
        if (born[i] < 0) data[i * 4 + 1] = restValue(i);
      }
      dirty = true;
    }
    var goal = settings.interactive && pointer.inside && !reduce ? 1 : 0;
    pointer.presence += (goal - pointer.presence) * (1 - Math.exp(-dt / 0.25));
    if (Math.abs(goal - pointer.presence) < 0.002) pointer.presence = goal;
    var px = pointer.sx;
    var py = pointer.sy;
    var follow = 1 - Math.exp(-dt / 0.07);
    pointer.sx += (pointer.x - pointer.sx) * follow;
    pointer.sy += (pointer.y - pointer.sy) * follow;
    var moved = Math.hypot(pointer.sx - px, pointer.sy - py) / view.ratio / dt;
    pointer.stir += (clamp(moved / 1400, 0, 1) - pointer.stir) * (1 - Math.exp(-dt / 0.12));
    if (pointer.stir < 0.001) pointer.stir = 0;
    reveal(dt);
    ambient(dt);
    excite(dt);
    stepWalkers(dt);
    settle(dt);

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    gl.useProgram(program.program);
    gl.bindVertexArray(vao);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, stateTexture);
    if (dirty) {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, grid.cols, grid.rows, gl.RGBA, gl.UNSIGNED_BYTE, data);
      dirty = false;
    }
    gl.uniform1i(u.uState, 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, atlasTexture);
    gl.uniform1i(u.uAtlas, 0);
    gl.uniform2i(u.uCell, grid.cellW, grid.cellH);
    gl.uniform2i(u.uGrid, grid.cols, grid.rows);
    gl.uniform1i(u.uAtlasColumns, grid.atlasColumns);
    gl.uniform2f(u.uResolution, canvas.width, canvas.height);
    gl.uniform2f(u.uOrigin, grid.originX, grid.originY);
    gl.uniform3fv(u.uBase, parseColor(settings.baseColor));
    gl.uniform1f(u.uBaseOpacity, settings.baseOpacity);
    gl.uniform3fv(u.uColors, palette);
    gl.uniform1f(u.uEdge, settings.edgeFade * Math.min(canvas.width, canvas.height));
    gl.uniform1f(u.uCenter, settings.centerFade);
    gl.uniform2f(u.uPointer, pointer.sx, pointer.sy);
    gl.uniform1f(u.uRadius, Math.max(1, settings.cursorRadius * view.ratio));
    gl.uniform1f(u.uPresence, pointer.presence);
    gl.uniform1f(u.uReveal, Math.min(1, settings.baseOpacity * 3.5));
    gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uFlow, settings.flow);
    gl.uniform1f(u.uFlowScale, Math.max(canvas.width, canvas.height) * 0.32);
    if (settings.backgroundColor) {
      var bg = parseColor(settings.backgroundColor);
      gl.uniform4f(u.uBackground, bg[0], bg[1], bg[2], 1);
    } else {
      gl.uniform4f(u.uBackground, 0, 0, 0, 0);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    drawCount++;
    if (drawCount === 1 || drawCount % 45 === 0) {
      container.setAttribute('data-glitch-state', 'draws=' + drawCount + ';vis=' + (visible ? 1 : 0));
    }

    var busy =
      (!reduce && settings.speed > 0) ||
      activeCount > 0 ||
      walkers.length > 0 ||
      introLeft ||
      (pointer.presence !== 0 && pointer.presence !== 1) ||
      pointer.stir > 0;
    if (busy) raf = requestAnimationFrame(frame);
    else last = 0;
  }

  function wake() {
    if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }

  function resize() {
    resizePending = true;
    wake();
  }

  function locate(event) {
    var rect = container.getBoundingClientRect();
    var x = event.clientX - rect.left;
    var y = event.clientY - rect.top;
    pointer.inside = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;
    pointer.x = x * view.ratio;
    pointer.y = y * view.ratio;
    if (pointer.fresh || pointer.presence < 0.02) {
      pointer.sx = pointer.x;
      pointer.sy = pointer.y;
      pointer.fresh = false;
    }
  }

  window.addEventListener(
    'pointermove',
    function (event) {
      if (!visible) return;
      locate(event);
      wake();
    },
    { passive: true }
  );

  window.addEventListener(
    'pointerdown',
    function (event) {
      if (!visible) return;
      locate(event);
      if (!pointer.inside || settings.clickEffect === 'none' || reduce || !count) return;
      spawnBurst(pointer.x, pointer.y);
      wake();
    },
    { passive: true }
  );

  window.addEventListener(
    'pointerup',
    function (event) {
      if (event.pointerType !== 'mouse') pointer.inside = false;
    },
    { passive: true }
  );

  window.addEventListener(
    'pointercancel',
    function (event) {
      if (event.pointerType !== 'mouse') pointer.inside = false;
    },
    { passive: true }
  );

  document.documentElement.addEventListener('pointerleave', function () {
    pointer.inside = false;
    wake();
  });

  document.addEventListener('visibilitychange', function () {
    last = 0;
    wake();
  });

  if (document.fonts && typeof document.fonts.addEventListener === 'function') {
    document.fonts.addEventListener('loadingdone', function () {
      typeKey = '';
      wake();
    });
  }

  if (typeof ResizeObserver !== 'undefined') {
    var ro = new ResizeObserver(resize);
    ro.observe(container);
  }
  window.addEventListener('resize', resize);

  if (typeof IntersectionObserver !== 'undefined') {
    var io = new IntersectionObserver(
      function (entries) {
        visible = entries.some(function (entry) { return entry.isIntersecting; });
        if (visible) {
          last = 0;
          wake();
        }
      },
      { threshold: 0.01 }
    );
    io.observe(section);
  } else {
    visible = true;
  }

  resize();
})();

// 10. Grainient (React Bits WebGL2 Port) — 第二屏「个人经历」丝绸流体渐变 + 胶片颗粒背景
//     - 完整移植 React Bits <Grainient /> 双通道 WebGL2 着色器（FIELD OKLab 丝绸褶皱流场 + COMPOSITE 胶片颗粒）
//     - 配色以页面黑曜石底色打底，承接用户指定的暖褐/深红棕/日蚀灼橙色系，兼顾质感与简历文字高可读性
//     - 支持鼠标拖拽搅动流体（interactive / stir）、点击旋涡（clickSwirl）与离屏自动休眠
(function initGrainient() {
  var section = document.getElementById('about');
  var container = document.getElementById('grainientBg');
  var canvas = document.getElementById('grainientCanvas');
  if (!section || !container || !canvas) return;

  var MAX_COLORS = 8;
  var MAX_STIRS = 24;
  var MAX_TWIRLS = 4;
  var STIR_LIFE = 1.3;
  var STIR_STEP = 0.06;
  var TWIRL_LIFE = 2.6;
  var INTRO_SECONDS = 1.6;
  var DEFAULT_COLORS = ['#120f17', '#2a0f0a', '#9a3412', '#f97316', '#fed7aa'];
  var TYPES = { linear: 0, radial: 1 };
  var LIFT = 0.2;

  // [可自定义] Grainient 配置项（保留用户指定参数，首色锚定页面黑曜石底色以融入整体网站暗调风格）
  var config = {
    colors: ['#090606', '#2b1109', '#41281e', '#b83c10'],
    type: 'linear', // 'linear' | 'radial'
    angle: 57,
    bands: 1,
    speed: 0.9,
    flow: 0.45,
    scale: 0.25,
    softness: 1,
    silk: 0.35,
    grainAmount: 0.05,
    grainSize: 0.8,
    grainAnimated: true,
    contrast: 1.02,
    saturation: 0.96,
    variation: 0,
    interactive: true,
    stir: 0.9,
    clickSwirl: true,
    intro: true,
    lightMode: false,
    dpr: undefined
  };

  var VERTEX = [
    '#version 300 es',
    'out vec2 vUv;',
    'void main() {',
    '  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));',
    '  vUv = p;',
    '  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);',
    '}'
  ].join('\n');

  var FIELD = [
    '#version 300 es',
    'precision highp float;',
    'precision highp int;',
    'uniform float uAspect;',
    'uniform float uTime;',
    'uniform vec3 uRamp[8];',
    'uniform int uCount;',
    'uniform int uType;',
    'uniform vec2 uDir;',
    'uniform float uExtent;',
    'uniform float uBands;',
    'uniform float uSoftness;',
    'uniform float uFlow;',
    'uniform float uScale;',
    'uniform float uSilk;',
    'uniform vec4 uStir[24];',
    'uniform float uStirWeight[24];',
    'uniform vec4 uTwirl[4];',
    'uniform vec2 uSeed;',
    'uniform float uContrast;',
    'uniform float uSaturation;',
    'uniform float uSettle;',
    'uniform float uReveal;',
    'in vec2 vUv;',
    'out vec4 outColor;',
    'vec2 hash2(vec2 p) {',
    '  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.103, 0.0973));',
    '  q += dot(q, q.yzx + 33.33);',
    '  return fract((q.xx + q.yz) * q.zy) * 2.0 - 1.0;',
    '}',
    'float noise(vec2 p) {',
    '  vec2 i = floor(p);',
    '  vec2 f = fract(p);',
    '  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);',
    '  float a = dot(hash2(i), f);',
    '  float b = dot(hash2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));',
    '  float c = dot(hash2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));',
    '  float d = dot(hash2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));',
    '  return 0.5 + 0.5 * mix(mix(a, b, u.x), mix(c, d, u.x), u.y);',
    '}',
    'vec2 drift(vec2 p, float t) {',
    '  vec2 w1 = vec2(',
    '    noise(p * 0.85 + vec2(t * 0.11, t * 0.07)),',
    '    noise(p * 0.85 + vec2(4.1, 1.7) - vec2(t * 0.08, t * 0.12))',
    '  );',
    '  vec2 w2 = vec2(',
    '    noise(p * 1.55 + w1 * 1.8 + vec2(1.3, 7.1) + t * 0.05),',
    '    noise(p * 1.55 + w1 * 1.8 + vec2(6.4, 2.2) - t * 0.06)',
    '  );',
    '  return (w1 - 0.5) * 1.1 + (w2 - 0.5) * 0.55;',
    '}',
    'vec2 warp(vec2 p) {',
    '  vec2 q = p / uScale;',
    '  if (uType == 1) {',
    '    float turn = uTime * 0.35;',
    '    q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * q;',
    '  } else {',
    '    q += vec2(-uDir.y, uDir.x) * uTime * 0.45;',
    '  }',
    '  return p + drift(q + uSeed, uTime) * uFlow * uScale * uSettle;',
    '}',
    'float coord(vec2 p) {',
    '  vec2 w = warp(p);',
    '  return uType == 1 ? 1.0 - length(w) * 1.1 : dot(w, uDir) / uExtent + 0.5;',
    '}',
    'vec3 labToRgb(vec3 lab) {',
    '  float l = lab.x + 0.3963377774 * lab.y + 0.2158037573 * lab.z;',
    '  float m = lab.x - 0.1055613458 * lab.y - 0.0638541728 * lab.z;',
    '  float s = lab.x - 0.0894841775 * lab.y - 1.2914855480 * lab.z;',
    '  l = l * l * l;',
    '  m = m * m * m;',
    '  s = s * s * s;',
    '  return vec3(',
    '    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,',
    '    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,',
    '    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s',
    '  );',
    '}',
    'vec3 encode(vec3 c) {',
    '  c = clamp(c, 0.0, 1.0);',
    '  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));',
    '}',
    'void main() {',
    '  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);',
    '  for (int i = 0; i < 24; i++) {',
    '    float w = uStirWeight[i];',
    '    if (w <= 0.0) continue;',
    '    vec2 d = p - uStir[i].xy;',
    '    p -= uStir[i].zw * w * exp(-dot(d, d) / 0.045);',
    '  }',
    '  for (int i = 0; i < 4; i++) {',
    '    float angle = uTwirl[i].z;',
    '    if (angle == 0.0) continue;',
    '    vec2 d = p - uTwirl[i].xy;',
    '    float a = angle * exp(-dot(d, d) / (uTwirl[i].w * uTwirl[i].w));',
    '    float c = cos(a);',
    '    float s = sin(a);',
    '    p = uTwirl[i].xy + mat2(c, -s, s, c) * d;',
    '  }',
    '  float raw = coord(p);',
    '  float s = raw;',
    '  if (uBands > 1.0) {',
    '    s *= uBands;',
    '    float cycle = floor(s);',
    '    s = fract(s);',
    '    if (mod(cycle, 2.0) > 0.5) s = 1.0 - s;',
    '  }',
    '  s = clamp(s, 0.0, 1.0);',
    '  float scaled = s * float(uCount - 1);',
    '  int index = int(min(floor(scaled), float(uCount - 2)));',
    '  float f = scaled - float(index);',
    '  float edge = max(uSoftness * 0.5, fwidth(scaled) * 0.75);',
    '  float shaped = smoothstep(0.5 - edge, 0.5 + edge, f);',
    '  vec3 from = uRamp[0];',
    '  vec3 to = uRamp[1];',
    '  for (int i = 0; i < 7; i++) {',
    '    if (i == index) {',
    '      from = uRamp[i];',
    '      to = uRamp[i + 1];',
    '    }',
    '  }',
    '  vec3 lab = mix(from, to, shaped);',
    '  if (uSilk > 0.0) {',
    '    vec2 grad = vec2(coord(p + vec2(0.004, 0.0)) - raw, coord(p + vec2(0.0, 0.004)) - raw) / 0.004;',
    '    vec2 slope = grad * sin(3.14159265 * clamp(raw, 0.0, 1.0) * uBands) * uSilk * 4.0;',
    '    vec3 normal = normalize(vec3(-slope, 1.0));',
    '    vec3 light = normalize(vec3(-uDir.y, uDir.x, 1.2));',
    '    float diffuse = dot(normal, light) - light.z;',
    '    lab = uRamp[0] + (lab - uRamp[0]) * (1.0 + (diffuse * 0.35 + max(diffuse, 0.0) * diffuse * 0.6) * uSilk);',
    '  }',
    '  lab = mix(uRamp[0], lab, smoothstep(0.0, 1.0, uReveal * 1.5 - length(vUv - 0.5) * 0.6));',
    '  lab.x = (lab.x - 0.55) * uContrast + 0.55;',
    '  lab.yz *= uSaturation;',
    '  outColor = vec4(encode(labToRgb(lab)), 1.0);',
    '}'
  ].join('\n');

  var COMPOSITE = [
    '#version 300 es',
    'precision highp float;',
    'uniform sampler2D uField;',
    'uniform float uGrain;',
    'uniform float uGrainSize;',
    'uniform float uFrame;',
    'in vec2 vUv;',
    'out vec4 outColor;',
    'float hash(vec2 p) {',
    '  vec3 q = fract(vec3(p.xyx) * 0.1031);',
    '  q += dot(q, q.yzx + 33.33);',
    '  return fract((q.x + q.y) * q.z);',
    '}',
    'float clump(vec2 p) {',
    '  vec2 i = floor(p);',
    '  vec2 f = fract(p);',
    '  vec2 u = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);',
    '}',
    'void main() {',
    '  vec3 color = texture(uField, vUv).rgb;',
    '  vec2 pixel = gl_FragCoord.xy + uFrame * vec2(17.0, 59.0);',
    '  float fine = hash(pixel) + hash(pixel + 7.13) - 1.0;',
    '  float coarse = (clump(pixel / max(uGrainSize, 1.0)) - 0.5) * 2.0;',
    '  float grain = mix(fine, coarse, clamp(uGrainSize - 1.0, 0.0, 1.0) * 0.8);',
    '  float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));',
    '  color += grain * uGrain * (0.45 + 2.2 * luma * (1.0 - luma));',
    '  outColor = vec4(clamp(color, 0.0, 1.0), 1.0);',
    '}'
  ].join('\n');

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function toLinear(value) {
    return value <= 0.04045 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
  }

  function toLab(rgb) {
    var lr = toLinear(rgb[0]);
    var lg = toLinear(rgb[1]);
    var lb = toLinear(rgb[2]);
    var l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
    var m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
    var s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
    ];
  }

  function compile(gl, type, source) {
    var shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    gl.deleteShader(shader);
    return null;
  }

  function link(gl, fragmentSource) {
    var vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
    var fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
    var program = gl.createProgram();
    if (!vertex || !fragment || !program) return null;
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }
    var uniforms = {};
    var uCount = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < uCount; i++) {
      var info = gl.getActiveUniform(program, i);
      if (!info) continue;
      var name = info.name.replace(/\[0\]$/, '');
      uniforms[name] = gl.getUniformLocation(program, name);
    }
    return { program: program, uniforms: uniforms };
  }

  var gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false
  });
  if (!gl) {
    container.classList.add('is-fallback');
    return;
  }

  var field = link(gl, FIELD);
  var composite = link(gl, COMPOSITE);
  if (!field || !composite) {
    container.classList.add('is-fallback');
    return;
  }

  var paletteList = (Array.isArray(config.colors) && config.colors.length ? config.colors : DEFAULT_COLORS).slice(0, MAX_COLORS);
  var settings = {
    colors: paletteList.length > 1 ? paletteList : [paletteList[0], paletteList[0]],
    type: TYPES[config.type] !== undefined ? TYPES[config.type] : 0,
    angle: config.angle,
    bands: clamp(config.bands, 1, 8),
    speed: Math.max(0, config.speed),
    flow: clamp(config.flow, 0, 3),
    scale: clamp(config.scale, 0.25, 3),
    softness: clamp(config.softness, 0, 1),
    silk: clamp(config.silk, 0, 1),
    grainAmount: clamp(config.grainAmount, 0, 0.5),
    grainSize: clamp(config.grainSize, 0.5, 4),
    grainAnimated: config.grainAnimated,
    contrast: clamp(config.contrast, 0.2, 2),
    saturation: clamp(config.saturation, 0, 2),
    variation: Math.max(0, config.variation),
    interactive: config.interactive,
    stir: clamp(config.stir, 0, 2),
    clickSwirl: config.clickSwirl,
    intro: config.intro,
    lightMode: config.lightMode,
    dpr: config.dpr
  };

  var fu = field.uniforms;
  var cu = composite.uniforms;
  var vao = gl.createVertexArray();
  var target = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, target);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  var buffer = gl.createFramebuffer();
  var fieldSize = { width: 0, height: 0 };

  var probeCanvas = document.createElement('canvas');
  probeCanvas.width = 1;
  probeCanvas.height = 1;
  var probe = probeCanvas.getContext('2d', { willReadFrequently: true });
  var colorCache = new Map();
  function parseColor(value) {
    var key = String(value);
    var cached = colorCache.get(key);
    if (cached) return cached;
    var rgb = [0, 0, 0];
    if (probe) {
      probe.clearRect(0, 0, 1, 1);
      probe.fillStyle = '#000000';
      probe.fillStyle = key;
      probe.fillRect(0, 0, 1, 1);
      var px = probe.getImageData(0, 0, 1, 1).data;
      rgb = [px[0] / 255, px[1] / 255, px[2] / 255];
    }
    colorCache.set(key, rgb);
    return rgb;
  }

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var view = { width: 1, height: 1, ratio: 1 };
  var ramp = new Float32Array(MAX_COLORS * 3);
  var stirs = new Float32Array(MAX_STIRS * 4);
  var stirWeights = new Float32Array(MAX_STIRS);
  var twirls = new Float32Array(MAX_TWIRLS * 4);
  var trail = [];
  var spins = [];
  var pointer = { x: 0.5, y: 0.5, sx: 0.5, sy: 0.5, vx: 0, inside: false, fresh: true };
  var paletteKey = '';
  var time = 0;
  var introClock = settings.intro && !reduce ? 0 : 1;
  var frameSeed = 0;
  var grainClock = 0;
  var raf = 0;
  var last = 0;
  var visible = false;
  var drawCount = 0;

  canvas.addEventListener('webglcontextlost', function (e) {
    e.preventDefault();
    container.classList.add('is-fallback');
  });

  function syncPalette() {
    var key = settings.colors.join(',') + '|' + settings.lightMode;
    if (key === paletteKey) return;
    paletteKey = key;
    var labs = settings.colors.map(function (c) { return toLab(parseColor(c)); });
    if (!settings.lightMode) {
      labs.forEach(function (lab, i) { ramp.set(lab, i * 3); });
    } else {
      var blank = labs.map(function (lab) { return Math.abs(lab[0] - labs[0][0]) < 0.1; });
      var tints = labs.filter(function (_, i) { return !blank[i]; }).reverse();
      labs.forEach(function (_, i) {
        var entry = blank[i] ? [1, 0, 0] : tints.shift();
        ramp.set([entry[0] + (1 - entry[0]) * LIFT, entry[1] * (1 - LIFT), entry[2] * (1 - LIFT)], i * 3);
      });
    }
  }

  function draw() {
    if (!gl || gl.isContextLost() || !fieldSize.width || !fieldSize.height) return;
    var aspect = view.width / view.height;
    syncPalette();
    gl.bindVertexArray(vao);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.viewport(0, 0, fieldSize.width, fieldSize.height);
    gl.useProgram(field.program);
    gl.uniform1f(fu.uAspect, aspect);
    gl.uniform1f(fu.uTime, time);
    gl.uniform3fv(fu.uRamp, ramp);
    gl.uniform1i(fu.uCount, settings.colors.length);
    var radians = (settings.angle * Math.PI) / 180;
    gl.uniform1i(fu.uType, settings.type);
    gl.uniform2f(fu.uDir, Math.sin(radians), Math.cos(radians));
    gl.uniform1f(fu.uExtent, aspect * Math.abs(Math.sin(radians)) + Math.abs(Math.cos(radians)));
    gl.uniform1f(fu.uBands, settings.bands);
    gl.uniform1f(fu.uSoftness, settings.softness);
    gl.uniform1f(fu.uFlow, settings.flow);
    gl.uniform1f(fu.uScale, settings.scale);
    gl.uniform1f(fu.uSilk, settings.silk);
    gl.uniform4fv(fu.uStir, stirs);
    gl.uniform1fv(fu.uStirWeight, stirWeights);
    gl.uniform4fv(fu.uTwirl, twirls);
    gl.uniform2f(fu.uSeed, settings.variation * 3.17, settings.variation * 1.91);
    gl.uniform1f(fu.uContrast, settings.contrast);
    gl.uniform1f(fu.uSaturation, settings.saturation);
    gl.uniform1f(fu.uSettle, introClock * introClock * (3 - 2 * introClock));
    gl.uniform1f(fu.uReveal, introClock);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(composite.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, target);
    gl.uniform1i(cu.uField, 0);
    gl.uniform1f(cu.uGrain, settings.grainAmount);
    gl.uniform1f(cu.uGrainSize, settings.grainSize * view.ratio);
    gl.uniform1f(cu.uFrame, frameSeed);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    drawCount++;
    if (drawCount === 1 || drawCount % 45 === 0) {
      container.setAttribute('data-grainient-state', 'draws=' + drawCount + ';intro=' + introClock.toFixed(2) + ';vis=' + (visible ? 1 : 0));
    }
  }

  function resize() {
    view.width = Math.max(1, container.clientWidth);
    view.height = Math.max(1, container.clientHeight);
    view.ratio = Math.min(settings.dpr || window.devicePixelRatio || 1, 2);
    var pixelWidth = Math.max(1, Math.round(view.width * view.ratio));
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    var pixelHeight = Math.max(1, Math.round(view.height * view.ratio));
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    var width = Math.max(1, Math.round(canvas.width / 2));
    var height = Math.max(1, Math.round(canvas.height / 2));
    if (width !== fieldSize.width || height !== fieldSize.height) {
      fieldSize.width = width;
      fieldSize.height = height;
      gl.bindTexture(gl.TEXTURE_2D, target);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    if (visible || reduce) {
      draw();
      wake();
    }
  }

  function updateTouches(dt, aspect) {
    var follow = 1 - Math.exp(-dt / 0.06);
    var px = pointer.sx;
    var py = pointer.sy;
    pointer.sx += (pointer.x - pointer.sx) * follow;
    pointer.sy += (pointer.y - pointer.sy) * follow;
    var vx = ((pointer.sx - px) / dt) * aspect;
    var vy = (pointer.sy - py) / dt;
    pointer.vx = vx;
    var head = trail[0];
    trail.forEach(function (sample) {
      if (sample.done) sample.age += dt;
    });
    if (settings.interactive && pointer.inside && Math.hypot(vx, vy) > 0.02 && !reduce) {
      if (!head || head.done) {
        trail.unshift({ x: 0, y: 0, vx: 0, vy: 0, age: 0, grow: 0, done: false });
        if (trail.length > MAX_STIRS) trail.pop();
      }
      var live = trail[0];
      live.x = (pointer.sx - 0.5) * aspect;
      live.y = pointer.sy - 0.5;
      live.vx = vx;
      live.vy = vy;
      live.grow = Math.min(1, live.grow + dt / STIR_STEP);
      live.done = live.grow >= 1;
    } else if (head) {
      head.done = true;
    }
    while (trail.length && trail[trail.length - 1].age > STIR_LIFE) trail.pop();
    for (var i = 0; i < MAX_STIRS; i++) {
      var sample = trail[i];
      if (!sample) {
        stirWeights[i] = 0;
        continue;
      }
      var fade = 1 - sample.age / STIR_LIFE;
      var cap = Math.min(1, 2.2 / Math.max(Math.hypot(sample.vx, sample.vy), 0.001));
      stirs.set([sample.x, sample.y, sample.vx * cap, sample.vy * cap], i * 4);
      stirWeights[i] = fade * fade * sample.grow * settings.stir * 0.05;
    }
    spins.forEach(function (spin) {
      spin.age += dt;
    });
    while (spins.length && spins[spins.length - 1].age > TWIRL_LIFE) spins.pop();
    for (var j = 0; j < MAX_TWIRLS; j++) {
      var spin = spins[j];
      if (!spin) {
        twirls[j * 4 + 2] = 0;
        continue;
      }
      var k = spin.age / TWIRL_LIFE;
      var envelope = Math.min(1, spin.age / 0.18) * (1 - k) * (1 - k);
      twirls.set([spin.x, spin.y, spin.direction * 2.4 * envelope, 0.16 + 0.1 * Math.min(1, spin.age / 0.5)], j * 4);
    }
  }

  function frame(now) {
    raf = 0;
    if (!visible || document.hidden || gl.isContextLost()) return;
    var dt = last ? clamp((now - last) / 1000, 0.001, 0.05) : 1 / 60;
    last = now;
    if (!reduce) time += dt * settings.speed * 0.16;
    if (introClock < 1) introClock = Math.min(1, introClock + dt / INTRO_SECONDS);
    grainClock += dt;
    if (settings.grainAnimated && !reduce && grainClock > 1 / 24) {
      grainClock = 0;
      frameSeed = (frameSeed + 1) % 97;
    }
    updateTouches(dt, view.width / view.height);
    draw();
    var busy =
      (!reduce && (settings.speed > 0 || settings.grainAnimated)) ||
      introClock < 1 ||
      trail.length > 0 ||
      spins.length > 0;
    if (busy) raf = requestAnimationFrame(frame);
    else last = 0;
  }

  function wake() {
    if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }

  function locate(event) {
    var rect = container.getBoundingClientRect();
    var x = (event.clientX - rect.left) / Math.max(1, rect.width);
    var y = 1 - (event.clientY - rect.top) / Math.max(1, rect.height);
    pointer.inside = x >= 0 && x <= 1 && y >= 0 && y <= 1;
    pointer.x = x;
    pointer.y = y;
    if (pointer.fresh || !pointer.inside) {
      pointer.sx = x;
      pointer.sy = y;
      pointer.fresh = false;
    }
  }

  window.addEventListener(
    'pointermove',
    function (event) {
      if (!visible || document.hidden) return;
      locate(event);
      if (pointer.inside || trail.length) wake();
    },
    { passive: true }
  );

  window.addEventListener(
    'pointerdown',
    function (event) {
      if (!visible || document.hidden) return;
      locate(event);
      if (!pointer.inside || !settings.clickSwirl || reduce) return;
      spins.unshift({
        x: (pointer.x - 0.5) * (view.width / view.height),
        y: pointer.y - 0.5,
        age: 0,
        direction: pointer.vx < 0 ? 1 : -1
      });
      if (spins.length > MAX_TWIRLS) spins.pop();
      wake();
    },
    { passive: true }
  );

  document.documentElement.addEventListener('pointerleave', function () {
    pointer.inside = false;
  });

  document.addEventListener('visibilitychange', function () {
    last = 0;
    wake();
  });

  if (typeof ResizeObserver !== 'undefined') {
    var ro = new ResizeObserver(resize);
    ro.observe(container);
  }
  window.addEventListener('resize', resize);

  if (typeof IntersectionObserver !== 'undefined') {
    var io = new IntersectionObserver(
      function (entries) {
        visible = entries.some(function (entry) { return entry.isIntersecting; });
        if (!visible) pointer.inside = false;
        if (visible) {
          last = 0;
          wake();
        }
      },
      { threshold: 0.01 }
    );
    io.observe(section);
  } else {
    visible = true;
  }

  resize();
})();

// 11. Page 5 Contact — 联系信息点击一键复制 + 触屏端单字点亮回弹
(function initContactInteractions() {
  var rows = document.querySelectorAll('.contact-card__row[data-copy]');
  rows.forEach(function (btn) {
    var timer = 0;
    btn.addEventListener('click', function () {
      var text = btn.getAttribute('data-copy');
      if (!text) return;
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text).catch(function () {});
      }
      btn.classList.add('is-copied');
      clearTimeout(timer);
      timer = setTimeout(function () {
        btn.classList.remove('is-copied');
      }, 1600);
    });
  });

  var chars = document.querySelectorAll('#contact .c-char');
  chars.forEach(function (ch) {
    var tapTimer = 0;
    ch.addEventListener(
      'pointerdown',
      function (e) {
        if (e.pointerType === 'mouse') return;
        ch.classList.add('is-lit');
        clearTimeout(tapTimer);
        tapTimer = setTimeout(function () {
          ch.classList.remove('is-lit');
        }, 480);
      },
      { passive: true }
    );
  });
})();

// 12. Page 3 全屏扇形画廊弹窗 — 点击第三屏右侧卡片全屏展开 3:4 五联拱形滑块（支持连续多页拖拽 + 甩动惯性 + 键盘/滚轮/左右按钮 + 点击中卡放大）
(function initCatalogDisplay() {
  var trigger = document.getElementById('catalogTrigger');
  var modal = document.getElementById('catalogModal');
  var fan = document.getElementById('catalogFan');
  var prevBtn = document.getElementById('catalogPrev');
  var nextBtn = document.getElementById('catalogNext');
  var countEl = document.getElementById('catalogModalCount');
  if (!trigger || !modal || !fan) return;

  var items = Array.prototype.slice.call(fan.querySelectorAll('.catalog-fan__item'));
  var total = items.length;
  if (!total) return;

  var lightbox = document.getElementById('lightbox');
  var reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 连续浮点位置（默认以第 1 张“FT-095H 手部按摩器”居中）
  var pos = 0;
  var targetPos = pos;
  var vel = 0;

  var modalOpen = false;
  var closeTimer = 0;
  var rafId = 0;
  var lastTime = 0;
  var cachedScale = 1;
  var lastCounterIdx = -1;

  // 连续拖拽状态
  var dragPointerId = null;
  var dragStartX = 0;
  var dragStartPos = 0;
  var dragLastX = 0;
  var dragLastTime = 0;
  var dragVel = 0;
  var dragMoved = 0;
  var suppressClickUntil = 0;

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function readScale() {
    var baseW = items[0] ? items[0].offsetWidth : 0;
    if (baseW > 0) {
      cachedScale = baseW / 324;
    } else {
      cachedScale = Math.min(window.innerWidth / 1440, window.innerHeight / 900);
    }
  }

  function wrapDiff(diff) {
    var half = total * 0.5;
    while (diff > half) diff -= total;
    while (diff < -half) diff += total;
    return diff;
  }

  function smoothstep(edge0, edge1, x) {
    var t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  function render() {
    var s = cachedScale;
    var wrappedPos = ((pos % total) + total) % total;
    var nearestIndex = ((Math.round(pos) % total) + total) % total;

    if (countEl && nearestIndex !== lastCounterIdx) {
      lastCounterIdx = nearestIndex;
      countEl.textContent = pad2(nearestIndex + 1) + ' / ' + pad2(total);
    }

    for (var i = 0; i < total; i++) {
      var diff = wrapDiff(i - wrappedPos);
      var abs = Math.abs(diff);
      var el = items[i];

      if (abs >= 2.48) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        el.style.zIndex = '1';
        el.style.transform = 'translate3d(0px, ' + (110 * s).toFixed(1) + 'px, 0) scale(0.42)';
        el.setAttribute('data-active', 'false');
        el.setAttribute('data-slot', 'hidden');
        el.setAttribute('aria-current', 'false');
        el.tabIndex = -1;
        continue;
      }

      // 全屏 3:4 拱形轨道函数（diff = 0 -> 0, ±1 -> ±248px, ±2 -> ±422px，1440×900 下左右留足呼吸感）
      var sign = diff < 0 ? -1 : 1;
      var x = sign * (285 * abs - 37 * abs * abs) * s;
      var y = (-14 + 24 * abs + 8 * abs * abs) * s;
      var rot = diff * 9;
      var sc = Math.max(0.44, 1 - 0.14 * abs - 0.0175 * abs * abs);
      var op = abs <= 1.88 ? 1 : 1 - smoothstep(1.88, 2.46, abs);
      var bright = Math.max(0.62, 1.02 - 0.175 * Math.min(2, abs));
      var borderA = Math.max(0.28, 0.9 - 0.28 * Math.min(2.2, abs));
      var z = Math.round(50 - abs * 14);

      var isCenter = i === nearestIndex && abs < 0.42;
      var slotStr = abs < 2.25 ? String(Math.round(diff)) : 'hidden';

      el.style.transform =
        'translate3d(' + x.toFixed(2) + 'px, ' + y.toFixed(2) + 'px, 0) ' +
        'rotate(' + rot.toFixed(2) + 'deg) ' +
        'scale(' + sc.toFixed(4) + ')';
      el.style.opacity = op.toFixed(3);
      el.style.zIndex = String(z);
      el.style.pointerEvents = op > 0.25 ? 'auto' : 'none';
      el.style.filter = bright >= 0.995 ? 'brightness(1.02) contrast(1.03)' : 'brightness(' + bright.toFixed(3) + ')';
      el.style.setProperty('--fan-border-a', borderA.toFixed(3));
      el.setAttribute('data-active', isCenter ? 'true' : 'false');
      el.setAttribute('data-slot', slotStr);
      el.setAttribute('aria-current', isCenter ? 'true' : 'false');
      el.tabIndex = op > 0.4 ? 0 : -1;
    }
  }

  function startLoop() {
    if (rafId || !modalOpen) return;
    lastTime = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  function tick(now) {
    rafId = 0;
    if (!modalOpen) return;
    var dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (dragPointerId !== null) {
      render();
      rafId = requestAnimationFrame(tick);
      return;
    }

    if (reducedMotion) {
      pos = targetPos;
      vel = 0;
      render();
      return;
    }

    var stiffness = 76;
    var damping = 14.2;
    var force = (targetPos - pos) * stiffness;
    vel += (force - vel * damping) * dt;
    pos += vel * dt;

    if (Math.abs(targetPos - pos) < 0.0008 && Math.abs(vel) < 0.004) {
      pos = targetPos;
      vel = 0;
      render();
      return;
    }

    render();
    rafId = requestAnimationFrame(tick);
  }

  function stepBy(delta) {
    targetPos = Math.round(targetPos) + delta;
    startLoop();
  }

  function openModal() {
    if (modalOpen) return;
    clearTimeout(closeTimer);
    modalOpen = true;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';

    // 首帧立即按真实全屏尺寸排版，确保弹出即精准落位
    readScale();
    render();
    requestAnimationFrame(function () {
      readScale();
      render();
      modal.classList.add('is-open');
    });
  }

  function closeModal() {
    if (!modalOpen) return;
    modalOpen = false;
    dragPointerId = null;
    fan.classList.remove('is-dragging');
    modal.classList.remove('is-open');
    document.body.style.overflow = '';
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    clearTimeout(closeTimer);
    closeTimer = setTimeout(function () {
      if (!modalOpen) modal.hidden = true;
    }, reducedMotion ? 0 : 340);
  }

  // 第三屏右侧卡片触发全屏弹层
  trigger.addEventListener('click', openModal);
  trigger.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openModal();
    }
  });

  // 关闭按钮与背景点击关闭
  modal.addEventListener('click', function (e) {
    if (e.target && e.target.closest && e.target.closest('[data-catalog-close]')) {
      closeModal();
    }
  });

  // 左右切换按钮
  if (prevBtn) {
    prevBtn.addEventListener('click', function () {
      stepBy(-1);
    });
  }
  if (nextBtn) {
    nextBtn.addEventListener('click', function () {
      stepBy(1);
    });
  }

  // 点击侧卡平滑旋转居中，点击居中卡打开单品 PC/手机端全案预览（未上传套图的占位卡则打开大图预览）
  items.forEach(function (item, idx) {
    item.addEventListener('click', function () {
      if (!modalOpen || performance.now() < suppressClickUntil) return;
      var wrappedPos = ((pos % total) + total) % total;
      var diff = wrapDiff(idx - wrappedPos);
      if (Math.abs(diff) < 0.35) {
        var caseId = item.getAttribute('data-case');
        if (caseId && typeof window.__openAmazonCase === 'function' && window.__openAmazonCase(caseId)) {
          return;
        }
        if (typeof window.__openPortfolioLightbox === 'function') {
          window.__openPortfolioLightbox(item);
        }
      } else {
        targetPos = Math.round(pos + diff);
        startLoop();
      }
    });
  });

  // 连续多页拖拽 + 甩动惯性滑行（单次拖拽或快甩可连跨 2~6+ 张作品）
  fan.addEventListener('pointerdown', function (e) {
    if (!modalOpen) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    readScale();
    dragPointerId = e.pointerId;
    dragStartX = e.clientX;
    dragLastX = e.clientX;
    dragLastTime = performance.now();
    dragStartPos = pos;
    dragVel = 0;
    vel = 0;
    dragMoved = 0;
    fan.classList.add('is-dragging');
    startLoop();
  });

  window.addEventListener('pointermove', function (e) {
    if (!modalOpen || dragPointerId === null || e.pointerId !== dragPointerId) return;
    var now = performance.now();
    var stepPx = Math.max(92, 168 * cachedScale);
    var totalDx = e.clientX - dragStartX;
    var stepDx = e.clientX - dragLastX;
    var dt = Math.max(0.008, Math.min(0.06, (now - dragLastTime) / 1000));

    dragMoved = Math.max(dragMoved, Math.abs(totalDx));
    pos = dragStartPos - totalDx / stepPx;
    targetPos = pos;

    var instVel = (-stepDx / stepPx) / dt;
    dragVel = dragVel * 0.62 + instVel * 0.38;

    dragLastX = e.clientX;
    dragLastTime = now;
  });

  function endDrag(e) {
    if (dragPointerId === null || (e && e.pointerId !== dragPointerId)) return;
    var now = performance.now();
    var stale = now - dragLastTime > 95;
    dragPointerId = null;
    fan.classList.remove('is-dragging');

    if (dragMoved >= 8) {
      suppressClickUntil = now + 260;
      var releaseVel = stale ? 0 : Math.max(-18, Math.min(18, dragVel));
      var coastCards = Math.max(-total * 1.5, Math.min(total * 1.5, releaseVel * 0.36));
      targetPos = Math.round(pos + coastCards);
      vel = releaseVel * 0.65;
      startLoop();
    } else {
      targetPos = Math.round(pos);
      startLoop();
    }
  }

  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  // 横向滚轮 / 触控板双指滑动连续翻多页
  var wheelSnapTimer = 0;
  fan.addEventListener(
    'wheel',
    function (e) {
      if (!modalOpen) return;
      var delta = Math.abs(e.deltaX) >= Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 3) return;
      e.preventDefault();
      readScale();
      var stepPx = Math.max(100, 185 * cachedScale);
      pos += delta / stepPx;
      targetPos = pos;
      vel = 0;
      render();
      clearTimeout(wheelSnapTimer);
      wheelSnapTimer = setTimeout(function () {
        targetPos = Math.round(pos);
        startLoop();
      }, 110);
    },
    { passive: false }
  );

  // 键盘 ESC 关闭（LightBox 与单品套图弹层优先拦截）+ 左右方向键切卡
  document.addEventListener('keydown', function (e) {
    if (!modalOpen) return;
    var caseModalEl = document.getElementById('caseModal');
    if ((lightbox && !lightbox.hidden) || (caseModalEl && !caseModalEl.hidden)) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeModal();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepBy(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepBy(1);
    }
  });

  window.addEventListener('resize', function () {
    if (!modalOpen) return;
    readScale();
    render();
  });
})();

// 13. 亚马逊单品套图全屏交互预览（支持 电脑端 PC 实景 / 手机端真机预览 一键切换 + 高级 A+ 多图轮播模块）
(function initAmazonCasePreview() {
  var modal = document.getElementById('caseModal');
  if (!modal) return;

  var lightbox = document.getElementById('lightbox');
  var titleEl = document.getElementById('caseTitle');
  var subtitleEl = document.getElementById('caseSubtitle');
  var urlEl = document.getElementById('caseBrowserUrl');
  var mbSearchEl = document.getElementById('caseMbSearchText');

  var desktopView = document.getElementById('caseDesktopView');
  var mobileView = document.getElementById('caseMobileView');
  var overviewView = document.getElementById('caseOverviewView');
  var overviewBoard = document.getElementById('caseOverviewBoard');
  var phoneScreen = document.getElementById('casePhoneScreen');

  var pcThumbsEl = document.getElementById('casePcThumbs');
  var pcMainImg = document.getElementById('casePcMainImg');
  var pcZoomBtn = document.getElementById('casePcZoom');
  var pcPrevBtn = document.getElementById('casePcPrev');
  var pcNextBtn = document.getElementById('casePcNext');
  var pcImgLabel = document.getElementById('casePcImgLabel');
  var pcCounter = document.getElementById('casePcCounter');
  var pcInfoEl = document.getElementById('casePcInfo');
  var pcAplusStack = document.getElementById('casePcAplusStack');

  var mbGalleryEl = document.getElementById('caseMbGallery');
  var mbTrackEl = document.getElementById('caseMbListingTrack');
  var mbPrevBtn = document.getElementById('caseMbListingPrev');
  var mbNextBtn = document.getElementById('caseMbListingNext');
  var mbCounterEl = document.getElementById('caseMbListingCounter');
  var mbDotsEl = document.getElementById('caseMbListingDots');
  var mbProductEl = document.getElementById('caseMbProductInfo');
  var mbAplusStack = document.getElementById('caseMbAplusStack');
  var mbAsideEl = document.getElementById('caseMobileAside');

  var deviceBtns = Array.prototype.slice.call(modal.querySelectorAll('.case-device-btn[data-device]'));
  var jumpBtns = Array.prototype.slice.call(modal.querySelectorAll('.case-jump-btn[data-jump]'));
  var reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // [可扩展数据结构] 后续 4 套（全腿/半腿/小腿/膝盖）只需在此追加配置即可自动拥有完整的电脑端 + 手机端实景预览
  var AMAZON_CASES = {
    'ft-095h': {
      id: 'ft-095h',
      model: 'FT-095H',
      name: 'FT-095H 手部按摩器',
      subtitle: '亚马逊 Listing 主副图 + 电脑端/手机端高级 A+ 全套视觉',
      brand: 'FIT KING',
      url: 'amazon.com/dp/FT-095H-Hand-Massager',
      searchHint: 'Search FIT KING Hand Massager',
      amzTitle: 'FIT KING FT-095H Cordless Hand Massager with Heat & Air Compression — Upgraded Finger Wrapped Design',
      rating: '4.8',
      reviews: '1,286 ratings',
      chips: ['Finger Wrapped', '3 Modes · 3 Levels', '2 Heat Levels', '3000mAh Cordless'],
      bullets: [
        '升级指部全包裹气压按摩（Finger Wrapped Design），覆盖指关节、掌心、手背与手腕。',
        '3 种按摩模式 × 3 档力度 × 2 档舒缓热敷，触控 LCD 面板直觉操控。',
        '内置 3000mAh 大容量无线锂电，支持适配器 / 笔记本 / 充电宝多场景便携充电。',
        '黑金礼盒视觉全案：统一奢感暗黑机身材质渲染与暖杏居家情绪色调，提升点击与转化。'
      ],
      mobileNote: '针对亚马逊移动端小屏浏览习惯，将全部 7 屏高级 A+ 重新排版为 4:3 移动端专版（1200×900 采样），放大核心标题字号与产品主体占比，保留 4 组交互轮播模块。',
      listing: [
        { src: './assets/cases/ft-095h/listing-main-1.jpg', label: '主图 1 · 佩戴礼盒白底主图' },
        { src: './assets/cases/ft-095h/listing-main-2.jpg', label: '主图 2 · 机身立姿礼盒主图' },
        { src: './assets/cases/ft-095h/listing-1.jpg', label: '卖点图 1 · 指部包裹与热敷主视觉' },
        { src: './assets/cases/ft-095h/listing-2.jpg', label: '卖点图 2 · 核心结构与功能解析' },
        { src: './assets/cases/ft-095h/listing-3.jpg', label: '卖点图 3 · 模式力度与热敷卖点' },
        { src: './assets/cases/ft-095h/listing-4.jpg', label: '卖点图 4 · 便携续航与细节展示' },
        { src: './assets/cases/ft-095h/listing-5.jpg', label: '卖点图 5 · 居家使用场景氛围' },
        { src: './assets/cases/ft-095h/listing-6.jpg', label: '卖点图 6 · 适用人群与痛点共鸣' },
        { src: './assets/cases/ft-095h/listing-7.jpg', label: '卖点图 7 · 礼盒包装与送礼场景' }
      ],
      aplusModules: [
        {
          id: 'mod-1',
          label: '模块 1 · 核心亮点首屏',
          desktop: ['./assets/cases/ft-095h/pc-1.jpg'],
          mobile: ['./assets/cases/ft-095h/mb-1.jpg']
        },
        {
          id: 'mod-2',
          label: '模块 2 · 气压包裹技术',
          desktop: ['./assets/cases/ft-095h/pc-2.jpg'],
          mobile: ['./assets/cases/ft-095h/mb-2.jpg']
        },
        {
          id: 'mod-3',
          label: '模块 3 · 温感热敷与模式',
          desktop: ['./assets/cases/ft-095h/pc-3.jpg'],
          mobile: ['./assets/cases/ft-095h/mb-3.jpg']
        },
        {
          id: 'mod-4',
          label: '模块 4 · 充电与续航轮播',
          desktop: ['./assets/cases/ft-095h/pc-4-1.jpg', './assets/cases/ft-095h/pc-4-2.jpg'],
          mobile: ['./assets/cases/ft-095h/mb-4-1.jpg', './assets/cases/ft-095h/mb-4-2.jpg']
        },
        {
          id: 'mod-5',
          label: '模块 5 · 人性化细节轮播',
          desktop: ['./assets/cases/ft-095h/pc-5-1.jpg', './assets/cases/ft-095h/pc-5-2.jpg'],
          mobile: ['./assets/cases/ft-095h/mb-5-1.jpg', './assets/cases/ft-095h/mb-5-2.jpg']
        },
        {
          id: 'mod-6',
          label: '模块 6 · 多场景体验轮播',
          desktop: ['./assets/cases/ft-095h/pc-6-1.jpg', './assets/cases/ft-095h/pc-6-2.jpg', './assets/cases/ft-095h/pc-6-3.jpg'],
          mobile: ['./assets/cases/ft-095h/mb-6-1.jpg', './assets/cases/ft-095h/mb-6-2.jpg', './assets/cases/ft-095h/mb-6-3.jpg']
        },
        {
          id: 'mod-7',
          label: '模块 7 · 礼盒与配件轮播',
          desktop: ['./assets/cases/ft-095h/pc-7-1.jpg', './assets/cases/ft-095h/pc-7-2.jpg'],
          mobile: ['./assets/cases/ft-095h/mb-7-1.jpg', './assets/cases/ft-095h/mb-7-2.jpg']
        }
      ]
    },
    'ft-082a': {
      id: 'ft-082a',
      model: 'FT-082A',
      name: 'FT-082A 全腿部按摩器',
      subtitle: '亚马逊 Listing 主副图 + 电脑端/手机端高级 A+ 全套视觉',
      brand: 'FIT KING',
      url: 'amazon.com/dp/FT-082A-Full-Leg-Recovery-System',
      searchHint: 'Search FIT KING Full Leg Massager',
      amzTitle: 'FIT KING FT-082A Air Compression Recovery System — Full-Leg Coverage Boots with 8 Pressure Levels & Mini Controller',
      rating: '4.7',
      reviews: '2,410 ratings',
      chips: ['Full-Leg Coverage', '30% Faster Compression', '3 Modes · 8 Levels', 'Mini Controller'],
      bullets: [
        '全腿包裹式气压恢复靴（足部 / 小腿 / 膝盖 / 大腿四腔联动循环加压），充放气提速 30%。',
        '3 种专业恢复模式 × 8 档精准气压强度，搭配掌心大小便携数显遥控器，居家运动后快速舒缓。',
        '全套视觉围绕冷峻暗调运动康复基因打造，用蓝光科技指示元素强化“专业气压恢复”认知。',
        '完整交付 9 张高转化主副图 + 7 屏 PC 宽屏高级 A+（含 3 组轮播）+ 7 屏 4:3 手机端专版 A+。'
      ],
      mobileNote: '面向欧美运动恢复高频移动端访客，将 FT-082A 全部 7 屏高级 A+ 重构为 4:3 手机端专版（含模块 4、6、7 共 3 组交互轮播），强化数据图表与掌上控制器细节识别度。',
      listing: [
        { src: './assets/cases/ft-082a/listing-main.jpg', label: '主图 · 全腿恢复靴 + 控制器 + 收纳袋白底主图' },
        { src: './assets/cases/ft-082a/listing-1.jpg', label: '卖点图 1 · 全腿气压恢复系统核心主视觉' },
        { src: './assets/cases/ft-082a/listing-2.jpg', label: '卖点图 2 · 四腔梯度循环气压解析' },
        { src: './assets/cases/ft-082a/listing-3.jpg', label: '卖点图 3 · 3 模式 × 8 档气压强度详解' },
        { src: './assets/cases/ft-082a/listing-4.jpg', label: '卖点图 4 · 便携迷你控制器交互界面' },
        { src: './assets/cases/ft-082a/listing-5.jpg', label: '卖点图 5 · 运动恢复与居家放松场景' },
        { src: './assets/cases/ft-082a/listing-6.jpg', label: '卖点图 6 · 材质细节与拉链穿脱工艺' },
        { src: './assets/cases/ft-082a/listing-7.jpg', label: '卖点图 7 · 尺码适配与适用人群指引' },
        { src: './assets/cases/ft-082a/listing-8.jpg', label: '卖点图 8 · 便携收纳包与配件清单' }
      ],
      aplusModules: [
        { id: 'mod-1', label: '模块 1 · 全腿气压系统首屏', desktop: ['./assets/cases/ft-082a/pc-1.jpg'], mobile: ['./assets/cases/ft-082a/mb-1.jpg'] },
        { id: 'mod-2', label: '模块 2 · 核心气压循环结构', desktop: ['./assets/cases/ft-082a/pc-2.jpg'], mobile: ['./assets/cases/ft-082a/mb-2.jpg'] },
        { id: 'mod-3', label: '模块 3 · 专业恢复技术解析', desktop: ['./assets/cases/ft-082a/pc-3.jpg'], mobile: ['./assets/cases/ft-082a/mb-3.jpg'] },
        {
          id: 'mod-4',
          label: '模块 4 · 模式力度轮播',
          desktop: ['./assets/cases/ft-082a/pc-4-1.jpg', './assets/cases/ft-082a/pc-4-2.jpg', './assets/cases/ft-082a/pc-4-3.jpg'],
          mobile: ['./assets/cases/ft-082a/mb-4-1.jpg', './assets/cases/ft-082a/mb-4-2.jpg', './assets/cases/ft-082a/mb-4-3.jpg']
        },
        { id: 'mod-5', label: '模块 5 · 人体工学工艺细节', desktop: ['./assets/cases/ft-082a/pc-5.jpg'], mobile: ['./assets/cases/ft-082a/mb-5.jpg'] },
        {
          id: 'mod-6',
          label: '模块 6 · 多人群场景轮播',
          desktop: ['./assets/cases/ft-082a/pc-6-1.jpg', './assets/cases/ft-082a/pc-6-2.jpg', './assets/cases/ft-082a/pc-6-3.jpg'],
          mobile: ['./assets/cases/ft-082a/mb-6-1.jpg', './assets/cases/ft-082a/mb-6-2.jpg', './assets/cases/ft-082a/mb-6-3.jpg']
        },
        {
          id: 'mod-7',
          label: '模块 7 · 尺码与清单轮播',
          desktop: ['./assets/cases/ft-082a/pc-7-1.jpg', './assets/cases/ft-082a/pc-7-2.jpg'],
          mobile: ['./assets/cases/ft-082a/mb-7-1.jpg', './assets/cases/ft-082a/mb-7-2.jpg']
        }
      ]
    },
    'qn-070a': {
      id: 'qn-070a',
      model: 'QN-070A',
      name: 'QN-070A 半腿部按摩器',
      subtitle: '亚马逊 Listing 主副图 + 电脑端/手机端高级 A+ 全套视觉',
      brand: 'QUINEAR',
      url: 'amazon.com/dp/QN-070A-Leg-Recovery-System',
      searchHint: 'Search QUINEAR Leg Recovery System',
      amzTitle: 'QUINEAR QN-070A Air Compression Leg Recovery System for Athletes — 360° Compression, 9 Intensity Levels, FSA/HSA Eligible',
      rating: '4.8',
      reviews: '1,890 ratings',
      chips: ['360° Compression', '9 Intensity Levels', '3 Modes · 3 Timers', 'FSA / HSA'],
      bullets: [
        '专为运动人群打造的半腿气压恢复靴，支持 360° 立体气囊包裹与智能气压传感，充放气更高效。',
        '9 档宽域力度调节 × 3 种按摩模式 × 3 档定时（20/25/30 mins），LCD 大屏清晰直读。',
        '视觉体系采用高明度运动空间白灰底搭配 QUINEAR 活力品牌橙，凸显 FSA/HSA 专业认证信任感。',
        '全案包含 2 版主图测试方案 + 7 张方图卖点页 + 6 屏 PC/手机端高级 A+（含 2 组 3 屏交互轮播）。'
      ],
      mobileNote: 'QN-070A 手机端专版完整保留 6 屏 4:3 视觉流与模块 3、5 两组三屏轮播，突出活力品牌橙图标矩阵与清晰的参数对比排版，适配移动端快速决策浏览。',
      listing: [
        { src: './assets/cases/qn-070a/listing-main-1.jpg', label: '主图 1 · 半腿恢复靴 + 控制器 + 收纳袋主图' },
        { src: './assets/cases/qn-070a/listing-main-2.jpg', label: '主图 2 · 含黑金彩盒立体主图方案' },
        { src: './assets/cases/qn-070a/listing-1.jpg', label: '卖点图 1 · 运动员恢复系统核心主视觉' },
        { src: './assets/cases/qn-070a/listing-2.jpg', label: '卖点图 2 · 360° 气压循环与传感技术' },
        { src: './assets/cases/qn-070a/listing-3.jpg', label: '卖点图 3 · 9 档力度与 3 种模式详解' },
        { src: './assets/cases/qn-070a/listing-4.jpg', label: '卖点图 4 · LCD 控制器与智能定时交互' },
        { src: './assets/cases/qn-070a/listing-5.jpg', label: '卖点图 5 · 专业健身与耐力跑恢复场景' },
        { src: './assets/cases/qn-070a/listing-6.jpg', label: '卖点图 6 · 细节材质与人体工学尺码' },
        { src: './assets/cases/qn-070a/listing-7.jpg', label: '卖点图 7 · 便携收纳与完整配件清单' }
      ],
      aplusModules: [
        { id: 'mod-1', label: '模块 1 · 运动员恢复系统首屏', desktop: ['./assets/cases/qn-070a/pc-1.jpg'], mobile: ['./assets/cases/qn-070a/mb-1.jpg'] },
        { id: 'mod-2', label: '模块 2 · 核心气压技术亮点', desktop: ['./assets/cases/qn-070a/pc-2.jpg'], mobile: ['./assets/cases/qn-070a/mb-2.jpg'] },
        {
          id: 'mod-3',
          label: '模块 3 · 模式与档位轮播',
          desktop: ['./assets/cases/qn-070a/pc-3-1.jpg', './assets/cases/qn-070a/pc-3-2.jpg', './assets/cases/qn-070a/pc-3-3.jpg'],
          mobile: ['./assets/cases/qn-070a/mb-3-1.jpg', './assets/cases/qn-070a/mb-3-2.jpg', './assets/cases/qn-070a/mb-3-3.jpg']
        },
        { id: 'mod-4', label: '模块 4 · 细节与操控解析', desktop: ['./assets/cases/qn-070a/pc-4.jpg'], mobile: ['./assets/cases/qn-070a/mb-4.jpg'] },
        {
          id: 'mod-5',
          label: '模块 5 · 多场景恢复轮播',
          desktop: ['./assets/cases/qn-070a/pc-5-1.jpg', './assets/cases/qn-070a/pc-5-2.jpg', './assets/cases/qn-070a/pc-5-3.jpg'],
          mobile: ['./assets/cases/qn-070a/mb-5-1.jpg', './assets/cases/qn-070a/mb-5-2.jpg', './assets/cases/qn-070a/mb-5-3.jpg']
        },
        { id: 'mod-6', label: '模块 6 · 品牌对比与规格参数', desktop: ['./assets/cases/qn-070a/pc-6.jpg'], mobile: ['./assets/cases/qn-070a/mb-6.jpg'] }
      ]
    },
    'qn-017a': {
      id: 'qn-017a',
      model: 'QN-017A',
      name: 'QN-017A 小腿按摩器',
      subtitle: '亚马逊 Listing 主副图 + 电脑端/手机端高级 A+ 全套视觉',
      brand: 'QUINEAR',
      url: 'amazon.com/dp/QN-017A-4-in-1-Calf-Massager',
      searchHint: 'Search QUINEAR Calf Massager with Heat',
      amzTitle: 'QUINEAR QN-017A 4-in-1 Calf Massager with Heat — Air Compression Wrap for Calf, Thigh, Arm & Foot Relaxation',
      rating: '4.7',
      reviews: '3,120 ratings',
      chips: ['4-in-1 Multi-Zone', 'Soothing Heat', 'Air Compression', 'Adjustable Wrap'],
      bullets: [
        '4-in-1 多部位一机多用设计（小腿 / 大腿 / 手臂 / 足部），魔术贴自由调节围度，全家共享。',
        '暖感热敷 + 律动气压揉捏双重舒缓，通过热感红光视觉特效直观传达深度温热渗透体验。',
        '全套采用暖琥珀居家光影色调，营造阅读、追剧、办公后的松弛治愈感，兼顾温度与转化率。',
        '完整涵盖 1 张高精白底主图 + 8 张 4:5 竖版卖点页 + 6 屏 PC/手机端高级 A+（含 2 组交互轮播）。'
      ],
      mobileNote: 'QN-017A 手机端专版完整重排全部 6 屏 4:3 内容，重点突出“4-in-1 多部位穿戴示意”与热敷红光细节，配合模块 3、4 两组交互轮播，手机屏上信息清晰聚焦。',
      listing: [
        { src: './assets/cases/qn-017a/listing-main.jpg', label: '主图 · 4-in-1 小腿热敷按摩器白底主图' },
        { src: './assets/cases/qn-017a/listing-1.jpg', label: '卖点图 1 · 4-in-1 小腿热敷主视觉场景' },
        { src: './assets/cases/qn-017a/listing-2.jpg', label: '卖点图 2 · 气囊分布与热敷渗透结构' },
        { src: './assets/cases/qn-017a/listing-3.jpg', label: '卖点图 3 · 多模式与热敷档位调控' },
        { src: './assets/cases/qn-017a/listing-4.jpg', label: '卖点图 4 · 手臂 / 大腿 / 小腿 / 足部穿戴演示' },
        { src: './assets/cases/qn-017a/listing-5.jpg', label: '卖点图 5 · 居家舒适使用氛围' },
        { src: './assets/cases/qn-017a/listing-6.jpg', label: '卖点图 6 · 亲肤透气面料与魔术贴细节' },
        { src: './assets/cases/qn-017a/listing-7.jpg', label: '卖点图 7 · 围度适配与尺码指南' },
        { src: './assets/cases/qn-017a/listing-8.jpg', label: '卖点图 8 · 贴心送礼与包装清单' }
      ],
      aplusModules: [
        { id: 'mod-1', label: '模块 1 · 4-in-1 热敷小腿首屏', desktop: ['./assets/cases/qn-017a/pc-1.jpg'], mobile: ['./assets/cases/qn-017a/mb-1.jpg'] },
        { id: 'mod-2', label: '模块 2 · 热敷与气压核心亮点', desktop: ['./assets/cases/qn-017a/pc-2.jpg'], mobile: ['./assets/cases/qn-017a/mb-2.jpg'] },
        {
          id: 'mod-3',
          label: '模块 3 · 多部位体验轮播',
          desktop: ['./assets/cases/qn-017a/pc-3-1.jpg', './assets/cases/qn-017a/pc-3-2.jpg', './assets/cases/qn-017a/pc-3-3.jpg'],
          mobile: ['./assets/cases/qn-017a/mb-3-1.jpg', './assets/cases/qn-017a/mb-3-2.jpg', './assets/cases/qn-017a/mb-3-3.jpg']
        },
        {
          id: 'mod-4',
          label: '模块 4 · 操控与场景轮播',
          desktop: ['./assets/cases/qn-017a/pc-4-1.jpg', './assets/cases/qn-017a/pc-4-2.jpg'],
          mobile: ['./assets/cases/qn-017a/mb-4-1.jpg', './assets/cases/qn-017a/mb-4-2.jpg']
        },
        { id: 'mod-5', label: '模块 5 · 细节工艺与适配尺寸', desktop: ['./assets/cases/qn-017a/pc-5.jpg'], mobile: ['./assets/cases/qn-017a/mb-5.jpg'] },
        { id: 'mod-6', label: '模块 6 · 送礼场景与配件总览', desktop: ['./assets/cases/qn-017a/pc-6.jpg'], mobile: ['./assets/cases/qn-017a/mb-6.jpg'] }
      ]
    },
    'qn-150k': {
      id: 'qn-150k',
      model: 'QN-150K',
      name: 'QN-150K 膝盖按摩器（双腿款）',
      subtitle: '亚马逊 Listing 主副图 + 电脑端/手机端高级 A+ 全套视觉',
      brand: 'QUINEAR',
      url: 'amazon.com/dp/QN-150K-Cordless-Knee-Massager',
      searchHint: 'Search QUINEAR Cordless Knee Massager',
      amzTitle: 'QUINEAR QN-150K Cordless Knee Massager with Heat (Pair) — Air Compression, 3 Modes, 3 Heat Levels & 3000mAh Battery',
      rating: '4.8',
      reviews: '1,645 ratings',
      chips: ['Dual-Knee Pair', '3 Heat Levels', '3000mAh Cordless', '0.49 lb Portable'],
      bullets: [
        '双腿无线护膝套装设计，0.49 lb 超轻机身内置 3000mAh 锂电，约 120 分钟满电随时随地无线热敷。',
        '蜂窝热敷透视视觉 + 3 档按摩模式 × 3 档强度（绿/蓝/红三色光效）× 3 档恒温热敷，卖点一目了然。',
        '大尺寸人体工学魔术贴（上围最高 26 in / 下围 20.5 in），FSA / HSA 资质徽章强化医疗级信任。',
        '完整交付 2 版双膝主图 + 6 张卖点方图 + 7 屏 PC/手机端高级 A+（含模块 7 四屏场景交互轮播）。'
      ],
      mobileNote: '针对无线膝盖按摩器户外与居家双场景特性，QN-150K 手机端 4:3 专版保留全部 7 屏完整故事线，并在第 7 屏搭建四图交互轮播模块，提升移动端停留时长。',
      listing: [
        { src: './assets/cases/qn-150k/listing-main-1.jpg', label: '主图 1 · 双膝热敷透视 + 彩盒主图' },
        { src: './assets/cases/qn-150k/listing-main-2.jpg', label: '主图 2 · 双膝蜂窝热敷透视特写主图' },
        { src: './assets/cases/qn-150k/listing-1.jpg', label: '卖点图 1 · 围度尺码与人体工学适配' },
        { src: './assets/cases/qn-150k/listing-2.jpg', label: '卖点图 2 · 3 种按摩模式热敷视觉演示' },
        { src: './assets/cases/qn-150k/listing-3.jpg', label: '卖点图 3 · 3000mAh 无线轻量化与便携收纳' },
        { src: './assets/cases/qn-150k/listing-4.jpg', label: '卖点图 4 · 3 档力度三色灯效触控面板' },
        { src: './assets/cases/qn-150k/listing-5.jpg', label: '卖点图 5 · 气压包裹与热敷深度舒缓' },
        { src: './assets/cases/qn-150k/listing-6.jpg', label: '卖点图 6 · 多人群送礼与全套清单' }
      ],
      aplusModules: [
        { id: 'mod-1', label: '模块 1 · 无线热敷护膝首屏', desktop: ['./assets/cases/qn-150k/pc-1.jpg'], mobile: ['./assets/cases/qn-150k/mb-1.jpg'] },
        { id: 'mod-2', label: '模块 2 · 核心热敷与气压结构', desktop: ['./assets/cases/qn-150k/pc-2.jpg'], mobile: ['./assets/cases/qn-150k/mb-2.jpg'] },
        { id: 'mod-3', label: '模块 3 · 3 档模式与温控详解', desktop: ['./assets/cases/qn-150k/pc-3.jpg'], mobile: ['./assets/cases/qn-150k/mb-3.jpg'] },
        { id: 'mod-4', label: '模块 4 · 无线续航与轻便穿戴', desktop: ['./assets/cases/qn-150k/pc-4.jpg'], mobile: ['./assets/cases/qn-150k/mb-4.jpg'] },
        { id: 'mod-5', label: '模块 5 · 人性化操控与材质细节', desktop: ['./assets/cases/qn-150k/pc-5.jpg'], mobile: ['./assets/cases/qn-150k/mb-5.jpg'] },
        { id: 'mod-6', label: '模块 6 · 双膝适配与贴合设计', desktop: ['./assets/cases/qn-150k/pc-6.jpg'], mobile: ['./assets/cases/qn-150k/mb-6.jpg'] },
        {
          id: 'mod-7',
          label: '模块 7 · 多场景四屏轮播',
          desktop: ['./assets/cases/qn-150k/pc-7-1.jpg', './assets/cases/qn-150k/pc-7-2.jpg', './assets/cases/qn-150k/pc-7-3.jpg', './assets/cases/qn-150k/pc-7-4.jpg'],
          mobile: ['./assets/cases/qn-150k/mb-7-1.jpg', './assets/cases/qn-150k/mb-7-2.jpg', './assets/cases/qn-150k/mb-7-3.jpg', './assets/cases/qn-150k/mb-7-4.jpg']
        }
      ]
    }
  };

  var currentCase = null;
  var currentView = 'desktop';
  var pcListingIdx = 0;
  var mbListingIdx = 0;
  var isOpen = false;
  var closeTimer = 0;

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function openZoom(src, tag, title) {
    if (typeof window.__openPortfolioLightbox !== 'function') return;
    var proxy = document.createElement('div');
    proxy.setAttribute('data-src', src);
    proxy.setAttribute('data-tag', tag || '');
    proxy.setAttribute('data-title', title || '');
    window.__openPortfolioLightbox(proxy);
  }

  function setDevice(view) {
    currentView = view === 'mobile' || view === 'overview' ? view : 'desktop';
    modal.setAttribute('data-view', currentView);
    deviceBtns.forEach(function (btn) {
      var active = btn.getAttribute('data-device') === currentView;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  function updatePcListing(idx) {
    if (!currentCase) return;
    var list = currentCase.listing;
    pcListingIdx = ((idx % list.length) + list.length) % list.length;
    var item = list[pcListingIdx];
    pcMainImg.src = withCaseVer(item.src);
    pcMainImg.alt = currentCase.name + ' - ' + item.label;
    pcImgLabel.textContent = item.label;
    pcCounter.textContent = pad2(pcListingIdx + 1) + ' / ' + pad2(list.length);

    var thumbs = pcThumbsEl.querySelectorAll('.amz-pc-thumb');
    thumbs.forEach(function (t, i) {
      t.classList.toggle('is-active', i === pcListingIdx);
      t.setAttribute('aria-selected', i === pcListingIdx ? 'true' : 'false');
    });
  }

  function updateMbListing(idx) {
    if (!currentCase) return;
    var list = currentCase.listing;
    mbListingIdx = ((idx % list.length) + list.length) % list.length;
    mbTrackEl.style.transform = 'translate3d(' + (-mbListingIdx * 100) + '%, 0, 0)';
    mbCounterEl.textContent = (mbListingIdx + 1) + ' / ' + list.length;
    var dots = mbDotsEl.querySelectorAll('.amz-mb-dot');
    dots.forEach(function (d, i) {
      d.classList.toggle('is-active', i === mbListingIdx);
    });
  }

  function withCaseVer(src) {
    return src && src.indexOf('?') === -1 ? src + '?v=hq94' : src;
  }

  function buildAplusModule(mod, slides, prefix, caseName) {
    var wrap = document.createElement('div');
    wrap.className = 'amz-aplus-mod';
    wrap.setAttribute('data-mod-id', prefix + '-' + mod.id);

    if (slides.length === 1) {
      var vSrc = withCaseVer(slides[0]);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'amz-aplus-single';
      btn.setAttribute('aria-label', mod.label + ' — 点击查看大图');
      var img = document.createElement('img');
      img.src = vSrc;
      img.alt = caseName + ' ' + mod.label;
      img.loading = 'lazy';
      img.decoding = 'async';
      btn.appendChild(img);
      btn.addEventListener('click', function () {
        openZoom(vSrc, caseName, mod.label);
      });
      wrap.appendChild(btn);
      return wrap;
    }

    // 多图交互轮播模块（还原亚马逊高级 A+ 轮播卡片）
    var carousel = document.createElement('div');
    carousel.className = 'amz-carousel';
    var track = document.createElement('div');
    track.className = 'amz-carousel__track';

    var slideIdx = 0;
    var dragStartX = 0;
    var dragging = false;
    var suppressZoom = false;

    slides.forEach(function (src, sIdx) {
      var vSlideSrc = withCaseVer(src);
      var sBtn = document.createElement('button');
      sBtn.type = 'button';
      sBtn.className = 'amz-carousel__slide';
      sBtn.setAttribute('aria-label', mod.label + ' (' + (sIdx + 1) + '/' + slides.length + ') — 点击查看大图');
      var sImg = document.createElement('img');
      sImg.src = vSlideSrc;
      sImg.alt = caseName + ' ' + mod.label + ' 第 ' + (sIdx + 1) + ' 屏';
      sImg.loading = 'lazy';
      sImg.decoding = 'async';
      sImg.draggable = false;
      sBtn.appendChild(sImg);
      sBtn.addEventListener('click', function () {
        if (suppressZoom) return;
        openZoom(vSlideSrc, caseName, mod.label + ' (' + (sIdx + 1) + '/' + slides.length + ')');
      });
      track.appendChild(sBtn);
    });

    var prev = document.createElement('button');
    prev.type = 'button';
    prev.className = 'amz-carousel__arrow amz-carousel__arrow--prev';
    prev.setAttribute('aria-label', '上一屏');
    prev.innerHTML = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.5 4.5L7 10L12.5 15.5"/></svg>';

    var next = document.createElement('button');
    next.type = 'button';
    next.className = 'amz-carousel__arrow amz-carousel__arrow--next';
    next.setAttribute('aria-label', '下一屏');
    next.innerHTML = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 4.5L13 10L7.5 15.5"/></svg>';

    var hud = document.createElement('div');
    hud.className = 'amz-carousel__hud';
    var tag = document.createElement('span');
    tag.className = 'amz-carousel__tag';
    var dotsWrap = document.createElement('div');
    dotsWrap.className = 'amz-carousel__dots';

    var dots = [];
    for (var di = 0; di < slides.length; di++) {
      (function (dIdx) {
        var dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'amz-carousel__dot' + (dIdx === 0 ? ' is-active' : '');
        dot.setAttribute('aria-label', '切换到第 ' + (dIdx + 1) + ' 屏');
        dot.addEventListener('click', function () {
          setSlide(dIdx);
        });
        dotsWrap.appendChild(dot);
        dots.push(dot);
      })(di);
    }

    hud.appendChild(tag);
    hud.appendChild(dotsWrap);

    function setSlide(nextIdx) {
      slideIdx = ((nextIdx % slides.length) + slides.length) % slides.length;
      track.style.transform = 'translate3d(' + (-slideIdx * 100) + '%, 0, 0)';
      tag.textContent = mod.label + ' · ' + (slideIdx + 1) + '/' + slides.length;
      dots.forEach(function (d, i) {
        d.classList.toggle('is-active', i === slideIdx);
      });
    }

    prev.addEventListener('click', function (e) {
      e.stopPropagation();
      setSlide(slideIdx - 1);
    });
    next.addEventListener('click', function (e) {
      e.stopPropagation();
      setSlide(slideIdx + 1);
    });

    carousel.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button.amz-carousel__arrow, button.amz-carousel__dot')) return;
      dragging = true;
      dragStartX = e.clientX;
      suppressZoom = false;
    });
    carousel.addEventListener('pointerup', function (e) {
      if (!dragging) return;
      dragging = false;
      var dx = e.clientX - dragStartX;
      if (Math.abs(dx) > 36) {
        suppressZoom = true;
        setSlide(slideIdx + (dx < 0 ? 1 : -1));
        setTimeout(function () { suppressZoom = false; }, 120);
      }
    });
    carousel.addEventListener('pointercancel', function () {
      dragging = false;
    });

    carousel.appendChild(track);
    carousel.appendChild(prev);
    carousel.appendChild(next);
    carousel.appendChild(hud);
    wrap.appendChild(carousel);
    setSlide(0);
    return wrap;
  }

  function renderCase(data) {
    currentCase = data;
    titleEl.textContent = data.name;
    subtitleEl.textContent = data.subtitle;
    urlEl.textContent = data.url;
    mbSearchEl.textContent = data.searchHint;

    var totalPcAplus = data.aplusModules.reduce(function (acc, m) { return acc + m.desktop.length; }, 0);
    var totalMbAplus = data.aplusModules.reduce(function (acc, m) { return acc + m.mobile.length; }, 0);

    // 1. 渲染电脑端 Listing 缩略图与商品说明
    pcThumbsEl.innerHTML = '';
    data.listing.forEach(function (item, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'amz-pc-thumb' + (idx === 0 ? ' is-active' : '');
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-label', item.label);
      var img = document.createElement('img');
      img.src = withCaseVer(item.src);
      img.alt = item.label;
      img.loading = 'lazy';
      img.decoding = 'async';
      btn.appendChild(img);
      btn.addEventListener('click', function () { updatePcListing(idx); });
      btn.addEventListener('mouseenter', function () { updatePcListing(idx); });
      pcThumbsEl.appendChild(btn);
    });

    pcInfoEl.innerHTML =
      '<span class="amz-pc-info__brand">Visit the ' + data.brand + ' Store</span>' +
      '<h4 class="amz-pc-info__title">' + data.amzTitle + '</h4>' +
      '<div class="amz-pc-info__rating"><span class="amz-stars">★★★★★</span><span>' + data.rating + '</span><span>(' + data.reviews + ')</span></div>' +
      '<p class="amz-pc-info__heading">设计卖点梳理 / About this item</p>' +
      '<ul class="amz-pc-info__bullets">' +
        data.bullets.map(function (b) { return '<li>' + b + '</li>'; }).join('') +
      '</ul>' +
      '<div class="amz-pc-deliverables">' +
        '<span class="amz-pc-deliverables__title">Visual Deliverables · 套图交付清单</span>' +
        '<div class="amz-pc-deliverables__grid">' +
          '<div class="amz-pc-deliverables__cell"><span class="amz-pc-deliverables__num">' + data.listing.length + 'P</span><span class="amz-pc-deliverables__lbl">Listing 主副图</span></div>' +
          '<div class="amz-pc-deliverables__cell"><span class="amz-pc-deliverables__num">' + totalPcAplus + 'P</span><span class="amz-pc-deliverables__lbl">PC 高级 A+</span></div>' +
          '<div class="amz-pc-deliverables__cell"><span class="amz-pc-deliverables__num">' + totalMbAplus + 'P</span><span class="amz-pc-deliverables__lbl">手机端 A+</span></div>' +
        '</div>' +
      '</div>';

    updatePcListing(0);

    // 2. 渲染电脑端高级 A+ 宽屏流
    pcAplusStack.innerHTML = '';
    data.aplusModules.forEach(function (mod) {
      pcAplusStack.appendChild(buildAplusModule(mod, mod.desktop, 'pc', data.name + ' · PC A+'));
    });

    // 3. 渲染手机端 Listing 滑动图集与商品信息
    mbTrackEl.innerHTML = '';
    mbDotsEl.innerHTML = '';
    data.listing.forEach(function (item, idx) {
      var slide = document.createElement('button');
      slide.type = 'button';
      slide.className = 'amz-mb-gallery__slide';
      slide.setAttribute('aria-label', item.label + ' — 点击查看大图');
      var img = document.createElement('img');
      img.src = withCaseVer(item.src);
      img.alt = data.name + ' - ' + item.label;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.draggable = false;
      slide.appendChild(img);
      slide.addEventListener('click', function () {
        if (mbSwipeMoved) return;
        openZoom(withCaseVer(item.src), data.name, item.label);
      });
      mbTrackEl.appendChild(slide);

      var dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'amz-mb-dot' + (idx === 0 ? ' is-active' : '');
      dot.setAttribute('aria-label', '切换到第 ' + (idx + 1) + ' 张');
      dot.addEventListener('click', function () { updateMbListing(idx); });
      mbDotsEl.appendChild(dot);
    });

    mbProductEl.innerHTML =
      '<span class="amz-mb-product__brand">' + data.brand + ' Official Store</span>' +
      '<h5 class="amz-mb-product__title">' + data.amzTitle + '</h5>' +
      '<div class="amz-mb-product__rating"><span class="amz-stars">★★★★★</span><span>' + data.rating + ' · ' + data.reviews + '</span></div>' +
      '<div class="amz-mb-product__chips">' +
        data.chips.map(function (c) { return '<span>' + c + '</span>'; }).join('') +
      '</div>';

    updateMbListing(0);

    // 4. 渲染手机端 A+ 4:3 专版模块流
    mbAplusStack.innerHTML = '';
    data.aplusModules.forEach(function (mod) {
      mbAplusStack.appendChild(buildAplusModule(mod, mod.mobile, 'mb', data.name + ' · 手机端 A+'));
    });

    // 5. 渲染手机端右侧配套说明与快捷定位按钮
    mbAsideEl.innerHTML =
      '<span class="case-aside__eyebrow"><span class="catalog-modal__dot"></span>MOBILE A+ SIMULATOR</span>' +
      '<h4 class="case-aside__title">' + data.name + ' · 手机端实机预览</h4>' +
      '<p class="case-aside__desc">' + data.mobileNote + '</p>' +
      '<div class="case-aside__stats">' +
        '<div class="case-aside__stat"><strong>' + data.listing.length + ' 张</strong><span>主副图可滑动浏览</span></div>' +
        '<div class="case-aside__stat"><strong>' + data.aplusModules.length + ' 屏 / ' + totalMbAplus + ' 张</strong><span>4:3 移动端专版 A+</span></div>' +
      '</div>' +
      '<div>' +
        '<div class="case-aside__nav-label">手机屏内快速定位</div>' +
        '<div class="case-aside__nav">' +
          '<button class="case-aside__jump" type="button" data-mb-target="caseMbListing">Listing 主副图</button>' +
          '<button class="case-aside__jump" type="button" data-mb-target="caseMbAplus">手机端 A+ 顶部</button>' +
          data.aplusModules
            .filter(function (m) { return m.mobile.length > 1; })
            .map(function (m) {
              return '<button class="case-aside__jump" type="button" data-mb-mod="mb-' + m.id + '">' + m.label + '</button>';
            })
            .join('') +
        '</div>' +
      '</div>' +
      '<p class="case-aside__tip">提示：在左侧手机画面内直接上下滚动，支持滑动轮播图与点击查看大图。</p>';

    mbAsideEl.querySelectorAll('.case-aside__jump').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var targetId = btn.getAttribute('data-mb-target');
        var modAttr = btn.getAttribute('data-mb-mod');
        var targetEl = targetId
          ? document.getElementById(targetId)
          : mbAplusStack.querySelector('[data-mod-id="' + modAttr + '"]');
        if (targetEl && phoneScreen) {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });

    // 6. 渲染整体预览图展板（主副图 + 全部 PC A+ 展开 + 全部手机端 A+ 展开，一屏总览全套视觉）
    if (overviewBoard) {
      var totalAll = data.listing.length + totalPcAplus + totalMbAplus;
      overviewBoard.innerHTML = '';

      var heroEl = document.createElement('div');
      heroEl.className = 'ov-hero';
      heroEl.innerHTML =
        '<div>' +
          '<span class="ov-hero__eyebrow"><span class="catalog-modal__dot"></span>OVERVIEW BOARD · 全套视觉总览</span>' +
          '<h4 class="ov-hero__title">' + data.brand + ' · ' + data.name + '</h4>' +
        '</div>' +
        '<div class="ov-hero__pills">' +
          '<span class="ov-pill"><strong>' + data.listing.length + 'P</strong>Listing 主副图</span>' +
          '<span class="ov-pill"><strong>' + totalPcAplus + 'P</strong>PC 高级 A+</span>' +
          '<span class="ov-pill"><strong>' + totalMbAplus + 'P</strong>手机端 A+</span>' +
          '<span class="ov-pill"><strong>' + totalAll + ' 张</strong>点击任意单图放大</span>' +
        '</div>';
      overviewBoard.appendChild(heroEl);

      function makeOvSection(id, num, heading, metaText, gridClass) {
        var sec = document.createElement('section');
        sec.className = 'ov-section';
        if (id) sec.id = id;
        sec.innerHTML =
          '<div class="ov-section__head">' +
            '<h5 class="ov-section__title"><span class="ov-section__num">' + num + '</span><span>' + heading + '</span></h5>' +
            '<span class="ov-section__meta">' + metaText + '</span>' +
          '</div>';
        var grid = document.createElement('div');
        grid.className = gridClass;
        sec.appendChild(grid);
        overviewBoard.appendChild(sec);
        return grid;
      }

      function makeOvTile(typeClass, src, badge, caption, zoomTag) {
        var vSrc = withCaseVer(src);
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ov-tile ' + typeClass;
        btn.setAttribute('aria-label', caption + ' — 点击查看大图');
        btn.innerHTML =
          '<div class="ov-tile__media">' +
            '<img src="' + vSrc + '" alt="' + caption + '" loading="lazy" decoding="async">' +
          '</div>' +
          '<div class="ov-tile__cap">' +
            '<span class="ov-tile__num">' + badge + '</span>' +
            '<span class="ov-tile__text">' + caption + '</span>' +
          '</div>';
        btn.addEventListener('click', function () {
          openZoom(vSrc, zoomTag, caption);
        });
        return btn;
      }

      // 01 Listing 主副图平铺
      var ovListingGrid = makeOvSection(
        'caseOvListing',
        '01',
        'Listing 主副图全览',
        '共 ' + data.listing.length + ' 张 · 白底主图 + 卖点信息图',
        'ov-grid--listing'
      );
      data.listing.forEach(function (item, idx) {
        ovListingGrid.appendChild(
          makeOvTile('ov-tile--listing', item.src, pad2(idx + 1), item.label, data.name + ' · Listing')
        );
      });

      // 02 电脑端高级 A+ 全部平铺（含所有轮播分页）
      var ovPcGrid = makeOvSection(
        'caseOvPcAplus',
        '02',
        '电脑端高级 A+ 全部展开',
        data.aplusModules.length + ' 个模块 / 共 ' + totalPcAplus + ' 屏（1464×600）',
        'ov-grid--pc'
      );
      data.aplusModules.forEach(function (mod, mIdx) {
        mod.desktop.forEach(function (src, sIdx) {
          var badge = mod.desktop.length > 1 ? 'PC ' + (mIdx + 1) + '.' + (sIdx + 1) : 'PC ' + (mIdx + 1);
          var cap = mod.desktop.length > 1 ? mod.label + ' (' + (sIdx + 1) + '/' + mod.desktop.length + ')' : mod.label;
          ovPcGrid.appendChild(makeOvTile('ov-tile--pc', src, badge, cap, data.name + ' · PC A+'));
        });
      });

      // 03 手机端 4:3 A+ 全部平铺（含所有轮播分页）
      var ovMbGrid = makeOvSection(
        'caseOvMbAplus',
        '03',
        '手机端 4:3 专版 A+ 全部展开',
        data.aplusModules.length + ' 个模块 / 共 ' + totalMbAplus + ' 屏（1200×900）',
        'ov-grid--mb'
      );
      data.aplusModules.forEach(function (mod, mIdx) {
        mod.mobile.forEach(function (src, sIdx) {
          var badge = mod.mobile.length > 1 ? 'MB ' + (mIdx + 1) + '.' + (sIdx + 1) : 'MB ' + (mIdx + 1);
          var cap = mod.mobile.length > 1 ? mod.label + ' (' + (sIdx + 1) + '/' + mod.mobile.length + ')' : mod.label;
          ovMbGrid.appendChild(makeOvTile('ov-tile--mb', src, badge, cap, data.name + ' · 手机端 A+'));
        });
      });
    }

    if (desktopView) desktopView.scrollTop = 0;
    if (phoneScreen) phoneScreen.scrollTop = 0;
    if (overviewView) overviewView.scrollTop = 0;
  }

  // 手机端主副图触摸/鼠标左右拖拽切换
  var mbSwipeStartX = 0;
  var mbSwiping = false;
  var mbSwipeMoved = false;
  if (mbGalleryEl) {
    mbGalleryEl.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button.amz-mb-arrow')) return;
      mbSwiping = true;
      mbSwipeMoved = false;
      mbSwipeStartX = e.clientX;
    });
    mbGalleryEl.addEventListener('pointerup', function (e) {
      if (!mbSwiping) return;
      mbSwiping = false;
      var dx = e.clientX - mbSwipeStartX;
      if (Math.abs(dx) > 32) {
        mbSwipeMoved = true;
        updateMbListing(mbListingIdx + (dx < 0 ? 1 : -1));
        setTimeout(function () { mbSwipeMoved = false; }, 120);
      }
    });
    mbGalleryEl.addEventListener('pointercancel', function () { mbSwiping = false; });
  }

  if (pcPrevBtn) pcPrevBtn.addEventListener('click', function () { updatePcListing(pcListingIdx - 1); });
  if (pcNextBtn) pcNextBtn.addEventListener('click', function () { updatePcListing(pcListingIdx + 1); });
  if (pcZoomBtn) {
    pcZoomBtn.addEventListener('click', function () {
      if (!currentCase) return;
      var item = currentCase.listing[pcListingIdx];
      openZoom(withCaseVer(item.src), currentCase.name, item.label);
    });
  }
  if (mbPrevBtn) mbPrevBtn.addEventListener('click', function () { updateMbListing(mbListingIdx - 1); });
  if (mbNextBtn) mbNextBtn.addEventListener('click', function () { updateMbListing(mbListingIdx + 1); });

  deviceBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      setDevice(btn.getAttribute('data-device'));
    });
  });

  jumpBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var target = btn.getAttribute('data-jump');
      jumpBtns.forEach(function (b) { b.classList.toggle('is-active', b === btn); });
      if (currentView === 'desktop') {
        var el = document.getElementById(target === 'aplus' ? 'casePcAplus' : 'casePcListing');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (currentView === 'mobile') {
        var mEl = document.getElementById(target === 'aplus' ? 'caseMbAplus' : 'caseMbListing');
        if (mEl) mEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        var oEl = document.getElementById(target === 'aplus' ? 'caseOvPcAplus' : 'caseOvListing');
        if (oEl) oEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  function openCase(caseId) {
    var data = AMAZON_CASES[caseId];
    if (!data) return false;
    clearTimeout(closeTimer);
    renderCase(data);
    // 移动端真机访问默认直接打开手机端视图，桌面端默认打开电脑端视图
    setDevice(window.innerWidth <= 680 ? 'mobile' : 'desktop');
    isOpen = true;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(function () {
      modal.classList.add('is-open');
    });
    return true;
  }

  function closeCase() {
    if (!isOpen) return;
    isOpen = false;
    modal.classList.remove('is-open');
    clearTimeout(closeTimer);
    closeTimer = setTimeout(function () {
      if (!isOpen) modal.hidden = true;
    }, reducedMotion ? 0 : 300);
    // 如果下层全屏画廊已关闭，恢复页面滚动
    var catalogModal = document.getElementById('catalogModal');
    if (!catalogModal || catalogModal.hidden) {
      document.body.style.overflow = '';
    }
  }

  modal.addEventListener('click', function (e) {
    if (e.target && e.target.closest && e.target.closest('[data-case-close]')) {
      closeCase();
    }
  });

  // 键盘 ESC 分层关闭（Lightbox 优先，其次关闭单品预览返回 5 卡扇形画廊）
  document.addEventListener('keydown', function (e) {
    if (!isOpen) return;
    if (lightbox && !lightbox.hidden) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      closeCase();
    }
  });

  window.__openAmazonCase = openCase;
})();
