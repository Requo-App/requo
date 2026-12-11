"use client";

/** Avatar field: upload, crop dialog, remove/replace, and error surface. */

import {
  Trash2,
  Upload,
} from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  FieldError,
} from "@/components/ui/field";
import {
  profileAvatarAccept,
} from "@/features/account/utils";

import {
  getInitials,
} from "./profile-settings-form-utils";
import { useProfileAvatarCrop } from "./use-profile-avatar-crop";
import { ProfileAvatarCropDialog } from "./profile-settings-form-crop-dialog";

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
  const {
    applyCrop,
    closeCropper,
    crop,
    croppedAreaPixels,
    cropOpen,
    draftAsset,
    handleAvatarSelection,
    inputRef,
    isApplying,
    localError,
    previewUrl,
    resetCrop,
    setCrop,
    setCroppedAreaPixels,
    setPreviewUrl,
    setZoom,
    zoom,
  } = useProfileAvatarCrop({ onPendingChange, onRemoveAvatarChange, resetSignal });

  const effectivePreviewUrl = previewUrl
    ? previewUrl
    : removeAvatar
      ? oauthAvatarSrc
      : initialAvatarSrc;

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

      <ProfileAvatarCropDialog
        canApply={Boolean(croppedAreaPixels)}
        crop={crop}
        displayName={displayName}
        draftAsset={draftAsset}
        isApplying={isApplying}
        onApply={applyCrop}
        onChangeImage={() => inputRef.current?.click()}
        onClose={closeCropper}
        onCropChange={setCrop}
        onCropComplete={(_, areaPixels) => setCroppedAreaPixels(areaPixels)}
        onOpenChange={(open) => {
          if (!open) {
            closeCropper();
          }
        }}
        onResetCrop={resetCrop}
        onZoomChange={setZoom}
        open={cropOpen}
        zoom={zoom}
      />
    </>
  );
}
