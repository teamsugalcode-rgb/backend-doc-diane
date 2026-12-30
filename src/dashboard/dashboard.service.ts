import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { clinicToday, toDay } from '../common/dates';

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) {}

  async summary() {
    const today = clinicToday();
    const [patients, medicines, prescriptionsToday, prescriptionsThisMonth, recent] = await Promise.all([
      this.prisma.patient.count(),
      this.prisma.medicine.count(),
      this.prisma.prescription.count({ where: { date: toDay(today) } }),
      this.prisma.prescription.count({ where: { date: { gte: toDay(`${today.slice(0, 7)}-01`), lte: toDay(today) } } }),
      this.prisma.prescription.findMany({
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        take: 8,
        select: { id: true, patientName: true, date: true, nextCheckup: true, _count: { select: { items: true } } },
      }),
    ]);
    return {
      patients,
      medicines,
      prescriptionsToday,
      prescriptionsThisMonth,
      recent: recent.map(({ _count, ...rx }) => ({ ...rx, itemCount: _count.items })),
    };
  }
}
