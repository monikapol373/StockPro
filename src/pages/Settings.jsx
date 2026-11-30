import React, { useRef, useState, useContext } from "react";
import ConfirmDialog from "../components/ConfirmDialog";
import { getDefaultMinStock, setDefaultMinStock } from "../utils/stock";
import { apiEnabled, apiClearAll, apiPut } from "../utils/syncApi";
import { sendLowStockAlert, sendDelayedOrdersAlert } from "../utils/emailApi";
import AuthContext from "../context/AuthContext";
import InventoryContext from "../context/InventoryContext";
import OrdersContext from "../context/OrdersContext";
import { getStockStatus } from "../utils/stock";

const PREFIX = "stockpro:";
const getStoredKeys = () => Object.keys(localStorage).filter((k) => k.startsWith(PREFIX));

const ICONS = {
  limit: <path d="M6 16V11a6 6 0 0112 0v5l2 2H4zM10 20a2 2 0 004 0" />,
  data: (<><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" /></>),
  down: <path d="M12 3v12M7 10l5 5 5-5M4 21h16" />,
  up: <path d="M12 15V3M7 8l5-5 5 5M4 21h16" />,
  reset: <path d="M3 12a9 9 0 109-9M3 4v5h5" />,
  company: <path d="M3 21V7l9-4 9 4v14M9 21V11h6v10M12 7v.01" />,
};

const Ic = ({ k }) => (
  <span className="st-ic">
    <svg className="st-svg" viewBox="0 0 24 24">{ICONS[k]}</svg>
  </span>
);

const COMPANY_KEY = "stockpro:company";

const defaultCompany = {
  name: "",
  tagline: "",
  gst: "",
  pan: "",
  phone: "",
  email: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
  website: "",
};

const loadCompany = () => {
  try { return { ...defaultCompany, ...JSON.parse(localStorage.getItem(COMPANY_KEY) || "{}") }; }
  catch { return defaultCompany; }
};

const Settings = () => {
  const fileRef = useRef(null);
  const [showReset, setShowReset] = useState(false);
  const [pendingRestore, setPendingRestore] = useState(null);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [minStock, setMinStock] = useState(String(getDefaultMinStock()));
  const { isAdmin, user } = useContext(AuthContext);
  const { products = [] } = useContext(InventoryContext);
  const { orders = [] } = useContext(OrdersContext);
  const [alertEmail, setAlertEmail] = useState(user?.email || "");
  const [alertSending, setAlertSending] = useState("");
  const [alertResult, setAlertResult] = useState("");
  const [company, setCompany] = useState(loadCompany);
  const [companySaved, setCompanySaved] = useState(false);
  const [activeTab, setActiveTab] = useState("company");

  const lowStockProducts = products.filter((p) => {
    const min = Number(p.minStock ?? getDefaultMinStock());
    return Number(p.quantity) <= min;
  });

  const delayedOrders = orders.filter((o) => {
    if (o.status === "Received") return false;
    if (!o.expectedDate) return false;
    return new Date(o.expectedDate) < new Date();
  });

  const sendAlert = async (type) => {
    setAlertSending(type);
    setAlertResult("");
    try {
      let result;
      if (type === "low-stock") {
        result = await sendLowStockAlert({ to: alertEmail, products: lowStockProducts });
      } else {
        result = await sendDelayedOrdersAlert({ to: alertEmail, orders: delayedOrders });
      }
      setAlertResult(result.ok ? "✅ Email sent!" : `❌ ${result.reason}`);
    } catch (err) {
      setAlertResult(`❌ ${err.message}`);
    } finally {
      setAlertSending("");
    }
  };

  const saveCompany = () => {
    localStorage.setItem(COMPANY_KEY, JSON.stringify(company));
    setCompanySaved(true);
    setTimeout(() => setCompanySaved(false), 2500);
  };

  const keys = getStoredKeys();
  const sizeKB = (keys.reduce((sum, k) => sum + (localStorage.getItem(k) || "").length, 0) / 1024).toFixed(1);

  const handleSaveMinStock = () => {
    const n = Number(minStock);
    if (minStock === "" || !Number.isInteger(n) || n < 0) {
      setMessage({ type: "error", text: "Low stock limit must be a whole number, 0 or more." });
      return;
    }
    setDefaultMinStock(n);
    setMessage({ type: "ok", text: `Low stock limit saved: ${n}. Products with their own limit are not affected.` });
  };

  const handleBackup = () => {
    const data = {};
    getStoredKeys().forEach((k) => { data[k] = localStorage.getItem(k); });
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `stockpro-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage({ type: "ok", text: "Backup downloaded." });
  };

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        const entries = Object.entries(data);
        if (entries.length === 0 || entries.some(([k, v]) => !k.startsWith(PREFIX) || typeof v !== "string"))
          throw new Error("not a StockPro backup");
        entries.forEach(([, v]) => JSON.parse(v));
        setPendingRestore(data);
      } catch {
        setMessage({ type: "error", text: "This file is not a valid StockPro backup." });
      }
    };
    reader.readAsText(file);
  };

  const confirmRestore = async () => {
    getStoredKeys().forEach((k) => localStorage.removeItem(k));
    Object.entries(pendingRestore).forEach(([k, v]) => localStorage.setItem(k, v));
    if (apiEnabled) {
      await apiClearAll();
      await Promise.all(Object.entries(pendingRestore).map(([k, v]) => apiPut(k, JSON.parse(v)).catch(() => {})));
    }
    window.location.reload();
  };

  const confirmReset = async () => {
    getStoredKeys().forEach((k) => localStorage.removeItem(k));
    await apiClearAll();
    window.location.reload();
  };

  const TABS = [
    { id: "company", label: "🏢 Company" },
    { id: "stock", label: "📦 Stock Rules" },
    { id: "alerts", label: "📧 Email Alerts" },
    { id: "data", label: "💾 Data" },
  ];

  return (
    <section className="st pg">
      <header className="pg-head">
        <div>
          <h1>Settings</h1>
          <p>Company profile, stock rules, alerts, backup and reset.</p>
        </div>
      </header>

      {message.text && (
        <div className={`st-msg ${message.type === "error" ? "bad" : "good"}`}>
          {message.text}
          <button type="button" onClick={() => setMessage({ type: "", text: "" })} style={{ background: "none", border: "none", color: "inherit", cursor: "pointer", marginLeft: "auto", fontSize: "1rem" }}>✕</button>
        </div>
      )}

      {/* Tabs */}
      <div className="pg-chips" style={{ marginBottom: "1.5rem" }}>
        {TABS.map((t) => (
          <button type="button" key={t.id} className={activeTab === t.id ? "on" : ""} onClick={() => setActiveTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Company Tab */}
      {activeTab === "company" && (
        <div className="st-card" style={{ maxWidth: 700 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1.5rem" }}>
            <Ic k="company" />
            <div>
              <h3 style={{ margin: 0 }}>Company Profile</h3>
              <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--mute)" }}>Used in invoices, reports and email alerts.</p>
            </div>
          </div>

          <div className="form-grid">
            <div className="form-group">
              <label>Company Name</label>
              <input type="text" value={company.name} onChange={(e) => setCompany({ ...company, name: e.target.value })} placeholder="e.g. Monica Industries Pvt. Ltd." />
            </div>
            <div className="form-group">
              <label>Tagline</label>
              <input type="text" value={company.tagline} onChange={(e) => setCompany({ ...company, tagline: e.target.value })} placeholder="e.g. Quality You Can Trust" />
            </div>
            <div className="form-group">
              <label>GST Number</label>
              <input type="text" value={company.gst} onChange={(e) => setCompany({ ...company, gst: e.target.value.toUpperCase() })} placeholder="e.g. 27AAAAA0000A1Z5" maxLength={15} />
            </div>
            <div className="form-group">
              <label>PAN Number</label>
              <input type="text" value={company.pan} onChange={(e) => setCompany({ ...company, pan: e.target.value.toUpperCase() })} placeholder="e.g. AAAAA0000A" maxLength={10} />
            </div>
            <div className="form-group">
              <label>Phone</label>
              <input type="text" value={company.phone} onChange={(e) => setCompany({ ...company, phone: e.target.value })} placeholder="+91 98765 43210" />
            </div>
            <div className="form-group">
              <label>Email</label>
              <input type="email" value={company.email} onChange={(e) => setCompany({ ...company, email: e.target.value })} placeholder="info@company.com" />
            </div>
            <div className="form-group">
              <label>Website</label>
              <input type="text" value={company.website} onChange={(e) => setCompany({ ...company, website: e.target.value })} placeholder="www.company.com" />
            </div>
            <div className="form-group full-width">
              <label>Address</label>
              <input type="text" value={company.address} onChange={(e) => setCompany({ ...company, address: e.target.value })} placeholder="Street address, Building, Floor" />
            </div>
            <div className="form-group">
              <label>City</label>
              <input type="text" value={company.city} onChange={(e) => setCompany({ ...company, city: e.target.value })} placeholder="Pune" />
            </div>
            <div className="form-group">
              <label>State</label>
              <input type="text" value={company.state} onChange={(e) => setCompany({ ...company, state: e.target.value })} placeholder="Maharashtra" />
            </div>
            <div className="form-group">
              <label>Pincode</label>
              <input type="text" value={company.pincode} onChange={(e) => setCompany({ ...company, pincode: e.target.value })} placeholder="411001" maxLength={6} />
            </div>
          </div>

          <div style={{ marginTop: "1.5rem", display: "flex", alignItems: "center", gap: "1rem" }}>
            <button type="button" className="pg-primary" onClick={saveCompany}>
              💾 Save Company Profile
            </button>
            {companySaved && (
              <span style={{ color: "#34d399", fontSize: "0.875rem", fontWeight: 600 }}>
                ✅ Saved successfully!
              </span>
            )}
          </div>

          {company.name && (
            <div style={{
              marginTop: "1.5rem",
              padding: "1rem 1.25rem",
              background: "rgba(99,102,241,0.08)",
              border: "1px solid rgba(99,102,241,0.2)",
              borderRadius: 12,
              fontSize: "0.8rem",
              color: "var(--mute)",
            }}>
              <strong style={{ color: "var(--ink)", display: "block", marginBottom: "0.25rem" }}>
                📄 Invoice Preview
              </strong>
              <span>{company.name}</span>
              {company.gst && <span> · GST: {company.gst}</span>}
              {company.phone && <span> · {company.phone}</span>}
              {company.address && <span> · {company.address}, {company.city} {company.pincode}</span>}
            </div>
          )}
        </div>
      )}

      {/* Stock Rules Tab */}
      {activeTab === "stock" && (
        <div className="st-grid">
          <section className="st-card">
            <Ic k="limit" />
            <h3>Low stock limit</h3>
            <p>A product is marked "Low Stock" when its quantity is at or below this number.</p>
            <div className="st-inline">
              <input type="number" min="0" step="1" value={minStock} onChange={(e) => setMinStock(e.target.value)} />
              <button type="button" className="pg-primary" onClick={handleSaveMinStock}>Save</button>
            </div>
            <small>This is the default for all products. You can set a different limit for a single product from Inventory.</small>
          </section>

          <section className="st-card">
            <Ic k="data" />
            <h3>Stored data</h3>
            <div className="st-big">
              <strong>{keys.length}</strong>
              <span>data sets · about {sizeKB} KB</span>
            </div>
            <span className={`pg-pill ${apiEnabled ? "good" : "warn"}`}>
              {apiEnabled ? "Synced with server" : "Browser only"}
            </span>
            <small>{apiEnabled ? "Data is also synced to your server database." : "Data lives only in this browser. Take a backup regularly."}</small>
          </section>
        </div>
      )}

      {/* Email Alerts Tab */}
      {activeTab === "alerts" && isAdmin && (
        <div className="st-card" style={{ maxWidth: 600 }}>
          <Ic k="limit" />
          <h3>Email Alerts</h3>
          <p>Send low stock or delayed order alerts to your email.</p>
          <div style={{ marginTop: "1rem" }}>
            <label style={{ color: "var(--mute)", fontSize: "0.85rem", marginBottom: "0.5rem", display: "block" }}>Send alert to</label>
            <input
              type="email"
              value={alertEmail}
              onChange={(e) => setAlertEmail(e.target.value)}
              placeholder="admin@company.com"
              style={{ width: "100%", padding: "0.65rem 1rem", borderRadius: 8, border: "1px solid var(--line)", background: "var(--card)", color: "var(--ink)", fontSize: "0.875rem" }}
            />
          </div>
          <div style={{ display: "flex", gap: "0.75rem", marginTop: "1rem", flexWrap: "wrap" }}>
            <button
              onClick={() => sendAlert("low-stock")}
              disabled={!!alertSending || lowStockProducts.length === 0}
              className="pg-primary"
              style={{ fontSize: "0.82rem" }}
            >
              {alertSending === "low-stock" ? "Sending..." : `⚠️ Low Stock Alert (${lowStockProducts.length})`}
            </button>
            <button
              onClick={() => sendAlert("delayed-orders")}
              disabled={!!alertSending || delayedOrders.length === 0}
              className="pg-ghost"
              style={{ fontSize: "0.82rem" }}
            >
              {alertSending === "delayed-orders" ? "Sending..." : `🕒 Delayed Orders (${delayedOrders.length})`}
            </button>
          </div>
          {alertResult && <p style={{ marginTop: "0.75rem", fontSize: "0.875rem", color: alertResult.startsWith("✅") ? "#34d399" : "#ef4444" }}>{alertResult}</p>}
        </div>
      )}

      {/* Data Tab */}
      {activeTab === "data" && (
        <div className="st-grid">
          <section className="st-card">
            <Ic k="down" />
            <h3>Backup</h3>
            <p>Download everything as one JSON file.</p>
            <button type="button" className="pg-primary" onClick={handleBackup}>📥 Download Backup</button>
          </section>

          <section className="st-card">
            <Ic k="up" />
            <h3>Restore</h3>
            <p>Load a backup file. This replaces all current data.</p>
            <input ref={fileRef} type="file" accept="application/json,.json" onChange={handleFile} style={{ display: "none" }} />
            <button type="button" className="pg-ghost" onClick={() => fileRef.current.click()}>📤 Choose Backup File</button>
          </section>

          <section className="st-card danger">
            <Ic k="reset" />
            <h3>Reset</h3>
            <p>Delete all your changes and go back to the original demo data.</p>
            <button type="button" className="st-danger" onClick={() => setShowReset(true)}>⚠️ Reset Demo Data</button>
          </section>
        </div>
      )}

      <ConfirmDialog
        open={showReset}
        title="Reset all data?"
        message="Everything will be replaced with the original demo data. This cannot be undone."
        confirmLabel="Reset"
        onConfirm={confirmReset}
        onCancel={() => setShowReset(false)}
      />

      <ConfirmDialog
        open={!!pendingRestore}
        title="Restore this backup?"
        message="All current data will be replaced with the contents of the backup file."
        confirmLabel="Restore"
        onConfirm={confirmRestore}
        onCancel={() => setPendingRestore(null)}
      />
    </section>
  );
};

export default Settings;