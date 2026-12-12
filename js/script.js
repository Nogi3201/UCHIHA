(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------------------
     1. Scroll Reveal (IntersectionObserver)
     ------------------------------------------------------------------------ */
  let scrollRevealStarted = false;

  function startScrollReveal() {
    if (scrollRevealStarted) return;
    scrollRevealStarted = true;

    const revealItems = document.querySelectorAll('.reveal');
    if (!revealItems.length) return;

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      revealItems.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const settleTimers = new WeakMap();

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const el = entry.target;
          const prevTimer = settleTimers.get(el);
          if (prevTimer) {
            clearTimeout(prevTimer);
            settleTimers.delete(el);
          }

          if (entry.isIntersecting) {
            el.classList.add('is-visible');
            if (el.classList.contains('polaroid')) {
              const staggerMs = parseInt(el.style.getPropertyValue('--stagger') || '0', 10);
              const timer = window.setTimeout(() => {
                el.classList.add('is-settled');
              }, staggerMs + 640);
              settleTimers.set(el, timer);
            }
          } else {
            el.classList.remove('is-visible', 'is-settled');
          }
        });
      },
      { threshold: 0.16, rootMargin: '0px 0px -45px 0px' }
    );

    revealItems.forEach((el) => observer.observe(el));
  }

  function initPolaroidTilt() {
    if (prefersReducedMotion || !window.matchMedia('(pointer: fine)').matches) return;
    const polaroids = document.querySelectorAll('.polaroid');
    polaroids.forEach((card) => {
      card.addEventListener('mousemove', (e) => {
        if (!card.classList.contains('is-visible')) return;
        const rect = card.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        const rotateX = (-y * 8).toFixed(2);
        const rotateY = (x * 8).toFixed(2);
        card.style.transform = `perspective(600px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-6px) scale(1.02)`;
      });
      card.addEventListener('mouseleave', () => {
        card.style.transform = '';
      });
    });
  }

  /* ------------------------------------------------------------------------
     2. Photo Gallery Lightbox
     ------------------------------------------------------------------------ */
  function initLightbox() {
    const triggers = Array.from(document.querySelectorAll('.polaroid-trigger'));
    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightboxImg');
    const lightboxCaption = document.getElementById('lightboxCaption');
    const lightboxCounter = document.getElementById('lightboxCounter');
    const closeBtn = document.getElementById('lightboxClose');
    const prevBtn = document.getElementById('lightboxPrev');
    const nextBtn = document.getElementById('lightboxNext');
    const slideshowBtn = document.getElementById('lightboxSlideshow');

    if (!triggers.length || !lightbox || !lightboxImg) return;

    const items = triggers.map((btn) => {
      const img = btn.querySelector('img');
      return {
        src: btn.dataset.lightboxSrc || img?.getAttribute('src') || '',
        alt: img?.getAttribute('alt') || 'Birthday snapshot',
        caption: btn.dataset.lightboxCaption || 'Snapshot',
      };
    });

    let currentIndex = 0;
    let lastFocused = null;
    let slideSwitchTimer = null;
    let slideshowTimer = null;
    let touchStartX = 0;

    function applySlide(index) {
      currentIndex = (index + items.length) % items.length;
      const item = items[currentIndex];
      lightboxImg.src = item.src;
      lightboxImg.alt = item.alt;
      if (lightboxCaption) lightboxCaption.textContent = item.caption;
      if (lightboxCounter) lightboxCounter.textContent = `${currentIndex + 1} / ${items.length}`;
    }

    function goToSlide(index, direction = 1) {
      if (prefersReducedMotion) {
        applySlide(index);
        return;
      }
      if (slideSwitchTimer) clearTimeout(slideSwitchTimer);
      lightboxImg.style.setProperty('--slide-dir', direction >= 0 ? '18px' : '-18px');
      lightboxImg.classList.add('is-switching');
      slideSwitchTimer = window.setTimeout(() => {
        applySlide(index);
        lightboxImg.style.setProperty('--slide-dir', direction >= 0 ? '-14px' : '14px');
        requestAnimationFrame(() => {
          lightboxImg.classList.remove('is-switching');
        });
      }, 170);
    }

    function stopSlideshow() {
      if (slideshowTimer) {
        clearInterval(slideshowTimer);
        slideshowTimer = null;
      }
      if (slideshowBtn) {
        slideshowBtn.textContent = '▶ Slideshow';
        slideshowBtn.setAttribute('aria-pressed', 'false');
        slideshowBtn.classList.remove('is-active');
      }
    }

    function toggleSlideshow() {
      if (slideshowTimer) {
        stopSlideshow();
      } else {
        if (slideshowBtn) {
          slideshowBtn.textContent = '❚❚ Pause';
          slideshowBtn.setAttribute('aria-pressed', 'true');
          slideshowBtn.classList.add('is-active');
        }
        slideshowTimer = window.setInterval(() => {
          goToSlide(currentIndex + 1, 1);
        }, 2800);
      }
    }

    let closeTimer = null;

    function openLightbox(index, triggerEl) {
      if (closeTimer) {
        clearTimeout(closeTimer);
        closeTimer = null;
      }
      lastFocused = triggerEl || document.activeElement;
      applySlide(index);
      lightboxImg.classList.remove('is-switching');
      lightbox.hidden = false;
      document.body.style.overflow = 'hidden';
      requestAnimationFrame(() => {
        lightbox.classList.add('is-open');
      });
      closeBtn?.focus();
    }

    function closeLightbox() {
      stopSlideshow();
      lightbox.classList.remove('is-open');
      document.body.style.overflow = '';
      const delay = prefersReducedMotion ? 0 : 220;
      closeTimer = window.setTimeout(() => {
        lightbox.hidden = true;
      }, delay);
      if (lastFocused && typeof lastFocused.focus === 'function') {
        lastFocused.focus();
      }
    }

    triggers.forEach((btn, idx) => {
      btn.addEventListener('click', () => openLightbox(idx, btn));
    });

    closeBtn?.addEventListener('click', closeLightbox);
    lightbox.querySelectorAll('[data-lightbox-close]').forEach((el) => {
      el.addEventListener('click', closeLightbox);
    });

    prevBtn?.addEventListener('click', () => goToSlide(currentIndex - 1, -1));
    nextBtn?.addEventListener('click', () => goToSlide(currentIndex + 1, 1));
    slideshowBtn?.addEventListener('click', toggleSlideshow);

    lightboxImg.addEventListener('touchstart', (e) => {
      touchStartX = e.changedTouches[0]?.clientX || 0;
    }, { passive: true });

    lightboxImg.addEventListener('touchend', (e) => {
      const endX = e.changedTouches[0]?.clientX || 0;
      const diff = endX - touchStartX;
      if (Math.abs(diff) > 40) {
        goToSlide(diff < 0 ? currentIndex + 1 : currentIndex - 1, diff < 0 ? 1 : -1);
      }
    }, { passive: true });

    document.addEventListener('keydown', (e) => {
      if (lightbox.hidden) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') goToSlide(currentIndex - 1, -1);
      if (e.key === 'ArrowRight') goToSlide(currentIndex + 1, 1);
    });
  }

  /* ------------------------------------------------------------------------
     3. Music Player
     ------------------------------------------------------------------------ */
  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }

  function initMusicAndOpening() {
    const audio = document.getElementById('birthdayAudio');
    const playPauseBtn = document.getElementById('playPauseBtn');
    const playPauseIcon = document.getElementById('playPauseIcon');
    const playPauseText = document.getElementById('playPauseText');
    const playerStatus = document.getElementById('playerStatus');
    const playerRetryBtn = document.getElementById('playerRetryBtn');
    const seekBar = document.getElementById('seekBar');
    const currentTimeEl = document.getElementById('currentTime');
    const durationTimeEl = document.getElementById('durationTime');
    const volumeBar = document.getElementById('volumeBar');
    const muteBtn = document.getElementById('muteBtn');
    const volumeIcon = document.getElementById('volumeIcon');
    const eqBars = document.getElementById('eqBars');

    // Mini player elements
    const miniPlayer = document.getElementById('miniPlayer');
    const miniPlayBtn = document.getElementById('miniPlayBtn');
    const miniPlayIcon = document.getElementById('miniPlayIcon');
    const miniMuteBtn = document.getElementById('miniMuteBtn');
    const miniMuteIcon = document.getElementById('miniMuteIcon');

    // Opening screen elements
    const openingScreen = document.getElementById('openingScreen');
    const openWebsiteBtn = document.getElementById('openWebsiteBtn');
    const openingError = document.getElementById('openingError');
    const openingErrorText = document.getElementById('openingErrorText');
    const retryAudioBtn = document.getElementById('retryAudioBtn');
    const continueSilentBtn = document.getElementById('continueSilentBtn');

    if (!audio || !playPauseBtn) return;

    let isSeeking = false;
    let savedVolume = 0.75;
    let hasEntered = false;
    let isAttemptingPlay = false;
    audio.volume = savedVolume;
    audio.loop = true;

    function updatePlayUI(playing) {
      if (playPauseIcon) playPauseIcon.textContent = playing ? '❚❚' : '▶';
      if (playPauseText) playPauseText.textContent = playing ? 'Pause' : 'Play';
      if (miniPlayIcon) miniPlayIcon.textContent = playing ? '❚❚' : '▶';
      if (playerStatus) {
        playerStatus.textContent = playing ? 'Playing now' : 'Paused — tap play to listen';
      }
      if (playerRetryBtn) playerRetryBtn.hidden = true;
      eqBars?.classList.toggle('is-playing', playing);
    }

    function updateVolumeUI() {
      const muted = audio.muted || audio.volume === 0;
      const label = muted ? 'MUTE' : 'VOL';
      if (volumeIcon) volumeIcon.textContent = label;
      if (miniMuteIcon) miniMuteIcon.textContent = label;
    }

    function closeOpeningScreen() {
      if (!openingScreen || openingScreen.hidden) {
        startScrollReveal();
        return;
      }
      if (miniPlayer) miniPlayer.hidden = false;
      openingScreen.classList.add('is-closing');
      const delay = prefersReducedMotion ? 0 : 380;
      window.setTimeout(() => {
        openingScreen.hidden = true;
        startScrollReveal();
      }, delay);
    }

    async function startAudioFromUserGesture() {
      if (isAttemptingPlay) return;
      isAttemptingPlay = true;
      try {
        await audio.play();
        hasEntered = true;
        updatePlayUI(true);
        if (openingError) openingError.hidden = true;
        closeOpeningScreen();
      } catch {
        updatePlayUI(false);
        if (openingScreen && !openingScreen.hidden) {
          if (openingError) openingError.hidden = false;
          if (openingErrorText) {
            openingErrorText.textContent = 'Unable to start audio. Please try again or continue without music.';
          }
        } else {
          if (playerStatus) {
            playerStatus.textContent = 'Audio playback failed — tap Retry Audio';
          }
          if (playerRetryBtn) playerRetryBtn.hidden = false;
        }
      } finally {
        isAttemptingPlay = false;
      }
    }

    openWebsiteBtn?.addEventListener('click', () => {
      if (hasEntered) {
        closeOpeningScreen();
        return;
      }
      startAudioFromUserGesture();
    });

    retryAudioBtn?.addEventListener('click', () => {
      startAudioFromUserGesture();
    });

    continueSilentBtn?.addEventListener('click', () => {
      hasEntered = true;
      closeOpeningScreen();
    });

    async function togglePlayPause() {
      if (audio.paused) {
        await startAudioFromUserGesture();
      } else {
        audio.pause();
        updatePlayUI(false);
      }
    }

    function toggleMute() {
      if (audio.muted || audio.volume === 0) {
        audio.muted = false;
        audio.volume = savedVolume > 0 ? savedVolume : 0.75;
        if (volumeBar) volumeBar.value = String(audio.volume);
      } else {
        savedVolume = audio.volume;
        audio.muted = true;
        if (volumeBar) volumeBar.value = '0';
      }
      updateVolumeUI();
    }

    playPauseBtn.addEventListener('click', togglePlayPause);
    miniPlayBtn?.addEventListener('click', togglePlayPause);
    playerRetryBtn?.addEventListener('click', startAudioFromUserGesture);

    audio.addEventListener('loadedmetadata', () => {
      if (durationTimeEl) durationTimeEl.textContent = formatTime(audio.duration);
    });

    audio.addEventListener('timeupdate', () => {
      if (isSeeking || !audio.duration) return;
      const pct = (audio.currentTime / audio.duration) * 100;
      if (seekBar) seekBar.value = String(pct);
      if (currentTimeEl) currentTimeEl.textContent = formatTime(audio.currentTime);
    });

    audio.addEventListener('ended', () => {
      updatePlayUI(false);
      if (seekBar) seekBar.value = '0';
      if (currentTimeEl) currentTimeEl.textContent = '0:00';
    });

    seekBar?.addEventListener('input', () => {
      isSeeking = true;
      if (audio.duration && currentTimeEl) {
        const previewTime = (Number(seekBar.value) / 100) * audio.duration;
        currentTimeEl.textContent = formatTime(previewTime);
      }
    });

    seekBar?.addEventListener('change', () => {
      if (audio.duration) {
        audio.currentTime = (Number(seekBar.value) / 100) * audio.duration;
      }
      isSeeking = false;
    });

    volumeBar?.addEventListener('input', () => {
      const val = Number(volumeBar.value);
      audio.volume = val;
      audio.muted = val === 0;
      if (val > 0) savedVolume = val;
      updateVolumeUI();
    });

    muteBtn?.addEventListener('click', toggleMute);
    miniMuteBtn?.addEventListener('click', toggleMute);

    updatePlayUI(false);
    updateVolumeUI();
  }

  /* ------------------------------------------------------------------------
     4. Final Surprise: Interactive Candles + Pixel Confetti
     ------------------------------------------------------------------------ */
  function initSurpriseCake() {
    const candles = Array.from(document.querySelectorAll('.candle-btn'));
    const instruction = document.getElementById('surpriseInstruction');
    const messageEl = document.getElementById('surpriseMessage');
    const relightBtn = document.getElementById('relightBtn');
    const canvas = document.getElementById('confettiCanvas');
    const surprisePopup = document.getElementById('surprisePopup');
    const surprisePopupClose = document.getElementById('surprisePopupClose');
    const surprisePopupOk = document.getElementById('surprisePopupOk');

    if (!candles.length) return;

    let celebrated = false;
    let confettiRaf = null;
    let popupCloseTimer = null;

    function openSurprisePopup() {
      if (!surprisePopup) return;
      if (popupCloseTimer) {
        clearTimeout(popupCloseTimer);
        popupCloseTimer = null;
      }
      surprisePopup.hidden = false;
      requestAnimationFrame(() => {
        surprisePopup.classList.add('is-open');
      });
      surprisePopupOk?.focus();
    }

    function closeSurprisePopup() {
      if (!surprisePopup || surprisePopup.hidden) return;
      surprisePopup.classList.remove('is-open');
      const delay = prefersReducedMotion ? 0 : 220;
      popupCloseTimer = window.setTimeout(() => {
        surprisePopup.hidden = true;
      }, delay);
    }

    surprisePopupClose?.addEventListener('click', closeSurprisePopup);
    surprisePopupOk?.addEventListener('click', closeSurprisePopup);
    surprisePopup?.querySelectorAll('[data-surprise-close]').forEach((el) => {
      el.addEventListener('click', closeSurprisePopup);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && surprisePopup && !surprisePopup.hidden) {
        closeSurprisePopup();
      }
    });

    function launchConfetti() {
      if (prefersReducedMotion || !canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const section = canvas.parentElement;
      const width = (canvas.width = section.clientWidth);
      const height = (canvas.height = section.clientHeight);
      const colors = ['#30204F', '#7652A8', '#B99ADF', '#F1E8FA', '#E89AC7', '#FFD166'];

      const pieces = Array.from({ length: 75 }, () => ({
        x: width * (0.2 + Math.random() * 0.6),
        y: height * 0.45,
        size: 6 + Math.floor(Math.random() * 6),
        vx: (Math.random() - 0.5) * 9,
        vy: -4 - Math.random() * 7,
        gravity: 0.22 + Math.random() * 0.12,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 1,
      }));

      if (confettiRaf) cancelAnimationFrame(confettiRaf);

      function step() {
        ctx.clearRect(0, 0, width, height);
        let alive = false;

        pieces.forEach((p) => {
          p.vy += p.gravity;
          p.x += p.vx;
          p.y += p.vy;
          p.vx *= 0.99;

          if (p.y < height + 20) {
            alive = true;
            ctx.fillStyle = p.color;
            ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
          }
        });

        if (alive) {
          confettiRaf = requestAnimationFrame(step);
        } else {
          ctx.clearRect(0, 0, width, height);
        }
      }

      confettiRaf = requestAnimationFrame(step);
    }

    function updateCakeState() {
      const litCount = candles.filter((c) => c.classList.contains('is-lit')).length;

      if (litCount === 0 && !celebrated) {
        celebrated = true;
        if (instruction) instruction.textContent = 'All candles blown out!';
        if (messageEl) messageEl.textContent = 'HBD SOU BUJANG!';
        if (relightBtn) relightBtn.hidden = false;
        launchConfetti();
        openSurprisePopup();
      } else if (litCount > 0) {
        celebrated = false;
        if (instruction) {
          instruction.textContent = 'Click each candle on the cake to blow them out.';
        }
        if (messageEl) messageEl.textContent = '';
        if (relightBtn) relightBtn.hidden = true;
      }
    }

    candles.forEach((candle, idx) => {
      candle.addEventListener('click', () => {
        const isLit = candle.classList.toggle('is-lit');
        candle.setAttribute(
          'aria-label',
          `Candle ${idx + 1}, ${isLit ? 'lit. Click to blow out' : 'out. Click to relight'}`
        );
        updateCakeState();
      });
    });

    relightBtn?.addEventListener('click', () => {
      candles.forEach((candle, idx) => {
        candle.classList.add('is-lit');
        candle.setAttribute('aria-label', `Candle ${idx + 1}, lit. Click to blow out`);
      });
      updateCakeState();
    });
  }

  /* ------------------------------------------------------------------------
     Initialize
     ------------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', () => {
    const openingScreen = document.getElementById('openingScreen');
    if (!openingScreen || openingScreen.hidden) {
      startScrollReveal();
    }
    initPolaroidTilt();
    initLightbox();
    initMusicAndOpening();
    initSurpriseCake();
  });
})();

