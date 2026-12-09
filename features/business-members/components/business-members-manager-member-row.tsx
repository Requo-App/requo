"use client";

/** Member list row with avatar, role meta, and the actions menu. */

import { useState } from "react";
import {
  MoreHorizontal,
  UserCog,
  UserMinus,
} from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type {
  BusinessMemberView,
} from "@/features/business-members/types";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  businessMemberRoleMeta,
} from "@/lib/business-members";

export function MemberRow({
  member,
  onManageAccess,
  onRemove,
  ownerCount,
  readOnly,
}: {
  member: BusinessMemberView;
  onManageAccess: (member: BusinessMemberView) => void;
  onRemove: (member: BusinessMemberView) => void;
  ownerCount: number;
  readOnly: boolean;
}) {
  const roleMeta = businessMemberRoleMeta[member.role];
  const isOwner = member.role === "owner";
  const isLastOwner = isOwner && ownerCount <= 1;
  const canLeave = member.isCurrentUser && !isLastOwner;
  const canRemove = !member.isCurrentUser;

  const showActions = !readOnly || (member.isCurrentUser && canLeave);

  return (
    <div className="border-b border-border" role="listitem">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-3 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_minmax(0,0.8fr)_auto] md:py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar className="size-8 shrink-0">
            {member.image ? (
              <AvatarImage alt={member.name} src={member.image} />
            ) : null}
            <AvatarFallback>{getInitials(member.name)}</AvatarFallback>
          </Avatar>

          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <p className="truncate text-sm font-semibold tracking-tight text-foreground">
              {member.name}
            </p>
            {member.isCurrentUser ? <Badge variant="outline">You</Badge> : null}
          </div>
        </div>

        <div className="row-start-2 min-w-0 pl-11 md:col-start-2 md:row-start-auto md:pl-0">
          <p className="truncate text-sm text-muted-foreground">
            {member.email}
          </p>
        </div>

        <div className="hidden md:block">
          <Badge variant={isOwner ? "secondary" : "outline"}>
            {roleMeta.label}
          </Badge>
        </div>

        <div className="row-start-1 flex items-center gap-2 justify-self-end md:col-start-4 md:row-start-auto">
          <span className="md:hidden">
            <Badge variant={isOwner ? "secondary" : "outline"}>
              {roleMeta.label}
            </Badge>
          </span>
          {showActions ? (
            <>
              {!readOnly && !member.isCurrentUser ? (
                <Button
                  className="hidden md:inline-flex"
                  size="sm"
                  type="button"
                  variant="outline"
                  onClick={() => onManageAccess(member)}
                >
                  <UserCog data-icon="inline-start" />
                  Manage access
                </Button>
              ) : null}

              <MemberActionsMenu
                canLeave={canLeave}
                canRemove={!readOnly && canRemove}
                isCurrentUser={member.isCurrentUser}
                member={member}
                onManageAccess={onManageAccess}
                onRemove={onRemove}
              />
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function MemberActionsMenu({
  canLeave,
  canRemove,
  isCurrentUser,
  member,
  onManageAccess,
  onRemove,
}: {
  canLeave: boolean;
  canRemove: boolean;
  isCurrentUser: boolean;
  member: BusinessMemberView;
  onManageAccess: (member: BusinessMemberView) => void;
  onRemove: (member: BusinessMemberView) => void;
}) {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);

  const actionLabel = isCurrentUser ? "Leave" : "Remove";
  const disabled = isCurrentUser ? !canLeave : !canRemove;

  function handleAction() {
    setOpen(false);
    onRemove(member);
  }

  function handleManageAccess() {
    setOpen(false);
    onManageAccess(member);
  }

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button
            aria-label={`Open actions for ${member.name}`}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <MoreHorizontal />
            <span className="sr-only">Open actions for {member.name}</span>
          </Button>
        </SheetTrigger>
        <SheetContent side="bottom">
          <SheetHeader>
            <SheetTitle>{member.name}</SheetTitle>
          </SheetHeader>
          <SheetBody>
            <div className="flex flex-col gap-1">
              {!isCurrentUser ? (
                <Button
                  className="w-full justify-start"
                  type="button"
                  variant="ghost"
                  onClick={handleManageAccess}
                >
                  <UserCog data-icon="inline-start" />
                  Manage access
                </Button>
              ) : null}
              <Button
                className="w-full justify-start text-destructive-ink"
                disabled={disabled}
                type="button"
                variant="ghost"
                onClick={handleAction}
              >
                <UserMinus data-icon="inline-start" />
                {actionLabel}
              </Button>
            </div>
          </SheetBody>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label={`Open actions for ${member.name}`}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          <MoreHorizontal />
          <span className="sr-only">Open actions for {member.name}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Actions</DropdownMenuLabel>
        <DropdownMenuGroup>
          {!isCurrentUser ? (
            <DropdownMenuItem onSelect={handleManageAccess}>
              <UserCog />
              Manage access
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem
            disabled={disabled}
            variant="destructive"
            onSelect={handleAction}
          >
            <UserMinus />
            {actionLabel}
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
