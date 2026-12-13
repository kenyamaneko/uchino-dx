/** 検索用に、全角半角をそろえて小文字にする。 */
export function normalizeSearchText(value: string): string {
  return value.trim().normalize("NFKC").toLowerCase();
}
