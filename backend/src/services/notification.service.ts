import { prisma } from '../lib/prisma.js';
import type { NotificationPreference } from '@prisma/client';
import { logger } from '../lib/logger.js';

export interface NotificationOptions {
  email?: boolean;
  slack?: boolean;
  inApp?: boolean;
}

// Get or create notification preferences
export async function getOrCreatePreferences(clientId: string): Promise<NotificationPreference> {
  return prisma.notificationPreference.upsert({
    where: { clientId },
    create: {
      clientId,
      emailOnApprovalNeeded: true,
      emailOnApprovalDecision: true,
      emailOnContentPublished: true,
      emailOnGenerationComplete: true,
    },
    update: {},
  });
}

// Update notification preferences
export async function updatePreferences(clientId: string, data: Partial<NotificationPreference>): Promise<NotificationPreference> {
  return prisma.notificationPreference.update({
    where: { clientId },
    data: { ...data, updatedAt: new Date() },
  });
}

// Notification senders (implementations would integrate with actual services)
export async function notifyApprovalNeeded(clientId: string, approvalId: string, posterName: string): Promise<void> {
  const prefs = await getOrCreatePreferences(clientId);

  if (prefs.emailOnApprovalNeeded) {
    await sendEmailNotification(clientId, {
      subject: `Approval Needed: ${posterName}`,
      template: 'approval-needed',
      data: { approvalId, posterName },
    });
  }

  if (prefs.notifyViaSlack && prefs.slackWebhook) {
    await sendSlackNotification(prefs.slackWebhook, {
      text: `📋 Approval needed for: ${posterName}`,
      url: `/approvals/${approvalId}`,
    });
  }

  logger.info('Approval notification sent', { clientId, approvalId });
}

export async function notifyApprovalDecision(clientId: string, approvalId: string, posterName: string, approved: boolean): Promise<void> {
  const prefs = await getOrCreatePreferences(clientId);

  if (prefs.emailOnApprovalDecision) {
    await sendEmailNotification(clientId, {
      subject: `${approved ? 'Approved' : 'Rejected'}: ${posterName}`,
      template: approved ? 'approval-accepted' : 'approval-rejected',
      data: { approvalId, posterName },
    });
  }

  if (prefs.notifyViaSlack && prefs.slackWebhook) {
    const icon = approved ? '✅' : '❌';
    await sendSlackNotification(prefs.slackWebhook, {
      text: `${icon} ${approved ? 'Approved' : 'Rejected'}: ${posterName}`,
      url: `/posters/${approvalId}`,
    });
  }

  logger.info('Approval decision notification sent', { clientId, approvalId, approved });
}

export async function notifyContentPublished(clientId: string, posterName: string): Promise<void> {
  const prefs = await getOrCreatePreferences(clientId);

  if (prefs.emailOnContentPublished) {
    await sendEmailNotification(clientId, {
      subject: `Published: ${posterName}`,
      template: 'content-published',
      data: { posterName },
    });
  }

  if (prefs.notifyViaSlack && prefs.slackWebhook) {
    await sendSlackNotification(prefs.slackWebhook, {
      text: `🚀 Published: ${posterName}`,
    });
  }

  logger.info('Content published notification sent', { clientId });
}

export async function notifyGenerationComplete(clientId: string, jobTitle: string, successCount: number, failureCount: number): Promise<void> {
  const prefs = await getOrCreatePreferences(clientId);

  if (prefs.emailOnGenerationComplete) {
    await sendEmailNotification(clientId, {
      subject: `Generation Complete: ${jobTitle}`,
      template: 'generation-complete',
      data: { jobTitle, successCount, failureCount },
    });
  }

  if (prefs.notifyViaSlack && prefs.slackWebhook) {
    const status = failureCount === 0 ? '✅' : '⚠️';
    await sendSlackNotification(prefs.slackWebhook, {
      text: `${status} ${jobTitle}\n✅ ${successCount} succeeded\n❌ ${failureCount} failed`,
    });
  }

  logger.info('Generation complete notification sent', { clientId, jobTitle });
}

// Internal notification delivery (stub implementations)
async function sendEmailNotification(clientId: string, options: any): Promise<void> {
  // TODO: Integrate with email service (SendGrid, AWS SES, etc.)
  logger.debug('Email notification queued', { clientId, subject: options.subject });
}

async function sendSlackNotification(webhookUrl: string, options: any): Promise<void> {
  // TODO: Integrate with Slack API
  logger.debug('Slack notification queued', { webhook: webhookUrl, text: options.text });
}

// Digest mode helpers
export async function shouldSendDigest(clientId: string): Promise<boolean> {
  const prefs = await getOrCreatePreferences(clientId);
  return prefs.digestFrequency === 'daily' || prefs.digestFrequency === 'weekly';
}

export async function getDigestFrequency(clientId: string): Promise<string> {
  const prefs = await getOrCreatePreferences(clientId);
  return prefs.digestFrequency;
}
