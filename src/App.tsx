import { useEffect } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router'
import { AuthProvider, RequireAuth, RequireRole } from './lib/auth'
import { initReveal } from './lib/reveal'
import { Layout } from './components/layout'
import { Landing } from './pages/Landing'
import { Rooms } from './pages/Rooms'
import { RoomDetail } from './pages/RoomDetail'
import { Login, Register, AdminLogin } from './pages/Auth'
import { ForgotPassword } from './pages/ForgotPassword'
import { ResetPassword } from './pages/ResetPassword'
import { Dashboard } from './pages/Dashboard'
import { MyBookings } from './pages/MyBookings'
import { Profile } from './pages/Profile'
import { Admin } from './pages/Admin'

function NotFound() {
  return (
    <div className="page container">
      <h1>Page not found</h1>
      <p>The page you are looking for does not exist.</p>
    </div>
  )
}

export default function App() {
  useEffect(() => initReveal(), [])
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Landing />} />
            <Route path="/rooms" element={<Rooms />} />
            <Route path="/rooms/:id" element={<RoomDetail />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/office-7k2/login" element={<AdminLogin />} />
            <Route
              path="/dashboard"
              element={
                <RequireAuth>
                  <Dashboard />
                </RequireAuth>
              }
            />
            <Route
              path="/my-bookings"
              element={
                <RequireAuth>
                  <MyBookings />
                </RequireAuth>
              }
            />
            <Route
              path="/profile"
              element={
                <RequireAuth>
                  <Profile />
                </RequireAuth>
              }
            />
            <Route
              path="/office-7k2"
              element={
                <RequireRole role="admin">
                  <Admin />
                </RequireRole>
              }
            />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
