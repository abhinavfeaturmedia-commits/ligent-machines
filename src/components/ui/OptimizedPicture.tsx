import React from 'react';

interface OptimizedAssetMeta {
  avifSrcSet: string;
  webpSrcSet: string;
  fallbackSrc: string;
  sizes?: string;
  width: number;
  height: number;
}

const OPTIMIZED_ASSETS: Record<string, OptimizedAssetMeta> = {
  '/website_images/banner-1-1-1536x700.png': {
    avifSrcSet: '/website_images/banner-1-800w.avif 800w, /website_images/banner-1-1536w.avif 1536w',
    webpSrcSet: '/website_images/banner-1-800w.webp 800w, /website_images/banner-1-1536w.webp 1536w',
    sizes: '(max-width: 1320px) calc(100vw - 32px), 1264px',
    fallbackSrc: '/website_images/banner-1-1536w.jpg',
    width: 1536,
    height: 700,
  },
  '/website_images/ligent-logo-full.png': {
    avifSrcSet: '/website_images/ligent-logo-460w.avif',
    webpSrcSet: '/website_images/ligent-logo-460w.webp',
    fallbackSrc: '/website_images/ligent-logo-full.png',
    width: 460,
    height: 215,
  },
  '/website_images/ligent-mark.png': {
    avifSrcSet: '/website_images/ligent-mark-64w.avif',
    webpSrcSet: '/website_images/ligent-mark-64w.webp',
    fallbackSrc: '/website_images/ligent-mark.png',
    width: 64,
    height: 64,
  },
  '/website_images/plant-machinery-shifting-services1-444x370.png': {
    avifSrcSet: '/website_images/plant-machinery-shifting-services1-444x370.avif',
    webpSrcSet: '/website_images/plant-machinery-shifting-services1-444x370.webp',
    fallbackSrc: '/website_images/plant-machinery-shifting-services1-444x370.png',
    width: 444,
    height: 370,
  },
  '/website_images/Duplex-machine-foundation-1-600x500.jpg': {
    avifSrcSet: '/website_images/Duplex-machine-foundation-1-600x500.avif',
    webpSrcSet: '/website_images/Duplex-machine-foundation-1-600x500.webp',
    fallbackSrc: '/website_images/Duplex-machine-foundation-1-600x500.jpg',
    width: 600,
    height: 500,
  },
  '/website_images/HBM-3.1-960x647-1-600x500.jpeg': {
    avifSrcSet: '/website_images/HBM-3.1-960x647-1-600x500.avif',
    webpSrcSet: '/website_images/HBM-3.1-960x647-1-600x500.webp',
    fallbackSrc: '/website_images/HBM-3.1-960x647-1-600x500.jpeg',
    width: 600,
    height: 500,
  },
  '/website_images/IMGP1268-scaled-600x500.jpg': {
    avifSrcSet: '/website_images/IMGP1268-scaled-600x500.avif',
    webpSrcSet: '/website_images/IMGP1268-scaled-600x500.webp',
    fallbackSrc: '/website_images/IMGP1268-scaled-600x500.jpg',
    width: 600,
    height: 500,
  },
  '/website_images/Machine-foundation-work-600x500.jpg': {
    avifSrcSet: '/website_images/Machine-foundation-work-600x500.avif',
    webpSrcSet: '/website_images/Machine-foundation-work-600x500.webp',
    fallbackSrc: '/website_images/Machine-foundation-work-600x500.jpg',
    width: 600,
    height: 500,
  },
  '/website_images/ISO-Certificate-scaled-600x500.jpg': {
    avifSrcSet: '/website_images/ISO-Certificate-scaled-600x500.avif',
    webpSrcSet: '/website_images/ISO-Certificate-scaled-600x500.webp',
    fallbackSrc: '/website_images/ISO-Certificate-scaled-600x500.jpg',
    width: 600,
    height: 500,
  },
  '/website_images/sdghfd.jpg': {
    avifSrcSet: '/website_images/sdghfd.avif',
    webpSrcSet: '/website_images/sdghfd.webp',
    fallbackSrc: '/website_images/sdghfd.jpg',
    width: 640,
    height: 320,
  },
  '/website_images/ge-td.webp': {
    avifSrcSet: '/website_images/logo-ge-td-240w.avif',
    webpSrcSet: '/website_images/logo-ge-td-240w.webp',
    fallbackSrc: '/website_images/logo-ge-td-240w.webp',
    width: 240,
    height: 180,
  },
  '/website_images/109510.Godrej-Material-Handling-Eyes-28-Market-Share-of-Electric-Forklifts-by-FY24-scaled.png': {
    avifSrcSet: '/website_images/logo-godrej-240w.avif',
    webpSrcSet: '/website_images/logo-godrej-240w.webp',
    fallbackSrc: '/website_images/logo-godrej-240w.webp',
    width: 240,
    height: 67,
  },
  '/website_images/sanny.jpg': {
    avifSrcSet: '/website_images/logo-sany-240w.avif',
    webpSrcSet: '/website_images/logo-sany-240w.webp',
    fallbackSrc: '/website_images/logo-sany-240w.webp',
    width: 240,
    height: 89,
  },
  '/website_images/Lechler_Company-Logo.svg.png': {
    avifSrcSet: '/website_images/logo-lechler-240w.avif',
    webpSrcSet: '/website_images/logo-lechler-240w.webp',
    fallbackSrc: '/website_images/logo-lechler-240w.webp',
    width: 240,
    height: 109,
  },
  '/website_images/trinity.jpg': {
    avifSrcSet: '/website_images/logo-trinity-240w.avif',
    webpSrcSet: '/website_images/logo-trinity-240w.webp',
    fallbackSrc: '/website_images/logo-trinity-240w.webp',
    width: 240,
    height: 104,
  },
  '/website_images/Ultra-Engineerng-logo-scaled-1.jpg': {
    avifSrcSet: '/website_images/logo-ultra-240w.avif',
    webpSrcSet: '/website_images/logo-ultra-240w.webp',
    fallbackSrc: '/website_images/logo-ultra-240w.webp',
    width: 240,
    height: 89,
  },
  '/website_images/varroc.jpg': {
    avifSrcSet: '/website_images/logo-varroc-240w.avif',
    webpSrcSet: '/website_images/logo-varroc-240w.webp',
    fallbackSrc: '/website_images/logo-varroc-240w.webp',
    width: 240,
    height: 115,
  },
  '/website_images/wif-logo.png': {
    avifSrcSet: '/website_images/logo-wipro-240w.avif',
    webpSrcSet: '/website_images/logo-wipro-240w.webp',
    fallbackSrc: '/website_images/logo-wipro-240w.webp',
    width: 186,
    height: 82,
  },
};

export interface OptimizedPictureProps
  extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src: string;
  sizesOverride?: string;
}

/**
 * Renders a `<picture>` element serving AVIF and WebP variants with explicit
 * intrinsic dimensions so browsers decode compact formats and avoid layout shifts.
 */
export const OptimizedPicture: React.FC<OptimizedPictureProps> = ({
  src,
  alt = '',
  width,
  height,
  sizesOverride,
  loading,
  decoding = 'async',
  fetchPriority,
  ...imgProps
}) => {
  const meta = OPTIMIZED_ASSETS[src];
  if (!meta) {
    return (
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading={loading}
        decoding={decoding}
        fetchPriority={fetchPriority}
        {...imgProps}
      />
    );
  }

  const effectiveSizes = sizesOverride ?? meta.sizes;

  return (
    <picture style={{ display: 'contents' }}>
      <source srcSet={meta.avifSrcSet} sizes={effectiveSizes} type="image/avif" />
      <source srcSet={meta.webpSrcSet} sizes={effectiveSizes} type="image/webp" />
      <img
        src={meta.fallbackSrc}
        alt={alt}
        width={width ?? meta.width}
        height={height ?? meta.height}
        loading={loading}
        decoding={decoding}
        fetchPriority={fetchPriority}
        {...imgProps}
      />
    </picture>
  );
};
