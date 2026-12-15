"use client";

import type { Dispatch, SetStateAction } from "react";
import { RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import type { Area } from "react-easy-crop";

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
import { Spinner } from "@/components/ui/spinner";

import { getInitials, type LoadedAvatarAsset } from "./profile-settings-form-utils";

/** Avatar crop dialog: cropper canvas, zoom controls, size previews. */
export function ProfileAvatarCropDialog({
  open,
  draftAsset,
  crop,
  zoom,
  displayName,
  isApplying,
  canApply,
  onOpenChange,
  onCropChange,
  onCropComplete,
  onZoomChange,
  onResetCrop,
  onClose,
  onApply,
  onChangeImage,
}: {
  open: boolean;
  draftAsset: LoadedAvatarAsset | null;
  crop: { x: number; y: number };
  zoom: number;
  displayName: string;
  isApplying: boolean;
  canApply: boolean;
  onOpenChange: (open: boolean) => void;
  onCropChange: Dispatch<SetStateAction<{ x: number; y: number }>>;
  onCropComplete: (croppedArea: Area, croppedAreaPixels: Area) => void;
  onZoomChange: Dispatch<SetStateAction<number>>;
  onResetCrop: () => void;
  onClose: () => void;
  onApply: () => void;
  onChangeImage: () => void;
}) {
  return (
      <Dialog
        open={open}
        onOpenChange={onOpenChange}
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
                  onCropChange={onCropChange}
                  onCropComplete={onCropComplete}
                  onZoomChange={onZoomChange}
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
                onClick={onResetCrop}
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
                onClick={() => onZoomChange((current) => Math.max(1, Math.round((current - 0.25) * 100) / 100))}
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
                onChange={(event) => onZoomChange(Number(event.currentTarget.value))}
                step="0.01"
                type="range"
                value={zoom}
              />
              <Button
                aria-label="Zoom in"
                disabled={zoom >= 4}
                onClick={() => onZoomChange((current) => Math.min(4, Math.round((current + 0.25) * 100) / 100))}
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
                  onClick={onChangeImage}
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
            <Button disabled={isApplying} onClick={onClose} type="button" variant="outline">
              Cancel
            </Button>
            <Button disabled={!canApply || isApplying} onClick={onApply} type="button">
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
  );
}
