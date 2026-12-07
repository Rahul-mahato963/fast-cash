'use client'

import { useRouter } from 'next/navigation'
import { type FormEvent, useState } from 'react'

import { RequiredLabel } from '../../components/RequiredLabel'

type Mode = 'login' | 'register'

export function OfficerAuthForms() {
  const router = useRouter()
  const [mode, setMode] = useState<Mode>('login')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const login = async (email: string, password: string) => {
    const response = await fetch('/api/users/login', {
      body: JSON.stringify({ email, password }),
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
    })

    const result = await response.json().catch(() => null)

    if (!response.ok) {
      throw new Error(result?.errors?.[0]?.message || 'Please check your officer login details.')
    }

    if (result?.user?.role !== 'loanOfficer') {
      await fetch('/api/users/logout', {
        credentials: 'include',
        method: 'POST',
      })
      throw new Error('This account is not a loan officer account.')
    }
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setLoading(true)

    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') || '')
    const password = String(form.get('password') || '')

    try {
      if (mode === 'register') {
        const response = await fetch('/api/officer/register', {
          body: JSON.stringify({
            email,
            firstName: String(form.get('firstName') || ''),
            lastName: String(form.get('lastName') || ''),
            officerToken: String(form.get('officerToken') || ''),
            password,
            phone: String(form.get('phone') || ''),
          }),
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          method: 'POST',
        })
        const result = await response.json().catch(() => null)

        if (!response.ok) {
          throw new Error(result?.error || 'Officer account could not be created.')
        }
      }

      await login(email, password)
      router.push('/officer')
      router.refresh()
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'Something went wrong. Please try again.')
      setLoading(false)
    }
  }

  return (
    <div className="card p-5 sm:p-7">
      <div className="mb-5 grid grid-cols-2 gap-2 rounded-lg border border-[#d9ded6] bg-[#fdfbf5] p-1">
        {(['login', 'register'] as const).map((tab) => (
          <button
            className={`rounded-md px-3 py-2 text-sm font-black ${
              mode === tab ? 'bg-[#145c54] text-white' : 'text-[#4b5b55] hover:bg-[#eef3eb]'
            }`}
            key={tab}
            onClick={() => {
              setMode(tab)
              setError('')
            }}
            type="button"
          >
            {tab === 'login' ? 'Officer Login' : 'Create Officer'}
          </button>
        ))}
      </div>

      <form className="grid gap-4" onSubmit={submit}>
        {mode === 'register' ? (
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
        ) : null}

        <label className="field">
          <RequiredLabel>Email</RequiredLabel>
          <input autoComplete="email" name="email" required type="email" />
        </label>

        <label className="field">
          <RequiredLabel>Password</RequiredLabel>
          <div className="relative">
            <input
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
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

        {mode === 'register' ? (
          <>
            <label className="field">
              <span>Phone Number</span>
              <input inputMode="numeric" maxLength={10} name="phone" pattern="[6-9][0-9]{9}" type="tel" />
            </label>
            <label className="field">
              <RequiredLabel>Officer token</RequiredLabel>
              <input
                autoComplete="off"
                name="officerToken"
                required
                type="password"
              />
              <span className="field-hint">Enter the invite token provided by the admin.</span>
            </label>
          </>
        ) : null}

        {error ? <p className="rounded-md bg-[#fff0ec] p-3 text-sm font-semibold text-[#b42318]">{error}</p> : null}

        <button className="btn-primary w-full" disabled={loading} type="submit">
          {loading ? 'Please wait...' : mode === 'login' ? 'Login as officer' : 'Create officer account'}
        </button>
      </form>
    </div>
  )
}
