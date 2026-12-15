import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { ArrowRight, CheckCircle2, ChevronLeft, ChevronRight, Gauge } from 'lucide-react';
import { MachineInventoryItem } from '../../types';
import { OptimizedPicture } from '../ui/OptimizedPicture';

interface MachineryCatalogSectionProps {
  machineCatalog: MachineInventoryItem[];
  onOpenTelemetry: (machine?: MachineInventoryItem) => void;
  onPrefetchModals: () => void;
}

export const MachineryCatalogSection: React.FC<MachineryCatalogSectionProps> = React.memo(({
  machineCatalog,
  onOpenTelemetry,
  onPrefetchModals,
}) => {
  const [activeCatalogCategory, setActiveCatalogCategory] = useState<'all' | 'boring' | 'vmc' | 'hobber' | 'lathe'>('all');
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [statusAnnouncement, setStatusAnnouncement] = useState('');
  const catalogTrackRef = useRef<HTMLDivElement>(null);
  const lastSettledIndexRef = useRef(0);
  const userInitiatedScrollRef = useRef(false);

  const filteredCatalog = useMemo(() => (
    activeCatalogCategory === 'all'
      ? machineCatalog
      : machineCatalog.filter(m => {
          const cat = m.category.toLowerCase();
          if (activeCatalogCategory === 'boring') return cat.includes('boring');
          if (activeCatalogCategory === 'vmc') return cat.includes('vmc') || cat.includes('axis');
          if (activeCatalogCategory === 'hobber') return cat.includes('hob') || cat.includes('gear');
          if (activeCatalogCategory === 'lathe') return cat.includes('lathe');
          return true;
        })
  ), [machineCatalog, activeCatalogCategory]);

  const getNearestSlideIndex = useCallback(() => {
    const track = catalogTrackRef.current;
    if (!track || track.children.length === 0) return 0;
    const trackOffsetLeft = track.offsetLeft;
    const currentLeft = track.scrollLeft;
    const slides = track.children;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let idx = 0; idx < slides.length; idx++) {
      const slide = slides[idx] as HTMLElement;
      const dist = Math.abs(slide.offsetLeft - trackOffsetLeft - currentLeft);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    }
    return bestIdx;
  }, []);

  const scrollToCatalogSlide = useCallback((targetIndex: number) => {
    const track = catalogTrackRef.current;
    if (!track || track.children.length === 0) return;
    const count = track.children.length;
    const clamped = ((targetIndex % count) + count) % count;
    const slide = track.children[clamped] as HTMLElement;
    userInitiatedScrollRef.current = true;
    setActiveSlideIndex(clamped);
    track.scrollTo({ left: slide.offsetLeft - track.offsetLeft });
  }, []);

  useEffect(() => {
    const track = catalogTrackRef.current;
    if (!track) return;

    let rafId = 0;
    let settleTimer: number | undefined;
    const supportsScrollEnd = 'onscrollend' in window;

    const handleSettled = () => {
      const idx = getNearestSlideIndex();
      setActiveSlideIndex(idx);
      if (userInitiatedScrollRef.current && idx !== lastSettledIndexRef.current) {
        lastSettledIndexRef.current = idx;
        setStatusAnnouncement(`Machine ${idx + 1} of ${filteredCatalog.length}`);
      }
      userInitiatedScrollRef.current = false;
    };

    const handleScroll = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          const nearest = getNearestSlideIndex();
          setActiveSlideIndex(prev => (prev === nearest ? prev : nearest));
        });
      }
      if (!supportsScrollEnd) {
        window.clearTimeout(settleTimer);
        settleTimer = window.setTimeout(handleSettled, 140);
      }
    };

    const onPointerOrKeyInteract = () => {
      userInitiatedScrollRef.current = true;
    };

    track.addEventListener('scroll', handleScroll, { passive: true });
    track.addEventListener('pointerdown', onPointerOrKeyInteract, { passive: true });
    track.addEventListener('keydown', onPointerOrKeyInteract);
    if (supportsScrollEnd) {
      track.addEventListener('scrollend', handleSettled);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer);
      track.removeEventListener('scroll', handleScroll);
      track.removeEventListener('pointerdown', onPointerOrKeyInteract);
      track.removeEventListener('keydown', onPointerOrKeyInteract);
      if (supportsScrollEnd) {
        track.removeEventListener('scrollend', handleSettled);
      }
    };
  }, [filteredCatalog.length, getNearestSlideIndex]);

  const handleCatalogCategoryChange = (cat: 'all' | 'boring' | 'vmc' | 'hobber' | 'lathe') => {
    setActiveCatalogCategory(cat);
    setActiveSlideIndex(0);
    lastSettledIndexRef.current = 0;
    if (catalogTrackRef.current) {
      catalogTrackRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
  };

  return (
    <section
      className="lm-catalog-section"
      id="machinery-catalog"
      aria-roledescription="carousel"
      aria-label="Certified Rebuilt Machinery Inventory"
    >
      <div className="lm-container">
        <div className="lm-catalog-head">
          <div>
            <span className="lm-eyebrow" style={{ marginBottom: '0.6rem' }}>
              Machine Repair &amp; Selling Vertical
            </span>
            <h2 className="lm-section-heading">
              Certified Pre-Owned &amp; Rebuilt Machinery
            </h2>
            <p className="lm-section-body" style={{ marginTop: '0.45rem', maxWidth: '640px' }}>
              Fully rebuilt by Ligent master machinists with new ballscrews, Turcite-B slideways, modern Fanuc/Siemens CNCs, and verified Renishaw laser reports.
            </p>

            <div className="lm-filter-bar" style={{ marginTop: '1rem', marginBottom: 0 }}>
              {[
                { id: 'all', label: `All Machinery (${machineCatalog.length})` },
                { id: 'boring', label: 'Boring Machines' },
                { id: 'vmc', label: 'VMC & 5-Axis' },
                { id: 'hobber', label: 'Gear Hobbers' },
                { id: 'lathe', label: 'Heavy Duty Lathes' }
              ].map(cat => (
                <button
                  key={cat.id}
                  type="button"
                  className={`lm-filter-pill ${activeCatalogCategory === cat.id ? 'active' : ''}`}
                  onClick={() => handleCatalogCategoryChange(cat.id as typeof activeCatalogCategory)}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="lm-btn-blue"
            onMouseEnter={onPrefetchModals}
            onClick={() => onOpenTelemetry()}
          >
            <Gauge size={16} aria-hidden="true" /> Spindle Telemetry Lab
          </button>
        </div>

        <div className="lm-carousel-controls">
          <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--lm-muted)', fontVariantNumeric: 'tabular-nums' }}>
            Showing <strong style={{ color: 'var(--lm-blue-deep)' }}>{String(activeSlideIndex + 1).padStart(2, '0')}</strong> / {String(filteredCatalog.length).padStart(2, '0')} certified machines
          </div>

          <div className="lm-carousel-arrows">
            <button
              type="button"
              className="lm-circle-arrow"
              aria-label="Previous machine slide"
              onClick={() => scrollToCatalogSlide(activeSlideIndex - 1)}
            >
              <ChevronLeft size={19} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="lm-circle-arrow"
              aria-label="Next machine slide"
              onClick={() => scrollToCatalogSlide(activeSlideIndex + 1)}
            >
              <ChevronRight size={19} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          ref={catalogTrackRef}
          className="lm-snap-track"
          tabIndex={0}
          role="group"
          aria-label="Certified machinery slides"
        >
          {filteredCatalog.map((machine, idx) => (
            <div
              key={machine.id}
              className="lm-snap-slide"
              role="group"
              aria-roledescription="slide"
              aria-label={`${idx + 1} of ${filteredCatalog.length}`}
            >
              <article className="lm-machine-card">
                <div className="lm-machine-media">
                  <OptimizedPicture
                    src={machine.image || '/website_images/HBM-3.1-960x647-1-600x500.jpeg'}
                    alt={machine.name}
                    width={600}
                    height={500}
                    loading="lazy"
                    fetchPriority={idx > 0 ? 'low' : undefined}
                  />
                  <span className="lm-machine-accuracy">
                    <CheckCircle2 size={12} aria-hidden="true" />
                    {machine.laserAccuracy}
                  </span>
                </div>

                <div className="lm-machine-body">
                  <div>
                    <h3 className="lm-machine-title">{machine.name}</h3>
                    <div className="lm-machine-meta">
                      {machine.origin} • Mfg {machine.year} • {machine.condition}
                    </div>
                  </div>

                  <div className="lm-machine-specs">
                    <div>
                      <span className="lm-spec-k">Spindle</span>
                      <span className="lm-spec-v">{machine.spindleDia || 'ISO 50 Taper'}</span>
                    </div>
                    <div>
                      <span className="lm-spec-k">Travel / Table</span>
                      <span className="lm-spec-v">{machine.travels || machine.tableSize || 'Standard'}</span>
                    </div>
                    <div>
                      <span className="lm-spec-k">Controller</span>
                      <span className="lm-spec-v">{machine.controller}</span>
                    </div>
                    <div>
                      <span className="lm-spec-k">Inspection</span>
                      <span className="lm-spec-v">Laser Calibrated</span>
                    </div>
                  </div>

                  <div className="lm-machine-foot">
                    <div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--lm-subtle)' }}>Asking Price</div>
                      <div className="lm-machine-price">₹{machine.priceLakhs} Lakh</div>
                    </div>
                    <button
                      type="button"
                      className="lm-btn-blue"
                      style={{ minBlockSize: '38px', padding: '0.45rem 1rem', fontSize: '0.8rem' }}
                      onMouseEnter={onPrefetchModals}
                      onClick={() => onOpenTelemetry(machine)}
                    >
                      Inspect &amp; Book Trial <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            </div>
          ))}
        </div>

        <p className="lm-visually-hidden" role="status" aria-live="polite">
          {statusAnnouncement}
        </p>

        <nav className="lm-markers-nav" aria-label="Choose a machine slide">
          {filteredCatalog.map((machine, idx) => (
            <button
              key={machine.id}
              type="button"
              className="lm-marker-dot"
              aria-label={`Go to machine ${idx + 1}: ${machine.name}`}
              aria-current={activeSlideIndex === idx ? 'true' : undefined}
              onClick={() => scrollToCatalogSlide(idx)}
            />
          ))}
        </nav>
      </div>
    </section>
  );
});
MachineryCatalogSection.displayName = 'MachineryCatalogSection';
