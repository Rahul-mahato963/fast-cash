'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

export function LogoutButton() {
  const router = useRouter()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const logout = async () => {
    setError('')
    setLoading(true)

    const response = await fetch('/api/users/logout', {
      credentials: 'include',
      method: 'POST',
    })

    if (!response.ok) {
      setError('Logout failed')
      setLoading(false)
      return
    }

    router.push('/login')
    router.refresh()
  }

  return (
    <div className="relative">
      <button
        className="btn-ghost min-h-0 px-3 py-1.5 text-sm"
        disabled={loading}
        onClick={logout}
        type="button"
      >
        {loading ? 'Logging out...' : 'Logout'}
      </button>
      {error ? (
        <span className="absolute right-0 top-full mt-1 whitespace-nowrap text-xs font-bold text-[#b42318]">
          {error}
        </span>
      ) : null}
    </div>
  )
}
