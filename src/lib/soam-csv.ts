import { parseFinancialYearCode } from './financial-year'
import { normalizeMemberTitle, type MemberTitle } from './member-subscriptions'

export interface ParsedSubscriptionRow {
  financialYear: string
  amountPaid: number
  receiptNo: string | null
  notes: string | null
}

export interface ParsedSoamMember {
  slNo: number | null
  refNo: string | null
  title: MemberTitle | null
  firstName: string
  surname: string
  fullName: string
  subscriptionAmount: number
  handlerHint: string | null
  subscriptions: ParsedSubscriptionRow[]
}

/**
 * RFC-4180 compliant CSV line splitter handling quoted values and escaped "" quotes.
 */
export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false

  const input = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < input.length; i++) {
    const ch = input[i]
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"'
          i += 1
        } else {
          inQuotes = false
        }
      } else {
        field += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      row.push(field)
      field = ''
    } else if (ch === '\r') {
      if (input[i + 1] === '\n') i += 1
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else if (ch === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else {
      field += ch
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

/**
 * Parses the SOAM Members & Subscriptions CSV format:
 *   SL NO, REF NO, Title, Name, Surname, Subs, C/Members, 2020-2021, Rt No:, 2021-2022, Rt No:, ...
 * Automatically stops before any trailing duplicate summary section (e.g. "NOTE:,ALL,SOAM MEMBERS").
 */
export function parseSoamCsv(csvText: string): ParsedSoamMember[] {
  const rows = parseCsvRows(csvText)
  if (rows.length === 0) return []

  // Locate header row containing REF NO & Name
  let headerIdx = -1
  for (let r = 0; r < Math.min(rows.length, 10); r++) {
    const upper = rows[r].map((c) => c.trim().toUpperCase())
    if (upper.includes('REF NO') && upper.includes('NAME')) {
      headerIdx = r
      break
    }
  }
  if (headerIdx === -1) return []

  const header = rows[headerIdx].map((c) => c.trim())
  const colIdx = (match: (h: string) => boolean) =>
    header.findIndex((h) => match(h.toUpperCase()))

  const slIdx = colIdx((h) => h === 'SL NO' || h === 'SL.NO')
  const refIdx = colIdx((h) => h === 'REF NO' || h === 'REF.NO')
  const titleIdx = colIdx((h) => h === 'TITLE')
  const nameIdx = colIdx((h) => h === 'NAME')
  const surnameIdx = colIdx((h) => h === 'SURNAME')
  const subsIdx = colIdx((h) => h === 'SUBS' || h === 'SUBSCRIPTION')
  const handlerIdx = colIdx((h) => h.includes('C/MEMBER') || h === 'HANDLER')

  // Detect FY + Rt No column pairs
  const fyColumns: Array<{ fyCode: string; amountCol: number; receiptCol: number }> = []
  for (let c = 0; c < header.length; c++) {
    const parsedFy = parseFinancialYearCode(header[c])
    if (parsedFy) {
      const nextHeader = (header[c + 1] || '').toUpperCase()
      const receiptCol = nextHeader.includes('RT') || nextHeader.includes('RECEIPT') ? c + 1 : -1
      fyColumns.push({
        fyCode: parsedFy.code,
        amountCol: c,
        receiptCol,
      })
    }
  }

  const members: ParsedSoamMember[] = []

  for (let r = headerIdx + 1; r < rows.length; r++) {
    const cols = rows[r]
    const nonEmpty = cols.some((c) => c.trim().length > 0)
    if (!nonEmpty) {
      // Stop if we already parsed members and hit a blank separator before a duplicate summary block
      if (members.length > 0) break
      continue
    }

    const joinedUpper = cols.slice(0, 5).join(' ').toUpperCase()
    if (joinedUpper.includes('NOTE:') || joinedUpper.includes('ALL SOAM MEMBERS')) {
      break
    }

    const firstName = (nameIdx >= 0 ? cols[nameIdx] : '')?.trim() || ''
    const surname = (surnameIdx >= 0 ? cols[surnameIdx] : '')?.trim().replace(/"+/g, "'") || ''
    if (!firstName && !surname) continue

    const slRaw = slIdx >= 0 ? Number(cols[slIdx]?.trim()) : NaN
    const refNo = (refIdx >= 0 ? cols[refIdx] : '')?.trim() || null
    const title = normalizeMemberTitle(titleIdx >= 0 ? cols[titleIdx] : null)
    const subsRaw = subsIdx >= 0 ? Number(String(cols[subsIdx] || '').replace(/[^\d.]/g, '')) : NaN
    const subscriptionAmount = !Number.isNaN(subsRaw) && subsRaw >= 0 ? subsRaw : 240
    const handlerHint = (handlerIdx >= 0 ? cols[handlerIdx] : '')?.trim() || null

    const subscriptions: ParsedSubscriptionRow[] = []
    let carryNote: string | null = null

    for (const fyCol of fyColumns) {
      const amtRaw = (cols[fyCol.amountCol] || '').trim()
      const rtRaw = fyCol.receiptCol >= 0 ? (cols[fyCol.receiptCol] || '').trim() : ''

      if (!amtRaw && !rtRaw) continue

      const numericAmt = Number(amtRaw)
      if (amtRaw && !Number.isNaN(numericAmt) && numericAmt > 0) {
        const cleanRt = rtRaw && !/^(new|neew|6mts|3mts)$/i.test(rtRaw) ? rtRaw : null
        const inlineNote =
          rtRaw && /^(new|neew|6mts|3mts)$/i.test(rtRaw) ? rtRaw : null
        const note = [carryNote, inlineNote].filter(Boolean).join(' · ') || null
        carryNote = null
        subscriptions.push({
          financialYear: fyCol.fyCode,
          amountPaid: numericAmt,
          receiptNo: cleanRt,
          notes: note,
        })
      } else {
        // Non-numeric marker like "6mts", "3mts", "NEW" — carry forward as note to next paid FY
        const marker = [amtRaw, rtRaw].filter(Boolean).join(' ')
        if (marker) {
          carryNote = carryNote ? `${carryNote} · ${marker}` : marker
        }
      }
    }

    members.push({
      slNo: !Number.isNaN(slRaw) ? slRaw : null,
      refNo,
      title,
      firstName,
      surname,
      fullName: [firstName, surname].filter(Boolean).join(' '),
      subscriptionAmount,
      handlerHint,
      subscriptions,
    })
  }

  return members
}
