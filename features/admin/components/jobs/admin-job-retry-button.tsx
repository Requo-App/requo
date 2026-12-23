"use client";

import { RotateCw } from "lucide-react";
import { useTransition } from "react";

import { toast } from "@/components/shared/notify";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { retryJobAction } from "@/features/admin/mutations-jobs";
import { useDeferredRefresh } from "@/hooks/use-deferred-refresh";

export function AdminJobRetryButton({ jobId }: { jobId: string }) {
  const { scheduleRefresh } = useDeferredRefresh();
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      disabled={isPending}
      onClick={() => {
        startTransition(async () => {
          const result = await retryJobAction({ jobId });
          if (result.ok) {
            toast.success(result.message ?? "Job queued for retry.");
            scheduleRefresh();
          } else {
            toast.error(result.error);
          }
        });
      }}
      size="sm"
      type="button"
      variant="outline"
    >
      {isPending ? (
        <Spinner data-icon="inline-start" aria-hidden="true" />
      ) : (
        <RotateCw data-icon="inline-start" aria-hidden="true" />
      )}
      Retry
    </Button>
  );
}
