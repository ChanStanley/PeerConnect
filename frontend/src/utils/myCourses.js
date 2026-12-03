// ===== My courses: browser-only storage =====
// Saved per user in localStorage until the backend can return a user's courses.
// Other pages (Matches, Groups) can import loadCourses() later instead of hard-coding a course id.

const key = (userId) => `peerconnect_courses_${userId}`

// ----- Read the saved list (always returns an array of strings) -----
export function loadCourses(userId) {
  try {
    const list = JSON.parse(localStorage.getItem(key(userId)))
    return Array.isArray(list) ? list.filter(c => typeof c === 'string') : []
  } catch {
    return []
  }
}

// ----- Save the list (ignores storage errors, e.g. private browsing) -----
export function saveCourses(userId, courses) {
  try {
    localStorage.setItem(key(userId), JSON.stringify(courses))
  } catch {
    /* storage unavailable: the list just won't persist */
  }
}
