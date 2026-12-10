/**
 * Inquiry creation: the shared submission core (attachments, snapshot
 * normalization, notifications, qualification) and its per-surface
 * wrappers (public, manual, agent, handoff, assistant).
 */
import "server-only";
import "server-only";

export { createInquirySubmission } from "./mutations-create-core";
export {
  createAgentHandoffSubmission,
  createAgentInquirySubmission,
  createAssistantInquirySubmission,
  createManualInquirySubmission,
  createPublicInquirySubmission,
} from "./mutations-create-wrappers";
