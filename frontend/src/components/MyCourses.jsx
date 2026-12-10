// ===== "My courses" card for the Profile page =====
// Shows the user's real courses from the backend and lets them add or remove one.
import { useEffect, useState } from 'react'
import { apiFetch } from '../api/client.js'
import './MyCourses.css'

// Turns a failed remove into a readable message
const removeMessage = (text = '') =>
  /not found|method not allowed/i.test(text)
    ? "Removing courses isn't available yet."
    : text || 'Could not remove that course. Please try again.'

export default function MyCourses() {
  // ----- State -----
  // courses: the user's courses from /profile/courses ({ id, name, description, has_group })
  // loading: true until the first load finishes
  // text: what's typed in the add box
  // error: message shown under the form
  // busy: true while an add or remove request is running
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // ----- Load the courses (returns the list, or null if it failed) -----
  const loadList = () =>
    apiFetch('/profile/courses', { auth: true })
      .then((data) => { setCourses(data); return data })
      .catch((err) => { setError(err.message); return null })

  useEffect(() => {
    loadList().finally(() => setLoading(false))
  }, [])

  // ----- Add a course (blocks empty and duplicate entries) -----
  async function addCourse(e) {
    e.preventDefault()
    const name = text.trim()
    if (!name || busy) return
    if (courses.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      setError('That course is already on your list.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await apiFetch('/courses', { method: 'POST', auth: true, body: { name, description: '' } })
      setText('')
      await loadList() // fetch the list again so it shows what the backend really has
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  // ----- Remove a course -----
  // Needs DELETE /courses/{id} on the backend. After trying, the list is fetched again,
  // and an error shows only if the course is still there
  async function removeCourse(course) {
    if (busy) return
    setBusy(true)
    setError('')
    let failure = ''
    try {
      await apiFetch(`/courses/${course.id}`, { method: 'DELETE', auth: true })
    } catch (err) {
      failure = err.message
    }
    const fresh = await loadList()
    if (fresh && fresh.some((c) => c.id === course.id)) setError(removeMessage(failure))
    setBusy(false)
  }

  return (
    <section className="mc">
      <h2>My courses</h2>
      <p className="mc-note">The classes you're taking this semester.</p>

      {/* ----- Add form ----- */}
      <form className="mc-form" onSubmit={addCourse}>
        <input
          className="input"
          placeholder="e.g. CSCI 340"
          maxLength={60}
          value={text}
          onChange={(e) => { setText(e.target.value); setError('') }}
        />
        <button className="mc-add" disabled={busy}>{busy ? 'Working...' : 'Add'}</button>
      </form>
      {error && <p className="mc-error">{error}</p>}

      {/* ----- Course list ----- */}
      {loading ? (
        <p className="mc-empty">Loading your courses...</p>
      ) : courses.length ? (
        <ul className="mc-list">
          {courses.map((c) => (
            <li key={c.id}>
              <span>{c.name}</span>
              <button type="button" disabled={busy} onClick={() => removeCourse(c)} aria-label={`Remove ${c.name}`}>×</button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mc-empty">No courses yet. Add your first one above.</p>
      )}
    </section>
  )
}