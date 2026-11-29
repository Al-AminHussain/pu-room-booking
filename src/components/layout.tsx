import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import { useAuth } from '../lib/auth'

/** Simple icon-only room mark — a door outline. No letters, no text. */
function RoomMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" rx="10" fill="#1e3a5f" />
      <path
        d="M16 38V18a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v20"
        fill="none"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="29" cy="27" r="2" fill="#d97706" />
    </svg>
  )
}

export function Header() {
  const { user, profile, signOut } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = () => setMenuOpen(false)
  return (
    <header className="site-header">
      <div className="container">
        <Link to="/" className="brand" onClick={closeMenu}>
          <RoomMark />
          <span className="brand-text">Roompilot</span>
        </Link>
        <button
          type="button"
          className={menuOpen ? 'nav-toggle open' : 'nav-toggle'}
          aria-expanded={menuOpen}
          aria-controls="main-nav"
          aria-label={menuOpen ? 'Close menu' : 'Menu'}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span className="bar" aria-hidden="true" />
          <span className="visually-hidden">Menu</span>
        </button>
        <nav id="main-nav" className={menuOpen ? 'main-nav open' : 'main-nav'} aria-label="Main">
          <NavLink to="/rooms" onClick={closeMenu}>Rooms</NavLink>
          {user && <NavLink to="/my-bookings" onClick={closeMenu}>My Bookings</NavLink>}
          {profile?.role === 'admin' && <NavLink to="/admin" onClick={closeMenu}>Admin</NavLink>}
          <div className="nav-auth">
            {user ? (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  void signOut()
                  closeMenu()
                }}
              >
                Log out
              </button>
            ) : (
              <>
                <Link to="/login" className="btn btn-outline btn-sm" onClick={closeMenu}>Log in</Link>
                <Link to="/register" className="btn btn-primary btn-sm" onClick={closeMenu}>Register</Link>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  )
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <p className="disclaimer">
          Student-built hackathon prototype. This is not an official university
          service.
        </p>
        <p>Built by Team Syntax_Error for Web Fusion 2026.</p>
      </div>
    </footer>
  )
}

export function Layout() {
  return (
    <>
      <Header />
      <main>
        <Outlet />
      </main>
      <Footer />
    </>
  )
}
