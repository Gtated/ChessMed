export interface ShopItem {
  id: string;
  title: string;
  category: 'wristband' | 'medal' | 'chess_set';
  xpCost: number;
  badge: string;
  shortDesc: string;
  fullDesc: string;
  features: string[];
  specs: string[];
  imageType: 'wristband' | 'silver_medal' | 'gold_medal' | 'chess_set';
  inStock: boolean;
  deliveryTimeDays: string;
}

export interface ShippingAddress {
  fullName: string;
  parentPhone: string;
  countryCode: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  deliveryNotes?: string;
}

export interface ShopOrder {
  id: string;
  orderNumber: string;
  userId: string;
  userEmail: string;
  studentName: string;
  itemId: string;
  itemTitle: string;
  itemCategory: string;
  xpSpent: number;
  shippingAddress: ShippingAddress;
  status: 'pending_dispatch' | 'dispatched' | 'delivered';
  courierName?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  createdAt: string;
  dispatchedAt?: string;
  deliveredAt?: string;
  adminNotes?: string;
}

export const PHYSICAL_SHOP_ITEMS: ShopItem[] = [
  {
    id: 'prize_wristband',
    title: 'ChessMed Champion Silicone Wristband',
    category: 'wristband',
    xpCost: 1200,
    badge: 'Academy Official',
    shortDesc: 'Embossed premium silicone band with ChessMed Knight crest.',
    fullDesc: 'Wear your dedication on your wrist. High-durability, hypoallergenic silicone wristband featuring the embossed ChessMed Academy emblem and "Think 3 Moves Ahead" motto.',
    features: [
      '100% Medical-grade hypoallergenic silicone',
      'Debossed gold-infilled knight insignia',
      'Waterproof & sweat-resistant for tournaments',
      'Standard youth & teen comfort fit'
    ],
    specs: [
      'Material: Premium flexible silicone',
      'Circumference: 180mm (youth/adult flex)',
      'Color: Matte Midnight Black with Gold Foil'
    ],
    imageType: 'wristband',
    inStock: true,
    deliveryTimeDays: '5–7 Days'
  },
  {
    id: 'prize_silver_medal',
    title: 'ChessMed Silver Grandmaster Medal',
    category: 'medal',
    xpCost: 2500,
    badge: 'Tactical Excellence',
    shortDesc: 'Solid alloy silver medal with dual-sided 3D knight relief.',
    fullDesc: 'Awarded to disciplined tacticians who crush daily puzzles. Crafted with heavy die-cast metal, finished in antique silver polish, and draped on a royal blue-and-gold satin neck ribbon.',
    features: [
      'Heavy die-cast zinc alloy (65g weight)',
      'Antique silver brushed finish',
      'High-relief 3D Chess Knight and Laurels',
      'Official royal satin neck ribbon included'
    ],
    specs: [
      'Diameter: 65mm / Thickness: 4mm',
      'Weight: 65 grams',
      'Ribbon: 85cm double-stitched satin'
    ],
    imageType: 'silver_medal',
    inStock: true,
    deliveryTimeDays: '7–10 Days'
  },
  {
    id: 'prize_gold_medal',
    title: 'ChessMed Championship Gold Medal (Custom Engraved)',
    category: 'medal',
    xpCost: 3500,
    badge: 'Custom Engraved',
    shortDesc: 'Solid antique gold medal engraved with the student’s name.',
    fullDesc: 'The ultimate symbol of chess glory. A heavyweight solid brass-finish championship medal, custom laser-engraved with the student’s name on the back plate and paired with a commemorative velvet presentation pouch.',
    features: [
      'Personalized laser engraving with student’s name',
      'Solid antique gold electroplating with mirror rim',
      'Heavyweight 80g physical tournament feel',
      'Includes premium velvet presentation pouch & ribbon'
    ],
    specs: [
      'Diameter: 70mm / Thickness: 4.5mm',
      'Weight: 80 grams',
      'Back: Laser-engraved personalized plaque'
    ],
    imageType: 'gold_medal',
    inStock: true,
    deliveryTimeDays: '7–12 Days'
  },
  {
    id: 'prize_chess_set',
    title: 'ChessMed Official Tournament Chess Set',
    category: 'chess_set',
    xpCost: 7500,
    badge: 'Championship Grade',
    shortDesc: 'Full 17" tournament regulation vinyl board & weighted pieces.',
    fullDesc: 'The complete physical equipment set used by national champions. Includes a regulation 17" tournament roll-up vinyl board with algebraic coordinates, triple-weighted Staunton chessmen (with extra queens), and a heavy-duty zippered canvas travel bag.',
    features: [
      'Regulation FIDE standard Staunton design (King: 3.75")',
      'Triple-weighted pieces with green felt bottoms',
      'Roll-up green & buff algebraic vinyl tournament board',
      'Includes 2 extra Queens for pawn promotion',
      'ChessMed Academy zippered canvas carry pouch'
    ],
    specs: [
      'King Height: 3.75 inches (95mm)',
      'Board Dimensions: 17" x 17" (43cm)',
      'Total Set Weight: Approx 1.1 kg'
    ],
    imageType: 'chess_set',
    inStock: true,
    deliveryTimeDays: '7–14 Days'
  }
];
