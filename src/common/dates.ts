import { BadRequestException } from '@nestjs/common';

/**
 * The clinic runs on Philippine time (UTC+8, no DST) while servers run on UTC.
 * Birthdates and prescription dates are plain calendar days ('YYYY-MM-DD').
 */

/** Today's calendar day at the clinic, 'YYYY-MM-DD'. */
export function clinicToday(): string {
  return new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** 'YYYY-MM-DD' -> value for a Postgres DATE column. */
export function toDay(date: string): Date {
  const d = new Date(`${date.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) throw new BadRequestException(`Invalid date: ${date}`);
  return d;
}
