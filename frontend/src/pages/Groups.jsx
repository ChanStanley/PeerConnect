//  Imports 
import { useEffect, useState } from 'react'
import Layout from '../components/Layout.jsx'
import { apiFetch } from '../api/client.js'
import './Matches.css' // reuses the match card styles

//  Constants 
// Avatar colors, picked by group_id so each group keeps the same color
const AVATAR_COLORS = ['#8b5cf6', '#06b6d4', '#10b981', '#f87171', '#f59e0b', '#3b82f6']

// TODO: replace with the user's real course id (same temporary value as Matches)
const COURSE_ID = 5

//  Helpers 
// Turns "CSCI 499 Study Crew" into "CS" for the avatar circle
const initials = (name = '') =>
  name.split(' ').filter(Boolean).map((part) => part[0]).slice(0, 2).join('').toUpperCase()

// Picks the badge text from the two match flags (null means no badge)
const badgeFor = (group) =>
  group.preferred_match ? 'Preferred match' : group.possible_match ? 'Possible match' : null

export default function Groups() {
  //  State 
  // groups: list from the backend; loading/error drive what the page shows
  // saved: ids of the groups the user has saved (kept in memory for now)
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState([])

  //  Load groups 
  useEffect(() => {
    setError('') // clear any old error before trying again
    apiFetch(`/courses/${COURSE_ID}/match-groups`, { auth: true })
      .then((data) => setGroups(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  //  Handlers 
  // Adds or removes a group from the saved list
  const toggleSave = (id) => {
    // TODO: save to the API
    setSaved((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const handleJoin = (group) => {
    // TODO: join the group (no join endpoint in /docs yet)
    console.log('Join group', group.group_name)
  }

  //  Page layout 
  return (
    <Layout title="Study groups" description="Groups that fit your courses, goals, and schedule.">
      {/* Status messages */}
      {loading && <p className="match-status">Finding groups for you...</p>}
      {error && <p className="match-status error" role="alert">{error}</p>}
      {!loading && !error && groups.length === 0 && (
        <p className="match-status">No groups yet. Check back soon.</p>
      )}

      {/* Count above the grid */}
      {groups.length > 0 && (
        <p className="match-count">{groups.length} {groups.length === 1 ? 'group' : 'groups'}</p>
      )}

      {/* Grid of group cards */}
      <div className="match-grid">
        {groups.map((group) => {
          const badge = badgeFor(group)
          const isSaved = saved.includes(group.group_id)
          return (
            <article key={group.group_id} className="match-card">
              {/* Top: avatar, group name, badge */}
              <div className="match-head">
                <span
                  className="match-avatar"
                  style={{ background: AVATAR_COLORS[group.group_id % AVATAR_COLORS.length] }}
                  aria-hidden="true"
                >
                  {initials(group.group_name)}
                </span>
                <div className="match-who">
                  <h2>{group.group_name}</h2>
                  <p className="match-username">Study group</p>
                </div>
                {badge && (
                  <span className={`match-badge ${group.preferred_match ? 'preferred' : 'possible'}`}>{badge}</span>
                )}
              </div>

              {/* Course this group studies */}
              <div className="match-section">
                <span className="match-label">Course</span>
                <div className="match-chips">
                  <span className="match-chip">{group.name}</span>
                </div>
                {/* Only shown when the course has a description */}
                {group.description && <p className="match-desc">{group.description}</p>}
              </div>

              {/* Actions */}
              <div className="match-actions">
                <button type="button" className="btn btn-primary" onClick={() => handleJoin(group)}>
                  Join group
                </button>
                <button
                  type="button"
                  className={`btn match-save ${isSaved ? 'on' : ''}`}
                  aria-pressed={isSaved}
                  onClick={() => toggleSave(group.group_id)}
                >
                  {isSaved ? 'Saved' : 'Save'}
                </button>
              </div>
            </article>
          )
        })}
      </div>
    </Layout>
  )
}