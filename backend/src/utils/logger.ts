type LogContext = Readonly<Record<string, unknown>>;

function describeError(error: unknown): Record<string, unknown> {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack,
      ...(error.cause === undefined ? {} : { cause: describeError(error.cause) }),
    };
  }
  return { message: String(error) };
}

/** エラーを構造化した1件のJSONとして Error ログに書く。 */
export function logError(message: string, context: LogContext, error: unknown): void {
  console.error(JSON.stringify({ message, ...context, error: describeError(error) }));
}

/** 警告を構造化した1件のJSONとして Warn ログに書く。 */
export function logWarn(message: string, context: LogContext): void {
  console.warn(JSON.stringify({ message, ...context }));
}
