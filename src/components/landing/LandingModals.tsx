import React, { useState, useEffect, useRef, useId } from 'react';
import { ArrowRight, X, CheckCircle2 } from 'lucide-react';
import { submitPublicRfq } from '../../services/publicApi';
import { MachineInventoryItem } from '../../types';
import { OptimizedPicture } from '../ui/OptimizedPicture';
import { useModalDialog } from '../../hooks/useModalDialog';

export interface LandingLightboxItem {
  src: string;
  title: string;
  desc: string;
}

interface LandingModalsProps {
  machineCatalog: MachineInventoryItem[];
  isRfqOpen: boolean;
  rfqPrefillNote: string;
  rfqOpenNonce: number;
  onCloseRfq: () => void;
  isVideoModalOpen: boolean;
  selectedMachineForTrial: MachineInventoryItem | null;
  onSelectMachineForTrial: (machine: MachineInventoryItem) => void;
  onCloseVideoModal: () => void;
  onBookTrialRfq: (prefillNote: string) => void;
  lightbox: LandingLightboxItem | null;
  onCloseLightbox: () => void;
  onInquireLightbox: (title: string) => void;
}

export const LandingModals: React.FC<LandingModalsProps> = ({
  machineCatalog,
  isRfqOpen,
  rfqPrefillNote,
  rfqOpenNonce,
  onCloseRfq,
  isVideoModalOpen,
  selectedMachineForTrial,
  onSelectMachineForTrial,
  onCloseVideoModal,
  onBookTrialRfq,
  lightbox,
  onCloseLightbox,
  onInquireLightbox,
}) => {
  const rfqCompanyId = useId();
  const rfqEmailId = useId();
  const rfqPhoneId = useId();
  const rfqNotesId = useId();
  const rfqTitleId = useId();
  const trialsTitleId = useId();
  const lightboxTitleId = useId();
  const rpmSliderId = useId();

  const rfqDialogRef = useRef<HTMLDialogElement>(null);
  const trialsDialogRef = useRef<HTMLDialogElement>(null);
  const lightboxDialogRef = useRef<HTMLDialogElement>(null);

  const [rfqCompany, setRfqCompany] = useState('');
  const [rfqEmail, setRfqEmail] = useState('');
  const [rfqPhone, setRfqPhone] = useState('');
  const [rfqNotes, setRfqNotes] = useState('');
  const [rfqWebsite, setRfqWebsite] = useState('');
  const [rfqError, setRfqError] = useState('');
  const [selectedServices, setSelectedServices] = useState<string[]>([
    'Civil Foundations',
    'CNC Retrofits'
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const [telemetryRpm, setTelemetryRpm] = useState(2400);

  useEffect(() => {
    if (isRfqOpen) {
      setIsSubmitted(false);
      setRfqError('');
      if (rfqPrefillNote.trim()) {
        setRfqNotes(rfqPrefillNote.trim());
      }
    }
  }, [isRfqOpen, rfqPrefillNote, rfqOpenNonce]);

  useModalDialog(rfqDialogRef, isRfqOpen, onCloseRfq);
  useModalDialog(trialsDialogRef, isVideoModalOpen, onCloseVideoModal);
  useModalDialog(lightboxDialogRef, Boolean(lightbox), onCloseLightbox);

  const toggleService = (srv: string) => {
    setSelectedServices(prev =>
      prev.includes(srv) ? prev.filter(s => s !== srv) : [...prev, srv]
    );
  };

  const handleRfqSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setRfqError('');

    if (!rfqCompany.trim() || !rfqEmail.trim()) {
      setRfqError('Please enter your company name and work email address.');
      return;
    }

    setIsSubmitting(true);
    try {
      await submitPublicRfq({
        companyName: rfqCompany.trim(),
        email: rfqEmail.trim(),
        phone: rfqPhone.trim(),
        selectedServices,
        notes: rfqNotes.trim(),
        companyWebsite: rfqWebsite
      });

      void import('canvas-confetti')
        .then(({ default: confetti }) => {
          confetti({
            particleCount: 90,
            spread: 68,
            origin: { y: 0.6 },
            colors: ['#fd6702', '#ee1b04', '#fda204', '#5e2004', '#ffffff']
          });
        })
        .catch(() => {
          // Optional celebration visual
        });

      setIsSubmitting(false);
      setIsSubmitted(true);
    } catch (err: any) {
      setRfqError(
        err?.message || 'Unable to submit your proposal request right now. Please try again or call +91 97638 18003.'
      );
      setIsSubmitting(false);
    }
  };

  return (
    <>
      {/* NATIVE <dialog> FAST-TRACK RFQ MODAL */}
      <dialog
        ref={rfqDialogRef}
        className="lm-modal-dialog"
        aria-labelledby={rfqTitleId}
        {...({ closedby: 'any' } as any)}
      >
        <div className="lm-modal-body">
          <button
            type="button"
            className="lm-modal-close"
            aria-label="Close quote form"
            onClick={onCloseRfq}
          >
            <X size={18} aria-hidden="true" />
          </button>

          {isSubmitted ? (
            <div style={{ textAlign: 'center', padding: '1.5rem 0.5rem' }}>
              <div style={{ width: 60, height: 60, borderRadius: '50%', background: 'var(--lm-surface-sky)', color: 'var(--lm-blue-deep)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
                <CheckCircle2 size={34} aria-hidden="true" />
              </div>
              <h1 id={rfqTitleId} style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.5rem', fontWeight: 800, marginBottom: '0.6rem' }}>
                Proposal Request Submitted!
              </h1>
              <p className="lm-section-body" style={{ marginBottom: '1.5rem' }}>
                Thank you, <strong>{rfqCompany}</strong>. Your scope has been ingested into our commercial ERP queue. Our lead engineer will respond within 4 business hours.
              </p>
              <button type="button" className="lm-btn-blue" onClick={onCloseRfq}>
                Back To Home
              </button>
            </div>
          ) : (
            <form onSubmit={handleRfqSubmit}>
              <div
                aria-hidden="true"
                style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, overflow: 'hidden', opacity: 0, pointerEvents: 'none' }}
              >
                <label htmlFor="rfq-company-website">Website</label>
                <input
                  id="rfq-company-website"
                  name="companyWebsite"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={rfqWebsite}
                  onChange={e => setRfqWebsite(e.target.value)}
                />
              </div>
              {rfqError && (
                <div
                  role="alert"
                  aria-live="polite"
                  style={{
                    background: '#fef2f2',
                    border: '1px solid rgba(220, 38, 38, 0.28)',
                    color: '#991b1b',
                    borderRadius: '10px',
                    padding: '0.65rem 0.85rem',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    marginBottom: '0.9rem'
                  }}
                >
                  {rfqError}
                </div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.65rem' }}>
                <OptimizedPicture src="/website_images/ligent-mark.png" alt="" width={24} height={24} style={{ width: 24, height: 24, objectFit: 'contain' }} />
                <span className="lm-eyebrow">Fast-Track Industrial Intake</span>
              </div>
              <h1 id={rfqTitleId} style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.55rem', fontWeight: 800, margin: '0 0 0.45rem' }}>
                Request A Fast-Track Proposal
              </h1>
              <p className="lm-section-body" style={{ fontSize: '0.85rem', marginBottom: '1.15rem' }}>
                Select your required disciplines and contact details. We prepare preliminary feasibility within 24 hours.
              </p>

              <div style={{ marginBottom: '1rem' }}>
                <div className="lm-field-label">Select Capabilities:</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                  {['Civil Foundations', 'CNC Retrofits', 'SS316 Fabrication', 'Plant Shifting'].map(srv => {
                    const isSelected = selectedServices.includes(srv);
                    return (
                      <button
                        type="button"
                        key={srv}
                        aria-pressed={isSelected}
                        className={`lm-filter-pill ${isSelected ? 'active' : ''}`}
                        onClick={() => toggleService(srv)}
                      >
                        {isSelected ? '✓ ' : ''}{srv}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lm-form-grid" style={{ marginBottom: '0.85rem' }}>
                <div>
                  <label htmlFor={rfqCompanyId} className="lm-field-label">Company Name *</label>
                  <input
                    id={rfqCompanyId}
                    type="text"
                    required
                    autoFocus
                    autoComplete="organization"
                    placeholder="e.g. Bharat Forge / GE"
                    value={rfqCompany}
                    onChange={e => setRfqCompany(e.target.value)}
                    className="lm-field-input"
                  />
                </div>
                <div>
                  <label htmlFor={rfqEmailId} className="lm-field-label">Work Email *</label>
                  <input
                    id={rfqEmailId}
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="procurement@company.com"
                    value={rfqEmail}
                    onChange={e => setRfqEmail(e.target.value)}
                    className="lm-field-input"
                  />
                </div>
              </div>

              <div style={{ marginBottom: '0.85rem' }}>
                <label htmlFor={rfqPhoneId} className="lm-field-label">Phone Number</label>
                <input
                  id={rfqPhoneId}
                  type="tel"
                  autoComplete="tel"
                  placeholder="+91 98000 00000"
                  value={rfqPhone}
                  onChange={e => setRfqPhone(e.target.value)}
                  className="lm-field-input"
                />
              </div>

              <div style={{ marginBottom: '1.25rem' }}>
                <label htmlFor={rfqNotesId} className="lm-field-label">Project Notes &amp; Equipment Specifications</label>
                <textarea
                  id={rfqNotesId}
                  rows={3}
                  placeholder="Machine model, tonnage, pit depth, or target completion date..."
                  value={rfqNotes}
                  onChange={e => setRfqNotes(e.target.value)}
                  className="lm-field-input"
                  style={{ resize: 'vertical' }}
                />
              </div>

              <button type="submit" disabled={isSubmitting} className="lm-btn-blue" style={{ width: '100%' }}>
                {isSubmitting ? 'Transmitting Request...' : 'Submit Request For Quotation'}
              </button>
            </form>
          )}
        </div>
      </dialog>

      {/* NATIVE <dialog> MACHINE TRIALS & SPINDLE TELEMETRY LAB */}
      <dialog
        ref={trialsDialogRef}
        className="lm-modal-dialog lm-modal-wide"
        aria-labelledby={trialsTitleId}
        {...({ closedby: 'any' } as any)}
      >
        <div className="lm-modal-body">
          <button
            type="button"
            className="lm-modal-close"
            aria-label="Close telemetry lab"
            onClick={onCloseVideoModal}
          >
            <X size={18} aria-hidden="true" />
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.55rem' }}>
            <OptimizedPicture src="/website_images/ligent-mark.png" alt="" width={24} height={24} style={{ width: 24, height: 24, objectFit: 'contain' }} />
            <span className="lm-eyebrow">Metrology &amp; Trial Lab</span>
          </div>
          <h1 id={trialsTitleId} style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.35rem', fontWeight: 800, margin: '0 0 0.35rem', paddingRight: '2.5rem' }}>
            Ligent Machine Inspection Lab: Spindle &amp; Geometry Telemetry
          </h1>
          <p className="lm-section-body" style={{ fontSize: '0.85rem', marginBottom: '1rem' }}>
            Simulated dynamic laser runout, bearing thermal feedback, and Renishaw ballbar polar test for certified rebuilt machinery.
          </p>

          <div style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: '0.5rem', marginBottom: '1rem' }}>
            {machineCatalog.map(m => {
              const isSelected = (selectedMachineForTrial?.id || machineCatalog[0]?.id) === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  className={`lm-filter-pill ${isSelected ? 'active' : ''}`}
                  style={{ whiteSpace: 'nowrap' }}
                  onClick={() => onSelectMachineForTrial(m)}
                >
                  {m.name}
                </button>
              );
            })}
          </div>

          <div className="lm-form-grid" style={{ marginBottom: '1rem', alignItems: 'stretch' }}>
            <div style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', border: '1px solid var(--lm-border)', minHeight: 220 }}>
              <OptimizedPicture
                src={selectedMachineForTrial?.image || '/website_images/HBM-3.1-960x647-1-600x500.jpeg'}
                alt={selectedMachineForTrial?.name || 'Certified CNC Machine'}
                width={600}
                height={500}
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
              <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(36,13,3,0.18) 0%, rgba(36,13,3,0.90) 100%)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '0.9rem', color: '#ffffff' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', fontWeight: 700 }}>
                  <span style={{ background: 'rgba(194, 65, 12, 0.94)', padding: '0.25rem 0.65rem', borderRadius: 9999 }}>
                    SPINDLE ACTIVE: {telemetryRpm} RPM
                  </span>
                  <span>Bay #2 • Pune</span>
                </div>
                <div>
                  <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '0.95rem' }}>
                    {selectedMachineForTrial?.name || 'HBM-3.1 4-Axis CNC Horizontal Boring Machine'}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: '#fed7aa', fontWeight: 600 }}>
                    {selectedMachineForTrial?.controller || 'Fanuc 0i-MF Plus'} • Optical Scales
                  </div>
                </div>
              </div>
            </div>

            <div style={{ background: 'var(--lm-surface)', borderRadius: 16, border: '1px solid var(--lm-border)', padding: '1rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--lm-ink-soft)', textTransform: 'uppercase' }}>
                  Renishaw Ballbar Plot
                </span>
                <span style={{ fontSize: '0.68rem', background: 'var(--lm-surface-sky)', color: 'var(--lm-blue-deep)', padding: '0.2rem 0.55rem', borderRadius: 9999, fontWeight: 800 }}>
                  ISO 230-4 PASSED
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'center', margin: '0.4rem 0' }}>
                <svg width="140" height="140" viewBox="0 0 150 150" role="img" aria-label="Renishaw ballbar circularity polar plot">
                  <circle cx="75" cy="75" r="65" fill="none" stroke="rgba(94,32,4,0.12)" strokeDasharray="3 3" />
                  <circle cx="75" cy="75" r="45" fill="none" stroke="rgba(94,32,4,0.2)" />
                  <circle cx="75" cy="75" r="25" fill="none" stroke="rgba(94,32,4,0.12)" strokeDasharray="3 3" />
                  <line x1="75" y1="5" x2="75" y2="145" stroke="rgba(94,32,4,0.12)" />
                  <line x1="5" y1="75" x2="145" y2="75" stroke="rgba(94,32,4,0.12)" />
                  <circle
                    cx="75"
                    cy="75"
                    r={45 + Math.sin(telemetryRpm / 200) * 1.5}
                    fill="rgba(253, 103, 2, 0.14)"
                    stroke="#fd6702"
                    strokeWidth="2.5"
                  />
                  <text x="75" y="79" textAnchor="middle" fill="#5e2004" fontSize="11" fontWeight="800">
                    {(0.005 + (telemetryRpm / 6000) * 0.003).toFixed(4)} mm
                  </text>
                </svg>
              </div>

              <div style={{ fontSize: '0.75rem', color: 'var(--lm-muted)', textAlign: 'center' }}>
                Circularity Error: <strong style={{ color: 'var(--lm-blue-deep)' }}>{(0.005 + (telemetryRpm / 6000) * 0.003).toFixed(4)} mm</strong> (&lt; 0.015 mm)
              </div>
            </div>
          </div>

          <div style={{ background: 'var(--lm-surface)', padding: '0.9rem 1.1rem', borderRadius: 14, border: '1px solid var(--lm-border)', marginBottom: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
              <label htmlFor={rpmSliderId} style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--lm-ink-soft)' }}>
                Test Spindle Speed Controller:
              </label>
              <span style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.1rem', fontWeight: 800, fontVariantNumeric: 'tabular-nums', color: 'var(--lm-blue-deep)' }}>
                {telemetryRpm.toLocaleString()} RPM
              </span>
            </div>
            <input
              id={rpmSliderId}
              type="range"
              min="300"
              max="6000"
              step="100"
              value={telemetryRpm}
              onChange={e => setTelemetryRpm(Number(e.target.value))}
              style={{ width: '100%', accentColor: '#c2410c', cursor: 'pointer' }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem', marginBottom: '1.25rem' }}>
            <div className="lm-kpi-float" style={{ padding: '0.75rem 0.9rem' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--lm-muted)' }}>Spindle Runout (TIR)</div>
              <div style={{ fontSize: '1.05rem', fontWeight: 800, fontVariantNumeric: 'tabular-nums', color: 'var(--lm-blue-deep)' }}>
                {(0.0022 + (telemetryRpm / 6000) * 0.0035).toFixed(4)} mm
              </div>
            </div>
            <div className="lm-kpi-float" style={{ padding: '0.75rem 0.9rem' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--lm-muted)' }}>Front Bearing Temp</div>
              <div style={{ fontSize: '1.05rem', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                {(24.5 + (telemetryRpm / 6000) * 16.2).toFixed(1)} °C
              </div>
            </div>
            <div className="lm-kpi-float" style={{ padding: '0.75rem 0.9rem' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--lm-muted)' }}>Vibration RMS</div>
              <div style={{ fontSize: '1.05rem', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                {(0.38 + (telemetryRpm / 6000) * 0.72).toFixed(2)} mm/s
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', flexWrap: 'wrap' }}>
            <button type="button" className="lm-btn-white" onClick={onCloseVideoModal}>
              Close Simulator
            </button>
            <button
              type="button"
              className="lm-btn-blue"
              onClick={() => {
                const mTitle = selectedMachineForTrial?.name || 'HBM-3.1 4-Axis CNC Horizontal Boring Machine';
                onCloseVideoModal();
                onBookTrialRfq(
                  `[Machinery Trial Inspection Request] Schedule in-person spindle trial at Pune Bay #2 for ${mTitle} at ${telemetryRpm} RPM.`
                );
              }}
            >
              Schedule Physical Bay Inspection <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      </dialog>

      {/* NATIVE <dialog> ENGINEERING ASSET LIGHTBOX */}
      <dialog
        ref={lightboxDialogRef}
        className="lm-modal-dialog lm-modal-wide"
        aria-labelledby={lightboxTitleId}
        {...({ closedby: 'any' } as any)}
      >
        {lightbox && (
          <div>
            <button
              type="button"
              className="lm-modal-close"
              aria-label="Close inspection preview"
              autoFocus
              onClick={onCloseLightbox}
            >
              <X size={18} aria-hidden="true" />
            </button>
            <OptimizedPicture
              src={lightbox.src}
              alt={lightbox.title}
              style={{ width: '100%', maxHeight: '52dvh', objectFit: 'cover', display: 'block' }}
            />
            <div className="lm-modal-body">
              <span className="lm-eyebrow" style={{ marginBottom: '0.55rem' }}>
                Engineering Asset Inspection
              </span>
              <h1 id={lightboxTitleId} style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.4rem', fontWeight: 800, margin: '0 0 0.5rem' }}>
                {lightbox.title}
              </h1>
              <p className="lm-section-body" style={{ marginBottom: '1.25rem' }}>
                {lightbox.desc}
              </p>
              <button
                type="button"
                className="lm-btn-blue"
                onClick={() => {
                  const title = lightbox.title;
                  onCloseLightbox();
                  onInquireLightbox(title);
                }}
              >
                Inquire For This Scope <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
};
