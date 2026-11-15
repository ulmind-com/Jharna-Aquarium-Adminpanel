import { ArrowDown, ArrowUp, Check, Eye, EyeOff, Layers, Search, SlidersHorizontal } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, uploadImage, uploadVideo } from "../api";
import DeleteButton from "../components/DeleteButton";
import { resolveStorefrontAsset } from "../config";

/* Every band on the storefront home page is a row here. The shape of each
   band's form comes from the API's own type catalogue, so a new section type
   added on the backend shows up in this screen without a change to this file. */

type FieldSpec = {
  key: string;
  label: string;
  type: "text" | "textarea" | "image" | "video" | "lottie" | "link" | "number" | "bool" | "select";
  options?: string[];
};

type TypeSpec = {
  type: string;
  label: string;
  description: string;
  source?: string;
  fields: FieldSpec[];
  item_fields: FieldSpec[];
};

type Section = {
  id: string;
  type: string;
  order?: number;
  active?: boolean;
  items?: Record<string, any>[];
  [key: string]: any;
};

/* ── Pro-Level Toggle Switch ──────────────────────────────────────────────── */

function ToggleSwitch({
  checked,
  onChange,
  disabled = false,
  labelOn = "ON",
  labelOff = "OFF",
}: {
  checked: boolean;
  onChange: (val: boolean) => void;
  disabled?: boolean;
  labelOn?: string;
  labelOff?: string;
}) {
  return (
    <div
      role="switch"
      aria-checked={checked}
      tabIndex={disabled ? -1 : 0}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onChange(!checked);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (!disabled) onChange(!checked);
        }
      }}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        cursor: disabled ? "not-allowed" : "pointer",
        userSelect: "none",
        padding: "4px 10px 4px 6px",
        borderRadius: 9999,
        background: checked ? "#ecfdf5" : "#f1f5f9",
        border: checked ? "1.5px solid #10b981" : "1.5px solid #cbd5e1",
        transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
        boxShadow: checked ? "0 2px 8px rgba(16, 185, 129, 0.22)" : "none",
      }}
      title={checked ? "Currently VISIBLE on home page (Click to switch OFF)" : "Currently HIDDEN from home page (Click to switch ON)"}
    >
      <span
        style={{
          position: "relative",
          display: "inline-block",
          width: 38,
          height: 22,
          borderRadius: 9999,
          background: checked ? "#10b981" : "#94a3b8",
          transition: "background-color 0.22s ease",
          boxShadow: "inset 0 1px 3px rgba(0,0,0,0.18)",
        }}
      >
        <span
          style={{
            position: "absolute",
            top: 2,
            left: checked ? 18 : 2,
            width: 18,
            height: 18,
            borderRadius: "50%",
            background: "#ffffff",
            boxShadow: "0 1px 4px rgba(0,0,0,0.32)",
            transition: "left 0.22s cubic-bezier(0.34, 1.56, 0.64, 1)",
          }}
        />
      </span>
      <span
        style={{
          fontSize: 12,
          fontWeight: 700,
          letterSpacing: "0.2px",
          color: checked ? "#065f46" : "#475569",
          display: "inline-flex",
          alignItems: "center",
          gap: 5,
        }}
      >
        {checked ? (
          <>
            <span style={{ display: "inline-block", width: 6, height: 6, borderRadius: "50%", background: "#10b981" }} />
            {labelOn}
          </>
        ) : (
          <>
            <span style={{ display: "inline-block", width: 6, height: 6, borderRadius: "50%", background: "#94a3b8" }} />
            {labelOff}
          </>
        )}
      </span>
    </div>
  );
}

/* ── Field inputs ─────────────────────────────────────────────────────────── */

function MediaField({
  label,
  value,
  kind,
  onChange,
}: {
  label: string;
  value: string;
  kind: "image" | "video";
  onChange: (url: string) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const pick = async (file?: File) => {
    if (!file) return;
    setErr("");
    setBusy(true);
    try {
      onChange(kind === "video" ? (await uploadVideo(file)).url : await uploadImage(file));
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const resolvedValue = resolveStorefrontAsset(value);

  return (
    <div style={{ marginBottom: 12 }}>
      <label>{label}</label>
      <div className="flex" style={{ alignItems: "center", gap: 14 }}>
        {resolvedValue ? (
          kind === "video" ? (
            <video src={resolvedValue} muted playsInline style={thumb} />
          ) : (
            <img src={resolvedValue} alt="" style={thumb} />
          )
        ) : (
          <div style={{ ...thumb, border: "1px dashed #cbd5e1", display: "grid", placeItems: "center", color: "#94a3b8", fontSize: 11 }}>
            None
          </div>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <input ref={ref} type="file" accept={kind === "video" ? "video/*" : "image/*"} onChange={(e) => pick(e.target.files?.[0])} />
          {/* A path can also be typed by hand — the bundled artwork lives under /public. */}
          <input value={value} onChange={(e) => onChange(e.target.value)} placeholder="or paste a URL / path" style={{ marginTop: 6 }} />
          {busy && <div className="muted">Uploading…</div>}
          {err && <div className="err">{err}</div>}
          {value && (
            <button
              className="btn ghost sm"
              style={{ marginTop: 6 }}
              onClick={() => {
                onChange("");
                if (ref.current) ref.current.value = "";
              }}
            >
              Clear
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

const thumb: React.CSSProperties = {
  width: 96,
  height: 64,
  objectFit: "cover",
  borderRadius: 8,
  border: "1px solid #e5e7eb",
  background: "#fff",
  flexShrink: 0,
};

function Field({ spec, value, onChange }: { spec: FieldSpec; value: any; onChange: (v: any) => void }) {
  if (spec.type === "image" || spec.type === "video") {
    return <MediaField label={spec.label} kind={spec.type} value={value || ""} onChange={onChange} />;
  }
  if (spec.type === "textarea") {
    return (
      <div style={{ marginBottom: 10 }}>
        <label>{spec.label}</label>
        <textarea rows={3} value={value || ""} onChange={(e) => onChange(e.target.value)} />
      </div>
    );
  }
  if (spec.type === "select") {
    return (
      <div style={{ marginBottom: 10 }}>
        <label>{spec.label}</label>
        <select value={value || ""} onChange={(e) => onChange(e.target.value)}>
          <option value="">—</option>
          {(spec.options || []).map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>
    );
  }
  if (spec.type === "number") {
    return (
      <div style={{ marginBottom: 10 }}>
        <label>{spec.label}</label>
        <input
          type="number"
          min={1}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
        />
      </div>
    );
  }
  if (spec.type === "bool") {
    return (
      <label className="flex" style={{ alignItems: "center", gap: 8, marginBottom: 10 }}>
        <input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />
        {spec.label}
      </label>
    );
  }
  return (
    <div style={{ marginBottom: 10 }}>
      <label>{spec.label}</label>
      <input
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder={spec.type === "link" ? "/plants or https://…" : spec.type === "lottie" ? "/lottie/soil.json" : ""}
      />
    </div>
  );
}

/* ── One band ─────────────────────────────────────────────────────────────── */

function SectionCard({
  section,
  spec,
  first,
  last,
  index,
  onMove,
  onSaved,
  onDeleted,
}: {
  section: Section;
  spec: TypeSpec | undefined;
  first: boolean;
  last: boolean;
  index: number;
  onMove: (delta: number) => void;
  onSaved: (updated: Section) => void;
  onDeleted: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Section>(section);
  const [busy, setBusy] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState("");

  /* A reorder or a toggle replaces the row from the server; drop the local
     draft so the form never shows a value that is no longer stored. */
  useEffect(() => setDraft(section), [section]);

  const set = (key: string, value: any) => setDraft((prev) => ({ ...prev, [key]: value }));
  const items: Record<string, any>[] = Array.isArray(draft.items) ? draft.items : [];
  const setItems = (next: Record<string, any>[]) => set("items", next);

  const setItem = (index: number, key: string, value: any) =>
    setItems(items.map((item, i) => (i === index ? { ...item, [key]: value } : item)));

  const moveItem = (index: number, delta: number) => {
    const to = index + delta;
    if (to < 0 || to >= items.length) return;
    const next = [...items];
    next.splice(to, 0, next.splice(index, 1)[0]);
    setItems(next);
  };

  const save = async () => {
    setErr("");
    setBusy(true);
    try {
      const body: Record<string, any> = { items };
      for (const field of spec?.fields || []) body[field.key] = draft[field.key] ?? (field.type === "number" ? null : "");
      const updated = await api.patch<Section>(`/page-sections/${section.id}`, body);
      onSaved(updated);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (nextState: boolean) => {
    setErr("");
    setToggling(true);
    // Optimistic UI state
    setDraft((prev) => ({ ...prev, active: nextState }));
    try {
      const updated = await api.patch<Section>(`/page-sections/${section.id}`, { active: nextState });
      onSaved(updated);
    } catch (e: any) {
      setErr(e.message);
      setDraft((prev) => ({ ...prev, active: section.active }));
    } finally {
      setToggling(false);
    }
  };

  const remove = () => api.del(`/page-sections/${section.id}`);

  const editable = (spec?.fields.length || 0) + (spec?.item_fields.length || 0) > 0;
  const isActive = draft.active !== false;

  return (
    <div
      className="card"
      style={{
        borderLeft: isActive ? "5px solid #16a34a" : "5px solid #94a3b8",
        borderStyle: isActive ? "solid" : "dashed",
        background: isActive ? "#ffffff" : "#f8fafc",
        opacity: isActive ? 1 : 0.78,
        transition: "all 0.25s ease",
        marginBottom: 14,
        boxShadow: isActive ? "0 2px 10px rgba(0,0,0,0.03)" : "none",
        position: "relative",
      }}
    >
      <div className="flex" style={{ alignItems: "center", justifyContent: "space-between", gap: 14, flexWrap: "wrap" }}>
        <div style={{ minWidth: 220, flex: 1 }}>
          <div className="flex" style={{ alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span
              style={{
                fontSize: 11,
                fontWeight: 800,
                color: isActive ? "#15803d" : "#64748b",
                background: isActive ? "#dcfce7" : "#e2e8f0",
                padding: "2px 8px",
                borderRadius: 6,
                letterSpacing: "0.4px",
              }}
            >
              #{index + 1}
            </span>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: isActive ? "#0f172a" : "#475569" }}>
              {spec?.label || section.type}
            </h3>
            {isActive ? (
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  background: "#dcfce7",
                  color: "#15803d",
                  padding: "2px 9px",
                  borderRadius: 9999,
                  border: "1px solid #bbf7d0",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <Eye size={12} /> LIVE ON STORE
              </span>
            ) : (
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  background: "#f1f5f9",
                  color: "#64748b",
                  padding: "2px 9px",
                  borderRadius: 9999,
                  border: "1px solid #cbd5e1",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <EyeOff size={12} /> HIDDEN
              </span>
            )}
          </div>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: 13, lineHeight: 1.4 }}>
            {spec?.description || ""}
          </p>
          {spec?.source && (
            <p className="muted" style={{ margin: "4px 0 0", fontSize: 12 }}>
              Content comes from <strong>{spec.source}</strong> — this toggle controls whether it shows on the storefront.
            </p>
          )}
        </div>

        {/* ── Action Controls with High-Visibility Pro Toggle ── */}
        <div className="flex" style={{ alignItems: "center", gap: 10, flexShrink: 0 }}>
          <ToggleSwitch
            checked={isActive}
            onChange={toggleActive}
            disabled={toggling}
            labelOn="Visible"
            labelOff="Hidden"
          />

          <div style={{ display: "inline-flex", background: "#f1f5f9", borderRadius: 8, padding: 3, gap: 2 }}>
            <button
              className="btn ghost sm"
              onClick={() => onMove(-1)}
              disabled={first}
              title="Move section up"
              style={{ padding: "4px 8px" }}
            >
              <ArrowUp size={14} />
            </button>
            <button
              className="btn ghost sm"
              onClick={() => onMove(1)}
              disabled={last}
              title="Move section down"
              style={{ padding: "4px 8px" }}
            >
              <ArrowDown size={14} />
            </button>
          </div>

          {editable && (
            <button
              className={`btn sm ${open ? "ghost" : ""}`}
              onClick={() => setOpen((v) => !v)}
              style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
            >
              <SlidersHorizontal size={13} />
              {open ? "Close" : "Edit Details"}
            </button>
          )}

          <DeleteButton
            confirm={`Remove "${spec?.label || section.type}" from the home page?`}
            onDelete={remove}
            onDone={onDeleted}
          />
        </div>
      </div>

      {err && <div className="err" style={{ marginTop: 8 }}>{err}</div>}

      {open && editable && (
        <div style={{ marginTop: 16, borderTop: "1px solid #e5e7eb", paddingTop: 16 }}>
          {(spec?.fields || []).map((field) => (
            <Field key={field.key} spec={field} value={draft[field.key]} onChange={(v) => set(field.key, v)} />
          ))}

          {(spec?.item_fields.length || 0) > 0 && (
            <>
              <div className="flex" style={{ alignItems: "center", justifyContent: "space-between", marginTop: 8 }}>
                <h4 style={{ margin: 0 }}>Items ({items.length})</h4>
                <button className="btn ghost sm" onClick={() => setItems([...items, {}])}>+ Add item</button>
              </div>

              {items.length === 0 && <p className="muted">No items yet — the storefront falls back to the bundled artwork.</p>}

              {items.map((item, index) => (
                <div key={index} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, marginTop: 10 }}>
                  <div className="flex" style={{ alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                    <strong className="muted">#{index + 1}</strong>
                    <div className="flex" style={{ gap: 6 }}>
                      <button className="btn ghost sm" onClick={() => moveItem(index, -1)} disabled={index === 0}>↑</button>
                      <button className="btn ghost sm" onClick={() => moveItem(index, 1)} disabled={index === items.length - 1}>↓</button>
                      <DeleteButton
                        label="Remove"
                        onDelete={() => undefined}
                        onDone={() => setItems(items.filter((_, i) => i !== index))}
                      />
                    </div>
                  </div>
                  {(spec?.item_fields || []).map((field) => (
                    <Field
                      key={field.key}
                      spec={field}
                      value={item[field.key]}
                      onChange={(v) => setItem(index, field.key, v)}
                    />
                  ))}
                </div>
              ))}
            </>
          )}

          <div className="flex" style={{ gap: 10, alignItems: "center", marginTop: 16 }}>
            <button className="btn" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save section"}</button>
            <button className="btn ghost" onClick={() => setDraft(section)} disabled={busy}>Undo changes</button>
            {saved && <span className="muted inline-icon"><Check size={14} aria-hidden="true" /> Saved</span>}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Page ─────────────────────────────────────────────────────────────────── */

export default function PageBuilder() {
  const [types, setTypes] = useState<TypeSpec[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [adding, setAdding] = useState("");
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [tabFilter, setTabFilter] = useState<"all" | "active" | "hidden">("all");
  const [search, setSearch] = useState("");

  const load = () =>
    api
      .get<Section[]>("/page-sections/admin?page=home")
      .then(setSections)
      .catch((e: any) => setErr(e.message))
      .finally(() => setLoading(false));

  useEffect(() => {
    api.get<TypeSpec[]>("/page-sections/types").then(setTypes).catch((e: any) => setErr(e.message));
    load();
  }, []);

  const specByType = useMemo(() => Object.fromEntries(types.map((t) => [t.type, t])), [types]);
  const used = useMemo(() => new Set(sections.map((s) => s.type)), [sections]);

  const activeCount = useMemo(() => sections.filter((s) => s.active !== false).length, [sections]);
  const hiddenCount = useMemo(() => sections.filter((s) => s.active === false).length, [sections]);

  /* Types backed by another collection can only appear once; the rest are
     free-form bands the admin can stack as many times as they like. */
  const addable = types.filter((t) => !t.source || !used.has(t.type));

  const move = async (index: number, delta: number) => {
    const to = index + delta;
    if (to < 0 || to >= sections.length) return;
    const next = [...sections];
    next.splice(to, 0, next.splice(index, 1)[0]);
    setSections(next);
    setErr("");
    try {
      await api.put("/page-sections/order", { ids: next.map((s) => s.id) });
    } catch (e: any) {
      setErr(e.message);
      load();
    }
  };

  const add = async () => {
    if (!adding) return;
    setErr("");
    try {
      const created = await api.post<Section>("/page-sections", { page: "home", type: adding });
      setSections((prev) => [...prev, created]);
      setAdding("");
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const reset = async () => {
    if (!confirm("Throw away every edit and restore the layout the site ships with?")) return;
    setErr("");
    try {
      await api.post("/page-sections/reset?page=home");
      load();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  // Filter sections by search and active/hidden tab
  const filteredSections = useMemo(() => {
    return sections.filter((s) => {
      const isActive = s.active !== false;
      if (tabFilter === "active" && !isActive) return false;
      if (tabFilter === "hidden" && isActive) return false;
      if (search.trim()) {
        const query = search.trim().toLowerCase();
        const label = (specByType[s.type]?.label || s.type).toLowerCase();
        const desc = (specByType[s.type]?.description || "").toLowerCase();
        const title = (s.title || "").toLowerCase();
        return label.includes(query) || desc.includes(query) || title.includes(query);
      }
      return true;
    });
  }, [sections, tabFilter, search, specByType]);

  return (
    <>
      <div className="flex" style={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, display: "flex", alignItems: "center", gap: 10 }}>
            <Layers className="text-primary" size={28} />
            Home Page Builder
          </h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            Every band on the storefront home page, top to bottom. Toggle sections ON or OFF with one click, reorder with arrows, or edit details.
          </p>
        </div>

        {/* Live Status Indicators */}
        <div style={{ display: "flex", gap: 10 }}>
          <div
            onClick={() => setTabFilter("all")}
            style={{
              cursor: "pointer",
              padding: "6px 14px",
              borderRadius: 10,
              background: tabFilter === "all" ? "#064e3b" : "#ffffff",
              color: tabFilter === "all" ? "#ffffff" : "#0f172a",
              border: "1.5px solid",
              borderColor: tabFilter === "all" ? "#064e3b" : "#e2e8f0",
              fontWeight: 700,
              fontSize: 12,
              display: "flex",
              alignItems: "center",
              gap: 6,
              transition: "all 0.15s ease",
            }}
          >
            All Sections ({sections.length})
          </div>
          <div
            onClick={() => setTabFilter("active")}
            style={{
              cursor: "pointer",
              padding: "6px 14px",
              borderRadius: 10,
              background: tabFilter === "active" ? "#16a34a" : "#ecfdf5",
              color: tabFilter === "active" ? "#ffffff" : "#15803d",
              border: "1.5px solid",
              borderColor: tabFilter === "active" ? "#16a34a" : "#bbf7d0",
              fontWeight: 700,
              fontSize: 12,
              display: "flex",
              alignItems: "center",
              gap: 6,
              transition: "all 0.15s ease",
            }}
          >
            <Eye size={13} />
            Visible ({activeCount})
          </div>
          <div
            onClick={() => setTabFilter("hidden")}
            style={{
              cursor: "pointer",
              padding: "6px 14px",
              borderRadius: 10,
              background: tabFilter === "hidden" ? "#475569" : "#f8fafc",
              color: tabFilter === "hidden" ? "#ffffff" : "#64748b",
              border: "1.5px solid",
              borderColor: tabFilter === "hidden" ? "#475569" : "#cbd5e1",
              fontWeight: 700,
              fontSize: 12,
              display: "flex",
              alignItems: "center",
              gap: 6,
              transition: "all 0.15s ease",
            }}
          >
            <EyeOff size={13} />
            Hidden ({hiddenCount})
          </div>
        </div>
      </div>

      {err && <div className="err" style={{ marginTop: 12 }}>{err}</div>}

      {/* ── Add and Search Tools ── */}
      <div className="card" style={{ marginTop: 16 }}>
        <div className="flex" style={{ alignItems: "flex-end", gap: 14, flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <label>Add a new section band</label>
            <select value={adding} onChange={(e) => setAdding(e.target.value)}>
              <option value="">Choose a section type…</option>
              {addable.map((t) => (
                <option key={t.type} value={t.type}>{t.label}</option>
              ))}
            </select>
          </div>
          <button className="btn" onClick={add} disabled={!adding}>+ Add to bottom</button>
          <button className="btn ghost" onClick={reset}>Restore default layout</button>

          {/* Quick Filter Search */}
          <div style={{ width: 240, position: "relative" }}>
            <label>Quick search</label>
            <div style={{ position: "relative" }}>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter sections…"
                style={{ paddingLeft: 30 }}
              />
              <Search
                size={14}
                style={{ position: "absolute", left: 9, top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }}
              />
            </div>
          </div>
        </div>
        {adding && <p className="muted" style={{ marginTop: 10 }}>{specByType[adding]?.description}</p>}
      </div>

      {loading && <p className="muted" style={{ marginTop: 16 }}>Loading sections…</p>}

      <div style={{ marginTop: 16 }}>
        {filteredSections.map((section) => {
          const originalIndex = sections.findIndex((s) => s.id === section.id);
          return (
            <SectionCard
              key={section.id}
              section={section}
              spec={specByType[section.type]}
              index={originalIndex >= 0 ? originalIndex : 0}
              first={originalIndex === 0}
              last={originalIndex === sections.length - 1}
              onMove={(delta) => move(originalIndex, delta)}
              onSaved={(updated) => setSections((prev) => prev.map((s) => (s.id === updated.id ? updated : s)))}
              onDeleted={() => setSections((prev) => prev.filter((s) => s.id !== section.id))}
            />
          );
        })}
      </div>

      {!loading && filteredSections.length === 0 && (
        <div className="card" style={{ textAlign: "center", padding: "32px 16px" }}>
          <p className="muted" style={{ margin: 0 }}>
            {search
              ? `No sections matching "${search}". Try clearing the search filter.`
              : tabFilter === "hidden"
              ? "No sections are hidden right now — all sections are visible on the home page!"
              : "No bands yet — use “Restore default layout” to start from the shipped home page."}
          </p>
        </div>
      )}
    </>
  );
}
