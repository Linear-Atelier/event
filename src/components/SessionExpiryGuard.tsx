'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Clock, LogOut, RefreshCw } from 'lucide-react'
import { Button, ModalShell } from '@/components/ui/primitives'

const WARN_BEFORE_EXPIRY_MS = 5 * 60 * 1000 // Show modal 5 minutes before expiry

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000))
  const mins = Math.floor(totalSec / 60)
  const secs = totalSec % 60
  if (mins <= 0) return `${secs}s`
  return `${mins}m ${String(secs).padStart(2, '0')}s`
}

export function SessionExpiryGuard() {
  const router = useRouter()
  const [expMs, setExpMs] = useState<number | null>(null)
  const [showModal, setShowModal] = useState(false)
  const [remainingMs, setRemainingMs] = useState<number>(WARN_BEFORE_EXPIRY_MS)
  const [extending, setExtending] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const redirectingRef = useRef(false)

  const redirectToLogin = useCallback(() => {
    if (redirectingRef.current) return
    redirectingRef.current = true
    setShowModal(false)
    router.replace('/login')
    router.refresh()
  }, [router])

  const fetchSessionExpiry = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return
    try {
      const res = await fetch('/api/users/me', {
        credentials: 'include',
        cache: 'no-store',
      })
      if (!res.ok) return
      const data = (await res.json().catch(() => null)) as {
        user?: unknown
        exp?: number
      } | null

      if (!data?.user) {
        redirectToLogin()
        return
      }

      if (typeof data.exp === 'number' && Number.isFinite(data.exp)) {
        const nextExpMs = data.exp * 1000
        setExpMs(nextExpMs)
        const left = nextExpMs - Date.now()
        if (left <= 0) {
          redirectToLogin()
        } else if (left <= WARN_BEFORE_EXPIRY_MS) {
          setRemainingMs(left)
          setShowModal(true)
        } else {
          setShowModal(false)
        }
      }
    } catch {
      // Ignore transient network errors (e.g. offline gate scanning)
    }
  }, [redirectToLogin])

  // Check session expiry on mount and whenever the user returns to the tab
  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      void fetchSessionExpiry()
    }, 0)

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void fetchSessionExpiry()
      }
    }
    const handleOnline = () => {
      void fetchSessionExpiry()
    }

    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('online', handleOnline)

    return () => {
      window.clearTimeout(initialTimer)
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('online', handleOnline)
    }
  }, [fetchSessionExpiry])

  // Schedule warning modal for 5 minutes before token expiry
  useEffect(() => {
    if (!expMs) return

    const msUntilWarning = expMs - Date.now() - WARN_BEFORE_EXPIRY_MS
    if (msUntilWarning <= 0) {
      const timer = window.setTimeout(() => {
        const left = expMs - Date.now()
        if (left <= 0) {
          if (typeof navigator === 'undefined' || navigator.onLine) {
            redirectToLogin()
          }
        } else {
          setRemainingMs(left)
          setShowModal(true)
        }
      }, 0)
      return () => window.clearTimeout(timer)
    }

    // Clamp setTimeout delay to max safe 32-bit int (~24.8 days)
    const delay = Math.min(msUntilWarning, 2_147_000_000)
    const timer = window.setTimeout(() => {
      const left = expMs - Date.now()
      if (left <= WARN_BEFORE_EXPIRY_MS) {
        setRemainingMs(Math.max(0, left))
        setShowModal(true)
      } else {
        void fetchSessionExpiry()
      }
    }, delay)

    return () => window.clearTimeout(timer)
  }, [expMs, fetchSessionExpiry, redirectToLogin])

  // Live 1-second countdown while the warning modal is visible
  useEffect(() => {
    if (!showModal || !expMs) return

    const interval = window.setInterval(() => {
      const left = expMs - Date.now()
      setRemainingMs(Math.max(0, left))
      if (left <= 0 && (typeof navigator === 'undefined' || navigator.onLine)) {
        window.clearInterval(interval)
        redirectToLogin()
      }
    }, 1000)

    return () => window.clearInterval(interval)
  }, [showModal, expMs, redirectToLogin])

  async function handleStaySignedIn() {
    setExtending(true)
    setError(null)
    try {
      const res = await fetch('/api/users/refresh-token', {
        method: 'POST',
        credentials: 'include',
      })
      const data = (await res.json().catch(() => null)) as {
        exp?: number
        message?: string
      } | null

      if (!res.ok) {
        setError(data?.message || 'Could not extend session. Please sign in again.')
        return
      }

      if (typeof data?.exp === 'number' && Number.isFinite(data.exp)) {
        setExpMs(data.exp * 1000)
        setShowModal(false)
      } else {
        await fetchSessionExpiry()
      }
    } catch {
      setError('Network error. Please check your connection and try again.')
    } finally {
      setExtending(false)
    }
  }

  async function handleSignOut() {
    setSigningOut(true)
    try {
      await fetch('/api/users/logout', {
        method: 'POST',
        credentials: 'include',
      })
    } catch {
      // Proceed to login even if logout request fails
    } finally {
      redirectToLogin()
    }
  }

  if (!showModal) return null

  return (
    <ModalShell
      title="Session Expiring Soon"
      subtitle="Stay signed in to continue without losing your work."
      onClose={() => {
        if (!extending && !signingOut) {
          void handleStaySignedIn()
        }
      }}
      disableClose={extending || signingOut}
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-amber-800">
              Auto Sign-Out In
            </div>
            <div className="text-2xl font-extrabold tabular-nums">
              {formatCountdown(remainingMs)}
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-semibold text-rose-800">
            {error}
          </div>
        )}

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Button
            type="button"
            variant="secondary"
            loading={signingOut}
            disabled={extending}
            onClick={handleSignOut}
            className="flex-1"
          >
            {!signingOut && <LogOut className="h-4 w-4" />}
            Sign Out
          </Button>
          <Button
            type="button"
            variant="primary"
            loading={extending}
            disabled={signingOut}
            onClick={handleStaySignedIn}
            className="flex-[1.5]"
          >
            {!extending && <RefreshCw className="h-4 w-4" />}
            {extending ? 'Extending…' : 'Stay Signed In'}
          </Button>
        </div>
      </div>
    </ModalShell>
  )
}
