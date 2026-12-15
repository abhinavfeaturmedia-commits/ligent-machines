// Non-Technical Guided Demo Tour Modal
// Teaches non-technical users the core industrial workflows in plain language

import React, { useState, useEffect } from 'react';
import { X, ArrowRight, ArrowLeft, CheckCircle2, ShieldCheck, ShoppingCart, Sparkles } from 'lucide-react';
import confetti from 'canvas-confetti';
import { industrialStore } from '../services/store';
import { canAccessTab } from '../services/rbac';
import { NavigationTab } from '../types';
import { NativeModalDialog } from './project-detail/NativeModalDialog';
import { OptimizedPicture } from './ui/OptimizedPicture';

interface DemoTourModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateToTab: (tab: any) => void;
}

export const DemoTourModal: React.FC<DemoTourModalProps> = ({
  isOpen,
  onClose,
  onNavigateToTab
}) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [currentRole, setCurrentRole] = useState(industrialStore.getCurrentRole());

  useEffect(() => {
    if (!isOpen) return;
    setCurrentStep(0);
    setCurrentRole(industrialStore.getCurrentRole());
    const unsub = industrialStore.subscribe(() => setCurrentRole(industrialStore.getCurrentRole()));
    return () => {
      unsub();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const rawSteps = [
    {
      title: 'Welcome to Ligent Machines Operating System',
      icon: Sparkles,
      iconColor: '#22c55e',
      summary: 'This system is built so that anyone in our factories, fabrication yards, or project sites can work smoothly without getting lost in complex ERP software.',
      points: [
        'Everything is connected: when a customer accepts a quotation, you can kick off a project in 1 click.',
        'No confusing accounting words: plain English forms guide you at each step.',
        'Role-specific views: whether you are a storekeeper or a director, you only see what matters to you.'
      ],
      actionText: 'Next Tour Step',
      targetTab: 'dashboard' as NavigationTab
    },
    {
      title: 'Smart Quotations & Margin Protection',
      icon: ShieldCheck,
      iconColor: '#5e2004',
      summary: 'Making a quote is as easy as filling an invoice, but with a built-in safety net.',
      points: [
        'As you add labor hours, steel plates, or bearings, the system calculates your Profit Margin automatically.',
        'If a salesperson offers too big of a discount (gross margin drops below 20%), the system gently routes it to the Director for approval.',
        'Every version sent to the client is permanently saved as Rev 1, Rev 2—no accidental overwrites.'
      ],
      actionText: 'Next Tour Step',
      targetTab: 'commercial' as NavigationTab
    },
    {
      title: 'Smart Stock Check Before Purchasing',
      icon: ShoppingCart,
      iconColor: '#22c55e',
      summary: 'Preventing unnecessary purchases by checking warehouse shelves first.',
      points: [
        'Before an engineer orders a ₹25,000 part from a vendor, the system checks Peenya Yard and Bangalore Central.',
        'If 4 units are already in Shelf B-3, a friendly green prompt offers: "Reserve existing stock in 1 click!".',
        'Saves money and frees up factory storage.'
      ],
      actionText: 'Next Tour Step',
      targetTab: 'inventory' as NavigationTab
    },
    {
      title: 'The Automatic Budget Overrun Lock',
      icon: ShieldCheck,
      iconColor: '#dc2626',
      summary: 'Never discover a cost overrun after the money has already been spent.',
      points: [
        'Every project has an approved budget (e.g. ₹38,00,000 for Turbine Casing).',
        'When a new purchase order pushes total spending past 100%, the system automatically freezes the PO.',
        'It cannot be sent to the supplier until the Managing Director signs off an authorized variance override.'
      ],
      actionText: 'Next Tour Step',
      targetTab: 'procurement' as NavigationTab
    },
    {
      title: 'Real-Time Operations & Audit Traceability',
      icon: CheckCircle2,
      iconColor: '#16a34a',
      summary: 'Total visibility tailored to your team role.',
      points: [
        'Every team member sees dashboards, approvals, and action items specific to their responsibilities.',
        'Every material issue, reservation, and status update is logged with user name and timestamp.',
        'You are now ready to explore!'
      ],
      actionText: 'Start Working',
      targetTab: 'dashboard' as NavigationTab
    }
  ];

  const allowedRaw = rawSteps.filter((s, idx) => idx === 0 || idx === rawSteps.length - 1 || canAccessTab(currentRole, s.targetTab));
  const steps = allowedRaw.map((s, idx) => ({
    ...s,
    badge: `Step ${idx + 1} of ${allowedRaw.length}: ${idx === 0 ? 'The Big Picture' : idx === allowedRaw.length - 1 ? 'Ready to Work' : s.title.split(' ')[0]}`,
    actionText: idx === allowedRaw.length - 1 ? 'Start Working' : `Next (${idx + 2}/${allowedRaw.length})`,
  }));

  const safeIdx = Math.min(currentStep, steps.length - 1);
  const step = steps[safeIdx];
  const StepIcon = step.icon;

  const handleNext = () => {
    if (safeIdx < steps.length - 1) {
      const next = safeIdx + 1;
      setCurrentStep(next);
      onNavigateToTab(steps[next].targetTab);
    } else {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#fd6702', '#ee1b04', '#fda204', '#5e2004', '#ffffff']
      });
      onClose();
    }
  };

  const handlePrev = () => {
    if (safeIdx > 0) {
      const prev = safeIdx - 1;
      setCurrentStep(prev);
      onNavigateToTab(steps[prev].targetTab);
    }
  };

  return (
    <NativeModalDialog
      open={isOpen}
      onClose={onClose}
      ariaLabelledBy="demo-tour-dialog-title"
      className="modal-card"
      style={{ maxWidth: '600px', padding: 0 }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', maxHeight: '88vh' }}>
        {/* Header */}
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '34px', height: '34px', borderRadius: '8px', background: '#fff3eb', border: '1px solid rgba(253, 103, 2, 0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '4px' }}>
              <OptimizedPicture src="/website_images/ligent-mark.png" alt="" width={24} height={24} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
            </div>
            <div>
              <span className="status-pill completed" style={{ fontSize: '10.5px', marginBottom: '2px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <StepIcon size={11} aria-hidden="true" />
                {step.badge}
              </span>
              <h1 id="demo-tour-dialog-title" style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                {step.title}
              </h1>
            </div>
          </div>
          <button type="button" className="modal-close-btn" aria-label="Close guided tour" onClick={onClose}>×</button>
        </div>

        {/* Content */}
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ fontSize: '13.5px', color: 'var(--text-primary)', lineHeight: 1.5, fontWeight: 500 }}>
            {step.summary}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {step.points.map((pt, i) => (
              <div 
                key={i} 
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '10px',
                  background: 'var(--bg-secondary)',
                  padding: '12px 14px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-subtle)'
                }}
              >
                <div style={{ color: 'var(--color-emerald)', marginTop: '2px' }}>
                  <CheckCircle2 size={16} />
                </div>
                <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  {pt}
                </div>
              </div>
            ))}
          </div>

          {/* Progress dots */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: '6px', marginTop: '6px' }}>
            {steps.map((_, idx) => (
              <span
                key={idx}
                style={{
                  width: idx === safeIdx ? '24px' : '8px',
                  height: '6px',
                  borderRadius: '3px',
                  background: idx === safeIdx ? 'var(--color-emerald)' : 'var(--border-subtle)',
                  transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
                }}
              />
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
          <button 
            className="btn-secondary" 
            onClick={handlePrev}
            disabled={safeIdx === 0}
            style={{ opacity: safeIdx === 0 ? 0.4 : 1 }}
          >
            <ArrowLeft size={15} />
            <span>Previous</span>
          </button>

          <button type="button" className="btn-primary" onClick={handleNext}>
            <span>{step.actionText}</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </NativeModalDialog>
  );
};
