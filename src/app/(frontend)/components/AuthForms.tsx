'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { RequiredLabel } from './RequiredLabel'

type Mode = 'login' | 'register'

export function AuthForm({ mode }: { mode: Mode }) {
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

    const body =
      mode === 'register'
        ? {
            email,
            password,
            firstName: String(form.get('firstName') || ''),
            lastName: String(form.get('lastName') || ''),
            phone: String(form.get('phone') || ''),
            role: 'applicant',
          }
        : { email, password }

    try {
      const endpoint = mode === 'register' ? '/api/users' : '/api/users/login'
      const response = await fetch(endpoint, {
        body: JSON.stringify(body),
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
      })

      if (!response.ok) {
        const result = await response.json().catch(() => null)
        setError(
          result?.errors?.[0]?.message || result?.message || 'Please check your details and try again.',
        )
        return
      }

      if (mode === 'register') {
        const loginResponse = await fetch('/api/users/login', {
          body: JSON.stringify({ email, password }),
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          method: 'POST',
        })

        if (!loginResponse.ok) {
          setError('Your account was created, but automatic sign-in failed. Please log in.')
          return
        }
      }

      router.push(mode === 'register' ? '/kyc' : '/dashboard')
      router.refresh()
    } catch {
      setError('Could not reach the server. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form className="card grid gap-4 p-5 sm:p-7" onSubmit={submit}>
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
       
    <label className="field">
        <RequiredLabel>Phone Number</RequiredLabel>
        <input
           
            inputMode="numeric"
            maxLength={10}
            name="phone"
            pattern="[6-9][0-9]{9}"
            required
            title="Enter a valid 10-digit Indian mobile number"
            type="tel"
          />
      </label>
         

      ) : null}

      {error ? <p className="rounded-md bg-[#fff0ec] p-3 text-sm font-semibold text-[#b42318]">{error}</p> : null}

      <button className="btn-primary w-full" disabled={loading} type="submit">
        {loading ? 'Please wait...' : mode === 'login' ? 'Login' : 'Create account'}
      </button>
      {mode === 'login' ? (
        <a className="text-center text-sm font-extrabold text-[#145c54]" href="/forgot-password">
          Forgot password?
        </a>
      ) : null}
    </form>
  )
}

