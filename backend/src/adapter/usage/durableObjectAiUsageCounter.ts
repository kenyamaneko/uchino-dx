import type { AiUsageDecision, DailyAiOperationLimits } from "../../domain/dailyLimit";
import type { AiUsageCounter, AiUsageLimitChecker } from "../../port/aiUsageCounter";
import type { AiUsageCounterObject } from "./aiUsageCounterObject";

const COUNTER_OBJECT_NAME = "ai-usage";
const HEX_RADIX = 16;
const HEX_DIGITS_PER_BYTE = 2;

async function hashClientAddress(clientAddress: string, hashKey: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(hashKey), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(clientAddress));
  return [...new Uint8Array(signature)]
    .map((byte) => byte.toString(HEX_RADIX).padStart(HEX_DIGITS_PER_BYTE, "0"))
    .join("");
}

/**
 * Durable Object に、AI を呼ぶ操作の回数を数えさせる。
 * 接続元のアドレスは、鍵付きの HMAC-SHA-256 にして渡す。鍵が無いと、アドレスの候補を総当たりしても元に戻せない。
 */
export class DurableObjectAiUsageCounter implements AiUsageCounter, AiUsageLimitChecker {
  constructor(
    private readonly namespace: DurableObjectNamespace<AiUsageCounterObject>,
    private readonly hashKey: string,
  ) {}

  async consumeAiOperation(
    day: string,
    clientAddress: string,
    limits: DailyAiOperationLimits,
  ): Promise<AiUsageDecision> {
    const clientHash = await hashClientAddress(clientAddress, this.hashKey);
    return this.namespace.getByName(COUNTER_OBJECT_NAME).consumeAiOperation(day, clientHash, limits);
  }

  async checkAiOperationLimit(
    day: string,
    clientAddress: string,
    limits: DailyAiOperationLimits,
  ): Promise<AiUsageDecision> {
    const clientHash = await hashClientAddress(clientAddress, this.hashKey);
    return this.namespace.getByName(COUNTER_OBJECT_NAME).checkAiOperationLimit(day, clientHash, limits);
  }
}
