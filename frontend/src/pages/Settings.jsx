// ===== Account settings page =====
// Shows the signed-in user's account info and lets them edit name/email and change their password.
// Needs two backend routes (until they exist, saving shows a friendly "not available yet" message):
//   PATCH /auth/me               body: { full_name, email }
//   POST  /auth/change-password  body: { current_password, new_password }
import { useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import GoogleButton from '../components/GoogleButton.jsx'
import { apiFetch, saveToken, isRemembered, clearToken } from '../api/client.js'
import { clearDraft } from '../utils/onboardingDraft.js'
import './Settings.css'

// ----- Turns an API error into a message a person can read -----
function friendlyError(err) {
  const text = String(err?.message || err || '')
  if (/404|405|not found|method not allowed/i.test(text)) {
    return "This isn't available yet. The backend route for it hasn't been added."
  }
  return text || 'Something went wrong. Please try again.'
}

export default function Settings() {
  const { user } = useOutletContext()
  const navigate = useNavigate()

  // ----- Account info form -----
  const [fullName, setFullName] = useState(user.full_name || '')
  const [email, setEmail] = useState(user.email || '')
  const [infoMsg, setInfoMsg] = useState(null) // { type: 'ok' | 'error', text }
  const [savingInfo, setSavingInfo] = useState(false)
  
  const [savedEmail, setSavedEmail] = useState(user.email || '')
  const [infoPassword, setInfoPassword] = useState('')
  const emailChanged = email.trim().toLowerCase() !== savedEmail.toLowerCase()

  // ----- Password form -----
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [pwMsg, setPwMsg] = useState(null)
  const [savingPw, setSavingPw] = useState(false)

  // ----- Delete account -----
  const [confirming, setConfirming] = useState(false)
  const [delText, setDelText] = useState('')
  const [delPassword, setDelPassword] = useState('')
  const [delMsg, setDelMsg] = useState(null)
  const [deleting, setDeleting] = useState(false)

  async function deleteAccount(body) {
    setDelMsg(null)
    setDeleting(true)
    try {
      await apiFetch('/auth/delete-account', { method: 'POST', auth: true, body })
      clearToken()
      clearDraft(user.id)
      navigate('/login', { replace: true })
    } catch (err) {
      setDelMsg({ type: 'error', text: friendlyError(err) })
      setDeleting(false)
    }
  }

  // ----- Save name + email -----
  async function saveInfo(e) {
    e.preventDefault()
    setInfoMsg(null)
    if (!fullName.trim() || !email.trim()) {
      setInfoMsg({ type: 'error', text: 'Name and email can\'t be empty.' })
      return
    }
    setSavingInfo(true)
    try {
      const updated = await apiFetch('/auth/me', {
        method: 'PATCH',
        auth: true,
        body: {
          full_name: fullName.trim(),
          email: email.trim(),
          current_password: emailChanged ? infoPassword : undefined,
        },
      })
      setSavedEmail(updated.email)
      setInfoPassword('')
      setInfoMsg({ type: 'ok', text: 'Saved. Your sidebar name updates the next time you sign in.' })
    } catch (err) {
      setInfoMsg({ type: 'error', text: friendlyError(err) })
    } finally {
      setSavingInfo(false)
    }
  }

  // ----- Change password -----
  async function savePassword(e) {
    e.preventDefault()
    setPwMsg(null)
    if (next.length < 8) {
      setPwMsg({ type: 'error', text: 'New password must be at least 8 characters.' })
      return
    }
    if (next !== confirm) {
      setPwMsg({ type: 'error', text: "New passwords don't match." })
      return
    }
    setSavingPw(true)
    try {
      const remember = isRemembered() // read before saveToken replaces the stored token
      const { access_token } = await apiFetch('/auth/change-password', {
        method: 'POST',
        auth: true,
        body: { current_password: current, new_password: next, remember },
      })
      saveToken(access_token, remember) // the old token stops working after a password change
      setPwMsg({ type: 'ok', text: 'Password updated.' })
      setCurrent('')
      setNext('')
      setConfirm('')
    } catch (err) {
      setPwMsg({ type: 'error', text: friendlyError(err) })
    } finally {
      setSavingPw(false)
    }
  }

  return (
    <Layout title="Account settings" description="View and update your account details.">
      <div className="st">

        {/* ----- Account info ----- */}
        <section className="st-card">
          <h2>Your Information</h2>
          <p className="st-note">You may change your name and email at any time</p>
          <form onSubmit={saveInfo} className="st-form">
            <label className="st-label" htmlFor="st-name">Full name</label>
            <input id="st-name" className="input" value={fullName}
              onChange={e => setFullName(e.target.value)} />

            <label className="st-label" htmlFor="st-email">Email</label>
            <input id="st-email" type="email" className="input" value={email}
              onChange={e => setEmail(e.target.value)} />

            {emailChanged && (
              <>
                <label className="st-label" htmlFor="st-info-pw">Current password (needed to change your email)</label>
                <input id="st-info-pw" type="password" className="input" autoComplete="current-password"
                  value={infoPassword} onChange={e => setInfoPassword(e.target.value)} />
              </>
            )}
            {infoMsg && <p className={`st-msg ${infoMsg.type}`}>{infoMsg.text}</p>}
            <button className="st-btn" disabled={savingInfo}>
              {savingInfo ? 'Saving…' : 'Save changes'}
            </button>
          </form>
        </section>

        {/* ----- Password ----- */}
        {user.has_password && (
          <section className="st-card">
            <h2>Password</h2>
            <p className="st-note">Choose a new password of at least 8 characters.</p>
            <form onSubmit={savePassword} className="st-form">
              <label className="st-label" htmlFor="st-cur">Current password</label>
              <input id="st-cur" type="password" className="input" autoComplete="current-password"
                value={current} onChange={e => setCurrent(e.target.value)} />

              <label className="st-label" htmlFor="st-new">New password</label>
              <input id="st-new" type="password" className="input" autoComplete="new-password"
                value={next} onChange={e => setNext(e.target.value)} />

              <label className="st-label" htmlFor="st-conf">Confirm new password</label>
              <input id="st-conf" type="password" className="input" autoComplete="new-password"
                value={confirm} onChange={e => setConfirm(e.target.value)} />

              {pwMsg && <p className={`st-msg ${pwMsg.type}`}>{pwMsg.text}</p>}
              <button className="st-btn" disabled={savingPw || !current || !next || !confirm}>
                {savingPw ? 'Updating…' : 'Update password'}
              </button>
            </form>
          </section>
        )}

        {/* ----- Delete Account ----- */}
        <section className="st-card st-danger">
          <h2>Delete account</h2>
          <p className="st-note">
            This permanently deletes your profile, courses, availability, group membership and messages. It cannot be undone.
          </p>

          {!confirming ? (
            <button type="button" className="st-btn st-btn-danger" onClick={() => setConfirming(true)}>
              Delete my account
            </button>
          ) : (
            <div className="st-form">
              <label className="st-label" htmlFor="st-del-text">Type DELETE to confirm</label>
              <input id="st-del-text" className="input" autoComplete="off"
                value={delText} onChange={e => setDelText(e.target.value)} />

                {user.has_password ? (
                  <>
                    <label className="st-label" htmlFor="st-del-pw">Your password</label>
                    <input id="st-del-pw" type="password" className="input" autoComplete="current-password"
                      value={delPassword} onChange={e => setDelPassword(e.target.value)} />
                      {delMsg && <p className={`st-msg ${delMsg.type}`}>{delMsg.text}</p>}
                      <button type="button" className="st-btn st-btn-danger"
                        disabled={deleting || delText !== 'DELETE' || !delPassword}
                        onClick={() => deleteAccount({  password: delPassword })}>
                          {deleting ? 'Deleting...' : 'Permanently delete my account'}
                        </button>
                  </>
                ) : (
                  <>
                    <p className="st-note">Your account uses Google, so confirm with Google to finish</p>
                    {delText === 'DELETE' && !deleting && (
                      <GoogleButton text="continue_with" errorClassName="st-msg error"
                        onCredential={(credential) => deleteAccount({ credential })} />
                    )}
                    {delMsg && <p className={`st-msg ${delMsg.type}`}>{delMsg.text}</p>}
                  </>
                )}
                
                <button type="button" className="st-btn st-btn-ghost" onClick={() => { setConfirming(false); setDelText(''); setDelPassword('') }}>
                  Cancel
                </button>
            </div>
          )}
        </section>

      </div>
    </Layout>
  )
}
