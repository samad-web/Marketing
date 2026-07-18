import { recipientRepo } from '../repositories/index.js';
import { logger } from '../lib/logger.js';

export interface RecipientGroupValidationResult {
  valid: boolean;
  recipientCount: number;
  error?: string;
}

/**
 * Validate that a recipient group exists and has active recipients.
 * Returns error if group is specified but has no recipients.
 */
export async function validateRecipientGroup(
  clientId: string,
  groupTag: string | null | undefined,
): Promise<RecipientGroupValidationResult> {
  try {
    // If no group specified, use all active recipients
    if (!groupTag) {
      const recipients = await recipientRepo.listByClient(clientId);
      const active = recipients.filter(r => r.active && r.valid);
      return {
        valid: active.length > 0,
        recipientCount: active.length,
        error: active.length === 0 ? 'No active recipients found' : undefined,
      };
    }

    // Validate specific group
    const recipients = await recipientRepo.listByClient(clientId);
    const inGroup = recipients.filter(
      r => r.groupTag === groupTag && r.active && r.valid
    );

    if (inGroup.length === 0) {
      return {
        valid: false,
        recipientCount: 0,
        error: `No active recipients found with group tag "${groupTag}"`,
      };
    }

    return {
      valid: true,
      recipientCount: inGroup.length,
    };
  } catch (err) {
    logger.error('Recipient group validation failed', {
      clientId,
      groupTag,
      err: String(err),
    });
    return {
      valid: false,
      recipientCount: 0,
      error: 'Failed to validate recipient group',
    };
  }
}
