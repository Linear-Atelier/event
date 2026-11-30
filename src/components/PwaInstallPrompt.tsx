'use client'

import React, { useEffect, useState, useSyncExternalStore } from 'react'
import Image from 'next/image'
import { Download, PlusSquare, Share, X } from 'lucide-react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

const DISMISS_STORAGE_KEY = 'aiaia_pwa_install_dismissed_at'
const DISMISS_TTL_MS = 24 * 60 * 60 * 1000 // 1 day

const emptySubscribe = () => () => {}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false
  if (window.matchMedia?.('(display-mode: standalone)').matches) return true
  if ((window.navigator as Navigator & { standalone?: boolean }).standalone === true) return true
  return false
}

function isIosDevice(): boolean {
  if (typeof window === 'undefined') return false
  const ua = window.navigator.userAgent || ''
  const isClassicIos = /iphone|ipad|ipod/i.test(ua)
  const isIpadOs =
    window.navigator.platform === 'MacIntel' && (window.navigator.maxTouchPoints || 0) > 1
  return isClassicIos || isIpadOs
}

function isRecentlyDismissed(): boolean {
  try {
    const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY)
    if (!raw) return false
    const ts = Number(raw)
    if (!Number.isFinite(ts)) return false
    return Date.now() - ts < DISMISS_TTL_MS
  } catch {
    return false
  }
}

function getIosEligibleSnapshot(): boolean {
  return !isStandaloneMode() && !isRecentlyDismissed() && isIosDevice()
}

export function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [dismissed, setDismissed] = useState(false)
  const [installing, setInstalling] = useState(false)

  const iosEligible = useSyncExternalStore(
    emptySubscribe,
    getIosEligibleSnapshot,
    () => false,
  )

  useEffect(() => {
    if (isStandaloneMode() || isRecentlyDismissed() || isIosDevice()) return

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
    }

    const handleAppInstalled = () => {
      setDeferredPrompt(null)
      setDismissed(true)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [])

  function handleDismiss() {
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()))
    } catch {
      // Ignore storage failures in private browsing
    }
    setDeferredPrompt(null)
    setDismissed(true)
  }

  async function handleAndroidInstall() {
    if (!deferredPrompt || installing) return
    setInstalling(true)
    try {
      await deferredPrompt.prompt()
      const choice = await deferredPrompt.userChoice
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null)
        setDismissed(true)
      }
    } finally {
      setInstalling(false)
    }
  }

  const showIosPrompt = iosEligible && !dismissed
  if (dismissed || (!deferredPrompt && !showIosPrompt)) return null

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 print:hidden md:bottom-5">
      <div className="pointer-events-auto w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-3.5 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50 p-1.5">
            <Image src="/AIAIA Logo.png" alt="AIAIA Cochin" width={36} height={36} />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-extrabold text-neutral-950">Install AIAIA Cochin App</p>
                <p className="text-xs text-neutral-600">
                  {showIosPrompt
                    ? 'Add to your Home Screen for quick access.'
                    : 'Faster access & offline gate check-in.'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleDismiss}
                aria-label="Dismiss install prompt"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {showIosPrompt ? (
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5 rounded-xl bg-neutral-50 px-2.5 py-2 text-xs font-semibold text-neutral-700">
                <span>Tap</span>
                <span className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-white px-1.5 py-0.5 font-bold text-neutral-900">
                  <Share className="h-3.5 w-3.5 text-sky-600" />
                  Share
                </span>
                <span>then</span>
                <span className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-white px-1.5 py-0.5 font-bold text-neutral-900">
                  <PlusSquare className="h-3.5 w-3.5 text-neutral-800" />
                  Add to Home Screen
                </span>
              </div>
            ) : (
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  disabled={installing}
                  onClick={handleAndroidInstall}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-neutral-900 px-3.5 text-xs font-bold text-white hover:bg-neutral-800 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  {installing ? 'Installing…' : 'Install App'}
                </button>
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="inline-flex min-h-9 items-center rounded-xl px-2.5 text-xs font-bold text-neutral-600 hover:bg-neutral-100"
                >
                  Not now
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
