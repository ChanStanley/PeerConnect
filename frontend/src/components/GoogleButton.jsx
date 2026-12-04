import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google'
import { apiFetch, saveToken } from '../api/client.js'

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID

// "Continue with Google" The same backend endpoint handles logging in and signing up
export default function GoogleButton({ remember = true, text = 'continue_with', errorClassName = 'error', onCredential }) {
    const navigate = useNavigate()
    const box = useRef(null)
    const [width, setWidth] = useState(320)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    // Google's button needs a pixel width (400 at most), so match the card it sits in
    useEffect(() => {
        if (box.current) setWidth(Math.min(400, Math.floor(box.current.offsetWidth)))
    }, [])

    // if not configured: hide the button instead of showing one that can't work
    if (!CLIENT_ID) {return null}

    async function handleSuccess(response) {
        // re-confirmation mode: give the fresh Google token to the caller instead of logging in
        if (onCredential) {
            onCredential(response.credential)
            return
        }
        setError('')
        setBusy(true)
        try {
            const { access_token } = await apiFetch('/auth/google', {
                method: 'POST',
                body: { credential: response.credential, remember },
            })
            saveToken(access_token, remember)
            navigate('/matches') // the route guards send brand new users to onboarding
        } catch (err) {
            setError(err.message)
            setBusy(false)
        }
    }

    return (
        <div ref={box} className="google-btn">
            <GoogleOAuthProvider clientId={CLIENT_ID}>
                {!busy && (
                    <GoogleLogin
                        onSuccess={handleSuccess}
                        onError={() => setError('Google sign-in failed. Please try again')}
                        text={text}
                        theme="outline"
                        size="large"
                        shape="rectangular"
                        width={String(width)}
                    />
                )}
            </GoogleOAuthProvider>
            {busy && <p className="google-busy">Signing you in...</p>}
            {error && <p className={errorClassName} role="alert">{error}</p>}
        </div>
    )
}
