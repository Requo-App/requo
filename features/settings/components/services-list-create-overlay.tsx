"use client";

/** Create-service overlay trigger + dialog, portaled into the mobile header slot. */

import {
  Plus,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { MobileHeaderSlot, mobileNavbarIconButtonClassName } from "@/components/shell/mobile-header-slot";
import {
  ResponsiveOverlay,
  ResponsiveOverlayBody,
  ResponsiveOverlayContent,
  ResponsiveOverlayDescription,
  ResponsiveOverlayFooter,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
  ResponsiveOverlayTrigger,
} from "@/components/ui/responsive-overlay";
import {
  Field,
  FieldContent,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

import type { Dispatch, SetStateAction } from "react";
export function CreateServiceOverlay({
  isCreateDialogOpen,
  onCreateDialogOpenChange,
  createServiceFormAction,
  isCreatePending,
  nameError,
}: {
  isCreateDialogOpen: boolean;
  onCreateDialogOpenChange: Dispatch<SetStateAction<boolean>>;
  createServiceFormAction: (formData: FormData) => void;
  isCreatePending: boolean;
  nameError: string | undefined;
}) {
  return (
            <MobileHeaderSlot>
            <ResponsiveOverlay
              open={isCreateDialogOpen}
              onOpenChange={onCreateDialogOpenChange}
            >
              <ResponsiveOverlayTrigger asChild>
                <Button
                  aria-label="Create service"
                  title="Create service"
                  size="sm"
                  className={mobileNavbarIconButtonClassName}
                >
                  <Plus data-icon="inline-start" />
                  <span className="hidden lg:inline">Create</span>
                </Button>
              </ResponsiveOverlayTrigger>
              <ResponsiveOverlayContent className="sm:max-w-md">
                <ResponsiveOverlayHeader>
                  <ResponsiveOverlayTitle>Create service</ResponsiveOverlayTitle>
                  <ResponsiveOverlayDescription>
                    Add a new service and its public page for this business.
                  </ResponsiveOverlayDescription>
                </ResponsiveOverlayHeader>

                <form action={createServiceFormAction}>
                  <ResponsiveOverlayBody>
                    <FieldGroup>
                      <Field data-invalid={Boolean(nameError) || undefined}>
                        <FieldLabel htmlFor="service-create-name">
                          Service name
                        </FieldLabel>
                        <FieldContent>
                          <Input
                            aria-invalid={Boolean(nameError) || undefined}
                            autoComplete="off"
                            disabled={isCreatePending}
                            id="service-create-name"
                            maxLength={80}
                            minLength={2}
                            name="name"
                            placeholder="Wholesale request"
                            required
                          />
                          <FieldError
                            errors={
                              nameError ? [{ message: nameError }] : undefined
                            }
                          />
                        </FieldContent>
                      </Field>
                    </FieldGroup>
                  </ResponsiveOverlayBody>

                  <ResponsiveOverlayFooter>
                    <Button
                      onClick={() => onCreateDialogOpenChange(false)}
                      type="button"
                      variant="outline"
                    >
                      Cancel
                    </Button>
                    <Button disabled={isCreatePending} type="submit">
                      {isCreatePending ? (
                        <>
                          <Spinner
                            data-icon="inline-start"
                            aria-hidden="true"
                          />
                          Creating...
                        </>
                      ) : (
                        <>
                          <Plus data-icon="inline-start" />
                          Create
                        </>
                      )}
                    </Button>
                  </ResponsiveOverlayFooter>
                </form>
              </ResponsiveOverlayContent>
            </ResponsiveOverlay>
            </MobileHeaderSlot>
  );
}
