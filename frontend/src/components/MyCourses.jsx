// ===== "My courses" card for the Profile page =====
// Lets the user add and remove their own courses. Saved in the browser for now (see utils/myCourses.js).
import { useState } from 'react'
import { loadCourses, saveCourses } from '../utils/myCourses.js'
import './MyCourses.css'

export default function MyCourses({ userId }) {
  const [courses, setCourses] = useState(() => loadCourses(userId))
  const [text, setText] = useState('')
  const [error, setError] = useState('')

  // ----- Add a course (blocks empty and duplicate entries) -----
  function addCourse(e) {
    e.preventDefault()
    const name = text.trim()
    if (!name) return
    if (courses.some(c => c.toLowerCase() === name.toLowerCase())) {
      setError('That course is already on your list.')
      return
    }
    const updated = [...courses, name]
    setCourses(updated)
    saveCourses(userId, updated)
    setText('')
    setError('')
  }

  // ----- Remove a course -----
  function removeCourse(name) {
    const updated = courses.filter(c => c !== name)
    setCourses(updated)
    saveCourses(userId, updated)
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
          onChange={e => { setText(e.target.value); setError('') }}
        />
        <button className="mc-add">Add</button>
      </form>
      {error && <p className="mc-error">{error}</p>}

      {/* ----- Course list ----- */}
      {courses.length ? (
        <ul className="mc-list">
          {courses.map(c => (
            <li key={c}>
              <span>{c}</span>
              <button onClick={() => removeCourse(c)} aria-label={`Remove ${c}`}>×</button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mc-empty">No courses yet. Add your first one above.</p>
      )}
    </section>
  )
}
