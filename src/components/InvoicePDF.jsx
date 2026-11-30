import React from "react";
import * as XLSX from "xlsx";

const GST_RATE = 0.18;

const rupee = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;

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
      website: saved.website || "",
    };
  } catch {
    return {
      name: "StockPro Industries Pvt. Ltd.",
      address: "123, Industrial Area, Phase 2",
      city: "Pune, Maharashtra - 411001",
      gstin: "27AABCU9603R1ZX",
      phone: "+91 98765 43210",
      email: "billing@stockpro.com",
      website: "",
    };
  }
};

export const generateInvoicePDF = (order, product) => {
  const COMPANY = getCompany();
  const invoiceNo = `INV-${order.id}`;
  const date = new Date().toLocaleDateString("en-IN");
  const unitPrice = Number(product?.price || 0);
  const qty = Number(order.quantity || 0);
  const subtotal = unitPrice * qty;
  const cgst = subtotal * (GST_RATE / 2);
  const sgst = subtotal * (GST_RATE / 2);
  const total = subtotal + cgst + sgst;

  const ws = XLSX.utils.aoa_to_sheet([
    ["TAX INVOICE"],
    [],
    ["Company:", COMPANY.name],
    ["Address:", COMPANY.address],
    ["City:", COMPANY.city],
    ["GSTIN:", COMPANY.gstin],
    ["Phone:", COMPANY.phone],
    ["Email:", COMPANY.email],
    [],
    ["Invoice No:", invoiceNo, "Date:", date],
    ["Bill To:", order.customerName],
    ["Order ID:", order.id],
    [],
    ["#", "Description", "HSN/SAC", "Qty", "Unit Price", "Amount"],
    [1, product?.name || order.productName, "9988", qty, rupee(unitPrice), rupee(subtotal)],
    [],
    ["", "", "", "", "Subtotal:", rupee(subtotal)],
    ["", "", "", "", `CGST (${GST_RATE * 50}%):`, rupee(cgst)],
    ["", "", "", "", `SGST (${GST_RATE * 50}%):`, rupee(sgst)],
    ["", "", "", "", "Total:", rupee(total)],
    [],
    ["Terms & Conditions:"],
    ["1. Payment due within 30 days of invoice date."],
    ["2. Goods once sold will not be taken back."],
    ["3. Subject to Pune jurisdiction."],
    [],
    ["Thank you for your business!"],
  ]);

  ws["!cols"] = [{ wch: 5 }, { wch: 30 }, { wch: 12 }, { wch: 8 }, { wch: 15 }, { wch: 15 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Invoice");
  XLSX.writeFile(wb, `${invoiceNo}.xlsx`);
};

const InvoiceModal = ({ order, product, onClose }) => {
  const COMPANY = getCompany();
  const invoiceNo = `INV-${order.id}`;
  const date = new Date().toLocaleDateString("en-IN");
  const unitPrice = Number(product?.price || 0);
  const qty = Number(order.quantity || 0);
  const subtotal = unitPrice * qty;
  const cgst = subtotal * (GST_RATE / 2);
  const sgst = subtotal * (GST_RATE / 2);
  const total = subtotal + cgst + sgst;

  const handlePrint = () => {
    const printContent = document.getElementById("inv-print-area").innerHTML;
    const win = window.open("", "_blank");
    win.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>${invoiceNo}</title>
        <style>
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body { font-family: Arial, sans-serif; padding: 30px; color: #111; font-size: 13px; }
          .inv-paper { max-width: 800px; margin: auto; }
          .inv-paper-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; border-bottom: 2px solid #333; padding-bottom: 16px; }
          .inv-company h1 { font-size: 18px; color: #1e3a8a; margin-bottom: 4px; }
          .inv-company p { font-size: 11px; color: #555; margin: 2px 0; }
          .inv-title-box h2 { font-size: 22px; color: #1e3a8a; text-align: right; margin-bottom: 8px; }
          .inv-title-box table td { padding: 2px 8px; font-size: 11px; }
          .inv-title-box table td:first-child { color: #666; }
          .inv-bill-to { margin: 16px 0; padding: 12px; background: #f8fafc; border-left: 3px solid #1e3a8a; }
          .inv-bill-to h3 { font-size: 11px; color: #666; margin-bottom: 4px; }
          .inv-bill-to p { font-size: 14px; font-weight: 700; }
          .inv-items { width: 100%; border-collapse: collapse; margin: 16px 0; }
          .inv-items th { background: #1e3a8a; color: white; padding: 8px 10px; text-align: left; font-size: 11px; }
          .inv-items td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; font-size: 12px; }
          .inv-items tr:nth-child(even) td { background: #f8fafc; }
          .inv-totals { display: flex; justify-content: flex-end; margin: 16px 0; }
          .inv-totals-inner { width: 280px; }
          .inv-total-row { display: flex; justify-content: space-between; padding: 5px 0; font-size: 12px; border-bottom: 1px solid #e2e8f0; }
          .inv-total-row.total { font-weight: 700; font-size: 14px; border-bottom: 2px solid #1e3a8a; border-top: 2px solid #1e3a8a; padding: 8px 0; color: #1e3a8a; }
          .inv-terms { margin-top: 24px; padding-top: 16px; border-top: 1px solid #e2e8f0; }
          .inv-terms h4 { font-size: 11px; color: #666; margin-bottom: 6px; }
          .inv-terms ol { font-size: 11px; color: #555; padding-left: 16px; }
          .inv-terms ol li { margin: 3px 0; }
          .inv-thanks { margin-top: 16px; text-align: center; color: #1e3a8a; font-weight: 700; font-size: 13px; }
          @media print { body { padding: 15px; } }
        </style>
      </head>
      <body>${printContent}</body>
      </html>
    `);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); win.close(); }, 500);
  };

  return (
    <div className="inv-overlay">
      <div className="inv-modal">
        <div className="inv-modal-header">
          <h2>Tax Invoice Preview</h2>
          <div className="inv-modal-actions">
            <button className="inv-download-btn" onClick={handlePrint}>
              🖨️ Print Invoice
            </button>
            <button className="inv-download-btn" onClick={() => generateInvoicePDF(order, product)}>
              ⬇ Download Excel
            </button>
            <button className="inv-close-btn" onClick={onClose}>✕</button>
          </div>
        </div>

        <div id="inv-print-area">
          <div className="inv-paper">
            <div className="inv-paper-header">
              <div className="inv-company">
                <h1>{COMPANY.name}</h1>
                <p>{COMPANY.address}</p>
                <p>{COMPANY.city}</p>
                <p>GSTIN: {COMPANY.gstin}</p>
                <p>{COMPANY.phone} | {COMPANY.email}</p>
                {COMPANY.website && <p>{COMPANY.website}</p>}
              </div>
              <div className="inv-title-box">
                <h2>TAX INVOICE</h2>
                <table>
                  <tbody>
                    <tr><td>Invoice No</td><td><b>{invoiceNo}</b></td></tr>
                    <tr><td>Date</td><td><b>{date}</b></td></tr>
                    <tr><td>Order ID</td><td><b>{order.id}</b></td></tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="inv-bill-to">
              <h3>Bill To:</h3>
              <p><b>{order.customerName}</b></p>
            </div>

            <table className="inv-items">
              <thead>
                <tr>
                  <th>#</th><th>Description</th><th>HSN/SAC</th>
                  <th>Qty</th><th>Unit Price</th><th>Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>1</td>
                  <td>{product?.name || order.productName}</td>
                  <td>9988</td>
                  <td>{qty}</td>
                  <td>{rupee(unitPrice)}</td>
                  <td>{rupee(subtotal)}</td>
                </tr>
              </tbody>
            </table>

            <div className="inv-totals">
              <div className="inv-totals-inner">
                <div className="inv-total-row"><span>Subtotal</span><span>{rupee(subtotal)}</span></div>
                <div className="inv-total-row"><span>CGST ({GST_RATE * 50}%)</span><span>{rupee(cgst)}</span></div>
                <div className="inv-total-row"><span>SGST ({GST_RATE * 50}%)</span><span>{rupee(sgst)}</span></div>
                <div className="inv-total-row total"><span>Total</span><span>{rupee(total)}</span></div>
              </div>
            </div>

            <div className="inv-terms">
              <h4>Terms & Conditions:</h4>
              <ol>
                <li>Payment due within 30 days of invoice date.</li>
                <li>Goods once sold will not be taken back.</li>
                <li>Subject to Pune jurisdiction.</li>
              </ol>
              <p className="inv-thanks">Thank you for your business!</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default InvoiceModal;