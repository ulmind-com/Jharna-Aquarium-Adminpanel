import {
  Camera,
  Check,
  Eye,
  Flame,
  Flower2,
  FolderPlus,
  HeartPulse,
  Image as ImageIcon,
  IndianRupee,
  Leaf,
  Package,
  PawPrint,
  Plus,
  Ruler,
  RefreshCw,
  Search,
  Sparkles,
  Sprout,
  Star,
  Tag,
  Upload,
  Wind,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api, uploadImage } from "../api";
import { resolveStorefrontAsset } from "../config";

const emptySpec = {
  plant_type: "", sunlight: "", watering: "", difficulty_level: "",
  height_range: "", spread: "", flowering: false, flower_color: "",
  fragrant: false, pet_safe: false, air_purifying: false, medicinal: false,
  season: "", soil_type: "", growth_rate: "", max_height: "",
  origin: "", scientific_name: "", common_names: [] as string[],
  temperature_range: "", humidity: "",
};

const empty = {
  title: "", description: "", short_description: "", tags: [] as string[], brand: "", category_id: "",
  extra_category_ids: [] as string[],
  mrp: 0, price: 0, discount_pct: 0, discount_on: "price",
  cgst: "" as number | string, sgst: "" as number | string, igst: "" as number | string,
  images: [] as string[],
  sizes: [] as any[],
  plant_spec: { ...emptySpec },
  care_instructions: "", care_tips: [] as string[], includes: [] as string[],
  warranty: "30-day plant guarantee",
  sku: "", shipping_weight: "" as number | string,
  stock: 0, low_stock_threshold: 5,
  rating: 0, review_count: 0, sold_count: 0,
  is_active: true, is_featured: false, is_bestseller: false, is_new_arrival: false,
};

const slugifyCat = (s: string) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export default function ProductEditor() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const nav = useNavigate();
  const prefillCategoryId = !id ? searchParams.get("category_id") || "" : "";
  const [f, setF] = useState(() => ({ ...empty, category_id: prefillCategoryId }));
  const [cats, setCats] = useState<any[]>([]);
  const [brands, setBrands] = useState<any[]>([]);
  const [brandFocus, setBrandFocus] = useState(false);
  const [brandCreating, setBrandCreating] = useState(false);
  const [quickCatOpen, setQuickCatOpen] = useState(false);
  const [quickCatName, setQuickCatName] = useState("");
  const [quickCatParent, setQuickCatParent] = useState("");
  const [quickCatImg, setQuickCatImg] = useState("");
  const [quickCatSaving, setQuickCatSaving] = useState(false);
  const [quickCatUploading, setQuickCatUploading] = useState(false);
  const [quickCatErr, setQuickCatErr] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const [uploading, setUploading] = useState(false);
  const genFile = useRef<HTMLInputElement>(null);

  const set = (k: string, v: any) => setF((p) => ({ ...p, [k]: v }));
  const setSpec = (k: string, v: any) => setF((p) => ({ ...p, plant_spec: { ...p.plant_spec, [k]: v } }));

  const [catSearch, setCatSearch] = useState("");
  const [refreshingCats, setRefreshingCats] = useState(false);

  const loadCategories = async () => {
    setRefreshingCats(true);
    try {
      const data = await api.get<any[]>("/categories");
      setCats(Array.isArray(data) ? data : []);
    } catch {
      // ignore
    } finally {
      setRefreshingCats(false);
    }
  };

  useEffect(() => {
    loadCategories();
    api.get("/brands").then(setBrands).catch(() => {});
    if (id) api.get(`/products/${id}`).then((p) => setF({
      ...empty,
      ...p,
      category_id: p.category_id || "",
      extra_category_ids: p.extra_category_ids || [],
      plant_spec: { ...emptySpec, ...(p.plant_spec || {}) },
      care_tips: p.care_tips || [],
      includes: p.includes || [],
      sizes: p.sizes || [],
    }));
  }, [id]);

  useEffect(() => {
    if (!id && prefillCategoryId) {
      setF((prev) => ({ ...prev, category_id: prefillCategoryId }));
    }
  }, [id, prefillCategoryId]);

  const { rootCategories, subcategoriesByParent, orphanCategories, filteredCategories } = useMemo(() => {
    const byId = new Map<string, any>();
    cats.forEach((c) => {
      if (c && c.id) byId.set(String(c.id), c);
    });

    const roots: any[] = [];
    const subsByParent: Record<string, any[]> = {};
    const orphans: any[] = [];

    cats.forEach((c) => {
      if (!c || !c.id) return;
      const pid = c.parent_id ? String(c.parent_id).trim() : null;
      if (!pid) {
        roots.push(c);
      } else if (byId.has(pid)) {
        if (!subsByParent[pid]) subsByParent[pid] = [];
        subsByParent[pid].push(c);
      } else {
        orphans.push(c);
      }
    });

    roots.sort((a, b) => (a.order ?? 50) - (b.order ?? 50) || a.name.localeCompare(b.name));
    Object.values(subsByParent).forEach((list) => {
      list.sort((a, b) => (a.order ?? 50) - (b.order ?? 50) || a.name.localeCompare(b.name));
    });
    orphans.sort((a, b) => a.name.localeCompare(b.name));

    const s = catSearch.trim().toLowerCase();
    const filtered = s
      ? cats.filter(
          (c) =>
            (c.name && c.name.toLowerCase().includes(s)) ||
            (c.slug && c.slug.toLowerCase().includes(s)),
        )
      : [];

    return {
      rootCategories: roots,
      subcategoriesByParent: subsByParent,
      orphanCategories: orphans,
      filteredCategories: filtered,
    };
  }, [cats, catSearch]);

  const selectedCat = cats.find((c) => c.id === f.category_id) || null;
  const selectedParent = selectedCat?.parent_id
    ? cats.find((c) => c.id === selectedCat.parent_id) || null
    : null;

  const createQuickCategory = async () => {
    const cleanName = quickCatName.trim();
    const baseSlug = slugifyCat(cleanName);
    if (!cleanName || !baseSlug) {
      setQuickCatErr("Enter a category name first");
      return;
    }
    setQuickCatSaving(true);
    setQuickCatErr("");
    try {
      const parentObj = quickCatParent ? cats.find((c) => c.id === quickCatParent) : null;
      const slug = parentObj ? `${parentObj.slug}-${baseSlug}` : baseSlug;
      const created = await api.post<any>("/categories", {
        name: cleanName,
        slug,
        parent_id: quickCatParent || null,
        image: quickCatImg || null,
      });
      await loadCategories();
      set("category_id", created.id);
      setQuickCatOpen(false);
      setQuickCatName("");
      setQuickCatParent("");
      setQuickCatImg("");
    } catch (e: any) {
      setQuickCatErr(e?.message || "Could not create category");
    } finally {
      setQuickCatSaving(false);
    }
  };

  // live price preview
  const base = f.discount_on === "mrp" ? f.mrp : f.price;
  const final = f.discount_pct > 0 ? Math.round(base * (1 - f.discount_pct / 100) * 100) / 100 : f.price;
  const off = f.mrp > final ? Math.round(((f.mrp - final) / f.mrp) * 100) : 0;

  const uploadTo = async (files: FileList | null, cb: (urls: string[]) => void) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      const urls: string[] = [];
      for (const file of Array.from(files)) urls.push(await uploadImage(file));
      cb(urls);
    } catch (e: any) { setErr(e.message); } finally { setUploading(false); }
  };

  // --- Size variants ---
  const blankSize = () => ({ name: "", pot_size: "", pot_type: "", pot_color: "", height: "", price: "" as any, mrp: "" as any, discount_pct: "" as any, stock: 0, images: [] as string[], sku: "" });
  const addSize = () => set("sizes", [...f.sizes, blankSize()]);
  const updSize = (si: number, k: string, v: any) => set("sizes", f.sizes.map((s: any, idx: number) => (idx === si ? { ...s, [k]: v } : s)));
  const rmSize = (si: number) => set("sizes", f.sizes.filter((_: any, idx: number) => idx !== si));

  // --- Care tips ---
  const addTip = () => set("care_tips", [...f.care_tips, ""]);
  const updTip = (i: number, v: string) => set("care_tips", f.care_tips.map((t, idx) => idx === i ? v : t));
  const rmTip = (i: number) => set("care_tips", f.care_tips.filter((_, idx) => idx !== i));

  // --- Includes ---
  const defaultIncludes = ["Plant", "Pot", "Soil", "Pebbles", "Care Card"];
  const toggleInclude = (item: string) => {
    if (f.includes.includes(item)) set("includes", f.includes.filter((i) => i !== item));
    else set("includes", [...f.includes, item]);
  };

  const save = async () => {
    setErr("");
    if (!f.title || !f.price) { setErr("Title and selling price are required"); return; }

    const { rating, review_count, sold_count, ...rest } = f as any;
    const body = {
      ...rest,
      short_description: f.short_description || null,
      tags: f.tags,
      category_id: f.category_id || null,
      extra_category_ids: f.extra_category_ids || [],
      mrp: Number(f.mrp), price: Number(f.price), discount_pct: Number(f.discount_pct),
      cgst: f.cgst === "" ? null : Number(f.cgst),
      sgst: f.sgst === "" ? null : Number(f.sgst),
      igst: f.igst === "" ? null : Number(f.igst),
      stock: Number(f.stock), low_stock_threshold: Number(f.low_stock_threshold),
      sku: f.sku || null,
      shipping_weight: f.shipping_weight === "" ? null : Number(f.shipping_weight),
      care_instructions: f.care_instructions || null,
      warranty: f.warranty || null,
      brand: f.brand || null,
      sizes: (f.sizes || [])
        .filter((s: any) => (s.name || "").trim())
        .map((s: any) => ({
          name: s.name.trim(),
          pot_size: (s.pot_size || "").trim() || null,
          pot_type: (s.pot_type || "").trim() || null,
          pot_color: (s.pot_color || "").trim() || null,
          height: (s.height || "").trim() || null,
          price: s.price === "" || s.price == null ? null : Number(s.price),
          mrp: s.mrp === "" || s.mrp == null ? null : Number(s.mrp),
          discount_pct: s.discount_pct === "" || s.discount_pct == null ? null : Number(s.discount_pct),
          stock: Number(s.stock) || 0,
          images: s.images || [],
          sku: (s.sku || "").trim() || null,
        })),
    };

    setSaving(true);
    try {
      if (id) await api.patch(`/products/${id}`, body);
      else await api.post("/products", body);
      nav("/products");
    } catch (e: any) { setErr(e.message); } finally { setSaving(false); }
  };

  const sp = f.plant_spec;

  return (
    <>
      <div className="between" style={{ marginBottom: 16, flexWrap: "wrap", gap: 10 }}>
        <h1 className="inline-icon" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", margin: 0 }}>
          <Leaf size={24} color="var(--primary)" aria-hidden="true" />
          <span>{id ? "Edit Plant" : "Add New Plant"}</span>
        </h1>
        {selectedCat && (
          <span className="pill green" style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 12px" }}>
            <FolderPlus size={14} aria-hidden="true" />
            <span>
              Category: {selectedParent ? `${selectedParent.name} / ` : ""}
              {selectedCat.name}
            </span>
          </span>
        )}
      </div>

      {/* Basic Info */}
      <div className="card">
        <h3 className="inline-icon" style={{ marginTop: 0, color: "var(--primary-dark)" }}>
          <Tag size={17} aria-hidden="true" />
          <span>Basic Information</span>
        </h3>
        <label>Plant Name *</label>
        <input value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Peace Lily (Spathiphyllum)" />
        <label>Description</label>
        <textarea rows={3} value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="Describe this plant — its beauty, benefits, and ideal placement..." />
        <label>Short Description (Subtitle)</label>
        <input value={f.short_description || ""} onChange={(e) => set("short_description", e.target.value)} placeholder="e.g. Stunning air-purifying plant" />
        <label>Tags (Comma separated)</label>
        <input
          value={f.tags.join(", ")}
          onChange={(e) => set("tags", e.target.value.split(",").map(t => t.trim()).filter(Boolean))}
          placeholder="e.g. indoor, air-purifying, low-maintenance, pet-safe"
        />
        <div className="row" style={{ marginTop: 16 }}>
          <div style={{ position: "relative" }}>
            <label>Brand / Nursery</label>
            <input
              type="text" autoComplete="off"
              value={f.brand} onChange={(e) => set("brand", e.target.value)}
              onFocus={() => setBrandFocus(true)}
              onBlur={() => setTimeout(() => setBrandFocus(false), 200)}
              placeholder="Select or type a brand..."
            />
            {brandFocus && (
              <div style={{ position: "absolute", top: "100%", left: 0, right: 0, background: "#fff", border: "1px solid var(--border)", zIndex: 10, borderRadius: 10, maxHeight: 200, overflowY: "auto", boxShadow: "0 4px 16px rgba(0,0,0,0.1)", marginTop: 4 }}>
                {brands.filter((b) => b.name.toLowerCase().includes(f.brand.toLowerCase())).map((b) => (
                  <div key={b.slug} style={{ padding: "10px 14px", cursor: "pointer", borderBottom: "1px solid #f0f0f0", fontSize: 14 }} onClick={() => set("brand", b.name)}>
                    {b.name}
                  </div>
                ))}
                {!brands.some((b) => b.name.toLowerCase() === f.brand.trim().toLowerCase()) && f.brand.trim() !== "" && (
                  <div style={{ padding: "10px 14px", cursor: "pointer", color: "var(--primary)", fontWeight: 600, fontSize: 14 }}
                       onClick={async () => {
                         try {
                           setBrandCreating(true);
                           const slug = f.brand.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
                           const res = await api.post("/brands", { name: f.brand.trim(), slug });
                           setBrands([...brands, res]);
                           set("brand", res.name);
                         } catch (e: any) { setErr(e.message); } finally { setBrandCreating(false); }
                       }}>
                    {brandCreating ? "Creating..." : `+ Add "${f.brand}" as new brand`}
                  </div>
                )}
              </div>
            )}
          </div>
          <div>
            <div className="between" style={{ marginBottom: 6 }}>
              <label style={{ margin: 0 }}>Category</label>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <button
                  type="button"
                  className="btn ghost sm"
                  style={{ padding: "4px 8px", fontSize: 12 }}
                  onClick={loadCategories}
                  title="Reload all categories from database"
                  disabled={refreshingCats}
                >
                  <RefreshCw size={12} className={refreshingCats ? "animate-spin" : ""} aria-hidden="true" />
                  <span>{refreshingCats ? "Refreshing..." : "Refresh"}</span>
                </button>
                <button
                  type="button"
                  className="btn ghost sm"
                  style={{ padding: "4px 10px", fontSize: 12 }}
                  onClick={() => { setQuickCatErr(""); setQuickCatOpen((o) => !o); }}
                >
                  <FolderPlus size={13} aria-hidden="true" />
                  <span>{quickCatOpen ? "Close" : "+ New Category"}</span>
                </button>
              </div>
            </div>

            {/* Quick Category Search & Filter */}
            <div style={{ position: "relative", marginBottom: 6 }}>
              <Search
                size={13}
                style={{
                  position: "absolute",
                  left: 10,
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "#94a3b8",
                  pointerEvents: "none",
                }}
                aria-hidden="true"
              />
              <input
                type="text"
                placeholder="Type to filter categories (e.g. bird, fish, plant, soil)..."
                value={catSearch}
                onChange={(e) => setCatSearch(e.target.value)}
                style={{
                  paddingLeft: 30,
                  paddingRight: catSearch ? 26 : 10,
                  fontSize: 12,
                  height: 32,
                  borderRadius: 8,
                }}
              />
              {catSearch && (
                <button
                  type="button"
                  onClick={() => setCatSearch("")}
                  style={{
                    position: "absolute",
                    right: 8,
                    top: "50%",
                    transform: "translateY(-50%)",
                    border: "none",
                    background: "transparent",
                    color: "#94a3b8",
                    cursor: "pointer",
                    padding: 0,
                  }}
                  title="Clear category filter"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            {/* Quick Category Suggestion Pills when searching */}
            {catSearch.trim() && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
                {filteredCategories.length > 0 ? (
                  filteredCategories.map((c) => {
                    const isSel = f.category_id === c.id;
                    const pCat = c.parent_id ? cats.find((x) => x.id === c.parent_id) : null;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          set("category_id", c.id);
                          setCatSearch("");
                        }}
                        style={{
                          padding: "4px 10px",
                          borderRadius: 8,
                          fontSize: 11.5,
                          fontWeight: isSel ? 700 : 500,
                          background: isSel ? "#15803d" : "#eef9f2",
                          color: isSel ? "#fff" : "#166534",
                          border: isSel ? "1px solid #15803d" : "1px solid #bbf7d0",
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                        }}
                      >
                        {pCat && <span style={{ opacity: 0.7 }}>{pCat.name} → </span>}
                        <span>{c.name}</span>
                        {isSel && <Check size={12} />}
                      </button>
                    );
                  })
                ) : (
                  <div style={{ fontSize: 11.5, color: "#94a3b8", padding: "2px 4px" }}>
                    No categories matching "{catSearch}". Use "+ New Category" to create it.
                  </div>
                )}
              </div>
            )}

            <select value={f.category_id} onChange={(e) => set("category_id", e.target.value)}>
              <option value="">— none —</option>
              {/* Top-level categories and their nested sub-categories */}
              {rootCategories.map((parent) => {
                const kids = subcategoriesByParent[parent.id] || [];
                return kids.length > 0 ? (
                  <optgroup key={parent.id} label={parent.name}>
                    <option value={parent.id}>{parent.name} (Parent / All)</option>
                    {kids.map((c) => (
                      <option key={c.id} value={c.id}>
                        ↳ {c.name}
                      </option>
                    ))}
                  </optgroup>
                ) : (
                  <option key={parent.id} value={parent.id}>
                    {parent.name}
                  </option>
                );
              })}
              {/* Orphan categories whose parent_id did not match any active category */}
              {orphanCategories.length > 0 && (
                <optgroup label="Other Categories">
                  {orphanCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>

            {selectedCat && (
              <div
                style={{
                  marginTop: 8,
                  padding: "8px 12px",
                  borderRadius: 12,
                  border: "1px solid #d1fae5",
                  background: "#f4fbf6",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                  {selectedCat.image ? (
                    <img
                      src={resolveStorefrontAsset(selectedCat.image)}
                      alt={selectedCat.name}
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: "50%",
                        objectFit: "contain",
                        background: "#fff",
                        border: "1px solid #bbf7d0",
                        padding: 3,
                        flexShrink: 0,
                      }}
                    />
                  ) : (
                    <span
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: "50%",
                        background: "#e7f5ec",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      <ImageIcon size={16} color="#15803d" aria-hidden="true" />
                    </span>
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: "#14532d", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {selectedParent ? `${selectedParent.name} -> ` : ""}
                      {selectedCat.name}
                    </div>
                    <div style={{ fontSize: 11.5, color: "#166534" }}>
                      Storefront: /category/{selectedCat.slug}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn ghost sm"
                  title="Clear category"
                  style={{ padding: "4px 8px" }}
                  onClick={() => set("category_id", "")}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              </div>
            )}

            {quickCatOpen && (
              <div
                style={{
                  marginTop: 10,
                  padding: 12,
                  borderRadius: 12,
                  background: "#f8fafc",
                  border: "1px solid #cbd5e1",
                }}
              >
                <div style={{ fontSize: 12.5, fontWeight: 700, color: "#0f172a", marginBottom: 8 }}>
                  Quick-Create Category (stays on this product form)
                </div>
                <div className="row" style={{ gap: 8 }}>
                  <div>
                    <input
                      value={quickCatName}
                      onChange={(e) => setQuickCatName(e.target.value)}
                      placeholder="Category name (e.g. Aquatic Plants)"
                    />
                  </div>
                  <div>
                    <select value={quickCatParent} onChange={(e) => setQuickCatParent(e.target.value)}>
                      <option value="">Top-level Category</option>
                      {cats
                        .filter((c) => !c.parent_id && (c.order ?? 0) < 90)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            Inside {c.name}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>
                {quickCatErr && (
                  <div style={{ color: "#dc2626", fontSize: 12, marginTop: 6 }}>{quickCatErr}</div>
                )}
                <div className="flex" style={{ marginTop: 10, gap: 8, alignItems: "center" }}>
                  <label className="btn ghost sm" style={{ cursor: "pointer" }}>
                    <Upload size={13} aria-hidden="true" />
                    <span>{quickCatUploading ? "Uploading..." : quickCatImg ? "Photo Ready" : "Photo (optional)"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setQuickCatUploading(true);
                        setQuickCatErr("");
                        try {
                          setQuickCatImg(await uploadImage(file));
                        } catch (upErr: any) {
                          setQuickCatErr(upErr?.message || "Upload failed");
                        } finally {
                          setQuickCatUploading(false);
                        }
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn sm"
                    disabled={quickCatSaving || quickCatUploading}
                    onClick={createQuickCategory}
                  >
                    <Check size={13} aria-hidden="true" />
                    <span>{quickCatSaving ? "Creating..." : "Create & Select"}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
        {/* Extra categories / collections — allowing any product to also appear under other relevant categories */}
        {cats.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <label>Also show in (Secondary Categories)</label>
            <div style={{ fontSize: 12, color: "#666", marginBottom: 8 }}>
              Optional: Select any additional categories where this product should also be listed.
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
                gap: 12,
                background: "#f8fafc",
                padding: 12,
                borderRadius: 10,
                border: "1px solid #e2e8f0",
              }}
            >
              {rootCategories.map((parent) => {
                const kids = subcategoriesByParent[parent.id] || [];
                return (
                  <div
                    key={parent.id}
                    style={{
                      background: "#fff",
                      padding: "8px 10px",
                      borderRadius: 8,
                      border: "1px solid #e2e8f0",
                    }}
                  >
                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 7,
                        fontWeight: 600,
                        fontSize: 12.5,
                        color: "var(--primary-dark)",
                        margin: 0,
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        style={{ width: "auto", margin: 0 }}
                        checked={f.extra_category_ids.includes(parent.id)}
                        disabled={f.category_id === parent.id}
                        onChange={(e) =>
                          set(
                            "extra_category_ids",
                            e.target.checked
                              ? [...f.extra_category_ids, parent.id]
                              : f.extra_category_ids.filter((x: string) => x !== parent.id),
                          )
                        }
                      />
                      <span>{parent.name}</span>
                      {f.category_id === parent.id && (
                        <span style={{ fontSize: 10.5, color: "#15803d", fontWeight: 700 }}>(Primary)</span>
                      )}
                    </label>

                    {kids.length > 0 && (
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 5,
                          marginTop: 6,
                          paddingLeft: 18,
                          borderLeft: "2px solid #e2e8f0",
                        }}
                      >
                        {kids.map((c) => (
                          <label
                            key={c.id}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                              fontWeight: 400,
                              fontSize: 12,
                              margin: 0,
                              cursor: "pointer",
                            }}
                          >
                            <input
                              type="checkbox"
                              style={{ width: "auto", margin: 0 }}
                              checked={f.extra_category_ids.includes(c.id)}
                              disabled={f.category_id === c.id}
                              onChange={(e) =>
                                set(
                                  "extra_category_ids",
                                  e.target.checked
                                    ? [...f.extra_category_ids, c.id]
                                    : f.extra_category_ids.filter((x: string) => x !== c.id),
                                )
                              }
                            />
                            <span>↳ {c.name}</span>
                            {f.category_id === c.id && (
                              <span style={{ fontSize: 10.5, color: "#15803d", fontWeight: 700 }}>(Primary)</span>
                            )}
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {orphanCategories.length > 0 && (
                <div
                  style={{
                    background: "#fff",
                    padding: "8px 10px",
                    borderRadius: 8,
                    border: "1px solid #e2e8f0",
                  }}
                >
                  <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--primary-dark)", marginBottom: 6 }}>
                    Other Categories
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                    {orphanCategories.map((c) => (
                      <label
                        key={c.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                          fontWeight: 400,
                          fontSize: 12,
                          margin: 0,
                          cursor: "pointer",
                        }}
                      >
                        <input
                          type="checkbox"
                          style={{ width: "auto", margin: 0 }}
                          checked={f.extra_category_ids.includes(c.id)}
                          disabled={f.category_id === c.id}
                          onChange={(e) =>
                            set(
                              "extra_category_ids",
                              e.target.checked
                                ? [...f.extra_category_ids, c.id]
                                : f.extra_category_ids.filter((x: string) => x !== c.id),
                            )
                          }
                        />
                        <span>{c.name}</span>
                        {f.category_id === c.id && (
                          <span style={{ fontSize: 10.5, color: "#15803d", fontWeight: 700 }}>(Primary)</span>
                        )}
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Plant Specifications */}
      <div className="card">
        <h3 className="inline-icon" style={{ marginTop: 0, color: "var(--primary-dark)" }}>
          <Sprout size={17} aria-hidden="true" />
          <span>Plant Specifications</span>
        </h3>
        <div className="row">
          <div>
            <label>Plant Type</label>
            <select value={sp.plant_type} onChange={(e) => setSpec("plant_type", e.target.value)}>
              <option value="">— select —</option>
              <option value="Indoor">Indoor</option>
              <option value="Outdoor">Outdoor</option>
              <option value="Indoor/Outdoor">Indoor/Outdoor</option>
              <option value="Semi-shade">Semi-shade</option>
            </select>
          </div>
          <div>
            <label>Sunlight Requirement</label>
            <select value={sp.sunlight} onChange={(e) => setSpec("sunlight", e.target.value)}>
              <option value="">— select —</option>
              <option value="Full Sun">Full Sun (6+ hrs)</option>
              <option value="Partial Sun">Partial Sun (4-6 hrs)</option>
              <option value="Bright Indirect">Bright Indirect Light</option>
              <option value="Partial Shade">Partial Shade</option>
              <option value="Low Light">Low Light</option>
            </select>
          </div>
          <div>
            <label>Watering Frequency</label>
            <select value={sp.watering} onChange={(e) => setSpec("watering", e.target.value)}>
              <option value="">— select —</option>
              <option value="Daily">Daily</option>
              <option value="Alternate Days">Alternate Days</option>
              <option value="Twice a Week">Twice a Week</option>
              <option value="Weekly">Weekly</option>
              <option value="When Soil Dries">When Soil Dries</option>
              <option value="Minimal">Minimal (Succulent/Cactus)</option>
            </select>
          </div>
        </div>
        <div className="row">
          <div>
            <label>Difficulty Level</label>
            <select value={sp.difficulty_level} onChange={(e) => setSpec("difficulty_level", e.target.value)}>
              <option value="">— select —</option>
              <option value="Easy">Easy (Beginner)</option>
              <option value="Medium">Medium (Intermediate)</option>
              <option value="Hard">Hard (Expert)</option>
            </select>
          </div>
          <div>
            <label>Season</label>
            <select value={sp.season} onChange={(e) => setSpec("season", e.target.value)}>
              <option value="">— select —</option>
              <option value="All Season">All Season</option>
              <option value="Summer">Summer</option>
              <option value="Winter">Winter</option>
              <option value="Monsoon">Monsoon</option>
              <option value="Spring">Spring</option>
            </select>
          </div>
          <div>
            <label>Growth Rate</label>
            <select value={sp.growth_rate} onChange={(e) => setSpec("growth_rate", e.target.value)}>
              <option value="">— select —</option>
              <option value="Slow">Slow</option>
              <option value="Medium">Medium</option>
              <option value="Fast">Fast</option>
            </select>
          </div>
        </div>
        <div className="row">
          <div>
            <label>Soil Type</label>
            <select value={sp.soil_type} onChange={(e) => setSpec("soil_type", e.target.value)}>
              <option value="">— select —</option>
              <option value="Well-drained">Well-drained</option>
              <option value="Loamy">Loamy</option>
              <option value="Sandy">Sandy</option>
              <option value="Clay">Clay</option>
              <option value="Peat-based">Peat-based</option>
              <option value="Cactus Mix">Cactus Mix</option>
              <option value="Any">Any</option>
            </select>
          </div>
          <div>
            <label>Humidity</label>
            <select value={sp.humidity} onChange={(e) => setSpec("humidity", e.target.value)}>
              <option value="">— select —</option>
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
            </select>
          </div>
          <div>
            <label>Temperature Range</label>
            <input value={sp.temperature_range} onChange={(e) => setSpec("temperature_range", e.target.value)} placeholder="e.g. 18-30°C" />
          </div>
        </div>
        <div className="row">
          <div><label>Scientific Name</label><input value={sp.scientific_name} onChange={(e) => setSpec("scientific_name", e.target.value)} placeholder="e.g. Spathiphyllum wallisii" /></div>
          <div><label>Origin</label><input value={sp.origin} onChange={(e) => setSpec("origin", e.target.value)} placeholder="e.g. Tropical Americas" /></div>
          <div><label>Max Height</label><input value={sp.max_height} onChange={(e) => setSpec("max_height", e.target.value)} placeholder="e.g. Up to 3 feet" /></div>
        </div>
        <div className="row">
          <div><label>Height Range (at purchase)</label><input value={sp.height_range} onChange={(e) => setSpec("height_range", e.target.value)} placeholder="e.g. 6-12 inches" /></div>
          <div><label>Spread</label><input value={sp.spread} onChange={(e) => setSpec("spread", e.target.value)} placeholder="e.g. 6-12 inches" /></div>
        </div>

        {/* Plant tags / badges */}
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 18, padding: "14px 0", borderTop: "1px solid var(--border)" }}>
          {([
            ["pet_safe", "Pet Safe", PawPrint],
            ["air_purifying", "Air Purifying", Wind],
            ["medicinal", "Medicinal", HeartPulse],
            ["flowering", "Flowering", Flower2],
            ["fragrant", "Fragrant", Sparkles],
          ] as const).map(([key, label, Icon]) => (
            <label key={key} className="flex" style={{ cursor: "pointer", background: sp[key] ? "var(--primary-50)" : "#f8fafc", border: `1.5px solid ${sp[key] ? "var(--primary)" : "var(--border)"}`, padding: "8px 14px", borderRadius: 10, fontSize: 13, fontWeight: 600, transition: "all 0.2s ease" }}>
              <input type="checkbox" style={{ width: "auto" }} checked={!!sp[key]} onChange={(e) => setSpec(key, e.target.checked)} />
              <Icon size={14} aria-hidden="true" />
              <span>{label}</span>
            </label>
          ))}
        </div>
        {sp.flowering && (
          <div style={{ marginTop: 8 }}>
            <label>Flower Color</label>
            <input value={sp.flower_color || ""} onChange={(e) => setSpec("flower_color", e.target.value)} placeholder="e.g. White, Pink, Red" />
          </div>
        )}
      </div>

      {/* Pricing */}
      <div className="card">
        <h3 className="inline-icon" style={{ marginTop: 0, color: "var(--primary-dark)" }}>
          <IndianRupee size={17} aria-hidden="true" />
          <span>Pricing</span>
        </h3>
        <div className="row">
          <div><label>MRP (struck through)</label><input type="number" value={f.mrp} onChange={(e) => set("mrp", e.target.value)} /></div>
          <div><label>Selling Price *</label><input type="number" value={f.price} onChange={(e) => set("price", e.target.value)} /></div>
        </div>
        <div className="row">
          <div><label>Extra discount %</label><input type="number" value={f.discount_pct} onChange={(e) => set("discount_pct", e.target.value)} /></div>
          <div>
            <label>Discount applies on</label>
            <select value={f.discount_on} onChange={(e) => set("discount_on", e.target.value)}>
              <option value="price">Selling price</option>
              <option value="mrp">MRP</option>
            </select>
          </div>
        </div>
        <label style={{ marginTop: 8 }}>GST (same-state = CGST + SGST · other state = IGST)</label>
        <div className="row">
          <div><label>CGST %</label><input type="number" value={f.cgst} onChange={(e) => set("cgst", e.target.value)} placeholder="e.g. 2.5" /></div>
          <div><label>SGST %</label><input type="number" value={f.sgst} onChange={(e) => set("sgst", e.target.value)} placeholder="e.g. 2.5" /></div>
          <div><label>IGST %</label><input type="number" value={f.igst} onChange={(e) => set("igst", e.target.value)} placeholder="e.g. 5" /></div>
        </div>
        <p className="muted" style={{ marginTop: 14 }}>
          Customer sees: <span style={{ textDecoration: "line-through" }}>₹{f.mrp}</span>{" "}
          <b style={{ color: "var(--primary)", fontSize: 16 }}>₹{final}</b>{" "}
          {off > 0 && <span style={{ color: "var(--green)" }}>({off}% off)</span>}
        </p>
      </div>

      {/* Gallery */}
      <div className="card">
        <h3 className="inline-icon" style={{ marginTop: 0, color: "var(--primary-dark)" }}>
          <Camera size={17} aria-hidden="true" />
          <span>Gallery Images</span>
        </h3>
        <div className="imgs">
          {f.images.map((u, i) => (
            <div className="imgbox" key={u + i}>
              <img src={u} />
              <button className="x" onClick={() => set("images", f.images.filter((_, idx) => idx !== i))}>×</button>
            </div>
          ))}
          <button className="addimg" onClick={() => genFile.current?.click()} disabled={uploading}>{uploading ? "…" : "+"}</button>
          <input ref={genFile} type="file" accept="image/*" multiple hidden
            onChange={(e) => uploadTo(e.target.files, (urls) => set("images", [...f.images, ...urls]))} />
        </div>
      </div>

      {/* Size Variants */}
      <div className="card">
        <div className="between">
          <h3 className="inline-icon" style={{ marginTop: 0, color: "var(--primary-dark)" }}>
            <Ruler size={17} aria-hidden="true" />
            <span>Size &amp; Pot Variants</span>
          </h3>
          <button type="button" className="btn sm" onClick={addSize}>+ Add Size</button>
        </div>
        <p className="muted" style={{ marginTop: -4 }}>
          Add size/pot combinations. Each variant can have its own price, stock, and images.
          Leave Price/MRP blank to use the base price above.
        </p>

        {f.sizes.length > 0 && (
          <div style={{ overflowX: "auto", marginTop: 12 }}>
            <table>
              <thead><tr>
                <th>Size</th><th>Pot Size</th><th>Pot Type</th><th>Height</th>
                <th>Price ₹</th><th>MRP ₹</th><th>Stock</th><th>Images</th><th></th>
              </tr></thead>
              <tbody>
                {f.sizes.map((s: any, si: number) => (
                  <tr key={si}>
                    <td>
                      <select style={{ minWidth: 90 }} value={s.name} onChange={(e) => updSize(si, "name", e.target.value)}>
                        <option value="">—</option>
                        <option value="Small">Small</option>
                        <option value="Medium">Medium</option>
                        <option value="Large">Large</option>
                        <option value="XL">XL</option>
                      </select>
                    </td>
                    <td><input style={{ minWidth: 80 }} value={s.pot_size} onChange={(e) => updSize(si, "pot_size", e.target.value)} placeholder="4 inch" /></td>
                    <td>
                      <select style={{ minWidth: 110 }} value={s.pot_type} onChange={(e) => updSize(si, "pot_type", e.target.value)}>
                        <option value="">—</option>
                        <option value="Nursery Pot">Nursery Pot</option>
                        <option value="Ceramic Pot">Ceramic Pot</option>
                        <option value="Terracotta">Terracotta</option>
                        <option value="GraPot">GraPot</option>
                        <option value="Hanging Pot">Hanging Pot</option>
                        <option value="Self-watering">Self-watering</option>
                      </select>
                    </td>
                    <td><input style={{ minWidth: 80 }} value={s.height} onChange={(e) => updSize(si, "height", e.target.value)} placeholder="6-8 in" /></td>
                    <td><input style={{ width: 75 }} type="number" value={s.price} onChange={(e) => updSize(si, "price", e.target.value)} placeholder="base" /></td>
                    <td><input style={{ width: 75 }} type="number" value={s.mrp} onChange={(e) => updSize(si, "mrp", e.target.value)} placeholder="base" /></td>
                    <td><input style={{ width: 64 }} type="number" value={s.stock} onChange={(e) => updSize(si, "stock", e.target.value)} /></td>
                    <td>
                      <div className="flex" style={{ gap: 4, flexWrap: "wrap" }}>
                        {(s.images || []).map((u: string, ii: number) => (
                          <div key={u + ii} style={{ position: "relative" }}>
                            <img src={u} style={{ width: 34, height: 34, objectFit: "cover", borderRadius: 6 }} />
                            <button type="button" onClick={() => updSize(si, "images", s.images.filter((_: string, idx: number) => idx !== ii))}
                              style={{ position: "absolute", top: -5, right: -5, background: "var(--red)", color: "#fff", border: "none", borderRadius: "50%", width: 16, height: 16, cursor: "pointer", fontSize: 10 }}>×</button>
                          </div>
                        ))}
                        <label className="btn ghost sm" style={{ cursor: "pointer" }}>
                          +
                          <input type="file" accept="image/*" multiple hidden
                            onChange={(e) => uploadTo(e.target.files, (urls) => updSize(si, "images", [...(s.images || []), ...urls]))} />
                        </label>
                      </div>
                    </td>
                    <td><button type="button" className="btn danger sm" onClick={() => rmSize(si)} aria-label="Remove size"><X size={13} aria-hidden="true" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Care & Includes */}
      <div className="card">
        <h3 className="inline-icon" style={{ marginTop: 0, color: "var(--primary-dark)" }}>
          <Leaf size={17} aria-hidden="true" />
          <span>Care &amp; What's Included</span>
        </h3>
        <label>Care Instructions</label>
        <textarea rows={3} value={f.care_instructions} onChange={(e) => set("care_instructions", e.target.value)} placeholder="Detailed care paragraph for this plant..." />

        <div className="between" style={{ marginTop: 14 }}>
          <label style={{ margin: 0 }}>Quick Care Tips</label>
          <button className="btn ghost sm" onClick={addTip}>+ Add Tip</button>
        </div>
        {f.care_tips.map((tip, i) => (
          <div className="flex" key={i} style={{ marginTop: 6 }}>
            <input value={tip} onChange={(e) => updTip(i, e.target.value)} placeholder="e.g. Water when topsoil feels dry" style={{ flex: 1 }} />
            <button className="btn danger sm" onClick={() => rmTip(i)} aria-label="Remove tip"><X size={13} aria-hidden="true" /></button>
          </div>
        ))}

        <label style={{ marginTop: 16 }}>What's Included</label>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 6 }}>
          {defaultIncludes.map((item) => (
            <button key={item} type="button" className="inline-icon"
              style={{
                padding: "8px 16px", borderRadius: 10, border: `1.5px solid ${f.includes.includes(item) ? "var(--primary)" : "var(--border)"}`,
                background: f.includes.includes(item) ? "var(--primary-50)" : "#fff",
                color: f.includes.includes(item) ? "var(--primary-dark)" : "var(--muted)",
                fontWeight: 600, fontSize: 13, cursor: "pointer", transition: "all 0.2s ease",
              }}
              onClick={() => toggleInclude(item)}>
              {f.includes.includes(item) ? <Check size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
              <span>{item}</span>
            </button>
          ))}
        </div>

        <label>Plant Guarantee</label>
        <input value={f.warranty || ""} onChange={(e) => set("warranty", e.target.value)} placeholder="e.g. 30-day plant guarantee" />
      </div>

      {/* Inventory */}
      <div className="card">
        <h3 className="inline-icon" style={{ marginTop: 0, color: "var(--primary-dark)" }}>
          <Package size={17} aria-hidden="true" />
          <span>Inventory &amp; Details</span>
        </h3>
        <div className="row">
          <div><label>Base Stock (no variants)</label><input type="number" value={f.stock} onChange={(e) => set("stock", e.target.value)} /></div>
          <div><label>Low-stock alert at</label><input type="number" value={f.low_stock_threshold} onChange={(e) => set("low_stock_threshold", e.target.value)} /></div>
        </div>
        <div className="row" style={{ marginTop: 8 }}>
          <div><label>SKU</label><input value={f.sku || ""} onChange={(e) => set("sku", e.target.value)} placeholder="e.g. PLT-PL-001" /></div>
          <div><label>Shipping Weight (grams)</label><input type="number" value={f.shipping_weight || ""} onChange={(e) => set("shipping_weight", e.target.value)} placeholder="Weight including pot & soil" /></div>
        </div>

        <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginTop: 20, padding: "16px 0", borderTop: "1px solid var(--border)" }}>
          {([
            ["is_active", "Visible in Store", Eye],
            ["is_featured", "Featured", Star],
            ["is_bestseller", "Bestseller", Flame],
            ["is_new_arrival", "New Arrival", Sparkles],
          ] as const).map(([key, label, Icon]) => (
            <label key={key} className="flex" style={{
              cursor: "pointer",
              background: (f as any)[key] ? "var(--primary-50)" : "#f8fafc",
              border: `1.5px solid ${(f as any)[key] ? "var(--primary)" : "var(--border)"}`,
              padding: "8px 14px", borderRadius: 10, fontSize: 13, fontWeight: 600,
              transition: "all 0.2s ease",
            }}>
              <input type="checkbox" style={{ width: "auto" }} checked={(f as any)[key]} onChange={(e) => set(key, e.target.checked)} />
              <Icon size={14} aria-hidden="true" />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>

      {err && <div className="err">{err}</div>}
      <div className="flex" style={{ marginTop: 12, marginBottom: 40 }}>
        <button className="btn" onClick={save} disabled={saving}>
          {saving ? "Saving…" : (
            <>
              <Leaf size={15} aria-hidden="true" />
              <span>Save Plant</span>
            </>
          )}
        </button>
        <button className="btn ghost" onClick={() => nav("/products")}>Cancel</button>
      </div>
    </>
  );
}
