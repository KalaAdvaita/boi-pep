import type { ProductStatus } from '../src/types.ts';

export interface SeedCategoryDef {
  key: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
}

export interface SeedProductDef {
  sku: string;
  name: string;
  slug: string;
  categoryKey: string;
  shortDescription: string;
  detailedDescription: string;
  price: number;
  inventory: number;
  status: ProductStatus;
  regulatoryStatus: string;
  featured: number;
  imageUrl: string;
  labelText: string;
  manualReviewNote?: string;
}

export const SEED_CATEGORIES: SeedCategoryDef[] = [
  {
    key: 'antiAging',
    name: 'Anti-Aging & Cellular Health',
    slug: 'anti-aging-cellular-health',
    description:
      'Cellular-focused peptide formulations and reference listings cataloged under compliance controls.',
    imageUrl: '/assets/products/bio-pep-ghk-cu.webp',
    sortOrder: 1,
  },
  {
    key: 'bacWater',
    name: 'Bac Water',
    slug: 'bac-water',
    description:
      'Sterile aqueous solutions containing 0.9% benzyl alcohol packaged in sealed vials.',
    imageUrl: '/assets/products/bio-pep-bacwater-3.webp',
    sortOrder: 2,
  },
  {
    key: 'focus',
    name: 'Focus & Clarity',
    slug: 'focus-clarity',
    description:
      'Focus and clarity peptide reference entries cataloged pending regulatory verification.',
    imageUrl: '/assets/products/bio-pep-semax.webp',
    sortOrder: 3,
  },
  {
    key: 'immunity',
    name: 'Immunity',
    slug: 'immunity',
    description:
      'Immunity-category formulations cataloged with transparent container specifications.',
    imageUrl: '/assets/products/bio-pep-vitamin-b12-injection-10.webp',
    sortOrder: 4,
  },
  {
    key: 'mood',
    name: 'Mood and Sleep',
    slug: 'mood-and-sleep',
    description:
      'Mood and sleep category compounds cataloged under compliance review controls.',
    imageUrl: '/assets/products/bio-pep-selank.webp',
    sortOrder: 5,
  },
  {
    key: 'muscle',
    name: 'Muscle Development',
    slug: 'muscle-development',
    description:
      'Cataloged peptide compounds and blends organized by SKU and verification status.',
    imageUrl: '/assets/products/bio-pep-bpc-157.webp',
    sortOrder: 6,
  },
  {
    key: 'sexualHealth',
    name: 'Sexual Health',
    slug: 'sexual-health',
    description:
      'Sexual Health category compounds cataloged under compliance review controls.',
    imageUrl: '/assets/products/bio-pep-pt-141.webp',
    sortOrder: 7,
  },
  {
    key: 'weightLoss',
    name: 'Weight Loss',
    slug: 'weight-loss',
    description:
      'Metabolic reference formulations listed with transparent compliance controls.',
    imageUrl: '/assets/products/bio-pep-tirzepatide-30.webp',
    sortOrder: 8,
  },
];

// All 45 products transcribed verbatim in exact page/card order from Shop screenshots 1–4.
export const SEED_PRODUCTS: SeedProductDef[] = [
  // PAGE 1 (1–12 of 45)
  {
    sku: 'pr-1777026199209-7',
    name: '5 AM',
    slug: '5-am',
    categoryKey: 'weightLoss',
    shortDescription: '5 AM 10mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      '5 AM (10mg) listed from verified storefront catalog records. Vial label notes: Lyophilized powder - Exceeds 99% purity; Research use only. Retail purchasing remains disabled pending independent regulatory verification.',
    price: 250.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-5-am.webp',
    labelText: '5 AM 10mg · Lyophilized powder - Exceeds 99% purity · Research use only',
  },
  {
    sku: 'pr-1777028961677-39',
    name: 'Bac Water 3',
    slug: 'bac-water-3',
    categoryKey: 'bacWater',
    shortDescription: 'BAC Water 3ml — Contains 0.9% benzyl alcohol.',
    detailedDescription:
      'A sterile solution composed of water for injection and 0.9% benzyl alcohol (3ml vial). Preserved separately from BacWater 3 ($35.00) pending price and listing verification.',
    price: 250.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Price & Listing Review Required',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-bac-water-3.webp',
    labelText: 'BAC Water 3ml · Contains 0.9% benzyl alcohol',
    manualReviewNote:
      'Manual Review: Listed at $250.00 alongside separate listing "BacWater 3" ($35.00). Confirm intended SKU/price before activating.',
  },
  {
    sku: 'pr-1777028961677-15',
    name: 'BacWater 10',
    slug: 'bacwater-10',
    categoryKey: 'bacWater',
    shortDescription: 'BAC Water 10ml — Contains 0.9% benzyl alcohol.',
    detailedDescription:
      'BacWater 10 (10ml vial) containing 0.9% benzyl alcohol. Retail checkout remains paused pending destination market compliance verification.',
    price: 65.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-bacwater-10.webp',
    labelText: 'BAC Water 10ml · Contains 0.9% benzyl alcohol',
  },
  {
    sku: 'pr-1777028961677-1',
    name: 'BacWater 3',
    slug: 'bacwater-3',
    categoryKey: 'bacWater',
    shortDescription: 'BAC Water 3ml — Contains 0.9% benzyl alcohol.',
    detailedDescription:
      'BacWater 3 (3ml vial) containing 0.9% benzyl alcohol. Retail checkout remains paused pending destination market compliance verification.',
    price: 35.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-bacwater-3.webp',
    labelText: 'BAC Water 3ml · Contains 0.9% benzyl alcohol',
    manualReviewNote:
      'Manual Review: Distinct listing at $35.00 alongside "Bac Water 3" ($250.00).',
  },
  {
    sku: 'pr-1777026438504-31',
    name: 'BCP + TB500',
    slug: 'bcp-tb500',
    categoryKey: 'antiAging',
    shortDescription: 'BCP+TB500 20mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'BCP + TB500 (20mg) catalog listing. Vial label states: BCP+TB500 20mg, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 350.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-bcp-tb500.webp',
    labelText: 'BCP+TB500 20mg · Lyophilized powder - Exceeds 99% purity · Research use only',
    manualReviewNote:
      'Manual Review: Compare against "TB-500 + BPC-157" ($250.00), which shows an identical BCP+TB500 20mg vial label.',
  },
  {
    sku: 'pr-1777026224448-25',
    name: 'Blend Hair Skin Power',
    slug: 'blend-hair-skin-power',
    categoryKey: 'antiAging',
    shortDescription: 'Hair & Skin Power multi-peptide blend vial.',
    detailedDescription:
      'Blend Hair Skin Power multi-peptide formulation vial. Fine ingredient sub-lines on the bottle label require higher-resolution verification prior to publishing full composition specs.',
    price: 250.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Label Details Need Review',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-blend-hair-skin-power.webp',
    labelText: 'Hair & Skin Power [Sub-text ingredient list flagged for manual review]',
    manualReviewNote:
      'Manual Review: Small ingredient lines on bottle label partially illegible at shop-grid resolution.',
  },
  {
    sku: 'pr-1777028901809-8',
    name: 'BPC-157',
    slug: 'bpc-157',
    categoryKey: 'muscle',
    shortDescription: 'BPC- 157 10mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'BPC-157 (10mg) catalog listing. Vial label states: BPC- 157 10mg, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 250.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-bpc-157.webp',
    labelText: 'BPC- 157 10mg · Lyophilized powder - Exceeds 99% purity · Research use only',
  },
  {
    sku: 'pr-1777028904980-38',
    name: 'CJC-1295',
    slug: 'cjc-1295',
    categoryKey: 'muscle',
    shortDescription: 'CJC-1295 5mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'CJC-1295 (5mg) catalog listing. Vial label states: CJC-1295 5mg, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 350.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-cjc-1295.webp',
    labelText: 'CJC-1295 5mg · Lyophilized powder - Exceeds 99% purity · Research use only',
  },
  {
    sku: 'pr-1777026438504-27',
    name: 'CJC-1295 + IPAM',
    slug: 'cjc-1295-ipam',
    categoryKey: 'muscle',
    shortDescription: 'CJC + IPA 10mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'CJC-1295 + IPAM (10mg) catalog listing. Vial label states: CJC + IPA 10mg, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 350.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-cjc-1295-ipam.webp',
    labelText: 'CJC + IPA 10mg · Lyophilized powder - Exceeds 99% purity · Research use only',
  },
  {
    sku: 'BP-AAC-010',
    name: 'ET50 (Epithalon)',
    slug: 'et50-epithalon',
    categoryKey: 'antiAging',
    shortDescription:
      'ET50 (Epithalon) 10mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'ET50 (Epithalon) (10mg) catalog listing. Vial label states: ET50 (Epithalon) 10mg, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 250.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-et50-epithalon.webp',
    labelText: 'ET50 (Epithalon) 10mg · Lyophilized powder - Exceeds 99% purity · Research use only',
  },
  {
    sku: 'pr-1777028955245-43',
    name: 'GHK-Cu',
    slug: 'ghk-cu',
    categoryKey: 'antiAging',
    shortDescription: 'GHK-cu 50mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'GHK-Cu (50mg) catalog listing. Vial label states: GHK-cu 50mg, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 250.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-ghk-cu.webp',
    labelText: 'GHK-cu 50mg · Lyophilized powder - Exceeds 99% purity · Research use only',
  },
  {
    sku: 'pr-1777028910809-4',
    name: 'GHRP- 2',
    slug: 'ghrp-2',
    categoryKey: 'muscle',
    shortDescription: 'GHRP- 2 10mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'GHRP- 2 (10mg) catalog listing. Vial label states: GHRP- 2 10mg, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 250.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-ghrp-2.webp',
    labelText: 'GHRP- 2 10mg · Lyophilized powder - Exceeds 99% purity · Research use only',
  },

  // PAGE 2 (13–24 of 45)
  {
    sku: 'BP-AAC-013',
    name: 'Glow',
    slug: 'glow',
    categoryKey: 'antiAging',
    shortDescription:
      'Glow 70mg (BPC-157 - 10 mg / GHK-Cu - 50 mg / TB-500 - 10 mg) — Research use only.',
    detailedDescription:
      'Glow (70mg) multi-peptide listing. Vial label lists: BPC-157 - 10 mg / GHK-Cu - 50 mg / TB-500 - 10 mg, Research use only.',
    price: 350.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-glow.webp',
    labelText: 'Glow 70mg · BPC-157 - 10 mg/GHK-Cu - 50 mg/TB-500 - 10 mg · Research use only',
  },
  {
    sku: 'BP-AAC-014',
    name: 'Ipamorelin',
    slug: 'ipamorelin',
    categoryKey: 'antiAging',
    shortDescription:
      'Ipamorelin 10mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'Ipamorelin (10mg) catalog listing. Vial label states: Ipamorelin 10mg, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 250.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 1,
    imageUrl: '/assets/products/bio-pep-ipamorelin.webp',
    labelText: 'Ipamorelin 10mg · Lyophilized powder - Exceeds 99% purity · Research use only',
  },
  {
    sku: 'BP-AAC-015',
    name: 'Klow',
    slug: 'klow',
    categoryKey: 'antiAging',
    shortDescription:
      'Klow 80mg (BPC-157 - 10 mg / GHK-Cu - 50 mg / TB-500 - 10 mg / KPV - 10 mg) — Research use only.',
    detailedDescription:
      'Klow (80mg) multi-peptide listing. Vial label lists: BPC-157 - 10 mg / GHK-Cu - 50 mg / TB-500 - 10 mg / KPV - 10 mg, Research use only.',
    price: 350.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-klow.webp',
    labelText:
      'Klow 80mg · BPC-157 - 10 mg/GHK-Cu - 50 mg/TB-500 - 10 mg/KPV - 10 mg · Research use only',
  },
  {
    sku: 'BP-MAS-016',
    name: 'KS-10 (Kisspeptiona)',
    slug: 'ks-10-kisspeptiona',
    categoryKey: 'mood',
    shortDescription:
      'KS-10 (Kisspeptiona) 10mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'KS-10 (Kisspeptiona) (10mg) catalog listing. Spelling preserved verbatim from source screenshot and bottle label.',
    price: 350.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Spelling Review Recommended',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-ks-10-kisspeptiona.webp',
    labelText: 'KS-10 (Kisspeptiona) 10mg · Lyophilized powder - Exceeds 99% purity · Research use only',
    manualReviewNote:
      'Manual Review: Source title and vial label spell "Kisspeptiona"; verify naming before publishing.',
  },
  {
    sku: 'BP-WTL-017',
    name: 'Lipo-C',
    slug: 'lipo-c',
    categoryKey: 'weightLoss',
    shortDescription:
      'LC120 - Lipo C 10ml — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'Lipo-C catalog listing showing bottle label LC120 - Lipo C 10ml, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 250.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-lipo-c.webp',
    labelText: 'LC120 - Lipo C 10ml · Lyophilized powder - Exceeds 99% purity · Research use only',
  },
  {
    sku: 'BP-AAC-018',
    name: 'MOTS-c',
    slug: 'mots-c',
    categoryKey: 'antiAging',
    shortDescription: 'MOTS-c 10mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'MOTS-c (10mg) catalog listing. Vial label states: MOTS-c 10mg, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 250.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-mots-c.webp',
    labelText: 'MOTS-c 10mg · Lyophilized powder - Exceeds 99% purity · Research use only',
  },
  {
    sku: 'BP-AAC-019',
    name: 'NAD+ 500',
    slug: 'nad-500',
    categoryKey: 'antiAging',
    shortDescription: 'NAD+500 10 ml - 1000 mcg/ml multi-component blend vial.',
    detailedDescription:
      'NAD+ 500 (10 ml - 1000 mcg/ml) catalog listing. Fine amino/blend composition lines on bottle label require higher-resolution verification.',
    price: 250.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Label Details Need Review',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-nad-500.webp',
    labelText: 'NAD+500 10 ml - 1000 mcg/ml [Small blend lines flagged for manual review]',
    manualReviewNote:
      'Manual Review: Small ingredient lines beneath 10 ml - 1000 mcg/ml partially illegible at thumbnail resolution.',
  },
  {
    sku: 'BP-MAS-020',
    name: 'OT2',
    slug: 'ot2',
    categoryKey: 'mood',
    shortDescription: 'OT2 10mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'OT2 (10mg) catalog listing. Vial label states: OT2 10mg, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 350.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-ot2.webp',
    labelText: 'OT2 10mg · Lyophilized powder - Exceeds 99% purity · Research use only',
  },
  {
    sku: 'BP-MAS-021',
    name: 'PI-10',
    slug: 'pi-10',
    categoryKey: 'mood',
    shortDescription:
      'PI-10 Prolactin Inhibiting 10mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'PI-10 (10mg) catalog listing. Vial label states: PI-10 Prolactin Inhibiting 10mg, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 250.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-pi-10.webp',
    labelText:
      'PI-10 Prolactin Inhibiting 10mg · Lyophilized powder - Exceeds 99% purity · Research use only',
  },
  {
    sku: 'BP-SXH-022',
    name: 'PT-141',
    slug: 'pt-141',
    categoryKey: 'sexualHealth',
    shortDescription: 'PT-141 10mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'PT-141 (10mg) catalog listing under Sexual Health. Vial label states: PT-141 10mg, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 250.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-pt-141.webp',
    labelText: 'PT-141 10mg · Lyophilized powder - Exceeds 99% purity · Research use only',
  },
  {
    sku: 'BP-WTL-023',
    name: 'Retatrutide 10',
    slug: 'retatrutide-10',
    categoryKey: 'weightLoss',
    shortDescription:
      'Retatrutide 10mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'Retatrutide 10 (10mg) catalog listing. Vial label states: Retatrutide 10mg, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 380.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-retatrutide-10.webp',
    labelText: 'Retatrutide 10mg · Lyophilized powder - Exceeds 99% purity · Research use only',
  },
  {
    sku: 'BP-WTL-024',
    name: 'Retatrutide 20',
    slug: 'retatrutide-20',
    categoryKey: 'weightLoss',
    shortDescription:
      'Retatrutide 20mg ($550.00 listing) — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'Retatrutide 20 (20mg) listing displayed at $550.00. Preserved separately from the $570.00 Retatrutide 20 listing for administrator review.',
    price: 550.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Duplicate Price Review Required',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-retatrutide-20.webp',
    labelText: 'Retatrutide 20mg · Lyophilized powder - Exceeds 99% purity · Research use only',
    manualReviewNote:
      'Manual Review: Two Retatrutide 20 listings exist in screenshots ($550.00 on Page 2 vs $570.00 on Page 3).',
  },

  // PAGE 3 (25–36 of 45)
  {
    sku: 'BP-WTL-025',
    name: 'Retatrutide 20',
    slug: 'retatrutide-20-570',
    categoryKey: 'weightLoss',
    shortDescription:
      'Retatrutide 20mg ($570.00 listing) — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'Retatrutide 20 (20mg) listing displayed at $570.00. Preserved separately from the $550.00 Retatrutide 20 listing for administrator review.',
    price: 570.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Duplicate Price Review Required',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-retatrutide-20-570.webp',
    labelText: 'Retatrutide 20mg · Lyophilized powder - Exceeds 99% purity · Research use only',
    manualReviewNote:
      'Manual Review: Two Retatrutide 20 listings exist in screenshots ($550.00 on Page 2 vs $570.00 on Page 3).',
  },
  {
    sku: 'BP-WTL-026',
    name: 'Retatrutide 30',
    slug: 'retatrutide-30',
    categoryKey: 'weightLoss',
    shortDescription:
      'Retatrutide 30mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'Retatrutide 30 (30mg) catalog listing. Vial label states: Retatrutide 30mg, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 650.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-retatrutide-30.webp',
    labelText: 'Retatrutide 30mg · Lyophilized powder - Exceeds 99% purity · Research use only',
  },
  {
    sku: 'BP-WTL-027',
    name: 'Retatrutide 40',
    slug: 'retatrutide-40',
    categoryKey: 'weightLoss',
    shortDescription:
      'Retatrutide 40mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'Retatrutide 40 (40mg) catalog listing. Vial label states: Retatrutide 40mg, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 750.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-retatrutide-40.webp',
    labelText: 'Retatrutide 40mg · Lyophilized powder - Exceeds 99% purity · Research use only',
  },
  {
    sku: 'BP-WTL-028',
    name: 'Retatrutide 50',
    slug: 'retatrutide-50',
    categoryKey: 'weightLoss',
    shortDescription:
      'Retatrutide 50mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'Retatrutide 50 (50mg) catalog listing. Vial label states: Retatrutide 50mg, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 850.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-retatrutide-50.webp',
    labelText: 'Retatrutide 50mg · Lyophilized powder - Exceeds 99% purity · Research use only',
  },
  {
    sku: 'BP-MAS-029',
    name: 'SELANK',
    slug: 'selank',
    categoryKey: 'mood',
    shortDescription: 'Selank 11mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'SELANK (11mg) catalog listing. Vial label states: Selank 11mg, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 250.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-selank.webp',
    labelText: 'Selank 11mg · Lyophilized powder - Exceeds 99% purity · Research use only',
  },
  {
    sku: 'BP-FOC-601',
    name: 'Semax',
    slug: 'semax',
    categoryKey: 'focus',
    shortDescription: 'Semax 11mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'Semax (11mg) catalog listing under Focus & Clarity. Vial label states: Semax 11mg, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 250.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 1,
    imageUrl: '/assets/products/bio-pep-semax.webp',
    labelText: 'Semax 11mg · Lyophilized powder - Exceeds 99% purity · Research use only',
  },
  {
    sku: 'BP-WTL-031',
    name: 'SLU-PP-322',
    slug: 'slu-pp-322',
    categoryKey: 'weightLoss',
    shortDescription:
      'SLU-PP-322 5mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'SLU-PP-322 (5mg) catalog listing. Vial label states: SLU-PP-322 5mg, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 350.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-slu-pp-322.webp',
    labelText: 'SLU-PP-322 5mg · Lyophilized powder - Exceeds 99% purity · Research use only',
  },
  {
    sku: 'BP-AAC-032',
    name: 'SS-31',
    slug: 'ss-31',
    categoryKey: 'antiAging',
    shortDescription: 'SS-31 10mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'SS-31 (10mg) catalog listing. Vial label states: SS-31 10mg, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 350.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-ss-31.webp',
    labelText: 'SS-31 10mg · Lyophilized powder - Exceeds 99% purity · Research use only',
  },
  {
    sku: 'BP-MUS-033',
    name: 'Super Human Blend',
    slug: 'super-human-blend',
    categoryKey: 'muscle',
    shortDescription: 'Super Human Blend 10 ml - 1000 mcg/ml multi-ingredient vial.',
    detailedDescription:
      'Super Human Blend (10 ml - 1000 mcg/ml) catalog listing. Multi-ingredient sub-lines on bottle label require higher-resolution verification prior to publishing full composition specs.',
    price: 350.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Label Details Need Review',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-super-human-blend.webp',
    labelText: 'Super Human Blend 10 ml - 1000 mcg/ml [Blend sub-text flagged for manual review]',
    manualReviewNote:
      'Manual Review: Small blend ingredient text partially illegible at thumbnail resolution.',
  },
  {
    sku: 'BP-WTL-034',
    name: 'Super Shred',
    slug: 'super-shred',
    categoryKey: 'weightLoss',
    shortDescription: 'Super Shred 10mg multi-component formulation vial.',
    detailedDescription:
      'Super Shred (10mg) catalog listing. Small sub-label ingredient quantities on bottle require manual verification prior to publishing composition specs.',
    price: 250.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Label Details Need Review',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-super-shred.webp',
    labelText: 'Super Shred 10mg [Sub-text ingredient list flagged for manual review]',
    manualReviewNote:
      'Manual Review: Small ingredient lines beneath 10mg partially illegible at thumbnail resolution.',
  },
  {
    sku: 'BP-AAC-035',
    name: 'TB-500 + BPC-157',
    slug: 'tb-500-bpc-157',
    categoryKey: 'antiAging',
    shortDescription:
      'BCP+TB500 20mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'TB-500 + BPC-157 ($250.00) listing. Bottle label image displays "BCP+TB500 20mg" — flagged for comparison against "BCP + TB500" ($350.00).',
    price: 250.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Label & Duplicate Review Required',
    featured: 1,
    imageUrl: '/assets/products/bio-pep-tb-500-bpc-157.webp',
    labelText: 'BCP+TB500 20mg · Lyophilized powder - Exceeds 99% purity · Research use only',
    manualReviewNote:
      'Manual Review: Card title is "TB-500 + BPC-157" ($250.00) while vial image reads "BCP+TB500 20mg".',
  },
  {
    sku: 'BP-AAC-036',
    name: 'Tesamorelin',
    slug: 'tesamorelin',
    categoryKey: 'antiAging',
    shortDescription:
      'Tesamoralin 10mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'Tesamorelin catalog listing. Vial label image prints spelling "Tesamoralin 10mg" — flagged for label verification.',
    price: 250.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Label Spelling Mismatch',
    featured: 1,
    imageUrl: '/assets/products/bio-pep-tesamorelin.webp',
    labelText: 'Tesamoralin 10mg · Lyophilized powder - Exceeds 99% purity · Research use only',
    manualReviewNote:
      'Manual Review: Card title reads "Tesamorelin" while bottle label prints "Tesamoralin 10mg".',
  },

  // PAGE 4 (37–45 of 45)
  {
    sku: 'BP-WTL-037',
    name: 'Tirzepatide 10',
    slug: 'tirzepatide-10',
    categoryKey: 'weightLoss',
    shortDescription:
      'Tirzepatide 10mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'Tirzepatide 10 (10mg) catalog listing. Vial label states: Tirzepatide 10mg, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 250.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 1,
    imageUrl: '/assets/products/bio-pep-tirzepatide-10.webp',
    labelText: 'Tirzepatide 10mg · Lyophilized powder - Exceeds 99% purity · Research use only',
  },
  {
    sku: 'BP-WTL-038',
    name: 'Tirzepatide 15',
    slug: 'tirzepatide-15',
    categoryKey: 'weightLoss',
    shortDescription:
      'Tirzepatide 15mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'Tirzepatide 15 (15mg) catalog listing. Vial label states: Tirzepatide 15mg, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 300.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 1,
    imageUrl: '/assets/products/bio-pep-tirzepatide-15.webp',
    labelText: 'Tirzepatide 15mg · Lyophilized powder - Exceeds 99% purity · Research use only',
  },
  {
    sku: 'BP-WTL-039',
    name: 'Tirzepatide 20',
    slug: 'tirzepatide-20',
    categoryKey: 'weightLoss',
    shortDescription:
      'Tirzepatide 20mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'Tirzepatide 20 (20mg) catalog listing. Vial label states: Tirzepatide 20mg, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 360.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 1,
    imageUrl: '/assets/products/bio-pep-tirzepatide-20.webp',
    labelText: 'Tirzepatide 20mg · Lyophilized powder - Exceeds 99% purity · Research use only',
  },
  {
    sku: 'BP-WTL-040',
    name: 'Tirzepatide 30',
    slug: 'tirzepatide-30',
    categoryKey: 'weightLoss',
    shortDescription:
      'Tirzepatide 30mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'Tirzepatide 30 (30mg) catalog listing. Vial label states: Tirzepatide 30mg, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 470.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 1,
    imageUrl: '/assets/products/bio-pep-tirzepatide-30.webp',
    labelText: 'Tirzepatide 30mg · Lyophilized powder - Exceeds 99% purity · Research use only',
  },
  {
    sku: 'BP-WTL-041',
    name: 'Tirzepatide 40',
    slug: 'tirzepatide-40',
    categoryKey: 'weightLoss',
    shortDescription:
      'Tirzepatide 40mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'Tirzepatide 40 (40mg) catalog listing displayed at $250.00. Flagged for price verification relative to lower and higher dosage listings.',
    price: 250.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Price Anomaly Flagged',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-tirzepatide-40.webp',
    labelText: 'Tirzepatide 40mg · Lyophilized powder - Exceeds 99% purity · Research use only',
    manualReviewNote:
      'Manual Review: Displayed at $250.00 in screenshot, lower than Tirzepatide 15 ($300), 20 ($360), 30 ($470), and 50 ($350).',
  },
  {
    sku: 'BP-WTL-042',
    name: 'Tirzepatide 45',
    slug: 'tirzepatide-45',
    categoryKey: 'weightLoss',
    shortDescription:
      'Tirzepatide 45 listing (image label displays Tirzepatide 10mg). Research use only.',
    detailedDescription:
      'Tirzepatide 45 catalog listing displayed at $250.00. Source screenshot bottle image displays "Tirzepatide 10mg" — flagged for label and pricing review.',
    price: 250.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Image Label Mismatch (Shows 10mg)',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-tirzepatide-45.webp',
    labelText: 'Tirzepatide 10mg [Label mismatch: title says 45] · Research use only',
    manualReviewNote:
      'Manual Review: Card title reads "Tirzepatide 45" ($250.00) while bottle label image displays "Tirzepatide 10mg".',
  },
  {
    sku: 'BP-WTL-043',
    name: 'Tirzepatide 50',
    slug: 'tirzepatide-50',
    categoryKey: 'weightLoss',
    shortDescription:
      'Tirzepatide 50mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'Tirzepatide 50 (50mg) catalog listing displayed at $350.00. Flagged for pricing verification relative to 30mg ($470.00) and 60mg ($820.00).',
    price: 350.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Price Anomaly Flagged',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-tirzepatide-50.webp',
    labelText: 'Tirzepatide 50mg · Lyophilized powder - Exceeds 99% purity · Research use only',
    manualReviewNote:
      'Manual Review: Displayed at $350.00 vs Tirzepatide 30 ($470.00) and Tirzepatide 60 ($820.00).',
  },
  {
    sku: 'BP-WTL-044',
    name: 'Tirzepatide 60',
    slug: 'tirzepatide-60',
    categoryKey: 'weightLoss',
    shortDescription:
      'Tirzepatide 60mg — Lyophilized powder - Exceeds 99% purity. Research use only.',
    detailedDescription:
      'Tirzepatide 60 (60mg) catalog listing. Vial label states: Tirzepatide 60mg, Lyophilized powder - Exceeds 99% purity, Research use only.',
    price: 820.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-tirzepatide-60.webp',
    labelText: 'Tirzepatide 60mg · Lyophilized powder - Exceeds 99% purity · Research use only',
  },
  {
    sku: 'BP-IMM-045',
    name: 'Vitamin B12 – Injection 10',
    slug: 'vitamin-b12-injection-10',
    categoryKey: 'immunity',
    shortDescription:
      'Vitamin B12 Injection 10 ml – 1000 mcg/ml — Sterile solution – For injection use only.',
    detailedDescription:
      'Vitamin B12 – Injection 10 (10 ml – 1000 mcg/ml) catalog listing. Vial label states: Sterile solution – For injection use only.',
    price: 80.0,
    inventory: 0,
    status: 'pending_review',
    regulatoryStatus: 'Pending Verification — Retail Checkout Disabled',
    featured: 0,
    imageUrl: '/assets/products/bio-pep-vitamin-b12-injection-10.webp',
    labelText: 'Vitamin B12 Injection 10 ml – 1000 mcg/ml · Sterile solution – For injection use only',
  },
];
