export interface HistoryDay {
  date: string
  lit: boolean
  litAt?: string
}

export const buildHistoryGrid = (
  litDates: string[],
  startDate: Date,
  litTimes: Record<string, string> = {}
): HistoryDay[] => {
  const set = new Set(litDates)
  const days: HistoryDay[] = []
  const end = new Date()
  end.setDate(end.getDate() - 1)
  const current = new Date(startDate)

  while (current <= end) {
    const y = current.getFullYear()
    const m = String(current.getMonth() + 1).padStart(2, "0")
    const d = String(current.getDate()).padStart(2, "0")
    const key = `${y}-${m}-${d}`
    const lit = set.has(key)
    days.push(lit && litTimes[key] ? { date: key, lit, litAt: litTimes[key] } : { date: key, lit })
    current.setDate(current.getDate() + 1)
  }

  return days
}
