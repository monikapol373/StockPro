import React, { useState, useContext } from "react";
import CustomerOrdersContext from "../context/CustomerOrdersContext";
import InventoryContext from "../context/InventoryContext";

const rupee = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;

const GST_RATE = 0.18;

const getCompany = () => {
  try {
    const saved = JSON.parse(localStorage.getItem("stockpro:company") || "{}");
    return {
      name: saved.name || "StockPro Industries Pvt. Ltd.",
      address: saved.address || "123, Industrial Area, Phase 2",
      city: `${saved.city || "Pune"}, ${saved.state || "Maharashtra"} - ${saved.pincode || "411001"}`,
      gstin: saved.gst || "27AABCU9603R1ZX",
      phone: saved.phone || "+91 98765 43210",
      email: saved.email || "billing@stockpro.com",
    };
  } catch {
    return { name: "StockPro Industries Pvt. Ltd.", address: "", city: "", gstin: "", phone: "", email: "" };
  }
};

const StatusBadge = ({ status }) => {
  const color = status === "Dispatched" ? "#34d399" : status === "Pending" ? "#f59e0b" : "#6366f1";
  return (
    <span style={{
      padding: "0.3rem 0.9rem", borderRadius: 20, fontSize: "0.78rem", fontWeight: 700,
      background: `${color}22`, border: `1px solid ${color}44`, color,
    }}>
      {status}
    </span>
  );
};

const CustomerPortal = () => {
  const { customerOrders = [] } = useContext(CustomerOrdersContext);
  const { products = [] } = useContext(InventoryContext);
  const [orderId, setOrderId] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [showInvoice, setShowInvoice] = useState(false);

  const handleSearch = (e) => {
    e.preventDefault();
    const id = orderId.trim().toUpperCase();
    if (!id) { setError("Please enter an Order ID."); return; }
    const found = customerOrders.find((o) => o.id.toUpperCase() === id);
    if (!found) { setError(`No order found with ID "${id}". Please check and try again.`); setResult(null); return; }
    const product = products.find((p) => p.id === found.productId);
    setResult({ order: found, product });
    setError("");
    setShowInvoice(false);
  };

  const handlePrint = () => {
    if (!result) return;
    const { order, product } = result;
    const COMPANY = getCompany();
    const invoiceNo = `INV-${order.id}`;
    const date = new Date().toLocaleDateString("en-IN");
    const unitPrice = Number(product?.price || 0);
    const qty = Number(order.quantity || 0);
    const subtotal = unitPrice * qty;
    const cgst = subtotal * (GST_RATE / 2);
    const sgst = subtotal * (GST_RATE / 2);
    const total = subtotal + cgst + sgst;

    const win = window.open("", "_blank");
    win.document.write(`<!DOCTYPE html><html><head><title>${invoiceNo}</title>
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body { font-family: Arial, sans-serif; padding: 30px; color: #111; font-size: 13px; }
      .header { display: flex; justify-content: space-between; border-bottom: 2px solid #1e3a8a; padding-bottom: 16px; margin-bottom: 20px; }
      .co h1 { font-size: 18px; color: #1e3a8a; margin-bottom: 4px; }
      .co p { font-size: 11px; color: #555; margin: 2px 0; }
      .title h2 { font-size: 22px; color: #1e3a8a; text-align: right; }
      .title table td { padding: 2px 8px; font-size: 11px; }
      .bill { margin: 16px 0; padding: 12px; background: #f8fafc; border-left: 3px solid #1e3a8a; }
      .bill h3 { font-size: 11px; color: #666; }
      table.items { width: 100%; border-collapse: collapse; margin: 16px 0; }
      table.items th { background: #1e3a8a; color: white; padding: 8px; font-size: 11px; text-align: left; }
      table.items td { padding: 8px; border-bottom: 1px solid #e2e8f0; font-size: 12px; }
      .totals { display: flex; justify-content: flex-end; }
      .totals-inner { width: 280px; }
      .trow { display: flex; justify-content: space-between; padding: 5px 0; font-size: 12px; border-bottom: 1px solid #e2e8f0; }
      .trow.total { font-weight: 700; font-size: 14px; color: #1e3a8a; border-top: 2px solid #1e3a8a; border-bottom: 2px solid #1e3a8a; padding: 8px 0; }
      .terms { margin-top: 24px; border-top: 1px solid #e2e8f0; padding-top: 16px; }
      .terms h4 { font-size: 11px; color: #666; margin-bottom: 6px; }
      .terms ol { font-size: 11px; color: #555; padding-left: 16px; }
      .thanks { text-align: center; margin-top: 20px; color: #1e3a8a; font-weight: 700; }
    </style></head><body>
    <div class="header">
      <div class="co">
        <h1>${COMPANY.name}</h1>
        <p>${COMPANY.address}</p><p>${COMPANY.city}</p>
        <p>GSTIN: ${COMPANY.gstin}</p>
        <p>${COMPANY.phone} | ${COMPANY.email}</p>
      </div>
      <div class="title">
        <h2>TAX INVOICE</h2>
        <table><tbody>
          <tr><td>Invoice No</td><td><b>${invoiceNo}</b></td></tr>
          <tr><td>Date</td><td><b>${date}</b></td></tr>
          <tr><td>Order ID</td><td><b>${order.id}</b></td></tr>
        </tbody></table>
      </div>
    </div>
    <div class="bill"><h3>Bill To:</h3><p><b>${order.customerName}</b></p></div>
    <table class="items">
      <thead><tr><th>#</th><th>Description</th><th>HSN/SAC</th><th>Qty</th><th>Unit Price</th><th>Amount</th></tr></thead>
      <tbody><tr>
        <td>1</td><td>${product?.name || order.productName}</td><td>9988</td>
        <td>${qty}</td><td>${rupee(unitPrice)}</td><td>${rupee(subtotal)}</td>
      </tr></tbody>
    </table>
    <div class="totals"><div class="totals-inner">
      <div class="trow"><span>Subtotal</span><span>${rupee(subtotal)}</span></div>
      <div class="trow"><span>CGST (9%)</span><span>${rupee(cgst)}</span></div>
      <div class="trow"><span>SGST (9%)</span><span>${rupee(sgst)}</span></div>
      <div class="trow total"><span>Total</span><span>${rupee(total)}</span></div>
    </div></div>
    <div class="terms">
      <h4>Terms & Conditions:</h4>
      <ol><li>Payment due within 30 days.</li><li>Goods once sold will not be taken back.</li><li>Subject to Pune jurisdiction.</li></ol>
    </div>
    <p class="thanks">Thank you for your business!</p>
    </body></html>`);
    win.document.close();
    setTimeout(() => { win.print(); win.close(); }, 500);
  };

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg, #050d1a)", padding: "2rem 1rem" }}>
      {/* Header */}
      <div style={{ maxWidth: 680, margin: "0 auto 2rem", textAlign: "center" }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", marginBottom: "1rem" }}>
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#6366f1" strokeWidth="1.8" strokeLinejoin="round">
            <path d="M12 2 3 7v10l9 5 9-5V7l-9-5Z" /><path d="M3 7l9 5 9-5M12 12v10" />
          </svg>
          <span style={{ fontSize: "1.3rem", fontWeight: 800, color: "var(--ink, #e8f1fa)" }}>
            Stock<span style={{ color: "#6366f1" }}>Pro</span>
          </span>
        </div>
        <h1 style={{ fontSize: "1.8rem", fontWeight: 800, color: "var(--ink, #e8f1fa)", marginBottom: "0.5rem" }}>
          Track Your Order
        </h1>
        <p style={{ color: "var(--mute, #7f97b2)", fontSize: "0.95rem" }}>
          Enter your Order ID to check the status of your order.
        </p>
      </div>

      {/* Search Box */}
      <div style={{ maxWidth: 500, margin: "0 auto 2rem" }}>
        <form onSubmit={handleSearch}>
          <div style={{ display: "flex", gap: "0.75rem" }}>
            <input
              type="text"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              placeholder="Enter Order ID (e.g. CO-2001)"
              style={{
                flex: 1, padding: "0.85rem 1.1rem", borderRadius: 12,
                border: "1px solid var(--line, #334155)",
                background: "var(--panel, #0a1b31)",
                color: "var(--ink, #e8f1fa)", fontSize: "0.95rem",
                outline: "none",
              }}
            />
            <button
              type="submit"
              style={{
                padding: "0.85rem 1.5rem", borderRadius: 12,
                background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
                border: "none", color: "#fff", fontWeight: 700,
                fontSize: "0.9rem", cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              🔍 Track
            </button>
          </div>
        </form>

        {error && (
          <div style={{
            marginTop: "1rem", padding: "0.85rem 1rem",
            background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)",
            borderRadius: 10, color: "#f87171", fontSize: "0.875rem",
          }}>
            ❌ {error}
          </div>
        )}
      </div>

      {/* Result */}
      {result && (
        <div style={{ maxWidth: 680, margin: "0 auto" }}>
          <div style={{
            background: "linear-gradient(135deg, var(--panel, #0a1b31), var(--card, #081528))",
            border: "1px solid var(--line, #334155)",
            borderRadius: 20, overflow: "hidden",
            boxShadow: "0 20px 50px rgba(0,0,0,0.3)",
          }}>
            {/* Status Banner */}
            <div style={{
              padding: "1.5rem 1.75rem",
              borderBottom: "1px solid var(--line, #334155)",
              background: result.order.status === "Dispatched"
                ? "linear-gradient(135deg, rgba(52,211,153,0.1), transparent)"
                : "linear-gradient(135deg, rgba(245,158,11,0.1), transparent)",
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem" }}>
                <div>
                  <p style={{ color: "var(--mute)", fontSize: "0.8rem", marginBottom: "0.25rem" }}>Order ID</p>
                  <h2 style={{ color: "var(--ink, #e8f1fa)", fontSize: "1.3rem", fontWeight: 800 }}>
                    {result.order.id}
                  </h2>
                </div>
                <StatusBadge status={result.order.status} />
              </div>
            </div>

            {/* Order Details */}
            <div style={{ padding: "1.5rem 1.75rem" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.25rem", marginBottom: "1.5rem" }}>
                {[
                  { label: "Customer Name", value: result.order.customerName },
                  { label: "Product", value: result.order.productName },
                  { label: "Quantity", value: result.order.quantity },
                  { label: "Order Date", value: result.order.orderDate || "—" },
                  { label: "Unit Price", value: rupee(result.product?.price || 0) },
                  { label: "Total Amount", value: rupee((Number(result.product?.price || 0) * Number(result.order.quantity || 0)) * 1.18) },
                ].map((item) => (
                  <div key={item.label} style={{
                    padding: "0.85rem 1rem",
                    background: "rgba(99,102,241,0.06)",
                    border: "1px solid rgba(99,102,241,0.15)",
                    borderRadius: 10,
                  }}>
                    <p style={{ color: "var(--mute)", fontSize: "0.75rem", marginBottom: "0.25rem" }}>{item.label}</p>
                    <p style={{ color: "var(--ink, #e8f1fa)", fontWeight: 700, fontSize: "0.95rem" }}>{item.value}</p>
                  </div>
                ))}
              </div>

              {/* Timeline */}
              <div style={{ marginBottom: "1.5rem" }}>
                <h3 style={{ color: "var(--ink, #e8f1fa)", fontSize: "0.9rem", fontWeight: 700, marginBottom: "1rem" }}>
                  Order Timeline
                </h3>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  {[
                    { step: "Order Placed", done: true, icon: "📋" },
                    { step: "Processing", done: true, icon: "⚙️" },
                    { step: "Ready to Dispatch", done: result.order.status === "Dispatched", icon: "📦" },
                    { step: "Dispatched", done: result.order.status === "Dispatched", icon: "🚚" },
                  ].map((step, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                      <div style={{
                        width: 36, height: 36, borderRadius: "50%", flexShrink: 0,
                        background: step.done ? "rgba(52,211,153,0.15)" : "rgba(99,102,241,0.08)",
                        border: `2px solid ${step.done ? "#34d399" : "var(--line, #334155)"}`,
                        display: "flex", alignItems: "center", justifyContent: "center",
                        fontSize: "1rem",
                      }}>
                        {step.done ? "✅" : step.icon}
                      </div>
                      <span style={{
                        color: step.done ? "var(--ink, #e8f1fa)" : "var(--mute, #7f97b2)",
                        fontWeight: step.done ? 600 : 400,
                        fontSize: "0.875rem",
                      }}>
                        {step.step}
                      </span>
                      {step.done && (
                        <span style={{ marginLeft: "auto", color: "#34d399", fontSize: "0.75rem" }}>✓ Done</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
                {result.order.status === "Dispatched" && (
                  <button
                    onClick={handlePrint}
                    style={{
                      flex: 1, padding: "0.85rem", borderRadius: 12,
                      background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
                      border: "none", color: "#fff", fontWeight: 700,
                      fontSize: "0.875rem", cursor: "pointer",
                      minWidth: 160,
                    }}
                  >
                    🖨️ Download Invoice
                  </button>
                )}
                <button
                  onClick={() => { setResult(null); setOrderId(""); setError(""); }}
                  style={{
                    flex: 1, padding: "0.85rem", borderRadius: 12,
                    background: "transparent",
                    border: "1px solid var(--line, #334155)",
                    color: "var(--mute)", fontWeight: 600,
                    fontSize: "0.875rem", cursor: "pointer",
                    minWidth: 140,
                  }}
                >
                  🔍 Search Another
                </button>
              </div>
            </div>
          </div>

          {/* Help Text */}
          <p style={{ textAlign: "center", color: "var(--mute)", fontSize: "0.8rem", marginTop: "1.5rem" }}>
            Need help? Contact us at {getCompany().email} · {getCompany().phone}
          </p>
        </div>
      )}

      {/* Empty State */}
      {!result && !error && (
        <div style={{ maxWidth: 500, margin: "0 auto", textAlign: "center" }}>
          <div style={{ fontSize: "4rem", marginBottom: "1rem" }}>📦</div>
          <p style={{ color: "var(--mute)", fontSize: "0.875rem" }}>
            Enter your Order ID above to track your order status and download your invoice.
          </p>
          <div style={{ marginTop: "2rem", display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "1rem" }}>
            {[
              { icon: "🔍", title: "Track Status", text: "Real-time order status" },
              { icon: "🖨️", title: "Get Invoice", text: "Download tax invoice" },
              { icon: "📱", title: "Easy Access", text: "No login required" },
            ].map((f) => (
              <div key={f.title} style={{
                padding: "1rem", borderRadius: 12,
                background: "var(--panel, #0a1b31)",
                border: "1px solid var(--line, #334155)",
              }}>
                <div style={{ fontSize: "1.5rem", marginBottom: "0.5rem" }}>{f.icon}</div>
                <p style={{ color: "var(--ink, #e8f1fa)", fontWeight: 700, fontSize: "0.8rem", marginBottom: "0.25rem" }}>{f.title}</p>
                <p style={{ color: "var(--mute)", fontSize: "0.72rem" }}>{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomerPortal;