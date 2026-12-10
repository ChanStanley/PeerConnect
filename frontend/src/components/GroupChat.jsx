import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { apiFetch, WS_URL } from "../api/client";
import './GroupChat.css'

const PAGE_SIZE = 50
const MAX_RETRIES = 5

// merges messages by id (oldest first) so history, live messages and re-fetches never duplicate
const mergeMessages = (current, incoming) => {
    const byId = new Map(current.map((m) => [m.id, m]))
    incoming.forEach((m) => byId.set(m.id, m))
    return [...byId.values()].sort((a, b) => a.id - b.id)
}

function formatTime(iso) {
    const d = new Date(iso)
    const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    if (d.toDateString() === new Date().toDateString()) {return time}
    return `${d.toLocaleTimeString([], { month: 'short', day: 'numeric' })}, ${time}`
}

export default function GroupChat({ groupId, currentUserId }) {
    const [messages, setMessages] = useState([])
    const [members, setMembers] = useState({}) // user ID -> name
    const [membersOk, setMembersOk] = useState(false)
    const [status, setStatus] = useState('connecting') // connecting | open | reconnecting | closed
    const [closedReason, setClosedReason] = useState('')
    const [attempt, setAttempt] = useState(0) // bumping this reconnects after the chat gave up
    const [error, setError] = useState('')
    const [draft, setDraft] = useState('')
    const [hasMore, setHasMore] = useState(false)
    const [loadingOlder, setLoadingOlder] = useState(false)

    const socketRef = useRef(null)
    const listRef = useRef(null)
    const membersRef = useRef({})
    const stickToButtom = useRef(true)
    const scrollRestore = useRef(null)
    const messageRef = useRef([])

    useEffect(() => {
        messageRef.current = messages
    }, [messages])

    useEffect(() => {
        membersRef.current = members
    }, [members])
    
    // ----- Loading -----
    const loadMembers = useCallback(async () => {
        try {
            const list = await apiFetch(`/study_groups/${groupId}/members`, { auth: true })
            setMembers(Object.fromEntries(list.map((m) => [m.id, m.full_name])))
            setMembersOk(true)
        } catch {
            // names fall back to "Member"
        }
    }, [groupId])
    
    const loadLatest = useCallback(async (initial) => {
        const page = await apiFetch(`/chat/history/${groupId}/messages?limit=${PAGE_SIZE}`, { auth: true })
        setMessages((prev) => mergeMessages(prev, page))
        if (initial) {
            setMessages((prev) => mergeMessages(prev, page))
            setHasMore(page.length === PAGE_SIZE)
            return
        }
        // after a reconnect: if a full page doesn't reach back to the newest message we already had,
        // we missed more than a page. keep only the fresh page and let "Load earlier messages" fill in
        // upward, so the cursor never skips over a gap
        const known = messageRef.current
        const newestKnown = known.length ? known[known.length - 1].id : 0
        if (page.length === PAGE_SIZE && page[0].id > newestKnown) {
            setMessages(page)
            setHasMore(true)
        }
        else {
            setMessages((prev) => mergeMessages(prev, page))
        }
    }, [groupId])

    useEffect(() => {
        let ignore = false
        loadMembers()
        loadLatest(true).catch((err) => {
            if (!ignore) {setError(err.message)}
        })
        return () => { ignore = true }
    }, [loadMembers, loadLatest])

    // ----- Live connection -----
    useEffect(() => {
        let active = true // false once this chat is closed on purpose (leaving the tab or the group)
        let retries = 0
        let timer = null

        function scheduleRetry() {
            if (!active) {return}
            if (retries >= MAX_RETRIES) {
                setStatus('closed')
                setClosedReason("Couldn't reconnect. Check your connection")
                return
            }
            retries += 1
            setStatus('reconnecting')
            timer = setTimeout(connect, Math.min(1000 * 2 ** retries, 15000))
        }

        async function connect() {
            setStatus(retries === 0 ? 'connecting' : 'reconnecting')
            let ticket
            try {
                // a ticket works once and expires in 30 seconds, so every attempt gets a fresh one
                ;({ ticket } = await apiFetch('/chat/ticket', { auth: true }))
            } catch {
                scheduleRetry
                return
            }
            if (!active) {return}

            const ws = new WebSocket(`${WS_URL}/ws/chat/${groupId}?ticket=${ticket}`)
            socketRef.current = ws

            ws.onopen = () => {
                if (!active) {
                    ws.close()
                    return
                }
                retries = 0
                setStatus('open')
                setError('')
                loadLatest(false).catch(() => {}) // catch up on anything missed while disconnected
            }

            ws.onmessage = (event) => {
                let data
                try {
                    data = JSON.parse(event.data)
                } catch {
                    return
                }
                if (data.type === 'error') {
                    const detail = data.data?.detail
                    setError(typeof detail === 'string' ? detail : "That message couldn't be sent")
                    return
                }
                setMessages((prev) => mergeMessages(prev, [data]))
                // someone new joined since we loaded the member list
                if (!(data.user_id in membersRef.current)) {loadMembers()}
            }

            ws.onclose = (event) => {
                if (socketRef.current === ws) {socketRef.current = null}
                if (!active) {return}
                if (event.code == 1008 && event.reason) {
                    // the server ended it on purpose (signed out, group deleted, etc): don't retry
                    setStatus('closed')
                    setClosedReason(event.reason)
                    return
                }
                scheduleRetry()
            }
        }
        
        connect()
        return () => {
            active = false
            clearTimeout(timer)
            socketRef.current?.close()
        }
    }, [groupId, attempt, loadLatest, loadMembers])

    // ----- Scrolling -----
    // stay at the bottom for new messages, but keep the view still when older ones are added above
    useLayoutEffect(() => {
        const list = listRef.current
        if (!list) {return}
        if (scrollRestore.current !== null) {
            list.scrollTop = list.scrollHeight - scrollRestore.current
            scrollRestore.current = null
        }
        else if (stickToButtom.current) {
            list.scrollTop = list.scrollHeight
        }
    }, [messages])

    const handleScroll = () => {
        const list = listRef.current
        stickToButtom.current = list.scrollHeight - list.scrollTop - list.clientHeight < 60
    }

    const loadOlder = async () => {
        if (messages.length === 0) {return}
        setLoadingOlder(true)
        try {
            const page = await apiFetch(
                `/chat/history/${groupId}/messages?before_id=${messages[0].id}&limit=${PAGE_SIZE}`,
                { auth: true }
            )
            scrollRestore.current = listRef.current.scrollHeight
            setMessages((prev) => mergeMessages(prev, page))
            setHasMore(page.length === PAGE_SIZE)
        } catch (err) {
            setError(err.message)
        } finally {
            setLoadingOlder(false)
        }
    }

    // ----- Sending -----
    const send = () => {
        const text = draft.trim()
        const ws = socketRef.current
        if (!text || !ws || ws.readyState !== WebSocket.OPEN) {return}
        ws.send(JSON.stringify({ content: text }))
        setDraft('')
        setError('')
        stickToButtom.current = true
    }

    const reconnect = () => {
        setClosedReason('')
        setAttempt((a) => a + 1)
    }

    const nameOf = (userId) => members[userId] ?? (membersOk ? 'Former member' : 'Member')

    return (
        <div className="gc">
            {status !== 'open' && (
                <p className={`gc-status ${status === 'closed' ? 'error' : ''}`} role="status">
                    {status === 'connecting' && 'Connecting...'}
                    {status === 'reconnecting' && 'Connection lost. Reconnecting...'}
                    {status === 'closed' && (
                        <>
                            {closedReason}{' '}
                            <button type="button" className="gc-retry" onClick={reconnect}>Try again</button>
                        </>
                    )}
                </p>
            )}

            <div className="gc-list" ref={listRef} onScroll={handleScroll}>
                {hasMore && (
                    <button type="button" className="gc-older" onClick={loadOlder} disabled={loadingOlder}>
                        {loadingOlder ? 'Loading...' : 'Load earlier messages'}
                    </button>
                )}
                {messages.length === 0 && status === 'open' && (
                    <p className="gc-empty">No messages yet. Say hello!</p>
                )}
                {messages.map((m) => {
                    const mine = m.user_id === currentUserId
                    return (
                        <div key={m.id} className={`gc-msg ${mine ? 'mine' : ''}`}>
                            {!mine && <span className="gc-author">{nameOf(m.user_id)}</span>}
                            <p className="gc-bubble">{m.content}</p>
                            <span className="gc-time">{formatTime(m.created_at)}</span>
                        </div>
                    )
                })}
            </div>

            {error && <p className="gc-error" role="alert">{error}</p>}

            <form className="gc-form" onSubmit={(e) => { e.preventDefault(); send() }}>
                <textarea
                    className="input"
                    rows={1}
                    maxLength={4000}
                    placeholder="Write a message"
                    aria-label="Message"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault() // enter sends, shift+enter adds a new line
                            send()
                        }
                    }}
                />
                <button type="submit" className="btn btn-primary" disabled={status !== 'open' || !draft.trim()}>
                    Send
                </button>
            </form>
        </div>
    )
}