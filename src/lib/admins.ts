import { AdminRole, EmailStatus } from "@prisma/client";

export function formatAdminRole(role: AdminRole) {
  return role === AdminRole.SUPER_ADMIN ? "Full admin" : "Admin";
}

export function emailStatusSortValue(status: EmailStatus | null | undefined) {
  if (!status) return "";
  return status;
}
