/** メモリ上の Storage。書き込みを失敗させる指定もできる。 */
export function createFakeStorage(options: { readonly isWritable?: boolean } = {}): Storage {
  const entries = new Map<string, string>();
  return {
    get length() {
      return entries.size;
    },
    clear: () => entries.clear(),
    getItem: (key) => entries.get(key) ?? null,
    key: (index) => [...entries.keys()][index] ?? null,
    removeItem: (key) => {
      entries.delete(key);
    },
    setItem: (key, value) => {
      if (options.isWritable === false) throw new DOMException("容量を超えた", "QuotaExceededError");
      entries.set(key, value);
    },
  };
}
