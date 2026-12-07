'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { RequiredLabel } from './RequiredLabel'

export function AdminSetupForm() {
  const router = useRouter()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setLoading(true)

    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') || '')
    const password = String(form.get('password') || '')

    const response = await fetch('/api/setup-admin', {
      body: JSON.stringify({
        email,
        firstName: String(form.get('firstName') || ''),
        lastName: String(form.get('lastName') || ''),
        password,
        setupToken: String(form.get('setupToken') || ''),
      }),
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
    })

    if (!response.ok) {
      const result = await response.json().catch(() => null)
      setError(result?.error || 'Admin setup failed.')
      setLoading(false)
      return
    }

    const login = await fetch('/api/users/login', {
      body: JSON.stringify({ email, password }),
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
    })

    if (!login.ok) {
      setError('Admin was created, but login failed. Please login at /admin.')
      setLoading(false)
      return
    }

    router.push('/admin')
    router.refresh()
  }

  return (
    <form className="card grid gap-4 p-5 sm:p-7" onSubmit={submit}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="field">
          <RequiredLabel>First name</RequiredLabel>
          <input name="firstName" required />
        </label>
        <label className="field">
          <RequiredLabel>Last name</RequiredLabel>
          <input name="lastName" required />
        </label>
      </div>

      <label className="field">
        <RequiredLabel>Admin setup token</RequiredLabel>
        <input autoComplete="off" minLength={32} name="setupToken" required type="password" />
      </label>

      <label className="field">
        <RequiredLabel>Gmail</RequiredLabel>
        <input autoComplete="email" name="email" required type="email" />
      </label>

      <label className="field">
        <RequiredLabel>Password</RequiredLabel>
        <div className="relative">
          <input
            autoComplete="new-password"
            className="pr-20"
            minLength={8}
            name="password"
            required
            type={showPassword ? 'text' : 'password'}
          />
          <button
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute inset-y-1 right-1 rounded-md px-3 text-sm font-bold text-[#145c54] hover:bg-[#eef3eb]"
            onClick={() => setShowPassword((visible) => !visible)}
            type="button"
          >
            {showPassword ? 'Hide' : 'Show'}
          </button>
        </div>
      </label>

      {error ? <p className="rounded-md bg-[#fff0ec] p-3 text-sm font-semibold text-[#b42318]">{error}</p> : null}

      <button className="btn-primary w-full" disabled={loading} type="submit">
        {loading ? 'Creating admin...' : 'Create super admin'}
      </button>
    </form>
  )
}
