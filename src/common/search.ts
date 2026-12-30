/** "Dela Cruz, Ana" -> ["Dela", "Cruz", "Ana"]. Every word must match, in any order. */
export function searchWords(search?: string): string[] {
  return (search ?? '').split(/[\s,]+/).filter(Boolean).slice(0, 8);
}
