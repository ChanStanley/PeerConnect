//  Imports 
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import { apiFetch } from '../api/client.js'
import { dayLabel, formatTime, getUpcoming, loadEvents } from '../utils/calendarEvents.js'
import './Profile.css'
import MyCourses from '../components/MyCourses.jsx'

//  Constants 
// TODO: replace with the user's real course id (same temporary value as Matches)
const COURSE_ID = 5

//  Helpers 
// "Good morning", "Good afternoon", or "Good evening" from the hour of the day
function greeting(hour) 
{
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export default function Profile() 
{
  const navigate = useNavigate()

  // The logged-in user, provided by the route guard
  const ctx = useOutletContext()
  const user = ctx?.user ?? {}
  const firstName = user.full_name?.split(' ')[0] || 'there'

  //  State 
  const [now] = useState(() => new Date())
  const [matches, setMatches] = useState([])

  //  Load matches (used for the stat tile and "Suggested next") 
  useEffect(() => {
    apiFetch(`/courses/${COURSE_ID}/match-users`, { auth: true })
      .then((data) => setMatches(data))
      .catch(() => setMatches([])) // no matches is fine on this page
  }, [])

  //  Calendar data 
  const events = useMemo(() => loadEvents(user.id ?? 'guest'), [user.id])
  const sessions = useMemo(() => getUpcoming(events, now, 14, 'study'), [events, now])
  const classCount = events.filter((e) => e.type === 'class').length

  // Best match to suggest: a preferred match first, otherwise the first one
  const suggested = matches.find((m) => m.preferred_match) ?? matches[0]

  const dateText = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

  //  Page layout 
  return (
    <Layout title={`${greeting(now.getHours())}, ${firstName}`} description={"Here's your week at a glance."}>
      {/* Top: find a study partner */}
      <div className="pf-top">
        <button type="button" className="btn btn-primary pf-find" onClick={() => navigate('/matches')}>
          Find a study partner
        </button>
      </div>

      {/* Stat tiles */}
      <div className="pf-stats">
        <div className="pf-stat"><strong>{matches.length}</strong><span>Matches found</span></div>
        <div className="pf-stat"><strong>{sessions.length}</strong><span>Upcoming study sessions</span></div>
        <div className="pf-stat"><strong>{classCount}</strong><span>Classes on your calendar</span></div>
      </div>

      <div className="pf-layout">
        {/* ----- Left: upcoming study sessions ----- */}
        <div className="pf-main">
        <section className="pf-card">
          <div className="pf-head">
            <h2>Upcoming study sessions</h2>
            <button type="button" className="pf-link" onClick={() => navigate('/schedule')}>View calendar</button>
          </div>

          {sessions.length > 0 ? (
            <ul className="pf-sessions">
              {sessions.slice(0, 5).map((item) => (
                <li key={`${item.event.id}-${item.start.getTime()}`} className="pf-session">
                  <span className="pf-time">{formatTime(item.event.start)}</span>
                  <div>
                    <strong>{item.event.title}</strong>
                    <p>{dayLabel(item.day, now)}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="pf-empty">No study sessions yet. Add one on your calendar.</p>
          )}
        </section>
        {/*MY COURSES COMPONENT*/}
        <MyCourses userId={user.id} />
        </div>

        {/* ----- Right: suggested next + account ----- */}
        <aside className="pf-side">
          <section className="pf-card">
            <h2>Suggested next</h2>
            {suggested ? (
              <>
                {/* Note: the API's `username` is the person; `name` is the course */}
                <p className="pf-strong">Meet {suggested.username} for {suggested.name}</p>
                <p className="pf-muted">
                  {suggested.preferred_match ? 'Preferred match' : suggested.possible_match ? 'Possible match' : 'Study partner'}
                </p>
                <button
                  type="button"
                  className="btn btn-primary pf-view"
                  onClick={() => navigate(`/matches/${suggested.user_id}`, { state: { match: suggested } })}
                >
                  View match
                </button>
              </>
            ) : (
              <p className="pf-empty">No matches yet. Check back soon.</p>
            )}
          </section>

          <section className="pf-card">
            <h2>Your account</h2>
            <p className="pf-strong">{user.full_name}</p>
            <p className="pf-muted">{user.email}</p>
          </section>
        </aside>
      </div>
    </Layout>
  )
}