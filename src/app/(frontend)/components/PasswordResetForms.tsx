'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { RequiredLabel } from './RequiredLabel'

export function ForgotPasswordForm() {
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setLoading(true)

    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') || '').trim().toLowerCase()

    const response = await fetch('/api/users/forgot-password', {
      body: JSON.stringify({ email }),
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
    })

    if (!response.ok) {
      const result = await response.json().catch(() => null)
      setError(result?.errors?.[0]?.message || 'Password reset email could not be sent.')
      setLoading(false)
      return
    }

    setSent(true)
    setLoading(false)
  }

  return (
    <form className="card grid gap-4 p-5 sm:p-7" onSubmit={submit}>
      <label className="field">
        <RequiredLabel>Registered email</RequiredLabel>
        <input autoComplete="email" name="email" required type="email" />
      </label>

      {sent ? (
        <p className="rounded-md bg-[#eef8f0] p-3 text-sm font-semibold text-[#145c54]">
          If an applicant account exists with that email, a reset link has been sent.
        </p>
      ) : null}
      {error ? <p className="rounded-md bg-[#fff0ec] p-3 text-sm font-semibold text-[#b42318]">{error}</p> : null}

      <button className="btn-primary w-full" disabled={loading} type="submit">
        {loading ? 'Sending...' : 'Send reset link'}
      </button>
    </form>
  )
}

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setLoading(true)

    const form = new FormData(event.currentTarget)
    const password = String(form.get('password') || '')
    const confirmPassword = String(form.get('confirmPassword') || '')

    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      setLoading(false)
      return
    }

    const response = await fetch('/api/users/reset-password', {
      body: JSON.stringify({ password, token }),
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
    })

    if (!response.ok) {
      const result = await response.json().catch(() => null)
      setError(result?.errors?.[0]?.message || 'This reset link is invalid or expired.')
      setLoading(false)
      return
    }

    router.push('/dashboard')
    router.refresh()
  }

  if (!token) {
    return (
      <div className="card grid gap-4 p-5 sm:p-7">
        <p className="rounded-md bg-[#fff0ec] p-3 text-sm font-semibold text-[#b42318]">
          This reset link is missing a token. Please request a new password reset email.
        </p>
        <a className="btn-primary w-full text-center" href="/forgot-password">
          Request reset link
        </a>
      </div>
    )
  }

  return (
    <form className="card grid gap-4 p-5 sm:p-7" onSubmit={submit}>
      <label className="field">
        <RequiredLabel>New password</RequiredLabel>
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
      <label className="field">
        <RequiredLabel>Confirm password</RequiredLabel>
        <input autoComplete="new-password" minLength={8} name="confirmPassword" required type="password" />
      </label>

      {error ? <p className="rounded-md bg-[#fff0ec] p-3 text-sm font-semibold text-[#b42318]">{error}</p> : null}

      <button className="btn-primary w-full" disabled={loading} type="submit">
        {loading ? 'Updating...' : 'Set new password'}
      </button>
    </form>
  )
}
