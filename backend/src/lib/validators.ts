import { z } from 'zod';

export function sanitizeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function truncate(input: string, maxLength: number): string {
  if (input.length > maxLength) {
    console.warn(`Truncating string from ${input.length} to ${maxLength}`);
    return input.slice(0, maxLength);
  }
  return input;
}

export function safeString(input: string | undefined, maxLength: number = 500): string {
  if (!input) return '';
  const trimmed = input.trim();
  const truncated = truncate(trimmed, maxLength);
  const sanitized = sanitizeHtml(truncated);
  return sanitized;
}

export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email) && email.length <= 255;
}

export function validatePhone(phone: string): boolean {
  const phoneRegex = /^[\d+\-\s()]{5,20}$/;
  return phoneRegex.test(phone);
}

export function validateHexColor(color: string): boolean {
  const hexRegex = /^#?([a-fA-F0-9]{6}|[a-fA-F0-9]{3})$/;
  return hexRegex.test(color);
}

export const SheetRowSchema = z.object({
  headline: z.string()
    .min(1, 'Headline is required')
    .max(200, 'Headline too long (max 200 chars)')
    .transform(v => safeString(v, 200)),

  description: z.string()
    .max(1000, 'Description too long (max 1000 chars)')
    .optional()
    .transform(v => v ? safeString(v, 1000) : ''),

  caption: z.string()
    .max(500, 'Caption too long (max 500 chars)')
    .optional()
    .transform(v => v ? safeString(v, 500) : ''),

  email: z.string()
    .email('Invalid email')
    .max(255)
    .optional()
    .transform(v => v ? safeString(v, 255) : undefined),

  phone: z.string()
    .refine(validatePhone, 'Invalid phone number')
    .optional(),

  recipient_group: z.string()
    .max(100)
    .optional()
    .transform(v => v ? safeString(v, 100) : undefined),

  date: z.string()
    .datetime()
    .optional(),
});

export type SheetRow = z.infer<typeof SheetRowSchema>;

export function validateSheetRow(row: Record<string, string>): SheetRow {
  try {
    return SheetRowSchema.parse(row);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const messages = error.issues
        .map(issue => `${issue.path.join('.')}: ${issue.message}`)
        .join('; ');
      throw new Error(`Sheet row validation failed: ${messages}`);
    }
    throw error;
  }
}
