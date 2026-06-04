// ============ Calculator Module ============
const Calculator = (() => {
  const constants = {
    R_PANEL: 0.18,      // Panel efficiency
    H_AVG: 3.5,         // Average daily solar hours
    PR: 0.8,            // Base performance ratio
    APT_500_KWH: 6000,  // 500-unit apartment daily consumption
    FOOTBALL_FIELD_M2: 7140,
    ELECTRICITY_KRW_PER_KWH: 150
  };

  const weatherFactors = {
    clear: { label: '맑음', factor: 1 },
    cloudy: { label: '흐림', factor: 0.65 },
    rain: { label: '비', factor: 0.35 },
    snow: { label: '눈', factor: 0.2 },
    dust: { label: '미세먼지', factor: 0.75 }
  };

  // Comparative items with daily consumption
  const comparatives = [
    { key: 'led', label: 'LED 전등', consumption: 0.24, unit: '개' },
    { key: 'fridge', label: '대형 냉장고', consumption: 1.5, unit: '대' },
    { key: 'laptop', label: '노트북 충전', consumption: 0.06, unit: '회' },
    { key: 'phone', label: '스마트폰 충전', consumption: 0.015, unit: '회' },
    { key: 'shower', label: '전기 온수기 사용', consumption: 2.0, unit: '회' },
    { key: 'onePersonHousehold', label: '1인 가구', consumption: 8.5, unit: '명' },
    { key: 'twoPersonHousehold', label: '2인 가구', consumption: 12.0, unit: '가구' },
    { key: 'fourPersonFamily', label: '4인 가족', consumption: 18.0, unit: '가구' },
    { key: 'electricCar', label: '전기차 충전', consumption: 40.0, unit: '회' },
    { key: 'convenienceStore', label: '편의점 하루 운영', consumption: 250, unit: '곳' },
    { key: 'smallSchool', label: '소형 학교 하루 운영', consumption: 1200, unit: '곳' },
    { key: 'hospitalFloor', label: '병원 한 층 하루 운영', consumption: 3500, unit: '층' },
    { key: 'largeOfficeBuilding', label: '대형 업무 빌딩 하루 운영', consumption: 15000, unit: '동' },
    { key: 'shoppingMall', label: '대형 쇼핑몰 하루 운영', consumption: 80000, unit: '곳' },
    { key: 'subwayLine', label: '지하철 노선 하루 운행', consumption: 180000, unit: '개 노선' },
    { key: 'smallDataCenter', label: '소형 데이터센터 하루 운영', consumption: 300000, unit: '곳' },
    { key: 'factoryComplex', label: '대형 공장 단지 하루 운영', consumption: 900000, unit: '곳' },
    { key: 'cityDistrict', label: '도시 한 구역 하루 전력', consumption: 3000000, unit: '구역' },
    { key: 'metroCityCore', label: '대도시 중심권 하루 전력', consumption: 20000000, unit: '권역' }
  ];

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function computePerformanceRatio(options = {}) {
    const weather = weatherFactors[options.weather] || weatherFactors.clear;
    const temperatureC = Number.isFinite(Number(options.temperatureC)) ? Number(options.temperatureC) : 25;
    const lossPercent = clamp(Number.isFinite(Number(options.lossPercent)) ? Number(options.lossPercent) : 14, 0, 80);

    const heatLoss = Math.max(0, temperatureC - 25) * 0.004;
    const coldGain = Math.max(0, 25 - temperatureC) * 0.001;
    const temperatureFactor = clamp(1 - heatLoss + coldGain, 0.7, 1.05);
    const lossFactor = 1 - (lossPercent / 100);
    const ratio = constants.PR * weather.factor * temperatureFactor * lossFactor;

    return {
      ratio: clamp(ratio, 0, 1),
      weatherLabel: weather.label,
      weatherFactor: weather.factor,
      temperatureFactor,
      lossFactor,
      lossPercent
    };
  }

  // E = A × r × H × adjusted PR
  function computeEnergy(widthMeters, heightMeters, options = {}) {
    const area = widthMeters * heightMeters;
    const performance = computePerformanceRatio(options);
    const energy = area * constants.R_PANEL * constants.H_AVG * performance.ratio;
    return {
      area: Math.round(area),
      energy: Math.max(0, energy),
      performance
    };
  }

  function computeComparatives(energyKwh) {
    const result = {};
    comparatives.forEach(item => {
      const quantity = energyKwh / item.consumption;
      result[item.key] = {
        quantity: Math.floor(quantity),
        label: item.label,
        unit: item.unit,
        consumption: item.consumption,
        possible: quantity >= 1
      };
    });
    return result;
  }

  function computeRealityFactor(energyKwh) {
    if (energyKwh <= 0) return Infinity;
    return constants.APT_500_KWH / energyKwh;
  }

  function computeAreaAnalogy(areaM2) {
    return areaM2 / constants.FOOTBALL_FIELD_M2;
  }

  function computeElectricityBill(energyKwh) {
    return Math.max(0, energyKwh * constants.ELECTRICITY_KRW_PER_KWH);
  }

  function formatNumber(num) {
    if (num === null || num === undefined || num === Infinity) return '—';

    const value = Number(num);
    if (!Number.isFinite(value)) return '—';

    const absValue = Math.abs(value);
    const compactUnits = [
      { value: 1_000_000_000_000, suffix: '조' },
      { value: 100_000_000, suffix: '억' },
      { value: 10_000, suffix: '만' }
    ];

    const trimNumber = (number) => Number(number.toFixed(1)).toLocaleString();
    const unit = compactUnits.find(item => absValue >= item.value);

    if (unit) {
      return `${trimNumber(value / unit.value)}${unit.suffix}`;
    }

    if (!Number.isInteger(value)) {
      return value.toLocaleString(undefined, { maximumFractionDigits: absValue < 100 ? 2 : 1 });
    }
    return value.toLocaleString();
  }

  return {
    constants,
    comparatives,
    weatherFactors,
    computeEnergy,
    computeComparatives,
    computeRealityFactor,
    computePerformanceRatio,
    computeAreaAnalogy,
    computeElectricityBill,
    formatNumber
  };
})();

