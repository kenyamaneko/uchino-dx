/** 網羅したはずの分岐に、想定外の値が来たことを示すエラーにする。 */
export function assertNever(value: never): never {
  throw new Error(`想定外の値: ${String(value)}`);
}
