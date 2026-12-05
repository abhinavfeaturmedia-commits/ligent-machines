// Non-Technical Guided Demo Tour Modal
// Teaches non-technical users the core industrial workflows in plain language

import React, { useState, useEffect } from 'react';
import { X, ArrowRight, ArrowLeft, CheckCircle2, ShieldCheck, ShoppingCart, Sparkles } from 'lucide-react';
import confetti from 'canvas-confetti';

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

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const steps = [
    {
      title: 'Welcome to Ligent Machines Operating System',
      badge: 'Step 1 of 5: The Big Picture',
      icon: Sparkles,
      iconColor: '#22c55e',
      summary: 'This system is built so that anyone in our factories, fabrication yards, or project sites can work smoothly without getting lost in complex ERP software.',
      points: [
        'Everything is connected: when a customer accepts a quotation, you can kick off a project in 1 click.',
        'No confusing accounting words: plain English forms guide you at each step.',
        'Role-specific views: whether you are a storekeeper or a director, you only see what matters to you.'
      ],
      actionText: 'Next: How Quotations Work',
      targetTab: 'dashboard'
    },
    {
      title: 'Smart Quotations & Margin Protection',
      badge: 'Step 2 of 5: Leads & Quotations',
      icon: ShieldCheck,
      iconColor: '#5e2004',
      summary: 'Making a quote is as easy as filling an invoice, but with a built-in safety net.',
      points: [
        'As you add labor hours, steel plates, or bearings, the system calculates your Profit Margin automatically.',
        'If a salesperson offers too big of a discount (gross margin drops below 20%), the system gently routes it to the Director for approval.',
        'Every version sent to the client is permanently saved as Rev 1, Rev 2—no accidental overwrites.'
      ],
      actionText: 'Next: Smart Stock Check',
      targetTab: 'commercial'
    },
    {
      title: 'Smart Stock Check Before Purchasing',
      badge: 'Step 3 of 5: Inventory & Stores',
      icon: ShoppingCart,
      iconColor: '#22c55e',
      summary: 'Preventing unnecessary purchases by checking warehouse shelves first.',
      points: [
        'Before an engineer orders a ₹25,000 part from a vendor, the system checks Peenya Yard and Bangalore Central.',
        'If 4 units are already in Shelf B-3, a friendly green prompt offers: "Reserve existing stock in 1 click!".',
        'Saves money and frees up factory storage.'
      ],
      actionText: 'Next: Budget Overrun Safeguard',
      targetTab: 'inventory'
    },
    {
      title: 'The Automatic Budget Overrun Lock',
      badge: 'Step 4 of 5: Cost Safeguard',
      icon: ShieldCheck,
      iconColor: '#dc2626',
      summary: 'Never discover a cost overrun after the money has already been spent.',
      points: [
        'Every project has an approved budget (e.g. ₹38,00,000 for Turbine Casing).',
        'When a new purchase order pushes total spending past 100%, the system automatically freezes the PO.',
        'It cannot be sent to the supplier until Director Ramesh signs off an authorized variance override.'
      ],
      actionText: 'Next: Director Briefing',
      targetTab: 'procurement'
    },
    {
      title: 'Real-Time Director Briefing & Audit Ledgers',
      badge: 'Step 5 of 5: Complete Traceability',
      icon: CheckCircle2,
      iconColor: '#16a34a',
      summary: 'Total visibility without micromanagement.',
      points: [
        'Morning & Evening Briefings give executives an instant pulse check: cashflow, high-risk projects, overdue invoices, and required approvals.',
        'Every material issue, reservation, and status update is logged with user name and timestamp.',
        'You are now ready to explore!'
      ],
      actionText: 'Finish Tour & Explore',
      targetTab: 'dashboard'
    }
  ];

  const step = steps[currentStep];
  const StepIcon = step.icon;

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
      onNavigateToTab(steps[currentStep + 1].targetTab);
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
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
      onNavigateToTab(steps[currentStep - 1].targetTab);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: '600px' }} onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '34px', height: '34px', borderRadius: '8px', background: '#fff3eb', border: '1px solid rgba(253, 103, 2, 0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '4px' }}>
              <img src="/website_images/ligent-mark.png" alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
            </div>
            <div>
              <span className="status-pill completed" style={{ fontSize: '10.5px', marginBottom: '2px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <StepIcon size={11} aria-hidden="true" />
                {step.badge}
              </span>
              <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                {step.title}
              </h2>
            </div>
          </div>
          <button className="modal-close-btn" onClick={onClose}>×</button>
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
                  width: idx === currentStep ? '24px' : '8px',
                  height: '6px',
                  borderRadius: '3px',
                  background: idx === currentStep ? 'var(--color-emerald)' : 'var(--border-subtle)',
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
            disabled={currentStep === 0}
            style={{ opacity: currentStep === 0 ? 0.4 : 1 }}
          >
            <ArrowLeft size={15} />
            <span>Previous</span>
          </button>

          <button className="btn-primary" onClick={handleNext}>
            <span>{step.actionText}</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};
