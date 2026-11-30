import { Link } from 'react-router'
import { useAuth } from '../lib/auth'

export function Profile() {
  const { user, profile } = useAuth()
  return (
    <div className="page container">
      <div className="card" style={{ maxWidth: 480, margin: '0 auto' }}>
        <h1>Profile</h1>
        <p>
          <strong>Full name:</strong> {profile?.full_name ?? '—'}
        </p>
        <p>
          <strong>Email:</strong> {user?.email ?? '—'}
        </p>
        <p>
          <strong>Role:</strong>{' '}
          {profile?.role === 'admin' ? 'Admin' : 'Student'}
        </p>
        {profile?.student_id && (
          <p>
            <strong>Student ID:</strong> {profile.student_id}
          </p>
        )}
        {profile?.role !== 'admin' && (
          <p style={{ fontSize: 14 }}>
            <Link to="/forgot-password">Reset your password by email</Link>
          </p>
        )}
      </div>
    </div>
  )
}
