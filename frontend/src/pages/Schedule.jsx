//  Imports 
import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import './Schedule.css'

//  Constants 
const GRID_START = 7 // first hour shown (7 AM)
const GRID_END = 22 // the grid ends at 10 PM
const HOUR_PX = 44 // height of one hour in pixels (keep in sync with Schedule.css)
const HOURS = Array.from({ length: GRID_END - GRID_START }, (_, i) => GRID_START + i)

// Event types: the key is saved with each event and used as a CSS class
const TYPES = {
  class: 'Class',
  available: 'Available',
  study: 'Study session',
}

//  Date helpers 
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

// Monday of the week that contains the date, at midnight
function startOfWeek(date) {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  return addDays(d, -((d.getDay() + 6) % 7))
}

// Month shown above the calendar: "December 2026", "November – December 2026", or across years
function monthLabel(start, end) {
  const startMonth = start.toLocaleDateString('en-US', { month: 'long' })
  const endMonth = end.toLocaleDateString('en-US', { month: 'long' })
  if (start.getMonth() === end.getMonth()) return `${startMonth} ${end.getFullYear()}`
  if (start.getFullYear() === end.getFullYear()) return `${startMonth} – ${endMonth} ${end.getFullYear()}`
  return `${startMonth} ${start.getFullYear()} – ${endMonth} ${end.getFullYear()}`
}

// Day range under the month: "Nov 30 – Dec 6"
function dayRange(start, end) {
  const fmt = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  return `${fmt(start)} – ${fmt(end)}`
}

//  Time helpers 
// "15:30" -> minutes since midnight
const toMinutes = (t) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

// "15:30" -> "3:30 PM"
function formatTime(t) {
  const [h, m] = t.split(':').map(Number)
  return `${h % 12 || 12}:${pad(m)} ${h >= 12 ? 'PM' : 'AM'}`
}

//adjusting time choices for add-event form: intervals of 15 mins from 7AM - 10PM
const TIME_OPTIONS = Array.from({ length: (GRID_END - GRID_START) * 4 + 1 }, (_, i) => {
  const minutes = GRID_START * 60 + i * 15
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
})
//  Event helpers 
// Does this event show up on this day? Repeating events show every week on the same weekday.
function occursOn(event, day) {
  const first = parseKey(event.date)
  if (!event.repeat) return toKey(day) === event.date
  return day >= first && day.getDay() === first.getDay()
}

// "Today · 3:00 PM", "Tomorrow · 6:00 PM", or "Thu, Dec 10 · 6:00 PM"
function whenLabel(day, startTime, now) {
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  const diff = Math.round((day - today) / 86400000)
  const dayText =
    diff === 0
      ? 'Today'
      : diff === 1
        ? 'Tomorrow'
        : day.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
  return `${dayText} · ${formatTime(startTime)}`
}

//  Storage 
// Events are kept in this browser's localStorage, one list per user.
// TODO: replace with API calls when the backend has an events endpoint.
const storageKey = (userId) => `peerconnect_events_${userId}`

function loadEvents(userId) {
  try {
    return JSON.parse(localStorage.getItem(storageKey(userId))) ?? []
  } catch {
    return []
  }
}

function saveEvents(userId, events) {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(events))
  } catch {
    // storage is unavailable: events just won't be remembered
  }
}

//  Add-event form (shown in a pop-up) 
function EventForm({ onSave, onCancel }) {
  const [form, setForm] = useState({
    title: '',
    type: 'class',
    date: toKey(new Date()),
    start: '09:00',
    end: '10:00',
    repeat: false,
  })
  const [error, setError] = useState('')

  // Updates the matching field using the input's name attribute
  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const start = toMinutes(form.start)
    const end = toMinutes(form.end)
    if (!form.title.trim()) return setError('Give the event a title.')
    if (!form.date) return setError('Pick a date.')
    if (end <= start) return setError('The end time must be after the start time.')
    if (start < GRID_START * 60 || end > GRID_END * 60) return setError('Choose times between 7 AM and 10 PM.')
    onSave({ ...form, title: form.title.trim(), id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}` })
  }

  return (
    <div className="sc-overlay" role="dialog" aria-modal="true" aria-label="Add event" onClick={onCancel}>
      {/* Clicking inside the form should not close it */}
      <form className="sc-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <h2>Add to your calendar</h2>

        {/* Title */}
        <div className="sc-field">
          <label htmlFor="ev-title">Title</label>
          <input id="ev-title" name="title" className="input" placeholder="e.g. CSCI 135 lecture" value={form.title} onChange={handleChange} />
        </div>

        {/* Type */}
        <div className="sc-field">
          <label htmlFor="ev-type">Type</label>
          <select id="ev-type" name="type" className="input" value={form.type} onChange={handleChange}>
            {Object.entries(TYPES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </div>

        {/* Date */}
        <div className="sc-field">
          <label htmlFor="ev-date">Date</label>
          <input id="ev-date" name="date" type="date" className="input" value={form.date} onChange={handleChange} />
        </div>

        {/* Start and end time side by side */}
        <div className="sc-field">
          <label htmlFor="ev-start">Start</label>
          <select id="ev-start" name="start" className="input" value={form.start} onChange={handleChange}>
            {TIME_OPTIONS.slice(0, -1).map((t) => <option key={t} value={t}>{formatTime(t)}</option>)}
           </select>
        </div>
        <div className="sc-field">
          <label htmlFor="ev-end">End</label>
          <select id="ev-end" name="end" className="input" value={form.end} onChange={handleChange}>
            {TIME_OPTIONS.slice(1).map((t) => <option key={t} value={t}>{formatTime(t)}</option>)}
          </select>
        </div>

        {/* Repeat */}
        <label className="sc-check">
          <input type="checkbox" name="repeat" checked={form.repeat} onChange={handleChange} />
          Repeats every week
        </label>

        {error && <p className="sc-error" role="alert">{error}</p>}

        {/* Buttons */}
        <div className="sc-actions">
          <button type="button" className="btn" onClick={onCancel}>Cancel</button>
          <button type="submit" className="btn btn-primary">Add event</button>
        </div>
      </form>
    </div>
  )
}

export default function Schedule() {
  // The logged-in user, provided by the route guard (falls back to "guest" if missing)
  const ctx = useOutletContext()
  const userId = ctx?.user?.id ?? 'guest'

  //  State 
  // now: the current time, refreshed every minute so "today" stays accurate
  // weekOffset: 0 = this week, -1 = last week, 1 = next week
  const [now, setNow] = useState(() => new Date())
  const [weekOffset, setWeekOffset] = useState(0)
  const [events, setEvents] = useState(() => loadEvents(userId))
  const [showForm, setShowForm] = useState(false)

  //  Effects 
  // Keep the clock current
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000)
    return () => clearInterval(timer)
  }, [])

  // Save events whenever they change
  useEffect(() => {
    saveEvents(userId, events)
  }, [userId, events])

  //  Week being shown 
  const weekStart = addDays(startOfWeek(now), weekOffset * 7)
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  const todayKey = toKey(now)

  //  Upcoming events (next 14 days, not including "Available" blocks) 
  const upcoming = useMemo(() => {
    const today = new Date(now)
    today.setHours(0, 0, 0, 0)
    const list = []
    for (let i = 0; i < 14; i++) {
      const day = addDays(today, i)
      for (const e of events) {
        if (e.type === 'available' || !occursOn(e, day)) continue
        const end = new Date(day)
        end.setHours(...e.end.split(':').map(Number), 0, 0)
        if (end <= now) continue // already over
        const start = new Date(day)
        start.setHours(...e.start.split(':').map(Number), 0, 0)
        list.push({ event: e, day, start })
      }
    }
    return list.sort((a, b) => a.start - b.start)
  }, [events, now])
  const next = upcoming[0]
  const later = upcoming.slice(1, 6)

  //  Handlers 
  const addEvent = (event) => {
    setEvents((prev) => [...prev, event])
    setShowForm(false)
  }
  // Deleting a repeating event removes it from every week
  const deleteEvent = (id) => setEvents((prev) => prev.filter((e) => e.id !== id))

  //  Page layout 
  return (
    <Layout title="Your study calendar">
      {/* Toolbar: week buttons (left), month (center), add button (right) */}
      <div className="sc-toolbar">
        <div className="sc-nav">
          <button type="button" className="btn sc-small" onClick={() => setWeekOffset(0)}>This week</button>

          {/*Arrows for prev and next week*/}
          <div className="sc-arrows">
            <button type="button" className="btn sc-arrow" aria-label="Previous" onClick={() => setWeekOffset(weekOffset - 1)}>←</button>
            <button type="button" className="btn sc-arrow" aria-label="Next" onClick={() => setWeekOffset(weekOffset + 1)}>→</button>
          </div>
          
        </div>

      {/* Month and day range of the week being shown */}
        <div className="sc-month">
          <h2>{monthLabel(days[0], days[6])}</h2>
          <p>{dayRange(days[0], days[6])}</p>
        </div>

        <div className="sc-add-wrap">
          <button type="button" className="btn btn-primary sc-add" onClick={() => setShowForm(true)}>
            + Add event
          </button>
        </div>
      </div>

      <div className="sc-layout">
        {/* ----- Weekly calendar ----- */}
        <section className="sc-cal">
          <div className="sc-scroll">
            {/* Day headers (today is highlighted) */}
            <div className="sc-head">
              <div />
              {days.map((day) => (
                <div key={toKey(day)} className={`sc-dayhead ${toKey(day) === todayKey ? 'today' : ''}`}>
                  {day.toLocaleDateString('en-US', { weekday: 'short' })}
                  <small>{day.getDate()}</small>
                </div>
              ))}
            </div>

            {/* Time labels + one column per day */}
            <div className="sc-body">
              <div className="sc-hours" style={{ height: HOURS.length * HOUR_PX }}>
                {HOURS.map((h, i) => (
                  <span key={h} style={{ top: i * HOUR_PX }}>{h % 12 || 12} {h >= 12 ? 'PM' : 'AM'}</span>
                ))}
              </div>

              {days.map((day) => (
                <div
                  key={toKey(day)}
                  className={`sc-col ${toKey(day) === todayKey ? 'today' : ''}`}
                  style={{ height: HOURS.length * HOUR_PX }}
                >
                  {events.filter((e) => occursOn(e, day)).map((e) => {
                    // Position the block by its start time and length
                    const top = ((toMinutes(e.start) - GRID_START * 60) / 60) * HOUR_PX
                    const height = Math.max(((toMinutes(e.end) - toMinutes(e.start)) / 60) * HOUR_PX, 22)
                    return (
                      <div key={e.id} className={`sc-event ${e.type}`} style={{ top, height }}>
                        <strong>{e.title}</strong>
                        <small>{formatTime(e.start)}</small>
                        <button type="button" className="sc-del" aria-label={`Delete ${e.title}`} onClick={() => deleteEvent(e.id)}>
                          ×
                        </button>
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          {/* Legend */}
            <div className="sc-legend">
              {Object.entries(TYPES).map(([key, label]) => <span key={key} className={`sc-chip ${key}`}>{label}</span>)}
            </div>
          </div>
        </section>

        {/* ----- Right column: next up + upcoming ----- */}
        <aside className="sc-side">
          <section className="sc-card">
            <h2>Next up</h2>
            {next ? (
              <>
                <p className="sc-when">{whenLabel(next.day, next.event.start, now)}</p>
                <p className="sc-title">{next.event.title}</p>
                <p className="sc-meta">{TYPES[next.event.type]}</p>
              </>
            ) : (
              <p className="sc-empty">Nothing scheduled. Add a class or study session.</p>
            )}
          </section>

          <section className="sc-card">
            <h2>Coming up</h2>
            {later.length > 0 ? (
              <ul className="sc-list">
                {later.map((item) => (
                  <li key={`${item.event.id}-${toKey(item.day)}`}>
                    <span>{whenLabel(item.day, item.event.start, now)}</span>
                    <strong>{item.event.title}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="sc-empty">No other events in the next two weeks.</p>
            )}
          </section>
        </aside>
      </div>

      {/* Add-event pop-up */}
      {showForm && <EventForm onSave={addEvent} onCancel={() => setShowForm(false)} />}
    </Layout>
  )
}