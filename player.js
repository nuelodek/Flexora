/* ═══════════════════════════════════════════════════════
   CUSTOM VIDEO PLAYER — Netflix + Prime Video inspired
   ═══════════════════════════════════════════════════════ */

'use strict';

class ZynemaPlayer {
  constructor(videoElementId, options = {}) {
    this.video = document.getElementById(videoElementId);
    if (!this.video) {
      console.error(`Video element with id "${videoElementId}" not found`);
      return;
    }

    this.options = {
      autoplay: options.autoplay !== false,
      controls: true,
      progressInterval: 100,
      controlsTimeout: 3000,
      ...options
    };

    this.isPlaying = false;
    this.isFullscreen = false;
    this.isMuted = false;
    this.isPip = false;
    this.currentQuality = 'auto';
    this.playbackRate = 1;
    this.controlsVisible = true;
    this.controlsTimeoutId = null;

    this.initPlayer();
    this.setupEventListeners();
    this.setupKeyboardShortcuts();
  }

  initPlayer() {
    this.createPlayerUI();
    this.applyStyles();
  }

  createPlayerUI() {
    // Wrap video in player container
    const playerWrapper = document.createElement('div');
    playerWrapper.className = 'zynema-player-wrapper';
    playerWrapper.id = 'zynemaPlayerWrapper';
    this.video.parentNode.insertBefore(playerWrapper, this.video);
    playerWrapper.appendChild(this.video);

    // Create player container
    const playerContainer = document.createElement('div');
    playerContainer.className = 'zynema-player-container';
    playerContainer.id = 'zynemaPlayerContainer';
    playerWrapper.appendChild(playerContainer);

    // Player HTML
    playerContainer.innerHTML = `
      <!-- Loading Spinner -->
      <div class="player-spinner" id="playerSpinner">
        <div class="spinner-ring"></div>
        <span>Loading...</span>
      </div>

      <!-- Bottom Controls -->
      <div class="player-controls-bottom" id="playerControlsBottom">
        <!-- Progress Bar -->
        <div class="player-progress-bar" id="progressBar">
          <div class="progress-played" id="progressPlayed"></div>
          <div class="progress-buffered" id="progressBuffered"></div>
          <div class="progress-handle" id="progressHandle"></div>
        </div>

        <!-- Control Buttons Row -->
        <div class="player-controls-row">
          <div class="player-controls-left">
            <button class="player-btn player-play-btn" id="playerPlayBtn" title="Play/Pause">
              <svg viewBox="0 0 24 24" fill="currentColor">
                <polygon class="play-icon" points="5 3 19 12 5 21" style="display:block"/>
                <rect class="pause-icon" x="6" y="4" width="4" height="16" style="display:none"/>
                <rect class="pause-icon" x="14" y="4" width="4" height="16" style="display:none"/>
              </svg>
            </button>

            <button class="player-btn player-rewind-btn" id="playerRewindBtn" title="Rewind 10s">
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M7 7v10c0 1.1.9 2 2 2h6m0-12v10c0 1.1.9 2 2 2h2M9 16l-3-3m3 3l3-3" stroke="currentColor" stroke-width="2" fill="none"/>
                <text x="12" y="14" font-size="8" text-anchor="middle" fill="currentColor">10</text>
              </svg>
            </button>

            <button class="player-btn player-forward-btn" id="playerForwardBtn" title="Forward 10s">
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M17 7v10c0 1.1-.9 2-2 2h-6m0-12v10c0 1.1-.9 2-2 2H7M15 16l3-3m-3 3l-3-3" stroke="currentColor" stroke-width="2" fill="none"/>
                <text x="12" y="14" font-size="8" text-anchor="middle" fill="currentColor">10</text>
              </svg>
            </button>

            <div class="player-time-display">
              <span class="player-current-time" id="playerCurrentTime">0:00</span>
              <span class="player-time-separator"> / </span>
              <span class="player-duration" id="playerDuration">0:00</span>
            </div>

            <button class="player-btn player-volume-btn" id="playerVolumeBtn" title="Volume">
              <svg class="volume-high" viewBox="0 0 24 24" fill="currentColor" style="display:block">
                <polygon points="3 9 7 9 11 5 11 19 7 15 3 15"/>
                <path d="M15.54 8.46a6.5 6.5 0 0 1 0 9.08m2.12-2.12a4 4 0 0 0 0-5.66" stroke="currentColor" stroke-width="2" fill="none"/>
              </svg>
              <svg class="volume-muted" viewBox="0 0 24 24" fill="currentColor" style="display:none">
                <polygon points="3 9 7 9 11 5 11 19 7 15 3 15"/>
                <line x1="23" y1="9" x2="17" y2="15" stroke="currentColor" stroke-width="2"/>
                <line x1="17" y1="9" x2="23" y2="15" stroke="currentColor" stroke-width="2"/>
              </svg>
            </button>

            <!-- Volume Slider -->
            <div class="player-volume-slider" id="volumeSlider">
              <div class="volume-track">
                <div class="volume-fill" id="volumeFill"></div>
                <input type="range" class="volume-input" id="volumeInput" min="0" max="100" value="100" title="Volume"/>
              </div>
            </div>
          </div>

          <div class="player-controls-right">
            <!-- Quality Selector -->
            <div class="player-menu player-quality-menu" id="qualityMenu">
              <button class="player-btn player-quality-btn" id="qualityBtn" title="Quality">
                <span>Auto</span>
              </button>
              <div class="player-menu-items" id="qualityItems" style="display:none">
                <div class="player-menu-item" data-quality="auto">Auto</div>
                <div class="player-menu-item" data-quality="1080">1080p</div>
                <div class="player-menu-item" data-quality="720">720p</div>
                <div class="player-menu-item" data-quality="480">480p</div>
              </div>
            </div>

            <!-- Playback Speed -->
            <div class="player-menu player-speed-menu" id="speedMenu">
              <button class="player-btn player-speed-btn" id="speedBtn" title="Speed">
                <span>1x</span>
              </button>
              <div class="player-menu-items" id="speedItems" style="display:none">
                <div class="player-menu-item" data-speed="0.5">0.5x</div>
                <div class="player-menu-item" data-speed="0.75">0.75x</div>
                <div class="player-menu-item player-menu-item-active" data-speed="1">Normal</div>
                <div class="player-menu-item" data-speed="1.25">1.25x</div>
                <div class="player-menu-item" data-speed="1.5">1.5x</div>
                <div class="player-menu-item" data-speed="2">2x</div>
              </div>
            </div>

            <!-- Picture in Picture -->
            <button class="player-btn player-pip-btn" id="playerPipBtn" title="Picture in Picture">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="3" y="3" width="18" height="18" rx="2"/>
                <rect x="11" y="13" width="8" height="6" rx="1"/>
              </svg>
            </button>

            <!-- Fullscreen -->
            <button class="player-btn player-fullscreen-btn" id="playerFullscreenBtn" title="Fullscreen">
              <svg class="fs-icon" viewBox="0 0 24 24" fill="currentColor" style="display:block">
                <path d="M8 3H5c-1.1 0-2 .9-2 2v3m0 6v3c0 1.1.9 2 2 2h3m10 0h3c1.1 0 2-.9 2-2v-3m0-6V5c0-1.1-.9-2-2-2h-3M3 9h0m18 6h0"/>
              </svg>
              <svg class="fs-exit-icon" viewBox="0 0 24 24" fill="currentColor" style="display:none">
                <path d="M8 19H5c-1.1 0-2-.9-2-2v-3m0-6V5c0-1.1.9-2 2-2h3m10 0h3c1.1 0 2 .9 2 2v3m0 6v3c0 1.1-.9 2-2 2h-3"/>
              </svg>
            </button>
          </div>
        </div>
      </div>

      <!-- Hover Overlay for Controls Visibility -->
      <div class="player-hover-layer"></div>

      <!-- Settings/Info Panel -->
      <div class="player-info-panel" id="playerInfoPanel" style="display:none">
        <div class="info-item">
          <span class="info-label">Resolution:</span>
          <span class="info-value" id="infoResolution">—</span>
        </div>
        <div class="info-item">
          <span class="info-label">Bitrate:</span>
          <span class="info-value" id="infoBitrate">—</span>
        </div>
        <div class="info-item">
          <span class="info-label">FPS:</span>
          <span class="info-value" id="infoFps">—</span>
        </div>
      </div>
    `;

    this.playerContainer = playerContainer;
  }

  applyStyles() {
    if (document.getElementById('zynemaPlayerStyles')) return;
    
    const styles = document.createElement('style');
    styles.id = 'zynemaPlayerStyles';
    styles.textContent = `
      .zynema-player-wrapper {
        position: relative;
        width: 100%;
        aspect-ratio: 16 / 9;
        background: #000;
        border-radius: 12px;
        overflow: hidden;
      }

      .zynema-player-wrapper video {
        width: 100%;
        height: 100%;
        display: block;
      }

      .zynema-player-container {
        position: absolute;
        inset: 0;
        font-family: 'Segoe UI', system-ui, sans-serif;
        color: #fff;
        user-select: none;
      }

      /* Controls */
      .player-controls-bottom {
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        padding: 20px 12px 12px;
        background: linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.7) 40%, rgba(0,0,0,0.9) 100%);
        transition: opacity 0.3s ease;
        opacity: 1;
      }

      .zynema-player-container.controls-hidden .player-controls-bottom {
        opacity: 0;
        pointer-events: none;
      }

      /* Progress Bar */
      .player-progress-bar {
        position: relative;
        height: 5px;
        background: rgba(255,255,255,0.2);
        border-radius: 2.5px;
        cursor: pointer;
        margin-bottom: 12px;
        group: bar;
      }

      .player-progress-bar:hover {
        height: 8px;
      }

      .progress-buffered {
        position: absolute;
        height: 100%;
        background: rgba(255,255,255,0.4);
        border-radius: 2.5px;
      }

      .progress-played {
        position: absolute;
        height: 100%;
        background: #7c3aed;
        border-radius: 2.5px;
      }

      .progress-handle {
        position: absolute;
        top: 50%;
        width: 14px;
        height: 14px;
        background: #fff;
        border-radius: 50%;
        transform: translateY(-50%);
        cursor: pointer;
        box-shadow: 0 0 8px rgba(124,58,237,0.6);
        opacity: 0;
        transition: opacity 0.2s;
      }

      .player-progress-bar:hover .progress-handle {
        opacity: 1;
      }

      /* Controls Row */
      .player-controls-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }

      .player-controls-left,
      .player-controls-right {
        display: flex;
        align-items: center;
        gap: 6px;
      }

      /* Buttons */
      .player-btn {
        width: 36px;
        height: 36px;
        background: rgba(255,255,255,0.1);
        border: 1px solid rgba(255,255,255,0.1);
        border-radius: 6px;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: background 0.2s, border-color 0.2s;
        padding: 0;
        color: #fff;
      }

      .player-btn:hover {
        background: rgba(255,255,255,0.2);
        border-color: rgba(255,255,255,0.2);
      }

      .player-btn svg {
        width: 18px;
        height: 18px;
      }

      /* Time Display */
      .player-time-display {
        font-size: 13px;
        white-space: nowrap;
        margin-left: 8px;
      }

      .player-time-separator {
        margin: 0 3px;
        opacity: 0.7;
      }

      /* Volume Control */
      .player-volume-slider {
        display: none;
        width: 100px;
        align-items: center;
      }

      .player-volume-btn:hover ~ .player-volume-slider {
        display: flex;
      }

      .player-volume-slider:hover {
        display: flex;
      }

      .volume-track {
        flex: 1;
        height: 4px;
        background: rgba(255,255,255,0.2);
        border-radius: 2px;
        position: relative;
        cursor: pointer;
      }

      .volume-fill {
        height: 100%;
        background: #7c3aed;
        border-radius: 2px;
      }

      .volume-input {
        position: absolute;
        inset: 0;
        width: 100%;
        opacity: 0;
        cursor: pointer;
      }

      /* Menu System */
      .player-menu {
        position: relative;
      }

      .player-menu-items {
        position: absolute;
        bottom: 100%;
        right: 0;
        background: rgba(20,20,30,0.95);
        border: 1px solid rgba(255,255,255,0.1);
        border-radius: 8px;
        min-width: 120px;
        backdrop-filter: blur(10px);
        margin-bottom: 8px;
        padding: 4px;
        box-shadow: 0 8px 32px rgba(0,0,0,0.6);
      }

      .player-menu-item {
        padding: 8px 12px;
        font-size: 13px;
        cursor: pointer;
        transition: background 0.2s;
        border-radius: 4px;
      }

      .player-menu-item:hover {
        background: rgba(124,58,237,0.3);
      }

      .player-menu-item-active {
        background: rgba(124,58,237,0.5);
        color: #7c3aed;
      }

      .player-hover-layer {
        position: absolute;
        inset: 0;
        z-index: 5;
        pointer-events: none;
      }

      /* Spinner */
      .player-spinner {
        position: absolute;
        inset: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        background: rgba(0,0,0,0.7);
        opacity: 1;
        transition: opacity 0.3s;
        z-index: 10;
      }

      .player-spinner.hidden {
        opacity: 0;
        pointer-events: none;
      }

      .spinner-ring {
        width: 50px;
        height: 50px;
        border: 4px solid rgba(255,255,255,0.1);
        border-top-color: #7c3aed;
        border-right-color: rgba(124,58,237,0.5);
        border-radius: 50%;
        animation: spin 1s linear infinite;
      }

      @keyframes spin {
        to { transform: rotate(360deg); }
      }

      .player-spinner span {
        margin-top: 16px;
        font-size: 14px;
        color: #aaa;
      }

      /* Fullscreen */
      .zynema-player-wrapper.fullscreen {
        position: fixed;
        inset: 0;
        z-index: 9999;
        aspect-ratio: auto;
        border-radius: 0;
      }

      .zynema-player-wrapper.fullscreen video {
        width: 100%;
        height: 100%;
      }

      /* Picture in Picture */
      .zynema-player-wrapper.pip-mode {
        position: fixed;
        bottom: 20px;
        right: 20px;
        width: 400px;
        height: 225px;
        z-index: 9998;
      }

      /* Responsive */
      @media (max-width: 768px) {
        .player-btn {
          width: 32px;
          height: 32px;
        }

        .player-btn svg {
          width: 16px;
          height: 16px;
        }

        .player-time-display {
          font-size: 12px;
        }

        .zynema-player-wrapper.pip-mode {
          width: 280px;
          height: 157px;
          bottom: 10px;
          right: 10px;
        }
      }
    `;

    document.head.appendChild(styles);
  }

  setupEventListeners() {
    // Play/Pause
    this.playerContainer.getElementById = (id) => this.playerContainer.querySelector(`#${id}`);
    const playBtn = this.playerContainer.querySelector('#playerPlayBtn');
    playBtn?.addEventListener('click', () => this.togglePlayPause());

    // Volume
    const volumeInput = this.playerContainer.querySelector('#volumeInput');
    volumeInput?.addEventListener('input', (e) => this.setVolume(e.target.value));

    const volumeBtn = this.playerContainer.querySelector('#playerVolumeBtn');
    volumeBtn?.addEventListener('click', () => this.toggleMute());

    // Forward/Rewind
    this.playerContainer.querySelector('#playerRewindBtn')?.addEventListener('click', () => this.skip(-10));
    this.playerContainer.querySelector('#playerForwardBtn')?.addEventListener('click', () => this.skip(10));

    // Progress Bar
    const progressBar = this.playerContainer.querySelector('#progressBar');
    progressBar?.addEventListener('click', (e) => this.seek(e));

    // Speed
    this.playerContainer.querySelectorAll('.player-speed-menu .player-menu-item').forEach(item => {
      item.addEventListener('click', () => this.setSpeed(item.dataset.speed));
    });

    // Quality
    this.playerContainer.querySelectorAll('.player-quality-menu .player-menu-item').forEach(item => {
      item.addEventListener('click', () => this.setQuality(item.dataset.quality));
    });

    // PiP
    this.playerContainer.querySelector('#playerPipBtn')?.addEventListener('click', () => this.togglePip());

    // Fullscreen
    this.playerContainer.querySelector('#playerFullscreenBtn')?.addEventListener('click', () => this.toggleFullscreen());

    // Video Events
    this.video.addEventListener('play', () => this.onPlay());
    this.video.addEventListener('pause', () => this.onPause());
    this.video.addEventListener('timeupdate', () => this.updateProgress());
    this.video.addEventListener('loadedmetadata', () => this.onLoadedMetadata());
    this.video.addEventListener('progress', () => this.updateBuffered());
    this.video.addEventListener('ended', () => this.onEnded());
    this.video.addEventListener('error', () => this.onError());

    // Container Hover
    this.playerContainer.addEventListener('mousemove', () => this.showControls());
    this.playerContainer.addEventListener('mouseleave', () => this.hideControls());
    this.playerContainer.addEventListener('click', () => this.togglePlayPause());
  }

  setupKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
      if (!this.video) return;
      
      // Only if player is in focus or fullscreen
      if (!this.playerContainer.contains(document.activeElement) && !this.isFullscreen) return;

      switch(e.code) {
        case 'Space':
          e.preventDefault();
          this.togglePlayPause();
          break;
        case 'ArrowRight':
          e.preventDefault();
          this.skip(5);
          break;
        case 'ArrowLeft':
          e.preventDefault();
          this.skip(-5);
          break;
        case 'ArrowUp':
          e.preventDefault();
          this.setVolume(Math.min(100, this.video.volume * 100 + 10));
          break;
        case 'ArrowDown':
          e.preventDefault();
          this.setVolume(Math.max(0, this.video.volume * 100 - 10));
          break;
        case 'KeyM':
          e.preventDefault();
          this.toggleMute();
          break;
        case 'KeyF':
          e.preventDefault();
          this.toggleFullscreen();
          break;
        case 'KeyP':
          if (document.pictureInPictureEnabled) {
            e.preventDefault();
            this.togglePip();
          }
          break;
      }
    });
  }

  togglePlayPause() {
    if (this.video.paused) this.play();
    else this.pause();
  }

  play() {
    this.video.play().catch(e => console.log('Autoplay blocked:', e));
  }

  pause() {
    this.video.pause();
  }

  onPlay() {
    this.isPlaying = true;
    const playIcon = this.playerContainer.querySelector('.play-icon');
    const pauseIcons = this.playerContainer.querySelectorAll('.pause-icon');
    playIcon?.style.setProperty('display', 'none');
    pauseIcons.forEach(i => i.style.setProperty('display', 'block'));
  }

  onPause() {
    this.isPlaying = false;
    const playIcon = this.playerContainer.querySelector('.play-icon');
    const pauseIcons = this.playerContainer.querySelectorAll('.pause-icon');
    playIcon?.style.setProperty('display', 'block');
    pauseIcons.forEach(i => i.style.setProperty('display', 'none'));
  }

  setVolume(value) {
    const vol = Math.max(0, Math.min(100, value)) / 100;
    this.video.volume = vol;
    const volumeFill = this.playerContainer.querySelector('#volumeFill');
    if (volumeFill) volumeFill.style.width = (vol * 100) + '%';
    
    if (vol === 0) this.isMuted = true;
    else if (vol > 0) this.isMuted = false;
    this.updateVolumeIcon();
  }

  toggleMute() {
    if (this.video.volume > 0) {
      this.video.dataset.prevVolume = this.video.volume;
      this.setVolume(0);
      this.isMuted = true;
    } else {
      const prevVol = this.video.dataset.prevVolume || 1;
      this.setVolume(prevVol * 100);
      this.isMuted = false;
    }
    this.updateVolumeIcon();
  }

  updateVolumeIcon() {
    const highIcon = this.playerContainer.querySelector('.volume-high');
    const mutedIcon = this.playerContainer.querySelector('.volume-muted');
    if (this.video.volume === 0) {
      highIcon?.style.setProperty('display', 'none');
      mutedIcon?.style.setProperty('display', 'block');
    } else {
      highIcon?.style.setProperty('display', 'block');
      mutedIcon?.style.setProperty('display', 'none');
    }
  }

  skip(seconds) {
    this.video.currentTime = Math.max(0, Math.min(this.video.duration, this.video.currentTime + seconds));
  }

  seek(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const pos = (e.clientX - rect.left) / rect.width;
    this.video.currentTime = pos * this.video.duration;
  }

  updateProgress() {
    const percent = (this.video.currentTime / this.video.duration) * 100;
    const progressPlayed = this.playerContainer.querySelector('#progressPlayed');
    const progressHandle = this.playerContainer.querySelector('#progressHandle');
    if (progressPlayed) progressPlayed.style.width = percent + '%';
    if (progressHandle) progressHandle.style.left = percent + '%';
    this.updateTimeDisplay();
  }

  updateTimeDisplay() {
    const current = this.playerContainer.querySelector('#playerCurrentTime');
    const duration = this.playerContainer.querySelector('#playerDuration');
    if (current) current.textContent = this.formatTime(this.video.currentTime);
    if (duration) duration.textContent = this.formatTime(this.video.duration);
  }

  updateBuffered() {
    if (this.video.buffered.length > 0) {
      const bufferedEnd = this.video.buffered.end(this.video.buffered.length - 1);
      const percent = (bufferedEnd / this.video.duration) * 100;
      const progressBuffered = this.playerContainer.querySelector('#progressBuffered');
      if (progressBuffered) progressBuffered.style.width = percent + '%';
    }
  }

  onLoadedMetadata() {
    this.updateTimeDisplay();
    this.playerContainer.querySelector('#playerSpinner')?.classList.add('hidden');
  }

  onEnded() {
    // Video ended - can trigger next episode or similar
    console.log('Video ended');
  }

  onError() {
    const spinner = this.playerContainer.querySelector('#playerSpinner');
    if (spinner) {
      spinner.innerHTML = '<div style="text-align:center;padding:40px"><p style="color:#ff6b6b;margin-bottom:12px">Unable to load stream</p><p style="color:#8891b8;font-size:13px">Try another quality or check your connection</p></div>';
    }
  }

  setSpeed(speed) {
    this.playbackRate = parseFloat(speed);
    this.video.playbackRate = this.playbackRate;
    const speedBtn = this.playerContainer.querySelector('#speedBtn span');
    if (speedBtn) speedBtn.textContent = speed;
    this.playerContainer.querySelectorAll('.player-speed-menu .player-menu-item').forEach(item => {
      item.classList.toggle('player-menu-item-active', item.dataset.speed === speed);
    });
  }

  setQuality(quality) {
    this.currentQuality = quality;
    const qualityBtn = this.playerContainer.querySelector('#qualityBtn span');
    if (qualityBtn) qualityBtn.textContent = quality.toUpperCase();
    this.playerContainer.querySelectorAll('.player-quality-menu .player-menu-item').forEach(item => {
      item.classList.toggle('player-menu-item-active', item.dataset.quality === quality);
    });
  }

  togglePip() {
    if (!document.pictureInPictureEnabled) return;
    try {
      if (this.isPip) {
        document.exitPictureInPicture();
        this.isPip = false;
      } else {
        this.video.requestPictureInPicture();
        this.isPip = true;
      }
    } catch(e) {
      console.error('PiP error:', e);
    }
  }

  toggleFullscreen() {
    const wrapper = this.playerContainer.parentElement;
    if (!this.isFullscreen) {
      if (wrapper.requestFullscreen) {
        wrapper.requestFullscreen().catch(err => console.log(err));
      } else if (wrapper.webkitRequestFullscreen) {
        wrapper.webkitRequestFullscreen();
      }
      wrapper.classList.add('fullscreen');
      this.isFullscreen = true;
    } else {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      }
      wrapper.classList.remove('fullscreen');
      this.isFullscreen = false;
    }

    const fsIcon = this.playerContainer.querySelector('.fs-icon');
    const fsExitIcon = this.playerContainer.querySelector('.fs-exit-icon');
    if (this.isFullscreen) {
      fsIcon?.style.setProperty('display', 'none');
      fsExitIcon?.style.setProperty('display', 'block');
    } else {
      fsIcon?.style.setProperty('display', 'block');
      fsExitIcon?.style.setProperty('display', 'none');
    }
  }

  showControls() {
    this.playerContainer.classList.remove('controls-hidden');
    clearTimeout(this.controlsTimeoutId);
    if (this.isPlaying) {
      this.controlsTimeoutId = setTimeout(() => {
        this.playerContainer.classList.add('controls-hidden');
      }, this.options.controlsTimeout);
    }
  }

  hideControls() {
    if (this.isPlaying) {
      this.playerContainer.classList.add('controls-hidden');
    }
  }

  formatTime(seconds) {
    if (!seconds || isNaN(seconds)) return '0:00';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    if (h > 0) {
      return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  load(src) {
    this.video.src = src;
    this.video.load();
  }

  destroy() {
    if (this.video) {
      this.video.pause();
      this.video.src = '';
    }
    this.playerContainer?.remove();
  }
}

// Export for use
if (typeof window !== 'undefined') {
  window.ZynemaPlayer = ZynemaPlayer;
}
