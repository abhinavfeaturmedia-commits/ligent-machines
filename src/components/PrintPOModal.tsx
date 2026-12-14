// Branded Printable Purchase Order (PO) PDF Generator
// Mirrors Ligent Machines' exact Purchase Order format with executive branding

import React from 'react';
import { PurchaseOrder } from '../types';
import { industrialStore } from '../services/store';
import {
  computeDocumentTaxSummary,
  formatDocumentDate,
  formatMoney,
  numberToIndianCurrencyWords,
  resolveGstStateInfo
} from '../utils/documentFormatting';
import { LigentDocumentShell, LigentPrintDialog } from './print/LigentDocumentShell';

interface PrintPOModalProps {
  purchaseOrder: PurchaseOrder | null;
  isOpen: boolean;
  onClose: () => void;
}

export const PrintPOModal: React.FC<PrintPOModalProps> = ({
  purchaseOrder,
  isOpen,
  onClose
}) => {
  if (!isOpen || !purchaseOrder) return null;

  const settings = industrialStore.getSystemSettings();
  const suppliers = industrialStore.getSuppliers();
  const matchedSupplier = suppliers.find(
    s =>
      s.vendorName.toLowerCase() === purchaseOrder.supplierName.toLowerCase() ||
      purchaseOrder.supplierName.toLowerCase().includes(s.vendorName.toLowerCase())
  );

  const sellerState = resolveGstStateInfo(
    settings.companyGstin,
    settings.stateCode,
    settings.stateName,
    '27'
  );
  const vendorGstin = purchaseOrder.vendorGstin || matchedSupplier?.gstin || '';
  const vendorState = resolveGstStateInfo(
    vendorGstin,
    purchaseOrder.vendorStateCode || matchedSupplier?.stateCode,
    purchaseOrder.vendorStateName || matchedSupplier?.stateName,
    sellerState.code
  );

  const vendorAddress = purchaseOrder.vendorAddress || matchedSupplier?.address || '';
  const vendorCode = purchaseOrder.vendorCode || matchedSupplier?.vendorCode || '';
  const kindAttn = purchaseOrder.kindAttn || matchedSupplier?.contactPerson || '';
  const paymentTerms = purchaseOrder.paymentTerms || matchedSupplier?.paymentTerms || '';
  const deliveryAddress = purchaseOrder.deliveryAddress || settings.companyAddress;

  const lineItems = (purchaseOrder.items || []).map(it => ({
    description: it.specifications ? `${it.itemName}\n${it.specifications}` : it.itemName,
    hsnSac: it.hsnSac || '',
    uom: it.uom || 'Nos',
    qty: Number(it.qty) || 0,
    rate: Number(it.unitPrice) || 0,
    discountPercent: Number(it.discountPercent) || 0,
    taxRate: Number.isFinite(Number(it.taxRate)) ? Number(it.taxRate) : 18,
    total: Number(it.total) || (Number(it.qty) || 0) * (Number(it.unitPrice) || 0)
  }));

  const taxSummary = computeDocumentTaxSummary(
    lineItems.map(li => ({
      qty: li.qty,
      rate: li.rate,
      discountPercent: li.discountPercent,
      taxRate: li.taxRate
    })),
    sellerState.code,
    vendorState.code
  );

  const termsList =
    purchaseOrder.termsList && purchaseOrder.termsList.length > 0
      ? purchaseOrder.termsList
      : [{ term: 'Taxes', condition: 'As Applicable' }];

  const amountWords = numberToIndianCurrencyWords(taxSummary.grandTotal);
  const fillerCount = Math.max(0, 5 - lineItems.length);

  return (
    <LigentPrintDialog
      open={isOpen}
      onClose={onClose}
      ariaLabelledBy="print-po-title"
      badgeText="Official Purchase Order"
      documentCode={`${purchaseOrder.poNumber} — ${purchaseOrder.supplierName}`}
      fileNameBase={`PO_${purchaseOrder.poNumber}_${purchaseOrder.supplierName}`}
      printButtonLabel="Print / Save PO PDF"
    >
      <LigentDocumentShell
        settings={settings}
        documentTitle="PURCHASE ORDER"
      >
        {/* Top Party & Order Metadata Grid */}
        <div className="ligent-doc-grid-2">
          <div className="ligent-doc-col" style={{ padding: 0 }}>
            <div style={{ padding: '7px 10px', minHeight: '72px', borderBottom: '1px solid #d6c3b8' }}>
              <div className="ligent-doc-party-name">
                M/S. &nbsp;{purchaseOrder.supplierName}
              </div>
              {vendorAddress && (
                <div className="ligent-doc-party-addr">{vendorAddress}</div>
              )}
              {vendorGstin && (
                <div style={{ fontSize: '9.5px', color: '#5c3a28', marginTop: '3px', fontWeight: 600 }}>
                  GSTIN: <span style={{ fontFamily: 'var(--font-mono)' }}>{vendorGstin}</span> &nbsp;|&nbsp; State: {vendorState.label}
                </div>
              )}
            </div>

            <table className="ligent-doc-meta-table">
              <tbody>
                <tr style={{ borderBottom: '1px solid #e7ddd7' }}>
                  <td className="ligent-doc-meta-label">Ref. No.</td>
                  <td className="ligent-doc-meta-val">{purchaseOrder.refNo || ''}</td>
                  <td className="ligent-doc-meta-label" style={{ textAlign: 'right' }}>Dt.</td>
                  <td className="ligent-doc-meta-val">
                    {purchaseOrder.refDate ? formatDocumentDate(purchaseOrder.refDate, 'slash') : ''}
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid #e7ddd7' }}>
                  <td className="ligent-doc-meta-label">Ven. Code</td>
                  <td className="ligent-doc-meta-val" colSpan={3}>{vendorCode}</td>
                </tr>
                <tr>
                  <td className="ligent-doc-meta-label">Transport</td>
                  <td className="ligent-doc-meta-val" colSpan={3}>{purchaseOrder.transport || ''}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="ligent-doc-col" style={{ padding: 0 }}>
            <table className="ligent-doc-meta-table">
              <tbody>
                <tr style={{ borderBottom: '1px solid #d6c3b8', background: '#fdf5ef' }}>
                  <td className="ligent-doc-meta-label">P.O.No.</td>
                  <td className="ligent-doc-meta-val" style={{ fontWeight: 800, color: '#2c1003' }}>
                    {purchaseOrder.poNumber}
                  </td>
                  <td className="ligent-doc-meta-label" style={{ textAlign: 'right' }}>Date</td>
                  <td className="ligent-doc-meta-val" style={{ fontWeight: 700 }}>
                    {formatDocumentDate(purchaseOrder.issueDate, 'slash')}
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid #d6c3b8' }}>
                  <td className="ligent-doc-meta-label" style={{ verticalAlign: 'top', paddingTop: '6px' }}>
                    Delivery<br />Address
                  </td>
                  <td className="ligent-doc-meta-val" colSpan={3} style={{ paddingTop: '6px', paddingBottom: '6px', minHeight: '46px' }}>
                    {deliveryAddress}
                    {purchaseOrder.expectedDelivery ? (
                      <div style={{ fontSize: '9.5px', color: '#5e2004', marginTop: '3px', fontWeight: 600 }}>
                        Expected Delivery: {formatDocumentDate(purchaseOrder.expectedDelivery, 'slash')}
                        {purchaseOrder.projectCode ? ` · Project: ${purchaseOrder.projectCode}` : ''}
                      </div>
                    ) : null}
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid #e7ddd7' }}>
                  <td className="ligent-doc-meta-label">Kind Attn.</td>
                  <td className="ligent-doc-meta-val" colSpan={3}>{kindAttn}</td>
                </tr>
                <tr style={{ borderBottom: '1px solid #e7ddd7' }}>
                  <td className="ligent-doc-meta-label">Pay. Terms</td>
                  <td className="ligent-doc-meta-val" colSpan={3}>{paymentTerms}</td>
                </tr>
                <tr>
                  <td className="ligent-doc-meta-label">Validity</td>
                  <td className="ligent-doc-meta-val" colSpan={3}>{purchaseOrder.validity || ''}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* 9-Column Itemized Schedule */}
        <table className="ligent-doc-items-table">
          <thead>
            <tr>
              <th style={{ width: '32px', textAlign: 'center' }}>Sn.</th>
              <th style={{ textAlign: 'left' }}>Description</th>
              <th style={{ width: '68px', textAlign: 'center' }}>HSN/SAC</th>
              <th style={{ width: '48px', textAlign: 'right' }}>Tax%</th>
              <th style={{ width: '64px', textAlign: 'right' }}>Quantity</th>
              <th style={{ width: '50px', textAlign: 'center' }}>Units</th>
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
            <div className="ligent-doc-totals-val">{formatMoney(taxSummary.taxableSubtotal)}</div>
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

          <div className="ligent-doc-totals-row ligent-doc-grand-row">
            <div className="ligent-doc-totals-words">
              <span>
                <strong>Amount In Words :</strong> {amountWords}
              </span>
            </div>
            <div className="ligent-doc-totals-label">Total</div>
            <div className="ligent-doc-totals-val">{formatMoney(taxSummary.grandTotal)}</div>
          </div>
        </div>

        {/* Structured Terms & Conditions */}
        <div className="ligent-doc-section-block">
          <div className="ligent-doc-terms-heading">Terms &amp; Conditions :</div>
          <table className="ligent-doc-terms-table">
            <thead>
              <tr>
                <th style={{ width: '48px', textAlign: 'center' }}>S.N.</th>
                <th style={{ width: '190px' }}>Terms</th>
                <th>Conditions</th>
              </tr>
            </thead>
            <tbody>
              {termsList.map((row, i) => (
                <tr key={i}>
                  <td style={{ textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>{i + 1}</td>
                  <td style={{ fontWeight: 600 }}>{row.term}</td>
                  <td>{row.condition}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Special Instruction & Rejections Split */}
        <div className="ligent-doc-substrip" style={{ borderBottom: '1px solid #5e2004', minHeight: '38px' }}>
          <div>
            <strong style={{ color: '#5e2004' }}>Special Instruction :</strong>
            {purchaseOrder.specialInstruction ? (
              <div style={{ marginTop: '3px', whiteSpace: 'pre-line' }}>{purchaseOrder.specialInstruction}</div>
            ) : null}
          </div>
          <div>
            <strong style={{ color: '#5e2004' }}>Rejections :</strong>
            {purchaseOrder.rejections ? (
              <div style={{ marginTop: '3px', whiteSpace: 'pre-line' }}>{purchaseOrder.rejections}</div>
            ) : null}
          </div>
        </div>

        {/* Footer Jurisdiction & Signatory */}
        <div className="ligent-doc-footer-grid-2">
          <div className="ligent-doc-footer-cell" style={{ justifyContent: 'center' }}>
            <div style={{ fontWeight: 600, color: '#2c1003' }}>
              {purchaseOrder.jurisdiction || settings.jurisdiction || 'Subject to Pune Jurisdiction'}
            </div>
          </div>
          <div className="ligent-doc-footer-cell ligent-doc-sign-box" style={{ borderLeft: 'none' }}>
            <div style={{ fontWeight: 800, color: '#5e2004', fontSize: '10.8px' }}>
              For {settings.companyName || 'LIGENT MACHINES Pvt. Ltd.'}
            </div>
            <div style={{ fontWeight: 700, color: '#2c1003', fontSize: '10.5px', paddingTop: '28px' }}>
              Authorised Signatory
            </div>
          </div>
        </div>
      </LigentDocumentShell>
    </LigentPrintDialog>
  );
};
