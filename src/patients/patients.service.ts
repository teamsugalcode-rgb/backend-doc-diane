import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { Pagination, toPaginated } from '../common/pagination';
import { clinicToday, toDay } from '../common/dates';
import { searchWords } from '../common/search';
import { CreatePatientDto, UpdatePatientDto } from './dto/patient.dto';

@Injectable()
export class PatientsService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditLogService,
  ) {}

  async findAll(search: string | undefined, pg: Pagination) {
    const where: Prisma.PatientWhereInput = {
      AND: searchWords(search).map((word) => {
        const contains = { contains: word, mode: 'insensitive' as const };
        return { OR: [{ lastName: contains }, { firstName: contains }, { middleName: contains }] };
      }),
    };
    const [data, total] = await Promise.all([
      this.prisma.patient.findMany({
        where,
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
        skip: pg.skip,
        take: pg.take,
      }),
      this.prisma.patient.count({ where }),
    ]);
    return toPaginated(data, total, pg);
  }

  async findOne(id: string) {
    const patient = await this.prisma.patient.findUnique({ where: { id } });
    if (!patient) throw new NotFoundException('Patient not found');
    return patient;
  }

  private birthdate(value?: string | null) {
    if (!value) return value as null | undefined;
    const day = value.slice(0, 10);
    if (day > clinicToday()) throw new BadRequestException('Birthdate cannot be in the future');
    return toDay(day);
  }

  async create(dto: CreatePatientDto, userId: string) {
    const patient = await this.prisma.patient.create({ data: { ...dto, birthdate: this.birthdate(dto.birthdate) } });
    await this.audit.log(userId, 'CREATE', 'Patient', patient.id, { name: `${patient.lastName}, ${patient.firstName}` });
    return patient;
  }

  async update(id: string, dto: UpdatePatientDto, userId: string) {
    await this.findOne(id);
    const patient = await this.prisma.patient.update({
      where: { id },
      data: { ...dto, birthdate: this.birthdate(dto.birthdate) },
    });
    await this.audit.log(userId, 'UPDATE', 'Patient', id, { name: `${patient.lastName}, ${patient.firstName}` });
    return patient;
  }

  /** Prescriptions stay on file (they carry their own copy of the patient's details). */
  async remove(id: string, userId: string) {
    const patient = await this.findOne(id);
    await this.prisma.patient.delete({ where: { id } });
    await this.audit.log(userId, 'DELETE', 'Patient', id, { name: `${patient.lastName}, ${patient.firstName}` });
    return { success: true };
  }
}
