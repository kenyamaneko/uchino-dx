import type { Clock } from "../../port/clock";

/** 実際の現在時刻を返す。 */
export class SystemClock implements Clock {
  getCurrentTime(): Date {
    return new Date();
  }
}
