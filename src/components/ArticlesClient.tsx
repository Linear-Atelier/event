'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { RichText } from '@payloadcms/richtext-lexical/react'
import type { SerializedEditorState } from 'lexical'
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileText,
  HelpCircle,
  ListTree,
  Scale,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import { StatusBadge, inputBaseClasses } from '@/components/ui/primitives'

export interface QuickFactItem {
  id: string
  label: string
  value: string
  articleRef: string | null
}

export interface MemoClauseItem {
  id: string
  clauseNumber: string
  title: string
  content: SerializedEditorState
  searchText: string
}

export interface ArticleTableData {
  caption: string | null
  headers: string[]
  rows: string[][]
}

export interface ArticleItem {
  id: string
  articleNumber: string
  title: string
  section: string
  summary: string | null
  isRepealed: boolean
  content: SerializedEditorState
  searchText: string
  structuredTable: ArticleTableData | null
  relatedAppendices: string[]
}

export interface AppendixItem {
  id: string
  appendixNumber: string
  title: string
  articleRef: string | null
  content: SerializedEditorState
  searchText: string
  attachmentUrl: string | null
  attachmentFilename: string | null
}

export interface GlossaryItem {
  id: string
  term: string
  category: string
  articleRef: string | null
  definition: string
}

export interface FaqItem {
  id: string
  question: string
  category: string
  answer: SerializedEditorState
  searchText: string
  articleRefs: string[]
}

export interface ArticlesPageData {
  organizationName: string
  documentTitle: string
  registrationAct: string | null
  registrationNumber: string | null
  editionLabel: string | null
  registeredOffice: string | null
  adminOffice: string | null
  officialPdfUrl: string | null
  quickFacts: QuickFactItem[]
  memorandumClauses: MemoClauseItem[]
  articles: ArticleItem[]
  appendices: AppendixItem[]
  glossary: GlossaryItem[]
  faqs: FaqItem[]
}

interface ArticlesClientProps {
  data: ArticlesPageData
  isLoggedIn: boolean
  isSuperAdmin: boolean
}

type ViewTab = 'articles' | 'appendices' | 'glossary' | 'faqs'

const SECTION_LABELS: Record<string, string> = {
  memorandum: 'Memorandum of Association',
  definitions: 'Definitions (Art. 1)',
  membership: 'Membership (Art. 2–14)',
  general_meetings: 'All-India General Meetings (Art. 15–43)',
  governing_body: 'The Governing Body (Art. 44–52)',
  governing_body_meetings: 'Meetings of Governing Body (Art. 53–64)',
  governing_body_powers: 'Powers of Governing Body (Art. 65–76)',
  state_council: 'State Council (Art. 77–91)',
  branches: 'Branches & Branch AGMs (Art. 92–106)',
  branch_committee_powers: 'Powers of Branch Committee (Art. 107–114)',
  miscellaneous: 'Miscellaneous Provisions (Art. 115–119)',
}

const SECTION_ORDER = [
  'memorandum',
  'definitions',
  'membership',
  'general_meetings',
  'governing_body',
  'governing_body_meetings',
  'governing_body_powers',
  'state_council',
  'branches',
  'branch_committee_powers',
  'miscellaneous',
] as const

const GLOSSARY_CATEGORIES: Record<string, string> = {
  all: 'All Terms',
  statutory_definition: 'Statutory (Art. 1)',
  membership_tier: 'Membership Tiers',
  governance_elections: 'Governance & Elections',
  finance_funds: 'Finance & Funds',
}

const FAQ_CATEGORIES: Record<string, string> = {
  all: 'All Questions',
  membership: 'Membership',
  subscriptions: 'Subscriptions',
  branch_agm_elections: 'Branch AGM & Elections',
  branch_committee: 'Branch Committee',
  proxies_voting: 'Proxies & Voting',
  head_office_finance: 'Head Office & Finance',
}

function slugifyArticleAnchor(articleNumber: string): string {
  return `article-${articleNumber.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}`
}

function slugifyAppendixAnchor(appendixNumber: string): string {
  const rom = appendixNumber.replace(/^appendix\s+/i, '').trim().toLowerCase()
  return `appendix-${rom}`
}

function highlightMatches(text: string, query: string): React.ReactNode {
  const q = query.trim()
  if (!q) return text
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'))
  if (parts.length === 1) return text
  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark
            key={idx}
            className="rounded bg-amber-200/80 px-0.5 font-semibold text-neutral-950"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        ),
      )}
    </>
  )
}

export function ArticlesClient({ data, isLoggedIn, isSuperAdmin }: ArticlesClientProps) {
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const [activeTab, setActiveTab] = useState<ViewTab>('articles')
  const [search, setSearch] = useState('')
  const [activeSection, setActiveSection] = useState<string>('all')
  const [showQuickFacts, setShowQuickFacts] = useState(true)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const [glossaryCategory, setGlossaryCategory] = useState<string>('all')
  const [glossaryLetter, setGlossaryLetter] = useState<string>('ALL')

  const [faqCategory, setFaqCategory] = useState<string>('all')
  const [openFaqIds, setOpenFaqIds] = useState<Set<string>>(() => {
    const first = data.faqs[0]?.id
    return first ? new Set([first]) : new Set()
  })

  // Keyboard shortcut: "/" to focus search
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault()
        searchInputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // Handle URL hash deep-links (e.g. #article-96, #memo-3, #appendix-iv)
  useEffect(() => {
    if (typeof window === 'undefined') return
    let scrollTimer: ReturnType<typeof setTimeout> | null = null

    const syncFromHash = () => {
      const hash = window.location.hash.replace(/^#/, '')
      if (!hash) return
      setActiveTab(hash.startsWith('appendix-') ? 'appendices' : 'articles')
      if (scrollTimer) clearTimeout(scrollTimer)
      scrollTimer = setTimeout(() => {
        document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 100)
    }

    const frameId = window.requestAnimationFrame(syncFromHash)
    window.addEventListener('hashchange', syncFromHash)
    return () => {
      window.cancelAnimationFrame(frameId)
      window.removeEventListener('hashchange', syncFromHash)
      if (scrollTimer) clearTimeout(scrollTimer)
    }
  }, [])

  const q = search.trim().toLowerCase()

  const filteredMemo = useMemo(() => {
    if (activeSection !== 'all' && activeSection !== 'memorandum') return []
    if (!q) return data.memorandumClauses
    return data.memorandumClauses.filter(
      (c) =>
        `clause ${c.clauseNumber}`.includes(q) ||
        c.clauseNumber.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.searchText.toLowerCase().includes(q),
    )
  }, [data.memorandumClauses, q, activeSection])

  const filteredArticles = useMemo(() => {
    return data.articles.filter((a) => {
      if (activeSection !== 'all' && a.section !== activeSection) return false
      if (!q) return true
      const tableText = a.structuredTable
        ? `${a.structuredTable.caption || ''} ${a.structuredTable.headers.join(' ')} ${a.structuredTable.rows.flat().join(' ')}`.toLowerCase()
        : ''
      return (
        a.articleNumber.toLowerCase().includes(q) ||
        `article ${a.articleNumber}`.toLowerCase().includes(q) ||
        `art ${a.articleNumber}`.toLowerCase().includes(q) ||
        a.title.toLowerCase().includes(q) ||
        (a.summary?.toLowerCase().includes(q) ?? false) ||
        a.searchText.toLowerCase().includes(q) ||
        tableText.includes(q)
      )
    })
  }, [data.articles, q, activeSection])

  const filteredAppendices = useMemo(() => {
    if (!q) return data.appendices
    return data.appendices.filter(
      (ap) =>
        ap.appendixNumber.toLowerCase().includes(q) ||
        ap.title.toLowerCase().includes(q) ||
        (ap.articleRef?.toLowerCase().includes(q) ?? false) ||
        ap.searchText.toLowerCase().includes(q),
    )
  }, [data.appendices, q])

  const filteredGlossary = useMemo(() => {
    return [...data.glossary]
      .sort((a, b) => a.term.localeCompare(b.term))
      .filter((g) => {
        if (glossaryCategory !== 'all' && g.category !== glossaryCategory) return false
        if (glossaryLetter !== 'ALL' && !g.term.toUpperCase().startsWith(glossaryLetter)) {
          return false
        }
        if (!q) return true
        return (
          g.term.toLowerCase().includes(q) ||
          g.definition.toLowerCase().includes(q) ||
          (g.articleRef?.toLowerCase().includes(q) ?? false)
        )
      })
  }, [data.glossary, glossaryCategory, glossaryLetter, q])

  const availableGlossaryLetters = useMemo(() => {
    const set = new Set<string>()
    for (const g of data.glossary) {
      const ch = g.term.trim()[0]?.toUpperCase()
      if (ch && /[A-Z]/.test(ch)) set.add(ch)
    }
    return Array.from(set).sort()
  }, [data.glossary])

  const filteredFaqs = useMemo(() => {
    return data.faqs.filter((f) => {
      if (faqCategory !== 'all' && f.category !== faqCategory) return false
      if (!q) return true
      return (
        f.question.toLowerCase().includes(q) ||
        f.searchText.toLowerCase().includes(q) ||
        f.articleRefs.some((ref) => ref.toLowerCase().includes(q))
      )
    })
  }, [data.faqs, faqCategory, q])

  const articlesMatchCount = filteredMemo.length + filteredArticles.length

  function jumpToArticle(rawRef: string) {
    const clean = rawRef.replace(/^(?:article|art\.?)\s*/i, '').trim()
    const target =
      data.articles.find((a) => a.articleNumber.toLowerCase() === clean.toLowerCase()) ||
      data.articles.find((a) =>
        a.articleNumber.toLowerCase().startsWith(clean.split('(')[0].toLowerCase()),
      )
    setActiveTab('articles')
    setActiveSection('all')
    setSearch('')
    const anchor = target ? slugifyArticleAnchor(target.articleNumber) : slugifyArticleAnchor(clean)
    setTimeout(() => {
      const el = document.getElementById(anchor)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
        if (typeof window !== 'undefined') {
          window.history.replaceState(null, '', `#${anchor}`)
        }
      }
    }, 60)
  }

  function jumpToAppendix(rom: string) {
    setActiveTab('appendices')
    setSearch('')
    const anchor = `appendix-${rom.trim().toLowerCase()}`
    setTimeout(() => {
      document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 60)
  }

  function copyAnchorLink(anchor: string) {
    if (typeof window === 'undefined') return
    const url = `${window.location.origin}${window.location.pathname}#${anchor}`
    void navigator.clipboard.writeText(url)
    setCopiedId(anchor)
    setTimeout(() => setCopiedId((prev) => (prev === anchor ? null : prev)), 2000)
  }

  function toggleFaq(id: string) {
    setOpenFaqIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const groupedArticlesBySection = useMemo(() => {
    const map = new Map<string, ArticleItem[]>()
    for (const a of filteredArticles) {
      const list = map.get(a.section) || []
      list.push(a)
      map.set(a.section, list)
    }
    return map
  }, [filteredArticles])

  return (
    <div className="min-h-screen overflow-x-clip bg-neutral-50 pb-28">
      {/* Public Top Header when viewed logged-out */}
      {!isLoggedIn && (
        <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <Image
                src="/AIAIA Logo.png"
                alt="AIAIA Cochin logo"
                width={34}
                height={34}
                className="shrink-0"
              />
              <div className="min-w-0 leading-tight">
                <div className="truncate text-sm font-extrabold tracking-tight text-neutral-950 sm:text-base">
                  AIAIA Cochin Branch
                </div>
                <div className="truncate text-[11px] font-medium text-neutral-600">
                  Memorandum &amp; Articles of Association
                </div>
              </div>
            </div>
            <Link
              href="/login"
              className="inline-flex min-h-10 shrink-0 whitespace-nowrap items-center rounded-xl border border-neutral-300 bg-white px-3.5 text-xs font-bold text-neutral-900 transition hover:bg-neutral-100"
            >
              Committee Login
            </Link>
          </div>
        </header>
      )}

      <main className="mx-auto w-full max-w-6xl space-y-5 px-4 py-5 sm:px-6">
        {/* Document Hero Card */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {data.editionLabel && <StatusBadge tone="dark">{data.editionLabel}</StatusBadge>}
                {data.registrationNumber && (
                  <StatusBadge tone="neutral">{data.registrationNumber}</StatusBadge>
                )}
              </div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
                {data.organizationName}
              </p>
              <h1 className="text-2xl font-extrabold tracking-tight text-neutral-950 sm:text-3xl">
                {data.documentTitle}
              </h1>
              {data.registrationAct && (
                <p className="text-sm font-medium text-neutral-600">{data.registrationAct}</p>
              )}
              <div className="grid gap-2 pt-1 text-xs text-neutral-600 sm:grid-cols-2">
                {data.registeredOffice && (
                  <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2">
                    <span className="font-extrabold uppercase tracking-wide text-neutral-500">
                      Registered Office:{' '}
                    </span>
                    <span className="font-semibold text-neutral-800">{data.registeredOffice}</span>
                  </div>
                )}
                {data.adminOffice && (
                  <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2">
                    <span className="font-extrabold uppercase tracking-wide text-neutral-500">
                      Admin Office:{' '}
                    </span>
                    <span className="font-semibold text-neutral-800">{data.adminOffice}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {data.officialPdfUrl && (
                <a
                  href={data.officialPdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-bold text-neutral-900 transition hover:bg-neutral-100"
                >
                  <Download className="h-4 w-4" />
                  Official PDF
                </a>
              )}
              {isSuperAdmin && (
                <Link
                  href="/admin/globals/association-articles"
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-neutral-900 px-4 text-sm font-bold text-white transition hover:bg-neutral-800"
                >
                  <ExternalLink className="h-4 w-4" />
                  Edit in Admin
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Sticky Search & View Switcher */}
        <div className="sticky top-[57px] z-20 space-y-2.5 rounded-2xl border border-neutral-200 bg-white/95 p-3 shadow-sm backdrop-blur sm:top-[61px] sm:space-y-3 sm:p-3.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-neutral-500" />
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder='Search articles, rules, terms, or FAQs…'
              className={`${inputBaseClasses} pl-11 pr-10`}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:items-center">
            {(
              [
                {
                  key: 'articles',
                  mobileLabel: 'Articles',
                  label: 'Memorandum & Articles',
                  count: articlesMatchCount,
                  icon: Scale,
                },
                {
                  key: 'appendices',
                  mobileLabel: 'Appendices',
                  label: 'Appendices',
                  count: filteredAppendices.length,
                  icon: FileText,
                },
                {
                  key: 'glossary',
                  mobileLabel: 'Glossary',
                  label: 'Glossary',
                  count: filteredGlossary.length,
                  icon: BookOpen,
                },
                {
                  key: 'faqs',
                  mobileLabel: 'FAQ',
                  label: 'FAQ',
                  count: filteredFaqs.length,
                  icon: HelpCircle,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon
              const isActive = activeTab === tab.key
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex min-h-10 items-center justify-between gap-1.5 rounded-xl border px-3 text-xs font-bold transition sm:justify-start sm:gap-2 sm:px-3.5 sm:text-sm ${
                    isActive
                      ? 'border-neutral-900 bg-neutral-900 text-white'
                      : 'border-neutral-200 bg-neutral-50 text-neutral-800 hover:bg-neutral-100'
                  }`}
                >
                  <span className="inline-flex min-w-0 items-center gap-1.5 sm:gap-2">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate sm:hidden">{tab.mobileLabel}</span>
                    <span className="hidden sm:inline">{tab.label}</span>
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-extrabold tabular-nums ${
                      isActive ? 'bg-white/20 text-white' : 'bg-neutral-200 text-neutral-700'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* VIEW 1: MEMORANDUM & ARTICLES */}
        {activeTab === 'articles' && (
          <div className="space-y-5">
            {/* At-a-Glance Quick Facts */}
            {!q && data.quickFacts.length > 0 && (
              <div className="rounded-2xl border border-neutral-200 bg-white">
                <button
                  type="button"
                  onClick={() => setShowQuickFacts((v) => !v)}
                  className="flex w-full items-center justify-between px-4 py-3 text-left"
                >
                  <span className="inline-flex items-center gap-2 text-sm font-extrabold text-neutral-950">
                    <Sparkles className="h-4 w-4 text-amber-600" />
                    At-a-Glance Governance Quick Facts
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-neutral-500 transition-transform ${
                      showQuickFacts ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {showQuickFacts && (
                  <div className="grid gap-2.5 border-t border-neutral-200 p-4 sm:grid-cols-2 lg:grid-cols-4">
                    {data.quickFacts.map((qf) => (
                      <div
                        key={qf.id}
                        className="flex flex-col justify-between rounded-xl border border-neutral-200 bg-neutral-50 p-3"
                      >
                        <div>
                          <div className="text-[11px] font-bold uppercase tracking-wide text-neutral-500">
                            {qf.label}
                          </div>
                          <div className="mt-1 text-sm font-extrabold text-neutral-950">
                            {qf.value}
                          </div>
                        </div>
                        {qf.articleRef && (
                          <button
                            type="button"
                            onClick={() => jumpToArticle(qf.articleRef!)}
                            className="mt-2 inline-flex w-fit items-center gap-1 text-xs font-bold text-emerald-700 hover:underline"
                          >
                            Art. {qf.articleRef}
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Mobile Section Filter + Jump to Article */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:hidden">
              <select
                aria-label="Filter by Section"
                value={activeSection}
                onChange={(e) => setActiveSection(e.target.value)}
                className="min-h-11 w-full min-w-0 max-w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm font-bold text-neutral-900"
              >
                <option value="all">All Sections</option>
                {SECTION_ORDER.map((sec) => (
                  <option key={sec} value={sec}>
                    {SECTION_LABELS[sec]}
                  </option>
                ))}
              </select>
              <select
                aria-label="Jump to Article"
                value=""
                onChange={(e) => {
                  if (e.target.value) jumpToArticle(e.target.value)
                }}
                className="min-h-11 w-full min-w-0 max-w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm font-bold text-neutral-900"
              >
                <option value="">Jump to Article #…</option>
                {data.articles.map((a) => (
                  <option key={a.id} value={a.articleNumber}>
                    Art. {a.articleNumber} — {a.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-5 lg:grid-cols-12">
              {/* Desktop Sticky Left Table of Contents */}
              <aside className="hidden lg:col-span-4 lg:block">
                <div className="sticky top-[190px] max-h-[calc(100vh-215px)] overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-3.5">
                  <div className="mb-2.5 flex items-center justify-between px-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-neutral-500">
                      <ListTree className="h-3.5 w-3.5" />
                      Sections &amp; Index
                    </span>
                    {activeSection !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setActiveSection('all')}
                        className="text-xs font-bold text-emerald-700 hover:underline"
                      >
                        Show all
                      </button>
                    )}
                  </div>
                  <nav className="space-y-1">
                    <button
                      type="button"
                      onClick={() => setActiveSection('all')}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold transition ${
                        activeSection === 'all'
                          ? 'bg-neutral-900 text-white'
                          : 'text-neutral-700 hover:bg-neutral-100'
                      }`}
                    >
                      <span>All Sections</span>
                      <span className="tabular-nums opacity-75">
                        {data.memorandumClauses.length + data.articles.length}
                      </span>
                    </button>
                    {SECTION_ORDER.map((sec) => {
                      const count =
                        sec === 'memorandum'
                          ? data.memorandumClauses.length
                          : data.articles.filter((a) => a.section === sec).length
                      if (count === 0) return null
                      const isSel = activeSection === sec
                      return (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => setActiveSection(sec)}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold transition ${
                            isSel
                              ? 'bg-neutral-900 text-white'
                              : 'text-neutral-700 hover:bg-neutral-100'
                          }`}
                        >
                          <span className="truncate">{SECTION_LABELS[sec]}</span>
                          <span className="shrink-0 tabular-nums opacity-75">{count}</span>
                        </button>
                      )
                    })}
                  </nav>

                  <div className="mt-4 border-t border-neutral-200 pt-3">
                    <label
                      htmlFor="desktop-art-jump"
                      className="mb-1.5 block px-1 text-[11px] font-extrabold uppercase tracking-wider text-neutral-500"
                    >
                      Quick Jump to Article
                    </label>
                    <select
                      id="desktop-art-jump"
                      value=""
                      onChange={(e) => {
                        if (e.target.value) jumpToArticle(e.target.value)
                      }}
                      className="min-h-10 w-full rounded-xl border border-neutral-300 bg-neutral-50 px-2.5 text-xs font-bold text-neutral-900"
                    >
                      <option value="">Select Article #…</option>
                      {data.articles.map((a) => (
                        <option key={a.id} value={a.articleNumber}>
                          Art. {a.articleNumber} — {a.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </aside>

              {/* Main Document Column */}
              <div className="min-w-0 space-y-6 lg:col-span-8">
                {/* Memorandum Clauses */}
                {filteredMemo.length > 0 && (
                  <section className="space-y-3">
                    <div className="flex items-center justify-between px-1">
                      <h2 className="text-base font-extrabold uppercase tracking-wider text-neutral-700">
                        Memorandum of Association
                      </h2>
                      <span className="text-xs font-bold text-neutral-500">
                        Clauses 1–{data.memorandumClauses.length}
                      </span>
                    </div>
                    {filteredMemo.map((clause) => {
                      const anchor = `memo-${clause.clauseNumber}`
                      return (
                        <article
                          key={clause.id}
                          id={anchor}
                          className="scroll-mt-44 rounded-2xl border border-neutral-200 bg-white p-5"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                                Clause {clause.clauseNumber}
                              </span>
                              <h3 className="mt-0.5 text-lg font-extrabold text-neutral-950">
                                {highlightMatches(clause.title, search)}
                              </h3>
                            </div>
                            <button
                              type="button"
                              onClick={() => copyAnchorLink(anchor)}
                              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl border border-neutral-200 bg-neutral-50 px-2.5 text-xs font-bold text-neutral-700 hover:bg-neutral-100"
                            >
                              {copiedId === anchor ? (
                                <Check className="h-3.5 w-3.5 text-emerald-700" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              {copiedId === anchor ? 'Copied' : 'Link'}
                            </button>
                          </div>
                          <div className="prose prose-sm mt-3 max-w-none text-neutral-800 prose-p:leading-relaxed">
                            <RichText data={clause.content} />
                          </div>
                        </article>
                      )
                    })}
                  </section>
                )}

                {/* Articles Grouped by Section */}
                {SECTION_ORDER.filter((s) => s !== 'memorandum').map((secKey) => {
                  const items = groupedArticlesBySection.get(secKey) || []
                  if (items.length === 0) return null
                  return (
                    <section key={secKey} className="space-y-3">
                      <div className="flex items-center justify-between border-b border-neutral-200 pb-2 px-1">
                        <h2 className="text-base font-extrabold uppercase tracking-wider text-neutral-800">
                          {SECTION_LABELS[secKey]}
                        </h2>
                        <span className="text-xs font-bold text-neutral-500">
                          {items.length} {items.length === 1 ? 'article' : 'articles'}
                        </span>
                      </div>

                      {items.map((art) => {
                        const anchor = slugifyArticleAnchor(art.articleNumber)
                        return (
                          <article
                            key={art.id}
                            id={anchor}
                            className={`scroll-mt-44 rounded-2xl border p-5 ${
                              art.isRepealed
                                ? 'border-neutral-200 bg-neutral-100/70'
                                : 'border-neutral-200 bg-white'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <StatusBadge tone={art.isRepealed ? 'neutral' : 'dark'}>
                                    Article {art.articleNumber}
                                  </StatusBadge>
                                  {art.isRepealed && (
                                    <StatusBadge tone="amber">Deleted (AGM 1985)</StatusBadge>
                                  )}
                                  {art.relatedAppendices.map((app) => (
                                    <button
                                      key={app}
                                      type="button"
                                      onClick={() => jumpToAppendix(app)}
                                      className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-sky-900 hover:bg-sky-100"
                                    >
                                      Appendix {app}
                                    </button>
                                  ))}
                                </div>
                                <h3 className="mt-1.5 text-lg font-extrabold text-neutral-950">
                                  {highlightMatches(art.title, search)}
                                </h3>
                              </div>

                              <button
                                type="button"
                                onClick={() => copyAnchorLink(anchor)}
                                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl border border-neutral-200 bg-neutral-50 px-2.5 text-xs font-bold text-neutral-700 hover:bg-neutral-100"
                              >
                                {copiedId === anchor ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-700" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                                {copiedId === anchor ? 'Copied' : 'Link'}
                              </button>
                            </div>

                            {art.summary && (
                              <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs font-semibold text-emerald-950">
                                <span className="font-extrabold uppercase tracking-wide text-emerald-800">
                                  Key Takeaway:{' '}
                                </span>
                                {highlightMatches(art.summary, search)}
                              </div>
                            )}

                            <div className="prose prose-sm mt-3 max-w-none text-neutral-800 prose-p:leading-relaxed prose-li:my-1">
                              <RichText data={art.content} />
                            </div>

                            {art.structuredTable && art.structuredTable.headers.length > 0 && (
                              <div className="mt-4 overflow-hidden rounded-xl border border-neutral-200">
                                {art.structuredTable.caption && (
                                  <div className="border-b border-neutral-200 bg-neutral-50 px-3.5 py-2 text-xs font-extrabold uppercase tracking-wide text-neutral-700">
                                    {art.structuredTable.caption}
                                  </div>
                                )}
                                <div className="overflow-x-auto">
                                  <table className="min-w-full divide-y divide-neutral-200 text-left text-xs sm:text-sm">
                                    <thead className="bg-neutral-50 font-bold text-neutral-700">
                                      <tr>
                                        {art.structuredTable.headers.map((h, i) => (
                                          <th key={i} className="px-3.5 py-2.5">
                                            {h}
                                          </th>
                                        ))}
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-neutral-200 bg-white">
                                      {art.structuredTable.rows.map((row, rIdx) => (
                                        <tr key={rIdx} className="hover:bg-neutral-50/70">
                                          {row.map((cell, cIdx) => (
                                            <td
                                              key={cIdx}
                                              className={`px-3.5 py-2.5 tabular-nums ${
                                                cIdx === 0 || cIdx === row.length - 1
                                                  ? 'font-extrabold text-neutral-950'
                                                  : 'text-neutral-700'
                                              }`}
                                            >
                                              {cell}
                                            </td>
                                          ))}
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            )}
                          </article>
                        )
                      })}
                    </section>
                  )
                })}

                {articlesMatchCount === 0 && (
                  <div className="rounded-2xl border border-neutral-200 bg-white p-10 text-center">
                    <p className="text-base font-extrabold text-neutral-900">
                      No matching clauses or articles
                    </p>
                    <p className="mt-1 text-sm text-neutral-600">
                      Try clearing your search or switching to Glossary or FAQ above.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* VIEW 2: APPENDICES */}
        {activeTab === 'appendices' && (
          <div className="space-y-4">
            {filteredAppendices.length === 0 ? (
              <div className="rounded-2xl border border-neutral-200 bg-white p-10 text-center text-sm font-semibold text-neutral-600">
                No matching appendices found.
              </div>
            ) : (
              filteredAppendices.map((ap) => {
                const anchor = slugifyAppendixAnchor(ap.appendixNumber)
                return (
                  <article
                    key={ap.id}
                    id={anchor}
                    className="scroll-mt-44 rounded-2xl border border-neutral-200 bg-white p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge tone="dark">{ap.appendixNumber}</StatusBadge>
                          {ap.articleRef && (
                            <button
                              type="button"
                              onClick={() => jumpToArticle(ap.articleRef!)}
                              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                            >
                              Ref: {ap.articleRef}
                              <ChevronRight className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                        <h2 className="mt-1.5 text-lg font-extrabold text-neutral-950">
                          {highlightMatches(ap.title, search)}
                        </h2>
                      </div>
                      {ap.attachmentUrl && (
                        <a
                          href={ap.attachmentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3.5 text-xs font-bold text-neutral-900 hover:bg-neutral-100"
                        >
                          <Download className="h-4 w-4" />
                          {ap.attachmentFilename || 'Download Form'}
                        </a>
                      )}
                    </div>
                    <div className="prose prose-sm mt-3 max-w-none text-neutral-800 prose-p:leading-relaxed prose-li:my-1">
                      <RichText data={ap.content} />
                    </div>
                  </article>
                )
              })
            )}
          </div>
        )}

        {/* VIEW 3: GLOSSARY */}
        {activeTab === 'glossary' && (
          <div className="space-y-4">
            <div className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4">
              <div className="flex flex-wrap items-center gap-1.5">
                {Object.entries(GLOSSARY_CATEGORIES).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setGlossaryCategory(key)}
                    className={`min-h-8 rounded-full border px-3 text-xs font-bold transition ${
                      glossaryCategory === key
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => setGlossaryLetter('ALL')}
                  className={`min-h-8 rounded-lg px-2.5 text-xs font-extrabold ${
                    glossaryLetter === 'ALL'
                      ? 'bg-neutral-900 text-white'
                      : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                  }`}
                >
                  All
                </button>
                {availableGlossaryLetters.map((letter) => (
                  <button
                    key={letter}
                    type="button"
                    onClick={() => setGlossaryLetter(letter)}
                    className={`min-h-8 min-w-8 rounded-lg px-2 text-xs font-extrabold ${
                      glossaryLetter === letter
                        ? 'bg-neutral-900 text-white'
                        : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                    }`}
                  >
                    {letter}
                  </button>
                ))}
              </div>
            </div>

            {filteredGlossary.length === 0 ? (
              <div className="rounded-2xl border border-neutral-200 bg-white p-10 text-center text-sm font-semibold text-neutral-600">
                No matching glossary terms found.
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {filteredGlossary.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base font-extrabold text-neutral-950">
                          {highlightMatches(item.term, search)}
                        </h3>
                        {item.articleRef && (
                          <button
                            type="button"
                            onClick={() => jumpToArticle(item.articleRef!)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                          >
                            Art. {item.articleRef}
                          </button>
                        )}
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-neutral-700">
                        {highlightMatches(item.definition, search)}
                      </p>
                    </div>
                    <div className="mt-3 pt-2 text-[11px] font-bold uppercase tracking-wide text-neutral-400">
                      {GLOSSARY_CATEGORIES[item.category] || item.category}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* VIEW 4: FAQs */}
        {activeTab === 'faqs' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-neutral-200 bg-white p-3.5">
              {Object.entries(FAQ_CATEGORIES).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFaqCategory(key)}
                  className={`min-h-8 rounded-full border px-3 text-xs font-bold transition ${
                    faqCategory === key
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {filteredFaqs.length === 0 ? (
              <div className="rounded-2xl border border-neutral-200 bg-white p-10 text-center text-sm font-semibold text-neutral-600">
                No matching FAQs found.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredFaqs.map((faq) => {
                  const isOpen = Boolean(q) || openFaqIds.has(faq.id)
                  return (
                    <div
                      key={faq.id}
                      className="overflow-hidden rounded-2xl border border-neutral-200 bg-white"
                    >
                      <button
                        type="button"
                        onClick={() => toggleFaq(faq.id)}
                        className="flex w-full items-start justify-between gap-3 p-4 text-left hover:bg-neutral-50"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold uppercase tracking-wide text-neutral-500">
                            {FAQ_CATEGORIES[faq.category] || faq.category}
                          </div>
                          <h3 className="mt-0.5 text-base font-extrabold text-neutral-950">
                            {highlightMatches(faq.question, search)}
                          </h3>
                        </div>
                        <ChevronDown
                          className={`mt-1 h-5 w-5 shrink-0 text-neutral-500 transition-transform ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {isOpen && (
                        <div className="border-t border-neutral-200 bg-neutral-50/50 px-4 py-4">
                          <div className="prose prose-sm max-w-none text-neutral-800 prose-p:leading-relaxed">
                            <RichText data={faq.answer} />
                          </div>
                          {faq.articleRefs.length > 0 && (
                            <div className="mt-3 flex flex-wrap items-center gap-1.5 pt-2">
                              <span className="text-xs font-bold text-neutral-500">Citations:</span>
                              {faq.articleRefs.map((ref) => (
                                <button
                                  key={ref}
                                  type="button"
                                  onClick={() => jumpToArticle(ref)}
                                  className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                                >
                                  Art. {ref}
                                  <ChevronRight className="h-3 w-3" />
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  )
}
