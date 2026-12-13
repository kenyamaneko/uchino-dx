import { DurableObject } from "cloudflare:workers";
import type { AiUsageDecision, DailyAiOperationLimits } from "../../port/aiUsageCounter";

const TOTAL_SCOPE = "total";
const CLIENT_SCOPE_PREFIX = "client:";
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** AI を呼ぶ操作の回数を日ごとに数える Durable Object（SQLite）。全体と接続元（ハッシュ）ごとの件数を、日本時間の日付ごとに持つ。前の日以前の件数は残し、その日の件数には数えない。 */
export class AiUsageCounterObject extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      ctx.storage.sql.exec(
        "CREATE TABLE IF NOT EXISTS daily_usage (day TEXT NOT NULL, scope TEXT NOT NULL, count INTEGER NOT NULL, PRIMARY KEY (day, scope))",
      );
    });
  }

  private readCount(day: string, scope: string): number {
    const rows = this.ctx.storage.sql
      .exec<{ count: number }>("SELECT count FROM daily_usage WHERE day = ? AND scope = ?", day, scope)
      .toArray();
    return rows[0]?.count ?? 0;
  }

  private incrementCount(day: string, scope: string): void {
    this.ctx.storage.sql.exec(
      "INSERT INTO daily_usage (day, scope, count) VALUES (?, ?, 1) ON CONFLICT (day, scope) DO UPDATE SET count = count + 1",
      day,
      scope,
    );
  }

  /**
   * 操作を1回数え、数えた後も上限を超えないときだけ許可する。上限に達しているときは数えない。
   * @param day 日付（日本時間、YYYY-MM-DD）。
   */
  async consumeAiOperation(day: string, clientHash: string, limits: DailyAiOperationLimits): Promise<AiUsageDecision> {
    if (!DAY_PATTERN.test(day)) throw new Error(`日付の形式が YYYY-MM-DD ではない: ${day}`);
    const clientScope = `${CLIENT_SCOPE_PREFIX}${clientHash}`;
    return this.ctx.storage.transactionSync((): AiUsageDecision => {
      if (this.readCount(day, TOTAL_SCOPE) >= limits.total) return { isAllowed: false, reachedScope: "total" };
      if (this.readCount(day, clientScope) >= limits.perClient) return { isAllowed: false, reachedScope: "client" };
      this.incrementCount(day, TOTAL_SCOPE);
      this.incrementCount(day, clientScope);
      return { isAllowed: true };
    });
  }
}
