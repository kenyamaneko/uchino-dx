import { z } from "zod";

/** AI が出力する、製品の適合。 */
export const productFitSchema = z.object({
  productId: z.string(),
  fit: z.enum(["fits", "partially_fits", "does_not_fit"]),
  capabilities: z.string(),
  requiredSetup: z.string(),
  missingRequirements: z.array(z.string()),
  confirmations: z.array(z.string()),
  evidenceUrls: z.array(z.string()),
});

// 2回の呼び出しで共通するため、ここに置く。
export const PRODUCT_FIT_INSTRUCTION = `製品の適合判定（productFits）の書き方:
- 製品が、その対象の要件（回答・困りごと・システム化状況）を満たすかを、fit で示す。要件を満たすときは fits、一部だけ満たすときは partially_fits、満たさないときは does_not_fit。
- capabilities には、要件に対応する製品の機能と、その根拠を書く。requiredSetup には、必要な設定や連携を書く（無ければ空文字）。missingRequirements には不足する要件、confirmations には導入前に確認する点を書く（無ければ空の配列）。
- 根拠は、候補に載っている対応領域と根拠URLだけにする。evidenceUrls には、判定の根拠にした、候補の根拠URLを、そのまま書く。候補に載っていない機能や、URLは根拠にしない。`;
