import { useState, useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { ApiError } from '../lib/api'

export default function Register() {
  const { register } = useAuth()
  const emailRef = useRef<HTMLInputElement | null>(null)

  const [email, setEmail] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => { emailRef.current?.focus() }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!email || !password || !displayName) {
      setError('Please fill in every field.')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    setLoading(true)
    try {
      await register(email.trim(), password, displayName.trim())
      // Redirect handled by RedirectIfAuthed wrapper watching auth state.
    } catch (err) {
      if (err instanceof ApiError) {
        const errors = Array.isArray(err.body) ? (err.body as Array<{ description?: string }>).map(e => e.description).filter(Boolean).join(' ') : null
        setError(errors || err.message)
      } else {
        setError(err instanceof Error ? err.message : 'Registration failed')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '70vh', padding: 16}}>
      <form onSubmit={handleSubmit} style={{width: 360, maxWidth: '90%', border: '1px solid #e5e7eb', borderRadius: 8, padding: 20, boxShadow: '0 2px 8px rgba(0,0,0,0.04)'}}>
        <h1 style={{margin: 0, marginBottom: 8, fontSize: 20}}>Create your Kakeibo account</h1>
        <p style={{marginTop: 0, marginBottom: 16, color: '#6b7280'}}>Takes 10 seconds.</p>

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
          <span style={{display:'block', fontSize:13, marginBottom:6}}>Display name</span>
          <input
            type="text"
            value={displayName}
            onChange={e => setDisplayName(e.target.value)}
            required
            placeholder="How we should greet you"
            style={{width:'100%', padding:'8px 10px', borderRadius:6, border:'1px solid #d1d5db'}}
          />
        </label>

        <label style={{display: 'block', marginBottom: 16}}>
          <span style={{display:'block', fontSize:13, marginBottom:6}}>Password</span>
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
            minLength={8}
            placeholder="At least 8 characters"
            style={{width:'100%', padding:'8px 10px', borderRadius:6, border:'1px solid #d1d5db'}}
          />
        </label>

        <button type="submit" disabled={loading} style={{width:'100%', padding:'10px 12px', borderRadius:6, background:'#2563eb', color:'#fff', border:'none', fontWeight:600, cursor: loading ? 'default' : 'pointer'}}>
          {loading ? 'Creating account…' : 'Create account'}
        </button>

        <div style={{textAlign:'center', marginTop:12, fontSize:13, color:'#6b7280'}}>
          Already have one? <Link to="/login" style={{color:'#2563eb'}}>Sign in</Link>
        </div>
      </form>
    </div>
  )
}
