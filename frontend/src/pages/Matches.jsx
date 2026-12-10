//  Imports 
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import { apiFetch } from '../api/client.js'
import './Matches.css'

//  Constants 
// Avatar colors, picked by user_id so each person keeps the same color
const AVATAR_COLORS = ['#3f6b4a', '#8a5a3c', '#b5703f', '#6b7f5a', '#a0524a', '#5e6b73']


//  Helpers 
// Turns full name into initials for the avatar circle
const initials = (name = '') =>
  name.split(' ').filter(Boolean).map((part) => part[0]).slice(0, 2).join('').toUpperCase()

// Picks the badge text from the two match flags (null means no badge)
const badgeFor = (match) =>
  match.preferred_match ? 'Preferred match' : match.possible_match ? 'Possible match' : null

export default function Matches() {

  const navigate = useNavigate()
  
  //  State 
  // matches: list from the backend; loading/error drive what the page shows
  // saved: ids of the people the user has saved (kept in memory for now)
  const [matches, setMatches] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  //courses: the users courses from /profile/courses
  //courseIdL the course whose matches are showing (null until courses load)
  const [courses, setCourses] = useState([])
  const [courseId, setCourseId] = useState(null)
  

  //first loads user's courses, then loads matches for the first course
  useEffect(() => {
    apiFetch('/profile/courses', { auth: true })
      .then((data) => {
        setCourses(data)
        if(data.length > 0) setCourseId(data[0].id)
        else setLoading(false) // no courses, so nothing to load
      })
      .catch((err) => {
        setError(err.message)
        setLoading(false)
      })
  }, [])

  //  Load matches 
  //runs again every time the user picks a different course
  useEffect(() => {
    if(courseId === null) return
    let cancelled = false //ignores a slow response if the course changed again
    setLoading(true)
    setError('') // clear any old error before trying again
    setMatches([])
    apiFetch(`/courses/${courseId}/match-users/secondary`, { auth: true })
      .then((data) => { if (!cancelled) setMatches(data) })
      .catch((err) => { if (!cancelled) setError(err.message) })
      .finally(() => { if (!cancelled) setLoading(false) })
  }, [courseId])

  //  Handlers 
  // Adds or removes a person from the saved list
  // const toggleSave = (id) => {
  //   // TODO: save to the API
  //   setSaved((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  // }

    const handleView = (match) => {
    // Pass the match along so the profile page doesn't need another request
    navigate(`/matches/${match.user_id}`, { state: { match } })
  }

  //  Page layout 
  return (
    <Layout title="Your best study matches" description="Select a course to see your matches">

      {/* Course picker (only when the user has more than one course) */}
      {courses.length > 1 && (
        <div className = "match-course">
          <label htmlFor = "match-course">Course</label>
          <select
            id = "match-course"
            className = "input"
            value = {courseId ?? ''}
            onChange = {(e) => setCourseId(Number(e.target.value))}
          >
            {courses.map((c) => (
              <option key = {c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
      )}

      {/* No courses at all */}
      {!loading && !error && courses.length === 0 && (
        <p className = "match-status">Add your courses from your profile to see matches.</p>
      )}

      {/* Status messages */}
      {loading && <p className = "match-status">Finding your matches...</p>}
      {error && <p className = "match-status error" role = "alert">{error}</p>}
      {!loading && !error && matches.length > 0 && matches.length === 0 && (
        <p className = "match-status">No matches yet. Check back soon.</p>
      )}

      {/* Count above the grid */}
      {matches.length > 0 && (
        <p className="match-count">{matches.length} {matches.length === 1 ? 'match' : 'matches'}</p>
      )}

      {/* Grid of match cards */}
      <div className="match-grid">
        {matches.map((match) => {
          const badge = badgeFor(match)
          // const isSaved = saved.includes(match.user_id)
          return (
            <article key={match.user_id} className="match-card">
              {/* Top: avatar, person's name, badge */}
              {/* Note: the API's `username` is the person; `name` and `description` describe the course */}
              <div className="match-head">
                <span
                  className="match-avatar"
                  style={{ background: AVATAR_COLORS[match.user_id % AVATAR_COLORS.length] }}
                  aria-hidden="true"
                >
                  {initials(match.username)}
                </span>
                <div className="match-who">
                  <h2>{match.username}</h2>
                  <p className="match-username">Study partner</p>
                </div>
                {badge && (
                  <span className={`match-badge ${match.preferred_match ? 'preferred' : 'possible'}`}>{badge}</span>
                )}
              </div>

              {/* Shared course */}
              <div className="match-section">
                <span className="match-label">{match.exact ? 'Shared course' : 'Related course'}</span>
                <div className="match-chips">
                  <span className="match-chip">{match.name}</span>
                </div>
                {/* Only shown when the course has a description */}
                {match.description && <p className="match-desc">{match.description}</p>}
              </div>

              {/* Actions */}
              <div className="match-actions">
                <button type="button" className="btn btn-primary" onClick={() => handleView(match)}>
                  View profile
                </button>
                {/* <button
                  type="button"
                  className={`btn match-save ${isSaved ? 'on' : ''}`}
                  aria-pressed={isSaved}
                  onClick={() => toggleSave(match.user_id)}
                >
                  {isSaved ? 'Saved' : 'Save'}
                </button> */}
              </div>
            </article>
          )
        })}
      </div>
    </Layout>
  )
}