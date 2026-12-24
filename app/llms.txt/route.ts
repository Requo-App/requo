import { NextResponse } from "next/server";
import { deferToRuntimeConfig } from "@/lib/config/runtime-config-rendering";

import { getPlanPriceLabel } from "@/lib/billing/plans";
import { getPlanCatalog, getProTrialSummary } from "@/lib/plans/catalog";
import { initializeServerConfig } from "@/lib/config/server-init";
import { getIdentity } from "@/lib/config/identity";
import { isMarketingEnabled } from "@/lib/config/features";
import { isBillingEnabled } from "@/lib/deployment";
import { planTiers } from "@/lib/plans/plans";

function buildLlmsContent() {
  initializeServerConfig();
  const identity = getIdentity();
  const planCatalog = getPlanCatalog();
  const proTrialSummary = getProTrialSummary();
  const name = identity.productName;

  const planLines = planTiers
    .map((plan) => {
      const entry = planCatalog[plan];
      const price =
        plan === "free"
          ? "Free for one business"
          : `${getPlanPriceLabel(plan, "USD", "monthly")} or ${getPlanPriceLabel(
              plan,
              "USD",
              "yearly",
            )} per business in USD`;

      return `- ${entry.label}: ${price}. ${entry.description} Includes: ${entry.highlights.join("; ")}.`;
    })
    .join("\n");

  const pages = isMarketingEnabled()
    ? `- Solutions, features, comparisons, guides, and about pages are available.\n`
    : "";
  const plans = isBillingEnabled()
    ? `\n## Plans\n\n${proTrialSummary}. When the trial ends, the business returns to Free and its data stays available.\n${planLines}\n\nAnnual billing includes two months free. Paid subscriptions are billed per business in the fixed local currency shown at checkout.\n`
    : "";

  return `# ${name}

${identity.description}

## What ${name} does

- Capture inquiries through public service pages, manual entry, or a customer-facing Agent.
- Create professional quotes with a quote library, pricing entries, templates, and AI-assisted drafting.
- Share quotes by public link or email and track viewed, accepted, rejected, expired, and voided status.
- Convert an accepted quote into an invoice, send it, and record manual payments until it is paid.
- Review conversion and workflow analytics and CSV exports.
${pages}${plans}
## Key pages

- Sign in: /login
- Create account: /signup
- Public inquiry pages: /inquire/[slug]
- Public customer Agent: /b/[slug]/chat
`;
}

export async function GET() {
  await deferToRuntimeConfig();
  initializeServerConfig();
  const identity = getIdentity();
  if (!isBillingEnabled() || !isMarketingEnabled()) {
    return new NextResponse(
      `# ${identity.productName}\n\n${identity.description}\n\nThis is an independently operated installation. Product documentation: https://github.com/marrrkkk/requo\n`,
      { headers: { "Content-Type": "text/plain; charset=utf-8" } },
    );
  }

  return new NextResponse(buildLlmsContent(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
