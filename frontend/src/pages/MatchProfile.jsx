//  Imports 
// import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import './MatchProfile.css'

//  Constants 
// Avatar colors, picked by user_id (same palette as the Matches page)
const AVATAR_COLORS = ['#8b5cf6', '#06b6d4', '#10b981', '#f87171', '#f59e0b', '#3b82f6']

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

export default function MatchProfile() {
  // The match is passed from the Matches page when "View profile" is clicked
  const match = useLocation().state?.match

  //  State 
//   // saved: whether the user saved this match (kept in memory for now)
//   const [saved, setSaved] = useState(false)

  // Opened directly or refreshed, so there is no match data: go back to the list
  if (!match) return <Navigate to="/matches" replace />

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
        {/* Left column: person, why you match, study style */}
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

          {/* ----- Study style (not available from the API yet) ----- */}
          <section className="mp-card">
            <h2>Study style</h2>
            <p className="mp-empty">
              {match.username}'s study style will show here once the backend shares it.
            </p>
          </section>
        </div>

        {/* Right column: schedule a session (not available yet) */}
        <aside className="mp-card mp-side">
          <h2>Schedule a session</h2>
          <p className="mp-note">Times that work for both of you will show here.</p>

          <div className="mp-field">
            <span className="mp-label">Course</span>
            <div className="mp-box">{match.name}</div>
          </div>

          {/* TODO: enable when there is an endpoint for sending study invites */}
          <button type="button" className="btn btn-primary" disabled>
            Send study invite
          </button>
          <p className="mp-note">Scheduling isn't available yet.</p>
        </aside>
      </div>
    </Layout>
  )
}