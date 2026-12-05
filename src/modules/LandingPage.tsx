// Ligent Machines — Porcelain White & Cerulean Blue Industrial Landing Page
// Inspired by clean logistics/engineering editorial UI/UX while preserving
// all 7 core engineering disciplines, certified rebuilt machinery catalog,
// Renishaw spindle telemetry lab, and live ERP RFQ lead ingestion.

import React, { useState, useEffect, useRef, useCallback, useId } from 'react';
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
  ChevronLeft,
  ChevronRight,
  Layers,
  Cog,
  Truck,
  Flame,
  Target,
  Wrench,
  Activity,
  Menu,
  Gauge,
  ShieldCheck
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { industrialStore } from '../services/store';
import { submitPublicRfq } from '../services/authClient';
import { MachineInventoryItem } from '../types';

interface LandingPageProps {
  onNavigateToLogin: () => void;
}

export const ALL_SERVICES = [
  {
    id: 'civil-foundations',
    category: 'civil',
    title: 'Civil Machine Foundations',
    subtitle: 'Vibration-Isolated M35 Pits',
    desc: 'High-strength M35/M40 concrete pit construction with anti-vibration cork/Bilz elastomer barriers, trench cable raceways, and epoxy non-shrink grouting.',
    img: '/website_images/Duplex-machine-foundation-1-600x500.jpg',
    specs: ['Deep Excavation up to 4.5m', 'Bilz Vibration Cork & Air Springs', 'Zero Acoustic Resonance', 'Non-Shrink Epoxy Grouting'],
    icon: Layers
  },
  {
    id: 'cnc-modernization',
    category: 'cnc',
    title: 'CNC Modernization & Retrofits',
    subtitle: '< 0.015mm Precision Geometry',
    desc: 'Complete electrical and mechanical retrofitting. Fanuc 0i-MF Plus / Siemens 828D controller integration, linear scale feedback, and Renishaw ballbar laser calibration.',
    img: '/website_images/HBM-3.1-960x647-1-600x500.jpeg',
    specs: ['Fanuc / Siemens CNC Integration', 'Ballscrew Re-lapping & Alignment', 'Renishaw Ballbar Laser Test', '< 0.015mm Precision Assured'],
    icon: Cog
  },
  {
    id: 'machinery-shifting',
    category: 'rigging',
    title: 'Plant Machinery Shifting',
    subtitle: 'Up to 65T Single Lift Certified',
    desc: 'Heavy hydraulic jacking, air-skate bay drifting, low-bed multi-axle trailers, transit insurance, and laser realignment at new site bays.',
    img: '/website_images/plant-machinery-shifting-services1-444x370.png',
    specs: ['65-Ton Single Piece Lift', 'Multi-Axle Air-Ride Trailers', 'Hydraulic Jacking & Skates', 'Turnkey Bay-to-Bay Transit'],
    icon: Truck
  },
  {
    id: 'ss316-fabrication',
    category: 'fab',
    title: 'SS316 Sanitary Heavy Fabrication',
    subtitle: 'ASME Sec VIII Pressure Shells',
    desc: 'Boiler-quality shell rolling, sanitary SS316 reaction vessels, jacketed chemical tanks, passivated pickling, and 100% radiographic weld testing for food/pharma OEMs.',
    img: '/website_images/sdghfd.jpg',
    specs: ['Boiler Quality Shell Rolling', 'ASME Sec VIII Div 1 Standard', '100% NDT Radiography Clearance', 'Mirror Polish Ra < 0.38µm'],
    icon: Flame
  },
  {
    id: '5axis-machining',
    category: 'cnc',
    title: '5-Axis Precision Batch Machining',
    subtitle: 'Aerospace & Power-Gen Components',
    desc: 'Simultaneous 5-axis milling for complex impellers, turbine blades, titanium alloys, and critical precision components with micron repeatability.',
    img: '/website_images/IMGP1268-scaled-600x500.jpg',
    specs: ['5-Axis Simultaneous Milling', 'Titanium, Inconel & Monel', 'Coordinate Measuring (CMM) Sign-off', 'High-Speed Spindle 18,000 RPM'],
    icon: Target
  },
  {
    id: 'spm-automation',
    category: 'cnc',
    title: 'SPM Design & Automation',
    subtitle: 'Multi-Station Index Machines',
    desc: 'Turnkey special-purpose machine development: automated rotary index tables, PLC hydraulic clamping fixtures, and automated production leak-testing stations.',
    img: '/website_images/Machine-foundation-work-600x500.jpg',
    specs: ['Rotary Index Multi-Station', 'PLC / HMI Centralized Control', 'Integrated Hydraulic Clamping', 'Automated Production Cycles'],
    icon: Wrench
  },
  {
    id: 'transmission-repair',
    category: 'rigging',
    title: 'Heavy Transmission Overhauls',
    subtitle: 'Planetary Gearbox Dyno Testing',
    desc: 'Specialized rebuilding of planetary transmissions, final drive wheel hubs, and hydrostatic pumps for BEML, Komatsu, SANY, and Caterpillar heavy earthmovers.',
    img: '/website_images/HBM-3.1-960x647-1-600x500.jpeg',
    specs: ['Epicyclic Sun Gear Hobbing', 'Vacuum Carburizing Heat-Treat', 'Full Load Dyno Bench Testing', '6 Months Unlimited Hour Warranty'],
    icon: Activity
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

/**
 * Synchronizes a React boolean open state with a native modal <dialog> element,
 * including pointer-rect light-dismiss fallback when `closedby="any"` is unsupported.
 */
function useModalDialog(
  dialogRef: React.RefObject<HTMLDialogElement | null>,
  isOpen: boolean,
  onClose: () => void
) {
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [dialogRef, isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      onClose();
    };
    dialog.addEventListener('close', handleClose);

    // Fallback light dismiss for browsers without HTMLDialogElement closedBy
    let cleanupFallback: (() => void) | undefined;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e: PointerEvent) => {
        const rect = dialog.getBoundingClientRect();
        return (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        );
      };
      const onPointerDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onPointerUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e)) {
          dialog.close();
        }
        pressedOutside = false;
      };
      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
      cleanupFallback = () => {
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      cleanupFallback?.();
    };
  }, [dialogRef, onClose]);
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onNavigateToLogin
}) => {
  // Unique accessible IDs for labels & dialog titles
  const heroScopeInputId = useId();
  const rfqCompanyId = useId();
  const rfqEmailId = useId();
  const rfqPhoneId = useId();
  const rfqNotesId = useId();
  const rfqTitleId = useId();
  const trialsTitleId = useId();
  const lightboxTitleId = useId();
  const drawerId = useId();
  const drawerTitleId = useId();
  const rpmSliderId = useId();

  // Native <dialog> refs
  const drawerDialogRef = useRef<HTMLDialogElement>(null);
  const rfqDialogRef = useRef<HTMLDialogElement>(null);
  const trialsDialogRef = useRef<HTMLDialogElement>(null);
  const lightboxDialogRef = useRef<HTMLDialogElement>(null);

  // Mobile Drawer State
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  // Hero Quick-Intake State
  const [heroScopeQuery, setHeroScopeQuery] = useState('');

  // Solutions Index State (01 - 07)
  const [activeServiceCategory, setActiveServiceCategory] = useState<'all' | 'civil' | 'cnc' | 'fab' | 'rigging'>('all');
  const [selectedServiceId, setSelectedServiceId] = useState<string>(ALL_SERVICES[0].id);

  // Machinery Catalog State & Scroll-Snap Carousel Refs
  const [activeCatalogCategory, setActiveCatalogCategory] = useState<'all' | 'boring' | 'vmc' | 'hobber' | 'lathe'>('all');
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [statusAnnouncement, setStatusAnnouncement] = useState('');
  const catalogTrackRef = useRef<HTMLDivElement>(null);
  const lastSettledIndexRef = useRef(0);
  const userInitiatedScrollRef = useRef(false);

  // Client Marquee Pause State (WCAG 2.2.2)
  const [isMarqueePaused, setIsMarqueePaused] = useState(false);

  // Telemetry & RFQ & Lightbox Modal States
  const [telemetryRpm, setTelemetryRpm] = useState(2400);
  const [selectedMachineForTrial, setSelectedMachineForTrial] = useState<MachineInventoryItem | null>(null);
  const [isRfqOpen, setIsRfqOpen] = useState(false);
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
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{
    src: string;
    title: string;
    desc: string;
  } | null>(null);

  // Bind native <dialog> lifecycle
  const closeDrawer = useCallback(() => setIsMobileDrawerOpen(false), []);
  const closeRfq = useCallback(() => setIsRfqOpen(false), []);
  const closeTrials = useCallback(() => setIsVideoModalOpen(false), []);
  const closeLightbox = useCallback(() => setLightbox(null), []);

  useModalDialog(drawerDialogRef, isMobileDrawerOpen, closeDrawer);
  useModalDialog(rfqDialogRef, isRfqOpen, closeRfq);
  useModalDialog(trialsDialogRef, isVideoModalOpen, closeTrials);
  useModalDialog(lightboxDialogRef, Boolean(lightbox), closeLightbox);

  // Filtered Services
  const filteredServices = activeServiceCategory === 'all'
    ? ALL_SERVICES
    : ALL_SERVICES.filter(s => s.category === activeServiceCategory);

  const highlightedService =
    filteredServices.find(s => s.id === selectedServiceId) ||
    filteredServices[0] ||
    ALL_SERVICES[0];

  // Filtered Machinery Catalog
  const machineCatalog = industrialStore.getMachineCatalog();
  const filteredCatalog = activeCatalogCategory === 'all'
    ? machineCatalog
    : machineCatalog.filter(m => {
        const cat = m.category.toLowerCase();
        if (activeCatalogCategory === 'boring') return cat.includes('boring');
        if (activeCatalogCategory === 'vmc') return cat.includes('vmc') || cat.includes('axis');
        if (activeCatalogCategory === 'hobber') return cat.includes('hob') || cat.includes('gear');
        if (activeCatalogCategory === 'lathe') return cat.includes('lathe');
        return true;
      });

  // Compute nearest slide index from track scrollLeft
  const getNearestSlideIndex = useCallback(() => {
    const track = catalogTrackRef.current;
    if (!track || track.children.length === 0) return 0;
    const slides = Array.from(track.children) as HTMLElement[];
    const currentLeft = track.scrollLeft;
    let bestIdx = 0;
    let bestDist = Infinity;
    slides.forEach((slide, idx) => {
      const dist = Math.abs(slide.offsetLeft - track.offsetLeft - currentLeft);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    });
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

  // Live marker sync (rAF-throttled) & settled announcement (scrollend with debounced fallback)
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

  const scrollToSection = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    setIsMobileDrawerOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const openRfqModal = (prefillNote?: string) => {
    setIsSubmitted(false);
    setRfqError('');
    if (prefillNote && prefillNote.trim()) {
      setRfqNotes(prefillNote.trim());
    }
    setIsRfqOpen(true);
  };

  const handleHeroQuickIntake = (e: React.FormEvent) => {
    e.preventDefault();
    openRfqModal(
      heroScopeQuery.trim()
        ? `Fast-Track Scope Inquiry: ${heroScopeQuery.trim()}`
        : ''
    );
  };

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

      confetti({
        particleCount: 90,
        spread: 68,
        origin: { y: 0.6 },
        colors: ['#fd6702', '#ee1b04', '#fda204', '#5e2004', '#ffffff']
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
            <picture>
              <source srcSet="/website_images/ligent-logo-full.webp" type="image/webp" />
              <img
                src="/website_images/ligent-logo-full.png"
                alt="Ligent Machines Pvt. Ltd."
                className="lm-brand-logo"
                width="210"
                height="98"
              />
            </picture>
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
              onClick={onNavigateToLogin}
            >
              <Lock size={14} aria-hidden="true" />
              <span>Staff Portal</span>
            </button>

            <button
              type="button"
              className="lm-btn-blue lm-header-quote-desktop"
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
              <img
                src="/website_images/banner-1-1-1536x700.png"
                alt="Ligent Machines heavy CNC machining and industrial foundation workshop"
                className="lm-hero-bg-img"
                {...({ fetchpriority: 'high' } as any)}
              />
              <div className="lm-hero-scrim" aria-hidden="true" />

              <div className="lm-hero-content">
                <div className="lm-hero-badge-row">
                  <span className="lm-hero-crest-pill">
                    <img
                      src="/website_images/ligent-mark.png"
                      alt=""
                      width="20"
                      height="20"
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

                {/* White Floating Quick-RFQ Intake Card */}
                <div className="lm-hero-intake-card">
                  <div className="lm-hero-intake-head">
                    <span className="lm-hero-intake-title">
                      <Gauge size={16} color="#c2410c" aria-hidden="true" />
                      Fast-Track Project &amp; Machinery RFQ
                    </span>
                    <button
                      type="button"
                      className="lm-hero-trials-link"
                      onClick={() => setIsVideoModalOpen(true)}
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
                    <button type="submit" className="lm-btn-blue">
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
        <section className="lm-solutions-section" id="services">
          <div className="lm-container lm-solutions-grid">
            {/* Left: Category Filter + Numbered Rows */}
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
                        ? ALL_SERVICES[0]
                        : ALL_SERVICES.find(s => s.category === nextCat);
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
                        onMouseEnter={() => setSelectedServiceId(srv.id)}
                        onFocus={() => setSelectedServiceId(srv.id)}
                        onClick={() => {
                          setSelectedServiceId(srv.id);
                          setLightbox({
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

            {/* Right: Editorial Summary + Active Discipline Preview */}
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
                  onClick={() => openRfqModal(`Inquiry for ${highlightedService.title}`)}
                >
                  Request Proposal <ArrowUpRight size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="lm-btn-white"
                  onClick={onNavigateToLogin}
                >
                  Staff Portal Sign In
                </button>
              </div>

              {/* Active Discipline Detail Card */}
              <div className="lm-active-service-card">
                <div className="lm-active-service-top">
                  <img
                    src={highlightedService.img}
                    alt={highlightedService.title}
                    className="lm-active-service-thumb"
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
                onClick={() => openRfqModal('Track record & site feasibility review')}
              >
                Schedule Site Audit <ArrowUpRight size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="lm-map-stage">
              {/* Stylized Dot-Matrix World/Industrial Map SVG */}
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
           5. CROSSED CERULEAN MARQUEE RIBBONS (DECORATIVE)
           ========================================================================= */}
        <div className="lm-ribbons-band" aria-hidden="true">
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
                  <img
                    src="/website_images/plant-machinery-shifting-services1-444x370.png"
                    alt="Ligent Machines synchronized 65-ton crane rigging and machine placement"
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
           7. CERULEAN TELEMETRY & PORTAL SHOWCASE BANNER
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
                    onClick={() => setIsVideoModalOpen(true)}
                  >
                    <Gauge size={16} aria-hidden="true" /> Launch Machine Trials Lab
                  </button>
                  <button
                    type="button"
                    className="lm-btn-white"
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
                  onClick={() => setIsVideoModalOpen(true)}
                  aria-label="Open Ligent Machine Inspection Lab Telemetry Simulator"
                >
                  <div className="lm-device-top">
                    <span>BAY #2 • LIVE TELEMETRY</span>
                    <span>ISO 230-4 PASS</span>
                  </div>
                  <img
                    src="/website_images/HBM-3.1-960x647-1-600x500.jpeg"
                    alt="HBM-3.1 CNC Horizontal Boring Machine ready for trial"
                    className="lm-device-thumb"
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
                onClick={() => setIsVideoModalOpen(true)}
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
                      <img
                        src={machine.image || '/website_images/HBM-3.1-960x647-1-600x500.jpeg'}
                        alt={machine.name}
                        loading="lazy"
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
                          onClick={() => {
                            setSelectedMachineForTrial(machine);
                            setIsVideoModalOpen(true);
                          }}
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
                  onClick={() => setLightbox({ src: item.img, title: item.title, desc: item.desc })}
                >
                  <img src={item.img} alt={item.title} loading="lazy" />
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
           10. CLIENT TRUST SPOTLIGHT ON BLUE BAND + LOGO MARQUEE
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
                    <img src={spot.img} alt={spot.name} loading="lazy" />
                    <div className="lm-trust-overlay">
                      <div>
                        <div className="lm-trust-name">{spot.name}</div>
                        <div className="lm-trust-role">{spot.role}</div>
                      </div>
                      <button
                        type="button"
                        className="lm-trust-action-icon"
                        aria-label={`Inspect ${spot.name}`}
                        onClick={() => setLightbox({ src: spot.img, title: spot.name, desc: spot.detail })}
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
                  onClick={() => openRfqModal('Request client references & plant feasibility proposal')}
                >
                  Request Plant Reference &amp; Quote <ArrowUpRight size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Client Logo Marquee with Accessible Pause Control */}
          <div className="lm-marquee-shell">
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
                  <img src={client.src} alt={idx < CLIENT_LOGOS.length ? client.name : ''} loading="lazy" />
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
        <img
          src="/website_images/banner-1-1-1536x700.png"
          alt=""
          className="lm-footer-photo-bg"
          loading="lazy"
        />
        <div className="lm-footer-fade" aria-hidden="true" />

        <div className="lm-container lm-footer-inner">
          <div className="lm-footer-grid">
            {/* Column 1: Brand & Connect */}
            <div>
              <div className="lm-brand" style={{ marginBottom: '0.9rem' }}>
                <picture>
                  <source srcSet="/website_images/ligent-logo-full.webp" type="image/webp" />
                  <img
                    src="/website_images/ligent-logo-full.png"
                    alt="Ligent Machines Pvt. Ltd."
                    className="lm-brand-logo--footer"
                    loading="lazy"
                    width="230"
                    height="107"
                  />
                </picture>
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

            {/* Column 2: Menu */}
            <div>
              <h2 className="lm-footer-heading">Menu</h2>
              <ul className="lm-footer-links">
                <li><a href="#home" onClick={(e) => scrollToSection(e, 'home')}>Home Overview</a></li>
                <li><a href="#services" onClick={(e) => scrollToSection(e, 'services')}>7 Engineering Services</a></li>
                <li><a href="#how-we-work" onClick={(e) => scrollToSection(e, 'how-we-work')}>How We Work</a></li>
                <li><a href="#machinery-catalog" onClick={(e) => scrollToSection(e, 'machinery-catalog')}>Certified Machinery</a></li>
                <li><button type="button" onClick={onNavigateToLogin}>Staff ERP Portal</button></li>
              </ul>
            </div>

            {/* Column 3: Office & Works */}
            <div>
              <h2 className="lm-footer-heading">Pune Factory Works</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', fontSize: '0.875rem', color: 'var(--lm-ink-soft)', fontWeight: 500 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
                  <MapPin size={16} color="#c2410c" style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
                  <span>Gat No. 158, Near HP Gas Godown, Moi, Khed, Pune - 410501, Maharashtra</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Phone size={16} color="#c2410c" style={{ flexShrink: 0 }} aria-hidden="true" />
                  <span>+91 97638 18003 / +91 98902 48118</span>
                </div>
                <div style={{ marginTop: '0.35rem' }}>
                  <button
                    type="button"
                    className="lm-btn-blue"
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
              <img src="/website_images/ligent-mark.png" alt="" className="lm-brand-mark" width="28" height="28" />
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

      {/* =========================================================================
         13. NATIVE <dialog> FAST-TRACK RFQ MODAL
         ========================================================================= */}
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
            onClick={() => setIsRfqOpen(false)}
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
              <button type="button" className="lm-btn-blue" onClick={() => setIsRfqOpen(false)}>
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
                <img src="/website_images/ligent-mark.png" alt="" width="24" height="24" style={{ width: 24, height: 24, objectFit: 'contain' }} />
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

      {/* =========================================================================
         14. NATIVE <dialog> MACHINE TRIALS & SPINDLE TELEMETRY LAB
         ========================================================================= */}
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
            onClick={() => setIsVideoModalOpen(false)}
          >
            <X size={18} aria-hidden="true" />
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.55rem' }}>
            <img src="/website_images/ligent-mark.png" alt="" width="24" height="24" style={{ width: 24, height: 24, objectFit: 'contain' }} />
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
                  onClick={() => setSelectedMachineForTrial(m)}
                >
                  {m.name}
                </button>
              );
            })}
          </div>

          <div className="lm-form-grid" style={{ marginBottom: '1rem', alignItems: 'stretch' }}>
            <div style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', border: '1px solid var(--lm-border)', minHeight: 220 }}>
              <img
                src={selectedMachineForTrial?.image || '/website_images/HBM-3.1-960x647-1-600x500.jpeg'}
                alt={selectedMachineForTrial?.name || 'Certified CNC Machine'}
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
            <button type="button" className="lm-btn-white" onClick={() => setIsVideoModalOpen(false)}>
              Close Simulator
            </button>
            <button
              type="button"
              className="lm-btn-blue"
              onClick={() => {
                const mTitle = selectedMachineForTrial?.name || 'HBM-3.1 4-Axis CNC Horizontal Boring Machine';
                setIsVideoModalOpen(false);
                openRfqModal(
                  `[Machinery Trial Inspection Request] Schedule in-person spindle trial at Pune Bay #2 for ${mTitle} at ${telemetryRpm} RPM.`
                );
              }}
            >
              Schedule Physical Bay Inspection <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      </dialog>

      {/* =========================================================================
         15. NATIVE <dialog> ENGINEERING ASSET LIGHTBOX
         ========================================================================= */}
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
              onClick={() => setLightbox(null)}
            >
              <X size={18} aria-hidden="true" />
            </button>
            <img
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
                  setLightbox(null);
                  openRfqModal(`Inquiry regarding: ${title}`);
                }}
              >
                Inquire For This Scope <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
};
