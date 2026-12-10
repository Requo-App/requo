"use client";

import { useEffect, useRef, useState } from "react";

import type {
  DashboardQuoteLibraryEntry,
  QuoteEditorValues,
} from "@/features/quotes/types";
import type { AiQuoteDraft, AiQuoteReadiness } from "@/features/quote-drafting/types";

import type { EditorLineItem } from "./types";
import { normalizeQuoteEditorValues } from "./utils";

/** All quote-editor field state, initialized from the server-provided values. */
export function useQuoteEditorValues(initialValues: QuoteEditorValues) {
  const [title, setTitle] = useState(initialValues.title);
  const [customerName, setCustomerName] = useState(initialValues.customerName);
  const [customerEmail, setCustomerEmail] = useState(initialValues.customerEmail ?? "");
  const [customerContactMethod, setCustomerContactMethod] = useState(initialValues.customerContactMethod);
  const [customerContactHandle, setCustomerContactHandle] = useState(initialValues.customerContactHandle);
  const [notes, setNotes] = useState(initialValues.notes);
  const [terms, setTerms] = useState(initialValues.terms);
  const [validUntil, setValidUntil] = useState(initialValues.validUntil);
  const [discount, setDiscount] = useState(initialValues.discount);
  const [discountType, setDiscountType] = useState(initialValues.discountType);
  const [tax, setTax] = useState(initialValues.tax);
  const [taxType, setTaxType] = useState(initialValues.taxType);
  const [taxLabel, setTaxLabel] = useState(initialValues.taxLabel);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [items, setItems] = useState<EditorLineItem[]>(
    initialValues.items.map((item) => ({ ...item })),
  );
  const [aiMissingInfo, setAiMissingInfo] = useState<
    AiQuoteDraft["missingInfo"]
  >([]);
  const [aiReadiness, setAiReadiness] = useState<AiQuoteReadiness | null>(null);
  const [aiGenerationId, setAiGenerationId] = useState<string | null>(null);
  const [aiClarificationMessage, setAiClarificationMessage] = useState<
    string | null
  >(null);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [libraryInitialTab, setLibraryInitialTab] = useState<string | null>(null);
  const [hasLoadedLibrary, setHasLoadedLibrary] = useState(false);
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [pendingTemplateEntry, setPendingTemplateEntry] = useState<DashboardQuoteLibraryEntry | null>(null);
  const [savedValues, setSavedValues] = useState(() =>
    normalizeQuoteEditorValues(initialValues),
  );
  const submittedValuesRef = useRef<QuoteEditorValues>(
    normalizeQuoteEditorValues(initialValues),
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPrefersReducedMotion(mediaQuery.matches);
    update();
    mediaQuery.addEventListener("change", update);
    return () => mediaQuery.removeEventListener("change", update);
  }, []);

  return {
    aiClarificationMessage,
    aiGenerationId,
    aiMissingInfo,
    aiReadiness,
    customerContactHandle,
    customerContactMethod,
    customerEmail,
    customerName,
    discount,
    discountType,
    hasLoadedLibrary,
    isAiGenerating,
    isLibraryOpen,
    items,
    libraryInitialTab,
    notes,
    pendingTemplateEntry,
    prefersReducedMotion,
    savedValues,
    setAiClarificationMessage,
    setAiGenerationId,
    setAiMissingInfo,
    setAiReadiness,
    setCustomerContactHandle,
    setCustomerContactMethod,
    setCustomerEmail,
    setCustomerName,
    setDiscount,
    setDiscountType,
    setHasLoadedLibrary,
    setIsAiGenerating,
    setIsLibraryOpen,
    setItems,
    setLibraryInitialTab,
    setNotes,
    setPendingTemplateEntry,
    setPrefersReducedMotion,
    setSavedValues,
    setTax,
    setTaxLabel,
    setTaxType,
    setTerms,
    setTitle,
    setValidUntil,
    submittedValuesRef,
    tax,
    taxLabel,
    taxType,
    terms,
    title,
    validUntil,
  };
}

export type QuoteEditorValuesState = ReturnType<typeof useQuoteEditorValues>;
