import { z } from 'zod';
import { parseMoneyInput } from '../../lib/money';

export const PROJECT_STATUSES = ['planning', 'active', 'on_hold', 'completed', 'archived'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const STATUS_LABEL: Record<ProjectStatus, string> = {
  planning: 'Planning',
  active: 'Active',
  on_hold: 'On hold',
  completed: 'Completed',
  archived: 'Archived',
};

export const STATUS_TONE = {
  planning: 'slate',
  active: 'green',
  on_hold: 'amber',
  completed: 'slate',
  archived: 'red',
} as const satisfies Record<ProjectStatus, 'slate' | 'green' | 'amber' | 'red'>;

export function statusLabel(s: string) {
  return STATUS_LABEL[s as ProjectStatus] ?? s;
}
export function statusTone(s: string) {
  return STATUS_TONE[s as ProjectStatus] ?? 'slate';
}

const blankToNull = z
  .string()
  .trim()
  .transform((v) => (v === '' ? null : v));

export const projectSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter the project name').max(160),
    code: blankToNull.refine((v) => v === null || /^[A-Za-z0-9][A-Za-z0-9_/-]{0,29}$/.test(v), 'Letters, numbers, - / _ only (max 30)'),
    site_address: blankToNull.refine((v) => v === null || v.length <= 500, 'Too long'),
    description: blankToNull.refine((v) => v === null || v.length <= 2000, 'Too long'),
    start_date: blankToNull,
    end_date: blankToNull,
    status: z.enum(['planning', 'active', 'on_hold', 'completed'], 'Choose a status'),
  })
  .refine((v) => !v.start_date || !v.end_date || v.end_date >= v.start_date, {
    message: 'End date must be on or after the start date',
    path: ['end_date'],
  });

/** Optional budget field: blank means "no budget set". */
export function parseOptionalBudget(raw: string): { ok: true; value: string | null } | { ok: false; error: string } {
  if (raw.trim() === '') return { ok: true, value: null };
  return parseMoneyInput(raw);
}

export function formField(form: FormData, key: string) {
  const v = form.get(key);
  return typeof v === 'string' ? v : '';
}
