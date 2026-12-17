// All dates are ISO "YYYY-MM-DD" strings, handled in UTC so day math is exact.
export type ISODate = string

const MS_PER_DAY = 86_400_000

export function isValidISO(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}

export function diffDays(a: ISODate, b: ISODate): number {
  // number of days from b to a (a - b)
  return Math.round(
    (Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / MS_PER_DAY,
  )
}

export function addDays(s: ISODate, n: number): ISODate {
  return new Date(Date.parse(`${s}T00:00:00Z`) + n * MS_PER_DAY)
    .toISOString()
    .slice(0, 10)
}

export function formatDate(s: ISODate): string {
  return new Date(`${s}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
}
