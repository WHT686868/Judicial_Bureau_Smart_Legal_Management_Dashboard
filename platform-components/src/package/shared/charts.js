export const COLORS = {
  text: '#dcecff',
  muted: '#8ca9c6',
  dim: '#6c8baa',
  cyan: '#4fe1ff',
  blue: '#3f8dff',
  green: '#2fe0a8',
  yellow: '#ffc857',
  orange: '#ff9848',
  red: '#ff5f73',
  purple: '#9b8cff',
  grid: 'rgba(88, 150, 225, 0.12)'
};

export function tooltipStyle(extra = {}) {
  return {
    backgroundColor: 'rgba(6, 24, 48, 0.96)',
    borderColor: 'rgba(80, 175, 255, 0.42)',
    borderWidth: 1,
    padding: [6, 9],
    textStyle: { color: '#dcecff', fontSize: 11 },
    extraCssText: 'box-shadow: 0 6px 22px rgba(0,0,0,.45); border-radius: 3px;',
    ...extra
  };
}

export function initChart(el, option) {
  if (!el || !window.echarts) return null;
  const existing = window.echarts.getInstanceByDom(el);
  if (existing && !existing.isDisposed()) existing.dispose();
  const chart = window.echarts.init(el, null, { renderer: 'canvas' });
  chart.setOption({
    textStyle: { fontFamily: '"Microsoft YaHei", "PingFang SC", sans-serif' },
    animationDuration: 650,
    animationDurationUpdate: 450,
    ...option
  });
  return chart;
}

export function resizeCharts() {
  if (!window.echarts) return;
  document.querySelectorAll('.mini-chart, .modal-chart, .map-chart').forEach((el) => {
    const chart = window.echarts.getInstanceByDom(el);
    if (chart && !chart.isDisposed()) chart.resize();
  });
}

export function gradient(from, to, vertical = true) {
  return new window.echarts.graphic.LinearGradient(0, 0, vertical ? 0 : 1, vertical ? 1 : 0, [
    { offset: 0, color: from },
    { offset: 1, color: to }
  ]);
}
