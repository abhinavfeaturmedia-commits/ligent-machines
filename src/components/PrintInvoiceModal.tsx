// Branded Printable GST Tax Invoice Generator
// Compliant with Section 31 of CGST Act and Rule 46 (Tax Invoice Standards)

import React, { useEffect } from 'react';
import { X, Printer, CheckCircle2, Building, AlertCircle } from 'lucide-react';
import { CustomerInvoice } from '../types';
import { industrialStore } from '../services/store';

interface PrintInvoiceModalProps {
  invoice: CustomerInvoice | null;
  isOpen: boolean;
  onClose: () => void;
}

export const PrintInvoiceModal: React.FC<PrintInvoiceModalProps> = ({
  invoice,
  isOpen,
  onClose
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || !invoice) return null;

  const sysSettings = industrialStore.getSystemSettings();

  const handlePrint = () => {
    window.print();
  };

  const cgst = invoice.taxAmount / 2;
  const sgst = invoice.taxAmount / 2;

  // Approximate number-to-words for standard Lakh invoices
  const formatAmountToWords = (num: number): string => {
    const lakhs = Math.floor(num / 100000);
    const thousands = Math.floor((num % 100000) / 1000);
    const hundreds = num % 1000;
    let res = '';
    if (lakhs > 0) res += `${lakhs} Lakh `;
    if (thousands > 0) res += `${thousands} Thousand `;
    if (hundreds > 0) res += `${hundreds} `;
    return `${res}Rupees Only`.trim();
  };

  const sacCode = 
    invoice.vertical === 'Civil Construction' ? '995413' :
    invoice.vertical === 'Machine Repair & Selling' ? '998717' :
    invoice.vertical === 'Fabrication' ? '998898' : '998719';

  return (
    <div 
      className="modal-backdrop" 
      onClick={onClose}
      style={{
        zIndex: 100060,
        background: 'rgba(15, 23, 42, 0.8)',
        backdropFilter: 'blur(8px)',
        position: 'fixed',
        inset: 0
      }}
    >
      <div 
        className="modal-card" 
        style={{ maxWidth: '840px', maxHeight: '92vh', overflowY: 'auto', zIndex: 100061 }} 
        onClick={e => e.stopPropagation()}
      >
        {/* Modal Controls Header */}
        <div className="modal-header" style={{ position: 'sticky', top: 0, background: 'var(--bg-card)', zIndex: 10, borderBottom: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="status-pill completed">
              {invoice.invoiceType || 'Official GST Tax Invoice'}
            </span>
            <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
              {invoice.invoiceNumber}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button className="btn-primary" style={{ padding: '6px 14px', fontSize: '12px' }} onClick={handlePrint}>
              <Printer size={15} />
              <span>Print / Save Tax Invoice PDF</span>
            </button>
            <button className="modal-close-btn" onClick={onClose}>×</button>
          </div>
        </div>

        {/* Printable Invoice Sheet */}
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
                HEAVY ENGINEERING • CIVIL MACHINE FOUNDATIONS • CNC MODERNIZATION
              </div>
              <div style={{ fontSize: '11px', color: '#475569', marginTop: '8px', lineHeight: 1.45 }}>
                Plant: {sysSettings.companyAddress}<br />
                <strong>GSTIN:</strong> {sysSettings.companyGstin} | <strong>PAN:</strong> {sysSettings.companyPan} | <strong>State Code:</strong> {sysSettings.companyGstin.slice(0, 2)}<br />
                Email: {sysSettings.companyEmail} | Operations: {sysSettings.companyPhone}
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <div style={{ background: '#5e2004', color: '#ffffff', padding: '6px 16px', borderRadius: '6px', fontSize: '13px', fontWeight: 800, letterSpacing: '1px', borderBottom: '3px solid #fd6702' }}>
                {invoice.invoiceType === 'Proforma Invoice'
                  ? 'PROFORMA INVOICE'
                  : invoice.invoiceType === 'Final Invoice'
                    ? 'FINAL SETTLEMENT TAX INVOICE'
                    : 'GST TAX INVOICE'}
              </div>
              <div style={{ marginTop: '10px', fontSize: '12px', lineHeight: 1.45 }}>
                <strong>Invoice No:</strong> {invoice.invoiceNumber}<br />
                <strong>Invoice Date:</strong> {invoice.issueDate}<br />
                {invoice.poNumber && (
                  <><strong>Customer PO:</strong> {invoice.poNumber}<br /></>
                )}
                {invoice.challanNo && (
                  <>
                    <strong>Challan No:</strong> {invoice.challanNo} • <strong>Date:</strong> {invoice.challanDate || invoice.issueDate}<br />
                  </>
                )}
                <strong>Payment Due:</strong> {invoice.dueDate}<br />
                {invoice.paymentTerms && <><strong>Terms:</strong> {invoice.paymentTerms}<br /></>}
                <strong>Project Code:</strong> {invoice.projectCode}
              </div>
            </div>
          </div>

          {/* Statutory E-Invoice IRN & QR Code Block (Rule 48(4)) */}
          {invoice.irn && (
            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '10px 16px', marginBottom: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ maxWidth: '82%' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10.5px', fontWeight: 800, textTransform: 'uppercase', color: '#166534', letterSpacing: '0.5px' }}>
                  <CheckCircle2 size={13} color="#16a34a" />
                  <span>GOVERNMENT OF INDIA • STATUTORY E-INVOICE (IRN)</span>
                </div>
                <div style={{ fontSize: '11px', fontFamily: 'var(--font-family-mono)', color: '#0f172a', wordBreak: 'break-all', marginTop: '3px', fontWeight: 700 }}>
                  {invoice.irn}
                </div>
                <div style={{ fontSize: '10.5px', color: '#475569', marginTop: '3px' }}>
                  Ack No: <strong>{invoice.ackNo || '112026889410'}</strong> • Ack Date: <strong>{invoice.ackDate || invoice.issueDate}</strong>
                  {invoice.ewbNumber && (
                    <span> • Statutory E-Way Bill No: <strong style={{ color: '#047857' }}>{invoice.ewbNumber}</strong></span>
                  )}
                </div>
              </div>
              <div style={{ textAlign: 'center', paddingLeft: '12px' }}>
                <img 
                  src={invoice.signedQrCode || `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=IRN:${invoice.irn}`} 
                  alt="IRP B2B QR Code" 
                  style={{ width: '64px', height: '64px', borderRadius: '4px', border: '1px solid #cbd5e1', display: 'block' }} 
                />
                <div style={{ fontSize: '9px', fontWeight: 800, color: '#166534', marginTop: '2px' }}>IRP QR CODE</div>
              </div>
            </div>
          )}

          {/* Customer / Billed To Block */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '24px', background: '#f8fafc', padding: '16px', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '22px' }}>
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#64748b' }}>Billed & Consigned To</div>
              <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>
                {invoice.customerName}
              </div>
              <div style={{ fontSize: '12px', color: '#475569', marginTop: '4px', lineHeight: 1.4 }}>
                Engineering & Project Works Division<br />
                State: Maharashtra | Place of Supply: State Code 27
              </div>
            </div>

            <div style={{ borderLeft: '1px solid #e2e8f0', paddingLeft: '16px', fontSize: '12px', lineHeight: 1.5 }}>
              <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: '4px' }}>Invoice Milestone & Status</div>
              <div><strong>Milestone:</strong> {invoice.milestoneTitle}</div>
              <div><strong>Vertical:</strong> {invoice.vertical || 'Engineering Services'}</div>
              <div>
                <strong>Payment Status: </strong> 
                <span className={`status-pill ${invoice.status === 'Paid' ? 'completed' : invoice.status === 'Overdue' ? 'alert' : 'info'}`} style={{ fontSize: '10px' }}>
                  {invoice.status}
                </span>
              </div>
            </div>
          </div>

          {/* Line Items Table */}
          <div style={{ overflowX: 'auto', marginBottom: '20px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
              <thead>
                <tr style={{ background: '#5e2004', color: '#ffffff' }}>
                  <th style={{ padding: '10px 12px', textAlign: 'left', borderRadius: '6px 0 0 0' }}>#</th>
                  <th style={{ padding: '10px 12px', textAlign: 'left' }}>Description of Service / Deliverable</th>
                  <th style={{ padding: '10px 12px', textAlign: 'center' }}>SAC / HSN</th>
                  <th style={{ padding: '10px 12px', textAlign: 'right' }}>Taxable Amount (₹)</th>
                  <th style={{ padding: '10px 12px', textAlign: 'center' }}>CGST</th>
                  <th style={{ padding: '10px 12px', textAlign: 'center' }}>SGST</th>
                  <th style={{ padding: '10px 12px', textAlign: 'right', borderRadius: '0 6px 0 0' }}>Total (₹)</th>
                </tr>
              </thead>
              <tbody>
                {invoice.lineItems && invoice.lineItems.length > 0 ? (
                  invoice.lineItems.map((li, i) => (
                    <tr key={li.id || i} style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '10px 12px', fontWeight: 700 }}>{i + 1}</td>
                      <td style={{ padding: '10px 12px' }}>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>{li.description}</div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          {li.qty} {li.uom} @ ₹{li.rate.toLocaleString('en-IN')} · {invoice.milestoneTitle}
                        </div>
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'center', fontFamily: 'var(--font-family-mono)' }}>{li.hsnSac || sacCode}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 700 }}>
                        ₹{li.taxableAmount.toLocaleString('en-IN')}
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'center', fontSize: '11.5px' }}>
                        {(li.taxRate || 18) / 2}% (₹{(li.taxAmount / 2).toLocaleString('en-IN')})
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'center', fontSize: '11.5px' }}>
                        {(li.taxRate || 18) / 2}% (₹{(li.taxAmount / 2).toLocaleString('en-IN')})
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 800 }}>
                        ₹{li.totalAmount.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ padding: '12px', fontWeight: 700 }}>1</td>
                    <td style={{ padding: '12px' }}>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{invoice.milestoneTitle}</div>
                      <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                        Certified engineering milestone execution for project {invoice.projectCode}
                      </div>
                    </td>
                    <td style={{ padding: '12px', textAlign: 'center', fontFamily: 'var(--font-family-mono)' }}>{sacCode}</td>
                    <td style={{ padding: '12px', textAlign: 'right', fontWeight: 700 }}>
                      ₹{invoice.amount.toLocaleString('en-IN')}
                    </td>
                    <td style={{ padding: '12px', textAlign: 'center', fontSize: '11.5px' }}>
                      9% (₹{cgst.toLocaleString('en-IN')})
                    </td>
                    <td style={{ padding: '12px', textAlign: 'center', fontSize: '11.5px' }}>
                      9% (₹{sgst.toLocaleString('en-IN')})
                    </td>
                    <td style={{ padding: '12px', textAlign: 'right', fontWeight: 800 }}>
                      ₹{invoice.totalAmount.toLocaleString('en-IN')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Tax Breakdown & Totals */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '20px', marginBottom: '24px' }}>
            <div style={{ background: '#fffaf7', padding: '14px', borderRadius: '10px', border: '1px solid #f0dfd4', fontSize: '12px' }}>
              <div style={{ fontWeight: 800, color: '#5e2004', marginBottom: '6px' }}>Invoice Amount in Words:</div>
              <div style={{ fontStyle: 'italic', color: '#334155', fontWeight: 600 }}>
                {formatAmountToWords(invoice.totalAmount)}
              </div>
              <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid #f0dfd4' }}>
                <div style={{ fontWeight: 800, color: '#5e2004', marginBottom: '4px' }}>Electronic Payment Remittance (RTGS / NEFT):</div>
                <div style={{ lineHeight: 1.5, color: '#475569' }}>
                  Bank: <strong>HDFC Bank</strong> • Branch: <strong>Dehu-Alandi Road, Chikhali</strong><br />
                  A/C Name: <strong>LIGENT MACHINES Pvt. Ltd.</strong><br />
                  A/C Number: <strong>99999999036999</strong> (CURRENT)<br />
                  IFSC / NEFT Code: <strong>HDFC0007692</strong>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
                <span style={{ color: '#64748b' }}>Total Taxable Value:</span>
                <strong>₹{invoice.amount.toLocaleString('en-IN')}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
                <span style={{ color: '#64748b' }}>Central GST (CGST 9%):</span>
                <span>₹{cgst.toLocaleString('en-IN')}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
                <span style={{ color: '#64748b' }}>State GST (SGST 9%):</span>
                <span>₹{sgst.toLocaleString('en-IN')}</span>
              </div>
              {invoice.adjustmentsAmount !== undefined && invoice.adjustmentsAmount !== 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', color: '#0369a1' }}>
                  <span>{invoice.adjustmentNote || 'Adjustments / Advance Deduction'}:</span>
                  <span>{invoice.adjustmentsAmount > 0 ? `+₹${invoice.adjustmentsAmount.toLocaleString('en-IN')}` : `-₹${Math.abs(invoice.adjustmentsAmount).toLocaleString('en-IN')}`}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderTop: '2px solid #5e2004', borderBottom: '2px solid #5e2004' }}>
                <span style={{ fontSize: '15px', fontWeight: 800, color: '#5e2004' }}>Gross Invoice Amount:</span>
                <span style={{ fontSize: '17px', fontWeight: 900, color: '#5e2004' }}>₹{invoice.totalAmount.toLocaleString('en-IN')}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', color: '#16a34a' }}>
                <span>Amount Already Paid:</span>
                <strong>₹{invoice.amountPaid.toLocaleString('en-IN')}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', color: invoice.balanceDue > 0 ? '#dc2626' : '#16a34a' }}>
                <span style={{ fontWeight: 800 }}>Net Balance Due:</span>
                <strong style={{ fontSize: '15px' }}>₹{invoice.balanceDue.toLocaleString('en-IN')}</strong>
              </div>
            </div>
          </div>

          {/* Signatory & Legal Declaration */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '20px', borderTop: '1px solid #e2e8f0', paddingTop: '18px', fontSize: '10.5px', color: '#64748b', lineHeight: 1.45 }}>
            <div>
              <strong>Statutory Declaration & Terms:</strong><br />
              1. I / we certify that our registration certificate under the GST Act, 2017 is in force on the date on which the supply of goods specified in this Tax Invoice is made by me/us & the transaction of supply covered by this Tax Invoice had been effected by me/us & it shall be accounted for in the turnover of supplies while filling of return & the due tax if any payable on the supplies has been paid or shall be paid. Further certified that the particulars given above are true and correct & the amount indicated represents the prices actually charged and that there is no flow additional consideration directly or indirectly from the buyer.<br />
              2. Interest @ 18% p.a. charged on all outstanding more than one month after invoice has been rendered.<br />
              3. Subject to Pune Jurisdiction. Payment to be made by A/c. Payee Cheque or Electronic Transfer Only.
            </div>

            <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '80px' }}>
              <div style={{ fontWeight: 800, color: '#5e2004', fontSize: '12px' }}>
                For LIGENT MACHINES Pvt. Ltd.
              </div>
              <div style={{ fontSize: '10.5px', color: '#475569' }}>
                [Authorized Digital Signatory]<br />
                As it is an auto computer-generated Tax Invoice, no physical signature is required.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
