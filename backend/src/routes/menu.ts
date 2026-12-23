import { Router } from "express";
import { pool } from "../lib/db";

export const menuRouter = Router();

function inferCategory(name: string): "COFFE" | "NON_COFFE" | "SNACK" {
  const lower = name.toLowerCase();
  if (
    lower.includes("matcha") ||
    lower.includes("choco") ||
    lower.includes("tea") ||
    lower.includes("berry") ||
    lower.includes("milk")
  ) {
    return "NON_COFFE";
  }
  if (
    lower.includes("fried") ||
    lower.includes("onion") ||
    lower.includes("tahu") ||
    lower.includes("tempe") ||
    lower.includes("snack") ||
    lower.includes("cake") ||
    lower.includes("croissant")
  ) {
    return "SNACK";
  }
  return "COFFE";
}

function mapProductType(
  productType: string | null | undefined,
  name: string
): "COFFE" | "NON_COFFE" | "SNACK" {
  if (productType) {
    const t = productType.toLowerCase();
    if (t.includes("non")) return "NON_COFFE";
    if (t.includes("snack")) return "SNACK";
    if (t.includes("coffe")) return "COFFE";
  }
  return inferCategory(name);
}

function inferImageKey(name: string, category: "COFFE" | "NON_COFFE" | "SNACK"): string {
  const lower = name.toLowerCase();
  if (lower.includes("bundle")) return "biscoff-latte";
  if (lower.includes("matcha")) return "menu-iced-matcha";
  if (lower.includes("choco")) return "menu-iced-chocolate";
  if (lower.includes("tea") || lower.includes("lychee")) return "menu-lychee-tea";
  if (lower.includes("biscoff")) return "menu-biscoffe";
  if (lower.includes("cappuc") || lower.includes("latte")) return "menu-coffee-classic";
  if (lower.includes("espresso")) return "menu-americano";
  if (lower.includes("americano")) return "menu-americano-ice";
  if (lower.includes("onion")) return "menu-onion-ring";
  if (lower.includes("tahu")) return "menu-tahu-cabe";
  if (lower.includes("tempe")) return "menu-tempe";
  if (category === "SNACK") return "menu-onion-ring";
  if (category === "NON_COFFE") return "menu-iced-chocolate";
  return "menu-coffee-classic";
}

function buildDescription(name: string, ingredients: string[]): string {
  const lower = name.toLowerCase();
  if (lower.includes("bundle")) {
    return "Paket promo spesial Biscoff Latte & Berry Lactose harga hemat Rp 49K!";
  }
  if (lower.includes("tempe")) {
    return "Tempe khas Malang yang digoreng tipis dan renyah, disajikan dengan rasa gurih yang khas dan bikin nagih.";
  }
  if (ingredients.length > 0) {
    return `Dibuat segar menggunakan ${ingredients.join(", ")}.`;
  }
  return `Menu spesial ${name} pilihan terbaik dari Sanubari Coffee.`;
}

// Reads Product + Recipe + ingredientStock and computes real-time stock availability
menuRouter.get("/", async (req, res) => {
  const categoryFilter = req.query.category as string | undefined;
  const search = (req.query.q as string | undefined)?.trim().toLowerCase();

  try {
    type MenuRow = {
      product_id: string;
      product_name: string;
      product_price: number;
      product_type?: string | null;
      product_image?: string | null;
      ingredients: string[] | null;
      is_out_of_stock: boolean;
      max_servings: number | null;
    };

    let rows: MenuRow[];
    try {
      const resQuery = await pool.query<MenuRow>(
        `SELECT
           p.product_id,
           p.product_name,
           p.product_price,
           p.product_type,
           p.product_image,
           COALESCE(
             ARRAY_AGG(i.ingredient_name ORDER BY i.ingredient_name)
               FILTER (WHERE i.ingredient_name IS NOT NULL),
             '{}'
           ) AS ingredients,
           COALESCE(BOOL_OR(i.stock_qty < r.quantity_used), FALSE) AS is_out_of_stock,
           MIN(FLOOR(i.stock_qty / NULLIF(r.quantity_used, 0)))::INT AS max_servings
         FROM Product p
         LEFT JOIN Recipe r ON p.product_id = r.product_id
         LEFT JOIN ingredientStock i ON r.ingredient_id = i.ingredient_id
         GROUP BY p.product_id, p.product_name, p.product_price, p.product_type, p.product_image
         ORDER BY p.product_id ASC`
      );
      rows = resQuery.rows;
    } catch {
      // Fallback if product_image / product_type column hasn't been added via ALTER TABLE yet
      const resQuery = await pool.query<MenuRow>(
        `SELECT
           p.product_id,
           p.product_name,
           p.product_price,
           COALESCE(
             ARRAY_AGG(i.ingredient_name ORDER BY i.ingredient_name)
               FILTER (WHERE i.ingredient_name IS NOT NULL),
             '{}'
           ) AS ingredients,
           COALESCE(BOOL_OR(i.stock_qty < r.quantity_used), FALSE) AS is_out_of_stock,
           MIN(FLOOR(i.stock_qty / NULLIF(r.quantity_used, 0)))::INT AS max_servings
         FROM Product p
         LEFT JOIN Recipe r ON p.product_id = r.product_id
         LEFT JOIN ingredientStock i ON r.ingredient_id = i.ingredient_id
         GROUP BY p.product_id, p.product_name, p.product_price
         ORDER BY p.product_id ASC`
      );
      rows = resQuery.rows;
    }

    let items = rows.map((row, idx) => {
      const id = row.product_id.trim();
      const category = mapProductType(row.product_type, row.product_name);
      const ingredients = row.ingredients || [];
      return {
        id,
        slug: id.toLowerCase(),
        name: row.product_name,
        description: buildDescription(row.product_name, ingredients),
        ingredients,
        price: Number(row.product_price),
        category,
        imageKey: inferImageKey(row.product_name, category),
        imageUrl: row.product_image || null,
        stock: row.max_servings ?? 20,
        isOutOfStock: Boolean(row.is_out_of_stock),
        isRecommended: idx < 4,
        isSpecial: idx % 2 === 0,
      };
    });

    if (categoryFilter && ["COFFE", "NON_COFFE", "SNACK"].includes(categoryFilter)) {
      items = items.filter((i) => i.category === categoryFilter);
    }
    if (search) {
      items = items.filter(
        (i) =>
          i.name.toLowerCase().includes(search) ||
          i.description.toLowerCase().includes(search)
      );
    }

    res.json({ items });
  } catch (err) {
    console.error("Menu query error:", err);
    res.status(500).json({ error: "Gagal mengambil menu dari tabel Product" });
  }
});
