const TEST_ID_PREFIX = "00000000-0000-7000-8000-";
const TEST_ID_SUFFIX_LENGTH = 12;

/** テスト専用のダミーのIDを、連番から作る。 */
export function createTestId(sequence: number): string {
  return `${TEST_ID_PREFIX}${String(sequence).padStart(TEST_ID_SUFFIX_LENGTH, "0")}`;
}
