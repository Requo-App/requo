import "server-only";

export {
  FollowUpCreateValidationError,
  isTerminalInquiryStatus,
  shouldTerminateRecurrence,
} from "./mutations-shared";
export type { FollowUpTransaction, UpdateFollowUpRecordInput } from "./mutations-shared";
export { createFollowUpForBusiness } from "./mutations-create";
export { spawnNextRecurrence } from "./mutations-recurrence";
export type { RecurrenceParent } from "./mutations-recurrence";
export {
  completeFollowUpForBusiness,
  skipFollowUpForBusiness,
  rescheduleFollowUpForBusiness,
} from "./mutations-lifecycle-transitions";
export {
  editFollowUpForBusiness,
  deleteFollowUpForBusiness,
  reassignFollowUpForBusiness,
  snoozeFollowUpForBusiness,
} from "./mutations-lifecycle-edits";
export {
  bulkCompleteFollowUpsForBusiness,
  bulkSkipFollowUpsForBusiness,
  autoCloseFollowUpsForQuote,
  terminateRecurringFollowUpsForRecords,
} from "./mutations-bulk";
