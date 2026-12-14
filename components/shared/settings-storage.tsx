"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  RiDeleteBin6Line,
  RiSearchLine,
} from "@remixicon/react";
import { Chip } from "@/components/shared/chip";
import { Checkbox } from "@/components/shared/checkbox";
import { FileUpload, formatFileSize } from "@/components/shared/file-upload";
import { InputBase } from "@/components/shared/input";
import { Pagination } from "@/components/shared/pagination";
import { Select, SelectItem } from "@/components/shared/select";

import {
  KIND_LABELS,
  STORED_FILES,
  kindForFile,
  type FileKind,
  type StoredFile,
} from "./settings-storage-data";
import {
  AnimatedRow,
  PER_PAGE,
  ROW_EXIT_DURATION_MS,
  RowActionButton,
  RowMoreMenu,
  SortableHeader,
  StoredFileIcon,
  type RowAnimationPhase,
  type SortKey,
  type SortState,
} from "./settings-storage-rows";

/**
 * The settings modal's Storage page: file dropzone plus stored-files table.
 *
 * Dropzone (533×164, radius/2xl):
 *   default    secondary bg, 2px DASHED checkbox-default border, 40px
 *              quaternary circle with a white 24px upload icon, "Drag and
 *              drop to upload or select" (Body 1/Medium, "select" in blue)
 *              over "PDF, JPG, PNG or XLSX (max 8 MB)" (Body 2/Regular,
 *              tertiary text).
 *   uploading  white bg; the border becomes the progress indicator: a 2px
 *              default track with a blue-400 stroke tracing the rounded-rect
 *              perimeter clockwise from top-center, plus a blue-400 radius/md
 *              badge straddling the top border with the percentage (Caption
 *              1/Medium, white). Content: 40px white/1px-bordered circle with
 *              the file-type icon, the file name (Body 1/Medium) and
 *              "Uploading N MB…" (Body 2/Regular).
 *   complete   same, ring closed at 100%, copy "Uploaded successfully!" —
 *              held briefly, then everything transitions back to default
 *              and the file lands at the top of the table below.
 *
 * Every phase change cross-fades: outgoing content slides up 10px while
 * fading/blurring out, incoming settles in from -10px — nothing snaps.
 * The upload itself is front-end-only (simulated progress, max 8 MB).
 *
 * The table below is the standard table recipe (same chrome as the
 * dashboard's customers table): toolbar with live filters/search, sortable
 * columns, row selection, per-row delete + a ⋮ dropdown, pagination.
 */

export function SettingsStorage() {
  const [files, setFiles] = useState<StoredFile[]>(STORED_FILES);
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(STORED_FILES.filter((f) => f.selected).map((f) => f.id)),
  );
  const [page, setPage] = useState(1);
  const [kindFilter, setKindFilter] = useState("all");
  const [recency, setRecency] = useState<"newest" | "oldest">("newest");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortState>(null);
  // The row that just arrived from the dropzone — its table row plays the
  // grow-in entrance; cleared once the animation has run so pagination
  // round-trips don't replay it.
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(() => new Set());
  const justAddedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const deleteTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  useEffect(
    () => () => {
      if (justAddedTimer.current) clearTimeout(justAddedTimer.current);
      for (const timer of deleteTimers.current.values()) clearTimeout(timer);
      deleteTimers.current.clear();
    },
    [],
  );

  const onSort = (key: SortKey) => {
    setSort((prev) => {
      if (!prev || prev.key !== key) return { key, dir: "asc" };
      if (prev.dir === "asc") return { key, dir: "desc" };
      return null;
    });
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = files.filter(
      (f) =>
        (kindFilter === "all" || f.kind === kindFilter) &&
        (q === "" || f.name.toLowerCase().includes(q)),
    );
    if (sort) {
      const { key, dir } = sort;
      rows.sort((a, b) => {
        const cmp =
          key === "name"
            ? a.name.localeCompare(b.name)
            : key === "bytes"
              ? a.bytes - b.bytes
              : a.uploadedStamp - b.uploadedStamp;
        return dir === "asc" ? cmp : -cmp;
      });
    } else {
      rows.sort((a, b) =>
        recency === "newest" ? b.uploadedStamp - a.uploadedStamp : a.uploadedStamp - b.uploadedStamp,
      );
    }
    return rows;
  }, [files, kindFilter, query, sort, recency]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const rows = filtered.slice((currentPage - 1) * PER_PAGE, currentPage * PER_PAGE);

  const selectedOnPage = rows.filter((f) => selected.has(f.id)).length;
  const allOnPageSelected = rows.length > 0 && selectedOnPage === rows.length;
  const someOnPageSelected = selectedOnPage > 0 && !allOnPageSelected;

  const toggleRow = (id: string, isSelected: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (isSelected) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const toggleAllOnPage = (isSelected: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const f of rows) {
        if (isSelected) next.add(f.id);
        else next.delete(f.id);
      }
      return next;
    });
  };

  const deleteFile = (id: string) => {
    if (deleteTimers.current.has(id)) return;
    setDeletingIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    deleteTimers.current.set(
      id,
      setTimeout(() => {
        setFiles((prev) => prev.filter((f) => f.id !== id));
        setSelected((prev) => {
          if (!prev.has(id)) return prev;
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        setDeletingIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        deleteTimers.current.delete(id);
      }, ROW_EXIT_DURATION_MS),
    );
  };

  return (
    // pt-2.5 gives the percentage badge (which straddles the dropzone's top
    // border, overhanging 9.5px) headroom inside the modal's scroll clip.
    <div className="flex w-full flex-col gap-6 pt-2.5">
      <FileUpload
        renderFileIcon={(file) => <StoredFileIcon kind={kindForFile(file.name)} />}
        onUploadComplete={(file) => {
          const now = new Date();
          const storedFile: StoredFile = {
            id: `upload-${now.getTime()}`,
            name: file.name.replace(/\.[^.]+$/, ""),
            kind: kindForFile(file.name),
            uploadedOn: now.toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            }),
            uploadedStamp: 10_000 + now.getTime() / 1000,
            sizeLabel: formatFileSize(file.size),
            bytes: file.size,
          };
          setFiles((prev) => [storedFile, ...prev]);
          setPage(1);
          setJustAddedId(storedFile.id);
          if (justAddedTimer.current) clearTimeout(justAddedTimer.current);
          justAddedTimer.current = setTimeout(() => setJustAddedId(null), 700);
        }}
      />

      <section className="flex w-full flex-col rounded-2xl border border-border pt-2 pb-3">
        {/* Toolbar */}
        <div className="flex w-full flex-col items-start gap-3 px-3 py-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col justify-center">
            <p className="text-body-medium whitespace-nowrap text-muted-foreground">Stored in</p>
            <p className="text-body-medium whitespace-nowrap text-foreground">
              {filtered.length.toLocaleString()} files
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Select
              aria-label="Filter by file type"
              className="shrink-0"
              selectedKey={kindFilter}
              onSelectionChange={(k) => {
                setKindFilter(String(k));
                setPage(1);
              }}
            >
              <SelectItem id="all" textValue="File type">
                File type
              </SelectItem>
              {(Object.keys(KIND_LABELS) as FileKind[]).map((kind) => (
                <SelectItem key={kind} id={kind} textValue={KIND_LABELS[kind]}>
                  {KIND_LABELS[kind]}
                </SelectItem>
              ))}
            </Select>
            <Select
              aria-label="Order by"
              className="shrink-0"
              selectedKey={recency}
              onSelectionChange={(k) => {
                setRecency(k as "newest" | "oldest");
                setSort(null);
                setPage(1);
              }}
            >
              <SelectItem id="newest" textValue="Modified">
                Modified
              </SelectItem>
              <SelectItem id="oldest" textValue="Oldest first">
                Oldest first
              </SelectItem>
            </Select>
            <InputBase
              aria-label="Search files"
              placeholder="Search"
              leadingIcon={RiSearchLine}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              fieldClassName="w-[153px] rounded-full bg-muted"
              className="text-body-medium"
            />
          </div>
        </div>

        {/* Column headers */}
        <div className="mt-2 flex w-full items-center border-y border-border bg-muted pl-3">
          <div className="flex min-w-0 flex-1 items-center gap-2 py-2.5">
            <Checkbox
              isSelected={allOnPageSelected}
              isIndeterminate={someOnPageSelected}
              onChange={toggleAllOnPage}
              aria-label="Select all files on this page"
            />
            <SortableHeader label="File name" sortKey="name" sort={sort} onSort={onSort} />
          </div>
          <div className="flex w-[150px] shrink-0 items-center px-3 py-2.5">
            <SortableHeader label="Uploaded on" sortKey="uploadedOn" sort={sort} onSort={onSort} />
          </div>
          <div className="flex w-[104px] shrink-0 items-center px-3 py-2.5">
            <SortableHeader label="File size" sortKey="bytes" sort={sort} onSort={onSort} />
          </div>
          <div className="flex w-[116px] shrink-0 items-center px-3 py-2.5">
              <span className="text-body-medium whitespace-nowrap text-muted-foreground">Actions</span>
          </div>
        </div>

        {/* Rows */}
        <div className="flex w-full flex-col pl-3">
          {rows.length > 0 ? (
            rows.map((file) => {
              const phase: RowAnimationPhase = deletingIds.has(file.id)
                ? "exiting"
                : file.id === justAddedId
                  ? "entering"
                  : "idle";
              return (
                <AnimatedRow key={file.id} phase={phase}>
                  <div className="flex w-full items-center border-b border-border">
                    <div className="flex min-w-0 flex-1 items-center gap-2 py-2.5">
                      <Checkbox
                        isSelected={selected.has(file.id)}
                        onChange={(isSelected) => toggleRow(file.id, isSelected)}
                        aria-label={`Select ${file.name}`}
                      />
                      <div className="flex min-w-0 items-center gap-2">
                        <StoredFileIcon kind={file.kind} />
                        <span className="truncate text-body-medium text-foreground">
                          {file.name}
                        </span>
                      </div>
                    </div>
                    <div className="flex w-[150px] shrink-0 items-center px-3 py-2.5">
                      <span className="text-body-medium whitespace-nowrap text-foreground">
                        {file.uploadedOn}
                      </span>
                    </div>
                    <div className="flex w-[104px] shrink-0 items-center px-3 py-2.5">
                      <Chip variant="subtle" color="gray">
                        {file.sizeLabel}
                      </Chip>
                    </div>
                    <div className="flex w-[116px] shrink-0 items-center justify-end gap-2.5 px-3 py-2.5">
                      <span onClick={() => deleteFile(file.id)}>
                        <RowActionButton icon={RiDeleteBin6Line} label="Delete file" />
                      </span>
                      <RowMoreMenu name={file.name} />
                    </div>
                  </div>
                </AnimatedRow>
              );
            })
          ) : (
            <div className="flex w-full items-center justify-center py-10 pr-3">
              <span className="text-body-medium text-muted-foreground">No files match your filters.</span>
            </div>
          )}
        </div>

        {/* Pagination */}
        <div className="px-3 pt-3">
          <Pagination page={currentPage} totalPages={totalPages} onChange={setPage} />
        </div>
      </section>
    </div>
  );
}

