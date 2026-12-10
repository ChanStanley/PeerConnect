//  Imports 
import { useState } from 'react'
import { Link, Navigate, useLocation, useOutletContext } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import { addEvent, formatTime } from '../utils/calendarEvents.js'
import './MatchProfile.css'

//  Constants 
// Avatar colors, picked by user_id (same palette as the Matches page)
const AVATAR_COLORS = ['#3f6b4a', '#8a5a3c', '#b5703f', '#6b7f5a', '#a0524a', '#5e6b73']

//  Helpers 
// Turns "Amaya Mangual" into "AM" for the avatar circle
const initials = (name = '') =>
  name.split(' ').filter(Boolean).map((part) => part[0]).slice(0, 2).join('').toUpperCase()

// Text for the schedule row, based on the two match flags
function scheduleFit(match) {
  if (match.preferred_match) return 'Your preferred study times overlap'
  if (match.possible_match) return 'Your possible study times overlap'
  return 'No overlapping study times found yet'
}

// Today as "2026-12-10" (local time, same format the Schedule page saves)
const todayKey = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// "15:30" -> minutes since midnight
const toMin = (t) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

//hourly time choices for the sessions 
const HOURS = Array.from({ length: 16 }, (_, i) => `${String(i + 7).padStart(2, '0')}:00`) //7am - 10pm  // 07:00 to 22:00

export default function MatchProfile() {
  // The match is passed from the Matches page when "View profile" is clicked
  const match = useLocation().state?.match
  // The logged-in user, provided by the route guard
  const ctx = useOutletContext()
  const userId = ctx?.user?.id ?? 'guest'

  //  State 
  // session: the date and times picked for the study session
  // sessionMsg: result shown under the form ({ type: 'ok' | 'error', text } or null)
  const [session, setSession] = useState({ date: todayKey(), start: '16:00', end: '17:00' })
  const [sessionMsg, setSessionMsg] = useState(null)

  //  State 
  // saved: whether the user saved this match (kept in memory for now)
  // const [saved, setSaved] = useState(false)

  // Opened directly or refreshed, so there is no match data: go back to the list
  if (!match) return <Navigate to="/matches" replace />

    //  Handlers 
  // Puts the session on the user's own calendar (same storage the Schedule page uses)
  const handleAddSession = (e) => {
    e.preventDefault()
    if (!session.date) return setSessionMsg({ type: 'error', text: 'Pick a date.' })
    if (toMin(session.end) <= toMin(session.start)) {
      return setSessionMsg({ type: 'error', text: 'The end time must be after the start time.' })
    }
    if (toMin(session.start) < 7 * 60 || toMin(session.end) > 22 * 60) {
      return setSessionMsg({ type: 'error', text: 'Choose times between 7 AM and 10 PM.' })
    }
    addEvent(userId, {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: `${match.name} with ${match.username}`,
      type: 'study',
      date: session.date,
      start: session.start,
      end: session.end,
      repeat: false,
    })
    setSessionMsg({ type: 'ok', text: 'Added to your schedule.' })
  }

  // Note: the API's `username` is the person; `name` and `description` describe the course
  const badge = match.preferred_match ? 'Preferred match' : match.possible_match ? 'Possible match' : null

  //  Page layout 
  return (
    <Layout title="Match profile" description={`See why you and ${match.username} matched.`}>
      {/* Top bar: back link + save */}
      <div className="mp-top">
        <Link to="/matches" className="mp-back">← Back to matches</Link>
        {/* <button
          type="button"
          className={`btn mp-save ${saved ? 'on' : ''}`}
          aria-pressed={saved}
          onClick={() => setSaved(!saved)} // TODO: save to the API
        >
          {saved ? 'Saved' : 'Save match'}
        </button> */}
      </div>

      <div className="mp-layout">
        {/* Left column: person, why you match */}
        <div className="mp-main">
          {/* ----- Header card ----- */}
          <section className="mp-card mp-header">
            <span
              className="mp-avatar"
              style={{ background: AVATAR_COLORS[match.user_id % AVATAR_COLORS.length] }}
              aria-hidden="true"
            >
              {initials(match.username)}
            </span>
            <div className="mp-who">
              <h2 className="mp-name">{match.username}</h2>
              <p className="mp-sub">Study partner</p>
            </div>
            {badge && (
              <span className={`mp-badge ${match.preferred_match ? 'preferred' : 'possible'}`}>{badge}</span>
            )}
          </section>

          {/* ----- Why you match ----- */}
          <section className="mp-card">
            <h2>Why you match</h2>
            <ul className="mp-why">
              <li>
                <strong>Course</strong>
                <span>{match.name}</span>
                {match.description && <span>{match.description}</span>}
              </li>
              <li>
                <strong>Schedule fit</strong>
                <span>{scheduleFit(match)}</span>
              </li>
              {/* TODO: add campus, goals, and an overlap count when the backend returns them */}
            </ul>
          </section>
        </div>

        {/* Right column: add a study session to your own calendar */}
        <aside className="mp-card mp-side">
          <h2>Schedule a session</h2>
          <p className="mp-note">Pick a time and it goes on your calendar.</p>

          <form onSubmit={handleAddSession}>
            <div className="mp-field">
              <span className="mp-label">Course</span>
              <div className="mp-box">{match.name}</div>
            </div>

            {/* Date */}
            <div className="mp-field">
              <label className="mp-label" htmlFor="mp-date">Date</label>
              <input
                id="mp-date"
                type="date"
                className="input"
                value={session.date}
                onChange={(e) => setSession({ ...session, date: e.target.value })}
              />
            </div>

            {/* Start and end time side by side */}
            <div className="mp-times">
              <div className="mp-field">
                <label className="mp-label" htmlFor="mp-start">Start</label>
                <select
                  id="mp-start"
                  className="input"
                  value={session.start}
                  onChange={(e) => setSession({ ...session, start: e.target.value })}
                >
                  {HOURS.slice(0, -1).map((t) => <option key = {t} value={t}>{formatTime(t)}</option>)}
                </select>
              </div>
              <div className="mp-field">
                <label className="mp-label" htmlFor="mp-end">End</label>
                <select
                  id="mp-end"
                  className="input"
                  value={session.end}
                  onChange={(e) => setSession({ ...session, end: e.target.value })}
                >
                  {HOURS.slice(1).map((t) => <option key = {t} value={t}>{formatTime(t)}</option>)}
                </select>
              </div>
            </div>

            {sessionMsg && (
              <p className={`mp-msg ${sessionMsg.type}`} role={sessionMsg.type === 'error' ? 'alert' : 'status'}>
                {sessionMsg.text}
              </p>
            )}

            <button type="submit" className="btn btn-primary">Add to my schedule</button>
          </form>
        </aside>
      </div>
    </Layout>
  )
}