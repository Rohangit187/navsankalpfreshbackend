// Returns null if open, or { reason, till } if currently closed
export function getClosureInfo(closedDates) {
  if (!closedDates?.length) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  for (const cd of closedDates) {
    const from = new Date(cd.from)
    const to   = new Date(cd.to)
    from.setHours(0,0,0,0)
    to.setHours(23,59,59,999)
    if (today >= from && today <= to) {
      return {
        reason: cd.reason || '',
        till:   to.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        tillDate: to,
      }
    }
  }
  return null
}
