"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import { LIST_EXIT_MS, useListFlip } from "@/hooks/use-animated-list";

import { Button } from "@/components/ui/button";
import { DashboardEmptyState } from "@/components/shared/dashboard-layout";
import { FollowUpHistorySheet } from "@/features/follow-ups/components/follow-up-history-sheet";
import { getBusinessFollowUpsPath } from "@/features/businesses/routes";
import type { FollowUpView } from "@/features/follow-ups/types";
import {
  type OptimisticActionResult,
  useOptimisticMutation,
} from "@/hooks/use-optimistic-mutation";
import { FollowUpColumn } from "./follow-up-board-column";
import { FollowUpDetailDialog } from "./follow-up-board-dialog";
import {
  boardReducer,
  columns,
  findFollowUpInBoard,
  type AutoSequenceItem,
} from "./follow-up-board-shared";

type FollowUpBoardProps = {
  overdue: FollowUpView[];
  dueToday: FollowUpView[];
  upcoming: FollowUpView[];
  businessSlug: string;
  createButton?: React.ReactNode;
  autoSequences?: AutoSequenceItem[];
  history?: FollowUpView[];
  historyCount?: number;
};

export function FollowUpBoard({
  overdue,
  dueToday,
  upcoming,
  businessSlug,
  createButton,
  autoSequences = [],
  history = [],
  historyCount = 0,
}: FollowUpBoardProps) {
  const serverBoard = useMemo(
    () => ({ overdue, dueToday, upcoming }),
    [overdue, dueToday, upcoming],
  );
  const [optimisticBoard, setOptimisticBoard] = useOptimistic(serverBoard, boardReducer);
  const [, startTransition] = useTransition();
  const { runMutation, isPendingKey } = useOptimisticMutation();

  const totalFollowUps =
    optimisticBoard.overdue.length +
    optimisticBoard.dueToday.length +
    optimisticBoard.upcoming.length;
  const needsAttentionCount = optimisticBoard.overdue.length;
  const [selectedFollowUp, setSelectedFollowUp] = useState<FollowUpView | null>(null);

  const exitingIds = useRef(new Set<string>());
  const exitTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const [, forceRender] = useState(0);
  const { getItemRef, bumpFlip } = useListFlip();

  useEffect(() => {
    const timers = exitTimers.current;
    return () => {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    };
  }, []);

  const getMotionState = useCallback((id: string) => {
    if (exitingIds.current.has(id)) return "exiting" as const;
    return undefined;
  }, []);

  const optimisticRemove = useCallback(
    (id: string, mutation?: () => Promise<OptimisticActionResult>) => {
      const located = findFollowUpInBoard(optimisticBoard, id);
      if (!located) {
        return;
      }

      const { followUp, column } = located;

      const prev = exitTimers.current.get(id);
      if (prev) clearTimeout(prev);

      exitingIds.current.add(id);
      forceRender((n) => n + 1);

      const timer = setTimeout(() => {
        exitingIds.current.delete(id);
        exitTimers.current.delete(id);
        forceRender((n) => n + 1);

        startTransition(() => {
          setOptimisticBoard({ type: "remove", id });
        });
        bumpFlip();

        if (!mutation) {
          return;
        }

        runMutation({
          applyOptimistic: () => {},
          revertOptimistic: () => {
            startTransition(() => {
              setOptimisticBoard({ type: "restore", followUp, column });
            });
          },
          mutation,
          pendingKey: id,
        });
      }, LIST_EXIT_MS);

      exitTimers.current.set(id, timer);
    },
    [optimisticBoard, runMutation, setOptimisticBoard, startTransition, bumpFlip],
  );

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {needsAttentionCount > 0
            ? `${needsAttentionCount} need${needsAttentionCount === 1 ? "s" : ""} your attention`
            : "You're all caught up"}
        </p>
        <div className="flex items-center gap-2">
          <FollowUpHistorySheet
            businessSlug={businessSlug}
            history={history}
            historyCount={historyCount}
          />
          <Button asChild size="sm" variant="ghost">
            <Link
              href={`${getBusinessFollowUpsPath(businessSlug)}?view=list`}
              prefetch={true}
            >
              View all
            </Link>
          </Button>
          {createButton}
        </div>
      </div>

      {totalFollowUps === 0 && autoSequences.length === 0 ? (
        <DashboardEmptyState
          title="No follow-ups yet"
          description="Set a reminder so you don't lose track of a customer."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {columns.map((column) => (
            <FollowUpColumn
              key={column.key}
              column={column}
              items={optimisticBoard[column.key]}
              businessSlug={businessSlug}
              autoSequences={column.key === "upcoming" ? autoSequences : []}
              onSelect={setSelectedFollowUp}
              getMotionState={getMotionState}
              getItemRef={getItemRef}
              onOptimisticRemove={optimisticRemove}
              isPendingKey={isPendingKey}
            />
          ))}
        </div>
      )}

      <FollowUpDetailDialog
        followUp={selectedFollowUp}
        businessSlug={businessSlug}
        onClose={() => setSelectedFollowUp(null)}
        onOptimisticRemove={optimisticRemove}
        isPendingKey={isPendingKey}
      />
    </>
  );
}
