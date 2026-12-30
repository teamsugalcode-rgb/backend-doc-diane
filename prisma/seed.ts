import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { readFileSync } from 'fs';
import { join } from 'path';

const prisma = new PrismaClient();

const PERMISSIONS: Record<string, string> = {
  'dashboard.view': 'View the dashboard',
  'patients.manage': 'Add, edit and delete patients',
  'prescriptions.view': 'View and print prescriptions',
  'prescriptions.manage': 'Write and edit prescriptions',
  'medicines.manage': 'Manage the medicine list',
  'users.manage': 'Manage user accounts',
  'roles.manage': 'Manage roles and permissions',
  'settings.manage': 'Change clinic and prescription header settings',
  'audit_logs.view': 'View the audit log',
};

const ROLES: Record<string, { description: string; permissions: string[] | 'ALL' }> = {
  ADMIN: { description: 'Full system access', permissions: 'ALL' },
  DOCTOR: {
    description: 'Patients, prescriptions, medicines and clinic settings',
    permissions: [
      'dashboard.view',
      'patients.manage',
      'prescriptions.view',
      'prescriptions.manage',
      'medicines.manage',
      'settings.manage',
    ],
  },
  SECRETARY: {
    description: 'Registers patients and prints prescriptions',
    permissions: ['dashboard.view', 'patients.manage', 'prescriptions.view'],
  },
};

type MedicineSeed = {
  itemCode: string;
  itemDesc: string;
  itemAbbrev: string | null;
  brand: string | null;
  generic: string | null;
  unit: string | null;
  bigUnit: string | null;
};

async function main() {
  const permissionIds: Record<string, string> = {};
  for (const [code, description] of Object.entries(PERMISSIONS)) {
    const p = await prisma.permission.upsert({ where: { code }, update: { description }, create: { code, description } });
    permissionIds[code] = p.id;
  }

  for (const [name, def] of Object.entries(ROLES)) {
    const codes = def.permissions === 'ALL' ? Object.keys(PERMISSIONS) : def.permissions;
    const existing = await prisma.role.findUnique({ where: { name } });
    if (!existing) {
      await prisma.role.create({
        data: {
          name,
          description: def.description,
          rolePermissions: { create: codes.map((c) => ({ permissionId: permissionIds[c] })) },
        },
      });
    } else if (name === 'ADMIN') {
      // ADMIN always has everything. Other roles keep the changes made on the Roles screen.
      await prisma.rolePermission.createMany({
        data: codes.map((c) => ({ roleId: existing.id, permissionId: permissionIds[c] })),
        skipDuplicates: true,
      });
    }
  }

  const adminRole = await prisma.role.findUniqueOrThrow({ where: { name: 'ADMIN' } });
  if ((await prisma.userRole.count({ where: { roleId: adminRole.id } })) === 0) {
    const email = process.env.SEED_ADMIN_EMAIL || 'admin@docdiane.local';
    const password = process.env.SEED_ADMIN_PASSWORD;
    if (!password || password.length < 8) {
      throw new Error('Set SEED_ADMIN_PASSWORD (8+ characters) in .env before seeding: it becomes the first admin login.');
    }
    await prisma.user.create({
      data: {
        username: 'admin',
        email,
        fullName: 'System Administrator',
        passwordHash: await bcrypt.hash(password, 10),
        userRoles: { create: { roleId: adminRole.id } },
      },
    });
    console.log(`Admin created: username "admin" (${email}), password from SEED_ADMIN_PASSWORD`);
  }

  // Medicine list exported from the desktop app. Only fills an empty table, so
  // medicines deleted or edited in the web app are never brought back.
  if ((await prisma.medicine.count()) === 0) {
    const file = join(__dirname, 'data', 'medicines.json');
    const medicines: MedicineSeed[] = JSON.parse(readFileSync(file, 'utf8'));
    const { count } = await prisma.medicine.createMany({ data: medicines, skipDuplicates: true });
    console.log(`Medicines loaded: ${count}`);
  }

  console.log('Seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
