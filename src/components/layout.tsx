import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import { useAuth } from '../lib/auth'

/** Generic graduation-cap mark — no university crest. */
function CapMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" rx="10" fill="#1e3a5f" />
      <path d="M24 11 6 19l18 8 18-8-18-8z" fill="#fff" />
      <path
        d="M14 23.5V31c0 2.8 4.5 5 10 5s10-2.2 10-5v-7.5l-10 4.5-10-4.5z"
        fill="#dbe7f3"
      />
      <path d="M40 22v9" stroke="#d97706" strokeWidth="2" strokeLinecap="round" />
      <circle cx="40" cy="34" r="2" fill="#d97706" />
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
          <CapMark />
          <span className="brand-text">Roomora26</span>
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
