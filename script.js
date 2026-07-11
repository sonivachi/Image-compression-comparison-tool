(function(){
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('fileInput');
  const workspace = document.getElementById('workspace');
  const changeFileBtn = document.getElementById('changeFileBtn');
  const fileNameEl = document.getElementById('fileName');
  const formatSelect = document.getElementById('formatSelect');
  const qualitySlider = document.getElementById('qualitySlider');
  const qualityValue = document.getElementById('qualityValue');
  const downloadBtn = document.getElementById('downloadBtn');

  const imgOriginal = document.getElementById('imgOriginal');
  const imgCompressed = document.getElementById('imgCompressed');
  const compareViewport = document.getElementById('compareViewport');
  const compareClip = document.getElementById('compareClip');
  const compareDivider = document.getElementById('compareDivider');

  const metricOriginalSize = document.getElementById('metricOriginalSize');
  const metricCompressedSize = document.getElementById('metricCompressedSize');
  const metricRatio = document.getElementById('metricRatio');
  const metricSaved = document.getElementById('metricSaved');
  const metricDimensions = document.getElementById('metricDimensions');
  const metricQuality = document.getElementById('metricQuality');
  const metricPSNR = document.getElementById('metricPSNR');
  const qualityBarFill = document.getElementById('qualityBarFill');

  const MAX_DIMENSION = 2600; // cap for performance on very large photos

  let state = {
    originalFile: null,
    originalImg: null,
    originalName: '',
    originalExt: '',
    originalSize: 0,
    width: 0,
    height: 0,
    compressedBlob: null,
    compressedURL: null,
    debounceTimer: null
  };

  // ---------- Upload handling ----------
  dropzone.addEventListener('click', () => fileInput.click());
  changeFileBtn.addEventListener('click', () => fileInput.click());

  ['dragenter','dragover'].forEach(evt => {
    dropzone.addEventListener(evt, e => {
      e.preventDefault(); e.stopPropagation();
      dropzone.classList.add('drag-over');
    });
  });
  ['dragleave','drop'].forEach(evt => {
    dropzone.addEventListener(evt, e => {
      e.preventDefault(); e.stopPropagation();
      dropzone.classList.remove('drag-over');
    });
  });
  dropzone.addEventListener('drop', e => {
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  });
  fileInput.addEventListener('change', e => {
    const file = e.target.files[0];
    if (file) handleFile(file);
    fileInput.value = '';
  });

  function handleFile(file){
    if (!file.type.startsWith('image/')) {
      alert('Please choose an image file.');
      return;
    }
    state.originalFile = file;
    state.originalSize = file.size;
    state.originalName = file.name.replace(/\.[^/.]+$/, '');

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      state.originalImg = img;
      state.width = img.naturalWidth;
      state.height = img.naturalHeight;

      imgOriginal.src = url;
      fileNameEl.textContent = file.name;
      metricOriginalSize.textContent = formatBytes(state.originalSize);
      metricDimensions.textContent = state.width + ' × ' + state.height;

      workspace.classList.remove('hidden');
      downloadBtn.disabled = false;
      compress();
    };
    img.onerror = () => alert('Could not load that image.');
    img.src = url;
  }

  // ---------- Quality slider ----------
  qualitySlider.addEventListener('input', () => {
    qualityValue.textContent = qualitySlider.value;
    clearTimeout(state.debounceTimer);
    state.debounceTimer = setTimeout(compress, 120);
  });
  formatSelect.addEventListener('change', compress);

  // ---------- Compression ----------
  function compress(){
    if (!state.originalImg) return;

    let w = state.width, h = state.height;
    if (Math.max(w, h) > MAX_DIMENSION) {
      const scale = MAX_DIMENSION / Math.max(w, h);
      w = Math.round(w * scale);
      h = Math.round(h * scale);
    }

    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(state.originalImg, 0, 0, w, h);

    const format = formatSelect.value;
    const quality = parseInt(qualitySlider.value, 10) / 100;

    canvas.toBlob(blob => {
      if (!blob) return;
      if (state.compressedURL) URL.revokeObjectURL(state.compressedURL);
      state.compressedBlob = blob;
      state.compressedURL = URL.createObjectURL(blob);

      const compressedImg = new Image();
      compressedImg.onload = () => {
        imgCompressed.src = state.compressedURL;
        updateMetrics(blob, canvas, compressedImg, w, h);
      };
      compressedImg.src = state.compressedURL;
    }, format, quality);
  }

  function updateMetrics(blob, originalCanvas, compressedImg, w, h){
    const compressedSize = blob.size;
    const ratio = state.originalSize / compressedSize;
    const savedPct = (1 - compressedSize / state.originalSize) * 100;

    metricCompressedSize.textContent = formatBytes(compressedSize);
    metricRatio.textContent = ratio.toFixed(2) + ' : 1';
    metricSaved.textContent = (savedPct >= 0 ? savedPct.toFixed(1) : '0.0') + '%';
    metricSaved.style.color = savedPct >= 0 ? 'var(--accent)' : 'var(--danger)';

    // Estimate quality loss via downsampled PSNR
    const sampleSize = 160;
    const sw = Math.max(1, Math.round(sampleSize));
    const sh = Math.max(1, Math.round(sampleSize * (h / w)));

    const cA = document.createElement('canvas'); cA.width = sw; cA.height = sh;
    const ctxA = cA.getContext('2d');
    ctxA.drawImage(originalCanvas, 0, 0, sw, sh);
    const dataA = ctxA.getImageData(0, 0, sw, sh).data;

    const cB = document.createElement('canvas'); cB.width = sw; cB.height = sh;
    const ctxB = cB.getContext('2d');
    ctxB.drawImage(compressedImg, 0, 0, sw, sh);
    const dataB = ctxB.getImageData(0, 0, sw, sh).data;

    let sumSq = 0;
    const n = dataA.length;
    for (let i = 0; i < n; i += 4) {
      const dr = dataA[i] - dataB[i];
      const dg = dataA[i+1] - dataB[i+1];
      const db = dataA[i+2] - dataB[i+2];
      sumSq += dr*dr + dg*dg + db*db;
    }
    const mse = sumSq / (sw * sh * 3);
    let psnr = mse === 0 ? Infinity : 10 * Math.log10((255*255) / mse);

    let label, barPct;
    if (!isFinite(psnr) || psnr >= 45) { label = 'Negligible — visually lossless'; barPct = 100; }
    else if (psnr >= 35) { label = 'Minor — hard to notice'; barPct = 75; }
    else if (psnr >= 25) { label = 'Visible — noticeable on close inspection'; barPct = 45; }
    else { label = 'Significant — clearly softer / blockier'; barPct = 15; }

    metricQuality.textContent = label;
    metricPSNR.textContent = isFinite(psnr) ? 'PSNR ≈ ' + psnr.toFixed(1) + ' dB' : 'identical to original';
    qualityBarFill.style.width = barPct + '%';
  }

  // ---------- Before / after divider ----------
  let dragging = false;

  function setDivider(clientX){
    const rect = compareViewport.getBoundingClientRect();
    let pct = ((clientX - rect.left) / rect.width) * 100;
    pct = Math.max(0, Math.min(100, pct));
    compareClip.style.clipPath = 'inset(0 0 0 ' + pct + '%)';
    compareDivider.style.left = pct + '%';
  }

  compareDivider.addEventListener('pointerdown', e => { dragging = true; e.preventDefault(); });
  compareViewport.addEventListener('pointerdown', e => { dragging = true; setDivider(e.clientX); });
  window.addEventListener('pointermove', e => { if (dragging) setDivider(e.clientX); });
  window.addEventListener('pointerup', () => { dragging = false; });

  // ---------- Download ----------
  downloadBtn.addEventListener('click', () => {
    if (!state.compressedBlob) return;
    const ext = formatSelect.value === 'image/webp' ? 'webp' : 'jpg';
    const a = document.createElement('a');
    a.href = state.compressedURL;
    a.download = state.originalName + '-q' + qualitySlider.value + '.' + ext;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  });

  // ---------- Utils ----------
  function formatBytes(bytes){
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024*1024) return (bytes/1024).toFixed(1) + ' KB';
    return (bytes/(1024*1024)).toFixed(2) + ' MB';
  }
})();