/** Stored-file seed data, file-kind classification, and display constants. */
"use client";

import { formatFileSize } from "@/components/shared/file-upload";

/**

/* ------------------------------------------------------------------ files */

export type FileKind = "document" | "spreadsheet" | "video";

export const FILE_ICONS: Record<FileKind, { light: string; dark?: string }> = {
  document: {
    light: "/ai-chat/plugin-documents.svg",
    dark: "/ai-chat/plugin-documents-dark.svg",
  },
  spreadsheet: { light: "/ai-chat/plugin-spreadsheets.svg" },
  video: { light: "/ai-chat/plugin-videos.svg" },
};

export const KIND_LABELS: Record<FileKind, string> = {
  document: "Documents",
  spreadsheet: "Spreadsheets",
  video: "Videos",
};

export interface StoredFile {
  id: string;
  name: string;
  kind: FileKind;
  /** Display label, e.g. "May 11, 2026". */
  uploadedOn: string;
  /** Epoch-ish ordinal used for the Modified sort (bigger = newer). */
  uploadedStamp: number;
  sizeLabel: string;
  bytes: number;
  selected?: boolean;
}

export function kindForFile(name: string): FileKind {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "xlsx") return "spreadsheet";
  if (["mp4", "mov", "webm"].includes(ext)) return "video";
  return "document";
}

/** mulberry32 — deterministic PRNG so the mock inventory is stable across
 *  renders/SSR (same recipe as the customers table). */
function makeRng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GENERATED_NAMES = [
  "Invoice", "Contract", "Payroll Sheet", "Quarterly report", "Pitch deck",
  "Budget plan", "Onboarding video", "Team photo", "Meeting notes", "Roadmap",
];
export const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** 1,262 files — the toolbar's "Stored in 1,262 files" is the real count of
 *  this inventory. The first five rows pin the exact examples (names, dates,
 *  sizes, selection); the rest are generated. */
export const STORED_FILES: StoredFile[] = (() => {
  const pinned: Array<Omit<StoredFile, "id" | "uploadedStamp">> = [
    { name: "Invoice 1", kind: "document", uploadedOn: "May 11, 2026", sizeLabel: "4 MB", bytes: 4 * 1024 * 1024 },
    { name: "Payroll Sheet", kind: "spreadsheet", uploadedOn: "May 11, 2026", sizeLabel: "539 KB", bytes: 539 * 1024, selected: true },
    { name: "Welcome video", kind: "video", uploadedOn: "May 11, 2026", sizeLabel: "36 MB", bytes: 36 * 1024 * 1024 },
    { name: "Payroll Sheet", kind: "spreadsheet", uploadedOn: "May 11, 2026", sizeLabel: "539 KB", bytes: 539 * 1024, selected: true },
    { name: "Invoice 1", kind: "document", uploadedOn: "May 11, 2026", sizeLabel: "4 MB", bytes: 4 * 1024 * 1024 },
  ];

  const rng = makeRng(26);
  const pick = <T,>(arr: T[]) => arr[Math.floor(rng() * arr.length)];
  const kinds: FileKind[] = ["document", "document", "spreadsheet", "video"];
  const total = 1262;

  return Array.from({ length: total }, (_, i): StoredFile => {
    if (i < pinned.length) {
      return { ...pinned[i], id: `file-${i}`, uploadedStamp: total - i };
    }
    const kind = pick(kinds);
    const bytes = Math.floor(
      kind === "video" ? (4 + rng() * 60) * 1024 * 1024 : 40 * 1024 + rng() * 7 * 1024 * 1024,
    );
    const month = Math.floor(rng() * 5); // Jan–May 2026, before the pinned rows
    const day = 1 + Math.floor(rng() * 28);
    return {
      id: `file-${i}`,
      name: `${pick(GENERATED_NAMES)} ${1 + Math.floor(rng() * 40)}`,
      kind,
      uploadedOn: `${MONTH_LABELS[month]} ${day}, 2026`,
      uploadedStamp: total - i,
      sizeLabel: formatFileSize(bytes),
      bytes,
    };
  });
})();

/* ------------------------------------------------------------------- table */

