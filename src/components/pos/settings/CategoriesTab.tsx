"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Pencil, Plus, Sparkles, Store, Tags, Trash2, X } from "lucide-react";
import {
  STORE_TYPES,
  getStoreTypeProfile,
  normalizeAttributeDefinitions,
  type AttributeDefinition,
  type AttributeType,
  type StoreTypeId,
} from "@/lib/store-types";

interface CategoryItem {
  id: string;
  name: string;
  nameBn: string | null;
  description: string | null;
  attributes: AttributeDefinition[];
  sortOrder: number;
  productCount: number;
}

interface AttributeDraft {
  key: string;
  label: string;
  labelBn: string;
  type: AttributeType;
  optionsText: string;
}

interface CategoryForm {
  name: string;
  nameBn: string;
  description: string;
  attributes: AttributeDraft[];
}

const EMPTY_FORM: CategoryForm = { name: "", nameBn: "", description: "", attributes: [] };

function toDrafts(attributes: AttributeDefinition[]): AttributeDraft[] {
  return normalizeAttributeDefinitions(attributes).map((attribute) => ({
    key: attribute.key,
    label: attribute.label,
    labelBn: attribute.labelBn,
    type: attribute.type,
    optionsText: (attribute.options ?? []).join(", "),
  }));
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
}

/**
 * Settings → Categories & details.
 *
 * The store-type profile decides which category catalog the shop starts with
 * and which product fields each category asks for. Everything stays editable:
 * a clothing shop can remove "colour", a grocery shop can add "expiry".
 */
export default function CategoriesTab() {
  const t = useTranslations("Settings");
  const { toast } = useToast();

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [storeType, setStoreType] = useState<StoreTypeId>("general");
  const [draftStoreType, setDraftStoreType] = useState<StoreTypeId>("general");
  const [isLoading, setIsLoading] = useState(true);
  // Until the first response arrives we do not know the real store type.
  // Rendering the "general" default in the meantime makes the screen flash
  // "জেনারেল স্টোর" for a moment before the actual profile loads.
  const [hasLoadedStoreType, setHasLoadedStoreType] = useState(false);
  const [isSavingType, setIsSavingType] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryItem | null>(null);
  const [form, setForm] = useState<CategoryForm>(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const profile = useMemo(() => getStoreTypeProfile(storeType), [storeType]);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/categories", { cache: "no-store" });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error || "ক্যাটাগরি লোড করা যায়নি।");
      setCategories(Array.isArray(json.data) ? json.data : []);
      const resolved: StoreTypeId = json.storeType || "general";
      setStoreType(resolved);
      setDraftStoreType(resolved);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "ক্যাটাগরি লোড হয়নি",
        description: error instanceof Error ? error.message : "আবার চেষ্টা করুন।",
      });
    } finally {
      setIsLoading(false);
      setHasLoadedStoreType(true);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  };

  const openEdit = (category: CategoryItem) => {
    setEditing(category);
    setForm({
      name: category.name,
      nameBn: category.nameBn ?? "",
      description: category.description ?? "",
      attributes: toDrafts(category.attributes),
    });
    setDialogOpen(true);
  };

  const addAttribute = () => {
    setForm((current) => ({
      ...current,
      attributes: [
        ...current.attributes,
        {
          key: `field_${Date.now()}_${current.attributes.length}`,
          label: "",
          labelBn: "",
          type: "text",
          optionsText: "",
        },
      ],
    }));
  };

  const updateAttribute = (index: number, patch: Partial<AttributeDraft>) => {
    setForm((current) => ({
      ...current,
      attributes: current.attributes.map((attribute, itemIndex) =>
        itemIndex === index ? { ...attribute, ...patch } : attribute,
      ),
    }));
  };

  const removeAttribute = (index: number) => {
    setForm((current) => ({
      ...current,
      attributes: current.attributes.filter((_, itemIndex) => itemIndex !== index),
    }));
  };

  const saveCategory = async () => {
    if (!form.name.trim()) {
      toast({ variant: "destructive", title: "ক্যাটাগরির নাম দিন" });
      return;
    }

    const usedKeys = new Set<string>();
    const attributes: AttributeDefinition[] = form.attributes.map((attribute, index) => {
      let key =
        attribute.key && !attribute.key.startsWith("field_")
          ? attribute.key
          : slugify(attribute.label) || `field_${index + 1}`;
      while (usedKeys.has(key)) key = `${key}_${index + 1}`;
      usedKeys.add(key);

      const label = attribute.label.trim() || key;
      return {
        key,
        label,
        labelBn: attribute.labelBn.trim() || label,
        type: attribute.type,
        options:
          attribute.type === "select"
            ? attribute.optionsText
                .split(",")
                .map((option) => option.trim())
                .filter(Boolean)
                .slice(0, 50)
            : undefined,
      };
    });

    setIsSaving(true);
    try {
      const response = await fetch(
        editing ? `/api/categories/${editing.id}` : "/api/categories",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: form.name.trim(),
            nameBn: form.nameBn.trim() || null,
            description: form.description.trim() || null,
            attributes,
          }),
        },
      );
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error || "ক্যাটাগরি সংরক্ষণ করা যায়নি।");

      toast({
        title: editing ? "ক্যাটাগরি আপডেট হয়েছে" : "ক্যাটাগরি যোগ হয়েছে",
        description: form.name.trim(),
      });
      setDialogOpen(false);
      await load();
    } catch (error) {
      toast({
        variant: "destructive",
        title: "সংরক্ষণ হয়নি",
        description: error instanceof Error ? error.message : "আবার চেষ্টা করুন।",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const deleteCategory = async (category: CategoryItem) => {
    if (category.productCount > 0) {
      toast({
        variant: "destructive",
        title: "ক্যাটাগরি মুছা যাবে না",
        description: `এই ক্যাটাগরিতে ${category.productCount}টি পণ্য আছে। আগে পণ্যগুলোর ক্যাটাগরি বদলান।`,
      });
      return;
    }
    if (typeof window !== "undefined" && !window.confirm(`"${category.name}" ক্যাটাগরিটি মুছে ফেলবেন?`)) {
      return;
    }

    setDeletingId(category.id);
    try {
      const response = await fetch(`/api/categories/${category.id}`, { method: "DELETE" });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error || "ক্যাটাগরি মুছে ফেলা যায়নি।");
      toast({ title: "ক্যাটাগরি মুছে ফেলা হয়েছে", description: category.name });
      await load();
    } catch (error) {
      toast({
        variant: "destructive",
        title: "মুছে ফেলা যায়নি",
        description: error instanceof Error ? error.message : "আবার চেষ্টা করুন।",
      });
    } finally {
      setDeletingId(null);
    }
  };

  const changeStoreType = async (seedDefaults: boolean) => {
    if (seedDefaults) setIsSeeding(true);
    else setIsSavingType(true);
    try {
      const response = await fetch("/api/business/store-type", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storeType: draftStoreType, seedDefaults }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error || "দোকানের ধরন পরিবর্তন করা যায়নি।");

      toast({
        title: "দোকানের ধরন সংরক্ষণ হয়েছে",
        description: seedDefaults
          ? `${json.storeTypeLabel || draftStoreType} — ${json.seeded ?? 0}টি নতুন ক্যাটাগরি যোগ হয়েছে।`
          : json.storeTypeLabel || draftStoreType,
      });
      await load();
    } catch (error) {
      toast({
        variant: "destructive",
        title: "পরিবর্তন হয়নি",
        description: error instanceof Error ? error.message : "আবার চেষ্টা করুন।",
      });
    } finally {
      setIsSavingType(false);
      setIsSeeding(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Store className="h-4 w-4 text-primary" />
            দোকানের ধরন
          </CardTitle>
          <CardDescription>
            দোকানের ধরন ঠিক করলে ক্যাটাগরি ও পণ্যের তথ্য (সাইজ, রঙ, ব্র্যান্ড, মেয়াদ) সেই অনুযায়ী সাজানো হয়।
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {!hasLoadedStoreType ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              লোড হচ্ছে…
            </div>
          ) : (
            <>
          <div className="flex items-center gap-2 rounded-lg border bg-muted/30 p-2.5">
            <span className="text-xl">{profile.icon}</span>
            <div className="min-w-0">
              <p className="text-sm font-medium">{profile.label}</p>
              <p className="text-xs text-muted-foreground">{profile.description}</p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <Label className="text-xs">দোকানের ধরন বদলান</Label>
              <Select
                value={draftStoreType}
                onValueChange={(value) => setDraftStoreType(value as StoreTypeId)}
              >
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-80">
                  {STORE_TYPES.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.icon} {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              type="button"
              onClick={() => changeStoreType(false)}
              disabled={isSavingType || draftStoreType === storeType}
              className="h-9"
            >
              {isSavingType ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              ধরন সংরক্ষণ করুন
            </Button>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-lg border border-dashed p-2.5">
            <p className="text-xs text-muted-foreground">
              নতুন ধরনের স্ট্যান্ডার্ড ক্যাটাগরি যোগ করলে বর্তমান ক্যাটাগরি বা পণ্য মুছে যাবে না।
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 shrink-0 gap-1.5"
              onClick={() => changeStoreType(true)}
              disabled={isSeeding}
            >
              {isSeeding ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              ডিফল্ট ক্যাটাগরি যোগ করুন
            </Button>
          </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Tags className="h-4 w-4 text-primary" />
                ক্যাটাগরি ও পণ্যের তথ্য
              </CardTitle>
              <CardDescription>
                প্রতিটি ক্যাটাগরির জন্য ঠিক করুন পণ্য যোগ করার সময় কী কী তথ্য জিজ্ঞেস করা হবে।
              </CardDescription>
            </div>
            <Button type="button" size="sm" className="h-8 shrink-0 gap-1" onClick={openAdd}>
              <Plus className="h-3.5 w-3.5" />
              নতুন
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          {isLoading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              লোড হচ্ছে…
            </div>
          ) : categories.length === 0 ? (
            <div className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
              কোনো ক্যাটাগরি নেই। উপরের “ডিফল্ট ক্যাটাগরি যোগ করুন” চাপুন বা “নতুন” দিয়ে নিজে বানান।
            </div>
          ) : (
            categories.map((category) => (
              <div
                key={category.id}
                className="flex items-center gap-2 rounded-lg border p-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate text-sm font-medium">{category.name}</p>
                    {category.nameBn && (
                      <span className="truncate text-xs text-muted-foreground">
                        {category.nameBn}
                      </span>
                    )}
                    {category.productCount > 0 && (
                      <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
                        {category.productCount} পণ্য
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {category.attributes.length > 0
                      ? category.attributes.map((attribute) => attribute.labelBn).join(" · ")
                      : "কোনো নির্দিষ্ট তথ্য নেই"}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0"
                  onClick={() => openEdit(category)}
                  aria-label={`${category.name} সম্পাদনা`}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0 text-destructive hover:text-destructive"
                  onClick={() => deleteCategory(category)}
                  disabled={deletingId === category.id}
                  aria-label={`${category.name} মুছুন`}
                >
                  {deletingId === category.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90dvh] w-[95vw] overflow-y-auto sm:max-w-130">
          <DialogHeader>
            <DialogTitle>{editing ? "ক্যাটাগরি সম্পাদনা" : "নতুন ক্যাটাগরি"}</DialogTitle>
            <DialogDescription>
              এই ক্যাটাগরির পণ্য যোগ করার সময় নিচের তথ্যগুলো জিজ্ঞেস করা হবে।
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="category-name">নাম (English)</Label>
                <Input
                  id="category-name"
                  value={form.name}
                  onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                  placeholder="Men's Wear"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="category-name-bn">নাম (বাংলা)</Label>
                <Input
                  id="category-name-bn"
                  value={form.nameBn}
                  onChange={(event) => setForm((current) => ({ ...current, nameBn: event.target.value }))}
                  placeholder="পুরুষদের পোশাক"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="category-description">বর্ণনা (ঐচ্ছিক)</Label>
              <Input
                id="category-description"
                value={form.description}
                onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                placeholder="Shirts, t-shirts, trousers"
              />
            </div>

            <div className="space-y-2 rounded-lg border p-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">পণ্যের তথ্য</p>
                  <p className="text-[11px] text-muted-foreground">
                    যেমন সাইজ, রঙ, ব্র্যান্ড, মেয়াদ শেষের তারিখ
                  </p>
                </div>
                <Button type="button" variant="outline" size="sm" className="h-7 gap-1" onClick={addAttribute}>
                  <Plus className="h-3.5 w-3.5" />
                  যোগ
                </Button>
              </div>

              {form.attributes.length === 0 && (
                <div className="rounded-md border border-dashed p-2 text-center text-xs text-muted-foreground">
                  এই ক্যাটাগরির জন্য কোনো নির্দিষ্ট তথ্য নেই।
                </div>
              )}

              {form.attributes.map((attribute, index) => (
                <div key={attribute.key} className="space-y-2 rounded-md bg-muted/40 p-2">
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      className="h-8 text-xs"
                      placeholder="Label (English) — Size"
                      value={attribute.label}
                      onChange={(event) => updateAttribute(index, { label: event.target.value })}
                    />
                    <Input
                      className="h-8 text-xs"
                      placeholder="লেবেল — সাইজ"
                      value={attribute.labelBn}
                      onChange={(event) => updateAttribute(index, { labelBn: event.target.value })}
                    />
                  </div>
                  <div className="flex gap-2">
                    <Select
                      value={attribute.type}
                      onValueChange={(value) =>
                        updateAttribute(index, { type: value as AttributeType })
                      }
                    >
                      <SelectTrigger className="h-8 w-32 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="text">টেক্সট</SelectItem>
                        <SelectItem value="number">সংখ্যা</SelectItem>
                        <SelectItem value="select">তালিকা</SelectItem>
                        <SelectItem value="date">তারিখ</SelectItem>
                      </SelectContent>
                    </Select>
                    {attribute.type === "select" && (
                      <Input
                        className="h-8 flex-1 text-xs"
                        placeholder="S, M, L, XL"
                        value={attribute.optionsText}
                        onChange={(event) =>
                          updateAttribute(index, { optionsText: event.target.value })
                        }
                      />
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0 text-destructive"
                      onClick={() => removeAttribute(index)}
                      aria-label="তথ্য সরান"
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} disabled={isSaving}>
              বাতিল
            </Button>
            <Button type="button" onClick={saveCategory} disabled={isSaving}>
              {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              সংরক্ষণ করুন
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <p className="text-[11px] text-muted-foreground">
        {t("categories")} — পণ্য যোগ করার সময় নির্বাচিত ক্যাটাগরি অনুযায়ী ফর্মের ঘরগুলো বদলে যাবে।
      </p>
    </div>
  );
}
