// Keyboard for chart rows: one tab stop (roving tabindex), arrows move, Enter/Space opens.
export function bindRowKeys(tbody, open) {
  tbody.addEventListener('keydown', (e) => {
    const tr = e.target.closest('tr[data-id]')
    if (!tr) return
    const all = [...tbody.querySelectorAll('tr[data-id]')]
    const i = all.indexOf(tr)
    let next
    if (e.key === 'ArrowDown') next = all[Math.min(i + 1, all.length - 1)]
    else if (e.key === 'ArrowUp') next = all[Math.max(i - 1, 0)]
    else if (e.key === 'Home') next = all[0]
    else if (e.key === 'End') next = all[all.length - 1]
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(tr); return }
    if (next) {
      e.preventDefault()
      all.forEach((r) => r.setAttribute('tabindex', '-1'))
      next.setAttribute('tabindex', '0')
      next.focus()
    }
  })
}
