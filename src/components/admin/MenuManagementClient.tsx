"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import type { Category, MenuItem } from "@/types/database";
import { formatPaise } from "@/lib/format";
import { Modal } from "@/components/shared/Modal";
import { ConfirmationDialog } from "@/components/shared/ConfirmationDialog";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmptyState } from "@/components/shared/EmptyState";

export function MenuManagementClient() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Category modal
  const [catOpen, setCatOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catName, setCatName] = useState("");
  const [catSort, setCatSort] = useState("0");
  const [catSaving, setCatSaving] = useState(false);

  // Item modal
  const [itemOpen, setItemOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [formCategoryId, setFormCategoryId] = useState("");
  const [formName, setFormName] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formPriceInr, setFormPriceInr] = useState("");
  const [formImageUrl, setFormImageUrl] = useState("");
  const [formAvailable, setFormAvailable] = useState(true);
  const [itemSaving, setItemSaving] = useState(false);

  const [deleteItemTarget, setDeleteItemTarget] = useState<MenuItem | null>(null);
  const [deleteCatTarget, setDeleteCatTarget] = useState<Category | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadMenu = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/menu-items", { cache: "no-store" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error || "Failed to load menu.");
        return;
      }
      const data = await res.json();
      setCategories(data.categories ?? []);
      setItems(data.items ?? []);
      setError(null);
    } catch {
      setError("Network error while loading menu.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMenu();
  }, [loadMenu]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2500);
  };

  const openNewCategory = () => {
    setEditingCat(null);
    setCatName("");
    setCatSort(String(categories.length + 1));
    setCatOpen(true);
  };

  const openEditCategory = (cat: Category) => {
    setEditingCat(cat);
    setCatName(cat.name);
    setCatSort(String(cat.sort_order));
    setCatOpen(true);
  };

  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatSaving(true);
    setError(null);
    try {
      const payload = {
        name: catName.trim(),
        sortOrder: Number.parseInt(catSort, 10) || 0,
      };
      const res = await fetch(
        editingCat
          ? `/api/admin/categories/${editingCat.id}`
          : "/api/admin/categories",
        {
          method: editingCat ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save category.");
        return;
      }
      setCatOpen(false);
      flashNotice(editingCat ? "Category updated." : "Category added.");
      await loadMenu();
    } finally {
      setCatSaving(false);
    }
  };

  const confirmDeleteCategory = async () => {
    if (!deleteCatTarget) return;
    setBusyId(deleteCatTarget.id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/categories/${deleteCatTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not delete category.");
      } else {
        flashNotice("Category deleted.");
        await loadMenu();
      }
      setDeleteCatTarget(null);
    } finally {
      setBusyId(null);
    }
  };

  const openNewItem = () => {
    setEditingItem(null);
    setFormCategoryId(categories[0]?.id ?? "");
    setFormName("");
    setFormDesc("");
    setFormPriceInr("");
    setFormImageUrl("");
    setFormAvailable(true);
    setItemOpen(true);
  };

  const openEditItem = (item: MenuItem) => {
    setEditingItem(item);
    setFormCategoryId(item.category_id);
    setFormName(item.name);
    setFormDesc(item.description);
    setFormPriceInr((item.price_paise / 100).toFixed(2));
    setFormImageUrl(item.image_url ?? "");
    setFormAvailable(item.available);
    setItemOpen(true);
  };

  const saveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedPrice = Number(formPriceInr);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setError("Enter a valid price in INR.");
      return;
    }
    const pricePaise = Math.round(parsedPrice * 100);

    setItemSaving(true);
    setError(null);
    try {
      const payload = {
        categoryId: formCategoryId,
        name: formName.trim(),
        description: formDesc.trim(),
        imageUrl: formImageUrl.trim(),
        pricePaise,
        available: formAvailable,
      };
      const res = await fetch(
        editingItem
          ? `/api/admin/menu-items/${editingItem.id}`
          : "/api/admin/menu-items",
        {
          method: editingItem ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save menu item.");
        return;
      }
      setItemOpen(false);
      flashNotice(editingItem ? "Dish updated." : "Dish added.");
      await loadMenu();
    } finally {
      setItemSaving(false);
    }
  };

  const toggleAvailable = async (item: MenuItem) => {
    setBusyId(item.id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/menu-items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ available: !item.available }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not update availability.");
        return;
      }
      flashNotice(
        !item.available ? `${item.name} marked Available.` : `${item.name} marked Sold out.`,
      );
      await loadMenu();
    } finally {
      setBusyId(null);
    }
  };

  const confirmDeleteItem = async () => {
    if (!deleteItemTarget) return;
    setBusyId(deleteItemTarget.id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/menu-items/${deleteItemTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error || "Could not delete dish.");
      } else {
        flashNotice("Dish hidden from menu (old bills remain intact).");
        await loadMenu();
      }
      setDeleteItemTarget(null);
    } finally {
      setBusyId(null);
    }
  };

  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Menu</h1>
          <p className="text-xs text-[var(--admin-muted)] mt-0.5">
            Add, edit, toggle sold-out, or hide dishes. Deleting archives the item so past
            bills stay accurate.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openNewCategory}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--admin-border)] bg-white px-3.5 py-2 text-xs font-medium hover:bg-slate-50"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Category
          </button>
          <button
            type="button"
            onClick={openNewItem}
            disabled={categories.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--admin-accent)] hover:bg-[var(--admin-accent-hover)] text-white px-3.5 py-2 text-xs font-semibold disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Dish
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          {notice}
        </div>
      )}

      {loading ? (
        <LoadingState label="Loading menu..." />
      ) : (
        <>
          {/* Categories */}
          <section className="space-y-2.5">
            <h2 className="text-sm font-semibold text-slate-800">
              Categories ({categories.length})
            </h2>
            {categories.length === 0 ? (
              <EmptyState title="No categories yet" />
            ) : (
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="inline-flex items-center gap-2 rounded-xl border border-[var(--admin-border)] bg-white px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-slate-900">{cat.name}</span>
                    <span className="text-slate-400">#{cat.sort_order}</span>
                    <button
                      type="button"
                      onClick={() => openEditCategory(cat)}
                      aria-label={`Edit ${cat.name}`}
                      className="text-slate-400 hover:text-blue-700"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteCatTarget(cat)}
                      aria-label={`Delete ${cat.name}`}
                      className="text-slate-400 hover:text-red-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Items table */}
          <section className="space-y-2.5">
            <h2 className="text-sm font-semibold text-slate-800">
              Dishes ({items.length})
            </h2>
            {items.length === 0 ? (
              <EmptyState title="No dishes yet" description="Click Add Dish to create your first item." />
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-[var(--admin-border)] bg-white shadow-sm">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-[var(--admin-border)] text-xs text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Dish</th>
                      <th className="px-4 py-3 font-semibold">Category</th>
                      <th className="px-4 py-3 font-semibold text-right">Price</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{item.name}</div>
                          {item.description && (
                            <div className="text-xs text-slate-500 line-clamp-1">
                              {item.description}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {catMap.get(item.category_id) ?? "—"}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-900">
                          {formatPaise(item.price_paise)}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => void toggleAvailable(item)}
                            className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                              item.available
                                ? "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                                : "bg-red-50 text-red-800 border-red-200 hover:bg-red-100"
                            }`}
                          >
                            {item.available ? "Available" : "Sold out"}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditItem(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 mr-1.5"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteItemTarget(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="w-3 h-3" />
                            Hide
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {/* Category Modal */}
      <Modal
        open={catOpen}
        title={editingCat ? "Edit Category" : "Add Category"}
        onClose={() => setCatOpen(false)}
      >
        <form onSubmit={saveCategory} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Name</label>
            <input
              type="text"
              required
              maxLength={60}
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Sort order
            </label>
            <input
              type="number"
              value={catSort}
              onChange={(e) => setCatSort(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCatOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={catSaving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 text-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
            >
              {catSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              Save
            </button>
          </div>
        </form>
      </Modal>

      {/* Menu Item Modal */}
      <Modal
        open={itemOpen}
        title={editingItem ? "Edit Dish" : "Add Dish"}
        onClose={() => setItemOpen(false)}
      >
        <form onSubmit={saveItem} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Category
            </label>
            <select
              required
              value={formCategoryId}
              onChange={(e) => setFormCategoryId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Name</label>
            <input
              type="text"
              required
              maxLength={100}
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Description
            </label>
            <textarea
              rows={2}
              maxLength={400}
              value={formDesc}
              onChange={(e) => setFormDesc(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Price (INR, excl. GST)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={formPriceInr}
                onChange={(e) => setFormPriceInr(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Image URL (optional)
              </label>
              <input
                type="text"
                value={formImageUrl}
                onChange={(e) => setFormImageUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={formAvailable}
              onChange={(e) => setFormAvailable(e.target.checked)}
            />
            Available for ordering
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setItemOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={itemSaving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 text-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
            >
              {itemSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              Save Dish
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={deleteItemTarget !== null}
        title="Hide dish from menu?"
        message={`"${deleteItemTarget?.name}" will be hidden from customers. Old bills and orders stay untouched.`}
        confirmLabel="Hide Dish"
        destructive
        busy={busyId === deleteItemTarget?.id}
        onConfirm={() => void confirmDeleteItem()}
        onCancel={() => setDeleteItemTarget(null)}
      />

      <ConfirmationDialog
        open={deleteCatTarget !== null}
        title="Delete category?"
        message={`Delete "${deleteCatTarget?.name}"? Only empty categories can be deleted.`}
        confirmLabel="Delete"
        destructive
        busy={busyId === deleteCatTarget?.id}
        onConfirm={() => void confirmDeleteCategory()}
        onCancel={() => setDeleteCatTarget(null)}
      />
    </div>
  );
}
