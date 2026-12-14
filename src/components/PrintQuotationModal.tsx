// Branded Printable Commercial Quotation Generator
// Mirrors Ligent Machines' exact Quotation format with executive branding & dynamic Local/IGST tax math

import React from 'react';
import { Quotation } from '../types';
import { industrialStore } from '../services/store';
import {
  computeDocumentTaxSummary,
  formatDocumentDate,
  formatMoney,
  numberToIndianCurrencyWords,
  resolveGstStateInfo
} from '../utils/documentFormatting';
import {
  LigentBankDetailsBlock,
  LigentDocumentShell,
  LigentPrintDialog
} from './print/LigentDocumentShell';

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
  if (!isOpen || !quotation) return null;

  const settings = industrialStore.getSystemSettings();
  const customers = industrialStore.getCustomers();
  const matchedCustomer = customers.find(
    c =>
      c.companyName.toLowerCase() === quotation.customerName.toLowerCase() ||
      quotation.customerName.toLowerCase().includes(c.companyName.toLowerCase()) ||
      c.companyName.toLowerCase().includes(quotation.customerName.toLowerCase())
  );

  const sellerState = resolveGstStateInfo(
    settings.companyGstin,
    settings.stateCode,
    settings.stateName,
    '27'
  );
  const custGstin = quotation.customerGstin || matchedCustomer?.gstin || '';
  const custAddress = quotation.customerAddress || matchedCustomer?.address || '';
  const custState = resolveGstStateInfo(
    custGstin,
    quotation.customerStateCode || matchedCustomer?.stateCode,
    quotation.customerStateName || matchedCustomer?.stateName,
    sellerState.code
  );

  const globalDisc = Number(quotation.discountPercent) || 0;

  const lineItems = (quotation.items || []).map(it => {
    const lineDisc = Number(it.discountPercent) || 0;
    const effectiveDisc =
      lineDisc > 0 && globalDisc > 0
        ? Number((100 - ((100 - lineDisc) * (100 - globalDisc)) / 100).toFixed(2))
        : lineDisc > 0
          ? lineDisc
          : globalDisc;
    return {
      description: it.description,
      specifications: it.specifications,
      hsnSac: it.hsnSac || '',
      taxRate: Number.isFinite(Number(it.taxRate)) ? Number(it.taxRate) : 18,
      qty: Number(it.qty) || 0,
      uom: it.uom || 'Nos',
      rate: Number(it.unitPrice) || 0,
      discountPercent: lineDisc,
      effectiveDisplayDisc: effectiveDisc
    };
  });

  const taxSummary = computeDocumentTaxSummary(
    lineItems.map(li => ({
      qty: li.qty,
      rate: li.rate,
      discountPercent: li.discountPercent,
      taxRate: li.taxRate
    })),
    sellerState.code,
    custState.code,
    globalDisc
  );

  const regimeTag = taxSummary.isLocal ? 'SC-GST (Local)' : 'IGST (Interstate)';
  const amountWords = numberToIndianCurrencyWords(taxSummary.grandTotal, {
    includeZeroPaise: true
  });
  const fillerCount = Math.max(0, 5 - lineItems.length);
  const quoteDisplayNo = quotation.versionCode || quotation.quotationNumber;

  const hasCustomTermsList = quotation.termsList && quotation.termsList.length > 0;
  const termsSummaryLines: Array<{ label: string; value: string }> = [];
  if (quotation.paymentTerms) {
    termsSummaryLines.push({ label: 'Payment Terms', value: quotation.paymentTerms });
  }
  if (quotation.deliveryWeeks) {
    termsSummaryLines.push({
      label: 'Delivery',
      value: `${quotation.deliveryWeeks} Weeks${quotation.deliveryBasis ? ` (${quotation.deliveryBasis})` : ''}`
    });
  }
  if (quotation.validityDays) {
    termsSummaryLines.push({ label: 'Validity', value: `${quotation.validityDays} Days from Quotation Date` });
  }

  return (
    <LigentPrintDialog
      open={isOpen}
      onClose={onClose}
      ariaLabelledBy="print-quote-title"
      badgeText="Official Branded Quotation"
      documentCode={`${quoteDisplayNo} (Rev ${quotation.revisionNumber}) — ${quotation.customerName}`}
      fileNameBase={`Quotation_${quoteDisplayNo}_${quotation.customerName}`}
      printButtonLabel="Print / Save Quotation PDF"
    >
      <LigentDocumentShell
        settings={settings}
        documentTitle="QUOTATION"
        bottomFootnote="As it is auto computer generated Quotation No Signature Is Required"
      >
        {/* Top Customer & Reference Grid */}
        <div className="ligent-doc-grid-2" style={{ borderBottom: 'none' }}>
          <div className="ligent-doc-col" style={{ minHeight: '82px' }}>
            <div className="ligent-doc-party-name">
              M/S :- &nbsp;{quotation.customerName}
            </div>
            {custAddress && (
              <div className="ligent-doc-party-addr">{custAddress}</div>
            )}
            {quotation.contactPerson && (
              <div style={{ fontSize: '9.8px', color: '#4a3529', marginTop: '4px' }}>
                <strong>Kind Attn :</strong> {quotation.contactPerson}
                {quotation.customerPhone ? ` · ${quotation.customerPhone}` : ''}
              </div>
            )}
          </div>

          <div className="ligent-doc-col" style={{ padding: 0 }}>
            <table className="ligent-doc-meta-table">
              <tbody>
                <tr style={{ borderBottom: '1px solid #e7ddd7', background: '#fdf5ef' }}>
                  <td className="ligent-doc-meta-label">No :-</td>
                  <td className="ligent-doc-meta-val" style={{ fontWeight: 800, color: '#2c1003' }}>
                    {quoteDisplayNo}
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid #e7ddd7' }}>
                  <td className="ligent-doc-meta-label">Date :-</td>
                  <td className="ligent-doc-meta-val" style={{ fontWeight: 700 }}>
                    {formatDocumentDate(quotation.date, 'dash-month')}
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid #e7ddd7' }}>
                  <td className="ligent-doc-meta-label">Ref.No :-</td>
                  <td className="ligent-doc-meta-val">{quotation.rfqNumber || 'N/A'}</td>
                </tr>
                <tr>
                  <td className="ligent-doc-meta-label">Date :-</td>
                  <td className="ligent-doc-meta-val">
                    {formatDocumentDate(quotation.rfqDate || quotation.date, 'dash-month')}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* GST & State Code Strip */}
        <div className="ligent-doc-substrip" style={{ borderTop: '1px solid #b8a397', borderBottom: '1px solid #5e2004', background: '#fdfaf8' }}>
          <div>
            <strong style={{ color: '#5e2004' }}>GST. No. :</strong>{' '}
            <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{custGstin || 'UNREGISTERED'}</span>
          </div>
          <div>
            <strong style={{ color: '#5e2004' }}>State Code :</strong> {custState.label} ({regimeTag})
          </div>
        </div>

        {/* Cover Acknowledgement Sentence */}
        <div className="ligent-doc-intro-line">
          {settings.defaultQuotationIntro ||
            'We acknowledge with thanks the receipt of your above enquiry and have great pleasure in submitting our lowest quotation, subject to the conditions printed below.'}
        </div>

        {/* 9-Column Items Table */}
        <table className="ligent-doc-items-table">
          <thead>
            <tr>
              <th style={{ width: '32px', textAlign: 'center' }}>S.N.</th>
              <th style={{ textAlign: 'left' }}>Description</th>
              <th style={{ width: '66px', textAlign: 'center' }}>Hsn/Sac</th>
              <th style={{ width: '48px', textAlign: 'right' }}>Tax%</th>
              <th style={{ width: '60px', textAlign: 'right' }}>Qty</th>
              <th style={{ width: '48px', textAlign: 'center' }}>Unit</th>
              <th style={{ width: '74px', textAlign: 'right' }}>Rate</th>
              <th style={{ width: '46px', textAlign: 'right' }}>Dis%</th>
              <th style={{ width: '88px', textAlign: 'right' }}>Amount</th>
            </tr>
          </thead>
          <tbody>
            {lineItems.map((li, idx) => {
              const lineNet = li.qty * li.rate * (1 - li.effectiveDisplayDisc / 100);
              return (
                <tr key={idx}>
                  <td className="ligent-center">{idx + 1}</td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{li.description}</div>
                    {li.specifications && (
                      <div style={{ fontSize: '9.3px', color: '#5c3a28', marginTop: '2px' }}>
                        {li.specifications}
                      </div>
                    )}
                  </td>
                  <td className="ligent-center" style={{ fontFamily: 'var(--font-mono)' }}>{li.hsnSac}</td>
                  <td className="ligent-num">{formatMoney(li.taxRate)}</td>
                  <td className="ligent-num">{formatMoney(li.qty)}</td>
                  <td className="ligent-center">{li.uom}</td>
                  <td className="ligent-num">{formatMoney(li.rate)}</td>
                  <td className="ligent-num">
                    {li.effectiveDisplayDisc > 0 ? formatMoney(li.effectiveDisplayDisc) : ''}
                  </td>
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
                <div className="ligent-doc-totals-row">
                  <div className="ligent-doc-totals-words" />
                  <div className="ligent-doc-totals-label" style={{ fontWeight: 600 }}>
                    C-Gst {(slab.rate / 2).toFixed(slab.rate % 2 === 0 ? 0 : 1)}%
                  </div>
                  <div className="ligent-doc-totals-val">{formatMoney(slab.cgstAmount)}</div>
                </div>
                <div className="ligent-doc-totals-row">
                  <div className="ligent-doc-totals-words" />
                  <div className="ligent-doc-totals-label" style={{ fontWeight: 600 }}>
                    S-Gst {(slab.rate / 2).toFixed(slab.rate % 2 === 0 ? 0 : 1)}%
                  </div>
                  <div className="ligent-doc-totals-val">{formatMoney(slab.sgstAmount)}</div>
                </div>
              </React.Fragment>
            ) : (
              <div key={slab.rate} className="ligent-doc-totals-row">
                <div className="ligent-doc-totals-words" />
                <div className="ligent-doc-totals-label" style={{ fontWeight: 600 }}>
                  I-Gst {slab.rate}%
                </div>
                <div className="ligent-doc-totals-val">{formatMoney(slab.igstAmount)}</div>
              </div>
            )
          )}

          <div className="ligent-doc-totals-row ligent-doc-grand-row">
            <div className="ligent-doc-totals-words">
              <span>
                <strong>Amount In Words Rs.:</strong> {amountWords}
              </span>
            </div>
            <div className="ligent-doc-totals-label">Grand Total</div>
            <div className="ligent-doc-totals-val">{formatMoney(taxSummary.grandTotal)}</div>
          </div>
        </div>

        {/* Terms and Conditions Section */}
        <div className="ligent-doc-section-block" style={{ minHeight: '58px' }}>
          <div
            style={{
              background: '#f3ece7',
              border: '1px solid #d6c3b8',
              padding: '3px 8px',
              display: 'inline-block',
              fontSize: '9.8px',
              fontWeight: 800,
              color: '#5e2004',
              marginBottom: '6px'
            }}
          >
            TERMS AND CONDITIONS :
          </div>
          {hasCustomTermsList ? (
            <table className="ligent-doc-terms-table" style={{ marginTop: '2px' }}>
              <tbody>
                {quotation.termsList!.map((t, i) => (
                  <tr key={i}>
                    <td style={{ width: '36px', textAlign: 'center' }}>{i + 1}</td>
                    <td style={{ width: '160px', fontWeight: 700 }}>{t.term}</td>
                    <td>{t.condition}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div style={{ fontSize: '9.8px', color: '#2c1003', lineHeight: 1.45 }}>
              {quotation.termsAndConditions && (
                <div style={{ marginBottom: termsSummaryLines.length > 0 ? '4px' : 0, whiteSpace: 'pre-line' }}>
                  {quotation.termsAndConditions}
                </div>
              )}
              {termsSummaryLines.map((row, idx) => (
                <div key={idx}>
                  <strong>{row.label} :</strong> {row.value}
                </div>
              ))}
              {quotation.exclusions && (
                <div>
                  <strong>Exclusions :</strong> {quotation.exclusions}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer: Bank Details + Signatory */}
        <div className="ligent-doc-footer-grid-2">
          <div className="ligent-doc-footer-cell">
            <LigentBankDetailsBlock settings={settings} />
          </div>
          <div className="ligent-doc-footer-cell ligent-doc-sign-box" style={{ borderLeft: 'none' }}>
            <div>
              <div style={{ fontStyle: 'italic', fontWeight: 700, fontSize: '9.8px', color: '#5c3a28', marginBottom: '6px' }}>
                We Thank you for your enquiry.
              </div>
              <div style={{ fontWeight: 800, color: '#5e2004', fontSize: '10.8px' }}>
                For {settings.companyName || 'LIGENT MACHINES Pvt. Ltd.'}
              </div>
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
