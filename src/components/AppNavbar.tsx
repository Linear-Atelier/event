'use client'

import React, { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  BookOpen,
  Calendar,
  ChevronDown,
  Home,
  LayoutDashboard,
  LogOut,
  QrCode,
  ShieldCheck,
  Ticket,
  Users,
  Wallet,
} from 'lucide-react'
import {
  canAccessAdmin,
  canBookTickets,
  canCheckIn,
  canViewEvents,
  canViewFinance,
  canViewHome,
  canViewMembers,
  getDefaultRouteForUser,
  type UserRole,
} from '@/access/roles'
import Image from 'next/image'

interface AppNavbarProps {
  user: {
    id: number | string
    name?: string | null
    email?: string | null
    roles?: UserRole[] | null
  }
}

export function AppNavbar({ user }: AppNavbarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!menuOpen) return
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuOpen])

  if (pathname === '/login') {
    return null
  }

  const roles = user.roles || []
  const isSuperAdmin = canAccessAdmin(user)
  const allowMembers = canViewMembers(user)
  const isScanRoute = pathname === '/scan' || pathname.startsWith('/scan/')
  const homeHref = getDefaultRouteForUser(user)

  const allNavItems = [
    ...(canViewHome(user) ? [{ href: '/', label: 'Home', icon: Home }] : []),
    ...(canViewEvents(user) ? [{ href: '/events', label: 'Events', icon: Calendar }] : []),
    ...(canBookTickets(user) ? [{ href: '/desk', label: 'Booking', icon: Ticket }] : []),
    ...(canCheckIn(user) ? [{ href: '/scan', label: 'Gate', icon: QrCode }] : []),
    ...(canViewFinance(user) ? [{ href: '/finance', label: 'Finance', icon: Wallet }] : []),
    ...(allowMembers ? [{ href: '/members', label: 'Members', icon: Users }] : []),
  ]
  // Keep mobile bottom nav at max 5 items; if user has all 6 (super_admin), Members is accessible via Home & Profile menu
  const bottomNavItems =
    allNavItems.length > 5
      ? allNavItems.filter((item) => item.href !== '/members')
      : allNavItems

  const navColsClass =
    bottomNavItems.length === 2
      ? 'grid-cols-2'
      : bottomNavItems.length === 3
        ? 'grid-cols-3'
        : bottomNavItems.length === 4
          ? 'grid-cols-4'
          : 'grid-cols-5'

  async function handleLogout() {
    setMenuOpen(false)
    await fetch('/api/users/logout', { method: 'POST', credentials: 'include' })
    router.push('/login')
    router.refresh()
  }

  const fullName = user.name?.trim() || user.email?.split('@')[0] || 'Member'
  const displayName = fullName.split(' ')[0] || 'Member'
  const initials = fullName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('')
  const primaryRole = (roles[0] || 'committee').replace(/_/g, ' ')

  return (
    <>
      {/* Persistent Clean Top Header (hidden on /scan which has its own dark gate header) */}
      {!isScanRoute && (
        <header className="no-print sticky top-0 z-30 border-b border-neutral-200 bg-white">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
            <Link
              href={homeHref}
              className="flex min-h-11 items-center gap-2.5 rounded-xl pr-2 transition hover:opacity-85"
            >
              <Image
                src="/AIAIA Logo.png"
                alt="AIAIA Cochin logo"
                width={36}
                height={36}
                className="shrink-0"
              />
              <div className="leading-tight">
                <div className="text-base font-extrabold tracking-tight text-neutral-950">
                  AIAIA Cochin
                </div>
                <div className="text-xs font-medium text-neutral-600">
                  Linear Atelier · Digital Partner
                </div>
              </div>
            </Link>

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded-full border border-neutral-300 bg-white p-0 md:px-1.5 md:py-1 md:pr-5 text-left transition hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-xs font-extrabold text-white">
                  {initials || 'M'}
                </span>
                <div className="hidden leading-tight sm:block">
                  <div className="text-sm font-bold text-neutral-950">{displayName}</div>
                  <div className="text-xs font-semibold capitalize text-neutral-600">
                    {primaryRole}
                  </div>
                </div>
                {/* <ChevronDown
                  className={`h-4 w-4 shrink-0 text-neutral-600 transition-transform ${menuOpen ? 'rotate-180' : ''
                    }`}
                /> */}
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-2xl border border-neutral-200 bg-white p-1.5 shadow-xl"
                >
                  <div className="px-3 py-2.5">
                    <div className="truncate text-sm font-extrabold text-neutral-950">
                      {fullName}
                    </div>
                    {user.email && (
                      <div className="mt-0.5 truncate text-xs text-neutral-600">
                        {user.email}
                      </div>
                    )}
                    <div className="mt-1.5 inline-flex rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-bold capitalize text-neutral-700">
                      {primaryRole}
                    </div>
                  </div>

                  <div className="my-1 border-t border-neutral-200" />

                  {allowMembers && (
                    <Link
                      href="/members"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-sm font-bold text-neutral-900 transition hover:bg-neutral-100"
                    >
                      <Users className="h-4 w-4 shrink-0 text-neutral-700" />
                      <span>Members</span>
                    </Link>
                  )}

                  <Link
                    href="/articles"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-sm font-bold text-neutral-900 transition hover:bg-neutral-100"
                  >
                    <BookOpen className="h-4 w-4 shrink-0 text-neutral-700" />
                    <span>Memorandum &amp; Articles</span>
                  </Link>

                  {isSuperAdmin && (
                    <Link
                      href="/admin"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-sm font-bold text-neutral-900 transition hover:bg-neutral-100"
                    >
                      <ShieldCheck className="h-4 w-4 shrink-0 text-neutral-700" />
                      <span>Admin Panel</span>
                    </Link>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-sm font-bold text-rose-700 transition hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4 shrink-0" />
                    <span>Sign out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
      )}

      {/* Fixed Bottom Navigation Bar (only shown when user has 2+ destinations) */}
      {bottomNavItems.length > 1 && (
        <nav
          aria-label="Primary Navigation"
          className={`no-print fixed inset-x-0 bottom-0 z-40 border-t ${isScanRoute
            ? 'border-neutral-800 bg-neutral-950'
            : 'border-neutral-200 bg-white'
            }`}
        >
          <div className={`mx-auto grid max-w-xl ${navColsClass} px-1.5 py-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]`}>
            {bottomNavItems.map((item) => {
              const Icon = item.icon
              const active =
                item.href === '/'
                  ? pathname === '/'
                  : pathname === item.href || pathname.startsWith(`${item.href}/`)

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-xs font-bold transition ${isScanRoute
                    ? active
                      ? 'text-white'
                      : 'text-neutral-400 hover:text-neutral-200'
                    : active
                      ? 'text-neutral-950'
                      : 'text-neutral-600 hover:text-neutral-950'
                    }`}
                >
                  <span
                    className={`flex h-8 w-12 items-center justify-center rounded-full transition ${active
                      ? isScanRoute
                        ? 'bg-white text-neutral-950'
                        : 'bg-neutral-900 text-white'
                      : 'bg-transparent'
                      }`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="leading-none">{item.label}</span>
                </Link>
              )
            })}
          </div>
        </nav>
      )}
    </>
  )
}

export function RoleBadge({ role }: { role: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-100 px-3 py-1 text-xs font-bold capitalize text-neutral-800">
      <LayoutDashboard className="h-3.5 w-3.5 text-neutral-600" />
      {role.replace(/_/g, ' ')}
    </span>
  )
}
