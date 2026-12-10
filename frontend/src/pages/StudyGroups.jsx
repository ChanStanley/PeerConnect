//  Imports
import { useEffect, useState } from 'react'
import Layout from '../components/Layout.jsx'
import { apiFetch } from '../api/client.js'
import { useOutletContext } from 'react-router-dom'
import GroupManage from '../components/GroupManage.jsx'
import GroupChat from '../components/GroupChat.jsx'
import './StudyGroups.css'

//  Constants
// Tabs shown above an open group (key is stored in state, label is shown).
// ownerOnly tabs are hidden from members, because the backend only lets the
// owner list a group's requests and match users against the group's course
const TABS = [
  { key: 'details', label: 'Details' },
  { key: 'chat', label: 'Chat' },
  // { key: 'sessions', label: 'Study sessions' },
  // { key: 'flashcards', label: 'Flashcards' },
  { key: 'requests', label: 'Requests', ownerOnly: true },
  { key: 'find', label: 'Find users', ownerOnly: true },
]

//  Request list
// One titled list of requests, used by both "View my requests" and a group's
// Requests tab. `show` picks what each row is about: 'group' shows the group
// (the user's own requests), 'user' shows the person (a group's requests).
// When onRespond is given, each row gets Decline / Accept buttons instead of the tag;
// responding is the { id, accept } of the answer being sent (null when none)
function RequestList({ title, requests, show, tag, emptyText, onRespond, responding }) {
  return (
    <>
      <p className="sg-section-title">{title} ({requests.length})</p>
      {requests.length === 0 ? (
        <p className="sg-status">{emptyText}</p>
      ) : (
        <ul className="sg-req-list">
          {requests.map((req) => (
            <li key={req.id} className="sg-req">
              <div>
                <h3>{show === 'group' ? req.group_name : req.user_name}</h3>
                {show === 'group' && req.course_name && <p className="sg-req-sub">{req.course_name}</p>}
              </div>
              {onRespond ? (
                <div className="sg-actions">
                  <button
                    type="button"
                    className="btn"
                    disabled={responding !== null}
                    onClick={() => onRespond(req, false)}
                  >
                    {responding?.id === req.id && !responding.accept ? 'Declining...' : 'Decline'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={responding !== null}
                    onClick={() => onRespond(req, true)}
                  >
                    {responding?.id === req.id && responding.accept ? 'Accepting...' : 'Accept'}
                  </button>
                </div>
              ) : (
                <span className="sg-tag">{tag}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

export default function StudyGroups() {
  //  get current user (page sits inside RequireOnboarding so it works)
  const { user } = useOutletContext()
  
  //  State
  // groups: the groups the user is in ({ id, name, open, course_id, course_name, is_owner })
  // loading / error: first load of the group list
  // view: what the middle of the page shows ({ type: 'group', id } | { type: 'requests' } | null)
  // requests: the user's pending requests ({ join: [...], invite: [...] } or null before the first fetch)
  // requestsLoading / requestsError: fetching the user's requests
  // tab: which tab of the open group is showing (a key from TABS)
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [view, setView] = useState(null)
  const [requests, setRequests] = useState(null)
  const [requestsLoading, setRequestsLoading] = useState(false)
  const [requestsError, setRequestsError] = useState('')
  const [tab, setTab] = useState('details')

  // Group tabs. Each result is stored with the group it belongs to, so a slow
  // response for one group is never shown after switching to another
  // groupRequests: { groupId, data: { join, invite } } for the Requests tab
  // groupNotice: result of a transfer or delete: { type, text }
  // matchUsers: { groupId, data: [{ user_id, username, name, description, preferred_match, possible_match }] }
  // tabLoading / tabError: fetching the open tab's data
  // inviteStatus: result of inviting each user, keyed by `${groupId}-${userId}` ('pending' | 'accepted')
  // inviteMessage: result shown under one user ({ key, type: 'ok' | 'error', text } or null)
  // inviting: key of the user whose invite is being sent (null when none)
  const [groupRequests, setGroupRequests] = useState(null)
  const [groupNotice, setGroupNotice] = useState(null)
  const [matchUsers, setMatchUsers] = useState(null)
  const [tabLoading, setTabLoading] = useState(false)
  const [tabError, setTabError] = useState('')
  const [inviteStatus, setInviteStatus] = useState({})
  const [inviteMessage, setInviteMessage] = useState(null)
  const [inviting, setInviting] = useState(null)

  // Answering requests (Accept / Decline)
  // responding: the answer being sent ({ id, accept } or null)
  // respondMessage: result shown above the request lists ({ type: 'ok' | 'error', text } or null)
  const [responding, setResponding] = useState(null)
  const [respondMessage, setRespondMessage] = useState(null)

  //  Load groups
  // Also re-run after accepting an invite, so the new group shows up on the right
  const loadGroups = () =>
    apiFetch('/profile/studygroup', { auth: true })
      .then((data) => setGroups(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))

  useEffect(() => {
    loadGroups()
  }, [])

  //  Handlers
  // Shows the user's requests in the middle and fetches them again so the list is fresh
  const showRequests = async () => {
    setView({ type: 'requests' })
    setRespondMessage(null)
    setRequestsError('')
    setRequestsLoading(true)
    try {
      const data = await apiFetch('/profile/studygroup/request', { auth: true })
      setRequests(data)
    } catch (err) {
      setRequestsError(err.message)
    } finally {
      setRequestsLoading(false)
    }
  }

  // Opens a group in the middle, always starting on the Details tab
  const openGroup = (group) => {
    setView({ type: 'group', id: group.id })
    setTab('details')
    setTabError('')
    setRespondMessage(null)
    setGroupNotice(null)
  }

  // Switches tabs. Requests and Find users pull fresh data every time they're clicked
  const selectTab = async (key) => {
    setTab(key)
    setTabError('')
    setInviteMessage(null)
    setRespondMessage(null)
    if (key !== 'requests' && key !== 'find') return

    const group = selected
    setTabLoading(true)
    try {
      if (key === 'requests') {
        const data = await apiFetch(`/study_groups/${group.id}/requests`, { auth: true })
        setGroupRequests({ groupId: group.id, data })
      } else {
        const data = await apiFetch(`/courses/${group.course_id}/match-users`, { auth: true })
        setMatchUsers({ groupId: group.id, data })
      }
    } catch (err) {
      setTabError(err.message)
    } finally {
      setTabLoading(false)
    }
  }

  // Invites a matched user to the open group. If they had already asked to
  // join, the backend accepts it right away and the status comes back 'accepted'
  const inviteUser = async (user) => {
    const group = selected
    const key = `${group.id}-${user.user_id}`
    setInviteMessage(null)
    setInviting(key)
    try {
      const request = await apiFetch(`/study_groups/${group.id}/requests`, {
        method: 'POST',
        auth: true,
        body: { request_type: 'invite', user_id: user.user_id },
      })
      setInviteStatus((prev) => ({ ...prev, [key]: request.status }))
      setInviteMessage({
        key,
        type: 'ok',
        text: request.status === 'accepted'
          ? `${user.username} joined the group.`
          : `Invite sent to ${user.username}.`,
      })
    } catch (err) {
      setInviteMessage({ key, type: 'error', text: err.message })
    } finally {
      setInviting(null)
    }
  }

  // Accepts or declines a request (POST /study_groups/request/{id}, respond_group_request).
  // Used for invites sent to the user and for join requests sent to a group the user owns.
  // The answered request is no longer pending, so it's removed from the list it was in
  const respondToRequest = async (req, accept) => {
    setRespondMessage(null)
    setResponding({ id: req.id, accept })
    try {
      await apiFetch(`/study_groups/request/${req.id}`, {
        method: 'POST',
        auth: true,
        body: { accept },
      })

      const removeReq = (list) => list.filter((r) => r.id !== req.id)
      if (req.request_type === 'invite') {
        // The user answered an invite from "View my requests"
        setRequests((prev) => prev && { ...prev, invite: removeReq(prev.invite) })
        if (accept) loadGroups() // they're in a new group now
        setRespondMessage({
          type: 'ok',
          text: accept ? `You joined "${req.group_name}".` : `Declined the invite from "${req.group_name}".`,
        })
      } else {
        // The owner answered a join request from the group's Requests tab
        setGroupRequests((prev) => prev && { ...prev, data: { ...prev.data, join: removeReq(prev.data.join) } })
        setRespondMessage({
          type: 'ok',
          text: accept ? `${req.user_name} is now in the group.` : `Declined ${req.user_name}'s request.`,
        })
      }
    } catch (err) {
      setRespondMessage({ type: 'error', text: err.message })
    } finally {
      setResponding(null)
    }
  }

  // After a transfer, is_owner flips, so the owner-only tabs disappear
  const handleTransferred = async (text) => {
    setGroupNotice({ type: 'ok', text })
    setTab('details')
    await loadGroups()
  }

  const handleDeleted = async (text) => {
    setGroupNotice({ type: 'ok', text })
    setView(null)
    await loadGroups()
  }

  // The group currently open in the middle (undefined when none is)
  const selected = view?.type === 'group' ? groups.find((g) => g.id === view.id) : undefined
  // Tabs this user can see for the open group
  const tabs = TABS.filter((t) => !t.ownerOnly || selected?.is_owner)
  // Tab data, only when it belongs to the open group
  // (checks selected first: with nothing open, both sides of === would be undefined and match)
  const openRequests = selected && groupRequests?.groupId === selected.id ? groupRequests.data : null
  const openMatches = selected && matchUsers?.groupId === selected.id ? matchUsers.data : null

  //  Page layout
  return (
    <Layout title="My study groups" description="The groups you're in and the requests you've sent or received.">
      <div className="sg-layout">
        {/* Middle: group details, requests, or a hint */}
        
        <section className="sg-main" aria-live="polite">
          {groupNotice && <p className={`sg-message ${groupNotice.type}`} role="status">{groupNotice.text}</p>}
          
          {view === null && (
            <div className="sg-empty">Pick a group on the right to see its details.</div>
          )}

          {/* Open group: tab bar above the panel for the chosen tab */}
          {selected && (
            <>
              <div className="sg-tabs" role="tablist" aria-label="Group sections">
                {tabs.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={tab === t.key}
                    className={`sg-tab ${tab === t.key ? 'active' : ''}`}
                    onClick={() => selectTab(t.key)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="sg-panel" role="tabpanel">
                <h2>{selected.name}</h2>
                <p className="sg-kicker">{selected.course_name || 'Study group'}</p>

                {/* Details */}
                {tab === 'details' && (
                  <>
                    <div className="sg-tags">
                      <span className={`sg-tag ${selected.open ? 'on' : ''}`}>{selected.open ? 'Open' : 'Closed'}</span>
                      <span className="sg-tag">{selected.is_owner ? 'Owner' : 'Member'}</span>
                    </div>
                    <GroupManage 
                      key={selected.id}
                      group={selected}
                      onTransferred={handleTransferred}
                      onDeleted={handleDeleted}
                      onLeft={handleDeleted}
                    />
                  </>
                )}

                {/* Placeholder tabs */}
                {tab === 'chat' && (<GroupChat key ={selected.id} groupId={selected.id} currentUserId={user.id} />)}
                {/* {tab === 'sessions' && <div className="sg-placeholder">Study sessions coming soon</div>} */}
                {/* {tab === 'flashcards' && <div className="sg-placeholder">Group flashcards coming soon</div>} */}

                {/* Status for the Requests and Find users tabs */}
                {(tab === 'requests' || tab === 'find') && (
                  <>
                    {tabLoading && (
                      <p className="sg-status">{tab === 'requests' ? 'Loading requests...' : 'Finding people...'}</p>
                    )}
                    {tabError && <p className="sg-status error" role="alert">{tabError}</p>}
                  </>
                )}

                {/* Requests: people asking to join and people the group invited */}
                {tab === 'requests' && !tabLoading && !tabError && openRequests && (
                  <>
                    {respondMessage && (
                      <p
                        className={`sg-message ${respondMessage.type}`}
                        role={respondMessage.type === 'error' ? 'alert' : 'status'}
                      >
                        {respondMessage.text}
                      </p>
                    )}
                    <RequestList
                      title="Asking to join"
                      requests={openRequests.join}
                      show="user"
                      tag="Wants to join"
                      emptyText="Nobody has asked to join yet."
                      onRespond={respondToRequest}
                      responding={responding}
                    />
                    <RequestList
                      title="Invited"
                      requests={openRequests.invite}
                      show="user"
                      tag="Invited"
                      emptyText="You haven't invited anyone yet."
                    />
                  </>
                )}

                {/* Find users: people in matching courses, each with an Invite button */}
                {tab === 'find' && !tabLoading && !tabError && openMatches && (
                  <>
                    <p className="sg-section-title">
                      {openMatches.length === 0
                        ? 'No matching people found yet.'
                        : `${openMatches.length} matching ${openMatches.length === 1 ? 'person' : 'people'}`}
                    </p>

                    <ul className="sg-req-list">
                      {openMatches.map((user) => {
                        const key = `${selected.id}-${user.user_id}`
                        return (
                          <li key={user.user_id} className="sg-user">
                            <div className="sg-user-main">
                              <div className="sg-user-info">
                                <h3>{user.username}</h3>
                                <p className="sg-req-sub">
                                  {user.name}
                                  {user.description && ` · ${user.description}`}
                                </p>
                                {/* Schedule overlap with this person */}
                                {(user.preferred_match || user.possible_match) && (
                                  <span className={`sg-tag sg-overlap ${user.preferred_match ? 'on' : ''}`}>
                                    {user.preferred_match ? 'Preferred times overlap' : 'Possible times overlap'}
                                  </span>
                                )}
                              </div>

                              {/* Invite button, replaced by a label once the invite is sent */}
                              <div className="sg-actions">
                                {inviteStatus[key] ? (
                                  <span className="sg-sent">
                                    {inviteStatus[key] === 'accepted' ? 'Joined' : 'Invited'}
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    className="btn btn-primary"
                                    disabled={inviting !== null}
                                    onClick={() => inviteUser(user)}
                                  >
                                    {inviting === key ? 'Sending...' : 'Invite'}
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Result of inviting this person */}
                            {inviteMessage?.key === key && (
                              <p
                                className={`sg-message ${inviteMessage.type}`}
                                role={inviteMessage.type === 'error' ? 'alert' : 'status'}
                              >
                                {inviteMessage.text}
                              </p>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  </>
                )}
              </div>
            </>
          )}

          {/* The user's own requests */}
          {view?.type === 'requests' && (
            <div className="sg-panel">
              <h2>Your requests</h2>
              {requestsLoading && <p className="sg-status">Loading your requests...</p>}
              {requestsError && <p className="sg-status error" role="alert">{requestsError}</p>}

              {!requestsLoading && !requestsError && requests && (
                <>
                  {respondMessage && (
                    <p
                      className={`sg-message ${respondMessage.type}`}
                      role={respondMessage.type === 'error' ? 'alert' : 'status'}
                    >
                      {respondMessage.text}
                    </p>
                  )}
                  <RequestList
                    title="Invites"
                    requests={requests.invite}
                    show="group"
                    tag="Invited you"
                    emptyText="No invites right now."
                    onRespond={respondToRequest}
                    responding={responding}
                  />
                  <RequestList
                    title="Join requests"
                    requests={requests.join}
                    show="group"
                    tag="Waiting"
                    emptyText="You haven't asked to join any groups."
                  />
                </>
              )}
            </div>
          )}
        </section>

        {/* Right: requests link + the user's groups */}
        <aside className="sg-side">
          <button
            type="button"
            className={`sg-link ${view?.type === 'requests' ? 'active' : ''}`}
            onClick={showRequests}
          >
            View my requests
          </button>

          <p className="sg-side-title">Your groups</p>
          {loading && <p className="sg-status">Loading your groups...</p>}
          {error && <p className="sg-status error" role="alert">{error}</p>}
          {!loading && !error && groups.length === 0 && (
            <p className="sg-status">You're not in any groups yet.</p>
          )}

          <ul className="sg-list">
            {groups.map((group) => (
              <li key={group.id}>
                <button
                  type="button"
                  className={`sg-item ${selected?.id === group.id ? 'active' : ''}`}
                  aria-pressed={selected?.id === group.id}
                  onClick={() => openGroup(group)}
                >
                  <span className="sg-item-name">{group.name}</span>
                  {group.course_name && <span className="sg-item-sub">{group.course_name}</span>}
                </button>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </Layout>
  )
}
