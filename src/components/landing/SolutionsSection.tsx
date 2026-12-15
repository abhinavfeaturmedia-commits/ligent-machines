import React, { useState, useMemo } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { OptimizedPicture } from '../ui/OptimizedPicture';
import type { LandingLightboxItem } from './LandingModals';

export interface EngineeringServiceItem {
  id: string;
  category: 'civil' | 'cnc' | 'fab' | 'rigging';
  title: string;
  subtitle: string;
  desc: string;
  img: string;
  specs: string[];
}

interface SolutionsSectionProps {
  services: EngineeringServiceItem[];
  onOpenRfq: (prefillNote: string) => void;
  onNavigateToLogin: () => void;
  onOpenLightbox: (item: LandingLightboxItem) => void;
  onPrefetchModals: () => void;
  onPrefetchLogin?: () => void;
}

export const SolutionsSection: React.FC<SolutionsSectionProps> = React.memo(({
  services,
  onOpenRfq,
  onNavigateToLogin,
  onOpenLightbox,
  onPrefetchModals,
  onPrefetchLogin,
}) => {
  const [activeServiceCategory, setActiveServiceCategory] = useState<'all' | 'civil' | 'cnc' | 'fab' | 'rigging'>('all');
  const [selectedServiceId, setSelectedServiceId] = useState<string>(services[0]?.id || '');

  const filteredServices = useMemo(
    () => (activeServiceCategory === 'all' ? services : services.filter(s => s.category === activeServiceCategory)),
    [services, activeServiceCategory]
  );

  const highlightedService =
    filteredServices.find(s => s.id === selectedServiceId) ||
    filteredServices[0] ||
    services[0];

  return (
    <section className="lm-solutions-section" id="services">
      <div className="lm-container lm-solutions-grid">
        <div>
          <div className="lm-filter-bar" role="group" aria-label="Filter engineering disciplines">
            {[
              { id: 'all', label: 'All Disciplines (7)' },
              { id: 'civil', label: 'Civil Foundations' },
              { id: 'cnc', label: 'CNC & Machining' },
              { id: 'fab', label: 'SS316 Fabrication' },
              { id: 'rigging', label: 'Rigging & Gearboxes' }
            ].map(cat => (
              <button
                key={cat.id}
                type="button"
                className={`lm-filter-pill ${activeServiceCategory === cat.id ? 'active' : ''}`}
                onClick={() => {
                  const nextCat = cat.id as typeof activeServiceCategory;
                  setActiveServiceCategory(nextCat);
                  const firstMatch = nextCat === 'all'
                    ? services[0]
                    : services.find(s => s.category === nextCat);
                  if (firstMatch) setSelectedServiceId(firstMatch.id);
                }}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <ul className="lm-numbered-list">
            {filteredServices.map((srv, idx) => {
              const isSelected = highlightedService.id === srv.id;
              return (
                <li key={srv.id}>
                  <button
                    type="button"
                    className={`lm-numbered-row-btn ${isSelected ? 'is-selected' : ''}`}
                    onMouseEnter={() => {
                      onPrefetchModals();
                      setSelectedServiceId(srv.id);
                    }}
                    onFocus={() => setSelectedServiceId(srv.id)}
                    onClick={() => {
                      setSelectedServiceId(srv.id);
                      onOpenLightbox({
                        src: srv.img,
                        title: srv.title,
                        desc: `${srv.desc} Specifications: ${srv.specs.join(' • ')}.`
                      });
                    }}
                  >
                    <span className="lm-row-num">{String(idx + 1).padStart(2, '0')}</span>
                    <span className="lm-row-main">
                      <span className="lm-row-title" style={{ display: 'block' }}>{srv.title}</span>
                      <span className="lm-row-sub" style={{ display: 'block' }}>{srv.subtitle}</span>
                    </span>
                    <span className="lm-row-arrow" aria-hidden="true">
                      <ArrowUpRight size={17} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="lm-solutions-right">
          <span className="lm-eyebrow">7 Core Engineering Disciplines</span>
          <h2 className="lm-section-heading">
            Turnkey Solutions For Industry to Solve Any Plant Problem
          </h2>
          <p className="lm-section-body">
            From deep vibration-isolated machine pits to 5-axis Fanuc/Siemens CNC retrofits and ASME Sec VIII SS316 pressure vessels, our in-house civil, mechanical, and metrology teams execute end-to-end without multi-vendor friction.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
            <button
              type="button"
              className="lm-btn-blue"
              onMouseEnter={onPrefetchModals}
              onClick={() => onOpenRfq(`Inquiry for ${highlightedService.title}`)}
            >
              Request Proposal <ArrowUpRight size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="lm-btn-white"
              onMouseEnter={onPrefetchLogin}
              onFocus={onPrefetchLogin}
              onClick={onNavigateToLogin}
            >
              Staff Portal Sign In
            </button>
          </div>

          <div className="lm-active-service-card">
            <div className="lm-active-service-top">
              <OptimizedPicture
                src={highlightedService.img}
                alt={highlightedService.title}
                className="lm-active-service-thumb"
                width={600}
                height={500}
                loading="lazy"
              />
              <div>
                <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--lm-blue-deep)', textTransform: 'uppercase' }}>
                  Selected Capability
                </div>
                <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.05rem', fontWeight: 800, margin: '0.15rem 0' }}>
                  {highlightedService.title}
                </h3>
              </div>
            </div>
            <p className="lm-section-body" style={{ fontSize: '0.84rem' }}>
              {highlightedService.desc}
            </p>
            <div className="lm-spec-chips">
              {highlightedService.specs.map(spec => (
                <span key={spec} className="lm-spec-chip">
                  {spec}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});
SolutionsSection.displayName = 'SolutionsSection';
