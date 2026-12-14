"use client";

import type { RefObject } from "react";
import { MoreVertical, Pencil, Trash2, UserRoundCog } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/** Row overflow menu: edit, reassign, delete (edit/reassign open hidden triggers). */
export function FollowUpOverflowMenu({
  isPending,
  hasMembers,
  editTriggerRef,
  reassignTriggerRef,
  onDelete,
}: {
  isPending: boolean;
  hasMembers: boolean;
  editTriggerRef: RefObject<HTMLDivElement | null>;
  reassignTriggerRef: RefObject<HTMLDivElement | null>;
  onDelete: () => void;
}) {
  return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              aria-label="More actions"
              size="icon-sm"
              type="button"
              variant="ghost"
            >
              <MoreVertical />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            {isPending ? (
              <DropdownMenuItem
                onSelect={() => {
                  const btn = editTriggerRef.current?.querySelector("button");
                  btn?.click();
                }}
              >
                <Pencil />
                Edit
              </DropdownMenuItem>
            ) : null}
            {hasMembers && isPending ? (
              <DropdownMenuItem
                onSelect={() => {
                  const btn = reassignTriggerRef.current?.querySelector("button");
                  btn?.click();
                }}
              >
                <UserRoundCog />
                Reassign
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => onDelete()}
            >
              <Trash2 />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
  );
}
