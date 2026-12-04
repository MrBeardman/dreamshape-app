import { useState } from 'react'
import { motion } from 'motion/react'
import { signIn, signUp } from '../lib/auth'
import type { AuthUser } from '../types'
import Button from './ui/Button'
import Wordmark from './ui/Wordmark'
import { ease } from '../lib/motion'

interface AuthViewProps {
  onAuthSuccess: (user: AuthUser) => void
}

export default function AuthView({ onAuthSuccess }: AuthViewProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [signupCode, setSignupCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  // The signup code is checked on the server (AUTH_SIGNUP_CODE); sign-up is off when it is not set.
  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setMessage(null)

    try {
      // All new signups are testers (set server-side). No confirmation email: the account is ready at once.
      const user = await signUp({ email, password, name: name || 'User', signupCode })
      setLoading(false)
      onAuthSuccess(user)
    } catch (err) {
      setLoading(false)
      setError(err instanceof Error ? err.message : 'Sign up failed')
    }
  }

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setMessage(null)

    try {
      const user = await signIn(email, password)
      setLoading(false)
      onAuthSuccess(user)
    } catch (err) {
      setLoading(false)
      setError(err instanceof Error ? err.message : 'Sign in failed')
    }
  }

  const switchMode = () => {
    setMode(mode === 'signin' ? 'signup' : 'signin')
    setError(null)
    setMessage(null)
  }

  // One staggered entrance (rare screen, so it may take its time); reduced
  // motion keeps only the fade via MotionConfig.
  const item = {
    hidden: { opacity: 0, y: 10 },
    show: { opacity: 1, y: 0, transition: { duration: 0.32, ease: ease.out } },
  }

  return (
    <div className="auth-view">
      <motion.div
        className="auth-container"
        initial="hidden"
        animate="show"
        variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: 0.05 } } }}
      >
        <motion.div className="auth-wordmark" variants={item}><Wordmark /></motion.div>

        <motion.h1 className="auth-title" variants={item}>
          {mode === 'signin' ? 'Pick up where you left off.' : 'Start your training log.'}
        </motion.h1>
        <motion.p className="auth-lede" variants={item}>
          {mode === 'signin'
            ? 'Workouts, runs and daily habits, with your rank on top.'
            : 'The app is in testing, so you need a signup code to create an account.'}
        </motion.p>

        <motion.form variants={item} onSubmit={mode === 'signin' ? handleSignIn : handleSignUp} className="auth-form">
          {mode === 'signup' && (
            <div className="form-group">
              <label htmlFor="name">Name</label>
              <input id="name" type="text" autoComplete="given-name" placeholder="What should we call you?" value={name} onChange={(e) => setName(e.target.value)} disabled={loading} />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" autoComplete="email" inputMode="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required disabled={loading} />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={loading}
              minLength={6}
              aria-describedby={mode === 'signup' ? 'password-hint' : undefined}
            />
            {mode === 'signup' && <p className="form-hint" id="password-hint">At least 6 characters</p>}
          </div>

          {mode === 'signup' && (
            <div className="form-group">
              <label htmlFor="signupCode">Signup code</label>
              <input id="signupCode" type="text" autoComplete="off" value={signupCode} onChange={(e) => setSignupCode(e.target.value.toUpperCase())} required disabled={loading} />
            </div>
          )}

          {error && <p className="auth-error" role="alert">{error}</p>}
          {message && <p className="auth-lede" role="status">{message}</p>}

          <Button type="submit" variant="primary" block className="auth-submit" disabled={loading}>
            {loading ? (mode === 'signin' ? 'Signing in…' : 'Creating account…') : mode === 'signin' ? 'Sign in' : 'Create account'}
          </Button>
        </motion.form>

        <motion.p className="auth-switch-line" variants={item}>
          {mode === 'signin' ? 'New here? ' : 'Already have an account? '}
          <button type="button" className="text-link" onClick={switchMode} disabled={loading}>
            {mode === 'signin' ? 'Create an account' : 'Sign in instead'}
          </button>
        </motion.p>
      </motion.div>
    </div>
  )
}
