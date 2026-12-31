import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** Prescription header and footer, as printed by the desktop app. Used until a value is saved in Settings. */
export const SETTING_DEFAULTS: Record<string, string> = {
  print_title: '', // blank: the doctor's name is used as the title
  doctor_name: 'DR. DIANE MAE MALINAO-AGRAVANTE',
  doctor_specialty: 'INTERNAL MEDICINE | ADULT DISEASE SPECIALIST',
  license_no: '0147567',
  ptr_no: '8663775',
  facebook_page: 'Dr. Diane Mae Malinao - Agravante',
  clinic_name: 'MAASIN MEDCITY HOSPITAL',
  clinic_details:
    'R. Kangleon St., Abgao,\nMaasin City, So. Leyte\nContact for schedule of OPD:\n0917 713 3057 / 0977 204 1783',
  affiliation: 'Maasin MedCity Hospital\n(Maasin City, Southern Leyte)',
};

/** Settings holding the address of an uploaded image. Not in SETTING_DEFAULTS, so only an upload can set them. */
export const IMAGE_KEYS = { qr: 'qr_url', logo: 'logo_url', logo2: 'logo2_url' } as const;

@Injectable()
export class SettingsService {
  constructor(private prisma: PrismaService) {}

  async getMap(): Promise<Record<string, string>> {
    const rows = await this.prisma.setting.findMany();
    return { ...SETTING_DEFAULTS, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) };
  }

  upsert(dto: { key: string; value: string }) {
    return this.prisma.setting.upsert({
      where: { key: dto.key },
      update: { value: dto.value },
      create: { key: dto.key, value: dto.value },
    });
  }
}
