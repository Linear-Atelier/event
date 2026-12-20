'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CircleArrowOutUpRight,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RotateCw,
} from 'lucide-react'
import Image from 'next/image'
import {
  Button,
  Card,
  FieldLabel,
  SegmentedTabs,
  TextInput,
} from '@/components/ui/primitives'
import Link from 'next/link'

type LoginMode = 'password' | 'otp'

export default function LoginPage() {
  const router = useRouter()
  const [mode, setMode] = useState<LoginMode>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [forgotMode, setForgotMode] = useState(false)
  const [forgotSent, setForgotSent] = useState(false)
  const [otpCode, setOtpCode] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = setTimeout(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1))
    }, 1000)
    return () => clearTimeout(timer)
  }, [resendCooldown])

  function switchMode(nextMode: LoginMode) {
    setMode(nextMode)
    setForgotMode(false)
    setForgotSent(false)
    setError(null)
    setInfo(null)
    setOtpSent(false)
    setOtpCode('')
  }

  async function handleForgotSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setInfo(null)
    setLoading(true)
    try {
      const res = await fetch('/api/users/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data?.errors?.[0]?.message || data?.message || 'Could not send reset email.')
        return
      }
      setForgotSent(true)
    } catch {
      setError('Network error. Please check your connection.')
    } finally {
      setLoading(false)
    }
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setInfo(null)
    setLoading(true)
    try {
      const res = await fetch('/api/users/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data?.errors?.[0]?.message || data?.message || 'Invalid email or password')
        setLoading(false)
        return
      }
      router.replace('/')
      router.refresh()
    } catch {
      setError('Network error. Please check your connection.')
      setLoading(false)
    }
  }

  async function requestOtpCode() {
    setError(null)
    setInfo(null)
    setLoading(true)
    try {
      const res = await fetch('/api/auth/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data?.error || 'Could not send verification code.')
        setLoading(false)
        return
      }
      setOtpSent(true)
      setOtpCode('')
      setResendCooldown(30)
      setInfo(`We sent a 6-digit login code to ${email.trim()}.`)
    } catch {
      setError('Network error. Please check your connection.')
    } finally {
      setLoading(false)
    }
  }

  async function handleSendOtpSubmit(e: React.FormEvent) {
    e.preventDefault()
    await requestOtpCode()
  }

  async function handleVerifyOtpSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const res = await fetch('/api/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, code: otpCode }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data?.error || 'Invalid or expired verification code.')
        setLoading(false)
        return
      }
      router.replace('/')
      router.refresh()
    } catch {
      setError('Network error. Please check your connection.')
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-neutral-50 px-4 py-8">
      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <Image src="/AIAIA Logo.png" alt="AIAIA Cochin logo" width={64} height={64} />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-neutral-600">
              All India Anglo-Indian Association Cochin Branch
            </p>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-neutral-950">
              Committee Portal
            </h1>
          </div>
        </div>

        <SegmentedTabs
          value={password}
          onChange={switchMode}
          items={[
            { key: 'password', label: 'Password' },
            { key: 'otp', label: 'Email Code (OTP)' },
          ]}
        />

        {/* Password Login Form */}
        {mode === 'password' && !forgotMode && (
          <form onSubmit={handlePasswordSubmit} className="mt-5 space-y-4">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
                {error}
              </div>
            )}

            <div>
              <FieldLabel htmlFor="login-email-pw">Committee Email</FieldLabel>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-neutral-500" />
                <TextInput
                  id="login-email-pw"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="officer@aiaiacochin.org"
                  className="pl-11"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <FieldLabel htmlFor="login-password" className="mb-0">
                  Password
                </FieldLabel>
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(true)
                    setForgotSent(false)
                    setError(null)
                    setInfo(null)
                  }}
                  className="text-xs font-bold text-neutral-700 underline underline-offset-2 hover:text-neutral-950"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-neutral-500" />
                <TextInput
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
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

            <Button type="submit" loading={loading} fullWidth size="lg">
              {loading ? 'Signing in…' : 'Sign In'}
              {!loading && <ArrowRight className="h-5 w-5" />}
            </Button>
          </form>
        )}

        {/* Forgot Password Flow */}
        {mode === 'password' && forgotMode && (
          <div className="mt-5 space-y-4">
            {forgotSent ? (
              <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                  <div>
                    <div className="font-extrabold">Reset link sent</div>
                    <p className="mt-1 text-emerald-900">
                      If an account exists for <span className="font-bold">{email.trim()}</span>, we
                      have emailed a password reset link. Please check your inbox.
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  fullWidth
                  onClick={() => {
                    setForgotMode(false)
                    setForgotSent(false)
                    setError(null)
                  }}
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to Sign In
                </Button>
              </div>
            ) : (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                {error && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
                    {error}
                  </div>
                )}

                <p className="text-sm text-neutral-600">
                  Enter your committee email and we&apos;ll send you a link to reset your password.
                </p>

                <div>
                  <FieldLabel htmlFor="forgot-email">Committee Email</FieldLabel>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-neutral-500" />
                    <TextInput
                      id="forgot-email"
                      type="email"
                      required
                      autoComplete="email"
                      autoFocus
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="officer@aiaiacochin.org"
                      className="pl-11"
                    />
                  </div>
                </div>

                <Button type="submit" loading={loading} fullWidth size="lg">
                  {loading ? 'Sending reset link…' : 'Send Reset Link'}
                  {!loading && <ArrowRight className="h-5 w-5" />}
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  fullWidth
                  disabled={loading}
                  onClick={() => {
                    setForgotMode(false)
                    setError(null)
                  }}
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to Sign In
                </Button>
              </form>
            )}
          </div>
        )}

        {/* Email OTP Step 1 */}
        {mode === 'otp' && !otpSent && (
          <form onSubmit={handleSendOtpSubmit} className="mt-5 space-y-4">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
                {error}
              </div>
            )}

            <div>
              <FieldLabel htmlFor="login-email-otp">Committee Email</FieldLabel>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-neutral-500" />
                <TextInput
                  id="login-email-otp"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="officer@aiaiacochin.org"
                  className="pl-11"
                />
              </div>
            </div>

            <Button type="submit" loading={loading} fullWidth size="lg">
              {loading ? 'Sending code…' : 'Send 6-Digit Code'}
              {!loading && <ArrowRight className="h-5 w-5" />}
            </Button>
          </form>
        )}

        {/* Email OTP Step 2 */}
        {mode === 'otp' && otpSent && (
          <form onSubmit={handleVerifyOtpSubmit} className="mt-5 space-y-4">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
                {error}
              </div>
            )}

            {info && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm font-medium text-neutral-900">
                <span>{info}</span>
                <button
                  type="button"
                  onClick={() => {
                    setOtpSent(false)
                    setOtpCode('')
                    setError(null)
                    setInfo(null)
                  }}
                  className="min-h-10 shrink-0 rounded-lg px-2 text-sm font-bold text-neutral-900 underline underline-offset-2 hover:bg-neutral-200/70"
                >
                  Change
                </button>
              </div>
            )}

            <div>
              <FieldLabel htmlFor="login-otp-code">6-Digit Verification Code</FieldLabel>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-4 h-5 w-5 text-neutral-500" />
                <TextInput
                  id="login-otp-code"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  autoComplete="one-time-code"
                  autoFocus
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="min-h-14 pl-11 text-center text-2xl font-extrabold tracking-[0.35em]"
                />
              </div>
            </div>

            <Button
              type="submit"
              loading={loading}
              disabled={otpCode.length !== 6}
              fullWidth
              size="lg"
            >
              {loading ? 'Verifying…' : 'Verify & Sign In'}
              {!loading && <ArrowRight className="h-5 w-5" />}
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              fullWidth
              disabled={loading || resendCooldown > 0}
              onClick={requestOtpCode}
            >
              <RotateCw className="h-4 w-4" />
              {resendCooldown > 0
                ? `Resend code in ${resendCooldown}s`
                : 'Resend 6-digit code'}
            </Button>
          </form>
        )}

        <div className="mt-6 flex flex-col items-center gap-2.5">
          <Link
            href="/articles"
            className="text-sm font-bold text-neutral-700 underline underline-offset-2 hover:text-neutral-950"
          >
            Read Memorandum &amp; Articles of Association
          </Link>
          <Link href="https://linearatelier.com" target="_blank" className="text-blue-600 flex items-center justify-center gap-2 underline text-center text-sm font-semibold">
            Linear Atelier · Digital Partner
            <CircleArrowOutUpRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  )
}
