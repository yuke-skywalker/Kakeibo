import { useState, useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { ApiError } from '../lib/api'

export default function Login() {
  const { login } = useAuth()
  const emailRef = useRef<HTMLInputElement | null>(null)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    emailRef.current?.focus()
    if (sessionStorage.getItem('kakeibo:session-expired')) {
      setError('Your session expired. Please sign in again.')
      sessionStorage.removeItem('kakeibo:session-expired')
    }
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!email || !password) {
      setError('Please enter email and password.')
      return
    }

    setLoading(true)
    try {
      await login(email.trim(), password, remember)
      // Redirect handled by RedirectIfAuthed wrapper watching auth state.
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError('Invalid email or password.')
      } else {
        setError(err instanceof Error ? err.message : 'Sign in failed')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '70vh', padding: 16}}>
      <form onSubmit={handleSubmit} style={{width: 360, maxWidth: '90%', border: '1px solid #e5e7eb', borderRadius: 8, padding: 20, boxShadow: '0 2px 8px rgba(0,0,0,0.04)'}}>
        <h1 style={{margin: 0, marginBottom: 8, fontSize: 20}}>Sign in to Kakeibo</h1>
        <p style={{marginTop: 0, marginBottom: 16, color: '#6b7280'}}>Enter your account details</p>

        {error && <div role="alert" style={{background:'#fdecea', color:'#b91c1c', padding:8, borderRadius:4, marginBottom:12}}>{error}</div>}

        <label style={{display: 'block', marginBottom: 8}}>
          <span style={{display:'block', fontSize:13, marginBottom:6}}>Email</span>
          <input
            ref={emailRef}
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            placeholder="you@domain.com"
            style={{width:'100%', padding:'8px 10px', borderRadius:6, border:'1px solid #d1d5db'}}
          />
        </label>

        <label style={{display: 'block', marginBottom: 8}}>
          <span style={{display:'block', fontSize:13, marginBottom:6}}>Password</span>
          <div style={{display:'flex', alignItems:'center', gap:8}}>
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              placeholder="••••••••"
              style={{flex:1, padding:'8px 10px', borderRadius:6, border:'1px solid #d1d5db'}}
            />
            <button
              type="button"
              onClick={() => setShowPassword(v => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              style={{background:'transparent', border:'none', cursor:'pointer', color:'#374151'}}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
        </label>

        <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginTop:8, marginBottom:16}}>
          <label style={{display:'flex', alignItems:'center', gap:8, fontSize:14}}>
            <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} />
            Remember me
          </label>
        </div>

        <button type="submit" disabled={loading} style={{width:'100%', padding:'10px 12px', borderRadius:6, background:'#2563eb', color:'#fff', border:'none', fontWeight:600, cursor: loading ? 'default' : 'pointer'}}>
          {loading ? 'Signing in…' : 'Sign in'}
        </button>

        <div style={{textAlign:'center', marginTop:12, fontSize:13, color:'#6b7280'}}>
          Don't have an account? <Link to="/register" style={{color:'#2563eb'}}>Create one</Link>
        </div>
      </form>
    </div>
  )
}
