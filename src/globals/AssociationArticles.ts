import type { GlobalConfig } from 'payload'
import { isSuperAdmin } from '../access/roles'

export const ARTICLE_SECTION_OPTIONS = [
  { label: 'Definitions', value: 'definitions' },
  { label: 'Membership', value: 'membership' },
  { label: 'General Meetings of the All-India Body', value: 'general_meetings' },
  { label: 'The Governing Body', value: 'governing_body' },
  { label: 'Meetings of the Governing Body', value: 'governing_body_meetings' },
  { label: 'Powers of the Governing Body', value: 'governing_body_powers' },
  { label: 'State Council (Deleted AGM 1985)', value: 'state_council' },
  { label: 'Branches', value: 'branches' },
  { label: 'Powers of Branch Committee', value: 'branch_committee_powers' },
  { label: 'Miscellaneous Provisions', value: 'miscellaneous' },
] as const

export const GLOSSARY_CATEGORY_OPTIONS = [
  { label: 'Statutory Definition (Art. 1)', value: 'statutory_definition' },
  { label: 'Membership Tier', value: 'membership_tier' },
  { label: 'Governance & Elections', value: 'governance_elections' },
  { label: 'Finance & Funds', value: 'finance_funds' },
] as const

export const FAQ_CATEGORY_OPTIONS = [
  { label: 'Membership & Eligibility', value: 'membership' },
  { label: 'Subscriptions & Life Membership', value: 'subscriptions' },
  { label: 'Branch AGM & Elections', value: 'branch_agm_elections' },
  { label: 'Branch Committee & Office Bearers', value: 'branch_committee' },
  { label: 'Proxies & Voting', value: 'proxies_voting' },
  { label: 'Head Office & Finance', value: 'head_office_finance' },
] as const

export const AssociationArticles: GlobalConfig = {
  slug: 'association-articles',
  label: 'Memorandum & Articles',
  versions: false,
  access: {
    read: () => true,
    update: isSuperAdmin,
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Cover & Document Info',
          fields: [
            {
              name: 'organizationName',
              type: 'text',
              required: true,
              defaultValue: 'THE ALL-INDIA ANGLO-INDIAN ASSOCIATION',
            },
            {
              name: 'documentTitle',
              type: 'text',
              required: true,
              defaultValue: 'Amended Memorandum and Articles of Association',
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'registrationAct',
                  type: 'text',
                  defaultValue: 'Registered under the Societies Registration Act XXI of 1860',
                  admin: { width: '50%' },
                },
                {
                  name: 'registrationNumber',
                  type: 'text',
                  defaultValue: 'Registration No: S-888 - Year 1955-56',
                  admin: { width: '25%' },
                },
                {
                  name: 'editionLabel',
                  type: 'text',
                  defaultValue: 'REPRINTED February 2019',
                  admin: { width: '25%' },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'registeredOffice',
                  type: 'textarea',
                  defaultValue: 'N-74, Bombay Life Building, Connaught Circus, New Delhi-110001',
                  admin: { width: '50%' },
                },
                {
                  name: 'adminOffice',
                  type: 'textarea',
                  defaultValue: '2/1 Turf Road, 2nd floor, Kolkata 700025',
                  admin: { width: '50%' },
                },
              ],
            },
            {
              name: 'officialPdf',
              type: 'upload',
              relationTo: 'media',
              label: 'Official PDF Document (Optional)',
              admin: {
                description:
                  'Optional scanned or reprinted PDF stored in R2 for direct download on /articles.',
              },
            },
            {
              name: 'quickFacts',
              type: 'array',
              label: 'At-a-Glance Governance Quick Facts',
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'label', type: 'text', required: true, admin: { width: '35%' } },
                    { name: 'value', type: 'text', required: true, admin: { width: '40%' } },
                    {
                      name: 'articleRef',
                      type: 'text',
                      label: 'Article Ref (e.g. 96)',
                      admin: { width: '25%' },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Memorandum (Clauses 1–5)',
          fields: [
            {
              name: 'memorandumClauses',
              type: 'array',
              dbName: 'aa_memo_clauses',
              label: 'Memorandum of Association Clauses',
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'clauseNumber',
                      type: 'text',
                      required: true,
                      admin: { width: '20%' },
                    },
                    {
                      name: 'title',
                      type: 'text',
                      required: true,
                      admin: { width: '80%' },
                    },
                  ],
                },
                {
                  name: 'content',
                  type: 'richText',
                  required: true,
                },
              ],
            },
          ],
        },
        {
          label: 'Articles (1–119)',
          fields: [
            {
              name: 'articles',
              type: 'array',
              label: 'Articles of Association',
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'articleNumber',
                      type: 'text',
                      required: true,
                      admin: { width: '18%' },
                    },
                    {
                      name: 'title',
                      type: 'text',
                      required: true,
                      admin: { width: '47%' },
                    },
                    {
                      name: 'section',
                      type: 'select',
                      required: true,
                      options: [...ARTICLE_SECTION_OPTIONS],
                      admin: { width: '35%' },
                    },
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'summary',
                      type: 'text',
                      label: 'Plain-English Summary (Optional)',
                      admin: { width: '80%' },
                    },
                    {
                      name: 'isRepealed',
                      type: 'checkbox',
                      label: 'Deleted / Repealed',
                      defaultValue: false,
                      admin: { width: '20%', style: { alignSelf: 'flex-end' } },
                    },
                  ],
                },
                {
                  name: 'content',
                  type: 'richText',
                  required: true,
                },
                {
                  name: 'structuredTable',
                  type: 'group',
                  label: 'Structured Schedule / Table (Optional)',
                  fields: [
                    {
                      name: 'caption',
                      type: 'text',
                    },
                    {
                      name: 'headers',
                      type: 'array',
                      dbName: 'aa_tbl_headers',
                      fields: [{ name: 'label', type: 'text', required: true }],
                    },
                    {
                      name: 'rows',
                      type: 'array',
                      dbName: 'aa_tbl_rows',
                      fields: [
                        {
                          name: 'cells',
                          type: 'array',
                          dbName: 'aa_tbl_cells',
                          fields: [{ name: 'value', type: 'text', required: true }],
                        },
                      ],
                    },
                  ],
                },
                {
                  name: 'relatedAppendices',
                  type: 'select',
                  dbName: 'aa_rel_app',
                  enumName: 'enum_aa_rel_app',
                  hasMany: true,
                  options: [
                    { label: 'Appendix I', value: 'I' },
                    { label: 'Appendix II', value: 'II' },
                    { label: 'Appendix III', value: 'III' },
                    { label: 'Appendix IV', value: 'IV' },
                    { label: 'Appendix V', value: 'V' },
                    { label: 'Appendix VI', value: 'VI' },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Appendices (I–VI)',
          fields: [
            {
              name: 'appendices',
              type: 'array',
              label: 'Official Forms & Schedules',
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'appendixNumber',
                      type: 'text',
                      required: true,
                      admin: { width: '22%' },
                    },
                    {
                      name: 'title',
                      type: 'text',
                      required: true,
                      admin: { width: '53%' },
                    },
                    {
                      name: 'articleRef',
                      type: 'text',
                      label: 'Article Ref',
                      admin: { width: '25%' },
                    },
                  ],
                },
                {
                  name: 'content',
                  type: 'richText',
                  required: true,
                },
                {
                  name: 'attachment',
                  type: 'upload',
                  relationTo: 'media',
                  label: 'Downloadable Form / Attachment (Optional)',
                },
              ],
            },
          ],
        },
        {
          label: 'Glossary',
          fields: [
            {
              name: 'glossary',
              type: 'array',
              label: 'Statutory & Operational Terms',
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'term',
                      type: 'text',
                      required: true,
                      admin: { width: '45%' },
                    },
                    {
                      name: 'category',
                      type: 'select',
                      required: true,
                      defaultValue: 'statutory_definition',
                      options: [...GLOSSARY_CATEGORY_OPTIONS],
                      admin: { width: '35%' },
                    },
                    {
                      name: 'articleRef',
                      type: 'text',
                      label: 'Article Ref',
                      admin: { width: '20%' },
                    },
                  ],
                },
                {
                  name: 'definition',
                  type: 'textarea',
                  required: true,
                },
              ],
            },
          ],
        },
        {
          label: 'FAQs',
          fields: [
            {
              name: 'faqs',
              type: 'array',
              label: 'Frequently Asked Questions',
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'question',
                      type: 'text',
                      required: true,
                      admin: { width: '65%' },
                    },
                    {
                      name: 'category',
                      type: 'select',
                      required: true,
                      defaultValue: 'membership',
                      options: [...FAQ_CATEGORY_OPTIONS],
                      admin: { width: '35%' },
                    },
                  ],
                },
                {
                  name: 'answer',
                  type: 'richText',
                  required: true,
                },
                {
                  name: 'articleRefs',
                  type: 'text',
                  label: 'Cited Articles (comma-separated, e.g. 96, 99, 101)',
                },
              ],
            },
          ],
        },
      ],
    },
  ],
}
