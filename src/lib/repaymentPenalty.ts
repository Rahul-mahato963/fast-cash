export const DUE_DATE_PENALTY = 200
export const DAILY_LATE_PENALTY = 300
export const PENALTY_POLICY_START_DATE = '2026-10-25'

const getIndiaDateKey = (date: Date) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
  }).formatToParts(date)
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))

  return `${values.year}-${values.month}-${values.day}`
}

const dateKeyToUtcDay = (dateKey: string) => {
  const [year, month, day] = dateKey.split('-').map(Number)
  return Date.UTC(year, month - 1, day)
}

export function calculateRepaymentPenalty(
  dueDate: string | null | undefined,
  status: string | null | undefined,
  now = new Date(),
) {
  if (!dueDate || status === 'paid' || status === 'waived') return 0

  const dueDateKey = dueDate.slice(0, 10)
  const dueDay = Math.max(
    dateKeyToUtcDay(dueDateKey),
    dateKeyToUtcDay(PENALTY_POLICY_START_DATE),
  )
  const todayDay = dateKeyToUtcDay(getIndiaDateKey(now))

  if (!Number.isFinite(dueDay) || todayDay < dueDay) return 0

  const daysSinceDue = Math.floor((todayDay - dueDay) / 86_400_000)
  return DUE_DATE_PENALTY + daysSinceDue * DAILY_LATE_PENALTY
}
