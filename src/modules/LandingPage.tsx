// Ligent Machines — Porcelain White & Flame Orange Industrial Landing Page
// Lightweight public shell: zero ERP store, zero Better Auth, lazy-loaded modals, and AVIF/WebP imagery.

import React, { useState, useEffect, useRef, useCallback, useId, lazy, Suspense } from 'react';
import {
  Phone,
  Mail,
  MapPin,
  ArrowUpRight,
  ArrowRight,
  CheckCircle2,
  Lock,
  X,
  Play,
  Pause,
  ChevronRight,
  Menu,
  Gauge,
  ShieldCheck
} from 'lucide-react';
import '../styles/landing.css';
import { getPublicMachineCatalog } from '../data/machineCatalog';
import { MachineInventoryItem } from '../types';
import { OptimizedPicture } from '../components/ui/OptimizedPicture';
import { useModalDialog } from '../hooks/useModalDialog';
import { SolutionsSection, type EngineeringServiceItem } from '../components/landing/SolutionsSection';
import { MachineryCatalogSection } from '../components/landing/MachineryCatalogSection';
import type { LandingLightboxItem } from '../components/landing/LandingModals';

const loadLandingModals = () => import('../components/landing/LandingModals');
const LandingModals = lazy(() =>
  loadLandingModals().then(m => ({ default: m.LandingModals }))
);

interface LandingPageProps {
  onNavigateToLogin: () => void;
  onPrefetchLogin?: () => void;
}

export const ALL_SERVICES: EngineeringServiceItem[] = [
  {
    id: 'civil-foundations',
    category: 'civil',
    title: 'Civil Machine Foundations',
    subtitle: 'Vibration-Isolated M35 Pits',
    desc: 'High-strength M35/M40 concrete pit construction with anti-vibration cork/Bilz elastomer barriers, trench cable raceways, and epoxy non-shrink grouting.',
    img: '/website_images/Duplex-machine-foundation-1-600x500.jpg',
    specs: ['Deep Excavation up to 4.5m', 'Bilz Vibration Cork & Air Springs', 'Zero Acoustic Resonance', 'Non-Shrink Epoxy Grouting'],
  },
  {
    id: 'cnc-modernization',
    category: 'cnc',
    title: 'CNC Modernization & Retrofits',
    subtitle: '< 0.015mm Precision Geometry',
    desc: 'Complete electrical and mechanical retrofitting. Fanuc 0i-MF Plus / Siemens 828D controller integration, linear scale feedback, and Renishaw ballbar laser calibration.',
    img: '/website_images/HBM-3.1-960x647-1-600x500.jpeg',
    specs: ['Fanuc / Siemens CNC Integration', 'Ballscrew Re-lapping & Alignment', 'Renishaw Ballbar Laser Test', '< 0.015mm Precision Assured'],
  },
  {
    id: 'machinery-shifting',
    category: 'rigging',
    title: 'Plant Machinery Shifting',
    subtitle: 'Up to 65T Single Lift Certified',
    desc: 'Heavy hydraulic jacking, air-skate bay drifting, low-bed multi-axle trailers, transit insurance, and laser realignment at new site bays.',
    img: '/website_images/plant-machinery-shifting-services1-444x370.png',
    specs: ['65-Ton Single Piece Lift', 'Multi-Axle Air-Ride Trailers', 'Hydraulic Jacking & Skates', 'Turnkey Bay-to-Bay Transit'],
  },
  {
    id: 'ss316-fabrication',
    category: 'fab',
    title: 'SS316 Sanitary Heavy Fabrication',
    subtitle: 'ASME Sec VIII Pressure Shells',
    desc: 'Boiler-quality shell rolling, sanitary SS316 reaction vessels, jacketed chemical tanks, passivated pickling, and 100% radiographic weld testing for food/pharma OEMs.',
    img: '/website_images/sdghfd.jpg',
    specs: ['Boiler Quality Shell Rolling', 'ASME Sec VIII Div 1 Standard', '100% NDT Radiography Clearance', 'Mirror Polish Ra < 0.38µm'],
  },
  {
    id: '5axis-machining',
    category: 'cnc',
    title: '5-Axis Precision Batch Machining',
    subtitle: 'Aerospace & Power-Gen Components',
    desc: 'Simultaneous 5-axis milling for complex impellers, turbine blades, titanium alloys, and critical precision components with micron repeatability.',
    img: '/website_images/IMGP1268-scaled-600x500.jpg',
    specs: ['5-Axis Simultaneous Milling', 'Titanium, Inconel & Monel', 'Coordinate Measuring (CMM) Sign-off', 'High-Speed Spindle 18,000 RPM'],
  },
  {
    id: 'spm-automation',
    category: 'cnc',
    title: 'SPM Design & Automation',
    subtitle: 'Multi-Station Index Machines',
    desc: 'Turnkey special-purpose machine development: automated rotary index tables, PLC hydraulic clamping fixtures, and automated production leak-testing stations.',
    img: '/website_images/Machine-foundation-work-600x500.jpg',
    specs: ['Rotary Index Multi-Station', 'PLC / HMI Centralized Control', 'Integrated Hydraulic Clamping', 'Automated Production Cycles'],
  },
  {
    id: 'transmission-repair',
    category: 'rigging',
    title: 'Heavy Transmission Overhauls',
    subtitle: 'Planetary Gearbox Dyno Testing',
    desc: 'Specialized rebuilding of planetary transmissions, final drive wheel hubs, and hydrostatic pumps for BEML, Komatsu, SANY, and Caterpillar heavy earthmovers.',
    img: '/website_images/HBM-3.1-960x647-1-600x500.jpeg',
    specs: ['Epicyclic Sun Gear Hobbing', 'Vacuum Carburizing Heat-Treat', 'Full Load Dyno Bench Testing', '6 Months Unlimited Hour Warranty'],
  }
];

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Site & Soil Survey',
    desc: 'Geotechnical bearing inspection, laser floor elevation mapping, and foundation pit engineering drawings.'
  },
  {
    num: '02',
    title: 'M35 Isolation Pit',
    desc: 'Excavation, steel reinforcement cages, Bilz vibration cork isolation, and non-shrink epoxy grouting.'
  },
  {
    num: '03',
    title: '65T Heavy Rigging',
    desc: 'Hydraulic jacking, air-skate bay drifting, and synchronized crane placement onto anchor pockets.'
  },
  {
    num: '04',
    title: 'CNC & Laser Ballbar',
    desc: 'Fanuc/Siemens controller wiring, ballscrew re-lapping, and Renishaw ISO 230-4 calibration under 0.015mm.'
  },
  {
    num: '05',
    title: 'FAT & Handover',
    desc: 'Full spindle thermal run-in, vibration RMS verification, and formal plant acceptance sign-off.'
  }
];

const FIELD_INSIGHTS = [
  {
    title: 'Vibration-Isolated M35 Pit for 250T Press Line',
    desc: 'How deep Bilz elastomer isolation barriers eliminated adjacent CNC chatter across Chakan Phase II bays.',
    img: '/website_images/Duplex-machine-foundation-1-600x500.jpg'
  },
  {
    title: 'HBM-3.1 Fanuc 0i-MF Plus 4-Axis Modernization',
    desc: 'Restoring a 110mm Skoda horizontal boring mill to < 0.012mm circularity at 40% of new OEM capex.',
    img: '/website_images/HBM-3.1-960x647-1-600x500.jpeg'
  },
  {
    title: 'ASME Sec VIII SS316 Sanitary Pressure Vessels',
    desc: '100% radiographic weld clearance and Ra < 0.38µm mirror passivation for food and pharma OEM lines.',
    img: '/website_images/sdghfd.jpg'
  }
];

const CLIENT_SPOTLIGHTS = [
  {
    name: 'Heavy Machining Bay #2',
    role: 'Tier-1 Automotive & Power-Gen Partner',
    img: '/website_images/IMGP1268-scaled-600x500.jpg',
    detail: 'Zero-defect 5-axis spindle run-in and Renishaw laser ballbar certification delivered ahead of shutdown schedule.'
  },
  {
    name: 'Turnkey Foundation Works',
    role: 'Pune & Peenya Industrial Corridors',
    img: '/website_images/Machine-foundation-work-600x500.jpg',
    detail: 'Deep M35 reinforced machine pits engineered for heavy stamping presses and horizontal boring beds.'
  },
  {
    name: 'ISO 9001:2015 Certified Lab',
    role: 'Quality & Metrology Assurance',
    img: '/website_images/ISO-Certificate-scaled-600x500.jpg',
    detail: 'Documented calibration reports, NDT weld inspection dossiers, and traceable ERP milestone sign-offs.'
  }
];

const CLIENT_LOGOS = [
  { name: 'GE T&D India', src: '/website_images/ge-td.webp' },
  { name: 'Godrej Material Handling', src: '/website_images/109510.Godrej-Material-Handling-Eyes-28-Market-Share-of-Electric-Forklifts-by-FY24-scaled.png' },
  { name: 'SANY Heavy Industry', src: '/website_images/sanny.jpg' },
  { name: 'Lechler India', src: '/website_images/Lechler_Company-Logo.svg.png' },
  { name: 'Trinity India', src: '/website_images/trinity.jpg' },
  { name: 'Ultra Engineering', src: '/website_images/Ultra-Engineerng-logo-scaled-1.jpg' },
  { name: 'Varroc Engineering', src: '/website_images/varroc.jpg' },
  { name: 'Wipro Infrastructure', src: '/website_images/wif-logo.png' }
];

// Decorative world/industrial footprint dot matrix coordinates (normalized 0..600 x 0..280)
const FOOTPRINT_DOTS: [number, number][] = [
  [85, 85], [105, 78], [125, 88], [145, 82], [115, 102], [135, 108], [105, 122],
  [148, 132], [162, 152], [175, 175], [168, 198], [182, 215],
  [275, 68], [295, 62], [315, 68], [335, 74], [288, 86], [308, 88], [328, 92],
  [292, 118], [312, 122], [332, 134], [315, 156], [332, 178], [322, 202],
  [378, 82], [398, 76], [420, 72], [444, 78], [468, 84], [492, 92], [514, 98],
  [392, 104], [414, 108], [436, 112], [458, 116], [482, 118], [504, 122],
  [408, 134], [424, 146], [438, 136], [454, 148], [472, 142], [492, 148],
  [428, 168], [446, 178], [488, 186], [512, 202], [534, 212], [518, 224]
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onNavigateToLogin,
  onPrefetchLogin
}) => {
  const heroScopeInputId = useId();
  const drawerId = useId();
  const drawerTitleId = useId();
  const drawerDialogRef = useRef<HTMLDialogElement>(null);
  const ribbonsBandRef = useRef<HTMLDivElement>(null);
  const marqueeShellRef = useRef<HTMLDivElement>(null);

  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [heroScopeQuery, setHeroScopeQuery] = useState('');
  const [isMarqueePaused, setIsMarqueePaused] = useState(false);
  const [isRibbonsOffscreen, setIsRibbonsOffscreen] = useState(false);
  const [isMarqueeOffscreen, setIsMarqueeOffscreen] = useState(false);

  // Pause continuous CSS marquee animations when off-screen via contentvisibilityautostatechange (with IntersectionObserver fallback)
  useEffect(() => {
    const cleanups: Array<() => void> = [];
    const bindOffscreenPause = (
      el: HTMLElement | null,
      setOffscreen: React.Dispatch<React.SetStateAction<boolean>>
    ) => {
      if (!el) return;
      const supportsCv =
        typeof document !== 'undefined' && 'contentVisibility' in document.documentElement.style;
      if (supportsCv) {
        const onCvChange = (event: Event) => {
          const cvEvent = event as Event & { skipped?: boolean };
          setOffscreen(Boolean(cvEvent.skipped));
        };
        el.addEventListener('contentvisibilityautostatechange', onCvChange);
        cleanups.push(() => el.removeEventListener('contentvisibilityautostatechange', onCvChange));
      } else if (typeof IntersectionObserver !== 'undefined') {
        const observer = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              setOffscreen(!entry.isIntersecting);
            }
          },
          { rootMargin: '200px' }
        );
        observer.observe(el);
        cleanups.push(() => observer.disconnect());
      }
    };

    bindOffscreenPause(ribbonsBandRef.current, setIsRibbonsOffscreen);
    bindOffscreenPause(marqueeShellRef.current, setIsMarqueeOffscreen);
    return () => {
      cleanups.forEach(fn => fn());
    };
  }, []);

  // Modal triggers (actual modal code & confetti load lazily on first interaction)
  const [hasLoadedModals, setHasLoadedModals] = useState(false);
  const [isRfqOpen, setIsRfqOpen] = useState(false);
  const [rfqPrefillNote, setRfqPrefillNote] = useState('');
  const [rfqOpenNonce, setRfqOpenNonce] = useState(0);
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [selectedMachineForTrial, setSelectedMachineForTrial] = useState<MachineInventoryItem | null>(null);
  const [lightbox, setLightbox] = useState<LandingLightboxItem | null>(null);

  const closeDrawer = useCallback(() => setIsMobileDrawerOpen(false), []);
  useModalDialog(drawerDialogRef, isMobileDrawerOpen, closeDrawer);

  const prefetchModals = useCallback(() => {
    void loadLandingModals();
  }, []);

  const openRfqModal = useCallback((prefillNote?: string) => {
    setHasLoadedModals(true);
    setRfqPrefillNote(prefillNote?.trim() || '');
    setRfqOpenNonce(n => n + 1);
    setIsRfqOpen(true);
  }, []);

  const openTelemetryModal = useCallback((machine?: MachineInventoryItem) => {
    setHasLoadedModals(true);
    if (machine) {
      setSelectedMachineForTrial(machine);
    }
    setIsVideoModalOpen(true);
  }, []);

  const openLightboxModal = useCallback((item: LandingLightboxItem) => {
    setHasLoadedModals(true);
    setLightbox(item);
  }, []);

  const closeRfq = useCallback(() => setIsRfqOpen(false), []);
  const closeTrials = useCallback(() => setIsVideoModalOpen(false), []);
  const closeLightbox = useCallback(() => setLightbox(null), []);

  const machineCatalog = getPublicMachineCatalog();

  const scrollToSection = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    setIsMobileDrawerOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleHeroQuickIntake = (e: React.FormEvent) => {
    e.preventDefault();
    openRfqModal(
      heroScopeQuery.trim()
        ? `Fast-Track Scope Inquiry: ${heroScopeQuery.trim()}`
        : ''
    );
  };

  return (
    <div className="lm-wrap">
      <a href="#main-content" className="lm-skip-link lm-visually-hidden">
        Skip to main content
      </a>

      {/* =========================================================================
         1. CLEAN WHITE TOP HEADER
         ========================================================================= */}
      <header className="lm-header">
        <div className="lm-container lm-header-inner">
          <a
            href="#home"
            className="lm-brand"
            aria-label="Ligent Machines Pvt. Ltd. — Home"
            onClick={(e) => scrollToSection(e, 'home')}
          >
            <OptimizedPicture
              src="/website_images/ligent-logo-full.png"
              alt="Ligent Machines Pvt. Ltd."
              className="lm-brand-logo"
              width={210}
              height={98}
            />
          </a>

          <nav className="lm-nav" aria-label="Primary">
            <ul className="lm-nav-list">
              <li>
                <a
                  href="#home"
                  className="lm-nav-link"
                  aria-current="page"
                  onClick={(e) => scrollToSection(e, 'home')}
                >
                  Home
                </a>
              </li>
              <li>
                <a
                  href="#services"
                  className="lm-nav-link"
                  onClick={(e) => scrollToSection(e, 'services')}
                >
                  Engineering Services
                </a>
              </li>
              <li>
                <a
                  href="#how-we-work"
                  className="lm-nav-link"
                  onClick={(e) => scrollToSection(e, 'how-we-work')}
                >
                  How We Work
                </a>
              </li>
              <li>
                <a
                  href="#machinery-catalog"
                  className="lm-nav-link"
                  onClick={(e) => scrollToSection(e, 'machinery-catalog')}
                >
                  Rebuilt Machinery
                </a>
              </li>
              <li>
                <a
                  href="#contact"
                  className="lm-nav-link"
                  onClick={(e) => scrollToSection(e, 'contact')}
                >
                  Contact
                </a>
              </li>
            </ul>
          </nav>

          <div className="lm-header-actions">
            <button
              type="button"
              className="lm-btn-portal"
              onMouseEnter={onPrefetchLogin}
              onFocus={onPrefetchLogin}
              onClick={onNavigateToLogin}
            >
              <Lock size={14} aria-hidden="true" />
              <span>Staff Portal</span>
            </button>

            <button
              type="button"
              className="lm-btn-blue lm-header-quote-desktop"
              onMouseEnter={prefetchModals}
              onFocus={prefetchModals}
              onClick={() => openRfqModal()}
            >
              Get A Quote <ArrowUpRight size={15} aria-hidden="true" />
            </button>

            <button
              type="button"
              className="lm-menu-trigger"
              aria-label="Menu"
              aria-expanded={isMobileDrawerOpen}
              aria-controls={drawerId}
              onClick={() => setIsMobileDrawerOpen(true)}
            >
              <Menu size={20} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1}>
        {/* =========================================================================
           2. ROUNDED FULL-BLEED PHOTO HERO CARD + QUICK-RFQ INTAKE BAR
           ========================================================================= */}
        <section className="lm-hero-band" id="home">
          <div className="lm-container">
            <div className="lm-hero-card">
              <OptimizedPicture
                src="/website_images/banner-1-1-1536x700.png"
                alt="Ligent Machines heavy CNC machining and industrial foundation workshop"
                className="lm-hero-bg-img"
                width={1536}
                height={700}
                loading="eager"
                decoding="sync"
                fetchPriority="high"
              />
              <div className="lm-hero-scrim" aria-hidden="true" />

              <div className="lm-hero-content">
                <div className="lm-hero-badge-row">
                  <span className="lm-hero-crest-pill">
                    <OptimizedPicture
                      src="/website_images/ligent-mark.png"
                      alt=""
                      width={20}
                      height={20}
                      style={{ width: 20, height: 20, objectFit: 'contain' }}
                    />
                    Ligent Machines Pvt. Ltd.
                  </span>
                  <span className="lm-hero-badge">
                    <ShieldCheck size={14} aria-hidden="true" />
                    ISO 9001:2015 Certified • Pune &amp; Peenya
                  </span>
                </div>

                <h1 className="lm-hero-title">
                  LIGENT <span>MACHINES</span>
                </h1>

                <p className="lm-hero-subtitle">
                  Crafting Industrial Uptime. Vibration-isolated M35 foundations, 5-axis Fanuc &amp; Siemens CNC retrofits, ASME SS316 pressure vessels, and 65-ton turnkey plant shifting.
                </p>

                <div className="lm-hero-intake-card">
                  <div className="lm-hero-intake-head">
                    <span className="lm-hero-intake-title">
                      <Gauge size={16} color="#c2410c" aria-hidden="true" />
                      Fast-Track Project &amp; Machinery RFQ
                    </span>
                    <button
                      type="button"
                      className="lm-hero-trials-link"
                      onMouseEnter={prefetchModals}
                      onFocus={prefetchModals}
                      onClick={() => openTelemetryModal()}
                    >
                      <Play size={13} aria-hidden="true" /> Watch Machine Trials
                    </button>
                  </div>

                  <form className="lm-hero-intake-form" onSubmit={handleHeroQuickIntake}>
                    <label htmlFor={heroScopeInputId} className="lm-visually-hidden">
                      Enter machine model, pit depth, or project scope
                    </label>
                    <input
                      id={heroScopeInputId}
                      type="text"
                      className="lm-hero-intake-input"
                      placeholder="e.g. 250T Press Pit, HBM-3 Retrofit, or 65T Shifting..."
                      value={heroScopeQuery}
                      onChange={e => setHeroScopeQuery(e.target.value)}
                    />
                    <button
                      type="submit"
                      className="lm-btn-blue"
                      onMouseEnter={prefetchModals}
                      onFocus={prefetchModals}
                    >
                      Request Quote Now <ArrowRight size={15} aria-hidden="true" />
                    </button>
                  </form>
                </div>

                <div className="lm-hero-trust-strip">
                  <span className="lm-hero-trust-item">
                    <CheckCircle2 size={15} color="#fda204" aria-hidden="true" />
                    450+ Plants Commissioned
                  </span>
                  <span className="lm-hero-trust-item">
                    <CheckCircle2 size={15} color="#fda204" aria-hidden="true" />
                    &lt; 0.015mm Renishaw Ballbar Verified
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* =========================================================================
           3. NUMBERED ENGINEERING SOLUTIONS INDEX (01 - 07) + SUMMARY
           ========================================================================= */}
        <SolutionsSection
          services={ALL_SERVICES}
          onOpenRfq={openRfqModal}
          onNavigateToLogin={onNavigateToLogin}
          onOpenLightbox={openLightboxModal}
          onPrefetchModals={prefetchModals}
          onPrefetchLogin={onPrefetchLogin}
        />

        {/* =========================================================================
           4. "LET'S SEE OUR PROGRESS" + DOTTED FOOTPRINT MAP
           ========================================================================= */}
        <section className="lm-progress-section" id="stats">
          <div className="lm-container lm-progress-grid">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', alignItems: 'flex-start' }}>
              <span className="lm-eyebrow">15+ Years Track Record</span>
              <h2 className="lm-section-heading">Let&apos;s See Our Progress</h2>
              <p className="lm-section-body">
                Charting our course across Chakan, Bhosari, Peenya, and pan-India manufacturing corridors. Every machine pit, retrofit, and plant relocation is backed by Renishaw laser metrology and zero-accident rigging protocols.
              </p>
              <button
                type="button"
                className="lm-btn-blue"
                onMouseEnter={prefetchModals}
                onClick={() => openRfqModal('Track record & site feasibility review')}
              >
                Schedule Site Audit <ArrowUpRight size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="lm-map-stage">
              <svg
                className="lm-dot-map-svg"
                viewBox="0 0 600 280"
                aria-hidden="true"
              >
                {FOOTPRINT_DOTS.map(([cx, cy], idx) => (
                  <circle
                    key={idx}
                    cx={cx}
                    cy={cy}
                    r={idx % 3 === 0 ? 4.2 : 3.2}
                    fill={idx > 34 && idx < 46 ? '#fd6702' : '#d6c5bc'}
                  />
                ))}
              </svg>
              <span className="lm-map-pulse-hub" aria-hidden="true" />

              <div className="lm-kpi-float">
                <div className="lm-kpi-value">450<span>+</span></div>
                <div className="lm-kpi-label">Industrial Plants Commissioned</div>
              </div>

              <div className="lm-kpi-float">
                <div className="lm-kpi-value">15<span>+</span></div>
                <div className="lm-kpi-label">Years Engineering Mastery</div>
              </div>

              <div className="lm-kpi-float">
                <div className="lm-kpi-value">100<span>%</span></div>
                <div className="lm-kpi-label">Laser Calibrated Geometry</div>
              </div>

              <div className="lm-kpi-float">
                <div className="lm-kpi-value">₹50Cr<span>+</span></div>
                <div className="lm-kpi-label">Client Capex Saved via Rebuilds</div>
              </div>
            </div>
          </div>
        </section>

        {/* =========================================================================
           5. CROSSED MARQUEE RIBBONS (DECORATIVE)
           ========================================================================= */}
        <div
          ref={ribbonsBandRef}
          className={`lm-ribbons-band ${isRibbonsOffscreen ? 'is-offscreen' : ''}`}
          aria-hidden="true"
        >
          <div className="lm-ribbon lm-ribbon--one">
            <div className="lm-ribbon-track">
              {Array.from({ length: 8 }).map((_, i) => (
                <span key={i}>
                  Ligent Machines • M35 Foundations • 5-Axis CNC • SS316 Vessels • 65T Rigging •
                </span>
              ))}
            </div>
          </div>
          <div className="lm-ribbon lm-ribbon--two">
            <div className="lm-ribbon-track">
              {Array.from({ length: 8 }).map((_, i) => (
                <span key={i}>
                  Renishaw Laser Verified • Fanuc &amp; Siemens Retrofits • ISO 9001:2015 • Pune &amp; Peenya •
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* =========================================================================
           6. "HOW WE WORK" — CENTRAL MACHINE + 5 NUMBERED STAGES
           ========================================================================= */}
        <section className="lm-workflow-section" id="how-we-work">
          <div className="lm-container">
            <div className="lm-workflow-head">
              <span className="lm-eyebrow" style={{ marginBottom: '0.65rem' }}>Execution Blueprint</span>
              <h2 className="lm-section-heading">How We Work</h2>
              <p className="lm-section-body" style={{ marginTop: '0.5rem' }}>
                Discover our streamlined 5-stage industrial workflow that ensures micron precision from raw soil excavation to laser-certified handover.
              </p>
            </div>

            <div className="lm-workflow-stage">
              <div className="lm-wf-center">
                <div className="lm-wf-crane-rig" aria-hidden="true">
                  <svg width="84" height="44" viewBox="0 0 84 44" fill="none">
                    <line x1="42" y1="0" x2="42" y2="18" stroke="#fd6702" strokeWidth="2.5" />
                    <circle cx="42" cy="21" r="5" stroke="#5e2004" strokeWidth="2.5" fill="#fff3eb" />
                    <line x1="38" y1="25" x2="12" y2="43" stroke="#785542" strokeWidth="1.8" strokeDasharray="3 3" />
                    <line x1="46" y1="25" x2="72" y2="43" stroke="#785542" strokeWidth="1.8" strokeDasharray="3 3" />
                  </svg>
                </div>
                <div className="lm-wf-machine-frame">
                  <OptimizedPicture
                    src="/website_images/plant-machinery-shifting-services1-444x370.png"
                    alt="Ligent Machines synchronized 65-ton crane rigging and machine placement"
                    width={444}
                    height={370}
                    loading="lazy"
                  />
                  <div className="lm-wf-machine-caption">
                    <span>65T Turnkey Lift &amp; Alignment</span>
                    <span style={{ color: 'var(--lm-blue-deep)' }}>ISO 230-4</span>
                  </div>
                </div>
              </div>

              {WORKFLOW_STEPS.map((step, i) => (
                <article
                  key={step.num}
                  className={`lm-wf-step lm-wf-step--${i + 1}`}
                >
                  <div className="lm-wf-step-num">{step.num}</div>
                  <h3 className="lm-wf-step-title">{step.title}</h3>
                  <p className="lm-wf-step-desc">{step.desc}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* =========================================================================
           7. TELEMETRY & PORTAL SHOWCASE BANNER
           ========================================================================= */}
        <section className="lm-showcase-section">
          <div className="lm-container">
            <div className="lm-showcase-banner">
              <div className="lm-showcase-left">
                <span className="lm-showcase-kicker">Ligent Metrology &amp; Operations Cockpit</span>
                <h2 className="lm-showcase-title">
                  Inspect Live Spindle Telemetry &amp; Certified Machine Trials
                </h2>
                <p className="lm-showcase-desc">
                  Test dynamic spindle RPMs, inspect Renishaw ballbar circularity plots before visiting Pune Bay #2, or sign in to the internal Operations ERP to manage live projects and quotations.
                </p>
                <div className="lm-showcase-actions">
                  <button
                    type="button"
                    className="lm-btn-dark"
                    onMouseEnter={prefetchModals}
                    onClick={() => openTelemetryModal()}
                  >
                    <Gauge size={16} aria-hidden="true" /> Launch Machine Trials Lab
                  </button>
                  <button
                    type="button"
                    className="lm-btn-white"
                    onMouseEnter={onPrefetchLogin}
                    onFocus={onPrefetchLogin}
                    onClick={onNavigateToLogin}
                  >
                    <Lock size={15} aria-hidden="true" /> Open Staff ERP Portal
                  </button>
                </div>
              </div>

              <div className="lm-showcase-device-col">
                <button
                  type="button"
                  className="lm-telemetry-device"
                  onMouseEnter={prefetchModals}
                  onClick={() => openTelemetryModal()}
                  aria-label="Open Ligent Machine Inspection Lab Telemetry Simulator"
                >
                  <div className="lm-device-top">
                    <span>BAY #2 • LIVE TELEMETRY</span>
                    <span>ISO 230-4 PASS</span>
                  </div>
                  <OptimizedPicture
                    src="/website_images/HBM-3.1-960x647-1-600x500.jpeg"
                    alt="HBM-3.1 CNC Horizontal Boring Machine ready for trial"
                    className="lm-device-thumb"
                    width={600}
                    height={500}
                    loading="lazy"
                  />
                  <div style={{ textAlign: 'left' }}>
                    <div style={{ fontFamily: 'Outfit, sans-serif', fontSize: '0.92rem', fontWeight: 800 }}>
                      HBM-3.1 4-Axis CNC Boring
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                      Fanuc 0i-MF Plus • Click to test RPM
                    </div>
                  </div>
                  <div className="lm-device-metrics">
                    <div className="lm-device-metric-box">
                      <div className="lm-device-metric-val">2,400 RPM</div>
                      <div className="lm-device-metric-lbl">Test Spindle Speed</div>
                    </div>
                    <div className="lm-device-metric-box">
                      <div className="lm-device-metric-val" style={{ color: '#fda204' }}>0.0062 mm</div>
                      <div className="lm-device-metric-lbl">Ballbar Circularity</div>
                    </div>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* =========================================================================
           8. CERTIFIED PRE-OWNED & REBUILT MACHINERY SCROLL-SNAP CAROUSEL
           ========================================================================= */}
        <MachineryCatalogSection
          machineCatalog={machineCatalog}
          onOpenTelemetry={openTelemetryModal}
          onPrefetchModals={prefetchModals}
        />

        {/* =========================================================================
           9. LATEST ENGINEERING FIELD NOTES (3-COLUMN CARDS)
           ========================================================================= */}
        <section className="lm-insights-section">
          <div className="lm-container">
            <div className="lm-center-head">
              <span className="lm-eyebrow">Field Dispatches</span>
              <h2 className="lm-section-heading">Latest Engineering Case Notes</h2>
              <p className="lm-section-body">
                Recent commissioning reports, deep pit foundation deliveries, and Renishaw laser retrofit benchmarks across Indian manufacturing floors.
              </p>
            </div>

            <div className="lm-insights-grid">
              {FIELD_INSIGHTS.map(item => (
                <button
                  key={item.title}
                  type="button"
                  className="lm-insight-card"
                  onMouseEnter={prefetchModals}
                  onClick={() => openLightboxModal({ src: item.img, title: item.title, desc: item.desc })}
                >
                  <OptimizedPicture src={item.img} alt={item.title} loading="lazy" />
                  <div className="lm-insight-body">
                    <h3 className="lm-insight-title">{item.title}</h3>
                    <p className="lm-insight-desc">{item.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* =========================================================================
           10. CLIENT TRUST SPOTLIGHT ON BAND + LOGO MARQUEE
           ========================================================================= */}
        <section className="lm-trust-section">
          <div className="lm-container">
            <div className="lm-center-head">
              <span className="lm-eyebrow">Tier-1 Plant Sign-Offs</span>
              <h2 className="lm-section-heading">Over 450+ Plants Trust Us</h2>
              <p className="lm-section-body">
                Trusted by heavy engineering, automotive, and energy leaders for zero-resonance foundations and micron-accurate CNC rebuilds.
              </p>
            </div>

            <div className="lm-trust-stage">
              <div className="lm-trust-blue-band" aria-hidden="true" />
              <div className="lm-trust-cards-grid">
                {CLIENT_SPOTLIGHTS.map(spot => (
                  <article key={spot.name} className="lm-trust-card">
                    <OptimizedPicture src={spot.img} alt={spot.name} width={600} height={500} loading="lazy" />
                    <div className="lm-trust-overlay">
                      <div>
                        <div className="lm-trust-name">{spot.name}</div>
                        <div className="lm-trust-role">{spot.role}</div>
                      </div>
                      <button
                        type="button"
                        className="lm-trust-action-icon"
                        aria-label={`Inspect ${spot.name}`}
                        onMouseEnter={prefetchModals}
                        onClick={() => openLightboxModal({ src: spot.img, title: spot.name, desc: spot.detail })}
                      >
                        <ArrowUpRight size={17} aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              <div className="lm-trust-cta-wrap">
                <button
                  type="button"
                  className="lm-btn-white"
                  onMouseEnter={prefetchModals}
                  onClick={() => openRfqModal('Request client references & plant feasibility proposal')}
                >
                  Request Plant Reference &amp; Quote <ArrowUpRight size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <div
            ref={marqueeShellRef}
            className={`lm-marquee-shell ${isMarqueeOffscreen ? 'is-offscreen' : ''}`}
          >
            <div className="lm-container lm-marquee-header">
              <span style={{ fontSize: '0.75rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--lm-muted)', textTransform: 'uppercase' }}>
                Engineering Partners &amp; Client Sign-Offs
              </span>
              <button
                type="button"
                className="lm-marquee-pause-btn"
                onClick={() => setIsMarqueePaused(prev => !prev)}
              >
                {isMarqueePaused ? (
                  <>
                    <Play size={12} aria-hidden="true" /> Play Logos
                  </>
                ) : (
                  <>
                    <Pause size={12} aria-hidden="true" /> Pause Logos
                  </>
                )}
              </button>
            </div>

            <div className={`lm-marquee-track ${isMarqueePaused ? 'is-paused' : ''}`}>
              {CLIENT_LOGOS.concat(CLIENT_LOGOS).map((client, idx) => (
                <div key={idx} className="lm-logo-pill" title={client.name}>
                  <OptimizedPicture
                    src={client.src}
                    alt={idx < CLIENT_LOGOS.length ? client.name : ''}
                    loading="lazy"
                    sizesOverride="120px"
                  />
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* =========================================================================
         11. LIGHT-TO-PHOTO ATMOSPHERIC FOOTER
         ========================================================================= */}
      <footer className="lm-footer" id="contact">
        <OptimizedPicture
          src="/website_images/banner-1-1-1536x700.png"
          alt=""
          className="lm-footer-photo-bg"
          width={1536}
          height={700}
          loading="lazy"
        />
        <div className="lm-footer-fade" aria-hidden="true" />

        <div className="lm-container lm-footer-inner">
          <div className="lm-footer-grid">
            <div>
              <div className="lm-brand" style={{ marginBottom: '0.9rem' }}>
                <OptimizedPicture
                  src="/website_images/ligent-logo-full.png"
                  alt="Ligent Machines Pvt. Ltd."
                  className="lm-brand-logo--footer"
                  loading="lazy"
                  width={230}
                  height={107}
                />
              </div>
              <div className="lm-footer-heading" style={{ fontSize: '0.98rem' }}>
                Connect With Us
              </div>
              <p style={{ fontSize: '0.86rem', color: 'var(--lm-muted)', lineHeight: 1.6, maxWidth: '340px', marginBottom: '0.9rem' }}>
                ISO 9001:2015 heavy engineering partner for machine foundations, 5-axis CNC retrofits, ASME SS316 fabrication, and 65-ton plant shifting.
              </p>
              <a
                href="mailto:info@ligentmachines.in"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, color: 'var(--lm-blue-deep)', textDecoration: 'none', fontSize: '0.9rem' }}
              >
                <Mail size={16} aria-hidden="true" /> info@ligentmachines.in
              </a>
            </div>

            <div>
              <h2 className="lm-footer-heading">Menu</h2>
              <ul className="lm-footer-links">
                <li><a href="#home" onClick={(e) => scrollToSection(e, 'home')}>Home Overview</a></li>
                <li><a href="#services" onClick={(e) => scrollToSection(e, 'services')}>7 Engineering Services</a></li>
                <li><a href="#how-we-work" onClick={(e) => scrollToSection(e, 'how-we-work')}>How We Work</a></li>
                <li><a href="#machinery-catalog" onClick={(e) => scrollToSection(e, 'machinery-catalog')}>Certified Machinery</a></li>
                <li>
                  <button
                    type="button"
                    onMouseEnter={onPrefetchLogin}
                    onClick={onNavigateToLogin}
                  >
                    Staff ERP Portal
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="lm-footer-heading">Pune Factory Works</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', fontSize: '0.875rem', color: 'var(--lm-ink-soft)', fontWeight: 500 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
                  <MapPin size={16} color="#c2410c" style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
                  <span>Gat No. 463, Nighoje Road, Moi, Near Bhosale ESSAR Petrol Pump, Pune - 410501, Maharashtra</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Phone size={16} color="#c2410c" style={{ flexShrink: 0 }} aria-hidden="true" />
                  <span>+91 97638 18003 / +91 98902 48118</span>
                </div>
                <div style={{ marginTop: '0.35rem' }}>
                  <button
                    type="button"
                    className="lm-btn-blue"
                    onMouseEnter={prefetchModals}
                    onClick={() => openRfqModal()}
                  >
                    Request Fast-Track RFQ <ArrowUpRight size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="lm-footer-bottom">
            <span>© {new Date().getFullYear()} Ligent Machines Pvt. Ltd. All rights reserved. ISO 9001:2015 Certified.</span>
            <span>Civil Foundations • CNC Retrofits • SS316 Vessels • 65T Rigging</span>
          </div>
        </div>
      </footer>

      {/* =========================================================================
         12. NATIVE <dialog> MOBILE NAVIGATION DRAWER
         ========================================================================= */}
      <dialog
        ref={drawerDialogRef}
        id={drawerId}
        className="lm-drawer-dialog"
        aria-labelledby={drawerTitleId}
        {...({ closedby: 'any' } as any)}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '1rem', borderBottom: '1px solid var(--lm-border)' }}>
            <h1 id={drawerTitleId} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.55rem', fontFamily: 'Outfit, sans-serif', fontSize: '1.05rem', fontWeight: 800, margin: 0, color: 'var(--lm-mahogany)' }}>
              <OptimizedPicture src="/website_images/ligent-mark.png" alt="" className="lm-brand-mark" width={28} height={28} />
              <span>LIGENT <span style={{ color: 'var(--lm-blue-deep)' }}>MACHINES</span></span>
            </h1>
            <button
              type="button"
              className="lm-modal-close"
              style={{ position: 'static' }}
              aria-label="Close menu"
              autoFocus
              onClick={() => setIsMobileDrawerOpen(false)}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <nav aria-label="Mobile">
            <ul className="lm-drawer-nav-links">
              <li>
                <a href="#home" onClick={(e) => scrollToSection(e, 'home')}>
                  <span>Home</span> <ChevronRight size={16} aria-hidden="true" />
                </a>
              </li>
              <li>
                <a href="#services" onClick={(e) => scrollToSection(e, 'services')}>
                  <span>7 Engineering Services</span> <ChevronRight size={16} aria-hidden="true" />
                </a>
              </li>
              <li>
                <a href="#how-we-work" onClick={(e) => scrollToSection(e, 'how-we-work')}>
                  <span>How We Work</span> <ChevronRight size={16} aria-hidden="true" />
                </a>
              </li>
              <li>
                <a href="#machinery-catalog" onClick={(e) => scrollToSection(e, 'machinery-catalog')}>
                  <span>Certified Machinery</span> <ChevronRight size={16} aria-hidden="true" />
                </a>
              </li>
              <li>
                <a href="#contact" onClick={(e) => scrollToSection(e, 'contact')}>
                  <span>Contact &amp; Location</span> <ChevronRight size={16} aria-hidden="true" />
                </a>
              </li>
            </ul>
          </nav>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', paddingTop: '1rem', borderTop: '1px solid var(--lm-border)' }}>
          <button
            type="button"
            className="lm-btn-blue"
            style={{ width: '100%' }}
            onClick={() => {
              setIsMobileDrawerOpen(false);
              openRfqModal();
            }}
          >
            Request Custom Quote <ArrowUpRight size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="lm-btn-portal"
            style={{ width: '100%', justifyContent: 'center' }}
            onClick={() => {
              setIsMobileDrawerOpen(false);
              onNavigateToLogin();
            }}
          >
            <Lock size={14} aria-hidden="true" /> Internal Staff ERP Portal
          </button>
        </div>
      </dialog>

      {/* Lazy-Loaded Modals (RFQ, Telemetry Lab, Lightbox) */}
      {hasLoadedModals && (
        <Suspense fallback={null}>
          <LandingModals
            machineCatalog={machineCatalog}
            isRfqOpen={isRfqOpen}
            rfqPrefillNote={rfqPrefillNote}
            rfqOpenNonce={rfqOpenNonce}
            onCloseRfq={closeRfq}
            isVideoModalOpen={isVideoModalOpen}
            selectedMachineForTrial={selectedMachineForTrial}
            onSelectMachineForTrial={setSelectedMachineForTrial}
            onCloseVideoModal={closeTrials}
            onBookTrialRfq={(note) => openRfqModal(note)}
            lightbox={lightbox}
            onCloseLightbox={closeLightbox}
            onInquireLightbox={(title) => openRfqModal(`Inquiry regarding: ${title}`)}
          />
        </Suspense>
      )}
    </div>
  );
};
