// Dates and times are displayed in Bangladesh Standard Time (Asia/Dhaka)
// and stored as timestamptz in PostgreSQL.

const TZ = 'Asia/Dhaka'

export function fmtDate(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: TZ,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(iso))
}

export function fmtTime(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: TZ,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(iso))
}

export function fmtDateTime(iso: string): string {
  return `${fmtDate(iso)}, ${fmtTime(iso)}`
}

/** "2026-12-02" + "09:00" -> "2026-12-02T09:00:00+06:00" (timestamptz input). */
export function toDhakaISO(date: string, time: string): string {
  return `${date}T${time}:00+06:00`
}

/** Today's date in Asia/Dhaka as YYYY-MM-DD (for <input type="date" min=>). */
export function todayDhaka(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

/** "2026-12-02" -> "2026-12-03" (for day-range queries). */
export function nextDay(date: string): string {
  const d = new Date(`${date}T12:00:00+06:00`)
  d.setDate(d.getDate() + 1)
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d)
}
