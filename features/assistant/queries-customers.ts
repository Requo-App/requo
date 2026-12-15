/** Assistant customer search queries. */
/**
 * Assistant Queries
 *
 * Database query functions for assistant tools.
 * All queries are business-scoped.
 */

import { db } from "@/lib/db/client";
import { eq, and, desc, isNotNull, inArray, ilike } from "drizzle-orm";
import { inquiries, quotes } from "@/lib/db/schema";
import type {
  SearchCustomersInput,
} from "./schemas";
import {
  visibleInquiryConditions,
  visibleQuoteConditions,
} from "./queries-shared";
const CUSTOMER_SCAN_LIMIT = 500;

/**
 * Search customers aggregated from inquiries and quotes
 * Customers are not a first-class entity; aggregated by email
 */
export async function searchCustomersQuery(
  businessId: string,
  params: SearchCustomersInput
) {
  // Union the distinct emails present in either table, then aggregate the
  // paginated set below. (Unions keep the working set small; per-email
  // aggregates are computed from the fetched rows.)

  // The scan is bounded and the filters run in SQL. Loading every customer
  // email in the business on every tool call made this a per-turn memory
  // spike on the surface with the tightest token budget, and the model can
  // call the tool on every step of a turn.
  const emailFilter = params.email ? `%${params.email.toLowerCase()}%` : null;
  const nameFilter = params.name ? `%${params.name.toLowerCase()}%` : null;

  // Get unique emails present in either table
  const allEmails = await db
    .selectDistinct({
      email: inquiries.customerEmail,
      name: inquiries.customerName,
    })
    .from(inquiries)
    .where(
      and(
        eq(inquiries.businessId, businessId),
        isNotNull(inquiries.customerEmail),
        ...(emailFilter ? [ilike(inquiries.customerEmail, emailFilter)] : []),
        ...(nameFilter ? [ilike(inquiries.customerName, nameFilter)] : []),
        ...visibleInquiryConditions(),
      )
    )
    .union(
      db
        .selectDistinct({
          email: quotes.customerEmail,
          name: quotes.customerName,
        })
        .from(quotes)
        .where(
          and(
            eq(quotes.businessId, businessId),
            isNotNull(quotes.customerEmail),
            ...(emailFilter ? [ilike(quotes.customerEmail, emailFilter)] : []),
            ...(nameFilter ? [ilike(quotes.customerName, nameFilter)] : []),
            ...visibleQuoteConditions(),
          )
        )
    )
    .limit(CUSTOMER_SCAN_LIMIT);

  // Build a map of unique emails, picking the most recent name
  const emailMap = new Map<string, { email: string; name: string }>();
  for (const row of allEmails) {
    if (!row.email) continue;
    const key = row.email.toLowerCase();
    if (!emailMap.has(key)) {
      emailMap.set(key, { email: row.email, name: row.name });
    }
  }

  const uniqueEmails = Array.from(emailMap.values());

  // Apply filters
  let filtered = uniqueEmails;
  if (params.email) {
    const q = params.email.toLowerCase();
    filtered = filtered.filter((c) => c.email.toLowerCase().includes(q));
  }
  if (params.name) {
    const q = params.name.toLowerCase();
    filtered = filtered.filter((c) => c.name.toLowerCase().includes(q));
  }

  // Apply pagination
  const paginated = filtered.slice(params.offset, params.offset + params.limit);

  if (paginated.length === 0) {
    return { results: [], total: filtered.length, hasMore: false };
  }

  // Fetch inquiries for the paginated set
  const pageEmails = paginated.map((c) => c.email);

  const inquiryRows = await db
    .select({
      email: inquiries.customerEmail,
      id: inquiries.id,
      status: inquiries.status,
      createdAt: inquiries.createdAt,
    })
    .from(inquiries)
    .where(
      and(
        eq(inquiries.businessId, businessId),
        inArray(inquiries.customerEmail, pageEmails),
        ...visibleInquiryConditions(),
      )
    )
    .orderBy(desc(inquiries.createdAt));

  // Fetch quotes for the paginated set
  const quoteRows = await db
    .select({
      email: quotes.customerEmail,
      id: quotes.id,
      status: quotes.status,
      totalInCents: quotes.totalInCents,
      createdAt: quotes.createdAt,
    })
    .from(quotes)
    .where(
      and(
        eq(quotes.businessId, businessId),
        inArray(quotes.customerEmail, pageEmails),
        ...visibleQuoteConditions(),
      )
    )
    .orderBy(desc(quotes.createdAt));

  // Group by email
  const inquiryByEmail = new Map<string, typeof inquiryRows>();
  for (const row of inquiryRows) {
    if (!row.email) continue;
    const key = row.email.toLowerCase();
    if (!inquiryByEmail.has(key)) inquiryByEmail.set(key, []);
    inquiryByEmail.get(key)!.push(row);
  }

  const quoteByEmail = new Map<string, typeof quoteRows>();
  for (const row of quoteRows) {
    if (!row.email) continue;
    const key = row.email.toLowerCase();
    if (!quoteByEmail.has(key)) quoteByEmail.set(key, []);
    quoteByEmail.get(key)!.push(row);
  }

  // Build results
  interface InquiryData {
    id: string;
    createdAt: Date | null;
    status: string;
  }

  interface QuoteData {
    id: string;
    createdAt: Date | null;
    status: string;
    totalInCents: number | null;
  }

  let results = paginated.map((customer) => {
    const key = customer.email.toLowerCase();
    const custInquiries = (inquiryByEmail.get(key) ?? []) as InquiryData[];
    const custQuotes = (quoteByEmail.get(key) ?? []) as QuoteData[];
    const acceptedQuotes = custQuotes.filter((q) => q.status === "accepted");
    const totalSpentCents = acceptedQuotes.reduce(
      (sum: number, q) => sum + (q.totalInCents ?? 0),
      0
    );

    const lastContactDate = [
      ...custInquiries.map((i) => i.createdAt),
      ...custQuotes.map((q) => q.createdAt),
    ]
      .filter(Boolean)
      .sort((a, b) => (b?.getTime() ?? 0) - (a?.getTime() ?? 0))[0];

    return {
      email: customer.email,
      name: customer.name,
      inquiryCount: custInquiries.length,
      quoteCount: custQuotes.length,
      acceptedQuoteCount: acceptedQuotes.length,
      totalSpentCents,
      lastContactDate: lastContactDate?.toISOString() ?? null,
      inquiries: custInquiries.slice(0, 5).map((i) => ({
        id: i.id,
        status: i.status,
        createdAt: i.createdAt?.toISOString() ?? null,
      })),
      quotes: custQuotes.slice(0, 5).map((q) => ({
        id: q.id,
        status: q.status,
        totalInCents: q.totalInCents ?? 0,
        createdAt: q.createdAt?.toISOString() ?? null,
      })),
    };
  });

  // Apply boolean filters post-aggregation
  if (params.hasInquiries === true) {
    results = results.filter((c) => c.inquiryCount > 0);
  }
  if (params.hasQuotes === true) {
    results = results.filter((c) => c.quoteCount > 0);
  }
  if (params.hasAcceptedQuotes === true) {
    results = results.filter((c) => c.acceptedQuoteCount > 0);
  }

  return {
    results,
    total: filtered.length,
    hasMore: params.offset + params.limit < filtered.length,
  };
}

