import { Transform } from 'class-transformer';

/** Trims text; blank becomes null so the database never mixes '' and NULL. Leaves undefined alone. */
export const OptionalText = () =>
  Transform(({ obj, key }) => {
    const v = obj[key];
    return typeof v === 'string' ? v.trim() || null : v;
  });

export const Trim = () =>
  Transform(({ obj, key }) => (typeof obj[key] === 'string' ? obj[key].trim() : obj[key]));
