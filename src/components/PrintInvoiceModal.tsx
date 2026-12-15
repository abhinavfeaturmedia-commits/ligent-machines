// Branded Printable GST Tax Invoice Generator
// Mirrors Ligent Machines' exact GST Tax Invoice format with Buyer/Consignee split,
// dynamic Local/IGST math, E-Invoice IRN/QR support, and Ligent branding.

import React, { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { CustomerInvoice } from '../types';
import { industrialStore } from '../services/store';
import {
  computeDocumentTaxSummary,
  extractPanFromGstin,
  formatDocumentDate,
  formatMoney,
  formatTimestampDDMMYYYYHHMMSS,
  numberToIndianCurrencyWords,
  resolveGstStateInfo
} from '../utils/documentFormatting';
import { generateQrSvgDataUri } from '../utils/qrGenerator';
import {
  LigentBankDetailsBlock,
  LigentDocumentShell,
  LigentPrintDialog
} from './print/LigentDocumentShell';

interface PrintInvoiceModalProps {
  invoice: CustomerInvoice | null;
  isOpen: boolean;
  onClose: () => void;
}

type CopyDesignation =
  | 'ORIGINAL FOR RECIPIENT'
  | 'DUPLICATE FOR TRANSPORTER'
  | 'TRIPLICATE FOR SUPPLIER';

export const PrintInvoiceModal: React.FC<PrintInvoiceModalProps> = ({
  invoice,
  isOpen,
  onClose
}) => {
  const [copyLabel, setCopyLabel] = useState<CopyDesignation>('ORIGINAL FOR RECIPIENT');

  useEffect(() => {
    if (invoice?.copyLabel) {
      setCopyLabel(invoice.copyLabel);
    } else {
      setCopyLabel('ORIGINAL FOR RECIPIENT');
    }
  }, [invoice?.id, invoice?.copyLabel]);

  if (!isOpen || !invoice) return null;

  const settings = industrialStore.getSystemSettings();
  const customers = industrialStore.getCustomers();
  const matchedCustomer = customers.find(
    c =>
      c.companyName.toLowerCase() === invoice.customerName.toLowerCase() ||
      invoice.customerName.toLowerCase().includes(c.companyName.toLowerCase()) ||
      c.companyName.toLowerCase().includes(invoice.customerName.toLowerCase())
  );

  const sellerState = resolveGstStateInfo(
    settings.companyGstin,
    settings.stateCode,
    settings.stateName,
    '27'
  );

  const buyerGstin = invoice.customerGstin || matchedCustomer?.gstin || '';
  const buyerPan = invoice.customerPan || matchedCustomer?.pan || extractPanFromGstin(buyerGstin);
  const buyerRegType = invoice.customerRegType || matchedCustomer?.regType || (buyerGstin ? 'Registered' : 'Unregistered');
  const buyerAddress = invoice.customerAddress || matchedCustomer?.address || invoice.dispatchTo || '';
  const buyerState = resolveGstStateInfo(
    buyerGstin,
    invoice.customerStateCode || matchedCustomer?.stateCode,
    invoice.customerStateName || matchedCustomer?.stateName,
    sellerState.code,
    buyerAddress
  );

  const consigneeName = invoice.consigneeName || invoice.customerName;
  const consigneeAddress = invoice.consigneeAddress || matchedCustomer?.shippingAddress || buyerAddress;
  const consigneeGstin = invoice.consigneeGstin || buyerGstin;
  const consigneePan = invoice.consigneePan || extractPanFromGstin(consigneeGstin) || buyerPan;
  const consigneeRegType = invoice.consigneeRegType || buyerRegType;
  const consigneeState = resolveGstStateInfo(
    consigneeGstin,
    invoice.consigneeStateCode || buyerState.code,
    invoice.consigneeStateName || buyerState.name,
    buyerState.code
  );

  const defaultSac =
    invoice.hsnCode ||
    (invoice.vertical === 'Civil Construction'
      ? '995413'
      : invoice.vertical === 'Machine Repair & Selling'
        ? '998717'
        : invoice.vertical === 'Fabrication'
          ? '998898'
          : '998719');

  const lineItems =
    invoice.lineItems && invoice.lineItems.length > 0
      ? invoice.lineItems.map(li => ({
          description: li.description,
          hsnSac: li.hsnSac || defaultSac,
          taxRate: Number.isFinite(Number(li.taxRate)) ? Number(li.taxRate) : 18,
          qty: Number(li.qty) || 0,
          uom: li.uom || 'NOS',
          rate: Number(li.rate) || 0,
          discountPercent: Number(li.discountPercent) || 0
        }))
      : [
          {
            description: invoice.milestoneTitle,
            hsnSac: defaultSac,
            taxRate: invoice.amount > 0 ? Math.round((invoice.taxAmount / invoice.amount) * 100) : 18,
            qty: 1,
            uom: 'Job',
            rate: invoice.amount,
            discountPercent: 0
          }
        ];

  const taxSummary = computeDocumentTaxSummary(
    lineItems.map(li => ({
      qty: li.qty,
      rate: li.rate,
      discountPercent: li.discountPercent,
      taxRate: li.taxRate
    })),
    sellerState.code,
    buyerState.code,
    0,
    invoice.adjustmentsAmount || 0
  );

  const displaySubtotal = lineItems.length > 0 ? taxSummary.taxableSubtotal : invoice.amount;
  const displayGrandTotal =
    invoice.lineItems && invoice.lineItems.length > 0 ? taxSummary.grandTotal : invoice.totalAmount;

  const regimeLabel = taxSummary.isLocal ? 'SC-GST (Local)' : 'IGST (Interstate)';
  const docTitle =
    invoice.invoiceType === 'Proforma Invoice'
      ? 'PROFORMA INVOICE'
      : invoice.invoiceType === 'Final Invoice'
        ? 'FINAL TAX INVOICE'
        : 'GST TAX INVOICE';
  const topRightBadge =
    invoice.invoiceType === 'Proforma Invoice' ? 'Proforma Invoice' : 'GST Tax Invoice';

  const amountWords = numberToIndianCurrencyWords(displayGrandTotal);
  const issuedTs = invoice.issuedTimestamp || formatTimestampDDMMYYYYHHMMSS(invoice.issueDate);
  const fillerCount = Math.max(0, 5 - lineItems.length);

  return (
    <LigentPrintDialog
      open={isOpen}
      onClose={onClose}
      ariaLabelledBy="print-invoice-title"
      badgeText={invoice.invoiceType || 'GST Tax Invoice'}
      documentCode={`${invoice.invoiceNumber} — ${invoice.customerName}`}
      fileNameBase={`Invoice_${invoice.invoiceNumber}_${invoice.customerName}`}
      printButtonLabel="Print / Save Tax Invoice PDF"
      toolbarExtras={
        <select
          aria-label="Invoice copy designation"
          className="form-select"
          style={{ fontSize: '11.5px', padding: '5px 10px', width: 'auto' }}
          value={copyLabel}
          onChange={e => setCopyLabel(e.target.value as CopyDesignation)}
        >
          <option value="ORIGINAL FOR RECIPIENT">ORIGINAL FOR RECIPIENT</option>
          <option value="DUPLICATE FOR TRANSPORTER">DUPLICATE FOR TRANSPORTER</option>
          <option value="TRIPLICATE FOR SUPPLIER">TRIPLICATE FOR SUPPLIER</option>
        </select>
      }
    >
      <LigentDocumentShell
        settings={settings}
        documentTitle={docTitle}
        topLeftLabel={copyLabel}
        topCenterLegal="(U/s 31 of CGST Act & SGST Act R.W. Sec. 20 of IGST Act)"
        topRightBadge={topRightBadge}
      >
        {/* Optional Government Statutory E-Invoice IRN + QR Code Block */}
        {invoice.irn && (
          <div className="ligent-doc-irn-strip">
            <div style={{ maxWidth: '83%' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontSize: '9.5px',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  color: '#166534',
                  letterSpacing: '0.04em'
                }}
              >
                <CheckCircle2 size={12} color="#16a34a" />
                <span>GOVERNMENT OF INDIA • STATUTORY E-INVOICE (IRN)</span>
              </div>
              <div
                style={{
                  fontSize: '10px',
                  fontFamily: 'var(--font-mono)',
                  color: '#0f172a',
                  wordBreak: 'break-all',
                  marginTop: '2px',
                  fontWeight: 700
                }}
              >
                IRN: {invoice.irn}
              </div>
              <div style={{ fontSize: '9.5px', color: '#334155', marginTop: '2px' }}>
                Ack No: <strong>{invoice.ackNo || '112026889410'}</strong> • Ack Date:{' '}
                <strong>{invoice.ackDate || invoice.issueDate}</strong>
                {invoice.ewbNumber && (
                  <span>
                    {' '}
                    • E-Way Bill No: <strong style={{ color: '#047857' }}>{invoice.ewbNumber}</strong>
                  </span>
                )}
              </div>
            </div>
            <div style={{ textAlign: 'center', flexShrink: 0 }}>
              <img
                src={
                  invoice.signedQrCode && !invoice.signedQrCode.includes('api.qrserver.com')
                    ? invoice.signedQrCode
                    : generateQrSvgDataUri(
                        `IRN:${invoice.irn}|GSTIN:${settings.companyGstin}|BUYER:${buyerGstin || 'URP'}|DOC:${invoice.invoiceNumber}|DT:${invoice.issueDate}|VAL:${displayGrandTotal}`
                      )
                }
                alt="IRP B2B QR Code"
                style={{ width: '64px', height: '64px', border: '1px solid #cbd5e1', display: 'block', background: '#ffffff' }}
              />
              <div style={{ fontSize: '8px', fontWeight: 800, color: '#166534', marginTop: '2px' }}>
                IRP QR CODE
              </div>
            </div>
          </div>
        )}

        {/* Invoice / Challan / PO / Terms Metadata Grid */}
        <div className="ligent-doc-grid-2">
          <div className="ligent-doc-col" style={{ padding: 0 }}>
            <table className="ligent-doc-meta-table">
              <tbody>
                <tr style={{ borderBottom: '1px solid #e7ddd7', background: '#fdf5ef' }}>
                  <td className="ligent-doc-meta-label">Invoice No. :</td>
                  <td className="ligent-doc-meta-val" style={{ fontWeight: 800, color: '#2c1003' }}>
                    {invoice.invoiceNumber}
                  </td>
                  <td className="ligent-doc-meta-label">Date :</td>
                  <td className="ligent-doc-meta-val" style={{ fontWeight: 700 }}>
                    {formatDocumentDate(invoice.issueDate, 'dash-month')}
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid #e7ddd7' }}>
                  <td className="ligent-doc-meta-label">P.O. No. :</td>
                  <td className="ligent-doc-meta-val">{invoice.poNumber || ''}</td>
                  <td className="ligent-doc-meta-label">Date :</td>
                  <td className="ligent-doc-meta-val">
                    {invoice.poDate ? formatDocumentDate(invoice.poDate, 'dash-month') : ''}
                  </td>
                </tr>
                <tr>
                  <td className="ligent-doc-meta-label">Delivery :</td>
                  <td className="ligent-doc-meta-val" colSpan={3}>
                    {invoice.deliveryDetails || (invoice.vehicleNumber ? `Vehicle: ${invoice.vehicleNumber}` : '')}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="ligent-doc-col" style={{ padding: 0 }}>
            <table className="ligent-doc-meta-table">
              <tbody>
                <tr style={{ borderBottom: '1px solid #e7ddd7', background: '#fdf5ef' }}>
                  <td className="ligent-doc-meta-label">Challan No. :</td>
                  <td className="ligent-doc-meta-val" style={{ fontWeight: 700 }}>
                    {invoice.challanNo || ''}
                  </td>
                  <td className="ligent-doc-meta-label">Date :</td>
                  <td className="ligent-doc-meta-val">
                    {invoice.challanDate ? formatDocumentDate(invoice.challanDate, 'dash-month') : ''}
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid #e7ddd7' }}>
                  <td className="ligent-doc-meta-label">Pay. Terms :</td>
                  <td className="ligent-doc-meta-val">{invoice.paymentTerms || '0 Days'}</td>
                  <td className="ligent-doc-meta-label">Due On :</td>
                  <td className="ligent-doc-meta-val" style={{ fontWeight: 700 }}>
                    {formatDocumentDate(invoice.dueDate, 'slash')}
                  </td>
                </tr>
                <tr>
                  <td className="ligent-doc-meta-label">Kind Attn :</td>
                  <td className="ligent-doc-meta-val" colSpan={3}>
                    {invoice.kindAttn || matchedCustomer?.contactPerson || ''}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Buyer & Consignee Party Grid */}
        <div className="ligent-doc-grid-2">
          <div className="ligent-doc-col" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '8px' }}>
            <div>
              <div style={{ fontSize: '10px', fontWeight: 800, color: '#5e2004', marginBottom: '2px' }}>
                Buyer : <span style={{ color: '#2c1003', fontSize: '11px' }}>{invoice.customerName}</span>
              </div>
              <div className="ligent-doc-party-addr">{buyerAddress}</div>
            </div>
            <div style={{ fontSize: '9.8px', lineHeight: 1.45, borderTop: '1px dashed #d6c3b8', paddingTop: '4px' }}>
              <div>
                <strong style={{ color: '#5e2004' }}>GST. No. :</strong>{' '}
                <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{buyerGstin || 'UNREGISTERED'}</span>
                &nbsp;&nbsp;
                <strong style={{ color: '#5e2004' }}>PAN No. :</strong>{' '}
                <span style={{ fontFamily: 'var(--font-mono)' }}>{buyerPan || '—'}</span>
              </div>
              <div>
                <strong style={{ color: '#5e2004' }}>Reg.Type :</strong> {buyerRegType}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>
                  <strong style={{ color: '#5e2004' }}>State Code :</strong> {buyerState.label}
                </span>
                <span style={{ fontWeight: 700, color: '#5e2004' }}>{regimeLabel}</span>
              </div>
            </div>
          </div>

          <div className="ligent-doc-col" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '8px' }}>
            <div>
              <div style={{ fontSize: '10px', fontWeight: 800, color: '#5e2004', marginBottom: '2px' }}>
                Consignee : <span style={{ color: '#2c1003', fontSize: '11px' }}>{consigneeName}</span>
              </div>
              <div className="ligent-doc-party-addr">{consigneeAddress}</div>
            </div>
            <div style={{ fontSize: '9.8px', lineHeight: 1.45, borderTop: '1px dashed #d6c3b8', paddingTop: '4px' }}>
              <div>
                <strong style={{ color: '#5e2004' }}>GST. No. :</strong>{' '}
                <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{consigneeGstin || 'UNREGISTERED'}</span>
                &nbsp;&nbsp;
                <strong style={{ color: '#5e2004' }}>PAN No. :</strong>{' '}
                <span style={{ fontFamily: 'var(--font-mono)' }}>{consigneePan || '—'}</span>
              </div>
              <div>
                <strong style={{ color: '#5e2004' }}>Reg.Type :</strong> {consigneeRegType}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>
                  <strong style={{ color: '#5e2004' }}>State Code :</strong> {consigneeState.label}
                </span>
                <span style={{ fontWeight: 700, color: '#5e2004' }}>{regimeLabel}</span>
              </div>
            </div>
          </div>
        </div>

        {/* 9-Column Itemized Schedule */}
        <table className="ligent-doc-items-table">
          <thead>
            <tr>
              <th style={{ width: '32px', textAlign: 'center' }}>Sn.</th>
              <th style={{ textAlign: 'left' }}>Description</th>
              <th style={{ width: '66px', textAlign: 'center' }}>HSN/SAC</th>
              <th style={{ width: '48px', textAlign: 'right' }}>Tax%</th>
              <th style={{ width: '64px', textAlign: 'right' }}>Quantity</th>
              <th style={{ width: '48px', textAlign: 'center' }}>Units</th>
              <th style={{ width: '74px', textAlign: 'right' }}>Rate</th>
              <th style={{ width: '46px', textAlign: 'right' }}>Dis%</th>
              <th style={{ width: '88px', textAlign: 'right' }}>Amount</th>
            </tr>
          </thead>
          <tbody>
            {lineItems.map((li, idx) => {
              const lineNet = li.qty * li.rate * (1 - li.discountPercent / 100);
              return (
                <tr key={idx}>
                  <td className="ligent-center">{idx + 1}</td>
                  <td style={{ whiteSpace: 'pre-line', fontWeight: 600 }}>{li.description}</td>
                  <td className="ligent-center" style={{ fontFamily: 'var(--font-mono)' }}>{li.hsnSac}</td>
                  <td className="ligent-num">{formatMoney(li.taxRate)}</td>
                  <td className="ligent-num">{formatMoney(li.qty)}</td>
                  <td className="ligent-center">{li.uom}</td>
                  <td className="ligent-num">{formatMoney(li.rate)}</td>
                  <td className="ligent-num">{li.discountPercent > 0 ? formatMoney(li.discountPercent) : ''}</td>
                  <td className="ligent-num" style={{ fontWeight: 700 }}>{formatMoney(lineNet)}</td>
                </tr>
              );
            })}
            {fillerCount > 0 && (
              <tr className="ligent-doc-filler-row">
                <td style={{ height: `${fillerCount * 22}px` }} />
                <td />
                <td />
                <td />
                <td />
                <td />
                <td />
                <td />
                <td />
              </tr>
            )}
          </tbody>
        </table>

        {/* Totals & Tax Summary */}
        <div className="ligent-doc-totals-wrap">
          <div className="ligent-doc-totals-row">
            <div className="ligent-doc-totals-words" />
            <div className="ligent-doc-totals-label">Sub Total</div>
            <div className="ligent-doc-totals-val">{formatMoney(displaySubtotal)}</div>
          </div>

          {taxSummary.slabs.map((slab) =>
            taxSummary.isLocal ? (
              <React.Fragment key={slab.rate}>
                <div className="ligent-doc-totals-row" style={{ gridTemplateColumns: '1fr 195px 115px' }}>
                  <div className="ligent-doc-totals-words" />
                  <div className="ligent-doc-totals-label" style={{ fontWeight: 600 }}>
                    C-Gst {(slab.rate / 2).toFixed(slab.rate % 2 === 0 ? 0 : 1)}% On Amt : {slab.taxableBase.toFixed(2)}
                  </div>
                  <div className="ligent-doc-totals-val">{formatMoney(slab.cgstAmount)}</div>
                </div>
                <div className="ligent-doc-totals-row" style={{ gridTemplateColumns: '1fr 195px 115px' }}>
                  <div className="ligent-doc-totals-words" />
                  <div className="ligent-doc-totals-label" style={{ fontWeight: 600 }}>
                    S-Gst {(slab.rate / 2).toFixed(slab.rate % 2 === 0 ? 0 : 1)}% On Amt : {slab.taxableBase.toFixed(2)}
                  </div>
                  <div className="ligent-doc-totals-val">{formatMoney(slab.sgstAmount)}</div>
                </div>
              </React.Fragment>
            ) : (
              <div
                key={slab.rate}
                className="ligent-doc-totals-row"
                style={{ gridTemplateColumns: '1fr 195px 115px' }}
              >
                <div className="ligent-doc-totals-words" />
                <div className="ligent-doc-totals-label" style={{ fontWeight: 600 }}>
                  I-Gst {slab.rate}% On Amt : {slab.taxableBase.toFixed(2)}
                </div>
                <div className="ligent-doc-totals-val">{formatMoney(slab.igstAmount)}</div>
              </div>
            )
          )}

          {invoice.adjustmentsAmount !== undefined && invoice.adjustmentsAmount !== 0 && (
            <div className="ligent-doc-totals-row" style={{ gridTemplateColumns: '1fr 195px 115px' }}>
              <div className="ligent-doc-totals-words" style={{ fontSize: '9.5px', color: '#0369a1' }}>
                {invoice.adjustmentNote || 'Adjustments / Advance Deduction'}
              </div>
              <div className="ligent-doc-totals-label" style={{ fontWeight: 600, color: '#0369a1' }}>
                Adjustments
              </div>
              <div className="ligent-doc-totals-val" style={{ color: '#0369a1' }}>
                {invoice.adjustmentsAmount > 0 ? `+${formatMoney(invoice.adjustmentsAmount)}` : `-${formatMoney(Math.abs(invoice.adjustmentsAmount))}`}
              </div>
            </div>
          )}

          <div className="ligent-doc-totals-row ligent-doc-grand-row">
            <div className="ligent-doc-totals-words">
              <span>
                <strong>Amount In Words :</strong> {amountWords}
              </span>
            </div>
            <div className="ligent-doc-totals-label">Grand Total</div>
            <div className="ligent-doc-totals-val">{formatMoney(displayGrandTotal)}</div>
          </div>

          {invoice.amountPaid > 0 && (
            <div className="ligent-doc-totals-row" style={{ background: '#f8fafc', fontSize: '9.8px' }}>
              <div className="ligent-doc-totals-words" style={{ color: '#166534' }}>
                Paid Received: <strong>₹{formatMoney(invoice.amountPaid)}</strong>
              </div>
              <div className="ligent-doc-totals-label" style={{ color: invoice.balanceDue > 0 ? '#b91c1c' : '#166534' }}>
                Balance Due
              </div>
              <div className="ligent-doc-totals-val" style={{ color: invoice.balanceDue > 0 ? '#b91c1c' : '#166534' }}>
                {formatMoney(invoice.balanceDue)}
              </div>
            </div>
          )}
        </div>

        {/* Statutory GST Declaration & Issued Timestamp */}
        <div className="ligent-doc-section-block" style={{ fontSize: '9.2px', lineHeight: 1.38, color: '#33241c' }}>
          <div>
            {settings.defaultInvoiceDeclaration ||
              'I / we certify that our registration certificate under the GST Act, 2017 is in force on the date on which the supply of goods specified in this Tax Invoice is made by me/us & the transaction of supply covered by this Tax Invoice had been effected by me/us & it shall be accounted for in the turnover of supplies while filing of return & the due tax if any payable on the supplies has been paid or shall be paid. Further certified that the particulars given above are true and correct & the amount indicated represents the prices actually charged and that there is no flow of additional consideration directly or indirectly from the buyer. Interest @ 18% p.a. charged on all outstanding more than one month after invoice has been rendered.'}
          </div>
          <div style={{ marginTop: '5px', fontWeight: 700, color: '#2c1003', fontVariantNumeric: 'tabular-nums' }}>
            Issued On : {issuedTs}
          </div>
        </div>

        {/* 3-Column Footer: Terms + Bank Details | Receiver's Signature | Authorised Signatory */}
        <div className="ligent-doc-footer-grid">
          <div className="ligent-doc-footer-cell">
            <div>
              <div style={{ fontWeight: 800, color: '#5e2004', fontSize: '10px' }}>TERMS &amp; CONDITIONS :</div>
              <div style={{ fontWeight: 700, fontSize: '9.8px', marginTop: '2px' }}>
                {settings.jurisdiction || 'Subject to Pune Jurisdiction'}
              </div>
              <div style={{ fontSize: '9.5px', color: '#4a3529', marginTop: '2px', marginBottom: '6px' }}>
                Payment to be made by A/c. Payee Cheque or Electronic Transfer Only.
              </div>
            </div>
            <LigentBankDetailsBlock settings={settings} />
          </div>

          <div
            className="ligent-doc-footer-cell"
            style={{ justifyContent: 'flex-end', textAlign: 'center', fontWeight: 700, color: '#2c1003' }}
          >
            <div style={{ paddingTop: '48px' }}>
              Receiver&apos;s<br />Signature/Mob No.
            </div>
          </div>

          <div className="ligent-doc-footer-cell ligent-doc-sign-box">
            <div style={{ fontWeight: 800, color: '#5e2004', fontSize: '10.8px' }}>
              For {settings.companyName || 'LIGENT MACHINES Pvt. Ltd.'}
            </div>
            <div style={{ fontWeight: 700, color: '#2c1003', fontSize: '10.5px', paddingTop: '36px' }}>
              Authorised Signatory
            </div>
          </div>
        </div>
      </LigentDocumentShell>
    </LigentPrintDialog>
  );
};
