//  Calendar helpers 
// Same storage and date logic as the Schedule page, so other pages can show upcoming events.
// Events live in this browser's localStorage. TODO: use the API when it has an events endpoint.

const pad = (n) => String(n).padStart(2, '0')

// Date -> "2026-12-02" (local time, not UTC)
const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

// "2026-12-02" -> Date at local midnight
function parseKey(key) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

// Adds days to a date (handles month and year ends)
function addDays(date, n) {
  const d = new Date(date)
  d.setDate(d.getDate() + n)
  return d
}

// Reads the user's saved events (empty list if none or storage fails)
export function loadEvents(userId) {
  try {
    return JSON.parse(localStorage.getItem(`peerconnect_events_${userId}`)) ?? []
  } catch {
    return []
  }
}

// Does this event show up on this day? Repeating events show every week on the same weekday.
function occursOn(event, day) {
  const first = parseKey(event.date)
  if (!event.repeat) return toKey(day) === event.date
  return day >= first && day.getDay() === first.getDay()
}

// "15:30" -> "3:30 PM"
export function formatTime(t) {
  const [h, m] = t.split(':').map(Number)
  return `${h % 12 || 12}:${pad(m)} ${h >= 12 ? 'PM' : 'AM'}`
}

// "Today", "Tomorrow", or "Thu, Dec 10"
export function dayLabel(day, now) {
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  const diff = Math.round((day - today) / 86400000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  return day.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}

// Events of one type (like 'study') in the next `days` days that haven't finished yet, soonest first
export function getUpcoming(events, now, days, type) {
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  const list = []
  for (let i = 0; i < days; i++) {
    const day = addDays(today, i)
    for (const e of events) {
      if (e.type !== type || !occursOn(e, day)) continue
      const end = new Date(day)
      end.setHours(...e.end.split(':').map(Number), 0, 0)
      if (end <= now) continue // already over
      const start = new Date(day)
      start.setHours(...e.start.split(':').map(Number), 0, 0)
      list.push({ event: e, day, start })
    }
  }
  return list.sort((a, b) => a.start - b.start)
}

//  Saving 
// Writes the user's events list (if storage fails, events just won't be remembered)
function saveEvents(userId, events) {
  try {
    localStorage.setItem(`peerconnect_events_${userId}`, JSON.stringify(events))
  } catch {
    // storage is unavailable
  }
}

// Adds one event to the user's list (used by the match profile to put a session on the calendar)
export function addEvent(userId, event) {
  saveEvents(userId, [...loadEvents(userId), event])
}