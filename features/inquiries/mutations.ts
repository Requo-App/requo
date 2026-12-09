import "server-only";

export { normalizeLegacyArchivedInquiryStatus } from "./mutations-shared";
export type {
  CreateInquirySubmissionInput,
  CreatePublicInquirySubmissionResult,
  InquirySubmissionBusinessRef,
  UpdateInquiryRecordStateForBusinessInput,
} from "./mutations-shared";
export {
  createAgentHandoffSubmission,
  createAgentInquirySubmission,
  createAssistantInquirySubmission,
  createInquirySubmission,
  createManualInquirySubmission,
  createPublicInquirySubmission,
} from "./mutations-create";
export {
  addInquiryNoteForBusiness,
  changeInquiryStatusForBusiness,
} from "./mutations-notes-status";
export { completeInquiryIntakeFieldsForBusiness } from "./mutations-intake";
export {
  archiveInquiryForBusiness,
  deleteInquiryForBusiness,
  markInquiryViewedForBusiness,
  unarchiveInquiryForBusiness,
} from "./mutations-lifecycle";
export {
  bulkArchiveInquiriesForBusiness,
  bulkChangeInquiryStatusForBusiness,
  bulkDeleteInquiriesForBusiness,
  bulkUnarchiveInquiriesForBusiness,
} from "./mutations-bulk";
