"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  PencilRuler,
  Plus,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { MobileHeaderSlot, mobileNavbarIconButtonClassName } from "@/components/shell/mobile-header-slot";
import { DashboardActionsRow, DashboardEmptyState } from "@/components/shared/dashboard-layout";
import { StatusBadge } from "@/components/shared/status-badge";
import {
  Field,
  FieldContent,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  ServicesActionState,
} from "@/features/settings/types";
import { getBusinessServicePath } from "@/features/businesses/routes";
import { useActionStateWithSonner } from "@/hooks/use-action-state-with-sonner";
import { hasFeatureAccess } from "@/lib/plans";
import { getUsageLimit } from "@/lib/plans/usage-limits";
import { FeatureGate } from "@/features/entitlements";
import { useBusinessCheckout } from "@/features/billing/components/business-checkout-provider";
import { UpgradeButton } from "@/features/billing/components/upgrade-button";

import { ArchivedServicesOverlay } from "./services-list-archived-overlay";
import { CreateServiceOverlay } from "./services-list-create-overlay";
import { ServiceRowActions } from "./services-list-row-actions";
import {
  filterServices,
  getActiveServices,
  getArchivedServices,
  getLiveServiceCount,
  getServiceCountLabel,
  getServicesResultLabel,
  sortOptions,
  statusFilterOptions,
  type ServiceSort,
  type ServiceStatusFilter,
  type ServicesListProps,
} from "./services-list-shared";

const initialState: ServicesActionState = {};

export function ServicesList({
  settings,
  createAction,
  unarchiveAction,
  plan,
}: ServicesListProps) {
  const businessCheckout = useBusinessCheckout();
  const [createState, createServiceFormAction, isCreatePending] =
    useActionStateWithSonner(createAction, initialState);
  const [isArchiveDialogOpen, setIsArchiveDialogOpen] = useState(false);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<ServiceStatusFilter>("all");
  const [sort, setSort] = useState<ServiceSort>("name");
  const [, unarchiveServiceFormAction, isUnarchivePending] =
    useActionStateWithSonner(unarchiveAction, initialState);
  const effectivePlan = businessCheckout
    ? businessCheckout.currentPlan
    : plan;
  const nameError = createState.fieldErrors?.name?.[0];
  const activeServices = useMemo(
    () => getActiveServices(settings.services),
    [settings.services],
  );
  const archivedServices = getArchivedServices(settings.services);
  const liveServiceCount = getLiveServiceCount(activeServices);
  const liveServiceLimit = getUsageLimit(effectivePlan, "liveServicesPerBusiness");
  const atServiceLimit =
    liveServiceLimit !== null && liveServiceCount >= liveServiceLimit;
  const canCreateAdditionalServices =
    hasFeatureAccess(effectivePlan, "multipleServices") && !atServiceLimit;
  const serviceCountLabel = getServiceCountLabel(
    liveServiceCount,
    liveServiceLimit,
  );

  const filteredServices = useMemo(
    () => filterServices(activeServices, query, statusFilter, sort),
    [activeServices, query, statusFilter, sort],
  );

  function clearFilters() {
    setQuery("");
    setStatusFilter("all");
    setSort("name");
  }

  const canClear =
    query.trim() !== "" || statusFilter !== "all" || sort !== "name";
  const resultLabel = getServicesResultLabel(
    filteredServices.length,
    activeServices.length,
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Actions row */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {archivedServices.length > 0 ? (
            <ArchivedServicesOverlay
              archivedServices={archivedServices}
              isArchiveDialogOpen={isArchiveDialogOpen}
              isUnarchivePending={isUnarchivePending}
              onArchiveDialogOpenChange={setIsArchiveDialogOpen}
              unarchiveServiceFormAction={unarchiveServiceFormAction}
            />
          ) : null}
          {activeServices.length > 0 || liveServiceLimit !== null ? (
            <p className="truncate text-xs text-muted-foreground">
              {serviceCountLabel}
            </p>
          ) : null}
        </div>

        {canCreateAdditionalServices ? (
          <CreateServiceOverlay
            createServiceFormAction={createServiceFormAction}
            isCreateDialogOpen={isCreateDialogOpen}
            isCreatePending={isCreatePending}
            nameError={nameError}
            onCreateDialogOpenChange={setIsCreateDialogOpen}
          />
        ) : atServiceLimit && businessCheckout ? (
          <MobileHeaderSlot>
            <UpgradeButton
              className={mobileNavbarIconButtonClassName}
              currentPlan={effectivePlan}
              size="sm"
              targetPlan={effectivePlan === "free" ? "pro" : "business"}
              variant="outline"
              userId={businessCheckout.userId}
              businessId={businessCheckout.businessId}
              businessSlug={businessCheckout.businessSlug}
            >
              <Plus data-icon="inline-start" />
              <span className="hidden lg:inline">More services</span>
              <span className="sr-only lg:hidden">
                Upgrade for more live services
              </span>
            </UpgradeButton>
          </MobileHeaderSlot>
        ) : (
          <MobileHeaderSlot>
          <FeatureGate
            variant="action"
            feature="multipleServices"
            plan={effectivePlan}
            description="Create additional services for different offerings or audiences."
          >
            <Button
              aria-label="Create service"
              title="Create service"
              size="sm"
              className={mobileNavbarIconButtonClassName}
              disabled
            >
              <Plus data-icon="inline-start" />
              <span className="hidden lg:inline">Create</span>
            </Button>
          </FeatureGate>
          </MobileHeaderSlot>
        )}
      </div>

      {/* Results */}
      {activeServices.length === 0 ? (
        <DashboardEmptyState
          description="Create a service to publish a page for incoming inquiries."
          icon={PencilRuler}
          title="No active services"
          variant="section"
          action={
            <Button onClick={() => setIsCreateDialogOpen(true)} size="sm">
              <Plus data-icon="inline-start" />
              Create
            </Button>
          }
        />
      ) : (
        <div className="dashboard-table-shell" data-list-card>
          <div className="data-list-toolbar-strip">
            <div className="data-list-toolbar-grid">
              <Field className="min-w-0 flex-1">
                <FieldLabel className="sr-only" htmlFor="service-search">
                  Search services
                </FieldLabel>
                <FieldContent>
                  <Input
                    id="service-search"
                    value={query}
                    onChange={(event) => setQuery(event.currentTarget.value)}
                    placeholder="Search name or slug"
                    aria-label="Search services"
                    autoComplete="off"
                  />
                </FieldContent>
              </Field>
              <Field className="min-w-0 sm:max-w-44">
                <FieldLabel className="sr-only" htmlFor="service-status-filter">
                  Filter services by status
                </FieldLabel>
                <FieldContent>
                  <Combobox
                    id="service-status-filter"
                    value={statusFilter}
                    onValueChange={(value) =>
                      setStatusFilter(value as ServiceStatusFilter)
                    }
                    options={statusFilterOptions}
                    placeholder="All statuses"
                    searchPlaceholder="Search statuses"
                  />
                </FieldContent>
              </Field>
              <Field className="min-w-0 sm:max-w-44">
                <FieldLabel className="sr-only" htmlFor="service-sort">
                  Sort services
                </FieldLabel>
                <FieldContent>
                  <Combobox
                    id="service-sort"
                    value={sort}
                    onValueChange={(value) =>
                      setSort(value as ServiceSort)
                    }
                    options={sortOptions}
                    placeholder="Sort by"
                    searchPlaceholder="Search sorting"
                  />
                </FieldContent>
              </Field>
              <DashboardActionsRow className="data-list-toolbar-actions">
                <Button
                  aria-label="Clear filters"
                  className="size-9 shrink-0 px-0 sm:hidden"
                  disabled={!canClear}
                  onClick={clearFilters}
                  size="icon"
                  title="Clear filters"
                  type="button"
                  variant="ghost"
                >
                  <X />
                </Button>
                <Button
                  className="hidden shrink-0 sm:inline-flex"
                  size="sm"
                  disabled={!canClear}
                  onClick={clearFilters}
                  type="button"
                  variant="ghost"
                >
                  <X data-icon="inline-start" />
                  Clear
                </Button>
              </DashboardActionsRow>
            </div>

            <p className="data-list-toolbar-count">{resultLabel}</p>
          </div>

          {filteredServices.length > 0 ? (
            <>
              {/* Mobile list */}
              <div className="flex flex-col gap-2 p-3 sm:hidden">
                {filteredServices.map((service) => (
                  <Link
                    key={service.id}
                    href={getBusinessServicePath(
                      settings.slug,
                      service.slug,
                    )}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-card px-4 py-3.5 transition-colors hover:bg-muted/40"
                  >
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40 text-muted-foreground">
                      <PencilRuler className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium">{service.name}</p>
                        {service.isDefault ? (
                          <Badge
                            variant="secondary"
                            className="px-1.5 py-0 font-normal text-muted-foreground"
                          >
                            Default
                          </Badge>
                        ) : null}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {service.submittedInquiryCount}{" "}
                        {service.submittedInquiryCount === 1
                          ? "inquiry"
                          : "inquiries"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <StatusBadge
                        tone={service.publicInquiryEnabled ? "success" : "neutral"}
                        label={service.publicInquiryEnabled ? "Active" : "Inactive"}
                      />
                    </div>
                  </Link>
                ))}
              </div>

              {/* Desktop table */}
              <div className="hidden overflow-x-auto no-scrollbar sm:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Service</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Inquiries</TableHead>
                      <TableHead className="w-[60px]" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredServices.map((service) => (
                      <TableRow key={service.id}>
                        <TableCell>
                          <Link
                            href={getBusinessServicePath(
                              settings.slug,
                              service.slug,
                            )}
                            className="group flex items-center gap-3 py-0.5"
                          >
                            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40 text-muted-foreground transition-colors group-hover:border-border group-hover:text-foreground">
                              <PencilRuler className="size-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="truncate font-medium group-hover:underline">
                                  {service.name}
                                </span>
                                {service.isDefault ? (
                                  <Badge
                                    variant="secondary"
                                    className="px-1.5 py-0 font-normal text-muted-foreground"
                                  >
                                    Default
                                  </Badge>
                                ) : null}
                              </div>
                            </div>
                          </Link>
                        </TableCell>
                        <TableCell>
                          <StatusBadge
                            tone={service.publicInquiryEnabled ? "success" : "neutral"}
                            label={service.publicInquiryEnabled ? "Active" : "Inactive"}
                          />
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {service.submittedInquiryCount}
                        </TableCell>
                        <TableCell>
                          <ServiceRowActions
                            settingsSlug={settings.slug}
                            businessName={settings.name}
                            service={service}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          ) : (
            <div className="p-4">
              <DashboardEmptyState
                description="Try another search or clear the filters."
                icon={PencilRuler}
                title="No services match"
                variant="list"
                action={
                  <Button
                    disabled={!canClear}
                    onClick={clearFilters}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <X data-icon="inline-start" />
                    Clear filters
                  </Button>
                }
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
