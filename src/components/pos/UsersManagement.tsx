"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  Trash2,
  Edit,
  Plus,
  Check,
  X,
  Loader2,
  AlertCircle,
  AlertTriangle,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useIsAdmin } from "@/hooks/use-permissions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useTranslations } from "next-intl";

// Import AddUserDialog as lazy component to avoid module resolution issues
const AddUserDialog = React.lazy(() =>
  import("./AddUserDialog").then((mod) => ({ default: mod.AddUserDialog }))
);

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

export interface User {
  id: string;
  username: string;
  email?: string;
  name: string;
  phone?: string;
  role: "OWNER" | "ADMIN" | "MANAGER" | "CASHIER" | "VIEWER";
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export function UsersManagement() {
  const t = useTranslations("Users");
  const tc = useTranslations("Common");
  const isAdmin = useIsAdmin();
  const { toast } = useToast();

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<User | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Existing data may already contain the same email/phone on two accounts
  // (for example a case-variant email from before validation existed). New
  // saves are blocked, but we flag the old rows so the owner can fix them.
  const duplicateContacts = useMemo(() => {
    const emailCounts = new Map<string, number>();
    const phoneCounts = new Map<string, number>();
    for (const user of users) {
      const emailKey = user.email?.trim().toLowerCase();
      if (emailKey) emailCounts.set(emailKey, (emailCounts.get(emailKey) ?? 0) + 1);
      const phoneKey = user.phone?.replace(/\D/g, '').slice(-10);
      if (phoneKey) phoneCounts.set(phoneKey, (phoneCounts.get(phoneKey) ?? 0) + 1);
    }
    return { emailCounts, phoneCounts };
  }, [users]);

  const hasDuplicateEmail = (user: User) => {
    const key = user.email?.trim().toLowerCase();
    return !!key && (duplicateContacts.emailCounts.get(key) ?? 0) > 1;
  };

  const hasDuplicatePhone = (user: User) => {
    const key = user.phone?.replace(/\D/g, '').slice(-10);
    return !!key && (duplicateContacts.phoneCounts.get(key) ?? 0) > 1;
  };

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch("/api/users");

      if (!response.ok) {
        if (response.status === 403) {
          setError(t("no_permission"));
          return;
        }
        throw new Error(t("error"));
      }

      const data = await response.json();
      setUsers(Array.isArray(data) ? data : (data.data ?? []));
    } catch (err) {
      console.error("Error fetching users:", err);
      setError(t("error"));
      toast({ title: t("error"), description: t("error"), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    try {
      setDeleting(true);
      const response = await fetch(`/api/users/${deleteConfirm.id}`, { method: "DELETE" });
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || t("error"));
      }
      setUsers(users.filter((u) => u.id !== deleteConfirm.id));
      toast({ title: t("success"), description: t("deleted_successfully") });
      setDeleteConfirm(null);
    } catch (err) {
      console.error("Error deleting user:", err);
      toast({
        title: t("error"),
        description: err instanceof Error ? err.message : t("error"),
        variant: "destructive",
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleUserAdded = () => {
    fetchUsers();
    setShowAddDialog(false);
    setEditingUser(null);
  };

  const getRoleColor = (role: string) => {
    const colors: Record<string, string> = {
      OWNER: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300 border-purple-300",
      ADMIN: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300 border-red-300",
      MANAGER: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 border-blue-300",
      CASHIER: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300 border-green-300",
      VIEWER: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300 border-gray-300",
    };
    return colors[role] || "bg-gray-100 text-gray-800";
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case "OWNER":
        return t("role_owner");
      case "ADMIN":
        return t("role_admin");
      case "MANAGER":
        return t("role_manager");
      case "CASHIER":
        return t("role_cashier");
      case "VIEWER":
        return t("role_viewer");
      default:
        return role;
    }
  };

  if (!isAdmin) {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-6">
        <div className="flex flex-col items-center justify-center p-8 bg-amber-50 border border-amber-200 rounded-lg">
          <AlertCircle className="h-8 w-8 text-amber-600 mb-2" />
          <p className="text-amber-800">{t("no_permission")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">{t("title")}</h2>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        <Button
          onClick={() => { setEditingUser(null); setShowAddDialog(true); }}
          className="gap-2 bg-blue-600 text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
        >
          <Plus className="h-4 w-4" />
          {t("add_user")}
        </Button>
      </div>

      {error && (
        <div className="bg-destructive/10 border border-destructive/30 text-destructive p-3 rounded-md flex items-center gap-2">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center p-8">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : users.length === 0 ? (
        <div className="border rounded-lg p-8 text-center">
          <p className="text-muted-foreground">{t("no_users")}</p>
        </div>
      ) : (
        <>
          {/* Desktop View */}
          <div className="hidden md:block border rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>{t("username")}</TableHead>
                    <TableHead>{t("name")}</TableHead>
                    <TableHead>{t("email")}</TableHead>
                    <TableHead>{t("phone")}</TableHead>
                    <TableHead>{t("role")}</TableHead>
                    <TableHead>{t("status")}</TableHead>
                    <TableHead className="text-right">{t("actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium">{user.username}</TableCell>
                      <TableCell>{user.name}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <span className={hasDuplicateEmail(user) ? 'text-amber-600 dark:text-amber-400' : undefined}>
                            {user.email || "-"}
                          </span>
                          {hasDuplicateEmail(user) && (
                            <span title={t("duplicate_contact_warning")}>
                              <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                            </span>
                          )}
                        </span>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <span className={hasDuplicatePhone(user) ? 'text-amber-600 dark:text-amber-400' : undefined}>
                            {user.phone || "-"}
                          </span>
                          {hasDuplicatePhone(user) && (
                            <span title={t("duplicate_contact_warning")}>
                              <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                            </span>
                          )}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge className={getRoleColor(user.role)}>{getRoleLabel(user.role)}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          {user.isActive
                            ? <Check className="h-4 w-4 text-green-600" />
                            : <X className="h-4 w-4 text-red-600" />}
                          <span className={user.isActive ? "text-green-600" : "text-red-600"}>
                            {user.isActive ? t("active") : t("inactive")}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right space-x-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => { setEditingUser(user); setShowAddDialog(true); }}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteConfirm(user)}
                          className="text-destructive hover:text-destructive disabled:opacity-30 disabled:cursor-not-allowed"
                          disabled={user.role === "ADMIN" || user.role === "OWNER"}
                          title={
                            user.role === "OWNER"
                              ? "ওনার অ্যাকাউন্ট ডিলিট করা যাবে না (Owner account cannot be deleted)"
                              : user.role === "ADMIN"
                              ? t("admin_cannot_delete")
                              : t("delete_user_tooltip")
                          }
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>

          {/* Mobile View */}
          <div className="md:hidden space-y-3">
            {users.map((user) => (
              <Card key={user.id} className="p-4 border rounded-lg shadow-sm bg-card space-y-3">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-semibold text-base text-foreground leading-tight">{user.name}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">@{user.username}</p>
                  </div>
                  <Badge className={getRoleColor(user.role)}>{getRoleLabel(user.role)}</Badge>
                </div>
                
                <div className="grid grid-cols-2 gap-3 text-xs py-2.5 border-t border-b border-border/50">
                  <div className="min-w-0">
                    <span className="text-muted-foreground block mb-0.5">{t("email")}</span>
                    <span className="font-medium text-foreground break-all block leading-tight">{user.email || "-"}</span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-muted-foreground block mb-0.5">{t("phone")}</span>
                    <span className="font-medium text-foreground block break-all leading-tight">{user.phone || "-"}</span>
                  </div>
                </div>
                {(hasDuplicateEmail(user) || hasDuplicatePhone(user)) && (
                  <p className="flex items-center gap-1.5 text-[11px] text-amber-600 dark:text-amber-400">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    {t("duplicate_contact_warning")}
                  </p>
                )}

                <div className="flex justify-between items-center pt-1.5 gap-2">
                  <div className="flex items-center">
                    {user.isActive ? (
                      <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 dark:bg-green-950/20 dark:text-green-400 py-0.5 px-1.5 text-[10px]">
                        <Check className="h-3 w-3 mr-1 shrink-0" /> {t("active")}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200 dark:bg-red-950/20 dark:text-red-400 py-0.5 px-1.5 text-[10px]">
                        <X className="h-3 w-3 mr-1 shrink-0" /> {t("inactive")}
                      </Badge>
                    )}
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 px-2 text-xs"
                      onClick={() => { setEditingUser(user); setShowAddDialog(true); }}
                    >
                      <Edit className="h-3.5 w-3.5 mr-1 text-blue-600 dark:text-blue-400" />
                      {tc("edit")}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 px-2 text-xs text-destructive hover:bg-destructive/5 disabled:opacity-30 disabled:cursor-not-allowed"
                      onClick={() => setDeleteConfirm(user)}
                      disabled={user.role === "ADMIN" || user.role === "OWNER"}
                      title={
                        user.role === "OWNER"
                          ? "ওনার অ্যাকাউন্ট ডিলিট করা যাবে না (Owner account cannot be deleted)"
                          : user.role === "ADMIN"
                          ? t("admin_cannot_delete")
                          : t("delete_user_tooltip")
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1" />
                      {tc("delete")}
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      {showAddDialog && (
        <AddUserDialog
          user={editingUser}
          onClose={() => { setShowAddDialog(false); setEditingUser(null); }}
          onSuccess={handleUserAdded}
        />
      )}

      <AlertDialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("delete_user")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("delete_confirm", { name: deleteConfirm?.name ?? "" })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="bg-amber-50 border border-amber-200 p-3 rounded-md text-sm text-amber-800">
            {t("delete_note")}
          </div>
          <div className="flex items-center gap-2 justify-end">
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  {t("deleting")}
                </>
              ) : (
                t("delete")
              )}
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
