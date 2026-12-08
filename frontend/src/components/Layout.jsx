//SHARED APP LAYOUT: universal sidebar + page content

import { Link, NavLink, useNavigate, useOutletContext } from 'react-router-dom'
import { clearToken } from '../api/client.js'
import Logo from './Logo.jsx'
import './Layout.css'

const NAV = [
    { to: '/matches', label: 'Matches' },
    { to: '/groups', label: 'Groups'},
    { to: '/schedule', label: 'Schedule'},
    { to: '/flashcards', label: 'Study Tools'},
    { to: '/profile', label: 'Profile'},
    { to: '/courses', label: 'Courses'},
    { to: '/study_groups', label: 'Study Groups'},
    
]

export default function Layout({ title, description, children }) 
{
    const navigate = useNavigate()

    // Logged in user
    const ctx = useOutletContext()
    const fullName = ctx?.user?.full_name || ''
    const firstName = fullName.split(' ')[0] || 'Account'
    const initial = (fullName || firstName).charAt(0).toUpperCase()


    const handleLogout = () => {
        clearToken();
        navigate('/login', { replace: true });
    };

    return (
        <div className = "shell">

            {/*SIDEBAR*/}
            <aside className = "shell-side">
                <Link to= "/matches" className="shell-brand">
                    <Logo />
                    {/* <span>p.</span> peerconnect  */}
                </Link>

                <div className = "shell-label">Workspace</div>
                <nav aria-label="Main" className="shell-nav">
                    {NAV.map((item, i) => (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            className={({ isActive }) => (isActive ? 'active' : '')}
                        >
                            <i>{String(i + 1).padStart(2, '0')}</i>
                            {item.label}
                        </NavLink>
                    ))}
                </nav>

                {/* ----- User + logout pinned to the bottom ----- */}
                <div className="shell-user">
                    <Link to="/settings" className="shell-avatar" title="Account settings">{initial}</Link>
                    <div className="shell-user-text">
                        <Link to="/settings" className="shell-name">{firstName}</Link>
                        <button onClick={handleLogout}>Log out</button>
                    </div>
                </div>
            </aside>



            {/*PAGE CONTENT*/}

            <main className = "shell-main">
                <div className = "shell-inner">
                    <h1> {title} </h1>
                    <p className = "shell-desc"> {description} </p>
                    {/* Show the page content if given, otherwise the placeholder */}
                    {children ?? <div className = "shell-todo"> TODO: implement this page</div>}
                </div>
            </main>
        </div>
    )
}