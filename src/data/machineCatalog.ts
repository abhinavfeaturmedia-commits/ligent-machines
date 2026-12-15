import type { MachineInventoryItem } from '../types';

export const PUBLIC_MACHINE_CATALOG: MachineInventoryItem[] = [
  {
    id: 'mach-1',
    name: 'HBM-3 Heavy 4-Axis CNC Horizontal Boring Machine',
    category: 'Horizontal Boring Machine',
    year: 2024,
    origin: 'Skoda / Rebuilt at Pune Works',
    condition: 'Fully Rebuilt & Laser Calibrated',
    spindleDia: '110 mm',
    tableSize: '1600 x 1400 mm (Rotary B-Axis)',
    travels: 'X: 2500 mm, Y: 1800 mm, Z: 1250 mm',
    controller: 'Fanuc 0i-MF Plus Dual-Bus',
    laserAccuracy: '< 0.012mm Renishaw Ballbar Verified',
    location: 'Pune Workshop Bay #2',
    priceLakhs: 48.5,
    image: '/website_images/HBM-3.1-960x647-1-600x500.jpeg',
    availableForTrial: true
  },
  {
    id: 'mach-2',
    name: 'VMC-850 High Precision 5-Axis Vertical Machining Center',
    category: '5-Axis VMC',
    year: 2025,
    origin: 'DMG Mori Retrofit / Certified',
    condition: 'Fully Rebuilt & Laser Calibrated',
    spindleDia: 'ISO 40 Direct Drive 12,000 RPM',
    tableSize: '1000 x 600 mm + Tilting Rotary Table',
    travels: 'X: 850 mm, Y: 550 mm, Z: 500 mm',
    controller: 'Siemens Sinumerik 828D PPU',
    laserAccuracy: '±0.005mm Absolute Linear Scale',
    location: 'Peenya Yard Machine Shop #1',
    priceLakhs: 36.0,
    image: '/website_images/IMGP1268-scaled-600x500.jpg',
    availableForTrial: true
  },
  {
    id: 'mach-3',
    name: 'Heavy Duty Gap Bed CNC Lathe (3000mm Center)',
    category: 'Heavy CNC Lathe',
    year: 2023,
    origin: 'HMT Rebuilt / Hardened Bedways',
    condition: 'Pre-Owned Checked',
    spindleDia: '130 mm Bore (A2-11)',
    tableSize: 'Swing over bed: 800 mm, Over cross slide: 510 mm',
    travels: 'Z-Axis Travel: 3,000 mm Between Centers',
    controller: 'Fanuc 0i-TF Turn Mate i',
    laserAccuracy: '< 0.015mm Cylindrical Runout',
    location: 'Pune Workshop Bay #1',
    priceLakhs: 27.5,
    image: '/website_images/Duplex-machine-foundation-1-600x500.jpg',
    availableForTrial: true
  },
  {
    id: 'mach-4',
    name: 'Liebherr L400 Heavy Production Gear Hobbing Machine',
    category: 'Gear Hobbing Machine',
    year: 2024,
    origin: 'Germany / Rebuilt Mechanicals',
    condition: 'Fully Rebuilt & Laser Calibrated',
    spindleDia: 'Direct Drive C-Axis Hob Head',
    tableSize: 'Max Gear Dia: 400 mm, Module 8 Capacity',
    travels: 'Axial Travel: 450 mm',
    controller: 'Heidenhain / Delta CNC Integration',
    laserAccuracy: 'DIN Class 6 Gear Profile Verified',
    location: 'Peenya Yard Toolroom',
    priceLakhs: 42.0,
    image: '/website_images/Machine-foundation-work-600x500.jpg',
    availableForTrial: false
  }
];

let activeCatalog: MachineInventoryItem[] = PUBLIC_MACHINE_CATALOG;

/** Returns the active machine catalog without importing the full ERP store. */
export function getPublicMachineCatalog(): MachineInventoryItem[] {
  return activeCatalog;
}

/** Updates the cached public catalog when an authenticated ERP workspace hydrates. */
export function setPublicMachineCatalog(items: MachineInventoryItem[]): void {
  activeCatalog = items && items.length > 0 ? items : PUBLIC_MACHINE_CATALOG;
}
