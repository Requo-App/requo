"use client";

/** Avatar field: upload, crop dialog, remove/replace, and error surface. */

import { type Area } from "react-easy-crop";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import {
  RotateCcw,
  Trash2,
  Upload,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

import { LazyCropper } from "@/components/shared/lazy-image-tools";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  FieldError,
} from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import {
  profileAvatarAccept,
} from "@/features/account/utils";

import {
  createCroppedAvatarFile,
  getInitials,
  loadAvatarAsset,
  type LoadedAvatarAsset,
} from "./profile-settings-form-utils";
/* -------------------------------------------------------------------------- */
/*  Avatar                                                                     */
/* -------------------------------------------------------------------------- */

export function ProfileAvatarField({
  disabled,
  displayName,
  fieldError,
  hasUploadedAvatar,
  initialAvatarSrc,
  onPendingChange,
  oauthAvatarSrc,
  removeAvatar,
  onRemoveAvatarChange,
  resetSignal,
}: {
  disabled: boolean;
  displayName: string;
  fieldError?: string;
  hasUploadedAvatar: boolean;
  initialAvatarSrc: string | null;
  onPendingChange: (hasPendingChange: boolean) => void;
  oauthAvatarSrc: string | null;
  removeAvatar: boolean;
  onRemoveAvatarChange: (nextValue: boolean) => void;
  resetSignal: number;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [draftAsset, setDraftAsset] = useState<LoadedAvatarAsset | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [isApplying, setIsApplying] = useState(false);

  useEffect(() => {
    return () => {
      if (draftAsset) {
        URL.revokeObjectURL(draftAsset.url);
      }
    };
  }, [draftAsset]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  useEffect(() => {
    onPendingChange(Boolean(previewUrl));
  }, [onPendingChange, previewUrl]);

  useEffect(() => {
    queueMicrotask(() => {
      if (inputRef.current) {
        inputRef.current.value = "";
      }

      setCropOpen(false);
      setDraftAsset((currentAsset) => {
        if (currentAsset) {
          URL.revokeObjectURL(currentAsset.url);
        }

        return null;
      });
      setPreviewUrl((currentPreviewUrl) => {
        if (currentPreviewUrl) {
          URL.revokeObjectURL(currentPreviewUrl);
        }

        return null;
      });
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setCroppedAreaPixels(null);
      setLocalError(null);
    });
  }, [resetSignal]);

  const effectivePreviewUrl = previewUrl
    ? previewUrl
    : removeAvatar
      ? oauthAvatarSrc
      : initialAvatarSrc;

  async function handleAvatarSelection(event: ChangeEvent<HTMLInputElement>) {
    const nextFile = event.currentTarget.files?.[0];

    setLocalError(null);

    if (!nextFile) {
      return;
    }

    try {
      const nextAsset = await loadAvatarAsset(nextFile);

      setDraftAsset((currentAsset) => {
        if (currentAsset) {
          URL.revokeObjectURL(currentAsset.url);
        }

        return nextAsset;
      });
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setCroppedAreaPixels(null);
      setCropOpen(true);
    } catch (error) {
      event.currentTarget.value = "";
      setLocalError(
        error instanceof Error
          ? error.message
          : "We couldn't open that image for cropping.",
      );
    }
  }

  function closeCropper() {
    if (inputRef.current) {
      inputRef.current.value = "";
    }

    setCropOpen(false);
    setDraftAsset((currentAsset) => {
      if (currentAsset) {
        URL.revokeObjectURL(currentAsset.url);
      }

      return null;
    });
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCroppedAreaPixels(null);
  }

  async function applyCrop() {
    if (!draftAsset || !croppedAreaPixels || !inputRef.current || isApplying) {
      return;
    }

    setLocalError(null);
    setIsApplying(true);

    try {
      const croppedFile = await createCroppedAvatarFile(
        draftAsset.file,
        draftAsset.url,
        croppedAreaPixels,
      );

      const transfer = new DataTransfer();
      transfer.items.add(croppedFile);
      inputRef.current.files = transfer.files;

      setPreviewUrl((currentPreviewUrl) => {
        if (currentPreviewUrl) {
          URL.revokeObjectURL(currentPreviewUrl);
        }

        return URL.createObjectURL(croppedFile);
      });
      onRemoveAvatarChange(false);
      setCropOpen(false);
      setDraftAsset((currentAsset) => {
        if (currentAsset) {
          URL.revokeObjectURL(currentAsset.url);
        }

        return null;
      });
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setCroppedAreaPixels(null);
    } catch (error) {
      setLocalError(
        error instanceof Error
          ? error.message
          : "We couldn't crop that avatar right now.",
      );
    } finally {
      setIsApplying(false);
    }
  }

  function resetCrop() {
    setCrop({ x: 0, y: 0 });
    setZoom(1);
  }

  return (
    <>
      <div className="flex items-start gap-4">
        <input
          ref={inputRef}
          accept={profileAvatarAccept}
          className="sr-only"
          disabled={disabled}
          id="profile-avatar"
          name="avatar"
          onChange={handleAvatarSelection}
          type="file"
        />
        <Avatar className="size-16 shrink-0 rounded-full border border-border/70">
          <AvatarImage alt={`${displayName} avatar`} src={effectivePreviewUrl ?? undefined} />
          <AvatarFallback className="rounded-full text-lg">
            {getInitials(displayName)}
          </AvatarFallback>
        </Avatar>

        <div className="flex min-w-0 flex-1 flex-col gap-1.5 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
              size="sm"
              type="button"
              variant="outline"
            >
              <Upload data-icon="inline-start" />
              Upload
            </Button>
            <Button
              aria-pressed={removeAvatar}
              disabled={disabled || (!hasUploadedAvatar && !previewUrl)}
              onClick={() => {
                if (previewUrl) {
                  if (inputRef.current) {
                    inputRef.current.value = "";
                  }

                  setPreviewUrl((currentPreviewUrl) => {
                    if (currentPreviewUrl) {
                      URL.revokeObjectURL(currentPreviewUrl);
                    }

                    return null;
                  });
                  onRemoveAvatarChange(false);
                } else {
                  onRemoveAvatarChange(!removeAvatar);
                }
              }}
              size="sm"
              type="button"
              variant="outline"
            >
              <Trash2 data-icon="inline-start" />
              {removeAvatar ? "Keep" : "Remove"}
            </Button>
          </div>
          {previewUrl ? (
            <p className="text-xs text-muted-foreground">
              Cropped photo ready — applies after save.
            </p>
          ) : removeAvatar ? (
            <p className="text-xs text-muted-foreground">
              {oauthAvatarSrc
                ? "Falls back to your sign-in photo after save."
                : "Falls back to your initials after save."}
            </p>
          ) : null}
        </div>
      </div>

      <FieldError
        errors={
          localError
            ? [{ message: localError }]
            : fieldError
              ? [{ message: fieldError }]
              : undefined
        }
      />

      <Dialog
        open={cropOpen}
        onOpenChange={(open) => {
          if (!open) {
            closeCropper();
          }
        }}
      >
        <DialogContent className="sm:max-w-lg" onInteractOutside={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>Crop profile photo</DialogTitle>
            <DialogDescription>
              Drag to reposition. Scroll or pinch to zoom — your photo appears
              as a circle across Requo.
            </DialogDescription>
          </DialogHeader>

          <DialogBody className="gap-4">
            <div
              data-padding="none"
              className="soft-panel relative mx-auto aspect-square w-full max-w-[20rem] overflow-hidden rounded-xl bg-muted/40 sm:max-w-[22rem]"
            >
              {draftAsset ? (
                <LazyCropper
                  aspect={1}
                  crop={crop}
                  cropShape="round"
                  image={draftAsset.url}
                  objectFit="cover"
                  onCropChange={setCrop}
                  onCropComplete={(_, areaPixels) => setCroppedAreaPixels(areaPixels)}
                  onZoomChange={setZoom}
                  showGrid={false}
                  zoom={zoom}
                />
              ) : null}
            </div>

            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                Drag to reposition • Scroll or pinch to zoom
              </p>
              <Button
                onClick={resetCrop}
                size="sm"
                type="button"
                variant="ghost"
              >
                <RotateCcw data-icon="inline-start" aria-hidden="true" />
                Reset
              </Button>
            </div>

            <div className="flex items-center gap-2">
              <Button
                aria-label="Zoom out"
                disabled={zoom <= 1}
                onClick={() => setZoom((current) => Math.max(1, Math.round((current - 0.25) * 100) / 100))}
                size="icon"
                type="button"
                variant="outline"
              >
                <ZoomOut aria-hidden="true" />
              </Button>
              <label className="sr-only" htmlFor="avatar-crop-zoom">
                Zoom
              </label>
              <input
                aria-valuetext={`${Math.round(zoom * 100)} percent`}
                className="h-11 flex-1 accent-primary"
                id="avatar-crop-zoom"
                max="4"
                min="1"
                onChange={(event) => setZoom(Number(event.currentTarget.value))}
                step="0.01"
                type="range"
                value={zoom}
              />
              <Button
                aria-label="Zoom in"
                disabled={zoom >= 4}
                onClick={() => setZoom((current) => Math.min(4, Math.round((current + 0.25) * 100) / 100))}
                size="icon"
                type="button"
                variant="outline"
              >
                <ZoomIn aria-hidden="true" />
              </Button>
              <span className="w-12 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                {Math.round(zoom * 100)}%
              </span>
            </div>

            {draftAsset ? (
              <div className="flex items-center gap-3 rounded-xl border border-border/70 bg-muted/30 px-3 py-2.5">
                <div className="flex shrink-0 items-center gap-2" aria-hidden="true">
                  <Avatar className="size-11 rounded-full">
                    <AvatarImage
                      alt=""
                      src={draftAsset.url}
                    />
                    <AvatarFallback className="rounded-full text-xs">
                      {getInitials(displayName)}
                    </AvatarFallback>
                  </Avatar>
                  <Avatar className="size-7 rounded-full opacity-80">
                    <AvatarImage
                      alt=""
                      src={draftAsset.url}
                    />
                    <AvatarFallback className="rounded-full text-xs">
                      {getInitials(displayName)}
                    </AvatarFallback>
                  </Avatar>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    {draftAsset.file.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {draftAsset.width} × {draftAsset.height} • Circle preview
                  </p>
                </div>
                <Button
                  onClick={() => inputRef.current?.click()}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  Change
                </Button>
              </div>
            ) : null}
          </DialogBody>

          <DialogFooter>
            <Button disabled={isApplying} onClick={closeCropper} type="button" variant="outline">
              Cancel
            </Button>
            <Button disabled={!croppedAreaPixels || isApplying} onClick={applyCrop} type="button">
              {isApplying ? (
                <>
                  <Spinner data-icon="inline-start" aria-hidden="true" />
                  Applying...
                </>
              ) : (
                "Use photo"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
