'use client'

import { useEffect, useState } from 'react'

type BeforeInstallPromptChoice = {
  outcome: 'accepted' | 'dismissed'
  platform: string
}

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<BeforeInstallPromptChoice>
}

function isAppInstalled() {
  if (typeof window === 'undefined') {
    return false
  }

  const navigatorWithStandalone = window.navigator as Navigator & { standalone?: boolean }

  return window.matchMedia('(display-mode: standalone)').matches || Boolean(navigatorWithStandalone.standalone)
}

type Props = {
  variant?: 'button' | 'suggestion'
}

export function PwaInstallButton({ variant = 'button' }: Props) {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(isAppInstalled)

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      const isLocalhost = ['localhost', '127.0.0.1'].includes(window.location.hostname)
      const canUseServiceWorker = window.location.protocol === 'https:' || isLocalhost

      if (canUseServiceWorker) {
        navigator.serviceWorker.register('/sw.js').catch(() => undefined)
      }
    }

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as BeforeInstallPromptEvent)
    }

    const handleAppInstalled = () => {
      setInstalled(true)
      setInstallPrompt(null)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [])

  if (installed) {
    return null
  }

  const installApp = async () => {
    if (!installPrompt) return

    await installPrompt.prompt()
    const choice = await installPrompt.userChoice

    if (choice.outcome === 'accepted') {
      setInstalled(true)
    }

    setInstallPrompt(null)
  }

  if (variant === 'suggestion') {
    return (
      <section className="mb-6 rounded-lg border border-[#c9d8d1] bg-[#f1f8f5] p-4 shadow-[0_12px_30px_rgba(31,43,38,0.08)] sm:p-5">
        <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.08em] text-[#145c54]">
              Quick access
            </p>
            <h2 className="mt-1 text-lg font-black text-[#172033]">
              Install Fast Cash on your phone
            </h2>
            <p className="mt-1 text-sm font-semibold text-[#4b5b55]">
              Add this website to your home screen for faster login, KYC updates, loan applications, and repayment checks.
            </p>
            {!installPrompt ? (
              <p className="mt-2 text-xs font-bold text-[#66746f]">
                If the install button is not shown, open your browser menu and choose Add to Home screen.
              </p>
            ) : null}
          </div>
          {installPrompt ? (
            <button
              aria-label="Install Fast Cash on this device"
              className="btn-primary w-full whitespace-nowrap px-4 py-2 text-sm sm:w-fit"
              onClick={installApp}
              type="button"
            >
              Install app
            </button>
          ) : null}
        </div>
      </section>
    )
  }

  if (!installPrompt) {
    return null
  }

  return (
    <button
      aria-label="Install Fast Cash on this device"
      className="min-h-11 whitespace-nowrap rounded-full border border-[#ffae18] bg-[#ffa20a] px-4 py-2 text-sm font-black text-[#171717] shadow-[0_10px_20px_rgba(255,162,10,0.22)] hover:bg-[#ffb331]"
      onClick={installApp}
      type="button"
    >
      Install app
    </button>
  )
}
