"use client";

/**
 * Service-form draft state: contact/project/group-label config state,
 * serialization + unsaved-change detection, preview draft propagation,
 * activation reset when the draft prop changes while becoming active,
 * and the project-field entering/exiting animation state.
 */

import { useEffect, useMemo, useRef, useState } from "react";

import {
  getNormalizedInquiryFormConfig,
  type InquiryContactFieldConfig,
  type InquiryContactFieldKey,
  type InquiryFormConfig,
  type InquiryFormSystemFieldDefinition,
} from "@/features/inquiries/form-config";
import type {
  ServicePreviewDraft,
  ServiceSettingsView,
} from "@/features/settings/types";

import { draftMatchesState, getFieldId } from "./service-form-utils";

export function useServiceFormDraft(args: {
  draft: ServicePreviewDraft;
  settings: ServiceSettingsView;
  isActive: boolean;
  onDraftChange: (draft: ServicePreviewDraft) => void;
  onResetAnimations: () => void;
}) {
  const { draft, settings, isActive, onDraftChange, onResetAnimations } = args;
  const wasActiveRef = useRef(isActive);
  const normalizedSettingsConfig = useMemo(
    () =>
      getNormalizedInquiryFormConfig(settings.inquiryFormConfig, {
        businessType: settings.businessType,
      }),
    [settings.businessType, settings.inquiryFormConfig],
  );
  const [contactFields, setContactFields] = useState(draft.inquiryFormConfig.contactFields);
  const [projectFields, setProjectFields] = useState(draft.inquiryFormConfig.projectFields);
  const [groupLabels, setGroupLabels] = useState(draft.inquiryFormConfig.groupLabels);
  const [isEditingProjectGroupLabel, setIsEditingProjectGroupLabel] = useState(false);
  const [projectGroupLabelDraft, setProjectGroupLabelDraft] = useState(
    draft.inquiryFormConfig.groupLabels.project,
  );
  const [enteringProjectFieldIds, setEnteringProjectFieldIds] = useState<string[]>([]);
  const [exitingProjectFieldIds, setExitingProjectFieldIds] = useState<string[]>([]);
  const [pendingProjectFieldFocusId, setPendingProjectFieldFocusId] = useState<
    string | null
  >(null);

  const activeProjectFields = useMemo(
    () =>
      exitingProjectFieldIds.length === 0
        ? projectFields
        : projectFields.filter(
            (field) => !exitingProjectFieldIds.includes(getFieldId(field)),
          ),
    [exitingProjectFieldIds, projectFields],
  );
  const editableProjectFields = useMemo(
    () =>
      projectFields.filter(
        (field) =>
          !(field.kind === "system" && field.key === "attachment"),
      ),
    [projectFields],
  );
  const attachmentField = useMemo(
    () =>
      projectFields.find(
        (field): field is InquiryFormSystemFieldDefinition =>
          field.kind === "system" && field.key === "attachment",
      ) ?? null,
    [projectFields],
  );
  const serializedConfig = JSON.stringify({
    version: 1,
    businessType: settings.businessType,
    groupLabels,
    contactFields,
    projectFields: activeProjectFields,
  } satisfies InquiryFormConfig);
  const initialSerializedConfig = useMemo(
    () =>
      JSON.stringify({
        version: 1,
        businessType: settings.businessType,
        groupLabels: normalizedSettingsConfig.groupLabels,
        contactFields: normalizedSettingsConfig.contactFields,
        projectFields: normalizedSettingsConfig.projectFields,
      } satisfies InquiryFormConfig),
    [
      settings.businessType,
      normalizedSettingsConfig.contactFields,
      normalizedSettingsConfig.groupLabels,
      normalizedSettingsConfig.projectFields,
    ],
  );

  const hasUnsavedChanges = serializedConfig !== initialSerializedConfig;
  const previewDraft = useMemo(
    () => ({
      businessType: settings.businessType,
      serviceName: settings.serviceName,
      serviceSlug: settings.serviceSlug,
      inquiryFormConfig: {
        version: 1,
        businessType: settings.businessType,
        groupLabels,
        contactFields,
        projectFields: activeProjectFields,
      } satisfies InquiryFormConfig,
      inquiryPageConfig: settings.inquiryPageConfig,
    }),
    [
      activeProjectFields,
      contactFields,
      groupLabels,
      settings.inquiryPageConfig,
      settings.businessType,
      settings.serviceName,
      settings.serviceSlug,
    ],
  );

  useEffect(() => {
    if (!isActive) {
      return;
    }

    onDraftChange(previewDraft);
  }, [isActive, onDraftChange, previewDraft]);

  useEffect(() => {
    if (!isActive || wasActiveRef.current) {
      wasActiveRef.current = isActive;
      return;
    }

    wasActiveRef.current = isActive;

    if (draftMatchesState({ draft, previewDraft })) {
      return;
    }

    queueMicrotask(() => {
      onResetAnimations();
      setContactFields(draft.inquiryFormConfig.contactFields);
      setProjectFields(draft.inquiryFormConfig.projectFields);
      setGroupLabels(draft.inquiryFormConfig.groupLabels);
      setProjectGroupLabelDraft(draft.inquiryFormConfig.groupLabels.project);
      setIsEditingProjectGroupLabel(false);
      setEnteringProjectFieldIds([]);
      setExitingProjectFieldIds([]);
      setPendingProjectFieldFocusId(null);
    });
  }, [draft, isActive, previewDraft, onResetAnimations]);

  function updateContactField(
    contactKey: InquiryContactFieldKey,
    patch: Partial<InquiryContactFieldConfig>,
  ) {
    setContactFields((currentFields) => ({
      ...currentFields,
      [contactKey]: {
        ...currentFields[contactKey],
        ...patch,
      },
    }));
  }

  function startEditingProjectGroupLabel() {
    setProjectGroupLabelDraft(groupLabels.project);
    setIsEditingProjectGroupLabel(true);
  }

  function saveProjectGroupLabel() {
    const trimmed = projectGroupLabelDraft.trim();

    if (!trimmed) {
      cancelProjectGroupLabelEdit();
      return;
    }

    setGroupLabels((current) => ({ ...current, project: trimmed }));
    setProjectGroupLabelDraft(trimmed);
    setIsEditingProjectGroupLabel(false);
  }

  function cancelProjectGroupLabelEdit() {
    setProjectGroupLabelDraft(groupLabels.project);
    setIsEditingProjectGroupLabel(false);
  }

  return {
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
    previewDraft,
    updateContactField,
    startEditingProjectGroupLabel,
    saveProjectGroupLabel,
    cancelProjectGroupLabelEdit,
  };
}
