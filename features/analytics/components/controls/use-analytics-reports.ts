"use client";

import { useCallback, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { toast } from "@/components/shared/notify";


type GoalRecord = {
  metricKey: string;
  targetValue: number;
};

type AnnotationRecord = {
  id: string;
  date: string;
  label: string;
  color: string | null;
};

export type ReportSchedule = "daily" | "weekly" | "monthly";

type ScheduledReportRecord = {
  id: string;
  recipientEmails: string[];
  schedule: ReportSchedule;
  timezone: string;
  enabled: boolean;
  lastSentAt: string | null;
};

type ReportsData = {
  goals: GoalRecord[];
  annotations: AnnotationRecord[];
  reports: ScheduledReportRecord[];
};

const EMPTY_DATA: ReportsData = { goals: [], annotations: [], reports: [] };

export const scheduleOptions: Array<{ value: ReportSchedule; label: string }> = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
];

async function readJson<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => null)) as {
    error?: unknown;
  } | null;

  if (!response.ok) {
    throw new Error(
      typeof payload?.error === "string" ? payload.error : "Request failed.",
    );
  }

  return payload as T;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

export function useAnalyticsReports({
  businessSlug,
  recipientLimit,
}: {
  businessSlug: string;
  recipientLimit: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ReportsData>(EMPTY_DATA);

  const [goalMetric, setGoalMetric] = useState("inquiries");
  const [goalTarget, setGoalTarget] = useState("");
  const [savingGoal, setSavingGoal] = useState(false);

  const [annotationDate, setAnnotationDate] = useState("");
  const [annotationLabel, setAnnotationLabel] = useState("");
  const [savingAnnotation, setSavingAnnotation] = useState(false);

  const [recipients, setRecipients] = useState("");
  const [schedule, setSchedule] = useState<ReportSchedule>("weekly");
  const [timezone, setTimezone] = useState("");
  const [savingReport, setSavingReport] = useState(false);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const base = `/api/business/${businessSlug}/analytics`;
      const [goals, annotations, reports] = await Promise.all([
        fetch(`${base}/goals`).then((response) =>
          readJson<{ goals: GoalRecord[] }>(response),
        ),
        fetch(`${base}/annotations`).then((response) =>
          readJson<{ annotations: AnnotationRecord[] }>(response),
        ),
        fetch(`${base}/scheduled-reports`).then((response) =>
          readJson<{ reports: ScheduledReportRecord[] }>(response),
        ),
      ]);

      setData({
        goals: goals.goals,
        annotations: annotations.annotations,
        reports: reports.reports,
      });
    } catch (error) {
      toast.error("Could not load reports", {
        description: errorMessage(error),
      });
    } finally {
      setLoading(false);
    }
  }, [businessSlug]);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) return;

    if (!annotationDate) {
      setAnnotationDate(new Date().toISOString().slice(0, 10));
    }
    if (!timezone) {
      setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone);
    }
    void loadReports();
  }

  async function settle(message: string) {
    toast.success(message);
    router.refresh();
    await loadReports();
  }

  async function handleGoalSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const targetValue = Number(goalTarget);

    if (!Number.isFinite(targetValue) || targetValue <= 0) {
      toast.error("Enter a target above zero.");
      return;
    }

    setSavingGoal(true);
    try {
      await fetch(`/api/business/${businessSlug}/analytics/goals`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ metricKey: goalMetric, targetValue }),
      }).then(readJson);
      setGoalTarget("");
      await settle("Goal saved.");
    } catch (error) {
      toast.error("Could not save the goal", {
        description: errorMessage(error),
      });
    } finally {
      setSavingGoal(false);
    }
  }

  async function deleteGoal(goal: GoalRecord) {
    try {
      await fetch(`/api/business/${businessSlug}/analytics/goals`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ metricKey: goal.metricKey }),
      }).then(readJson);
      await settle("Goal removed.");
    } catch (error) {
      toast.error("Could not remove the goal", {
        description: errorMessage(error),
      });
    }
  }

  async function handleAnnotationSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const label = annotationLabel.trim();

    if (!annotationDate || !label) {
      toast.error("Choose a date and enter a note.");
      return;
    }

    setSavingAnnotation(true);
    try {
      await fetch(`/api/business/${businessSlug}/analytics/annotations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: annotationDate, label }),
      }).then(readJson);
      setAnnotationLabel("");
      await settle("Tracking note added.");
    } catch (error) {
      toast.error("Could not add the tracking note", {
        description: errorMessage(error),
      });
    } finally {
      setSavingAnnotation(false);
    }
  }

  async function deleteAnnotation(annotation: AnnotationRecord) {
    try {
      await fetch(`/api/business/${businessSlug}/analytics/annotations`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: annotation.id }),
      }).then(readJson);
      await settle("Tracking note removed.");
    } catch (error) {
      toast.error("Could not remove the tracking note", {
        description: errorMessage(error),
      });
    }
  }

  async function handleReportSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const recipientEmails = recipients
      .split(",")
      .map((entry) => entry.trim())
      .filter(Boolean);

    if (recipientEmails.length === 0) {
      toast.error("Add at least one recipient email.");
      return;
    }
    if (recipientEmails.length > recipientLimit) {
      toast.error(
        `Your plan allows up to ${recipientLimit} recipient ${recipientLimit === 1 ? "email" : "emails"}.`,
      );
      return;
    }
    if (!timezone.trim()) {
      toast.error("Enter the report timezone.");
      return;
    }

    setSavingReport(true);
    try {
      await fetch(
        `/api/business/${businessSlug}/analytics/scheduled-reports`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            recipientEmails,
            schedule,
            timezone: timezone.trim(),
          }),
        },
      ).then(readJson);
      setRecipients("");
      await settle("Scheduled report created.");
    } catch (error) {
      toast.error("Could not create the scheduled report", {
        description: errorMessage(error),
      });
    } finally {
      setSavingReport(false);
    }
  }

  async function toggleReport(report: ScheduledReportRecord) {
    try {
      await fetch(
        `/api/business/${businessSlug}/analytics/scheduled-reports`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: report.id, enabled: !report.enabled }),
        },
      ).then(readJson);
      await settle(report.enabled ? "Report paused." : "Report resumed.");
    } catch (error) {
      toast.error("Could not update the scheduled report", {
        description: errorMessage(error),
      });
    }
  }

  async function deleteReport(report: ScheduledReportRecord) {
    try {
      await fetch(
        `/api/business/${businessSlug}/analytics/scheduled-reports`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: report.id }),
        },
      ).then(readJson);
      await settle("Scheduled report removed.");
    } catch (error) {
      toast.error("Could not remove the scheduled report", {
        description: errorMessage(error),
      });
    }
  }

  return {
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
  };
}
