import { Link, NavLink, Outlet } from 'react-router'
import { useAuth } from '../lib/auth'

export function Header() {
  const { user, profile, signOut } = useAuth()
  return (
    <header className="site-header">
      <div className="container">
        <Link to="/" className="brand">
          <img src="/images/pu-logo-white.png" alt="University" />
          <span className="brand-text">
            <strong>University</strong>
            <span>Room Booking System</span>
          </span>
        </Link>
        <nav className="main-nav" aria-label="Main">
          <NavLink to="/rooms">Rooms</NavLink>
          {user && <NavLink to="/my-bookings">My Bookings</NavLink>}
          {profile?.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
        </nav>
        <div className="header-user">
          {user && profile ? (
            <>
              <span>
                {profile.full_name}{' '}
                <span className="badge badge-role">{profile.role}</span>
              </span>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => void signOut()}>
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-outline btn-sm">Log in</Link>
              <Link to="/register" className="btn btn-primary btn-sm">Register</Link>
            </>
          )}
        </div>
      </div>
    </header>
  )
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container cols">
        <div>
          <p className="disclaimer">
            Student-built hackathon prototype. This is not an official
            University service.
          </p>
          <p>
            University, House 11/A, Road 92, Dhaka 1212
          </p>
        </div>
        <div>
          <p>
            info@university.edu
            <br />
            +880 1766554433
          </p>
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
