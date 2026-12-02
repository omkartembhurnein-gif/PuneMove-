// Authentic Pune mobility reference data.
// Sources: Maharashtra Metro Rail Corporation Ltd (Maha-Metro) public info,
// Pune RTA fare notifications, PMPML public info. Coordinates are approximate
// (WGS84) and intended for map display / distance estimation.

export type LineId = "purple" | "aqua" | "pink";

export interface Station {
  id: string;
  name: string;
  line: LineId;
  lat: number;
  lng: number;
  kmFromStart: number;
  underground?: boolean;
  interchange?: boolean;
  /** relative footfall weight 0..1 used by the crowd model */
  popularity: number;
  landmarks: string[];
}

export const LINE_META: Record<
  LineId,
  {
    name: string;
    shortName: string;
    color: string;
    from: string;
    to: string;
    lengthKm: number;
    stations: number;
    endToEndMinutes: number;
    status: string;
    operator: string;
  }
> = {
  purple: {
    name: "Purple Line (Line 1)",
    shortName: "Purple",
    color: "#8E2C8C",
    from: "PCMC Bhavan",
    to: "Swargate",
    lengthKm: 16.59,
    stations: 14,
    endToEndMinutes: 34,
    status: "Fully operational (PCMC – Swargate since 29 Sep 2024)",
    operator: "Maha-Metro",
  },
  aqua: {
    name: "Aqua Line (Line 2)",
    shortName: "Aqua",
    color: "#1BA3C6",
    from: "Vanaz",
    to: "Ramwadi",
    lengthKm: 14.66,
    stations: 16,
    endToEndMinutes: 37,
    status: "Fully operational (Vanaz – Ramwadi since 6 Mar 2024)",
    operator: "Maha-Metro",
  },
  pink: {
    name: "Pink Line (Line 3 · Hinjawadi – District Court)",
    shortName: "Pink",
    color: "#E0407F",
    from: "Maan (Hinjawadi)",
    to: "District Court (Shivajinagar)",
    lengthKm: 23.3,
    stations: 23,
    endToEndMinutes: 45,
    status:
      "Opened in phases from 2026 (PPP · Pune IT City Metro Rail Ltd / PMRDA). Separate ticketing (₹12–₹62). Verify live status on official channels.",
    operator: "Pune IT City Metro Rail Ltd (PMRDA PPP)",
  },
};

// Purple Line – north to south (elevated PCMC→Range Hill, underground Shivajinagar→Swargate)
export const PURPLE_STATIONS: Station[] = [
  { id: "pcmc", name: "PCMC Bhavan", line: "purple", lat: 18.6279, lng: 73.8003, kmFromStart: 0, popularity: 0.85, landmarks: ["PCMC HQ", "Pimpri Chowk", "Pimpri Railway Station"] },
  { id: "sant-tukaram-nagar", name: "Sant Tukaram Nagar", line: "purple", lat: 18.6207, lng: 73.8060, kmFromStart: 1.1, popularity: 0.5, landmarks: ["Dr. D.Y. Patil Hospital", "YCM Hospital"] },
  { id: "bhosari", name: "Bhosari (Nashik Phata)", line: "purple", lat: 18.6115, lng: 73.8136, kmFromStart: 2.3, popularity: 0.65, landmarks: ["Nashik Phata flyover", "Bhosari MIDC"] },
  { id: "kasarwadi", name: "Kasarwadi", line: "purple", lat: 18.6021, lng: 73.8198, kmFromStart: 3.5, popularity: 0.45, landmarks: ["Kasarwadi Railway Station"] },
  { id: "phugewadi", name: "Phugewadi", line: "purple", lat: 18.5934, lng: 73.8258, kmFromStart: 4.6, popularity: 0.4, landmarks: ["Phugewadi village"] },
  { id: "dapodi", name: "Dapodi", line: "purple", lat: 18.5827, lng: 73.8334, kmFromStart: 5.9, popularity: 0.45, landmarks: ["Dapodi Railway Station", "CME"] },
  { id: "bopodi", name: "Bopodi", line: "purple", lat: 18.5746, lng: 73.8381, kmFromStart: 7.0, popularity: 0.4, landmarks: ["Bopodi Chowk", "Harris Bridge"] },
  { id: "khadki", name: "Khadki", line: "purple", lat: 18.5634, lng: 73.8428, kmFromStart: 8.3, popularity: 0.5, landmarks: ["Khadki Railway Station", "Ammunition Factory"] },
  { id: "range-hill", name: "Range Hill", line: "purple", lat: 18.5490, lng: 73.8403, kmFromStart: 10.1, popularity: 0.45, landmarks: ["Range Hill Depot", "Bhosale Nagar"] },
  { id: "shivajinagar", name: "Shivajinagar", line: "purple", lat: 18.5316, lng: 73.8471, kmFromStart: 12.2, underground: true, popularity: 0.95, landmarks: ["Shivajinagar ST Bus Stand", "Shivajinagar Railway Station", "Line 3 interchange"] },
  { id: "civil-court", name: "Civil Court (District Court)", line: "purple", lat: 18.5272, lng: 73.8531, kmFromStart: 13.1, underground: true, interchange: true, popularity: 1.0, landmarks: ["Purple ⇄ Aqua interchange", "District Court", "One of India's deepest stations (~33 m)"] },
  { id: "budhwar-peth", name: "Budhwar Peth", line: "purple", lat: 18.5182, lng: 73.8557, kmFromStart: 14.3, underground: true, popularity: 0.75, landmarks: ["Shaniwar Wada", "Dagdusheth Ganpati", "Laxmi Road"] },
  { id: "mandai", name: "Mandai", line: "purple", lat: 18.5116, lng: 73.8568, kmFromStart: 15.2, underground: true, popularity: 0.7, landmarks: ["Mahatma Phule Mandai", "Tulshibaug"] },
  { id: "swargate", name: "Swargate", line: "purple", lat: 18.5019, lng: 73.8586, kmFromStart: 16.59, underground: true, popularity: 0.95, landmarks: ["Swargate ST Bus Stand", "PMPML hub", "Multimodal hub"] },
];

// Aqua Line – west to east (fully elevated)
export const AQUA_STATIONS: Station[] = [
  { id: "vanaz", name: "Vanaz", line: "aqua", lat: 18.5074, lng: 73.8072, kmFromStart: 0, popularity: 0.8, landmarks: ["Kothrud", "Hill View Park Car Depot", "Paud Road"] },
  { id: "anand-nagar", name: "Anand Nagar", line: "aqua", lat: 18.5078, lng: 73.8156, kmFromStart: 1.0, popularity: 0.45, landmarks: ["Kothrud Bus Depot", "Karve Road"] },
  { id: "ideal-colony", name: "Ideal Colony", line: "aqua", lat: 18.5089, lng: 73.8222, kmFromStart: 1.9, popularity: 0.45, landmarks: ["Ideal Colony", "MIT WPU"] },
  { id: "nal-stop", name: "Nal Stop", line: "aqua", lat: 18.5097, lng: 73.8302, kmFromStart: 2.9, popularity: 0.6, landmarks: ["Nal Stop Chowk", "Law College Road"] },
  { id: "garware-college", name: "Garware College", line: "aqua", lat: 18.5131, lng: 73.8371, kmFromStart: 3.8, popularity: 0.6, landmarks: ["MES Garware College", "Karve Road"] },
  { id: "deccan-gymkhana", name: "Deccan Gymkhana", line: "aqua", lat: 18.5173, lng: 73.8418, kmFromStart: 4.7, popularity: 0.85, landmarks: ["FC Road", "JM Road", "Deccan bus stand"] },
  { id: "sambhaji-udyan", name: "Chhatrapati Sambhaji Udyan", line: "aqua", lat: 18.5206, lng: 73.8457, kmFromStart: 5.4, popularity: 0.55, landmarks: ["Sambhaji Park", "JM Road"] },
  { id: "pmc", name: "PMC", line: "aqua", lat: 18.5246, lng: 73.8497, kmFromStart: 6.1, popularity: 0.7, landmarks: ["Pune Municipal Corporation", "Shivajinagar ST stand (walk)"] },
  { id: "civil-court", name: "Civil Court (District Court)", line: "aqua", lat: 18.5272, lng: 73.8531, kmFromStart: 6.8, interchange: true, popularity: 1.0, landmarks: ["Purple ⇄ Aqua interchange"] },
  { id: "mangalwar-peth", name: "Mangalwar Peth", line: "aqua", lat: 18.5291, lng: 73.8602, kmFromStart: 7.6, popularity: 0.55, landmarks: ["Kasba Peth", "Sangam Bridge"] },
  { id: "pune-railway-station", name: "Pune Railway Station", line: "aqua", lat: 18.5290, lng: 73.8715, kmFromStart: 8.8, popularity: 0.95, landmarks: ["Pune Junction", "Sassoon Hospital", "PMPML stand"] },
  { id: "ruby-hall", name: "Ruby Hall Clinic", line: "aqua", lat: 18.5312, lng: 73.8777, kmFromStart: 9.6, popularity: 0.7, landmarks: ["Ruby Hall Clinic", "Jehangir Hospital", "Dhole Patil Road"] },
  { id: "bund-garden", name: "Bund Garden", line: "aqua", lat: 18.5362, lng: 73.8835, kmFromStart: 10.6, popularity: 0.65, landmarks: ["Bund Garden", "Koregaon Park (walk)"] },
  { id: "yerawada", name: "Yerawada", line: "aqua", lat: 18.5452, lng: 73.8884, kmFromStart: 11.8, popularity: 0.6, landmarks: ["Yerawada", "Aga Khan Palace (walk)"] },
  { id: "kalyani-nagar", name: "Kalyani Nagar", line: "aqua", lat: 18.5493, lng: 73.9001, kmFromStart: 13.2, popularity: 0.7, landmarks: ["Kalyani Nagar", "Nagar Road"] },
  { id: "ramwadi", name: "Ramwadi", line: "aqua", lat: 18.5557, lng: 73.9084, kmFromStart: 14.66, popularity: 0.85, landmarks: ["Ramwadi", "Viman Nagar (walk/feeder)", "Pune Airport (last-mile)"] },
];

// Pink Line (Line 3) – planned/phased station list per PMRDA DPR (west to east)
export const PINK_STATIONS: Station[] = [
  { id: "maan", name: "Maan (Megapolis Circle)", line: "pink", lat: 18.5789, lng: 73.6818, kmFromStart: 0, popularity: 0.7, landmarks: ["Hinjawadi Phase 3"] },
  { id: "quadron", name: "Quadron", line: "pink", lat: 18.5840, lng: 73.6950, kmFromStart: 1.5, popularity: 0.5, landmarks: ["Hinjawadi Phase 2"] },
  { id: "infosys-ph2", name: "Infosys Phase II", line: "pink", lat: 18.5880, lng: 73.7050, kmFromStart: 2.6, popularity: 0.7, landmarks: ["Infosys campus"] },
  { id: "dohler", name: "Dohler", line: "pink", lat: 18.5905, lng: 73.7150, kmFromStart: 3.6, popularity: 0.4, landmarks: [] },
  { id: "wipro", name: "Wipro", line: "pink", lat: 18.5920, lng: 73.7240, kmFromStart: 4.6, popularity: 0.7, landmarks: ["Wipro Circle"] },
  { id: "pall-india", name: "Pall India", line: "pink", lat: 18.5920, lng: 73.7330, kmFromStart: 5.5, popularity: 0.4, landmarks: [] },
  { id: "shivaji-chowk", name: "Shivaji Chowk", line: "pink", lat: 18.5920, lng: 73.7420, kmFromStart: 6.4, popularity: 0.6, landmarks: ["Hinjawadi Phase 1"] },
  { id: "hinjawadi", name: "Hinjawadi", line: "pink", lat: 18.5935, lng: 73.7520, kmFromStart: 7.4, popularity: 0.8, landmarks: ["Hinjawadi village"] },
  { id: "wakad-chowk", name: "Wakad Chowk", line: "pink", lat: 18.5960, lng: 73.7640, kmFromStart: 8.7, popularity: 0.8, landmarks: ["Mumbai–Bengaluru Highway"] },
  { id: "balewadi-stadium", name: "Balewadi Stadium", line: "pink", lat: 18.5790, lng: 73.7700, kmFromStart: 10.6, popularity: 0.6, landmarks: ["Shree Shiv Chhatrapati Sports Complex"] },
  { id: "nicmar", name: "NICMAR", line: "pink", lat: 18.5720, lng: 73.7745, kmFromStart: 11.5, popularity: 0.4, landmarks: [] },
  { id: "ram-nagar", name: "Ram Nagar", line: "pink", lat: 18.5650, lng: 73.7790, kmFromStart: 12.4, popularity: 0.4, landmarks: [] },
  { id: "laxmi-nagar", name: "Laxmi Nagar", line: "pink", lat: 18.5600, lng: 73.7830, kmFromStart: 13.2, popularity: 0.4, landmarks: [] },
  { id: "balewadi-phata", name: "Balewadi Phata", line: "pink", lat: 18.5560, lng: 73.7880, kmFromStart: 14.0, popularity: 0.6, landmarks: ["Baner Road"] },
  { id: "baner-gaon", name: "Baner Gaon", line: "pink", lat: 18.5540, lng: 73.7960, kmFromStart: 15.0, popularity: 0.5, landmarks: [] },
  { id: "baner", name: "Baner", line: "pink", lat: 18.5520, lng: 73.8050, kmFromStart: 16.0, popularity: 0.7, landmarks: ["Baner"] },
  { id: "iari", name: "Indian Agricultural Research Institute", line: "pink", lat: 18.5500, lng: 73.8130, kmFromStart: 17.0, popularity: 0.3, landmarks: [] },
  { id: "sakal-nagar", name: "Sakal Nagar", line: "pink", lat: 18.5480, lng: 73.8200, kmFromStart: 18.0, popularity: 0.4, landmarks: ["Baner Road"] },
  { id: "sppu", name: "Savitribai Phule Pune University", line: "pink", lat: 18.5460, lng: 73.8265, kmFromStart: 19.0, popularity: 0.8, landmarks: ["SPPU main gate", "University Circle"] },
  { id: "rbi", name: "RBI", line: "pink", lat: 18.5400, lng: 73.8350, kmFromStart: 20.2, popularity: 0.4, landmarks: ["Ganeshkhind Road"] },
  { id: "agriculture-college", name: "Agriculture College", line: "pink", lat: 18.5355, lng: 73.8410, kmFromStart: 21.2, popularity: 0.5, landmarks: ["College of Agriculture"] },
  { id: "shivajinagar-l3", name: "Shivajinagar (Line 3)", line: "pink", lat: 18.5318, lng: 73.8465, kmFromStart: 22.3, popularity: 0.9, landmarks: ["Purple Line interchange (walk)"] },
  { id: "civil-court-l3", name: "District Court (Line 3)", line: "pink", lat: 18.5274, lng: 73.8525, kmFromStart: 23.3, popularity: 0.9, landmarks: ["Purple/Aqua interchange via footbridge"] },
];

export const ALL_STATIONS: Station[] = [...PURPLE_STATIONS, ...AQUA_STATIONS];
export const OPERATIONAL_LINES: LineId[] = ["purple", "aqua"];

export const METRO_FACTS = {
  operator: "Maharashtra Metro Rail Corporation Ltd (Maha-Metro)",
  firstTrain: "06:00",
  lastTrain: "23:00",
  peakHeadwayMin: 7,
  offPeakHeadwayMin: 10,
  peakWindows: [
    [8, 11],
    [16, 20],
  ] as [number, number][],
  fareMin: 10,
  fareMax: 35,
  customerCare: "1800 270 5501",
  whatsappTicketing: "+91 94201 01990",
  officialWebsite: "https://www.punemetrorail.org/",
  inaugurated: "6 March 2022 (PCMC–Phugewadi & Vanaz–Garware College)",
  interchange: "Civil Court (District Court)",
  operationalKm: 31.25,
  operationalStations: 29,
  maxSpeedKmph: 80,
  ticketChannels: [
    "Official Pune Metro app (Android / iOS) – QR tickets",
    "WhatsApp ticketing: send 'Hi' to +91 94201 01990",
    "One Pune Card (NCMC) – tap-in / tap-out",
    "Station ticket counters & Ticket Vending Machines",
    "QR tickets via partner UPI apps (as announced by Maha-Metro)",
  ],
  accessibility: [
    "Lifts and escalators at every station",
    "Tactile guide paths for visually impaired commuters",
    "Wheelchair availability at station control rooms",
    "Reserved seating and priority boarding for elderly, women and PwD",
    "Ramps and level boarding between platform and train",
    "Accessible toilets at stations",
  ],
};

/** Official Purple/Aqua fare slab (₹10–₹35) by travelled distance (km). */
export function metroFare(distanceKm: number): number {
  if (distanceKm <= 2) return 10;
  if (distanceKm <= 4) return 20;
  if (distanceKm <= 8) return 25;
  if (distanceKm <= 12) return 30;
  return 35;
}

/** Pune RTA auto-rickshaw tariff effective 1 Sep 2026: ₹30 for first 1.5 km, ₹20/km after; +25% midnight–5am. */
export function autoFare(distanceKm: number, hour: number): number {
  const base = 30;
  const extra = Math.max(0, distanceKm - 1.5) * 20;
  const fare = base + extra;
  const night = hour < 5 || hour >= 24;
  return Math.round(night ? fare * 1.25 : fare);
}

/** App-cab estimate (Ola/Uber mini-class) – indicative, dynamic pricing applies. */
export function cabFare(distanceKm: number, minutes: number, surge = 1): number {
  return Math.round((55 + distanceKm * 14 + minutes * 1.5) * surge);
}

/** Bike-taxi estimate (Rapido-class) – indicative. */
export function bikeTaxiFare(distanceKm: number): number {
  return Math.round(Math.max(25, 20 + distanceKm * 8));
}

/** PMPML ordinary bus stage fare (approx. ₹5 per ~2 km stage, capped). */
export function busFare(distanceKm: number): number {
  const stages = Math.max(1, Math.ceil(distanceKm / 2));
  return Math.min(40, stages * 5);
}

/** Pune suburban local fare (Pune–Lonavala section, second class) – indicative. */
export function localTrainFare(distanceKm: number): number {
  if (distanceKm <= 10) return 10;
  if (distanceKm <= 25) return 15;
  return 20;
}

// Emission factors kg CO2e per passenger-km (indicative, CEA/IPCC-aligned values)
export const EMISSIONS_KG_PER_KM: Record<string, number> = {
  walk: 0,
  cycle: 0,
  bike: 0.055,
  auto: 0.07,
  taxi: 0.14,
  bus: 0.03,
  metro: 0.012,
  train: 0.01,
};

export interface Place {
  name: string;
  lat: number;
  lng: number;
  area: string;
  tags?: string[];
}

export const PLACES: Place[] = [
  { name: "Hinjawadi Phase 1 (Rajiv Gandhi Infotech Park)", lat: 18.5912, lng: 73.7389, area: "Hinjawadi", tags: ["IT park"] },
  { name: "Hinjawadi Phase 2 (Wipro Circle)", lat: 18.5880, lng: 73.7140, area: "Hinjawadi" },
  { name: "Hinjawadi Phase 3", lat: 18.5790, lng: 73.6960, area: "Hinjawadi" },
  { name: "Wakad", lat: 18.5975, lng: 73.7620, area: "Wakad" },
  { name: "Baner", lat: 18.5590, lng: 73.7868, area: "Baner" },
  { name: "Balewadi High Street", lat: 18.5700, lng: 73.7740, area: "Balewadi" },
  { name: "Aundh", lat: 18.5590, lng: 73.8075, area: "Aundh" },
  { name: "Pashan", lat: 18.5360, lng: 73.7920, area: "Pashan" },
  { name: "Bavdhan", lat: 18.5137, lng: 73.7760, area: "Bavdhan" },
  { name: "Chandani Chowk", lat: 18.5075, lng: 73.7780, area: "Bavdhan" },
  { name: "Kothrud", lat: 18.5074, lng: 73.8077, area: "Kothrud" },
  { name: "Karve Nagar", lat: 18.4917, lng: 73.8210, area: "Karve Nagar" },
  { name: "Warje", lat: 18.4830, lng: 73.8010, area: "Warje" },
  { name: "Sinhagad Road (Vadgaon Budruk)", lat: 18.4717, lng: 73.8276, area: "Sinhagad Road" },
  { name: "Dhayari", lat: 18.4530, lng: 73.8080, area: "Dhayari" },
  { name: "Katraj", lat: 18.4486, lng: 73.8585, area: "Katraj" },
  { name: "Rajiv Gandhi Zoological Park (Katraj Zoo)", lat: 18.4520, lng: 73.8640, area: "Katraj" },
  { name: "Dhankawadi", lat: 18.4660, lng: 73.8530, area: "Dhankawadi" },
  { name: "Bibwewadi", lat: 18.4800, lng: 73.8640, area: "Bibwewadi" },
  { name: "Kondhwa", lat: 18.4700, lng: 73.8880, area: "Kondhwa" },
  { name: "NIBM Road", lat: 18.4780, lng: 73.9020, area: "Kondhwa" },
  { name: "Undri", lat: 18.4600, lng: 73.9200, area: "Undri" },
  { name: "Hadapsar", lat: 18.5089, lng: 73.9260, area: "Hadapsar" },
  { name: "Magarpatta City", lat: 18.5156, lng: 73.9290, area: "Hadapsar" },
  { name: "Amanora Park Town", lat: 18.5190, lng: 73.9400, area: "Hadapsar" },
  { name: "Seasons Mall", lat: 18.5120, lng: 73.9330, area: "Magarpatta" },
  { name: "Wagholi", lat: 18.5800, lng: 73.9800, area: "Wagholi" },
  { name: "Kharadi (EON IT Park)", lat: 18.5515, lng: 73.9500, area: "Kharadi" },
  { name: "Viman Nagar", lat: 18.5679, lng: 73.9143, area: "Viman Nagar" },
  { name: "Phoenix Marketcity", lat: 18.5620, lng: 73.9168, area: "Viman Nagar" },
  { name: "Pune Airport (Lohegaon)", lat: 18.5822, lng: 73.9197, area: "Lohegaon", tags: ["airport"] },
  { name: "Symbiosis Viman Nagar", lat: 18.5690, lng: 73.9150, area: "Viman Nagar" },
  { name: "Koregaon Park", lat: 18.5362, lng: 73.8939, area: "Koregaon Park" },
  { name: "Aga Khan Palace", lat: 18.5523, lng: 73.9017, area: "Yerawada" },
  { name: "Camp (MG Road)", lat: 18.5160, lng: 73.8780, area: "Camp" },
  { name: "Swargate", lat: 18.5019, lng: 73.8586, area: "Swargate" },
  { name: "Shaniwar Wada", lat: 18.5195, lng: 73.8553, area: "Shaniwar Peth" },
  { name: "Dagdusheth Halwai Ganpati", lat: 18.5165, lng: 73.8560, area: "Budhwar Peth" },
  { name: "Raja Dinkar Kelkar Museum", lat: 18.5105, lng: 73.8545, area: "Shukrawar Peth" },
  { name: "Deccan Gymkhana", lat: 18.5173, lng: 73.8418, area: "Deccan" },
  { name: "FC Road (Fergusson College)", lat: 18.5236, lng: 73.8410, area: "Deccan" },
  { name: "JM Road", lat: 18.5225, lng: 73.8470, area: "Deccan" },
  { name: "Shivajinagar", lat: 18.5308, lng: 73.8475, area: "Shivajinagar" },
  { name: "COEP Technological University", lat: 18.5296, lng: 73.8565, area: "Shivajinagar" },
  { name: "Pune Railway Station (Pune Junction)", lat: 18.5286, lng: 73.8743, area: "Station Area" },
  { name: "Sassoon General Hospital", lat: 18.5290, lng: 73.8720, area: "Station Area" },
  { name: "Ruby Hall Clinic", lat: 18.5310, lng: 73.8770, area: "Dhole Patil Road" },
  { name: "Savitribai Phule Pune University", lat: 18.5529, lng: 73.8247, area: "Ganeshkhind" },
  { name: "Pavilion Mall (SB Road)", lat: 18.5330, lng: 73.8300, area: "Senapati Bapat Road" },
  { name: "Westend Mall Aundh", lat: 18.5600, lng: 73.8090, area: "Aundh" },
  { name: "Deenanath Mangeshkar Hospital", lat: 18.5030, lng: 73.8290, area: "Erandwane" },
  { name: "MIT WPU Kothrud", lat: 18.5020, lng: 73.8200, area: "Kothrud" },
  { name: "Pimpri", lat: 18.6280, lng: 73.8000, area: "Pimpri" },
  { name: "Chinchwad", lat: 18.6450, lng: 73.7950, area: "Chinchwad" },
  { name: "Akurdi", lat: 18.6480, lng: 73.7810, area: "Akurdi" },
  { name: "Nigdi (Bhakti Shakti Chowk)", lat: 18.6530, lng: 73.7670, area: "Nigdi" },
  { name: "Bhosari MIDC", lat: 18.6300, lng: 73.8500, area: "Bhosari" },
  { name: "Moshi", lat: 18.6750, lng: 73.8470, area: "Moshi" },
  { name: "Chakan", lat: 18.7606, lng: 73.8636, area: "Chakan" },
  { name: "Talegaon Dabhade", lat: 18.7350, lng: 73.6750, area: "Talegaon" },
  { name: "Yerawada", lat: 18.5500, lng: 73.8800, area: "Yerawada" },
  { name: "Kalyani Nagar", lat: 18.5480, lng: 73.9030, area: "Kalyani Nagar" },
  { name: "Dhanori", lat: 18.5920, lng: 73.9080, area: "Dhanori" },
  { name: "Vishrantwadi", lat: 18.5790, lng: 73.8830, area: "Vishrantwadi" },
  { name: "Mundhwa", lat: 18.5330, lng: 73.9280, area: "Mundhwa" },
  { name: "Keshav Nagar", lat: 18.5350, lng: 73.9450, area: "Mundhwa" },
  { name: "Manjri", lat: 18.5110, lng: 73.9700, area: "Manjri" },
  { name: "Pune-Okayama Friendship Garden", lat: 18.4930, lng: 73.8380, area: "Sinhagad Road" },
  { name: "Khadki", lat: 18.5634, lng: 73.8428, area: "Khadki" },
  { name: "Dapodi", lat: 18.5827, lng: 73.8334, area: "Dapodi" },
  { name: "Bopodi", lat: 18.5746, lng: 73.8381, area: "Bopodi" },
  { name: "Vanaz (Kothrud Depot)", lat: 18.5074, lng: 73.8072, area: "Kothrud" },
  { name: "Ramwadi", lat: 18.5557, lng: 73.9084, area: "Ramwadi" },
  { name: "Pune Cantonment (Camp)", lat: 18.5130, lng: 73.8800, area: "Camp" },
];

export interface RailStation {
  name: string;
  lat: number;
  lng: number;
  kmFromPune: number;
}

// Pune–Lonavala suburban (EMU local) section – Central Railway
export const SUBURBAN_STATIONS: RailStation[] = [
  { name: "Pune Junction", lat: 18.5286, lng: 73.8743, kmFromPune: 0 },
  { name: "Shivajinagar", lat: 18.5308, lng: 73.8475, kmFromPune: 3 },
  { name: "Khadki", lat: 18.5633, lng: 73.8420, kmFromPune: 7 },
  { name: "Dapodi", lat: 18.5826, lng: 73.8333, kmFromPune: 10 },
  { name: "Kasarwadi", lat: 18.6020, lng: 73.8197, kmFromPune: 12 },
  { name: "Pimpri", lat: 18.6290, lng: 73.8010, kmFromPune: 16 },
  { name: "Chinchwad", lat: 18.6440, lng: 73.7930, kmFromPune: 19 },
  { name: "Akurdi", lat: 18.6480, lng: 73.7790, kmFromPune: 21 },
  { name: "Dehu Road", lat: 18.6850, lng: 73.7520, kmFromPune: 26 },
  { name: "Begdewadi", lat: 18.7000, lng: 73.7300, kmFromPune: 29 },
  { name: "Ghorawadi", lat: 18.7150, lng: 73.7050, kmFromPune: 32 },
  { name: "Talegaon", lat: 18.7350, lng: 73.6750, kmFromPune: 35 },
  { name: "Vadgaon", lat: 18.7470, lng: 73.6400, kmFromPune: 39 },
  { name: "Kanhe", lat: 18.7520, lng: 73.5960, kmFromPune: 44 },
  { name: "Kamshet", lat: 18.7600, lng: 73.5500, kmFromPune: 49 },
  { name: "Malavli", lat: 18.7530, lng: 73.4800, kmFromPune: 57 },
  { name: "Lonavala", lat: 18.7546, lng: 73.4062, kmFromPune: 64 },
];

export interface Corridor {
  id: string;
  name: string;
  from: [number, number];
  to: [number, number];
  /** base congestion weight 0..1 */
  weight: number;
  lengthKm: number;
}

export const CORRIDORS: Corridor[] = [
  { id: "hinjawadi-wakad", name: "Hinjawadi – Wakad (Mumbai–Bengaluru Hwy)", from: [18.5912, 73.7389], to: [18.5975, 73.762], weight: 0.95, lengthKm: 4.5 },
  { id: "nagar-road", name: "Nagar Road (Yerawada – Kharadi)", from: [18.5452, 73.8884], to: [18.5515, 73.95], weight: 0.9, lengthKm: 7 },
  { id: "solapur-road", name: "Solapur Road (Hadapsar)", from: [18.5019, 73.8586], to: [18.5089, 73.926], weight: 0.85, lengthKm: 7.5 },
  { id: "karve-road", name: "Karve Road (Kothrud – Deccan)", from: [18.5074, 73.8072], to: [18.5173, 73.8418], weight: 0.8, lengthKm: 4 },
  { id: "sinhagad-road", name: "Sinhagad Road", from: [18.4717, 73.8276], to: [18.5019, 73.8586], weight: 0.85, lengthKm: 6 },
  { id: "satara-road", name: "Satara Road (Swargate – Katraj)", from: [18.5019, 73.8586], to: [18.4486, 73.8585], weight: 0.8, lengthKm: 6 },
  { id: "old-mumbai-hwy", name: "Old Pune–Mumbai Hwy (Dapodi – Nigdi)", from: [18.5827, 73.8334], to: [18.653, 73.767], weight: 0.85, lengthKm: 11 },
  { id: "baner-road", name: "Baner Road", from: [18.5529, 73.8247], to: [18.559, 73.7868], weight: 0.8, lengthKm: 5 },
  { id: "paud-road", name: "Paud Road (Chandani Chowk – Kothrud)", from: [18.5075, 73.778], to: [18.5074, 73.8072], weight: 0.7, lengthKm: 3.5 },
  { id: "university-road", name: "University Road (Shivajinagar – Aundh)", from: [18.5316, 73.8471], to: [18.559, 73.8075], weight: 0.75, lengthKm: 5 },
  { id: "airport-road", name: "Airport Road (Yerawada – Lohegaon)", from: [18.5452, 73.8884], to: [18.5822, 73.9197], weight: 0.7, lengthKm: 6 },
  { id: "jm-fc", name: "JM Road / FC Road", from: [18.5173, 73.8418], to: [18.5316, 73.8471], weight: 0.65, lengthKm: 2.5 },
];

export const EMERGENCY_NUMBERS = [
  { label: "National Emergency (ERSS)", number: "112", note: "Police / Fire / Ambulance – single number" },
  { label: "Police", number: "100" },
  { label: "Fire", number: "101" },
  { label: "Ambulance", number: "108", note: "Maharashtra Emergency Medical Services" },
  { label: "Women Helpline", number: "1091" },
  { label: "Women Helpline (Domestic abuse)", number: "181" },
  { label: "Childline", number: "1098" },
  { label: "Senior Citizen Helpline", number: "14567" },
  { label: "Disaster Management (NDMA)", number: "1078" },
  { label: "Pune Metro Customer Care", number: "1800 270 5501", note: "Maha-Metro toll-free" },
  { label: "Pune Metro WhatsApp Tickets", number: "+91 94201 01990", note: "Send 'Hi' to book" },
];

export const REPORT_TYPES = [
  { id: "broken_road", label: "Broken road / pothole", icon: "🕳️" },
  { id: "missing_bus", label: "Missing / delayed bus", icon: "🚌" },
  { id: "overcrowding", label: "Overcrowding", icon: "👥" },
  { id: "blocked_footpath", label: "Blocked footpath", icon: "🚧" },
  { id: "broken_streetlight", label: "Broken streetlight", icon: "💡" },
  { id: "unsafe_location", label: "Unsafe location", icon: "⚠️" },
  { id: "incorrect_info", label: "Incorrect transport info", icon: "ℹ️" },
  { id: "waterlogging", label: "Waterlogging / flooding", icon: "🌊" },
  { id: "accident", label: "Accident", icon: "🚨" },
  { id: "accessibility", label: "Accessibility barrier (lift/ramp)", icon: "♿" },
];

export const PUNE_CENTER: [number, number] = [18.5204, 73.8567];

export function stationsOfLine(line: LineId): Station[] {
  if (line === "purple") return PURPLE_STATIONS;
  if (line === "aqua") return AQUA_STATIONS;
  return PINK_STATIONS;
}

export function findStation(id: string): Station | undefined {
  return ALL_STATIONS.find((s) => s.id === id);
}

export function isPeakHour(hour: number): boolean {
  return METRO_FACTS.peakWindows.some(([a, b]) => hour >= a && hour < b);
}
