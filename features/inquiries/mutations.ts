import "server-only";



export {
  createAgentHandoffSubmission,
  createAgentInquirySubmission,
  createAssistantInquirySubmission,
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
