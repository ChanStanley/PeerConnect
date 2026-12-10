//  Imports
import { useEffect, useState } from 'react'
import Layout from '../components/Layout.jsx'
import { apiFetch } from '../api/client.js'
import './courses.css'

//  Constants
// Longest group name the backend accepts (StudyGroupIn.name max_length)
const NAME_MAX = 50

export default function Courses() {
  //  State
  // courses: the user's courses from the backend ({ id, name, description, has_group })
  // loading: true while any request is running (first load, finding groups, creating a group)
  // error: shown when the course list can't be loaded
  // pending: which course and which button is waiting on the backend ({ id, action } or null)
  // message: result shown under one course row ({ courseId, type: 'ok' | 'error', text } or null)
  // matchGroups: groups found for each course, keyed by course id
  //   ({ group_id, group_name, name, description, preferred_match, possible_match })
  // joinStatus: result of joining each group, keyed by group id ('pending' | 'accepted')
  // groupMessage: result shown under one matched group ({ groupId, type: 'ok' | 'error', text } or null)
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(null)
  const [message, setMessage] = useState(null)
  const [matchGroups, setMatchGroups] = useState({})
  const [joinStatus, setJoinStatus] = useState({})
  const [groupMessage, setGroupMessage] = useState(null)
  // createFor: the course the create-group pop-up is open for (null when closed)
  // groupName: the name typed in the pop-up
  // formError: error shown inside the pop-up (empty name or a backend error)
  const [createFor, setCreateFor] = useState(null)
  const [groupName, setGroupName] = useState('')
  const [formError, setFormError] = useState('')
  // viewCourse: the course whose details pop-up is open (null when closed)
  const [viewCourse, setViewCourse] = useState(null)

  //  Load courses
  useEffect(() => {
    apiFetch('/profile/courses', { auth: true })
      .then((data) => setCourses(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  //  Handlers
  // Asks the backend for study groups that match this course and shows them under the row
  const findGroups = async (course) => {
    setMessage(null)
    setGroupMessage(null)
    setPending({ id: course.id, action: 'find' })
    setLoading(true)
    try {
      const groups = await apiFetch(`/courses/${course.id}/match-groups`, { auth: true })
      setMatchGroups((prev) => ({ ...prev, [course.id]: groups }))
    } catch (err) {
      setMessage({ courseId: course.id, type: 'error', text: err.message })
    } finally {
      setPending(null)
      setLoading(false)
    }
  }

  // Opens the create-group pop-up for this course with a suggested name filled in
  const openCreate = (course) => {
    setMessage(null)
    setFormError('')
    setGroupName(`${course.name} study group`.slice(0, NAME_MAX))
    setCreateFor(course)
  }

  // Closes the pop-up (not while the request is still running)
  const closeCreate = () => {
    if (pending?.action === 'create') return
    setCreateFor(null)
  }

  // Creates the study group with the name from the pop-up. On success the pop-up
  // closes and the course is marked as having a group; on error it stays open
  const createGroup = async (e) => {
    e.preventDefault()
    const course = createFor
    const name = groupName.trim()
    if (!name) return setFormError('Give the group a name.')

    setFormError('')
    setPending({ id: course.id, action: 'create' })
    setLoading(true)
    try {
      const group = await apiFetch('/study_groups', {
        method: 'POST',
        auth: true,
        body: { course_id: course.id, name },
      })
      setCourses((prev) => prev.map((c) => (c.id === course.id ? { ...c, has_group: true } : c)))
      setMessage({ courseId: course.id, type: 'ok', text: `Created "${group.name}".` })
      setCreateFor(null)
    } catch (err) {
      setFormError(err.message)
    } finally {
      setPending(null)
      setLoading(false)
    }
  }

  // Sends a join request to a matched group. If the group had already invited
  // the user, the backend accepts it right away and the status comes back 'accepted'
  const joinGroup = async (group) => {
    setMessage(null)
    setGroupMessage(null)
    setPending({ id: group.group_id, action: 'join' })
    setLoading(true)
    try {
      const request = await apiFetch(`/study_groups/${group.group_id}/requests`, {
        method: 'POST',
        auth: true,
        body: { request_type: 'join' },
      })
      setJoinStatus((prev) => ({ ...prev, [group.group_id]: request.status }))
      setGroupMessage({
        groupId: group.group_id,
        type: 'ok',
        text: request.status === 'accepted'
          ? `You joined "${group.group_name}".`
          : `Request sent to "${group.group_name}".`,
      })
    } catch (err) {
      setGroupMessage({ groupId: group.group_id, type: 'error', text: err.message })
    } finally {
      setPending(null)
      setLoading(false)
    }
  }

  // True when this exact button is the one waiting on the backend
  // (target is a course for find/create, a matched group for join)
  const isPending = (id, action) => pending?.id === id && pending?.action === action

  //  Page layout
  return (
    <Layout title="My courses" description="Your courses this semester. Find a study group or start your own.">
      {/* Status messages (the loading text only shows before the list exists) */}
      {loading && courses.length === 0 && <p className="crs-status">Loading your courses...</p>}
      {error && <p className="crs-status error" role="alert">{error}</p>}
      {!loading && !error && courses.length === 0 && (
        <p className="crs-status">No courses yet. Add them from your profile.</p>
      )}

      {/* Count above the list */}
      {courses.length > 0 && (
        <p className="crs-count">{courses.length} {courses.length === 1 ? 'course' : 'courses'}</p>
      )}

      {/* One row per course: details on the left, actions on the right */}
      <ul className="crs-list">
        {courses.map((course) => (
          // Clicking anywhere on the card opens the details pop-up, except on its
          // buttons (Find groups, Create group, Join) and the matched groups list
          <li
            key={course.id}
            className="crs-row"
            onClick={(e) => {
              if (e.target.closest('button, .crs-groups, .crs-message')) return
              setViewCourse(course)
            }}
          >
            <div className="crs-main">
              {/* Course name: also a button so keyboard users can open the pop-up */}
              <div className="crs-info">
                <button
                  type="button"
                  className="crs-name"
                  title="View course details"
                  onClick={() => setViewCourse(course)}
                >
                  <h2>{course.name}</h2>
                </button>
              </div>

              {/* Actions */}
              <div className="crs-actions">
                <button
                  type="button"
                  className="btn"
                  disabled={loading}
                  onClick={() => findGroups(course)}
                >
                  {isPending(course.id, 'find') ? 'Finding...' : 'Find groups'}
                </button>

                {course.has_group ? (
                  <span className="crs-has-group">Already has a group</span>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={loading}
                    onClick={() => openCreate(course)}
                  >
                    Create group
                  </button>
                )}
              </div>
            </div>

            {/* Result of the last action on this course */}
            {message?.courseId === course.id && (
              <p
                className={`crs-message ${message.type}`}
                role={message.type === 'error' ? 'alert' : 'status'}
              >
                {message.text}
              </p>
            )}

            {/* Matched groups, only after "Find groups" has run for this course */}
            {matchGroups[course.id] && (
              <div className="crs-groups">
                <p className="crs-groups-title">
                  {matchGroups[course.id].length === 0
                    ? 'No matching groups found yet.'
                    : `${matchGroups[course.id].length} matching ${matchGroups[course.id].length === 1 ? 'group' : 'groups'}`}
                </p>

                <ul className="crs-group-list">
                  {matchGroups[course.id].map((group) => (
                    <li key={group.group_id} className="crs-group">
                      <div className="crs-group-main">
                        <div className="crs-info">
                          <h3>{group.group_name}</h3>
                          <p className="crs-desc">
                            {group.name}
                            {group.description && ` · ${group.description}`}
                          </p>
                          {/* Schedule overlap with the group */}
                          {(group.preferred_match || group.possible_match) && (
                            <span className={`crs-overlap ${group.preferred_match ? 'preferred' : 'possible'}`}>
                              {group.preferred_match ? 'Preferred times overlap' : 'Possible times overlap'}
                            </span>
                          )}
                        </div>

                        {/* Join button, replaced by a label once a request is sent */}
                        <div className="crs-actions">
                          {joinStatus[group.group_id] ? (
                            <span className="crs-has-group">
                              {joinStatus[group.group_id] === 'accepted' ? 'Joined' : 'Request sent'}
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-primary"
                              disabled={loading}
                              onClick={() => joinGroup(group)}
                            >
                              {isPending(group.group_id, 'join') ? 'Sending...' : 'Join'}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Result of joining this group */}
                      {groupMessage?.groupId === group.group_id && (
                        <p
                          className={`crs-message ${groupMessage.type}`}
                          role={groupMessage.type === 'error' ? 'alert' : 'status'}
                        >
                          {groupMessage.text}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </li>
        ))}
      </ul>

      {/* Course details pop-up: clicking the dark background, ×, Close or Escape closes it */}
      {viewCourse && (
        <div
          className="crs-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="crs-view-title"
          onClick={() => setViewCourse(null)}
          onKeyDown={(e) => e.key === 'Escape' && setViewCourse(null)}
        >
          {/* Clicking inside the box should not close it */}
          <div className="crs-modal" onClick={(e) => e.stopPropagation()}>
            <div className="crs-modal-head">
              <h2 id="crs-view-title">{viewCourse.name}</h2>
              <button
                type="button"
                className="crs-close"
                aria-label="Close"
                autoFocus
                onClick={() => setViewCourse(null)}
              >
                ×
              </button>
            </div>

            <div className="crs-field">
              <label>Description</label>
              <p className="crs-course-desc">
                {viewCourse.description || 'No description added for this course.'}
              </p>
            </div>

            {viewCourse.has_group && <span className="crs-has-group crs-modal-pill">Already has a group</span>}

            <div className="crs-modal-actions">
              <button type="button" className="btn" onClick={() => setViewCourse(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create-group pop-up: clicking the dark background or Cancel closes it */}
      {createFor && (
        <div
          className="crs-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="crs-create-title"
          onClick={closeCreate}
          onKeyDown={(e) => e.key === 'Escape' && closeCreate()}
        >
          {/* Clicking inside the form should not close it */}
          <form className="crs-modal" onClick={(e) => e.stopPropagation()} onSubmit={createGroup}>
            <div className="crs-modal-head">
              <h2 id="crs-create-title">Create a study group</h2>
              <button type="button" className="crs-close" aria-label="Close" onClick={closeCreate}>
                ×
              </button>
            </div>
            <p className="crs-desc">For {createFor.name}</p>

            {/* Name */}
            <div className="crs-field">
              <label htmlFor="crs-group-name">Group name</label>
              <input
                id="crs-group-name"
                className="input"
                autoFocus
                maxLength={NAME_MAX}
                placeholder="e.g. CSCI 135 study crew"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
              />
            </div>

            {formError && <p className="crs-message error" role="alert">{formError}</p>}

            {/* Actions */}
            <div className="crs-modal-actions">
              <button type="button" className="btn" disabled={loading} onClick={closeCreate}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {isPending(createFor.id, 'create') ? 'Creating...' : 'Create group'}
              </button>
            </div>
          </form>
        </div>
      )}
    </Layout>
  )
}
