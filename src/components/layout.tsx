import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import { useAuth } from '../lib/auth'

export function Header() {
  const { user, profile, signOut } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = () => setMenuOpen(false)
  return (
    <header className="site-header">
      <div className="container">
        <Link to="/" className="brand" onClick={closeMenu}>
          <img src="/logo.png" alt="Roompilot logo" className="brand-mark" />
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
          {user && profile?.role !== 'admin' && <NavLink to="/my-bookings" onClick={closeMenu}>My Bookings</NavLink>}
          {user && <NavLink to="/profile" onClick={closeMenu}>Profile</NavLink>}
          {profile?.role === 'admin' && <NavLink to="/office-7k2" onClick={closeMenu}>Admin</NavLink>}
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
      <div className="container footer-content">
        <Link to="/" className="footer-brand" aria-label="Roompilot home">
          <img src="/logo.png" alt="" className="footer-brand-mark" />
          <span>Roompilot</span>
        </Link>
        <div className="footer-copy">
          <p className="disclaimer">
            Student-built hackathon prototype. This is not an official university
            service.
          </p>
          <p>Built by Team Syntax_Error for Web Fusion 2026.</p>
        </div>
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
