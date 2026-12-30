import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { Pagination, toPaginated } from '../common/pagination';
import { toDay } from '../common/dates';
import { searchWords } from '../common/search';
import { SavePrescriptionDto } from './dto/prescription.dto';

const DETAIL = {
  items: { orderBy: { sortOrder: 'asc' as const } },
  createdBy: { select: { id: true, fullName: true } },
};

export type PrescriptionFilter = { search?: string; patientId?: string; from?: string; to?: string };

@Injectable()
export class PrescriptionsService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditLogService,
  ) {}

  async findAll({ search, patientId, from, to }: PrescriptionFilter, pg: Pagination) {
    const where: Prisma.PrescriptionWhereInput = {
      patientId: patientId || undefined,
      date: from || to ? { gte: from ? toDay(from) : undefined, lte: to ? toDay(to) : undefined } : undefined,
      AND: searchWords(search).map((word) => ({ patientName: { contains: word, mode: 'insensitive' as const } })),
    };
    const [data, total] = await Promise.all([
      this.prisma.prescription.findMany({
        where,
        include: { items: { orderBy: { sortOrder: 'asc' }, select: { id: true, description: true } } },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
        skip: pg.skip,
        take: pg.take,
      }),
      this.prisma.prescription.count({ where }),
    ]);
    return toPaginated(data, total, pg);
  }

  async findOne(id: string) {
    const prescription = await this.prisma.prescription.findUnique({ where: { id }, include: DETAIL });
    if (!prescription) throw new NotFoundException('Prescription not found');
    return prescription;
  }

  private async toData({ items, date, ...rest }: SavePrescriptionDto) {
    if (rest.patientId && !(await this.prisma.patient.count({ where: { id: rest.patientId } }))) {
      throw new BadRequestException('This patient record no longer exists. Pick the patient again.');
    }
    return {
      header: { ...rest, date: toDay(date) },
      items: items.map((item, sortOrder) => ({ ...item, sortOrder })),
    };
  }

  async create(dto: SavePrescriptionDto, userId: string) {
    const { header, items } = await this.toData(dto);
    const saved = await this.prisma.prescription.create({
      data: { ...header, createdById: userId, items: { create: items } },
      include: DETAIL,
    });
    await this.audit.log(userId, 'CREATE', 'Prescription', saved.id, { patient: saved.patientName });
    return saved;
  }

  async update(id: string, dto: SavePrescriptionDto, userId: string) {
    const before = await this.findOne(id);
    const { header, items } = await this.toData(dto);
    const saved = await this.prisma.prescription.update({
      where: { id },
      data: { ...header, items: { deleteMany: {}, create: items } },
      include: DETAIL,
    });
    // Keep what was replaced: this is a medical record.
    await this.audit.log(userId, 'UPDATE', 'Prescription', id, {
      patient: saved.patientName,
      previous: {
        patientName: before.patientName,
        date: before.date.toISOString().slice(0, 10),
        nextCheckup: before.nextCheckup,
        items: before.items.map(({ id: _id, prescriptionId, sortOrder, ...item }) => item),
      },
    });
    return saved;
  }
}
