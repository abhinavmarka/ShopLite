import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Button } from '../components'
import { useAuth } from '../context/authContext'

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = location.state?.from || '/'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await login({ email, password })
      navigate(redirectTo, { replace: true })
    } catch (err) {
      setError(err.message || 'Login failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="container page-section auth-wrap">
      <div className="card auth-card">
        <h1>Welcome back</h1>
        <p className="muted">Sign in to manage your cart, orders, and saved addresses.</p>

        {error ? <div className="alert alert-error">{error}</div> : null}

        <form className="form-stack" onSubmit={handleSubmit}>
          <label className="field">
            <span>Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="reader@shoplite.com"
            />
          </label>

          <label className="field">
            <span>Password</span>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
            />
          </label>

          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>

        <div className="auth-hint">
          <p>Seeded accounts for testing:</p>
          <p>Customer: <code>reader@shoplite.com</code> / <code>Reader123!</code></p>
          <p>Admin: <code>admin@shoplite.com</code> / <code>Admin123!</code></p>
        </div>

        <p className="auth-footer">
          New to ShopLite? <Link to="/register">Create an account</Link>
        </p>
      </div>
    </section>
  )
}
