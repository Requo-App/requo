import { Badge } from "@/components/ui/badge";
import { AdminJobRetryButton } from "@/features/admin/components/jobs/admin-job-retry-button";
import {
  getAdminJobsOverview,
  type AdminJobRow,
} from "@/features/admin/queries-jobs";

function formatDate(value: Date | null): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function JobTable({
  rows,
  emptyText,
  showRetry = false,
}: {
  rows: AdminJobRow[];
  emptyText: string;
  showRetry?: boolean;
}) {
  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">{emptyText}</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[52rem] text-left text-sm">
        <thead className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="py-2 pr-3 font-medium">Job</th>
            <th className="py-2 pr-3 font-medium">Status</th>
            <th className="py-2 pr-3 font-medium">Attempts</th>
            <th className="py-2 pr-3 font-medium">Run at</th>
            <th className="py-2 pr-3 font-medium">Last error</th>
            {showRetry ? <th className="py-2 font-medium">Action</th> : null}
          </tr>
        </thead>
        <tbody className="divide-y divide-border/60">
          {rows.map((row) => (
            <tr key={row.id} className="align-top">
              <td className="py-2 pr-3 font-medium">{row.jobName}</td>
              <td className="py-2 pr-3"><Badge variant="ghost">{row.status}</Badge></td>
              <td className="py-2 pr-3 tabular-nums">{row.attempts}/{row.maxAttempts}</td>
              <td className="py-2 pr-3 whitespace-nowrap text-muted-foreground">{formatDate(row.runAt)}</td>
              <td className="max-w-[24rem] py-2 pr-3 text-muted-foreground">
                <span className="line-clamp-2 break-words">{row.lastError ?? "—"}</span>
              </td>
              {showRetry ? (
                <td className="py-2">
                  <AdminJobRetryButton jobId={row.id} />
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export async function AdminJobsView() {
  const overview = await getAdminJobsOverview();

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-4">
        {(["pending", "running", "failed", "succeeded"] as const).map((status) => (
          <div key={status} className="rounded-lg border border-border bg-card p-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{status}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{overview.counts[status]}</p>
          </div>
        ))}
      </div>

      <section className="rounded-lg border border-border bg-card p-4">
        <h2 className="text-base font-semibold">Waiting</h2>
        <p className="mb-3 text-sm text-muted-foreground">Pending jobs ordered by next run time.</p>
        <JobTable emptyText="No waiting jobs." rows={overview.waiting} />
      </section>

      <section className="rounded-lg border border-border bg-card p-4">
        <h2 className="text-base font-semibold">Failed</h2>
        <p className="mb-3 text-sm text-muted-foreground">Jobs that used all attempts. Retry after fixing the cause.</p>
        <JobTable emptyText="No failed jobs." rows={overview.failed} showRetry />
      </section>

      <section className="rounded-lg border border-border bg-card p-4">
        <h2 className="text-base font-semibold">Recent</h2>
        <p className="mb-3 text-sm text-muted-foreground">The newest jobs across every status.</p>
        <JobTable emptyText="No jobs yet." rows={overview.recent} />
      </section>
    </div>
  );
}
