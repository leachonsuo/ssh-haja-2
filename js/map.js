// ============ Map Module ============
const MapModule = (() => {
  const DEFAULT_CENTER = { lat: 37.6624647, lng: 126.8420603 }; // Seongsa High School
  const EARTH_R = 6378137;
  
  let map = null;
  let rect = null;
  let centerMarker = null;
  let nwHandle = null, neHandle = null, swHandle = null, seHandle = null;
  let rotateHandle = null;
  let rectPopup = null;
  let isDarkMode = false;
  let currentWidthMeters = 50;
  let currentHeightMeters = 50;
  let currentRotationDeg = 0;
  let currentEnergyOptions = {};
  const ROTATE_HANDLE_OFFSET_METERS = 35;

  // Convert meter offsets to lat/lng
  function offsetLatLng(center, dyMeters, dxMeters) {
    const dLat = (dyMeters / EARTH_R) * (180 / Math.PI);
    const dLng = (dxMeters / EARTH_R) * (180 / Math.PI) / Math.cos(center.lat * Math.PI / 180);
    return { lat: center.lat + dLat, lng: center.lng + dLng };
  }

  function computeBoundsFromCenter(center, w, h) {
    const halfW = w / 2, halfH = h / 2;
    const ne = offsetLatLng(center, halfH, halfW);
    const sw = offsetLatLng(center, -halfH, -halfW);
    return [[sw.lat, sw.lng], [ne.lat, ne.lng]];
  }

  function latLngToLocalMeters(center, point) {
    const dLat = (point.lat - center.lat) * Math.PI / 180;
    const dLng = (point.lng - center.lng) * Math.PI / 180;

    return {
      x: dLng * EARTH_R * Math.cos(center.lat * Math.PI / 180),
      y: dLat * EARTH_R
    };
  }

  function rotateLocalPoint(point, rotationDeg) {
    const rad = rotationDeg * Math.PI / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    return {
      x: point.x * cos - point.y * sin,
      y: point.x * sin + point.y * cos
    };
  }

  function unrotateLocalPoint(point, rotationDeg) {
    return rotateLocalPoint(point, -rotationDeg);
  }

  function normalizeRotationDeg(rotationDeg) {
    return ((rotationDeg % 360) + 360) % 360;
  }

  function computeShapePoints(centerLatLng, widthMeters, heightMeters, rotationDeg) {
    const halfW = widthMeters / 2;
    const halfH = heightMeters / 2;
    const localCorners = {
      nw: { x: -halfW, y: halfH },
      ne: { x: halfW, y: halfH },
      sw: { x: -halfW, y: -halfH },
      se: { x: halfW, y: -halfH }
    };

    const corners = Object.fromEntries(
      Object.entries(localCorners).map(([key, localPoint]) => {
        const rotated = rotateLocalPoint(localPoint, rotationDeg);
        return [key, offsetLatLng(centerLatLng, rotated.y, rotated.x)];
      })
    );

    const rotateOffset = Math.max(ROTATE_HANDLE_OFFSET_METERS, Math.min(120, heightMeters * 0.25));
    const rotateLocal = rotateLocalPoint({ x: 0, y: halfH + rotateOffset }, rotationDeg);
    const rotate = offsetLatLng(centerLatLng, rotateLocal.y, rotateLocal.x);

    return { ...corners, rotate };
  }

  function initMap() {
    if (map) return map;

    map = L.map('map', { 
      center: [DEFAULT_CENTER.lat, DEFAULT_CENTER.lng], 
      zoom: 16,
      zoomControl: false
    });

    updateTileLayer();
    return map;
  }

  function updateTileLayer() {
    if (!map) return;
    
    // Remove existing tile layers
    map.eachLayer(layer => {
      if (layer instanceof L.TileLayer) {
        map.removeLayer(layer);
      }
    });

    const tileUrl = isDarkMode
      ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
      : 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';

    L.tileLayer(tileUrl, { maxZoom: 19 }).addTo(map);
  }

  function createShapes(centerLatLng, widthMeters, heightMeters, rotationDeg = 0, energyOptions = {}) {
    currentWidthMeters = widthMeters;
    currentHeightMeters = heightMeters;
    currentRotationDeg = normalizeRotationDeg(rotationDeg);
    currentEnergyOptions = energyOptions;

    if (rect) {
      map.removeLayer(rect);
      map.removeLayer(centerMarker);
      map.removeLayer(nwHandle);
      map.removeLayer(neHandle);
      map.removeLayer(swHandle);
      map.removeLayer(seHandle);
      map.removeLayer(rotateHandle);
      map.closePopup(rectPopup);
    }

    // Center marker
    centerMarker = L.marker(centerLatLng, {
      draggable: true,
      icon: L.divIcon({
        className: 'center-icon',
        html: '<div style="width:12px;height:12px;border-radius:50%;background:#fb923c;border:2px solid #fff;box-shadow:0 0 4px rgba(0,0,0,0.3)"></div>'
      })
    }).addTo(map);

    // Corner handles (NW, NE, SW, SE)
    const points = computeShapePoints(centerLatLng, widthMeters, heightMeters, currentRotationDeg);

    nwHandle = L.marker([points.nw.lat, points.nw.lng], {
      draggable: true,
      icon: L.divIcon({
        className: 'corner-handle',
        html: '<div style="width:10px;height:10px;border-radius:2px;background:#fb923c;border:2px solid #fb923c;box-shadow:0 0 4px rgba(0,0,0,0.3)"></div>'
      })
    }).addTo(map);

    neHandle = L.marker([points.ne.lat, points.ne.lng], {
      draggable: true,
      icon: L.divIcon({
        className: 'corner-handle',
        html: '<div style="width:10px;height:10px;border-radius:2px;background:#fb923c;border:2px solid #fb923c;box-shadow:0 0 4px rgba(0,0,0,0.3)"></div>'
      })
    }).addTo(map);

    swHandle = L.marker([points.sw.lat, points.sw.lng], {
      draggable: true,
      icon: L.divIcon({
        className: 'corner-handle',
        html: '<div style="width:10px;height:10px;border-radius:2px;background:#fb923c;border:2px solid #fb923c;box-shadow:0 0 4px rgba(0,0,0,0.3)"></div>'
      })
    }).addTo(map);

    seHandle = L.marker([points.se.lat, points.se.lng], {
      draggable: true,
      icon: L.divIcon({
        className: 'corner-handle',
        html: '<div style="width:10px;height:10px;border-radius:2px;background:#fb923c;border:2px solid #fb923c;box-shadow:0 0 4px rgba(0,0,0,0.3)"></div>'
      })
    }).addTo(map);

    rotateHandle = L.marker([points.rotate.lat, points.rotate.lng], {
      draggable: true,
      icon: L.divIcon({
        className: 'rotate-handle',
        html: '<div title="회전" style="width:14px;height:14px;border-radius:50%;background:#fff;border:3px solid #fb923c;box-shadow:0 0 5px rgba(0,0,0,0.35)"></div>'
      })
    }).addTo(map);

    // Rotatable rectangle polygon
    rect = L.polygon([
      [points.nw.lat, points.nw.lng],
      [points.ne.lat, points.ne.lng],
      [points.se.lat, points.se.lng],
      [points.sw.lat, points.sw.lng]
    ], {
      color: '#fb923c',
      weight: 2,
      fillColor: '#fb923c',
      fillOpacity: 0.15
    }).addTo(map);

    rectPopup = L.popup({ closeButton: false, autoClose: false, closeOnClick: false });
    rect.bindPopup(rectPopup);

    // Add hover event to center marker to show popup
    centerMarker.on('mouseover', () => {
      updatePopup(currentWidthMeters, currentHeightMeters);
      rect.openPopup();
    });

    centerMarker.on('mouseout', () => {
      map.closePopup(rectPopup);
    });

    return { centerMarker, nwHandle, neHandle, swHandle, seHandle, rotateHandle, rect };
  }

  function updateShapes(centerLatLng, widthMeters, heightMeters, rotationDeg = currentRotationDeg, energyOptions = currentEnergyOptions) {
    if (!rect) return;

    currentWidthMeters = widthMeters;
    currentHeightMeters = heightMeters;
    currentRotationDeg = normalizeRotationDeg(rotationDeg);
    currentEnergyOptions = energyOptions;

    const points = computeShapePoints(centerLatLng, widthMeters, heightMeters, currentRotationDeg);

    rect.setLatLngs([[
      [points.nw.lat, points.nw.lng],
      [points.ne.lat, points.ne.lng],
      [points.se.lat, points.se.lng],
      [points.sw.lat, points.sw.lng]
    ]]);
    centerMarker.setLatLng(centerLatLng);

    nwHandle.setLatLng([points.nw.lat, points.nw.lng]);
    neHandle.setLatLng([points.ne.lat, points.ne.lng]);
    swHandle.setLatLng([points.sw.lat, points.sw.lng]);
    seHandle.setLatLng([points.se.lat, points.se.lng]);
    rotateHandle.setLatLng([points.rotate.lat, points.rotate.lng]);
    updatePopup(widthMeters, heightMeters);
  }

  function updatePopup(widthMeters, heightMeters) {
    if (!rectPopup) return;
    const result = Calculator.computeEnergy(widthMeters, heightMeters, currentEnergyOptions);
    const content = `<div style="font-size:13px;"><strong>면적:</strong> ${Calculator.formatNumber(result.area)} ㎡<br><strong>발전량:</strong> ${Calculator.formatNumber(result.energy)} kWh/day</div>`;
    rectPopup.setContent(content);
  }

  function setupHandleDragEvents(onDimensionChange) {
    if (!nwHandle) return;

    const updateFromCorner = (cornerPos) => {
      const centerPos = centerMarker.getLatLng();
      const local = latLngToLocalMeters(centerPos, cornerPos);
      const unrotated = unrotateLocalPoint(local, currentRotationDeg);

      const newW = Math.max(1, Math.abs(unrotated.x) * 2);
      const newH = Math.max(1, Math.abs(unrotated.y) * 2);

      if (onDimensionChange) {
        onDimensionChange(newW, newH, centerPos, currentRotationDeg);
      }
    };

    const updateRotation = (handlePos) => {
      const centerPos = centerMarker.getLatLng();
      const local = latLngToLocalMeters(centerPos, handlePos);
      const newRotationDeg = normalizeRotationDeg((Math.atan2(local.y, local.x) - Math.PI / 2) * 180 / Math.PI);

      if (onDimensionChange) {
        onDimensionChange(null, null, centerPos, newRotationDeg);
      }
    };

    nwHandle.on('drag', () => updateFromCorner(nwHandle.getLatLng()));
    neHandle.on('drag', () => updateFromCorner(neHandle.getLatLng()));
    swHandle.on('drag', () => updateFromCorner(swHandle.getLatLng()));
    seHandle.on('drag', () => updateFromCorner(seHandle.getLatLng()));
    rotateHandle.on('drag', () => updateRotation(rotateHandle.getLatLng()));

    // Center drag
    centerMarker.on('drag', () => {
      const newCenter = centerMarker.getLatLng();
      if (onDimensionChange) {
        onDimensionChange(null, null, newCenter, currentRotationDeg);
      }
    });
  }

  function setCenter(lat, lng) {
    if (!map) return;
    map.flyTo([lat, lng], 16, { duration: 0.5 });
  }

  function setThemeMode(isDark) {
    isDarkMode = isDark;
    if (map) {
      updateTileLayer();
    }
  }

  return {
    initMap,
    createShapes,
    updateShapes,
    setupHandleDragEvents,
    setCenter,
    setThemeMode,
    getMap: () => map,
    offsetLatLng,
    computeBoundsFromCenter,
    DEFAULT_CENTER
  };
})();
