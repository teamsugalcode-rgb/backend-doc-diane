import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { Pagination, toPaginated } from '../common/pagination';
import { searchWords } from '../common/search';
import { CreateMedicineDto, UpdateMedicineDto } from './dto/medicine.dto';

const duplicateCode = (err: any): never => {
  if (err?.code === 'P2002') throw new ConflictException('Item code is already in use');
  throw err;
};

@Injectable()
export class MedicinesService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditLogService,
  ) {}

  async findAll(search: string | undefined, pg: Pagination) {
    const where: Prisma.MedicineWhereInput = {
      AND: searchWords(search).map((word) => {
        const contains = { contains: word, mode: 'insensitive' as const };
        return { OR: [{ itemDesc: contains }, { brand: contains }, { generic: contains }, { itemCode: contains }] };
      }),
    };
    const [data, total] = await Promise.all([
      this.prisma.medicine.findMany({
        where,
        orderBy: [{ itemDesc: 'asc' }, { id: 'asc' }],
        skip: pg.skip,
        take: pg.take,
      }),
      this.prisma.medicine.count({ where }),
    ]);
    return toPaginated(data, total, pg);
  }

  /** Every unit in use, for the Sig unit dropdown. */
  async units() {
    const [units, bigUnits] = await Promise.all([
      this.prisma.medicine.findMany({ distinct: ['unit'], select: { unit: true } }),
      this.prisma.medicine.findMany({ distinct: ['bigUnit'], select: { bigUnit: true } }),
    ]);
    const all = [...units.map((u) => u.unit), ...bigUnits.map((u) => u.bigUnit)];
    return [...new Set(all.filter((u): u is string => !!u && u !== 'None'))].sort((a, b) => a.localeCompare(b));
  }

  async findOne(id: string) {
    const medicine = await this.prisma.medicine.findUnique({ where: { id } });
    if (!medicine) throw new NotFoundException('Medicine not found');
    return medicine;
  }

  async create(dto: CreateMedicineDto, userId: string) {
    const medicine = await this.prisma.medicine.create({ data: dto }).catch(duplicateCode);
    await this.audit.log(userId, 'CREATE', 'Medicine', medicine.id, { item: medicine.itemDesc });
    return medicine;
  }

  async update(id: string, dto: UpdateMedicineDto, userId: string) {
    await this.findOne(id);
    const medicine = await this.prisma.medicine.update({ where: { id }, data: dto }).catch(duplicateCode);
    await this.audit.log(userId, 'UPDATE', 'Medicine', id, { item: medicine.itemDesc });
    return medicine;
  }

  async remove(id: string, userId: string) {
    const medicine = await this.findOne(id);
    await this.prisma.medicine.delete({ where: { id } });
    await this.audit.log(userId, 'DELETE', 'Medicine', id, { item: medicine.itemDesc });
    return { success: true };
  }
}
