/**
 * Fields section of the service form: contact fields, sortable project
 * fields with drag-and-drop, limit notices, and the attachment field.
 * Extracted from `service-form.tsx`; all state/handlers stay in the
 * parent via hook returns, threaded through as props.
 */
"use client";

import { AttachmentFieldSection, ContactFieldCard } from "./service-form-cards";
import { ProjectFieldCard } from "./service-form-project-field";
import { useServiceFormDraft } from "./service-form-draft";
import { useProjectFieldActions } from "./service-form-fields";
import {
  getFieldId,
  inquiryProjectFieldsDndContextId,
  inquiryProjectFieldsSortableContextId,
} from "./service-form-utils";

import {
  closestCenter,
  DndContext,
} from "@dnd-kit/core";
import {
  SortableContext,
  rectSortingStrategy,
} from "@dnd-kit/sortable";
import {
  Plus,
} from "lucide-react";

import { FormSection } from "@/components/shared/form-layout";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  FieldError,
  FieldGroup,
} from "@/components/ui/field";
import {
  inquiryContactFieldKeys,
} from "@/features/inquiries/form-config";
import type {
  ServiceSettingsView,
} from "@/features/settings/types";

import type { MutableRefObject } from "react";

export type ServiceFormFieldsSectionProps = {
  settings: ServiceSettingsView;
  businessTypeError: string | undefined;
  configError: string | undefined;
  isFieldInteractionLocked: boolean;
  enteringProjectFieldIds: string[];
  exitingProjectFieldIds: string[];
  projectFieldCardRefs: MutableRefObject<Map<string, HTMLDivElement | null>>;
  projectFieldLabelInputRefs: MutableRefObject<Map<string, HTMLInputElement | null>>;
} & Pick<
  ReturnType<typeof useServiceFormDraft>,
  | "groupLabels"
  | "contactFields"
  | "editableProjectFields"
  | "attachmentField"
  | "isEditingProjectGroupLabel"
  | "projectGroupLabelDraft"
  | "setProjectGroupLabelDraft"
  | "updateContactField"
  | "startEditingProjectGroupLabel"
  | "saveProjectGroupLabel"
  | "cancelProjectGroupLabelEdit"
> & Pick<
  ReturnType<typeof useProjectFieldActions>,
  | "updateProjectField"
  | "moveProjectField"
  | "removeProjectField"
  | "changeCustomFieldType"
  | "setOptionsEditFieldId"
  | "setAddFieldDialogOpen"
  | "hasReachedCustomFieldLimit"
  | "customFieldLimit"
  | "attachmentHelpText"
  | "projectFieldSensors"
  | "handleProjectFieldDragStart"
  | "handleProjectFieldDragCancel"
  | "handleProjectFieldDragEnd"
>;

export function ServiceFormFieldsSection(props: ServiceFormFieldsSectionProps) {
  const {
    settings,
    businessTypeError,
    configError,
    isFieldInteractionLocked,
    enteringProjectFieldIds,
    exitingProjectFieldIds,
    projectFieldCardRefs,
    projectFieldLabelInputRefs,
    groupLabels,
    contactFields,
    editableProjectFields,
    attachmentField,
    isEditingProjectGroupLabel,
    projectGroupLabelDraft,
    setProjectGroupLabelDraft,
    updateContactField,
    startEditingProjectGroupLabel,
    saveProjectGroupLabel,
    cancelProjectGroupLabelEdit,
    updateProjectField,
    moveProjectField,
    removeProjectField,
    changeCustomFieldType,
    setOptionsEditFieldId,
    setAddFieldDialogOpen,
    hasReachedCustomFieldLimit,
    customFieldLimit,
    attachmentHelpText,
    projectFieldSensors,
    handleProjectFieldDragStart,
    handleProjectFieldDragCancel,
    handleProjectFieldDragEnd,
  } = props;

  return (
        <section className="flex flex-col gap-5 sm:gap-6">
          <div className="flex flex-col gap-1.5 sm:px-2">
            <h2 className="font-heading text-lg font-semibold tracking-tight text-foreground">
              Fields
            </h2>
            <p className="text-sm leading-6 text-muted-foreground">
              Drag to reorder. This preview mirrors what customers see on the public inquiry form.
            </p>
          </div>

          {businessTypeError ? (
            <FieldError errors={[{ message: businessTypeError }]} />
          ) : null}

          {configError ? (
            <FieldError errors={[{ message: configError }]} />
          ) : null}

          <Card className="gap-0 border-border/75 bg-card/96">
            <CardHeader className="gap-2 pb-5">
              <CardTitle className="text-2xl">
                {settings.inquiryPageConfig.formTitle}
              </CardTitle>
              {settings.inquiryPageConfig.formDescription ? (
                <p className="text-sm leading-6 text-muted-foreground">
                  {settings.inquiryPageConfig.formDescription}
                </p>
              ) : null}
            </CardHeader>
            <CardContent className="pt-0">
              <div className="form-stack">
                <FormSection title={groupLabels.contact}>
                  <FieldGroup>
                    <div className="grid gap-5 sm:grid-cols-2">
                      {inquiryContactFieldKeys.map((contactKey) => {
                        const field = contactFields[contactKey];
                        if (!field) return null;
                        return (
                          <ContactFieldCard
                            contactKey={contactKey}
                            field={field}
                            isPending={isFieldInteractionLocked}
                            key={contactKey}
                            onUpdate={updateContactField}
                          />
                        );
                      })}
                    </div>
                  </FieldGroup>
                </FormSection>

                <FormSection
                  action={
                    hasReachedCustomFieldLimit ? (
                      // The custom-field count is a usage limit, not a plan
                      // entitlement, so there is no feature to gate on — the
                      // button stays disabled and the limit is spelled out in
                      // the "Field limit reached" notice below.
                      <Button
                        className="w-full sm:w-auto"
                        disabled
                        title={`Your plan supports up to ${customFieldLimit} custom fields per form.`}
                        type="button"
                        variant="outline"
                      >
                        <Plus data-icon="inline-start" />
                        Add field
                      </Button>
                    ) : (
                      <Button
                        className="w-full sm:w-auto"
                        disabled={isFieldInteractionLocked}
                        onClick={() => setAddFieldDialogOpen(true)}
                        type="button"
                        variant="outline"
                      >
                        <Plus data-icon="inline-start" />
                        Add field
                      </Button>
                    )
                  }
                  title={
                    isEditingProjectGroupLabel ? (
                      <input
                        autoFocus
                        className="h-auto w-full bg-transparent px-0 py-0 text-sm font-semibold tracking-tight text-foreground outline-none sm:w-auto sm:min-w-[14rem]"
                        maxLength={40}
                        onBlur={saveProjectGroupLabel}
                        onChange={(event) =>
                          setProjectGroupLabelDraft(event.currentTarget.value)
                        }
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            saveProjectGroupLabel();
                          }

                          if (event.key === "Escape") {
                            event.preventDefault();
                            cancelProjectGroupLabelEdit();
                          }
                        }}
                        value={projectGroupLabelDraft}
                      />
                    ) : (
                      <button
                        className="text-left outline-none transition-colors hover:text-foreground focus-visible:text-foreground"
                        onClick={startEditingProjectGroupLabel}
                        type="button"
                      >
                        {groupLabels.project}
                      </button>
                    )
                  }
                >
                  <FieldGroup>
                    <DndContext
                      collisionDetection={closestCenter}
                      id={inquiryProjectFieldsDndContextId}
                      onDragCancel={handleProjectFieldDragCancel}
                      onDragEnd={handleProjectFieldDragEnd}
                      onDragStart={handleProjectFieldDragStart}
                      sensors={projectFieldSensors}
                    >
                      <SortableContext
                        id={inquiryProjectFieldsSortableContextId}
                        items={editableProjectFields.map((field) => getFieldId(field))}
                        strategy={rectSortingStrategy}
                      >
                        <div className="grid gap-5 sm:grid-cols-2">
                          {editableProjectFields.map((field, index) => {
                            const fieldId = getFieldId(field);

                            return (
                              <ProjectFieldCard
                                cardRef={(node) => {
                                  if (node) {
                                    projectFieldCardRefs.current.set(fieldId, node);
                                    return;
                                  }

                                  projectFieldCardRefs.current.delete(fieldId);
                                }}
                                field={field}
                                index={index}
                                inputRef={(node) => {
                                  if (node) {
                                    projectFieldLabelInputRefs.current.set(fieldId, node);
                                    return;
                                  }

                                  projectFieldLabelInputRefs.current.delete(fieldId);
                                }}
                                isEntering={enteringProjectFieldIds.includes(fieldId)}
                                isExiting={exitingProjectFieldIds.includes(fieldId)}
                                isPending={isFieldInteractionLocked}
                                key={fieldId}
                                onChangeCustomType={changeCustomFieldType}
                                onEditOptions={setOptionsEditFieldId}
                                onMove={moveProjectField}
                                onRemove={removeProjectField}
                                onUpdate={updateProjectField}
                                totalFields={editableProjectFields.length}
                              />
                            );
                          })}
                        </div>
                      </SortableContext>
                    </DndContext>
                  </FieldGroup>

                  {hasReachedCustomFieldLimit ? (
                    <Alert>
                      <AlertTitle>Field limit reached</AlertTitle>
                      <AlertDescription>
                        Your plan supports up to {customFieldLimit} custom
                        fields per form.
                      </AlertDescription>
                    </Alert>
                  ) : editableProjectFields.length <= 2 ? (
                    <p className="text-xs leading-5 text-muted-foreground">
                      Add fields for location, quantity, or preferences.
                    </p>
                  ) : null}
                </FormSection>

                {attachmentField ? (
                  <AttachmentFieldSection
                    helpText={attachmentHelpText}
                    field={attachmentField}
                    isPending={isFieldInteractionLocked}
                    onUpdate={updateProjectField}
                  />
                ) : null}
              </div>
            </CardContent>
          </Card>
        </section>
  );
}
