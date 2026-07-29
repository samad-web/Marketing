/**
 * Read the `details` payload off an AuditEvent.
 *
 * `details` is a Prisma `Json?` column, so the driver hands back an already
 * parsed value — running it through JSON.parse stringifies it to
 * "[object Object]" first and throws. Older rows written as a JSON *string*
 * still exist, so accept both shapes.
 */
export function auditDetails<T = Record<string, any>>(details: unknown): T {
  if (details == null) return {} as T;
  if (typeof details === 'string') {
    try {
      return JSON.parse(details) as T;
    } catch {
      return {} as T;
    }
  }
  return details as T;
}
