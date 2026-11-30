'use client'

import React, { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CircleArrowOutUpRight,
  Eye,
  EyeOff,
  Lock,
} from 'lucide-react'
import { Button, FieldLabel, TextInput } from '@/components/ui/primitives'

function ResetPasswordForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams.get('token') || ''

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!token) {
      setError('This reset link is missing a token. Please request a new password reset.')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/users/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ token, password }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(
          data?.errors?.[0]?.message ||
            data?.message ||
            'Invalid or expired reset link. Please request a new one.',
        )
        return
      }
      setSuccess(true)
      setTimeout(() => {
        router.replace('/')
        router.refresh()
      }, 1200)
    } catch {
      setError('Network error. Please check your connection.')
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-950">
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
          <div>
            <div className="font-extrabold">Password updated</div>
            <p className="mt-1 text-emerald-900">
              Your password has been reset. Signing you in now…
            </p>
          </div>
        </div>
      </div>
    )
  }

  if (!token) {
    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
          Invalid password reset link. Please request a new one from the sign-in screen.
        </div>
        <Link
          href="/login"
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-bold text-neutral-900 hover:bg-neutral-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Sign In
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
          {error}
        </div>
      )}

      <div>
        <FieldLabel htmlFor="reset-password">New Password</FieldLabel>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-neutral-500" />
          <TextInput
            id="reset-password"
            type={showPassword ? 'text' : 'password'}
            required
            minLength={6}
            autoComplete="new-password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter new password"
            className="pl-11 pr-11"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800"
          >
            {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <div>
        <FieldLabel htmlFor="reset-password-confirm">Confirm New Password</FieldLabel>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-neutral-500" />
          <TextInput
            id="reset-password-confirm"
            type={showConfirm ? 'text' : 'password'}
            required
            minLength={6}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter new password"
            className="pl-11 pr-11"
          />
          <button
            type="button"
            onClick={() => setShowConfirm((prev) => !prev)}
            aria-label={showConfirm ? 'Hide password' : 'Show password'}
            className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800"
          >
            {showConfirm ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <Button type="submit" loading={loading} fullWidth size="lg">
        {loading ? 'Updating password…' : 'Set New Password'}
        {!loading && <ArrowRight className="h-5 w-5" />}
      </Button>

      <Link
        href="/login"
        className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl text-sm font-bold text-neutral-700 hover:bg-neutral-100"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Sign In
      </Link>
    </form>
  )
}

export default function ResetPasswordPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-neutral-50 px-4 py-8">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <Image src="/AIAIA Logo.png" alt="AIAIA Cochin logo" width={64} height={64} />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-neutral-600">
              All India Anglo-Indian Association Cochin Branch
            </p>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-neutral-950">
              Reset Password
            </h1>
          </div>
        </div>

        <Suspense
          fallback={
            <div className="py-8 text-center text-sm font-semibold text-neutral-500">Loading…</div>
          }
        >
          <ResetPasswordForm />
        </Suspense>

        <Link
          href="https://linearatelier.com"
          target="_blank"
          className="mt-6 flex items-center justify-center gap-2 text-center text-sm font-semibold text-blue-600 underline"
        >
          Linear Atelier · Digital Partner
          <CircleArrowOutUpRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  )
}
