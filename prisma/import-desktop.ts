/**
 * Imports patients and prescriptions exported by scripts/export-desktop-data.ps1.
 * Safe to run again: rows already imported (matched on legacyId) are skipped.
 */
import { PrismaClient } from '@prisma/client';
import { readFileSync } from 'fs';
import { join } from 'path';

const prisma = new PrismaClient();
const dir = process.argv[2] || join(__dirname, 'data', 'private');
const read = (name: string): any[] => JSON.parse(readFileSync(join(dir, name), 'utf8'));
const day = (d: string | null) => (d ? new Date(`${d}T00:00:00Z`) : null);
const nameKey = (last: string, first: string) => `${last}, ${first}`.toLowerCase();

async function main() {
  const patients = read('patients.json');
  const prescriptions = read('prescriptions.json');
  const medications = read('medications.json');

  const added = await prisma.patient.createMany({
    data: patients.map((p) => ({
      legacyId: p.id,
      lastName: p.lastname ?? '',
      firstName: p.firstname ?? '',
      middleName: p.middlename,
      birthdate: day(p.birthdate),
      gender: p.gender?.toUpperCase() ?? null,
      address: p.address,
      contactNumber: p.contactnumber,
    })),
    skipDuplicates: true,
  });

  const imported = await prisma.patient.findMany({ where: { legacyId: { not: null } } });
  const byLegacyId = new Map(imported.map((p) => [String(p.legacyId), p.id]));
  // A name shared by two patients is left out: guessing would mix up their records.
  const byName = new Map<string, string | null>();
  for (const p of imported) {
    const key = nameKey(p.lastName, p.firstName);
    byName.set(key, byName.has(key) ? null : p.id);
  }

  const done = new Set(
    (await prisma.prescription.findMany({ where: { legacyId: { not: null } }, select: { legacyId: true } })).map((r) => r.legacyId),
  );

  /** The desktop app stored these as free text; stop rather than guess at a dose. */
  const sigNumber = (value: unknown, medicationId: number, field: string) => {
    if (value === null || value === undefined) return 0;
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0) throw new Error(`Medication ${medicationId}: ${field} is not a number ("${value}")`);
    return n;
  };

  let created = 0;
  let unlinked = 0;
  for (const rx of prescriptions) {
    if (done.has(rx.id)) continue;
    const patientId =
      byLegacyId.get(String(rx.patientcode)) ?? byName.get(String(rx.fullname ?? '').toLowerCase()) ?? null;
    if (!patientId) unlinked++;
    if (!rx.date) throw new Error(`Prescription ${rx.id} has no date`);
    await prisma.prescription.create({
      data: {
        legacyId: rx.id,
        patientId,
        patientName: rx.fullname ?? '',
        address: rx.address,
        gender: rx.gender?.toUpperCase() ?? null,
        age: rx.age,
        date: day(rx.date)!,
        nextCheckup: rx.nextcheckup,
        items: {
          create: medications
            .filter((m) => m.presid === rx.id)
            .map((m, i) => ({
              sortOrder: i,
              itemCode: m.itemcode,
              description: m.description ?? '',
              generic: m.generic,
              unit: m.unit,
              bigUnit: m.bigunit,
              quantity: m.quantity ?? 0,
              sigQty: sigNumber(m.sigqty, m.id, 'SigQty'),
              sigUnit: m.sigunit,
              sigTimes: sigNumber(m.sigtimes, m.id, 'SigTimes'),
              sigFrequency: m.sigdaily,
              sigDuration: sigNumber(m.sigtimes2, m.id, 'SigTimes2'),
              sigDurationUnit: m.sigweeks,
              sigIndication: m.sigindication,
              sigTimeOfDay: m.timeperday,
            })),
        },
      },
    });
    created++;
  }

  console.log(`Patients added: ${added.count} of ${patients.length}`);
  console.log(`Prescriptions added: ${created} of ${prescriptions.length} (${unlinked} not linked to a patient record)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
