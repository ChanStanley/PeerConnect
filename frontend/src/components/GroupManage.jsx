import { useEffect, useState } from "react"
import { apiFetch } from '../api/client.js'

export default function GroupManage({ group, onTransferred, onDeleted, onLeft }) {
    const [members, setMembers] = useState(null)
    const [error, setError] = useState('')
    const [target, setTarget] = useState('') // id of the member picked for the transfer
    const [confirmTransfer, setConfirmTransfer] = useState(false)
    const [confirmDelete, setConfirmDelete] = useState(false)
    const [confirmLeave, setConfirmLeave] = useState(false)
    const [deleteText, setDeleteText] = useState('')
    const [busy, setBusy] = useState('') // '' | 'transfer' | 'delete' | 'leave'
    const [message, setMessage] = useState(null)

    useEffect(() => {
        let ignore = false
        setError('')
        apiFetch(`/study_groups/${group.id}/members`, { auth: true })
            .then((list) => { if (!ignore) setMembers(list) })
            .catch((err) => { if (!ignore) setError(err.message) })
        return () => { ignore = true }
    }, [group.id, group.is_owner])

    const others = (members ?? []).filter((m) => !m.is_owner)
    const picked = others.find((m) => String(m.id) === target)

    // runs one of the group actions, showing the error if it fails
    const run = async (kind, request, onSuccess) => {
        setBusy(kind)
        setMessage(null)
        try {
            await request()
            await onSuccess()
        } catch (err) {
            setMessage({ type: 'error', text: err.message })
            setBusy('')
        }
    }

    const transfer = async () => {
        run(
            'transfer',
            () => apiFetch(`/study_groups/${group.id}/transfer`, { method: 'POST', auth: true, body: { user_id: Number(target) } }),
            () => onTransferred(`${picked.full_name} is now the owner of "${group.name}"`)
        )
    }

    const remove = async () => {
        run(
            'delete',
            () => apiFetch(`/study_groups/${group.id}`, { method: 'DELETE', auth: true }),
            () => onDeleted(`Deleted "${group.name}"`)
        )
    }

    const leave = async () => {
        run(
            'leave',
            () => apiFetch(`/study_groups/${group.id}/leave`, { method: 'POST', auth: true }),
            () => onLeft(`You left "${group.name}"`)
        )
    }

    return (
        <>
            <p className="sg-section-title">Members ({members?.length ?? 0})</p>
            {error && <p className="sg-status error" role="alert">{error}</p>}
            {!members && !error && <p className="sg-status">Loading members...</p>}
            {members && (
                <ul className="sg-req-list">
                    {members.map((m) => (
                        <li key={m.id} className="sg-req">
                            <h3>{m.full_name}</h3>
                            {m.is_owner && <span className="sg-tag on">Owner</span>}
                        </li>
                    ))}
                </ul>
            )}

            {message && (
                <p className={`sg-message ${message.type}`} role={message.type === 'error' ? 'alert' : 'status'}>
                    {message.text}
                </p>
            )}

            {/* Members: leave the group */}
            {!group.is_owner && members && (
                <div className="sg-manage">
                    <div className="sg-danger">
                        <p className="sg-danger-title">Leave this group</p>
                        <p className="sg-req-sub">
                            You'll lose access to this group chat and sessions. Your earlier messages stay in the chat,
                            and you can ask to join again later if the group is open
                        </p>
                        {!confirmLeave ? (
                            <button type="button" className="btn sg-btn-danger" onClick={() => setConfirmLeave(true)}>
                                Leave group
                            </button>
                        ) : (
                            <div className="sg-actions">
                                <button type="button" className="btn sg-btn-danger" disabled={busy !== ''} onClick={leave}>
                                    {busy === 'leave' ? 'Leaving...' : 'Yes, leave this group'}
                                </button>
                                <button type="button" className="btn" disabled={busy !== ''} onClick={() => setConfirmLeave(false)}>
                                    Cancel
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Owner: transfer ownership or delete the group */}
            {group.is_owner && members && (
                <div className="sg-manage">
                    <p className="sg-section-title">Transfer ownership</p>
                    {others.length === 0 ? (
                        <p className="sg-status">Nobody else is in this group yet</p>
                    ) : (
                        <>
                            <p className="sg-req-sub">
                                The new owner takes over requests and invites, and you stay in the group as a member.
                                They need a course that matches this group.
                            </p>
                            <select
                                className="input"
                                aria-label="New owner"
                                value={target}
                                onChange={(e) => { setTarget(e.target.value); setConfirmTransfer(false) }}
                            >
                                <option value="">Choose a member</option>
                                {others.map((m) => (
                                    <option key={m.id} value={m.id} disabled={!m.can_take_over}>
                                        {m.full_name}{m.can_take_over ? '' : ' (no matching course or owns a group already)'}
                                    </option>
                                ))}
                            </select>
                            {!confirmTransfer ? (
                                <button type="button" className="btn" disabled={!picked} onClick={() => setConfirmTransfer(true)}>
                                    Transfer ownership
                                </button>
                            ) : (
                                <div className="sg-actions">
                                    <button type="button" className="btn btn-primary" disabled={busy !== ''} onClick={transfer}>
                                        {busy === 'transfer' ? 'Transferring...' : `Make ${picked.full_name} the owner`}
                                    </button>
                                    <button type="button" className="btn" disabled={busy !== ''} onClick={() => setConfirmTransfer(false)}>
                                        Cancel
                                    </button>
                                </div>
                            )}
                        </>
                        )}

                        <div className="sg-danger">
                            <p className="sg-danger-title">Delete this group</p>
                            <p className="sg-req-sub">
                                This removes the group for all {members.length} {members.length === 1 ? 'member' : 'members'},
                                with its chat, requests, and sessions. This cannot be undone
                            </p>
                            {!confirmDelete ? (
                                <button type="button" className="btn sg-btn-danger" onClick={() => setConfirmDelete(true)}>
                                    Delete group
                                </button>    
                            ) : (
                                <>
                                    <label className="sg-req-sub" htmlFor="sg-del">Type "{group.name}" to confirm</label>
                                    <input id="sg-del" className="input" autoComplete="off" 
                                        value={deleteText} onChange={(e) => setDeleteText(e.target.value)} />
                                    <div className="sg-actions">
                                        <button
                                            type="button"
                                            className="btn sg-btn-danger"
                                            disabled={busy !== '' || deleteText !== group.name}
                                            onClick={remove}
                                        >
                                            {busy === 'delete' ? 'Deleting...' : 'Permanently delete this group'}
                                        </button>
                                        <button type="button" className="btn" disabled={busy !== ''} onClick={() => { setConfirmDelete(false); setDeleteText('') }}>
                                            Cancel
                                        </button>
                                    </div>
                                </>
                            )}
                        </div>
                </div>
            )}
        </>
    )
}