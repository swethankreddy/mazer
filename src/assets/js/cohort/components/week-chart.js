// Single-series bar chart (ApexCharts, already bundled with Mazer). Re-themes with Mazer's dark toggle.
import { onThemeChange } from '../core/boot.js'

const cssVar = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim()

export function weekChart(el, days) {
  let chart
  const render = () => {
    const dark = document.documentElement.getAttribute('data-bs-theme') === 'dark'
    const max = Math.max(...days.map((d) => d.n), 1)
    chart?.destroy()
    chart = new window.ApexCharts(el, {
      chart: { type: 'bar', height: 168, toolbar: { show: false }, fontFamily: 'Public Sans Variable, system-ui', animations: { enabled: false }, background: 'transparent', parentHeightOffset: 0 },
      series: [{ name: 'Submissions', data: days.map((d) => d.n) }],
      xaxis: { categories: days.map((d) => d.label), axisBorder: { color: cssVar('--cc-rule-strong') }, axisTicks: { show: false }, labels: { style: { colors: cssVar('--cc-ink-3'), fontSize: '11px' } } },
      yaxis: { show: false, max: Math.ceil(max * 1.25) },
      grid: { borderColor: cssVar('--cc-rule'), padding: { left: 8, right: 8, top: 0, bottom: 0 } },
      colors: [dark ? '#6A8AD4' : '#24478F'],
      plotOptions: { bar: { columnWidth: '52%', borderRadius: 2, borderRadiusApplication: 'end', dataLabels: { position: 'top' } } },
      dataLabels: { enabled: true, offsetY: -18, style: { fontSize: '11px', fontWeight: 600, colors: [cssVar('--cc-ink-2')] } },
      states: { hover: { filter: { type: 'darken', value: 0.9 } } },
      tooltip: { theme: dark ? 'dark' : 'light', y: { formatter: (n) => `${n} submission${n === 1 ? '' : 's'}` } },
    })
    chart.render()
  }
  render()
  onThemeChange(render)
}
