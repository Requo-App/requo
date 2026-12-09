"use client";

import { useProjectFieldAnimations } from "./service-form-animations";
import { useServiceFormDraft } from "./service-form-draft";
import { useProjectFieldActions } from "./service-form-fields";
import { AddFieldDialog, OptionsEditDialog } from "./service-form-dialogs";
import { ServiceFormFieldsSection } from "./service-form-fields-section";
import {
  MAX_CUSTOM_FIELD_OPTIONS,
  clearProjectFieldTimers,
} from "./service-form-utils";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Eye,
} from "lucide-react";

import { FloatingFormActions } from "@/components/shared/floating-form-actions";
import { useDeferredRefresh } from "@/hooks/use-deferred-refresh";
import { useActionStateWithSonner } from "@/hooks/use-action-state-with-sonner";
import { Button } from "@/components/ui/button";
import type {
  ServiceActionState,
  ServicePreviewDraft,
  ServiceSettingsView,
} from "@/features/settings/types";



type ServiceFormProps = {
  saveAction: (
    state: ServiceActionState,
    formData: FormData,
  ) => Promise<ServiceActionState>;
  onDraftChange: (draft: ServicePreviewDraft) => void;
  onPreview: () => void;
  draft: ServicePreviewDraft;
  isActive: boolean;
  settings: ServiceSettingsView;
};

const initialState: ServiceActionState = {};

export function ServiceForm({
  saveAction,
  onDraftChange,
  onPreview,
  draft,
  isActive,
  settings,
}: ServiceFormProps) {
  const { scheduleRefresh } = useDeferredRefresh();
  const [saveState, saveFormAction, isSavePending] =
    useActionStateWithSonner(saveAction, initialState);
  const formRef = useRef<HTMLFormElement>(null);
  const projectFieldLabelInputRefs = useRef(new Map<string, HTMLInputElement | null>());
  const projectFieldCardRefs = useRef(new Map<string, HTMLDivElement | null>());
  const projectFieldRectsRef = useRef(new Map<string, DOMRect>());
  const projectFieldAnimationsRef = useRef(new Map<string, Animation>());
  const projectFieldTimeoutsRef = useRef<number[]>([]);
  const skipNextProjectFieldLayoutAnimationRef = useRef(false);

  function resetProjectFieldAnimations() {
    for (const animation of projectFieldAnimationsRef.current.values()) {
      animation.cancel();
    }

    projectFieldAnimationsRef.current.clear();
  }

  const resetAnimationsAndTimers = useCallback(() => {
    clearProjectFieldTimers(projectFieldTimeoutsRef);
    projectFieldRectsRef.current = new Map();
    resetProjectFieldAnimations();
  }, []);

  const {
    normalizedSettingsConfig,
    contactFields,
    setContactFields,
    projectFields,
    setProjectFields,
    groupLabels,
    setGroupLabels,
    isEditingProjectGroupLabel,
    setIsEditingProjectGroupLabel,
    projectGroupLabelDraft,
    setProjectGroupLabelDraft,
    enteringProjectFieldIds,
    setEnteringProjectFieldIds,
    exitingProjectFieldIds,
    setExitingProjectFieldIds,
    pendingProjectFieldFocusId,
    setPendingProjectFieldFocusId,
    activeProjectFields,
    editableProjectFields,
    attachmentField,
    serializedConfig,
    hasUnsavedChanges,
    updateContactField,
    startEditingProjectGroupLabel,
    saveProjectGroupLabel,
    cancelProjectGroupLabelEdit,
  } = useServiceFormDraft({
    draft,
    settings,
    isActive,
    onDraftChange,
    onResetAnimations: resetAnimationsAndTimers,
  });
  const { prefersReducedMotion } = useProjectFieldAnimations({
    projectFields,
    projectFieldCardRefs,
    projectFieldRectsRef,
    projectFieldAnimationsRef,
    projectFieldTimeoutsRef,
    skipNextProjectFieldLayoutAnimationRef,
  });
  const {
    addFieldDialogOpen,
    setAddFieldDialogOpen,
    optionsEditFieldId,
    setOptionsEditFieldId,
    optionsEditField,
    updateProjectField,
    moveProjectField,
    removeProjectField,
    addCustomField,
    changeCustomFieldType,
    updateCustomFieldOption,
    addCustomFieldOption,
    removeCustomFieldOption,
    customFieldLimit,
    hasReachedCustomFieldLimit,
    attachmentHelpText,
    projectFieldSensors,
    handleProjectFieldDragStart,
    handleProjectFieldDragCancel,
    handleProjectFieldDragEnd,
  } = useProjectFieldActions({
    projectFields,
    activeProjectFields,
    setProjectFields,
    setEnteringProjectFieldIds,
    setExitingProjectFieldIds,
    setPendingProjectFieldFocusId,
    exitingProjectFieldIds,
    pendingProjectFieldFocusId,
    plan: settings.plan,
    prefersReducedMotion,
    skipNextProjectFieldLayoutAnimationRef,
    projectFieldTimeoutsRef,
    projectFieldLabelInputRefs,
    onResetAnimations: resetProjectFieldAnimations,
  });

  useEffect(() => {
    if (!saveState.success) {
      return;
    }

    // Refresh to pull normalized config from the server, so
    // "unsaved changes" clears and public form previews update.
    scheduleRefresh();
  }, [scheduleRefresh, saveState.success]);

  const [shouldRenderFloatingActions, setShouldRenderFloatingActions] = useState(false);
  const [floatingActionsState, setFloatingActionsState] = useState<"open" | "closed">(
    "closed",
  );
  useEffect(() => {
    if (hasUnsavedChanges) {
      queueMicrotask(() => {
        setShouldRenderFloatingActions(true);
        setFloatingActionsState("open");
      });
      return;
    }

    queueMicrotask(() => {
      setFloatingActionsState("closed");
    });
    const timeout = window.setTimeout(
      () => setShouldRenderFloatingActions(false),
      prefersReducedMotion ? 0 : 180,
    );
    return () => window.clearTimeout(timeout);
  }, [hasUnsavedChanges, prefersReducedMotion]);



  const configError = saveState.fieldErrors?.inquiryFormConfig?.[0];
  const businessTypeError = saveState.fieldErrors?.businessType?.[0];

  function handleCancelChanges() {
    formRef.current?.reset();
    clearProjectFieldTimers(projectFieldTimeoutsRef);
    setGroupLabels(normalizedSettingsConfig.groupLabels);
    setContactFields(normalizedSettingsConfig.contactFields);
    setProjectFields(normalizedSettingsConfig.projectFields);
    setIsEditingProjectGroupLabel(false);
    setEnteringProjectFieldIds([]);
    setExitingProjectFieldIds([]);
    setPendingProjectFieldFocusId(null);
    setOptionsEditFieldId(null);
    setAddFieldDialogOpen(false);
  }


  const isFieldInteractionLocked = isSavePending || exitingProjectFieldIds.length > 0;



  return (
    <>
      <form
        action={saveFormAction}
        className="form-stack pb-28"
        ref={formRef}
      >
        <input name="businessType" type="hidden" value={settings.businessType} />
        <input name="inquiryFormConfig" type="hidden" value={serializedConfig} />

        <ServiceFormFieldsSection
          settings={settings}
          businessTypeError={businessTypeError}
          configError={configError}
          isFieldInteractionLocked={isFieldInteractionLocked}
          enteringProjectFieldIds={enteringProjectFieldIds}
          exitingProjectFieldIds={exitingProjectFieldIds}
          projectFieldCardRefs={projectFieldCardRefs}
          projectFieldLabelInputRefs={projectFieldLabelInputRefs}
          groupLabels={groupLabels}
          contactFields={contactFields}
          editableProjectFields={editableProjectFields}
          attachmentField={attachmentField}
          isEditingProjectGroupLabel={isEditingProjectGroupLabel}
          projectGroupLabelDraft={projectGroupLabelDraft}
          setProjectGroupLabelDraft={setProjectGroupLabelDraft}
          updateContactField={updateContactField}
          startEditingProjectGroupLabel={startEditingProjectGroupLabel}
          saveProjectGroupLabel={saveProjectGroupLabel}
          cancelProjectGroupLabelEdit={cancelProjectGroupLabelEdit}
          updateProjectField={updateProjectField}
          moveProjectField={moveProjectField}
          removeProjectField={removeProjectField}
          changeCustomFieldType={changeCustomFieldType}
          setOptionsEditFieldId={setOptionsEditFieldId}
          setAddFieldDialogOpen={setAddFieldDialogOpen}
          hasReachedCustomFieldLimit={hasReachedCustomFieldLimit}
          customFieldLimit={customFieldLimit}
          attachmentHelpText={attachmentHelpText}
          projectFieldSensors={projectFieldSensors}
          handleProjectFieldDragStart={handleProjectFieldDragStart}
          handleProjectFieldDragCancel={handleProjectFieldDragCancel}
          handleProjectFieldDragEnd={handleProjectFieldDragEnd}
        />

        <FloatingFormActions
          className="max-w-4xl"
          disableSubmit={exitingProjectFieldIds.length > 0}
          extraAction={
            <Button
              className="w-full sm:w-auto"
              disabled={isSavePending}
              onClick={onPreview}
              type="button"
              variant="outline"
            >
              <Eye data-icon="inline-start" />
              Preview
            </Button>
          }
          isPending={isSavePending}
          onCancel={handleCancelChanges}
          stackActionsOnMobile
          state={floatingActionsState}
          visible={shouldRenderFloatingActions}
        />
      </form>

      <AddFieldDialog
        disabled={isFieldInteractionLocked || hasReachedCustomFieldLimit}
        onOpenChange={setAddFieldDialogOpen}
        onSelectType={(fieldType) => {
          addCustomField(fieldType);
          setAddFieldDialogOpen(false);
        }}
        open={addFieldDialogOpen}
      />

      <OptionsEditDialog
        field={optionsEditField}
        isPending={isFieldInteractionLocked}
        maxOptions={MAX_CUSTOM_FIELD_OPTIONS}
        onAddOption={addCustomFieldOption}
        onOpenChange={(open) => {
          if (!open) setOptionsEditFieldId(null);
        }}
        onRemoveOption={removeCustomFieldOption}
        onUpdateOption={updateCustomFieldOption}
        open={optionsEditFieldId !== null}
      />
    </>
  );
}


