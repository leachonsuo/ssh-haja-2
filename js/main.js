// ============ Main Application ============
const App = (() => {
  // State
  let state = {
    widthMeters: 50,
    heightMeters: 50,
    centerLatLng: L.latLng(MapModule.DEFAULT_CENTER.lat, MapModule.DEFAULT_CENTER.lng),
    rotationDeg: 0,
    weather: 'clear',
    temperatureC: 25,
    lossPercent: 14,
    isDarkMode: false // Default: light mode
  };
  let previewGeometry = null;
  let isPreviewDragging = false;
  let previewDragGeometry = null;

  // DOM Elements
  const elements = {
    widthRange: null,
    widthNumber: null,
    heightRange: null,
    heightNumber: null,
    weatherSelect: null,
    temperatureNumber: null,
    lossNumber: null,
    areaVal: null,
    energyVal: null,
    footballVal: null,
    billVal: null,
    performanceRatioVal: null,
    comparativeList: null,
    factorX: null,
    previewCanvas: null,
    previewCanvasWrapper: null,
    themeToggle: null,
    insightGuideBtn: null,
    insightInfoBtn: null,
    insightCloseBtn: null,
    insightPanel: null,
    insightBackdrop: null,
    recenterBtn: null,
    resetBtn: null,
    sendBtn: null,
    toastRoot: null
  };

  function initDOM() {
    elements.widthRange = document.getElementById('widthRange');
    elements.widthNumber = document.getElementById('widthNumber');
    elements.heightRange = document.getElementById('heightRange');
    elements.heightNumber = document.getElementById('heightNumber');
    elements.weatherSelect = document.getElementById('weatherSelect');
    elements.temperatureNumber = document.getElementById('temperatureNumber');
    elements.lossNumber = document.getElementById('lossNumber');
    elements.areaVal = document.getElementById('areaVal');
    elements.energyVal = document.getElementById('energyVal');
    elements.footballVal = document.getElementById('footballVal');
    elements.billVal = document.getElementById('billVal');
    elements.performanceRatioVal = document.getElementById('performanceRatioVal');
    elements.comparativeList = document.getElementById('comparativeList');
    elements.factorX = document.getElementById('factorX');
    elements.previewCanvas = document.getElementById('previewCanvas');
    elements.previewCanvasWrapper = elements.previewCanvas?.parentElement;
    elements.themeToggle = document.getElementById('themeToggle');
    elements.insightGuideBtn = document.getElementById('insightGuideBtn');
    elements.insightInfoBtn = document.getElementById('insightInfoBtn');
    elements.insightCloseBtn = document.getElementById('insightCloseBtn');
    elements.insightPanel = document.getElementById('insightPanel');
    elements.insightBackdrop = document.getElementById('insightBackdrop');
    elements.recenterBtn = document.getElementById('recenterBtn');
    elements.resetBtn = document.getElementById('resetBtn');
    elements.sendBtn = document.getElementById('sendBtn');
    elements.toastRoot = document.getElementById('toastRoot');
  }

  function setupEventListeners() {
    // Width slider/number sync
    elements.widthRange.addEventListener('input', (e) => {
      elements.widthNumber.value = e.target.value;
      onDimensionChange(Number(e.target.value), null);
    });
    
    elements.widthNumber.addEventListener('change', (e) => {
      const v = normalizeDimension(e.target.value);
      elements.widthRange.value = Math.min(v, +elements.widthRange.max);
      elements.widthNumber.value = v;
      onDimensionChange(v, null);
    });

    // Height slider/number sync
    elements.heightRange.addEventListener('input', (e) => {
      elements.heightNumber.value = e.target.value;
      onDimensionChange(null, Number(e.target.value));
    });
    
    elements.heightNumber.addEventListener('change', (e) => {
      const v = normalizeDimension(e.target.value);
      elements.heightRange.value = Math.min(v, +elements.heightRange.max);
      elements.heightNumber.value = v;
      onDimensionChange(null, v);
    });

    elements.weatherSelect.addEventListener('change', (e) => {
      state.weather = e.target.value;
      updateMapShapes();
      computeAndRender();
    });

    elements.temperatureNumber.addEventListener('change', (e) => {
      state.temperatureC = normalizeSignedNumber(e.target.value, 25);
      elements.temperatureNumber.value = state.temperatureC;
      updateMapShapes();
      computeAndRender();
    });

    elements.lossNumber.addEventListener('change', (e) => {
      state.lossPercent = Math.min(Math.max(0, normalizeSignedNumber(e.target.value, 14)), 80);
      elements.lossNumber.value = state.lossPercent;
      updateMapShapes();
      computeAndRender();
    });

    // Theme toggle
    elements.themeToggle.addEventListener('click', toggleTheme);
    elements.insightGuideBtn?.addEventListener('click', openInsightPanel);
    elements.insightInfoBtn?.addEventListener('click', openInsightPanel);
    elements.insightCloseBtn?.addEventListener('click', closeInsightPanel);
    elements.insightBackdrop?.addEventListener('click', closeInsightPanel);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeInsightPanel();
    });

    // Buttons
    elements.recenterBtn.addEventListener('click', () => {
      const center = MapModule.DEFAULT_CENTER;
      state.centerLatLng = L.latLng(center.lat, center.lng);
      MapModule.setCenter(center.lat, center.lng);
      updateMapShapes();
    });

    elements.resetBtn.addEventListener('click', () => {
      state.widthMeters = 50;
      state.heightMeters = 50;
      const center = MapModule.DEFAULT_CENTER;
      state.centerLatLng = L.latLng(center.lat, center.lng);
      state.rotationDeg = 0;
      state.weather = 'clear';
      state.temperatureC = 25;
      state.lossPercent = 14;
      elements.widthRange.value = 50;
      elements.heightRange.value = 50;
      elements.widthNumber.value = 50;
      elements.heightNumber.value = 50;
      elements.weatherSelect.value = state.weather;
      elements.temperatureNumber.value = state.temperatureC;
      elements.lossNumber.value = state.lossPercent;
      MapModule.setCenter(center.lat, center.lng);
      updateMapShapes();
      computeAndRender();
      drawPreview();
    });

    if (elements.sendBtn) {
      elements.sendBtn.addEventListener('click', sendToFirebase);
    }

    setupPreviewDragEvents();
  }

  function onDimensionChange(w, h, newCenter, newRotationDeg) {
    if (w !== null) state.widthMeters = Math.max(1, w);
    if (h !== null) state.heightMeters = Math.max(1, h);
    if (newCenter) state.centerLatLng = newCenter;
    if (newRotationDeg !== undefined && newRotationDeg !== null) state.rotationDeg = newRotationDeg;

    // Update all inputs
    elements.widthRange.value = Math.min(Math.round(state.widthMeters), +elements.widthRange.max);
    elements.widthNumber.value = Math.round(state.widthMeters);
    elements.heightRange.value = Math.min(Math.round(state.heightMeters), +elements.heightRange.max);
    elements.heightNumber.value = Math.round(state.heightMeters);

    updateMapShapes();
    computeAndRender();
    drawPreview();
  }

  function normalizeDimension(value) {
    const numberValue = Number(value);
    if (!Number.isFinite(numberValue)) return 1;
    return Math.max(1, numberValue);
  }

  function normalizeSignedNumber(value, fallback) {
    const numberValue = Number(value);
    return Number.isFinite(numberValue) ? numberValue : fallback;
  }

  function getEnergyOptions() {
    return {
      weather: state.weather,
      temperatureC: state.temperatureC,
      lossPercent: state.lossPercent
    };
  }

  function openInsightPanel() {
    if (!elements.insightPanel || !elements.insightBackdrop) return;

    elements.insightPanel.hidden = false;
    elements.insightBackdrop.hidden = false;
  }

  function closeInsightPanel() {
    if (!elements.insightPanel || !elements.insightBackdrop) return;

    elements.insightPanel.hidden = true;
    elements.insightBackdrop.hidden = true;
  }

  function updateMapShapes() {
    MapModule.updateShapes(state.centerLatLng, state.widthMeters, state.heightMeters, state.rotationDeg, getEnergyOptions());
  }

  function computeAndRender() {
    const result = Calculator.computeEnergy(state.widthMeters, state.heightMeters, getEnergyOptions());
    const energyKwh = result.energy;

    elements.areaVal.innerText = Calculator.formatNumber(result.area);
    elements.energyVal.innerText = Calculator.formatNumber(energyKwh);
    elements.footballVal.innerText = `${Calculator.formatNumber(Calculator.computeAreaAnalogy(result.area))}배`;
    elements.billVal.innerText = `약 ${Calculator.formatNumber(Calculator.computeElectricityBill(energyKwh))}원/일`;
    elements.performanceRatioVal.innerText = result.performance.ratio.toFixed(2);

    // Render comparatives
    const comp = Calculator.computeComparatives(energyKwh);
    const coreKeys = ['led', 'fridge', 'onePersonHousehold', 'fourPersonFamily'];
    const coreItems = coreKeys.map(key => Calculator.comparatives.find(item => item.key === key)).filter(Boolean);
    const extraItem = Calculator.comparatives
      .filter(item => !coreKeys.includes(item.key) && comp[item.key].possible)
      .sort((a, b) => b.consumption - a.consumption)[0];
    const visibleItems = extraItem ? [...coreItems, extraItem] : coreItems;
    const iconMap = {
      led: 'assets/icons/led.svg',
      fridge: 'assets/icons/fridge.svg',
      onePersonHousehold: 'assets/icons/home.svg',
      fourPersonFamily: 'assets/icons/family.svg'
    };
    
    elements.comparativeList.innerHTML = visibleItems.map(item => 
      `<li><img class="comp-icon" src="${iconMap[item.key] || 'assets/icons/scale.svg'}" alt="" loading="lazy"><span class="comp-label">${item.label}</span><span class="comp-value">${Calculator.formatNumber(comp[item.key].quantity)} ${comp[item.key].unit}</span></li>`
    ).join('');

    const factor = Calculator.computeRealityFactor(energyKwh);
    elements.factorX.innerText = factor === Infinity ? '무한대' : `약 ${Calculator.formatNumber(factor)}배`;
  }

  function getNiceGridStep(rawMeters) {
    const safeRaw = Math.max(1, rawMeters);
    const exponent = Math.floor(Math.log10(safeRaw));
    const base = 10 ** exponent;
    const fraction = safeRaw / base;

    if (fraction <= 1) return base;
    if (fraction <= 2) return 2 * base;
    if (fraction <= 5) return 5 * base;
    return 10 * base;
  }

  function formatGridMeters(meters) {
    if (meters >= 1000) {
      const km = meters / 1000;
      return `${Calculator.formatNumber(Number.isInteger(km) ? km : Number(km.toFixed(1)))}km`;
    }

    return `${Calculator.formatNumber(meters)}m`;
  }

  function getCanvasPoint(e) {
    const rect = elements.previewCanvas.getBoundingClientRect();
    const scaleX = elements.previewCanvas.width / rect.width;
    const scaleY = elements.previewCanvas.height / rect.height;

    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  }

  function isNearPreviewResizeHandle(point) {
    if (!previewGeometry) return false;

    const dx = point.x - previewGeometry.neHandle.x;
    const dy = point.y - previewGeometry.neHandle.y;
    return Math.hypot(dx, dy) <= previewGeometry.hitRadius;
  }

  function updateDimensionsFromPreviewPoint(point) {
    const geometry = previewDragGeometry || previewGeometry;
    if (!geometry) return;

    const newWidth = Math.max(1, (point.x - geometry.axisX) / geometry.scale);
    const newHeight = Math.max(1, (geometry.axisY - point.y) / geometry.scale);
    onDimensionChange(newWidth, newHeight);
  }

  function setupPreviewDragEvents() {
    const canvas = elements.previewCanvas;
    if (!canvas) return;

    canvas.addEventListener('pointerdown', (e) => {
      const point = getCanvasPoint(e);
      if (!isNearPreviewResizeHandle(point)) return;

      isPreviewDragging = true;
      previewDragGeometry = { ...previewGeometry };
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'nwse-resize';
      e.preventDefault();
    });

    canvas.addEventListener('pointermove', (e) => {
      const point = getCanvasPoint(e);

      if (isPreviewDragging) {
        updateDimensionsFromPreviewPoint(point);
        e.preventDefault();
        return;
      }

      canvas.style.cursor = isNearPreviewResizeHandle(point) ? 'nwse-resize' : 'default';
    });

    const stopPreviewDrag = (e) => {
      if (!isPreviewDragging) return;

      isPreviewDragging = false;
      previewDragGeometry = null;
      canvas.releasePointerCapture(e.pointerId);
      canvas.style.cursor = 'default';
    };

    canvas.addEventListener('pointerup', stopPreviewDrag);
    canvas.addEventListener('pointercancel', stopPreviewDrag);
  }

  function drawPreview() {
    if (!elements.previewCanvas || !elements.previewCanvasWrapper) return;

    const canvas = elements.previewCanvas;
    const ctx = canvas.getContext('2d');

    // Set canvas size to wrapper size
    const wrapper = elements.previewCanvasWrapper;
    const wrapperStyle = getComputedStyle(wrapper);
    const wrapperWidth = wrapper.clientWidth
      - parseFloat(wrapperStyle.paddingLeft)
      - parseFloat(wrapperStyle.paddingRight);
    const wrapperHeight = wrapper.clientHeight
      - parseFloat(wrapperStyle.paddingTop)
      - parseFloat(wrapperStyle.paddingBottom);

    canvas.width = Math.max(1, Math.floor(wrapperWidth));
    canvas.height = Math.max(1, Math.floor(wrapperHeight));

    const w = canvas.width;
    const h = canvas.height;

    const pad = {
      left: 18,
      right: 12,
      top: 12,
      bottom: 24
    };
    const plotWidth = Math.max(1, w - pad.left - pad.right);
    const plotHeight = Math.max(1, h - pad.top - pad.bottom);
    const scale = Math.min(
      plotWidth / state.widthMeters,
      plotHeight / state.heightMeters
    );

    const rectW = state.widthMeters * scale;
    const rectH = state.heightMeters * scale;
    const axisX = pad.left;
    const axisY = h - pad.bottom;
    const x = axisX;
    const y = axisY - rectH;
    previewGeometry = {
      axisX,
      axisY,
      scale,
      neHandle: {
        x: x + rectW,
        y
      },
      hitRadius: 14
    };
    const gridMeters = getNiceGridStep(14 / scale);
    const gridSize = Math.max(1, gridMeters * scale);
    const majorEvery = 5;

    // Background based on theme
    ctx.fillStyle = state.isDarkMode ? '#303030' : '#fafafa';
    ctx.fillRect(0, 0, w, h);

    ctx.lineWidth = 0.5;

    const drawGridLine = (fromX, fromY, toX, toY, isMajor) => {
      ctx.strokeStyle = isMajor
        ? (state.isDarkMode ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.14)')
        : (state.isDarkMode ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)');
      ctx.beginPath();
      ctx.moveTo(fromX, fromY);
      ctx.lineTo(toX, toY);
      ctx.stroke();
    };

    for (let i = 0, gx = axisX; gx <= w; i += 1, gx += gridSize) {
      drawGridLine(gx, 0, gx, h, i % majorEvery === 0);
    }

    for (let i = 1, gx = axisX - gridSize; gx >= 0; i += 1, gx -= gridSize) {
      drawGridLine(gx, 0, gx, h, i % majorEvery === 0);
    }

    for (let i = 0, gy = axisY; gy >= 0; i += 1, gy -= gridSize) {
      drawGridLine(0, gy, w, gy, i % majorEvery === 0);
    }

    for (let i = 1, gy = axisY + gridSize; gy <= h; i += 1, gy += gridSize) {
      drawGridLine(0, gy, w, gy, i % majorEvery === 0);
    }

    // Draw axis-like structure (bottom and left edges)
    ctx.strokeStyle = state.isDarkMode ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(axisX, axisY);
    ctx.lineTo(w, axisY);
    ctx.stroke();
    
    ctx.beginPath();
    ctx.moveTo(axisX, 0);
    ctx.lineTo(axisX, axisY);
    ctx.stroke();

    // Draw rectangle
    ctx.fillStyle = 'rgba(251, 146, 60, 0.25)';
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2;
    ctx.fillRect(x, y, rectW, rectH);
    ctx.strokeRect(x, y, rectW, rectH);

    // Draw handles (4 corners + center)
    ctx.fillStyle = '#fb923c';
    const handleSize = 5;

    // NW, NE, SW, SE
    const corners = [
      { px: x, py: y },
      { px: x + rectW, py: y },
      { px: x, py: y + rectH },
      { px: x + rectW, py: y + rectH }
    ];

    corners.forEach(corner => {
      ctx.fillRect(corner.px - handleSize, corner.py - handleSize, handleSize * 2, handleSize * 2);
    });

    // Center
    ctx.beginPath();
    ctx.arc(x + rectW / 2, y + rectH / 2, handleSize, 0, 2 * Math.PI);
    ctx.fill();

    // Draw dimensions text
    ctx.fillStyle = state.isDarkMode ? '#f0f0f0' : '#1a1a1a';
    ctx.font = 'bold 11px sans-serif';
    
    // Width label (below rectangle)
    ctx.textAlign = 'center';
    ctx.fillText(`${Calculator.formatNumber(Math.round(state.widthMeters))}m`, x + rectW / 2, h - 6);
    
    // Height label (left side)
    ctx.save();
    ctx.translate(7, y + rectH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillText(`${Calculator.formatNumber(Math.round(state.heightMeters))}m`, 0, 0);
    ctx.restore();

    ctx.fillStyle = state.isDarkMode ? 'rgba(240,240,240,0.62)' : 'rgba(26,26,26,0.58)';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`1칸 ${formatGridMeters(gridMeters)}`, w - 6, 13);
  }

  function toggleTheme() {
    state.isDarkMode = !state.isDarkMode;
    document.body.classList.toggle('dark-mode', state.isDarkMode);

    MapModule.setThemeMode(state.isDarkMode);
    elements.themeToggle.innerText = state.isDarkMode ? '☀️ 라이트' : '🌙 다크';

    drawPreview();
  }

  function showToast(msg, duration = 2500) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerText = msg;
    elements.toastRoot.appendChild(t);

    setTimeout(() => {
      t.style.opacity = '0';
      t.style.transform = 'translateX(400px)';
      setTimeout(() => t.remove(), 300);
    }, duration);
  }

  function sendToFirebase() {
    const area = Math.round(state.widthMeters * state.heightMeters);
    const energy = (area * Calculator.constants.R_PANEL * Calculator.constants.H_AVG * Calculator.constants.PR);
    
    const payload = {
      widthMeters: Math.round(state.widthMeters),
      heightMeters: Math.round(state.heightMeters),
      area: area,
      energy_kwh: Number(energy.toFixed(4)),
      center: state.centerLatLng,
      timestamp: new Date().toISOString()
    };

    console.log('Firebase Payload:', payload);
    showToast('성공적으로 데이터가 전송되었습니다');

    // TODO: Integrate Firebase SDK here
    // Example: firebase.database().ref('results').push(payload);
  }

  function init() {
    initDOM();

    // Initialize map
    MapModule.initMap();
    MapModule.createShapes(state.centerLatLng, state.widthMeters, state.heightMeters, state.rotationDeg, getEnergyOptions());
    MapModule.setupHandleDragEvents((w, h, center, rotationDeg) => {
      onDimensionChange(w, h, center, rotationDeg);
    });

    // Setup events
    setupEventListeners();

    // Initial render
    computeAndRender();
    drawPreview();

    // Redraw preview on window resize
    window.addEventListener('resize', debounce(() => drawPreview(), 200));

    // Handle map moveend
    const map = MapModule.getMap();
    if (map) {
      map.on('moveend', () => {
        state.centerLatLng = map.getCenter();
      });
    }
  }

  function debounce(fn, delay) {
    let timeout;
    return function(...args) {
      clearTimeout(timeout);
      timeout = setTimeout(() => fn(...args), delay);
    };
  }

  return { init };
})();

// Auto-init on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => App.init());
} else {
  App.init();
}
