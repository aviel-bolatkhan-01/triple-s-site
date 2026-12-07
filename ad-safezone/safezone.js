(function (globalScope) {
  'use strict';

  const PRESETS = [
    {
      id: 'reels-9-16',
      name: 'Meta Reels & IG Stories',
      shortName: 'Reels / Stories',
      aspectLabel: '9:16',
      width: 1080,
      height: 1920,
      blocked: { top: 270, bottom: 672, left: 65, right: 130 },
      zoneLabels: {
        top: 'Profile header & status bar (270px)',
        bottom: 'Caption, CTA button & Sponsored tag (672px)',
        right: 'Like / Comment / Share rail (130px)',
        left: 'Left edge safety margin (65px)'
      },
      notes: 'Keep primary headlines, product shots, and offer badges inside the central 885×978px window so Reels & Stories UI overlays never cover your CTA.'
    },
    {
      id: 'tiktok-9-16',
      name: 'TikTok In-Feed Ads',
      shortName: 'TikTok',
      aspectLabel: '9:16',
      width: 1080,
      height: 1920,
      blocked: { top: 216, bottom: 576, left: 60, right: 162 },
      zoneLabels: {
        top: 'Following / For You tabs & search (216px)',
        bottom: 'Handle, caption, CTA bar & audio ticker (576px)',
        right: 'Creator avatar & engagement rail (162px)',
        left: 'Left edge safety margin (60px)'
      },
      notes: 'TikTok has the widest right-hand engagement rail (162px). Avoid right-aligned captions or pricing badges.'
    },
    {
      id: 'shorts-9-16',
      name: 'YouTube Shorts Ads',
      shortName: 'YT Shorts',
      aspectLabel: '9:16',
      width: 1080,
      height: 1920,
      blocked: { top: 240, bottom: 540, left: 60, right: 160 },
      zoneLabels: {
        top: 'Shorts header & search icons (240px)',
        bottom: 'Channel handle, Subscribe & CTA card (540px)',
        right: 'Like / Dislike / Comment / Remix rail (160px)',
        left: 'Left edge safety margin (60px)'
      },
      notes: 'YouTube Shorts places a prominent Subscribe + CTA overlay at the lower third; keep subtitles above the bottom 540px zone.'
    },
    {
      id: 'feed-4-5',
      name: 'Meta & IG Feed Portrait',
      shortName: 'Feed 4:5',
      aspectLabel: '4:5',
      width: 1080,
      height: 1350,
      blocked: { top: 60, bottom: 135, left: 60, right: 60 },
      zoneLabels: {
        top: 'Top edge crop margin (60px)',
        bottom: 'Carousel dots, mute icon & tag badges (135px)',
        right: 'Right edge safety margin (60px)',
        left: 'Left edge safety margin (60px)'
      },
      notes: '4:5 portrait captures maximum mobile feed height. Keep corner badges clear of the bottom 135px where audio and carousel icons appear.'
    },
    {
      id: 'feed-1-1',
      name: 'Feed Square (Meta / LinkedIn)',
      shortName: 'Feed 1:1',
      aspectLabel: '1:1',
      width: 1080,
      height: 1080,
      blocked: { top: 54, bottom: 98, left: 54, right: 54 },
      zoneLabels: {
        top: 'Top edge safety margin (54px)',
        bottom: 'Bottom carousel & audio corner icons (98px)',
        right: 'Right edge safety margin (54px)',
        left: 'Left edge safety margin (54px)'
      },
      notes: 'Universal 1:1 square placement across Meta Feed, Audience Network, and LinkedIn. Maintain at least 5% edge padding.'
    }
  ];

  function getPresetById(id) {
    return PRESETS.find((p) => p.id === id) || PRESETS[0];
  }

  function computeSafeZoneRect(preset) {
    const x = preset.blocked.left;
    const y = preset.blocked.top;
    const width = preset.width - preset.blocked.left - preset.blocked.right;
    const height = preset.height - preset.blocked.top - preset.blocked.bottom;
    const totalArea = preset.width * preset.height;
    const safeArea = Math.max(0, width) * Math.max(0, height);
    const safeAreaPct = Math.round((safeArea / totalArea) * 1000) / 10;
    const blockedAreaPct = Math.round((100 - safeAreaPct) * 10) / 10;
    return { x, y, width, height, safeAreaPct, blockedAreaPct };
  }

  function clamp01(v) {
    return Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0.5));
  }

  function computeCoverCrop(srcW, srcH, dstW, dstH, focusX = 0.5, focusY = 0.5) {
    if (srcW <= 0 || srcH <= 0 || dstW <= 0 || dstH <= 0) {
      throw new Error('Source and destination dimensions must be positive numbers');
    }
    const fx = clamp01(focusX);
    const fy = clamp01(focusY);
    const srcAspect = srcW / srcH;
    const dstAspect = dstW / dstH;

    let sx = 0;
    let sy = 0;
    let sw = srcW;
    let sh = srcH;
    let croppedAxis = 'none';

    if (Math.abs(srcAspect - dstAspect) > 1e-6) {
      if (srcAspect > dstAspect) {
        sw = srcH * dstAspect;
        sx = (srcW - sw) * fx;
        croppedAxis = 'horizontal';
      } else {
        sh = srcW / dstAspect;
        sy = (srcH - sh) * fy;
        croppedAxis = 'vertical';
      }
    }

    const scale = dstW / sw;
    const croppedAreaPct = Math.round((1 - (sw * sh) / (srcW * srcH)) * 1000) / 10;

    return {
      sx: Math.round(sx * 100) / 100,
      sy: Math.round(sy * 100) / 100,
      sw: Math.round(sw * 100) / 100,
      sh: Math.round(sh * 100) / 100,
      scale: Math.round(scale * 1000) / 1000,
      croppedAxis,
      croppedAreaPct: Math.max(0, croppedAreaPct)
    };
  }

  function computeContainFit(srcW, srcH, dstW, dstH) {
    if (srcW <= 0 || srcH <= 0 || dstW <= 0 || dstH <= 0) {
      throw new Error('Source and destination dimensions must be positive numbers');
    }
    const scale = Math.min(dstW / srcW, dstH / srcH);
    const dw = srcW * scale;
    const dh = srcH * scale;
    const dx = (dstW - dw) / 2;
    const dy = (dstH - dh) / 2;
    return {
      dx: Math.round(dx * 100) / 100,
      dy: Math.round(dy * 100) / 100,
      dw: Math.round(dw * 100) / 100,
      dh: Math.round(dh * 100) / 100,
      scale: Math.round(scale * 1000) / 1000
    };
  }

  function evaluateCreativeWarnings(preset, srcW, srcH, fitMode, zoneScores) {
    const warnings = [];
    const crop = computeCoverCrop(srcW, srcH, preset.width, preset.height);

    if (fitMode === 'cover' && crop.croppedAreaPct >= 15) {
      warnings.push({
        level: 'warn',
        zone: 'Aspect Ratio Crop',
        message: `${crop.croppedAreaPct}% of the source image is cropped (${crop.croppedAxis}) to fill ${preset.aspectLabel}. Use focal sliders or switch to Contain if edges hold text.`
      });
    }

    const upscaleRatio = fitMode === 'cover' ? crop.scale : computeContainFit(srcW, srcH, preset.width, preset.height).scale;
    if (upscaleRatio > 1.25) {
      warnings.push({
        level: 'warn',
        zone: 'Resolution Upscale',
        message: `Source (${srcW}×${srcH}) is upscaled ${upscaleRatio.toFixed(2)}× to reach ${preset.width}×${preset.height}. Export a higher-resolution master to avoid blur.`
      });
    }

    if (zoneScores) {
      if (zoneScores.top > 0.03) {
        warnings.push({
          level: 'danger',
          zone: 'Top UI Overlap',
          message: `High-contrast visual/text detail detected in top ${preset.blocked.top}px (${preset.zoneLabels.top}).`
        });
      }
      if (zoneScores.bottom > 0.025) {
        warnings.push({
          level: 'danger',
          zone: 'Bottom CTA / Caption Overlap',
          message: `High-contrast visual/text detail detected in bottom ${preset.blocked.bottom}px (${preset.zoneLabels.bottom}).`
        });
      }
      if (zoneScores.right > 0.035) {
        warnings.push({
          level: 'danger',
          zone: 'Right Action-Rail Overlap',
          message: `High-contrast detail detected in right ${preset.blocked.right}px (${preset.zoneLabels.right}).`
        });
      }
    }

    if (warnings.length === 0) {
      warnings.push({
        level: 'ok',
        zone: 'Safe-Zone Check Passed',
        message: `No major crop loss, upscaling, or high-contrast UI overlap detected for ${preset.name} (${preset.width}×${preset.height}).`
      });
    }

    return warnings;
  }

  const api = {
    PRESETS,
    getPresetById,
    computeSafeZoneRect,
    computeCoverCrop,
    computeContainFit,
    evaluateCreativeWarnings
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (globalScope) {
    globalScope.TripleSSafeZone = api;
  }

  // Browser UI Controller
  if (typeof document === 'undefined') {
    return;
  }

  function createBuiltInSampleImage(variant) {
    const c = document.createElement('canvas');
    c.width = 1080;
    c.height = 1920;
    const ctx = c.getContext('2d');

    // Modern clean performance-ad background gradient
    const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
    grad.addColorStop(0, '#0C1E16');
    grad.addColorStop(0.55, '#133726');
    grad.addColorStop(1, '#0B1A13');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1920);

    // Subtle radial glow
    const glow = ctx.createRadialGradient(540, 760, 40, 540, 760, 560);
    glow.addColorStop(0, 'rgba(23, 160, 94, 0.34)');
    glow.addColorStop(1, 'rgba(23, 160, 94, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1080, 1920);

    // Eyebrow pill inside safe zone
    ctx.fillStyle = 'rgba(23, 160, 94, 0.22)';
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 3;
    roundRect(ctx, 290, 360, 500, 62, 31);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#A7F3D0';
    ctx.font = '700 28px Manrope, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SAMPLE PERFORMANCE AD', 540, 401);

    // Main headline inside safe zone
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 84px Manrope, system-ui, sans-serif';
    ctx.fillText('STOP LOSING', 540, 545);
    ctx.fillStyle = '#4ADE80';
    ctx.fillText('CONVERSIONS', 540, 642);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('TO BAD PIXELS', 540, 739);

    // Central product/dashboard card inside safe zone
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, 130, 810, 760, 340, 28);
    ctx.fill();
    ctx.fillStyle = '#0E1F17';
    ctx.font = '800 34px Manrope, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Event Match Quality Audit', 175, 882);
    ctx.fillStyle = '#5C7166';
    ctx.font = '600 26px Manrope, system-ui, sans-serif';
    ctx.fillText('UUIDv4 Deduplication + sGTM Check', 175, 926);

    // Three metric chips inside card
    const chips = [
      ['PIXEL', 'VERIFIED', '#17A05E'],
      ['DEDUP', 'UUIDv4', '#0E7A45'],
      ['SETUP', '15 MIN', '#0E1F17']
    ];
    chips.forEach(([lbl, val, col], idx) => {
      const cx = 175 + idx * 230;
      ctx.fillStyle = '#EAF4EE';
      roundRect(ctx, cx, 968, 205, 135, 18);
      ctx.fill();
      ctx.fillStyle = '#5C7166';
      ctx.font = '700 22px monospace';
      ctx.fillText(lbl, cx + 22, 1012);
      ctx.fillStyle = col;
      ctx.font = '800 34px Manrope, system-ui, sans-serif';
      ctx.fillText(val, cx + 22, 1068);
    });

    if (variant === 'unsafe') {
      // Deliberately place a bottom CTA badge inside the blocked Reels/TikTok caption zone
      ctx.fillStyle = '#F59E0B';
      roundRect(ctx, 180, 1490, 720, 118, 22);
      ctx.fill();
      ctx.fillStyle = '#0E1F17';
      ctx.font = '800 42px Manrope, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CLAIM 50% OFF TODAY →', 540, 1564);
    } else {
      // Safe CTA pill just above bottom UI zone
      ctx.fillStyle = '#17A05E';
      roundRect(ctx, 200, 1175, 620, 82, 18);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 34px Manrope, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RUN FREE PIXEL AUDIT →', 510, 1228);
    }

    return c;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function measureZoneContrast(canvas, preset) {
    // Downsample to 180px wide for instant edge-density inspection
    const scale = 180 / preset.width;
    const sw = Math.round(preset.width * scale);
    const sh = Math.round(preset.height * scale);
    const tmp = document.createElement('canvas');
    tmp.width = sw;
    tmp.height = sh;
    const tctx = tmp.getContext('2d');
    tctx.drawImage(canvas, 0, 0, sw, sh);
    const img = tctx.getImageData(0, 0, sw, sh).data;

    function edgeDensity(x0, y0, x1, y1) {
      const ix0 = Math.max(1, Math.floor(x0 * scale));
      const iy0 = Math.max(1, Math.floor(y0 * scale));
      const ix1 = Math.min(sw - 2, Math.ceil(x1 * scale));
      const iy1 = Math.min(sh - 2, Math.ceil(y1 * scale));
      let edges = 0;
      let total = 0;
      for (let y = iy0; y < iy1; y++) {
        for (let x = ix0; x < ix1; x++) {
          const i = (y * sw + x) * 4;
          const r = (y * sw + (x + 1)) * 4;
          const d = ((y + 1) * sw + x) * 4;
          const lum = 0.299 * img[i] + 0.587 * img[i + 1] + 0.114 * img[i + 2];
          const lumR = 0.299 * img[r] + 0.587 * img[r + 1] + 0.114 * img[r + 2];
          const lumD = 0.299 * img[d] + 0.587 * img[d + 1] + 0.114 * img[d + 2];
          if (Math.abs(lum - lumR) + Math.abs(lum - lumD) > 28) edges++;
          total++;
        }
      }
      return total > 0 ? edges / total : 0;
    }

    return {
      top: edgeDensity(0, 0, preset.width, preset.blocked.top),
      bottom: edgeDensity(0, preset.height - preset.blocked.bottom, preset.width, preset.height),
      right: edgeDensity(preset.width - preset.blocked.right, preset.blocked.top, preset.width, preset.height - preset.blocked.bottom)
    };
  }

  function initApp() {
    const canvas = document.getElementById('preview-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const presetTabs = document.getElementById('preset-tabs');
    const fileInput = document.getElementById('file-input');
    const dropZone = document.getElementById('drop-zone');
    const fitSelect = document.getElementById('fit-mode');
    const bgColorInput = document.getElementById('pad-color');
    const showOverlayEl = document.getElementById('show-overlay');
    const opacityEl = document.getElementById('overlay-opacity');
    const focusXEl = document.getElementById('focus-x');
    const focusYEl = document.getElementById('focus-y');
    const loadSafeSampleBtn = document.getElementById('btn-sample-safe');
    const loadUnsafeSampleBtn = document.getElementById('btn-sample-unsafe');
    const exportCleanBtn = document.getElementById('btn-export-clean');
    const exportGuideBtn = document.getElementById('btn-export-guide');

    const specTitleEl = document.getElementById('spec-title');
    const specDimsEl = document.getElementById('spec-dims');
    const specSafeEl = document.getElementById('spec-safe');
    const specNoteEl = document.getElementById('spec-note');
    const warningsListEl = document.getElementById('warnings-list');
    const sourceMetaEl = document.getElementById('source-meta');

    const state = {
      presetId: 'reels-9-16',
      fitMode: 'cover',
      padColor: '#0E1F17',
      showOverlay: true,
      overlayOpacity: 0.48,
      focusX: 0.5,
      focusY: 0.5,
      sourceName: 'sample-unsafe-cta-ad.png (built-in demo)',
      sourceImage: createBuiltInSampleImage('unsafe')
    };

    // Render preset buttons
    PRESETS.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-btn' + (p.id === state.presetId ? ' active' : '');
      btn.dataset.preset = p.id;
      btn.innerHTML = `<strong>${p.shortName}</strong><span>${p.width}×${p.height} (${p.aspectLabel})</span>`;
      btn.addEventListener('click', () => {
        state.presetId = p.id;
        Array.from(presetTabs.querySelectorAll('.preset-btn')).forEach((b) =>
          b.classList.toggle('active', b.dataset.preset === p.id)
        );
        render();
      });
      presetTabs.appendChild(btn);
    });

    function drawCreativeToCanvas(targetCanvas, preset, includeOverlay) {
      targetCanvas.width = preset.width;
      targetCanvas.height = preset.height;
      const tctx = targetCanvas.getContext('2d');
      tctx.fillStyle = state.padColor;
      tctx.fillRect(0, 0, preset.width, preset.height);

      const src = state.sourceImage;
      const srcW = src.naturalWidth || src.width;
      const srcH = src.naturalHeight || src.height;

      if (state.fitMode === 'cover') {
        const crop = computeCoverCrop(srcW, srcH, preset.width, preset.height, state.focusX, state.focusY);
        tctx.drawImage(src, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, preset.width, preset.height);
      } else {
        const fit = computeContainFit(srcW, srcH, preset.width, preset.height);
        tctx.drawImage(src, 0, 0, srcW, srcH, fit.dx, fit.dy, fit.dw, fit.dh);
      }

      const zoneScores = measureZoneContrast(targetCanvas, preset);

      if (includeOverlay) {
        const safe = computeSafeZoneRect(preset);
        const alpha = state.overlayOpacity;
        tctx.fillStyle = `rgba(220, 38, 38, ${alpha})`;

        // Top blocked band
        tctx.fillRect(0, 0, preset.width, preset.blocked.top);
        // Bottom blocked band
        tctx.fillRect(0, preset.height - preset.blocked.bottom, preset.width, preset.blocked.bottom);
        // Left blocked band (between top and bottom)
        tctx.fillRect(0, preset.blocked.top, preset.blocked.left, safe.height);
        // Right blocked band (between top and bottom)
        tctx.fillRect(preset.width - preset.blocked.right, preset.blocked.top, preset.blocked.right, safe.height);

        // Crisp green safe-zone border
        tctx.strokeStyle = '#22C55E';
        tctx.lineWidth = 6;
        tctx.setLineDash([18, 12]);
        tctx.strokeRect(safe.x, safe.y, safe.width, safe.height);
        tctx.setLineDash([]);

        // Overlay labels
        tctx.fillStyle = 'rgba(255,255,255,0.95)';
        tctx.font = '700 28px JetBrains Mono, monospace';
        tctx.textAlign = 'center';
        if (preset.blocked.top >= 120) {
          tctx.fillText(`BLOCKED TOP UI (${preset.blocked.top}px)`, preset.width / 2, preset.blocked.top / 2 + 10);
        }
        if (preset.blocked.bottom >= 140) {
          tctx.fillText(
            `BLOCKED CAPTION & CTA (${preset.blocked.bottom}px)`,
            preset.width / 2,
            preset.height - 84
          );
        }

        // Safe zone badge
        tctx.fillStyle = 'rgba(14, 31, 23, 0.85)';
        roundRect(tctx, safe.x + 18, safe.y + 18, 390, 52, 10);
        tctx.fill();
        tctx.fillStyle = '#86EFAC';
        tctx.font = '700 24px JetBrains Mono, monospace';
        tctx.textAlign = 'left';
        tctx.fillText(`SAFE ZONE: ${safe.width}×${safe.height}px`, safe.x + 34, safe.y + 52);
      }

      return zoneScores;
    }

    function render() {
      const preset = getPresetById(state.presetId);
      const safe = computeSafeZoneRect(preset);
      const srcW = state.sourceImage.naturalWidth || state.sourceImage.width;
      const srcH = state.sourceImage.naturalHeight || state.sourceImage.height;

      const zoneScores = drawCreativeToCanvas(canvas, preset, state.showOverlay);

      specTitleEl.textContent = `${preset.name} (${preset.aspectLabel})`;
      specDimsEl.textContent = `${preset.width} × ${preset.height} px`;
      specSafeEl.textContent = `${safe.width} × ${safe.height} px (${safe.safeAreaPct}% safe / ${safe.blockedAreaPct}% UI-blocked)`;
      specNoteEl.textContent = preset.notes;
      sourceMetaEl.textContent = `Loaded: ${state.sourceName} (${srcW}×${srcH}px)`;

      const warnings = evaluateCreativeWarnings(preset, srcW, srcH, state.fitMode, zoneScores);
      warningsListEl.innerHTML = warnings
        .map(
          (w) =>
            `<li class="warn-item warn-item--${w.level}"><strong>${w.zone}:</strong> ${w.message}</li>`
        )
        .join('');
    }

    function loadFile(file) {
      if (!file || !file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          state.sourceImage = img;
          state.sourceName = file.name;
          render();
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    }

    fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) loadFile(e.target.files[0]);
    });

    dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropZone.classList.add('dragover');
    });
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('dragover');
      if (e.dataTransfer.files && e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]);
    });

    fitSelect.addEventListener('change', () => {
      state.fitMode = fitSelect.value;
      render();
    });
    bgColorInput.addEventListener('input', () => {
      state.padColor = bgColorInput.value;
      render();
    });
    showOverlayEl.addEventListener('change', () => {
      state.showOverlay = showOverlayEl.checked;
      render();
    });
    opacityEl.addEventListener('input', () => {
      state.overlayOpacity = Number(opacityEl.value);
      render();
    });
    focusXEl.addEventListener('input', () => {
      state.focusX = Number(focusXEl.value);
      render();
    });
    focusYEl.addEventListener('input', () => {
      state.focusY = Number(focusYEl.value);
      render();
    });

    loadSafeSampleBtn.addEventListener('click', () => {
      state.sourceImage = createBuiltInSampleImage('safe');
      state.sourceName = 'sample-safe-ad.png (built-in demo)';
      render();
    });
    loadUnsafeSampleBtn.addEventListener('click', () => {
      state.sourceImage = createBuiltInSampleImage('unsafe');
      state.sourceName = 'sample-unsafe-cta-ad.png (built-in demo)';
      render();
    });

    function triggerDownload(includeOverlay) {
      const preset = getPresetById(state.presetId);
      const outCanvas = document.createElement('canvas');
      drawCreativeToCanvas(outCanvas, preset, includeOverlay);
      const link = document.createElement('a');
      const suffix = includeOverlay ? 'safezone-guide' : 'export';
      link.download = `triples-${preset.id}-${preset.width}x${preset.height}-${suffix}.png`;
      link.href = outCanvas.toDataURL('image/png');
      link.click();
    }

    exportCleanBtn.addEventListener('click', () => triggerDownload(false));
    exportGuideBtn.addEventListener('click', () => triggerDownload(true));

    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
