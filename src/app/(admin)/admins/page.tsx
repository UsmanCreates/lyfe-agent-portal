"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "@/lib/toast";

import { CreateAdminDialog } from "@/components/admin/create-admin-dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { deleteAdmin, listAdmins } from "@/lib/api/admin";
import { ApiError, type Admin } from "@/types";

export default function AdminAdminsPage() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["admin", "admins"],
    queryFn: listAdmins,
    staleTime: 30_000,
  });

  const [pendingDelete, setPendingDelete] = useState<Admin | null>(null);
  const [deleting, setDeleting] = useState(false);

  const total = query.data?.total ?? 0;
  // Server enforces this too — see admin.handlers.ts. The disabled-with-
  // tooltip is just the client mirror so the operator doesn't get a 422.
  const onlyOneRemaining = total <= 1;

  // Look up the creator's name (for the "Created by" column). The admins
  // list is small so a synchronous map is fine.
  const byId = new Map<string, Admin>();
  (query.data?.items ?? []).forEach((a) => byId.set(a.id, a));

  async function handleDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteAdmin(pendingDelete.id);
      toast.success(`${pendingDelete.name} deleted.`);
      queryClient.invalidateQueries({ queryKey: ["admin", "admins"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "audit"] });
      setPendingDelete(null);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Couldn't delete the admin.",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Admins</h1>
        <CreateAdminDialog
          onCreated={() =>
            queryClient.invalidateQueries({ queryKey: ["admin", "admins"] })
          }
        />
      </header>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead className="hidden md:table-cell">Phone</TableHead>
              <TableHead className="hidden lg:table-cell">Created</TableHead>
              <TableHead className="hidden lg:table-cell">
                Created by
              </TableHead>
              <TableHead className="hidden xl:table-cell">
                Last login
              </TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.isPending ? (
              Array.from({ length: 3 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 7 }).map((__, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-4 w-24" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : !query.data || query.data.items.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="h-32 text-center text-sm text-muted-foreground"
                >
                  No admins yet.
                </TableCell>
              </TableRow>
            ) : (
              query.data.items.map((admin) => (
                <TableRow key={admin.id}>
                  <TableCell className="font-medium">{admin.name}</TableCell>
                  <TableCell className="text-sm">{admin.email}</TableCell>
                  <TableCell className="hidden text-sm md:table-cell">
                    {admin.countryCode}
                    {admin.phone}
                  </TableCell>
                  <TableCell className="hidden text-xs text-muted-foreground lg:table-cell">
                    {format(new Date(admin.createdAt), "MMM d, yyyy")}
                  </TableCell>
                  <TableCell className="hidden text-xs text-muted-foreground lg:table-cell">
                    {admin.createdBy
                      ? (byId.get(admin.createdBy)?.name ?? admin.createdBy)
                      : "—"}
                  </TableCell>
                  <TableCell className="hidden text-xs text-muted-foreground xl:table-cell">
                    {admin.lastLoginAt
                      ? format(new Date(admin.lastLoginAt), "MMM d, HH:mm")
                      : "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    <DeleteButton
                      onClick={() => setPendingDelete(admin)}
                      disabled={onlyOneRemaining}
                    />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) setPendingDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this admin?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete ? (
                <>
                  <strong>{pendingDelete.name}</strong> will lose access to the
                  portal. This action is logged to the audit trail.
                </>
              ) : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void handleDelete();
              }}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Deleting…" : "Delete admin"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function DeleteButton({
  onClick,
  disabled,
}: {
  onClick: () => void;
  disabled: boolean;
}) {
  const button = (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={onClick}
      disabled={disabled}
      aria-label="Delete admin"
    >
      <Trash2 className="h-4 w-4" />
    </Button>
  );
  // When disabled, wrap in a span so the tooltip still triggers (Radix
  // tooltip ignores disabled buttons by default).
  if (disabled) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span tabIndex={0}>{button}</span>
        </TooltipTrigger>
        <TooltipContent>
          Can&apos;t delete the last admin.
        </TooltipContent>
      </Tooltip>
    );
  }
  return button;
}
