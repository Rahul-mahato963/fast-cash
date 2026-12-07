'use client'

import { type FormEvent, useState } from 'react'

import { formatDate } from '../../lib/format'

type OfficerData = {
  date?: string | null
  id?: string | null
  note: string
}

type OfficerApplicationDataProps = {
  applicationId: number
  autoOpen?: boolean
  initialData?: OfficerData[] | null
  sectionId?: string
  showAddButton?: boolean
}

export function OfficerApplicationData({
  applicationId,
  autoOpen = false,
  initialData,
  sectionId,
  showAddButton = false,
}: OfficerApplicationDataProps) {
  const [items, setItems] = useState<OfficerData[]>(initialData || [])
  const [isAdding, setIsAdding] = useState(autoOpen)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setLoading(true)

    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const note = String(form.get('note') || '').trim()

    const response = await fetch(`/api/officer/applications/${applicationId}/notes`, {
      body: JSON.stringify({ note }),
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
    })
    const result = await response.json().catch(() => null)

    if (!response.ok) {
      setError(result?.error || 'Data could not be saved.')
      setLoading(false)
      return
    }

    setItems((currentItems) => [...currentItems, result.note])
    formElement.reset()
    setIsAdding(false)
    setLoading(false)
  }

  return (
    <div className="mt-6 scroll-mt-24 border-t border-[#e4e7df] pt-5" id={sectionId}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="font-black text-[#172033]">Officer added data</h3>
        {showAddButton ? (
          <button
            className="btn-secondary min-h-0 w-full px-3 py-2 text-sm sm:w-auto"
            onClick={() => setIsAdding(true)}
            type="button"
          >
            Add data
          </button>
        ) : null}
      </div>

      {isAdding ? (
        <form className="mt-4 grid gap-3 rounded-lg border border-[#d9ded6] bg-[#fdfbf5] p-3 sm:p-4" onSubmit={submit}>
          <label className="field">
            <span>Data</span>
            <textarea
              className="min-h-32"
              name="note"
              placeholder="Enter officer data for this applicant..."
              required
            />
          </label>
          {error ? <p className="rounded-md bg-[#fff0ec] p-3 text-sm font-semibold text-[#b42318]">{error}</p> : null}
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <button className="btn-ghost min-h-0 px-3 py-2 text-sm" onClick={() => setIsAdding(false)} type="button">
              Cancel
            </button>
            <button className="btn-primary min-h-0 px-3 py-2 text-sm" disabled={loading} type="submit">
              {loading ? 'Saving...' : 'Save data'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="mt-4 grid gap-3">
        {items.length ? (
          items.map((item) => (
            <div className="rounded-lg border border-[#d9ded6] bg-[#fdfbf5] p-3" key={item.id || item.date || item.note}>
              <p className="whitespace-pre-wrap break-words font-semibold text-[#172033]">{item.note}</p>
              <p className="mt-1 text-xs font-bold uppercase tracking-[0.08em] text-[#738079]">
                {formatDate(item.date)}
              </p>
            </div>
          ))
        ) : (
          <p className="text-[#66746f]">No officer data added yet.</p>
        )}
      </div>
    </div>
  )
}
