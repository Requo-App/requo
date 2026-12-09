"use client";

/** Shared types and filter/sort catalogues for the services list. */

import type {
  ServiceDangerActionState,
  ServicesActionState,
  ServicesSettingsView,
} from "@/features/settings/types";
import type { PlanTier as plan } from "@/lib/plans/plans";

export type ServicesListProps = {
  settings: ServicesSettingsView;
  createAction: (
    state: ServicesActionState,
    formData: FormData,
  ) => Promise<ServicesActionState>;
  unarchiveAction: (
    state: ServiceDangerActionState,
    formData: FormData,
  ) => Promise<ServiceDangerActionState>;
  plan: plan;
};

export type ServiceStatusFilter = "all" | "active" | "inactive";
export type ServiceSort = "name" | "newest" | "most-inquiries";

export const statusFilterOptions = [
  { label: "All statuses", value: "all" },
  { label: "Active", value: "active" },
  { label: "Inactive", value: "inactive" },
];

export type ServicesListService = ServicesListProps["settings"]["services"][number];

export function getActiveServices(
  services: readonly ServicesListService[],
): ServicesListService[] {
  return services.filter((service) => !service.archivedAt);
}

export function getArchivedServices(
  services: readonly ServicesListService[],
): ServicesListService[] {
  return services.filter((service) => service.archivedAt);
}

export function getLiveServiceCount(
  activeServices: readonly ServicesListService[],
): number {
  return activeServices.reduce(
    (count, service) => (service.publicInquiryEnabled ? count + 1 : count),
    0,
  );
}

export function getServiceCountLabel(
  liveServiceCount: number,
  liveServiceLimit: number | null,
): string {
  return liveServiceLimit === null
    ? `${liveServiceCount} ${liveServiceCount === 1 ? "live service" : "live services"}`
    : `${liveServiceCount} of ${liveServiceLimit} live services`;
}

export function filterServices(
  activeServices: readonly ServicesListService[],
  query: string,
  statusFilter: ServiceStatusFilter,
  sort: ServiceSort,
): ServicesListService[] {
  const trimmedQuery = query.trim().toLowerCase();
  const matches =
    statusFilter === "all"
      ? activeServices
      : activeServices.filter((service) =>
          statusFilter === "active"
            ? service.publicInquiryEnabled
            : !service.publicInquiryEnabled,
        );
  const searched = trimmedQuery
    ? matches.filter((service) =>
        `${service.name} ${service.slug}`.toLowerCase().includes(trimmedQuery),
      )
    : matches;
  return [...searched].sort((a, b) => {
    switch (sort) {
      case "newest":
        return (
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      case "most-inquiries":
        return b.submittedInquiryCount - a.submittedInquiryCount;
      case "name":
      default:
        return a.name.localeCompare(b.name);
    }
  });
}

export function getServicesResultLabel(
  filteredCount: number,
  activeCount: number,
): string {
  return `${filteredCount} of ${activeCount} ${activeCount === 1 ? "service" : "services"}`;
}

export const sortOptions = [
  { label: "Name A–Z", value: "name" },
  { label: "Newest first", value: "newest" },
  { label: "Most inquiries", value: "most-inquiries" },
];

