"use client";

/** Shared role option catalogues for the members manager dialogs. */

import { type ComboboxOption } from "@/components/ui/combobox";
import {
  businessMemberRoleMeta,
  type BusinessMemberAssignableRole,
  type BusinessMemberRole,
} from "@/lib/business-members";

export type AssignableRole = BusinessMemberRole;
export type InviteAssignableRole = BusinessMemberAssignableRole;

export const assignableRoles: readonly AssignableRole[] = ["owner", "manager", "staff"];
export const inviteAssignableRoles: readonly InviteAssignableRole[] = [
  "manager",
  "staff",
];

export const roleOptions: ComboboxOption[] = inviteAssignableRoles.map((value) => ({
  label: businessMemberRoleMeta[value].label,
  searchText: `${businessMemberRoleMeta[value].label} ${businessMemberRoleMeta[value].description}`,
  value,
}));

