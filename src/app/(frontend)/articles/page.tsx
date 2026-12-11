import React from 'react'
import { getPayload } from 'payload'
import { convertLexicalToPlaintext } from '@payloadcms/richtext-lexical/plaintext'
import type { SerializedEditorState } from 'lexical'
import config from '@payload-config'
import { isSuperAdminUser } from '@/access/roles'
import { getServerUser } from '@/lib/auth'
import { ArticlesClient, type ArticlesPageData } from '@/components/ArticlesClient'
import type { Media } from '@/payload-types'

export const dynamic = 'force-dynamic'

function extractPlaintext(data: unknown): string {
  if (!data || typeof data !== 'object') return ''
  try {
    return convertLexicalToPlaintext({ data: data as SerializedEditorState }).trim()
  } catch {
    return ''
  }
}

export default async function ArticlesPage() {
  const [user, payload] = await Promise.all([
    getServerUser(),
    getPayload({ config }),
  ])

  const doc = await payload.findGlobal({
    slug: 'association-articles',
    depth: 1,
    overrideAccess: true,
  })

  const officialPdfObj =
    doc.officialPdf && typeof doc.officialPdf === 'object'
      ? (doc.officialPdf as Media)
      : null

  const data: ArticlesPageData = {
    organizationName: doc.organizationName || 'THE ALL-INDIA ANGLO-INDIAN ASSOCIATION',
    documentTitle: doc.documentTitle || 'Amended Memorandum and Articles of Association',
    registrationAct: doc.registrationAct || null,
    registrationNumber: doc.registrationNumber || null,
    editionLabel: doc.editionLabel || null,
    registeredOffice: doc.registeredOffice || null,
    adminOffice: doc.adminOffice || null,
    officialPdfUrl: officialPdfObj?.url || null,
    quickFacts: (doc.quickFacts || []).map((qf, idx) => ({
      id: String(qf.id || idx),
      label: qf.label,
      value: qf.value,
      articleRef: qf.articleRef || null,
    })),
    memorandumClauses: (doc.memorandumClauses || []).map((c, idx) => ({
      id: String(c.id || idx),
      clauseNumber: c.clauseNumber,
      title: c.title,
      content: c.content as unknown as SerializedEditorState,
      searchText: extractPlaintext(c.content),
    })),
    articles: (doc.articles || []).map((a, idx) => {
      const tbl = a.structuredTable
      const headers = (tbl?.headers || []).map((h) => h.label)
      const rows = (tbl?.rows || []).map((r) => (r.cells || []).map((c) => c.value))
      return {
        id: String(a.id || idx),
        articleNumber: a.articleNumber,
        title: a.title,
        section: a.section,
        summary: a.summary || null,
        isRepealed: Boolean(a.isRepealed),
        content: a.content as unknown as SerializedEditorState,
        searchText: extractPlaintext(a.content),
        structuredTable:
          headers.length > 0
            ? {
                caption: tbl?.caption || null,
                headers,
                rows,
              }
            : null,
        relatedAppendices: Array.isArray(a.relatedAppendices)
          ? a.relatedAppendices.map(String)
          : [],
      }
    }),
    appendices: (doc.appendices || []).map((ap, idx) => {
      const att =
        ap.attachment && typeof ap.attachment === 'object' ? (ap.attachment as Media) : null
      return {
        id: String(ap.id || idx),
        appendixNumber: ap.appendixNumber,
        title: ap.title,
        articleRef: ap.articleRef || null,
        content: ap.content as unknown as SerializedEditorState,
        searchText: extractPlaintext(ap.content),
        attachmentUrl: att?.url || null,
        attachmentFilename: att?.filename || null,
      }
    }),
    glossary: (doc.glossary || []).map((g, idx) => ({
      id: String(g.id || idx),
      term: g.term,
      category: g.category,
      articleRef: g.articleRef || null,
      definition: g.definition,
    })),
    faqs: (doc.faqs || []).map((f, idx) => ({
      id: String(f.id || idx),
      question: f.question,
      category: f.category,
      answer: f.answer as unknown as SerializedEditorState,
      searchText: extractPlaintext(f.answer),
      articleRefs: (f.articleRefs || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    })),
  }

  return (
    <ArticlesClient
      data={data}
      isLoggedIn={Boolean(user)}
      isSuperAdmin={isSuperAdminUser(user)}
    />
  )
}
