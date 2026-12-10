"use client";

import {
  useId,
} from "react";
import { useRouter } from "next/navigation";
import { Loader2, Settings2, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  ANALYTICS_GOAL_METRICS,
  analyticsGoalMetricByKey,
} from "@/features/analytics/lib/goal-metrics";
import {
  scheduleOptions,
  useAnalyticsReports,
  type ReportSchedule,
} from "./use-analytics-reports";

export function AnalyticsReportsSheet({
  businessSlug,
  recipientLimit,
  compact = false,
}: {
  businessSlug: string;
  recipientLimit: number;
  compact?: boolean;
}) {
    const fieldId = useId();
  const {
    annotationDate,
    annotationLabel,
    data,
    deleteAnnotation,
    deleteGoal,
    deleteReport,
    goalMetric,
    goalTarget,
    handleAnnotationSubmit,
    handleGoalSubmit,
    handleOpenChange,
    handleReportSubmit,
    loading,
    open,
    recipients,
    savingAnnotation,
    savingGoal,
    savingReport,
    schedule,
    setAnnotationDate,
    setAnnotationLabel,
    setGoalMetric,
    setGoalTarget,
    setRecipients,
    setSchedule,
    setTimezone,
    timezone,
    toggleReport,
  } = useAnalyticsReports({ businessSlug, recipientLimit });

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger asChild>
        {compact ? (
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Analytics reports"
          >
            <Settings2 className="size-4" aria-hidden />
          </Button>
        ) : (
          <Button variant="outline" size="sm">
            <Settings2 data-icon="inline-start" aria-hidden />
            Reports
          </Button>
        )}
      </SheetTrigger>
      <SheetContent className="sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Analytics reports</SheetTitle>
          <SheetDescription>
            Set targets, note outside events, and email recurring digests.
          </SheetDescription>
        </SheetHeader>
        <SheetBody className="flex flex-col gap-7">
          {loading ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Loading reports…
            </p>
          ) : null}

          <section className="flex flex-col gap-3">
            <div>
              <h3 className="text-sm font-medium text-foreground">Goals</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Measured against the selected period on the Performance tab.
              </p>
            </div>

            {data.goals.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {data.goals.map((goal) => (
                  <li
                    key={goal.metricKey}
                    className="flex items-center justify-between gap-3 rounded-md border border-border/60 px-3 py-2"
                  >
                    <span className="min-w-0 text-sm text-foreground">
                      {analyticsGoalMetricByKey.get(goal.metricKey)?.label ??
                        goal.metricKey}
                      <span className="text-muted-foreground">
                        {" "}
                        · {goal.targetValue}
                      </span>
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove ${analyticsGoalMetricByKey.get(goal.metricKey)?.label ?? goal.metricKey} goal`}
                      onClick={() => void deleteGoal(goal)}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">No goals set yet.</p>
            )}

            <form
              onSubmit={handleGoalSubmit}
              className="flex flex-col gap-3 rounded-md border border-border/60 p-3"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`${fieldId}-goal-metric`}>Metric</Label>
                  <select
                    id={`${fieldId}-goal-metric`}
                    className="control-surface h-9 w-full rounded-md border px-3 text-sm outline-none focus-visible:border-ring/60 focus-visible:ring-2 focus-visible:ring-ring/40"
                    value={goalMetric}
                    onChange={(event) => setGoalMetric(event.target.value)}
                  >
                    {ANALYTICS_GOAL_METRICS.map((metric) => (
                      <option key={metric.key} value={metric.key}>
                        {metric.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`${fieldId}-goal-target`}>
                    Target
                    <span className="font-normal text-muted-foreground">
                      {" "}
                      ({analyticsGoalMetricByKey.get(goalMetric)?.hint})
                    </span>
                  </Label>
                  <Input
                    id={`${fieldId}-goal-target`}
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    placeholder="0"
                    value={goalTarget}
                    onChange={(event) => setGoalTarget(event.target.value)}
                  />
                </div>
              </div>
              <Button
                type="submit"
                size="sm"
                className="self-start"
                disabled={savingGoal}
              >
                {savingGoal ? (
                  <Loader2
                    data-icon="inline-start"
                    className="animate-spin"
                    aria-hidden
                  />
                ) : null}
                Save goal
              </Button>
            </form>
          </section>

          <section className="flex flex-col gap-3 border-t border-border/60 pt-5">
            <div>
              <h3 className="text-sm font-medium text-foreground">
                Tracking notes
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Mark launches, campaigns, or outages that explain a change.
              </p>
            </div>

            {data.annotations.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {data.annotations.map((annotation) => (
                  <li
                    key={annotation.id}
                    className="flex items-center justify-between gap-3 rounded-md border border-border/60 px-3 py-2"
                  >
                    <span className="min-w-0 text-sm text-foreground">
                      <span className="block truncate">{annotation.label}</span>
                      <span className="text-xs text-muted-foreground">
                        {annotation.date}
                      </span>
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove ${annotation.label}`}
                      onClick={() => void deleteAnnotation(annotation)}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">No notes yet.</p>
            )}

            <form
              onSubmit={handleAnnotationSubmit}
              className="flex flex-col gap-3 rounded-md border border-border/60 p-3"
            >
              <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`${fieldId}-annotation-date`}>Date</Label>
                  <Input
                    id={`${fieldId}-annotation-date`}
                    type="date"
                    value={annotationDate}
                    onChange={(event) => setAnnotationDate(event.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`${fieldId}-annotation-label`}>Note</Label>
                  <Input
                    id={`${fieldId}-annotation-label`}
                    maxLength={200}
                    placeholder="Spring campaign launch"
                    value={annotationLabel}
                    onChange={(event) => setAnnotationLabel(event.target.value)}
                  />
                </div>
              </div>
              <Button
                type="submit"
                size="sm"
                className="self-start"
                disabled={savingAnnotation}
              >
                {savingAnnotation ? (
                  <Loader2
                    data-icon="inline-start"
                    className="animate-spin"
                    aria-hidden
                  />
                ) : null}
                Add note
              </Button>
            </form>
          </section>

          <section className="flex flex-col gap-3 border-t border-border/60 pt-5">
            <div>
              <h3 className="text-sm font-medium text-foreground">
                Scheduled reports
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Email the period summary to up to {recipientLimit}{" "}
                {recipientLimit === 1 ? "recipient" : "recipients"}.
              </p>
            </div>

            {data.reports.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {data.reports.map((report) => (
                  <li
                    key={report.id}
                    className="flex flex-col gap-2 rounded-md border border-border/60 px-3 py-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="min-w-0 text-sm text-foreground">
                        <span className="block truncate">
                          {report.recipientEmails.join(", ")}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {report.schedule} · {report.timezone}
                        </span>
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={() => void toggleReport(report)}
                        >
                          {report.enabled ? "Pause" : "Resume"}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Remove scheduled report"
                          onClick={() => void deleteReport(report)}
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </Button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">
                No scheduled reports yet.
              </p>
            )}

            <form
              onSubmit={handleReportSubmit}
              className="flex flex-col gap-3 rounded-md border border-border/60 p-3"
            >
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${fieldId}-report-recipients`}>
                  Recipients
                </Label>
                <Input
                  id={`${fieldId}-report-recipients`}
                  type="text"
                  placeholder="owner@example.com, ops@example.com"
                  value={recipients}
                  onChange={(event) => setRecipients(event.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Separate multiple emails with commas.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`${fieldId}-report-schedule`}>
                    Schedule
                  </Label>
                  <select
                    id={`${fieldId}-report-schedule`}
                    className="control-surface h-9 w-full rounded-md border px-3 text-sm outline-none focus-visible:border-ring/60 focus-visible:ring-2 focus-visible:ring-ring/40"
                    value={schedule}
                    onChange={(event) =>
                      setSchedule(event.target.value as ReportSchedule)
                    }
                  >
                    {scheduleOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`${fieldId}-report-timezone`}>Timezone</Label>
                  <Input
                    id={`${fieldId}-report-timezone`}
                    placeholder="America/New_York"
                    value={timezone}
                    onChange={(event) => setTimezone(event.target.value)}
                  />
                </div>
              </div>
              <Button
                type="submit"
                size="sm"
                className="self-start"
                disabled={savingReport}
              >
                {savingReport ? (
                  <Loader2
                    data-icon="inline-start"
                    className="animate-spin"
                    aria-hidden
                  />
                ) : null}
                Schedule report
              </Button>
            </form>
          </section>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

