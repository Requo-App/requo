import "server-only";


export {
  recordModelUsage,
  recordModelTokenUsageDetailed,
  markModelExhausted,
  markModelDead,
  isModelDead,
} from "./capacity-selector-usage";

export { recordModelSuccess, recordModelFailure } from "./capacity-selector-health";

export type { ModelCapacityReservation } from "./capacity-selector-reservation";
export { reserveModelCapacity, selectModels } from "./capacity-selector-reservation";

export {
  getCapacitySnapshot,
  getModelQuotaState,
  CHAT_MAX_ATTEMPTS,
  NON_CHAT_MAX_ATTEMPTS,
} from "./capacity-selector-snapshot";
