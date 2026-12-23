import type { Metadata } from "next";
import { Suspense } from "react";

import { DashboardPage } from "@/components/shared/dashboard-layout";
import { PageHeader } from "@/components/shared/page-header";
import { AdminSectionsFallback } from "@/features/admin/components/admin-sections-fallback";
import { AdminJobsView } from "@/features/admin/components/jobs/admin-jobs-view";
import { withAdminViewLog } from "@/features/admin/page-shell";
import { createNoIndexMetadata } from "@/lib/seo/site";

export const metadata: Metadata = createNoIndexMetadata({
  absoluteTitle: "Jobs - Requo admin",
  description: "Recent, failed, and waiting background jobs.",
});

export default function AdminJobsPage() {
  return (
    <DashboardPage>
      <PageHeader
        title="Jobs"
        description="Recent, failed, and waiting background jobs."
      />
      <Suspense fallback={<AdminSectionsFallback />}>
        <AdminJobsRegion />
      </Suspense>
    </DashboardPage>
  );
}

async function AdminJobsRegion() {
  return withAdminViewLog(
    { action: "view.jobs", targetType: "job" },
    () => <AdminJobsView />,
  );
}
