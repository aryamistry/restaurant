"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, AlertTriangle, Loader2, Pencil, Plus, Save, Trash2 } from "lucide-react";
import type { Ingredient, RecipeItem } from "@/types/database";
import { convertAmount, INGREDIENT_UNITS, type IngredientUnit } from "@/lib/units";
import { Modal } from "@/components/shared/Modal";
import { LoadingState } from "@/components/shared/LoadingState";
import { StatusBadge } from "@/components/shared/StatusBadge";

interface SimpleMenuItem {
  id: string;
  name: string;
  category_id: string;
}

interface RecipeDraftRow {
  ingredientId: string;
  quantityUsed: string;
}

export function InventoryClient() {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [menuItems, setMenuItems] = useState<SimpleMenuItem[]>([]);
  const [recipeItems, setRecipeItems] = useState<RecipeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Ingredient modal
  const [ingOpen, setIngOpen] = useState(false);
  const [editingIng, setEditingIng] = useState<Ingredient | null>(null);
  const [ingName, setIngName] = useState("");
  const [ingUnit, setIngUnit] = useState<IngredientUnit>("g");
  const [ingQty, setIngQty] = useState("0");
  const [ingLow, setIngLow] = useState("0");
  // Amounts nobody typed are left out of the request, so the server converts them.
  const [qtyEdited, setQtyEdited] = useState(false);
  const [lowEdited, setLowEdited] = useState(false);
  const [ingSaving, setIngSaving] = useState(false);

  // Recipe editor
  const [selectedDishId, setSelectedDishId] = useState<string>("");
  const [recipeDraft, setRecipeDraft] = useState<RecipeDraftRow[]>([]);
  const [recipeSaving, setRecipeSaving] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/recipes", { cache: "no-store" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error || "Failed to load inventory.");
        return;
      }
      const data = await res.json();
      setIngredients(data.ingredients ?? []);
      setMenuItems(data.menuItems ?? []);
      setRecipeItems(data.recipeItems ?? []);
      setSelectedDishId((prev) => prev || data.menuItems?.[0]?.id || "");
      setError(null);
    } catch {
      setError("Network error while loading inventory.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!selectedDishId) {
      setRecipeDraft([]);
      return;
    }
    const existing = recipeItems
      .filter((r) => r.menu_item_id === selectedDishId)
      .map((r) => ({
        ingredientId: r.ingredient_id,
        quantityUsed: String(r.quantity_used),
      }));
    setRecipeDraft(existing);
  }, [selectedDishId, recipeItems]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2500);
  };

  const openNewIngredient = () => {
    setEditingIng(null);
    setIngName("");
    setIngUnit("g");
    setIngQty("0");
    setIngLow("100");
    setQtyEdited(true);
    setLowEdited(true);
    setIngOpen(true);
  };

  const openEditIngredient = (ing: Ingredient) => {
    setEditingIng(ing);
    setIngName(ing.name);
    setIngUnit(ing.unit);
    setIngQty(String(ing.quantity));
    setIngLow(String(ing.low_limit));
    setQtyEdited(false);
    setLowEdited(false);
    setIngOpen(true);
  };

  const changeUnit = (next: IngredientUnit) => {
    if (editingIng) {
      // Show the same stock in the new unit. Typed amounts are converted too.
      const convert = (value: string) => {
        const converted = value.trim() === "" ? null : convertAmount(Number(value), ingUnit, next);
        return converted === null || !Number.isFinite(converted) ? value : String(converted);
      };
      setIngQty(convert);
      setIngLow(convert);
    }
    setIngUnit(next);
  };

  const saveIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    setIngSaving(true);
    setError(null);
    try {
      const payload = {
        name: ingName.trim(),
        unit: ingUnit,
        ...(qtyEdited && { quantity: Number(ingQty) }),
        ...(lowEdited && { lowLimit: Number(ingLow) }),
      };
      const res = await fetch(
        editingIng
          ? `/api/admin/ingredients/${editingIng.id}`
          : "/api/admin/ingredients",
        {
          method: editingIng ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save ingredient.");
        return;
      }
      setIngOpen(false);
      flashNotice(editingIng ? "Ingredient updated (movement logged if quantity changed)." : "Ingredient added.");
      await loadAll();
    } finally {
      setIngSaving(false);
    }
  };

  const addRecipeRow = () => {
    const unused = ingredients.find(
      (i) => !recipeDraft.some((r) => r.ingredientId === i.id),
    );
    if (!unused) return;
    setRecipeDraft((prev) => [...prev, { ingredientId: unused.id, quantityUsed: "10" }]);
  };

  const saveRecipe = async () => {
    if (!selectedDishId) return;
    setRecipeSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/recipes/${selectedDishId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: recipeDraft.map((r) => ({
            ingredientId: r.ingredientId,
            quantityUsed: Number(r.quantityUsed),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save recipe.");
        return;
      }
      flashNotice("Recipe updated.");
      await loadAll();
    } finally {
      setRecipeSaving(false);
    }
  };

  const lowStockCount = ingredients.filter((i) => i.quantity <= i.low_limit).length;
  const ingMap = new Map(ingredients.map((i) => [i.id, i]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Inventory &amp; Recipes</h1>
          <p className="text-xs text-[var(--admin-muted)] mt-0.5">
            Track ingredient quantities, low limits, and dish recipe mappings used when
            kitchen accepts a KOT.
          </p>
        </div>

        <button
          type="button"
          onClick={openNewIngredient}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--admin-accent)] hover:bg-[var(--admin-accent-hover)] text-white px-3.5 py-2 text-xs font-semibold"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Ingredient
        </button>
      </div>

      {lowStockCount > 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-900">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            {lowStockCount} {lowStockCount === 1 ? "ingredient is" : "ingredients are"} at
            or below low limit. Restock soon (orders are not blocked).
          </span>
        </div>
      )}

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
        <LoadingState label="Loading inventory..." />
      ) : (
        <>
          {/* Ingredients table */}
          <section className="space-y-2.5">
            <h2 className="text-sm font-semibold text-slate-800">
              Ingredients ({ingredients.length})
            </h2>
            <div className="overflow-x-auto rounded-2xl border border-[var(--admin-border)] bg-white shadow-sm">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-[var(--admin-border)] text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Ingredient</th>
                    <th className="px-4 py-3 font-semibold text-right">Quantity</th>
                    <th className="px-4 py-3 font-semibold text-right">Low Limit</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ingredients.map((ing) => {
                    const isLow = ing.quantity <= ing.low_limit;
                    return (
                      <tr
                        key={ing.id}
                        className={isLow ? "bg-red-50/40" : "hover:bg-slate-50/70"}
                      >
                        <td className="px-4 py-3 font-medium text-slate-900">{ing.name}</td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-900">
                          {ing.quantity} {ing.unit}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-600">
                          {ing.low_limit} {ing.unit}
                        </td>
                        <td className="px-4 py-3">
                          {isLow ? (
                            <StatusBadge status="low_stock" />
                          ) : (
                            <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                              OK
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openEditIngredient(ing)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit / Restock
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Recipe mapping editor */}
          <section className="rounded-2xl border border-[var(--admin-border)] bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Recipe Mapping</h2>
                <p className="text-xs text-slate-500">
                  Choose a dish to edit how much of each ingredient is deducted per unit.
                </p>
              </div>
              <select
                value={selectedDishId}
                onChange={(e) => setSelectedDishId(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {menuItems.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              {recipeDraft.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">
                  No ingredients mapped for this dish yet.
                </p>
              ) : (
                recipeDraft.map((row, idx) => (
                  <div key={`${row.ingredientId}-${idx}`} className="flex items-center gap-2">
                    <select
                      value={row.ingredientId}
                      onChange={(e) =>
                        setRecipeDraft((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, ingredientId: e.target.value } : r,
                          ),
                        )
                      }
                      className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                    >
                      {ingredients.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.name} ({i.unit})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step="0.001"
                      min="0.001"
                      value={row.quantityUsed}
                      onChange={(e) =>
                        setRecipeDraft((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, quantityUsed: e.target.value } : r,
                          ),
                        )
                      }
                      className="w-28 rounded-xl border border-slate-300 px-3 py-2 text-xs text-right"
                    />
                    <span className="text-xs text-slate-500 w-10">
                      {ingMap.get(row.ingredientId)?.unit ?? ""}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setRecipeDraft((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Remove ingredient from recipe"
                      className="p-2 text-slate-400 hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={addRecipeRow}
                disabled={recipeDraft.length >= ingredients.length}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Ingredient Row
              </button>
              <button
                type="button"
                disabled={recipeSaving || !selectedDishId}
                onClick={() => void saveRecipe()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 text-xs font-semibold disabled:opacity-50"
              >
                {recipeSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                Save Recipe
              </button>
            </div>
          </section>
        </>
      )}

      {/* Ingredient Modal */}
      <Modal
        open={ingOpen}
        title={editingIng ? `Edit ${editingIng.name}` : "Add Ingredient"}
        description={
          editingIng
            ? "Changing the quantity logs a manual stock movement. Changing the unit converts the stock, recipes and history."
            : undefined
        }
        onClose={() => setIngOpen(false)}
      >
        <form onSubmit={saveIngredient} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Name</label>
            <input
              type="text"
              required
              maxLength={80}
              value={ingName}
              onChange={(e) => setIngName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label
                htmlFor="ingredient-unit"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Unit
              </label>
              <select
                id="ingredient-unit"
                value={ingUnit}
                onChange={(e) => changeUnit(e.target.value as IngredientUnit)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {INGREDIENT_UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Quantity ({ingUnit})
              </label>
              <input
                type="number"
                step={qtyEdited ? "0.001" : "any"}
                required
                value={ingQty}
                onChange={(e) => {
                  setIngQty(e.target.value);
                  setQtyEdited(true);
                }}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Low Limit ({ingUnit})
              </label>
              <input
                type="number"
                step={lowEdited ? "0.001" : "any"}
                min="0"
                required
                value={ingLow}
                onChange={(e) => {
                  setIngLow(e.target.value);
                  setLowEdited(true);
                }}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIngOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={ingSaving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 text-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
            >
              {ingSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              Save
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
