import { z } from "zod";
import { INPUT_STEPS } from "../domain/draft";

/** ブラウザに残した、入力のステップの形式。 */
export const inputStepSchema = z.union([
  z.literal(INPUT_STEPS.businessOverview),
  z.literal(INPUT_STEPS.businessDivision),
  z.literal(INPUT_STEPS.indirectDepartment),
  z.literal(INPUT_STEPS.cost),
]);
