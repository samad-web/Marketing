import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/lib/auth.js';
import { env } from '../src/config/env.js';
import { PresetService } from '../src/services/ai/preset.service.js';
import type { SafeZone, TemplateLayer } from '@poster/shared';

const prisma = new PrismaClient();

const FORMATS = [
  { name: 'Instagram Post', platform: 'Instagram', width: 1080, height: 1080, slug: 'instagram-square', isDefault: true },
  { name: 'Instagram Portrait', platform: 'Instagram', width: 1080, height: 1350, slug: 'instagram-portrait', isDefault: true },
  { name: 'Instagram Story', platform: 'Instagram', width: 1080, height: 1920, slug: 'instagram-story', isDefault: true },
  { name: 'LinkedIn Post', platform: 'LinkedIn', width: 1200, height: 627, slug: 'linkedin-post', isDefault: true },
  { name: 'LinkedIn Portrait', platform: 'LinkedIn', width: 1200, height: 1500, slug: 'linkedin-portrait', isDefault: false },
  { name: 'Facebook Post', platform: 'Facebook', width: 1200, height: 630, slug: 'facebook-post', isDefault: false },
  { name: 'Facebook Story', platform: 'Facebook', width: 1080, height: 1920, slug: 'facebook-story', isDefault: false },
  { name: 'Twitter / X Post', platform: 'Twitter', width: 1600, height: 900, slug: 'twitter-post', isDefault: false },
  { name: 'YouTube Thumbnail', platform: 'YouTube', width: 1280, height: 720, slug: 'youtube-thumbnail', isDefault: false },
  { name: 'WhatsApp Status', platform: 'WhatsApp', width: 1080, height: 1920, slug: 'whatsapp-status', isDefault: true },
  { name: 'Pinterest Pin', platform: 'Pinterest', width: 1000, height: 1500, slug: 'pinterest-pin', isDefault: false },
];

const SAFE_ZONE: SafeZone = { top: 7, right: 7, bottom: 7, left: 7 };

const LAYERS: TemplateLayer[] = [
  { type: 'image', anchor: 'top-left', xPct: 7, yPct: 7, wPct: 22, hPct: 8, color: '#ffffff', source: 'logo', font: 'Bricolage Grotesque', size: 34 },
  { type: 'text', anchor: 'top-right', xPct: 76, yPct: 6, wPct: 17, hPct: 9, color: '#ffffff', source: 'badge', font: 'Bricolage Grotesque', size: 44 },
  { type: 'text', anchor: 'left', xPct: 7, yPct: 54, wPct: 42, hPct: 5, color: '#ffffff', source: 'kicker', font: 'Space Mono', size: 18 },
  { type: 'text', anchor: 'left', xPct: 7, yPct: 60, wPct: 82, hPct: 19, color: '#ffffff', source: 'headline', font: 'Bricolage Grotesque', size: 92 },
  { type: 'text', anchor: 'left', xPct: 7, yPct: 81, wPct: 68, hPct: 7, color: '#ffffff', source: 'sub', font: 'Hanken Grotesk', size: 30 },
  { type: 'button', anchor: 'bottom-left', xPct: 7, yPct: 90, wPct: 30, hPct: 7, color: '#ffffff', source: 'cta', font: 'Bricolage Grotesque', size: 34 },
];

const TEMPLATE_DEFS = [
  { name: 'Bold Banner' },
  { name: 'Editorial Split' },
  { name: 'Gradient Spotlight' },
  { name: 'Minimal Mono' },
];

const FIRST = ['Aarav', 'Diya', 'Kabir', 'Mia', 'Liam', 'Sofia', 'Noah', 'Ava', 'Ishaan', 'Zoe'];
const LAST = ['Sharma', 'Patel', 'Khan', 'Reyes', 'Walker', 'Costa', 'Nguyen', 'Silva', 'Mehta', 'Brooks'];

async function main() {
  // social formats
  const formats = [];
  for (const f of FORMATS) {
    formats.push(
      await prisma.socialFormat.upsert({ where: { slug: f.slug }, create: f, update: f }),
    );
  }
  const waFormat = formats.find((f) => f.slug === 'whatsapp-status')!;
  const defaultFormatIds = formats.filter((f) => f.isDefault).map((f) => f.id);

  // clients
  const clientDefs = [
    { name: 'Nova Retail Co.', slug: 'nova-retail', timezone: 'Asia/Kolkata', phone: '+91 9876543210' },
    { name: 'Atlas Software', slug: 'atlas', timezone: 'Asia/Kolkata', phone: '+91 9876543211' },
  ];

  const createdClientIds: string[] = [];

  for (const def of clientDefs) {
    const client = await prisma.client.upsert({
      where: { slug: def.slug },
      create: { ...def, waFormatId: waFormat.id, sheetRange: 'A1:H', evolutionInstance: 'evokz_marketing', phone: def.phone },
      update: { evolutionInstance: 'evokz_marketing', phone: def.phone },
    });
    createdClientIds.push(client.id);

    // templates
    for (const t of TEMPLATE_DEFS) {
      const existing = await prisma.posterTemplate.findFirst({ where: { clientId: client.id, name: t.name } });
      if (!existing) {
        const template = await prisma.posterTemplate.create({
          data: {
            clientId: client.id,
            name: t.name,
          },
        });

        const version = await prisma.posterTemplateVersion.create({
          data: {
            templateId: template.id,
            versionNumber: 1,
            baseWidth: 1080,
            baseHeight: 1080,
            safeZoneJson: SAFE_ZONE as never,
            layersJson: LAYERS as never,
            defaultFormats: defaultFormatIds,
          },
        });

        await prisma.posterTemplate.update({
          where: { id: template.id },
          data: { currentVersionId: version.id },
        });
      }
    }

    // recipients
    const count = await prisma.recipient.count({ where: { clientId: client.id } });
    if (count === 0) {
      const data = Array.from({ length: 12 }, (_, i) => ({
        clientId: client.id,
        name: `${FIRST[i % FIRST.length]} ${LAST[(i * 7) % LAST.length]}`,
        phone: `+91 9${String(1000000 + i * 31337).slice(0, 9)}`,
        groupTag: ['VIP', 'Newsletter', 'Leads'][i % 3],
        active: i % 9 !== 0,
        valid: i % 13 !== 0,
      }));
      await prisma.recipient.createMany({ data });
    }
  }

  // admin user (after clients are created)
  await prisma.user.upsert({
    where: { email: env.admin.email.toLowerCase() },
    create: {
      email: env.admin.email.toLowerCase(),
      name: 'Aakash',
      passwordHash: hashPassword(env.admin.password),
      role: 'Admin',
      clientIds: createdClientIds,
    },
    update: { clientIds: createdClientIds },
  });

  // AI Presets (styles and compositions)
  const presetService = new PresetService();
  await presetService.seedPresets();

  // eslint-disable-next-line no-console
  console.log('Seed complete:', { formats: formats.length, clients: clientDefs.length, presets: 'seeded' });
}

main()
  .catch((e) => {
    // eslint-disable-next-line no-console
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
