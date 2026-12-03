/**
 * Strict phone & email normalization and validation helpers for bookings,
 * WhatsApp Cloud API delivery, and Razorpay payment links.
 */

export interface PhoneValidationResult {
  ok: true
  /** Clean storage/display format: 10-digit Indian mobile (e.g. "9847012345") or E.164 international ("+971501234567") */
  normalized: string
  /** Digits-only E.164 for Meta WhatsApp Cloud API (e.g. "919847012345" or "971501234567") */
  whatsappDigits: string
}

export interface ValidationFailure {
  ok: false
  error: string
}

/**
 * Cleans common autofill artifacts (spaces, dashes, leading `0` on 11-digit Indian mobile numbers
 * like Chrome's `09447765939`, or `+91 09447765939`).
 */
export function sanitizePhoneAutofill(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''

  const hasPlus = trimmed.startsWith('+')
  const digits = trimmed.replace(/\D/g, '')

  // Chrome India autofill: 0 + 10-digit Indian mobile (e.g. 09447765939 -> 9447765939)
  if (!hasPlus && digits.length === 11 && /^0[6-9]\d{9}$/.test(digits)) {
    return digits.slice(1)
  }

  // +9109447765939 or 9109447765939 -> 9447765939
  if (digits.length === 13 && /^910[6-9]\d{9}$/.test(digits)) {
    return digits.slice(3)
  }

  // +919447765939 or 919447765939 -> 9447765939
  if (digits.length === 12 && /^91[6-9]\d{9}$/.test(digits)) {
    return digits.slice(2)
  }

  if (hasPlus) {
    return `+${digits}`
  }

  return digits
}

/**
 * Strictly validates a WhatsApp / phone number:
 * - Indian mobile: 10 digits starting with 6–9 (also accepts `0[6-9]\d{9}`, `91[6-9]\d{9}`, `+91[6-9]\d{9}`)
 * - International E.164: `+[countryCode][number]` with 8–15 digits total (no leading 0 after `+`)
 */
export function validateBookingPhone(raw: string): PhoneValidationResult | ValidationFailure {
  const trimmed = (raw || '').trim()
  if (!trimmed) {
    return { ok: false, error: 'WhatsApp / Phone number is required.' }
  }

  // Reject letters or unexpected symbols
  if (/[^0-9+\s\-().]/.test(trimmed)) {
    return {
      ok: false,
      error: 'Phone number can only contain digits (and an optional + country code).',
    }
  }

  const cleaned = sanitizePhoneAutofill(trimmed)

  // Case 1: Clean 10-digit Indian mobile
  if (/^[6-9]\d{9}$/.test(cleaned)) {
    return {
      ok: true,
      normalized: cleaned,
      whatsappDigits: `91${cleaned}`,
    }
  }

  // Case 2: International E.164 (+ followed by 8–15 digits, country code cannot start with 0)
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) {
    const digits = cleaned.slice(1)
    // If Indian country code (+91), enforce strict 10-digit mobile starting 6–9
    if (digits.startsWith('91')) {
      if (!/^91[6-9]\d{9}$/.test(digits)) {
        return {
          ok: false,
          error: 'Enter a valid 10-digit Indian mobile number (starting with 6–9).',
        }
      }
      return {
        ok: true,
        normalized: digits.slice(2),
        whatsappDigits: digits,
      }
    }
    return {
      ok: true,
      normalized: cleaned,
      whatsappDigits: digits,
    }
  }

  if (cleaned.startsWith('0')) {
    return {
      ok: false,
      error: 'Remove the leading 0 — enter a 10-digit mobile number (e.g. 9847012345).',
    }
  }

  return {
    ok: false,
    error: 'Enter a valid 10-digit mobile number (e.g. 9847012345) or +country code for international.',
  }
}

const STRICT_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,}$/

export function validateBookingEmail(
  raw?: string | null,
): { ok: true; normalized: string | null } | ValidationFailure {
  const trimmed = (raw || '').trim().toLowerCase()
  if (!trimmed) {
    return { ok: true, normalized: null }
  }
  if (trimmed.includes('..') || !STRICT_EMAIL_REGEX.test(trimmed)) {
    return {
      ok: false,
      error: 'Enter a valid email address (e.g. member@example.com).',
    }
  }
  return { ok: true, normalized: trimmed }
}

/**
 * Safe digits-only WhatsApp formatter (handles Chrome's leading `0` on Indian numbers).
 */
export function toWhatsAppDigits(phone: string): string {
  const validated = validateBookingPhone(phone)
  if (validated.ok) return validated.whatsappDigits
  const digits = (phone || '').replace(/\D/g, '')
  if (digits.length === 11 && /^0[6-9]\d{9}$/.test(digits)) return `91${digits.slice(1)}`
  if (digits.length === 10) return `91${digits}`
  return digits
}
