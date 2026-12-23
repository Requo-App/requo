import { describe, expect, it } from "vitest";

import { findUnawaitedEventSends } from "../../scripts/audit-unawaited-events";

describe("unawaited event send audit", () => {
  it("flags bare and void event sends", () => {
    expect(
      findUnawaitedEventSends(`
        export async function run() {
          void sendPushInvoiceSentEvent({ businessId: "b1" });
          sendEnableQuoteAutoFollowUpEvent({ quoteId: "q1" });
        }
      `).map((hit) => hit.name),
    ).toEqual([
      "sendPushInvoiceSentEvent",
      "sendEnableQuoteAutoFollowUpEvent",
    ]);
  });

  it("allows awaited and returned event sends", () => {
    expect(
      findUnawaitedEventSends(`
        export async function run() {
          await sendPushInvoicePaidEvent({ businessId: "b1" }).catch(() => {});
          return sendInquiryQualifiedEvent({ inquiryId: "i1" });
        }
        export const fire = () => inngest.send({ name: "x", data: {} });
      `),
    ).toEqual([]);
  });

  it("allows awaited sends inside an after callback", () => {
    expect(
      findUnawaitedEventSends(`
        import { after } from "next/server";
        export async function action() {
          after(async () => {
            await sendPushQuoteSentEvent({ quoteId: "q1" });
          });
        }
      `),
    ).toEqual([]);
  });

  it("flags un-awaited inngest.send and ignores unrelated senders", () => {
    expect(
      findUnawaitedEventSends(`
        export function run() {
          void sendMessage({ text: "hi" });
          inngest.send({ name: "x", data: {} });
        }
      `).map((hit) => hit.name),
    ).toEqual(["inngest.send"]);
  });
});
