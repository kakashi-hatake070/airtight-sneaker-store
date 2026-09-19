/**
 * Sign in / create account. One page, two tabs, so the redirect after
 * "add to bag" never dead-ends someone who does not have an account yet.
 *
 * Passwords are sent once over the API and stored as a PBKDF2-SHA256 hash with
 * a per-user salt; the plaintext is never written anywhere.
 */

import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ApiError } from '../api'
import { useApp } from '../store'

export default function Login() {
  const { login, register, toast } = useApp()
  const navigate = useNavigate()
  const location = useLocation()
  const destination = location.state?.from || '/'

  const [mode, setMode] = useState('signin')
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [errors, setErrors] = useState([])
  const [busy, setBusy] = useState(false)

  const isSignin = mode === 'signin'

  function set(key) {
    return (event) => setForm((f) => ({ ...f, [key]: event.target.value }))
  }

  function switchMode(next) {
    setMode(next)
    setErrors([])
  }

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setErrors([])
    try {
      const who = isSignin
        ? await login(form.email.trim(), form.password)
        : await register(form.name.trim(), form.email.trim(), form.password)
      toast(`Welcome${who?.name ? `, ${who.name.split(' ')[0]}` : ''}.`, 'good')
      navigate(destination, { replace: true })
    } catch (err) {
      if (err instanceof ApiError && Array.isArray(err.payload?.detail)) {
        setErrors(err.payload.detail)
      } else {
        setErrors([err.message || 'Something went wrong. Please try again.'])
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="shell page-body">
      <div className="auth-layout">
        <div className="auth-art">
          <span className="glow" aria-hidden="true" />
          <span className="eyebrow" style={{ color: 'rgba(255,255,255,0.6)' }}>
            Members only
          </span>
          <h2>Built<br />for the<br />long run</h2>
          <p>
            Save your bag across devices, keep every custom colourway you build, and track
            each order from checkout to doorstep.
          </p>
          <span className="muted" style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)' }}>
            AIRTIGHT — engineered footwear, est. 2026
          </span>
        </div>

        <div className="panel">
          <div className="tab-switch" style={{ marginBottom: 24 }}>
            <button type="button" className={isSignin ? 'on' : ''}
                    onClick={() => switchMode('signin')}>
              Sign in
            </button>
            <button type="button" className={!isSignin ? 'on' : ''}
                    onClick={() => switchMode('signup')}>
              Create account
            </button>
          </div>

          <h1 style={{ fontSize: 24 }}>
            {isSignin ? 'Welcome back' : 'Join AIRTIGHT'}
          </h1>
          <p className="muted" style={{ fontSize: 13.5, marginTop: 6 }}>
            {isSignin
              ? 'Sign in to pick up where you left off.'
              : 'It takes about twenty seconds.'}
          </p>

          {errors.length > 0 && (
            <div className="notice error" style={{ marginTop: 18 }}>
              <ul>{errors.map((message) => <li key={message}>{message}</li>)}</ul>
            </div>
          )}

          <form className="stack" style={{ gap: 16, marginTop: 22 }} onSubmit={submit}>
            {!isSignin && (
              <div className="field">
                <label htmlFor="au-name">Full name</label>
                <input id="au-name" value={form.name} onChange={set('name')}
                       autoComplete="name" required />
              </div>
            )}
            <div className="field">
              <label htmlFor="au-email">Email</label>
              <input id="au-email" type="email" value={form.email} onChange={set('email')}
                     autoComplete="email" required />
            </div>
            <div className="field">
              <label htmlFor="au-pass">Password</label>
              <input id="au-pass" type="password" value={form.password}
                     onChange={set('password')} required
                     autoComplete={isSignin ? 'current-password' : 'new-password'} />
              {!isSignin && (
                <span className="muted" style={{ fontSize: 12 }}>
                  At least 8 characters, mixing letters and numbers.
                </span>
              )}
            </div>

            <button type="submit" className="btn btn-lg" disabled={busy}>
              {busy && <span className="spinner" />}
              {isSignin ? 'Sign in' : 'Create my account'}
            </button>
          </form>

          <p className="muted" style={{ fontSize: 12.5, marginTop: 20 }}>
            {isSignin ? 'New here? ' : 'Already have an account? '}
            <button type="button" className="link-underline"
                    onClick={() => switchMode(isSignin ? 'signup' : 'signin')}>
              {isSignin ? 'Create an account' : 'Sign in instead'}
            </button>
            {' · '}
            <Link to="/shop" className="link-underline">Browse without signing in</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
