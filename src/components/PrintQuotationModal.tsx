// Branded Printable PDF Quotation & Proforma Generator
// Implements PRD FR-006 and FR-032: Branded commercial document with tax breakdown and legal sign-off

import React, { useEffect } from 'react';
import { X, Printer, Download, CheckCircle } from 'lucide-react';
import { Quotation } from '../types';
import { industrialStore } from '../services/store';

interface PrintQuotationModalProps {
  quotation: Quotation | null;
  isOpen: boolean;
  onClose: () => void;
}

export const PrintQuotationModal: React.FC<PrintQuotationModalProps> = ({
  quotation,
  isOpen,
  onClose
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || !quotation) return null;

  const sysSettings = industrialStore.getSystemSettings();

  const handlePrint = () => {
    window.print();
  };

  const cgst = quotation.subtotal * 0.09;
  const sgst = quotation.subtotal * 0.09;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div 
        className="modal-card" 
        style={{ maxWidth: '820px', maxHeight: '92vh', overflowY: 'auto' }} 
        onClick={e => e.stopPropagation()}
      >
        {/* Modal Controls Header */}
        <div className="modal-header" style={{ position: 'sticky', top: 0, background: 'var(--bg-card)', zIndex: 10, borderBottom: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="status-pill completed">Official Branded Document</span>
            <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
              {quotation.versionCode || quotation.quotationNumber} (Rev {quotation.revisionNumber})
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button className="btn-primary" style={{ padding: '6px 14px', fontSize: '12px' }} onClick={handlePrint}>
              <Printer size={15} />
              <span>Print / Save as PDF</span>
            </button>
            <button className="modal-close-btn" onClick={onClose}>×</button>
          </div>
        </div>

        {/* Printable Document Sheet */}
        <div style={{ padding: '36px 42px', background: '#ffffff', color: '#0f172a', fontFamily: 'var(--font-family-sans)' }}>
          {/* Company Letterhead */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '3px solid #5e2004', paddingBottom: '18px', marginBottom: '22px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <img
                  src="/website_images/ligent-logo-full.png"
                  alt={sysSettings.companyName}
                  style={{ height: '54px', width: 'auto', objectFit: 'contain', display: 'block' }}
                />
              </div>
              <div style={{ fontSize: '10.5px', color: '#c2410c', fontWeight: 700, marginTop: '6px', letterSpacing: '0.04em' }}>
                HEAVY ENGINEERING • PRECISION FABRICATION • INDUSTRIAL OVERHAUL
              </div>
              <div style={{ fontSize: '11px', color: '#475569', marginTop: '8px', lineHeight: 1.4 }}>
                Works: {sysSettings.companyAddress}<br />
                CIN: U29253PN2020PTC138921 | GSTIN: {sysSettings.companyGstin} | PAN: {sysSettings.companyPan}
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <div style={{ background: '#5e2004', color: '#ffffff', padding: '6px 16px', borderRadius: '6px', fontSize: '13px', fontWeight: 800, letterSpacing: '1px', borderBottom: '3px solid #fd6702' }}>
                COMMERCIAL QUOTATION
              </div>
              <div style={{ marginTop: '10px', fontSize: '12px', lineHeight: 1.45 }}>
                <strong>Date:</strong> {quotation.date}<br />
                <strong>Quotation No:</strong> {quotation.versionCode || quotation.quotationNumber}<br />
                <strong>Revision:</strong> Rev {quotation.revisionNumber}<br />
                <strong>Validity:</strong> {quotation.validityDays} Days
              </div>
            </div>
          </div>

          {/* Customer / Billed To Block */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '24px', background: '#f8fafc', padding: '16px', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '22px' }}>
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#64748b' }}>Quotation Prepared For</div>
              <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>
                {quotation.customerName}
              </div>
              <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>
                Kind Attention: <strong>{quotation.contactPerson}</strong>
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                Vertical Domain: <strong>{quotation.vertical}</strong>
              </div>
            </div>

            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#64748b' }}>Delivery & Terms</div>
              <div style={{ fontSize: '12px', color: '#334155', marginTop: '4px', lineHeight: 1.4 }}>
                <strong>Lead Time:</strong> {quotation.deliveryWeeks} Weeks from advance PO<br />
                <strong>Payment:</strong> {quotation.paymentTerms}<br />
                <strong>Delivery Basis:</strong> Ex-Works Pune Plant (Moi, Pune - 410501)
              </div>
            </div>
          </div>

          {/* Line Items Table */}
          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '20px', fontSize: '12.5px' }}>
            <thead>
              <tr style={{ background: '#5e2004', color: '#ffffff' }}>
                <th style={{ padding: '8px 10px', textAlign: 'center', width: '40px' }}>#</th>
                <th style={{ padding: '8px 10px', textAlign: 'left' }}>Scope of Work & Specification</th>
                <th style={{ padding: '8px 10px', textAlign: 'center', width: '60px' }}>UOM</th>
                <th style={{ padding: '8px 10px', textAlign: 'center', width: '60px' }}>Qty</th>
                <th style={{ padding: '8px 10px', textAlign: 'right', width: '110px' }}>Unit Rate (₹)</th>
                <th style={{ padding: '8px 10px', textAlign: 'right', width: '120px' }}>Amount (₹)</th>
              </tr>
            </thead>
            <tbody>
              {quotation.items.map((it, idx) => (
                <tr key={it.id || idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                  <td style={{ padding: '10px 8px', textAlign: 'center', color: '#64748b' }}>{idx + 1}</td>
                  <td style={{ padding: '10px 8px', fontWeight: 600 }}>
                    {it.description}
                    {it.specifications && (
                      <div style={{ fontSize: '11px', fontWeight: 400, color: '#64748b', marginTop: '2px' }}>
                        Specs: {it.specifications}{it.hsnSac ? ` · HSN/SAC ${it.hsnSac}` : ''}
                      </div>
                    )}
                  </td>
                  <td style={{ padding: '10px 8px', textAlign: 'center' }}>{it.uom}</td>
                  <td style={{ padding: '10px 8px', textAlign: 'center', fontWeight: 700 }}>{it.qty}</td>
                  <td style={{ padding: '10px 8px', textAlign: 'right', fontFamily: 'var(--font-family-number)', fontFeatureSettings: '"tnum" 1' }}>
                    ₹{it.unitPrice.toLocaleString('en-IN')}
                  </td>
                  <td style={{ padding: '10px 8px', textAlign: 'right', fontWeight: 700, fontFamily: 'var(--font-family-number)', fontFeatureSettings: '"tnum" 1' }}>
                    ₹{it.totalPrice.toLocaleString('en-IN')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Totals & Tax Table */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '24px' }}>
            <div style={{ width: '320px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12.5px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid #f1f5f9' }}>
                <span style={{ color: '#64748b' }}>Taxable Subtotal:</span>
                <span style={{ fontWeight: 700, fontFamily: 'var(--font-family-number)', fontFeatureSettings: '"tnum" 1' }}>₹{quotation.subtotal.toLocaleString('en-IN')}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid #f1f5f9' }}>
                <span style={{ color: '#64748b' }}>CGST @ 9%:</span>
                <span style={{ fontFamily: 'var(--font-family-number)', fontFeatureSettings: '"tnum" 1' }}>₹{cgst.toLocaleString('en-IN')}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid #f1f5f9' }}>
                <span style={{ color: '#64748b' }}>SGST @ 9%:</span>
                <span style={{ fontFamily: 'var(--font-family-number)', fontFeatureSettings: '"tnum" 1' }}>₹{sgst.toLocaleString('en-IN')}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderTop: '2px solid #5e2004', fontSize: '14.5px', fontWeight: 800, color: '#5e2004' }}>
                <span>Grand Total:</span>
                <span style={{ fontFamily: 'var(--font-family-number)', fontFeatureSettings: '"tnum" 1' }}>₹{quotation.totalAmount.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          {/* Bank Details & Acceptance Block */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '24px', paddingTop: '16px', borderTop: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '11px', color: '#475569', lineHeight: 1.5 }}>
              <strong style={{ color: '#5e2004' }}>Direct Electronic Remittance (RTGS / NEFT):</strong><br />
              Beneficiary: Ligent Machines Pvt. Ltd.<br />
              Bank: HDFC Bank Ltd. | Branch: Chikhali, Pune<br />
              A/C No: 99999999036999 | IFSC Code: HDFC0007692
            </div>

            <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'space-between', minHeight: '90px' }}>
              <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#5e2004' }}>
                For Ligent Machines Pvt. Ltd.
              </div>
              <div style={{ borderTop: '1px dashed #94a3b8', width: '180px', paddingTop: '4px', fontSize: '10.5px', color: '#64748b' }}>
                Authorized Commercial Signatory
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
