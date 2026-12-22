import { compactEVs } from './compactEVs';
import type { VehicleReference } from './types';

const commonsPhoto = (fileName: string) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(fileName)}?width=1200`;
const commonsCredit = (fileName: string) => `Wikimedia Commons photo: ${fileName}`;

const models2026: VehicleReference[] = [
  {
    id: 'crv', make: 'Honda', model: 'CR-V', name: 'Honda CR-V', year: 2026, bodyStyle: 'Compact SUV', msrp: 36975,
    drivetrain: 'AWD', powertrain: 'Hybrid', seats: 5, cargoLitres: 1028, fuelEfficiency: 'from 6.4 L/100km hybrid', towingKg: 680,
    spaceScore: 95, winterScore: 80, valueScore: 85,
    reliabilityScore: 82, efficiencyScore: 87, safetyScore: 88, comfortScore: 90,
    highlights: ['Roomy rear seat and cargo area', 'Hybrid option', 'Strong family ergonomics'],
    tradeoffs: ['AWD trims increase price', 'Less winter-specialized than Subaru'],
    manufacturerUrl: 'https://www.honda.ca/en/crv', imageUrl: commonsPhoto('2023 Honda CR-V EL 4WD.jpg'), photoCredit: commonsCredit('2023 Honda CR-V EL 4WD.jpg'),
  },
  {
    id: 'rav4', make: 'Toyota', model: 'RAV4', name: 'Toyota RAV4', year: 2026, bodyStyle: 'Compact SUV', msrp: 37500,
    drivetrain: 'AWD', powertrain: 'Hybrid', seats: 5, cargoLitres: 1059, fuelEfficiency: 'hybrid-focused lineup', towingKg: 680,
    spaceScore: 75, winterScore: 90, valueScore: 95,
    reliabilityScore: 92, efficiencyScore: 97, safetyScore: 82, comfortScore: 85,
    highlights: ['All-hybrid direction', 'Excellent resale reputation', 'Broad trim availability'],
    tradeoffs: ['Rear-seat room trails the CR-V', 'High demand can affect availability'],
    manufacturerUrl: 'https://www.toyota.ca/en/vehicles/rav4/overview/', imageUrl: commonsPhoto('23 Toyota RAV4 LE.jpg'), photoCredit: commonsCredit('23 Toyota RAV4 LE.jpg'),
  },
  {
    id: 'forester', make: 'Subaru', model: 'Forester', name: 'Subaru Forester', year: 2026, bodyStyle: 'Compact SUV', msrp: 34195,
    drivetrain: 'AWD', powertrain: 'Gas', seats: 5, cargoLitres: 838, fuelEfficiency: 'standard AWD', towingKg: 680,
    spaceScore: 85, winterScore: 98, valueScore: 90,
    reliabilityScore: 94, efficiencyScore: 92, safetyScore: 92, comfortScore: 88,
    highlights: ['Standard symmetrical AWD', 'Great visibility', 'Available hybrid'],
    tradeoffs: ['CVT feel is not for everyone', 'Cargo shape is practical but not class-largest'],
    manufacturerUrl: 'https://m.subaru.ca/2026Forester', imageUrl: commonsPhoto('2023 Subaru Forester Sport, front 3.24.23.jpg'), photoCredit: commonsCredit('2023 Subaru Forester Sport, front 3.24.23.jpg'),
  },
  {
    id: 'cx5', make: 'Mazda', model: 'CX-5', name: 'Mazda CX-5', year: 2026, bodyStyle: 'Compact SUV', msrp: 33900,
    drivetrain: 'AWD', powertrain: 'Gas', seats: 5, cargoLitres: 871, fuelEfficiency: '2.5L AWD', towingKg: 907,
    spaceScore: 76, winterScore: 86, valueScore: 84,
    reliabilityScore: 85, efficiencyScore: 86, safetyScore: 81, comfortScore: 80,
    highlights: ['Premium-feeling cabin', 'Standard AWD', 'Engaging steering'],
    tradeoffs: ['Less cargo volume than CR-V/RAV4', 'Hybrid not yet broadly available'],
    manufacturerUrl: 'https://www.mazda.ca/en/vehicles/cx-5/', imageUrl: commonsPhoto('Mazda CX-5 Newground 1X7A6786 (cropped).jpg'), photoCredit: commonsCredit('Mazda CX-5 Newground 1X7A6786 (cropped).jpg'),
  },
  {
    id: 'tucson', make: 'Hyundai', model: 'Tucson', name: 'Hyundai Tucson', year: 2026, bodyStyle: 'Compact SUV', msrp: 34599,
    drivetrain: 'AWD', powertrain: 'Hybrid', seats: 5, cargoLitres: 1095, fuelEfficiency: 'hybrid available', towingKg: 907,
    spaceScore: 90, winterScore: 84, valueScore: 88,
    reliabilityScore: 86, efficiencyScore: 90, safetyScore: 87, comfortScore: 89,
    highlights: ['Excellent cargo room', 'Long warranty', 'Hybrid availability'],
    tradeoffs: ['Controls may feel tech-heavy', 'Resale trails Toyota/Honda'],
    manufacturerUrl: 'https://www.hyundaicanada.com/en/showroom/2026/tucson', imageUrl: commonsPhoto('2022 Hyundai Tucson Hybrid.jpg'), photoCredit: commonsCredit('2022 Hyundai Tucson Hybrid.jpg'),
  },
  {
    id: 'sportage', make: 'Kia', model: 'Sportage', name: 'Kia Sportage', year: 2026, bodyStyle: 'Compact SUV', msrp: 33295,
    drivetrain: 'AWD', powertrain: 'Hybrid', seats: 5, cargoLitres: 1121, fuelEfficiency: 'hybrid available', towingKg: 907,
    spaceScore: 91, winterScore: 83, valueScore: 89,
    reliabilityScore: 86, efficiencyScore: 91, safetyScore: 87, comfortScore: 90,
    highlights: ['Large cargo hold', 'Strong feature value', 'Hybrid/PHEV availability'],
    tradeoffs: ['Polarizing exterior styling', 'Dealer inventory varies'],
    manufacturerUrl: 'https://www.kia.ca/en/vehicles/sportage/2026', imageUrl: commonsPhoto('2023 Kia Sportage Hybrid.jpg'), photoCredit: commonsCredit('2023 Kia Sportage Hybrid.jpg'),
  },
  {
    id: 'rogue', make: 'Nissan', model: 'Rogue', name: 'Nissan Rogue', year: 2026, bodyStyle: 'Compact SUV', msrp: 33648,
    drivetrain: 'AWD', powertrain: 'Gas', seats: 5, cargoLitres: 1033, fuelEfficiency: 'VC-Turbo available', towingKg: 680,
    spaceScore: 84, winterScore: 82, valueScore: 83,
    reliabilityScore: 82, efficiencyScore: 85, safetyScore: 83, comfortScore: 84,
    highlights: ['Comfortable ride', 'Family-friendly rear doors', 'Useful cargo floor'],
    tradeoffs: ['No mainstream hybrid in Canada', 'CVT long-term preferences vary'],
    manufacturerUrl: 'https://www.nissan.ca/vehicles/crossovers-suvs/rogue.html', imageUrl: commonsPhoto('2021 Nissan Rogue.jpg'), photoCredit: commonsCredit('2021 Nissan Rogue.jpg'),
  },
  {
    id: 'escape', make: 'Ford', model: 'Escape', name: 'Ford Escape', year: 2026, bodyStyle: 'Compact SUV', msrp: 34999,
    drivetrain: 'AWD', powertrain: 'Plug-in Hybrid', seats: 5, cargoLitres: 974, fuelEfficiency: 'hybrid and PHEV available', towingKg: 680,
    spaceScore: 78, winterScore: 80, valueScore: 82,
    reliabilityScore: 81, efficiencyScore: 84, safetyScore: 79, comfortScore: 80,
    highlights: ['PHEV option', 'Comfortable daily driver', 'Frequent incentives'],
    tradeoffs: ['Interior feels less premium', 'PHEV is typically FWD'],
    manufacturerUrl: 'https://www.ford.ca/suvs/escape/', imageUrl: commonsPhoto('2020 Ford Escape Hybrid front NYIAS 2019.jpg'), photoCredit: commonsCredit('2020 Ford Escape Hybrid front NYIAS 2019.jpg'),
  },
  {
    id: 'equinox', make: 'Chevrolet', model: 'Equinox', name: 'Chevrolet Equinox', year: 2026, bodyStyle: 'Compact SUV', msrp: 33499,
    drivetrain: 'AWD', powertrain: 'Gas', seats: 5, cargoLitres: 845, fuelEfficiency: '1.5L turbo', towingKg: 680,
    spaceScore: 79, winterScore: 81, valueScore: 86,
    reliabilityScore: 84, efficiencyScore: 88, safetyScore: 80, comfortScore: 82,
    highlights: ['Simple controls', 'Good incentives', 'Available AWD'],
    tradeoffs: ['No hybrid option', 'Cargo trails leaders'],
    manufacturerUrl: 'https://www.chevrolet.ca/en/suvs/equinox', imageUrl: commonsPhoto('2022 Chevrolet Equinox LT (facelift), front 7.2.22.jpg'), photoCredit: commonsCredit('2022 Chevrolet Equinox LT (facelift), front 7.2.22.jpg'),
  },
  {
    id: 'tiguan', make: 'Volkswagen', model: 'Tiguan', name: 'Volkswagen Tiguan', year: 2026, bodyStyle: 'Compact SUV', msrp: 39995,
    drivetrain: 'AWD', powertrain: 'Gas', seats: 5, cargoLitres: 1065, fuelEfficiency: '2.0L turbo AWD', towingKg: 680,
    spaceScore: 88, winterScore: 85, valueScore: 78,
    reliabilityScore: 82, efficiencyScore: 80, safetyScore: 86, comfortScore: 83,
    highlights: ['European road feel', 'Spacious cabin', 'Standard safety tech'],
    tradeoffs: ['Higher starting price', 'No hybrid option'],
    manufacturerUrl: 'https://www.volkswagen.ca/en/models/tiguan.html', imageUrl: commonsPhoto('Volkswagen Tiguan 2.0 TDI (2022) (53957630118).jpg'), photoCredit: commonsCredit('Volkswagen Tiguan 2.0 TDI (2022) (53957630118).jpg'),
  },
  {
    id: 'outback', make: 'Subaru', model: 'Outback', name: 'Subaru Outback', year: 2026, bodyStyle: 'Wagon', msrp: 34995,
    drivetrain: 'AWD', powertrain: 'Gas', seats: 5, cargoLitres: 920, fuelEfficiency: 'standard AWD', towingKg: 1225,
    spaceScore: 86, winterScore: 99, valueScore: 87,
    reliabilityScore: 93, efficiencyScore: 89, safetyScore: 92, comfortScore: 86,
    highlights: ['Excellent winter traction', 'Low roof for loading', 'Great road-trip comfort'],
    tradeoffs: ['Wagon shape is not for everyone', 'Longer footprint'],
    manufacturerUrl: 'https://www.subaru.ca/outback', imageUrl: commonsPhoto('2023 Subaru Outback Premium, front right, 09-09-2023.jpg'), photoCredit: commonsCredit('2023 Subaru Outback Premium, front right, 09-09-2023.jpg'),
  },
  {
    id: 'sorento', make: 'Kia', model: 'Sorento', name: 'Kia Sorento', year: 2026, bodyStyle: 'Midsize SUV', msrp: 41995,
    drivetrain: 'AWD', powertrain: 'Hybrid', seats: 6, cargoLitres: 1067, fuelEfficiency: 'hybrid available', towingKg: 1588,
    spaceScore: 94, winterScore: 84, valueScore: 80,
    reliabilityScore: 82, efficiencyScore: 82, safetyScore: 89, comfortScore: 87,
    highlights: ['Occasional third row', 'Hybrid availability', 'Strong feature list'],
    tradeoffs: ['Costs more than compact SUVs', 'Third row best for kids'],
    manufacturerUrl: 'https://www.kia.ca/en/vehicles/sorento/2026', imageUrl: commonsPhoto('2021 Kia Sorento SX AWD, front 1.14.20.jpg'), photoCredit: commonsCredit('2021 Kia Sorento SX AWD, front 1.14.20.jpg'),
  },

  {
    id: 'cx70', make: 'Mazda', model: 'CX-70', name: 'Mazda CX-70', year: 2026, bodyStyle: 'Midsize SUV', msrp: 49750,
    drivetrain: 'AWD', powertrain: 'Hybrid', seats: 5, cargoLitres: 1131, fuelEfficiency: 'mild hybrid and PHEV available', towingKg: 2268,
    spaceScore: 88, winterScore: 88, valueScore: 79,
    reliabilityScore: 84, efficiencyScore: 82, safetyScore: 88, comfortScore: 91,
    highlights: ['Wide two-row cabin', 'Standard AWD', 'Upscale interior and strong towing'],
    tradeoffs: ['Higher price than compact SUVs', 'No third row despite large footprint'],
    manufacturerUrl: 'https://www.mazda.ca/en/vehicles/cx-70/', imageUrl: commonsPhoto('2025 Mazda CX-70 PHEV Premium Plus (United States) front view.png'), photoCredit: commonsCredit('2025 Mazda CX-70 PHEV Premium Plus (United States) front view.png'),
    hasHeatedRearSeats: true, hasMemorySeats: true, hasSpareTire: false, hasCvt: false, physicalClimateControls: true,
    trimOptions: [
      { name: 'GS-L MHEV', price: 49750, powertrain: 'Hybrid', drivetrain: 'AWD', keyFeatures: ['Standard AWD', 'Inline-six mild hybrid', 'Heated front seats'] },
      { name: 'GT PHEV', price: 58450, powertrain: 'Plug-in Hybrid', drivetrain: 'AWD', keyFeatures: ['Plug-in hybrid range', 'Premium audio', 'Power liftgate'] },
      { name: 'Signature MHEV', price: 61950, powertrain: 'Hybrid', drivetrain: 'AWD', keyFeatures: ['Nappa leather', 'Memory seating', 'Heated rear seats'] },
    ],
  },
  {
    id: 'cx90', make: 'Mazda', model: 'CX-90', name: 'Mazda CX-90', year: 2026, bodyStyle: 'Midsize SUV', msrp: 49900,
    drivetrain: 'AWD', powertrain: 'Plug-in Hybrid', seats: 7, cargoLitres: 1135, fuelEfficiency: 'inline-six mild hybrid or PHEV', towingKg: 2268,
    spaceScore: 91, winterScore: 88, valueScore: 78,
    reliabilityScore: 83, efficiencyScore: 83, safetyScore: 89, comfortScore: 91,
    highlights: ['Three rows', 'Premium cabin', 'PHEV option and strong towing'],
    tradeoffs: ['Third row is tighter than Palisade/Telluride', 'Premium trims get expensive'],
    manufacturerUrl: 'https://www.mazda.ca/en/vehicles/cx-90/', imageUrl: commonsPhoto('2024 Mazda CX-90 PHEV Premium in Rhodium White Metallic, front left.jpg'), photoCredit: commonsCredit('2024 Mazda CX-90 PHEV Premium in Rhodium White Metallic, front left.jpg'),
    hasHeatedRearSeats: true, hasMemorySeats: true, hasSpareTire: false, hasCvt: false, physicalClimateControls: true,
    trimOptions: [
      { name: 'GS-L MHEV', price: 49900, powertrain: 'Hybrid', drivetrain: 'AWD', keyFeatures: ['Three-row seating', 'Inline-six mild hybrid', 'Panoramic display'] },
      { name: 'GT PHEV', price: 59950, powertrain: 'Plug-in Hybrid', drivetrain: 'AWD', keyFeatures: ['Plug-in hybrid powertrain', 'Captain chairs', 'Premium audio'] },
      { name: 'Signature MHEV', price: 63950, powertrain: 'Hybrid', drivetrain: 'AWD', keyFeatures: ['Nappa leather', 'Ventilated seats', 'Towing package'] },
    ],
  },
  {
    id: 'grandhighlander', make: 'Toyota', model: 'Grand Highlander', name: 'Toyota Grand Highlander', year: 2026, bodyStyle: 'Midsize SUV', msrp: 57600,
    drivetrain: 'AWD', powertrain: 'Hybrid', seats: 8, cargoLitres: 1640, fuelEfficiency: 'hybrid available', towingKg: 2268,
    spaceScore: 98, winterScore: 90, valueScore: 76,
    reliabilityScore: 91, efficiencyScore: 88, safetyScore: 90, comfortScore: 92,
    highlights: ['Adult-friendly third row', 'Hybrid efficiency', 'Excellent cargo space'],
    tradeoffs: ['Large exterior footprint', 'Often priced well above compact SUV options'],
    manufacturerUrl: 'https://www.toyota.ca/en/vehicles/grand-highlander/overview/', imageUrl: commonsPhoto('2024 Toyota Grand Highlander Platinum Hybrid Max (United States) front view.png'), photoCredit: commonsCredit('2024 Toyota Grand Highlander Platinum Hybrid Max (United States) front view.png'),
    hasHeatedRearSeats: true, hasMemorySeats: true, hasSpareTire: true, hasCvt: true, physicalClimateControls: true,
    trimOptions: [
      { name: 'XLE AWD', price: 57600, powertrain: 'Gas', drivetrain: 'AWD', keyFeatures: ['Eight seats', 'Toyota Safety Sense', 'Power liftgate'] },
      { name: 'Limited Hybrid AWD', price: 63200, powertrain: 'Hybrid', drivetrain: 'AWD', keyFeatures: ['Hybrid efficiency', 'Heated second row', 'Larger touchscreen'] },
      { name: 'Platinum Hybrid MAX', price: 70500, powertrain: 'Hybrid', drivetrain: 'AWD', keyFeatures: ['Most power', 'Panoramic roof', 'Premium interior'] },
    ],
  },
  {
    id: 'pilot', make: 'Honda', model: 'Pilot', name: 'Honda Pilot', year: 2026, bodyStyle: 'Midsize SUV', msrp: 55200,
    drivetrain: 'AWD', powertrain: 'Gas', seats: 8, cargoLitres: 1583, fuelEfficiency: 'V6 AWD', towingKg: 2268,
    spaceScore: 97, winterScore: 87, valueScore: 78,
    reliabilityScore: 86, efficiencyScore: 72, safetyScore: 90, comfortScore: 92,
    highlights: ['Very practical three-row layout', 'Strong V6', 'Family-friendly storage'],
    tradeoffs: ['No hybrid option', 'Fuel economy trails hybrid rivals'],
    manufacturerUrl: 'https://www.honda.ca/en/pilot', imageUrl: commonsPhoto('2023 Honda Pilot (front view).jpg'), photoCredit: commonsCredit('2023 Honda Pilot (front view).jpg'),
    hasHeatedRearSeats: true, hasMemorySeats: true, hasSpareTire: true, hasCvt: false, physicalClimateControls: true,
    trimOptions: [
      { name: 'Sport AWD', price: 55200, powertrain: 'Gas', drivetrain: 'AWD', keyFeatures: ['Eight seats', 'V6 power', 'Honda Sensing'] },
      { name: 'TrailSport AWD', price: 60600, powertrain: 'Gas', drivetrain: 'AWD', keyFeatures: ['Off-road tuned AWD', 'All-terrain tires', 'Skid plates'] },
      { name: 'Black Edition AWD', price: 64800, powertrain: 'Gas', drivetrain: 'AWD', keyFeatures: ['Premium cabin', 'Memory seats', 'Heated second row'] },
    ],
  },
  {
    id: 'palisade', make: 'Hyundai', model: 'Palisade', name: 'Hyundai Palisade', year: 2026, bodyStyle: 'Midsize SUV', msrp: 54560,
    drivetrain: 'AWD', powertrain: 'Hybrid', seats: 8, cargoLitres: 1303, fuelEfficiency: 'hybrid available', towingKg: 2268,
    spaceScore: 98, winterScore: 86, valueScore: 82,
    reliabilityScore: 84, efficiencyScore: 82, safetyScore: 91, comfortScore: 94,
    highlights: ['Spacious three-row cabin', 'Hybrid now available', 'Upscale family features'],
    tradeoffs: ['Large to park', 'Top trims move into luxury pricing'],
    manufacturerUrl: 'https://www.hyundaicanada.com/en/showroom/2026/palisade', imageUrl: commonsPhoto('2025 Hyundai Palisade Calligraphy Hybrid Front.jpg'), photoCredit: commonsCredit('2025 Hyundai Palisade Calligraphy Hybrid Front.jpg'),
    hasHeatedRearSeats: true, hasMemorySeats: true, hasSpareTire: true, hasCvt: false, physicalClimateControls: true,
    trimOptions: [
      { name: 'Preferred AWD', price: 54560, powertrain: 'Gas', drivetrain: 'AWD', keyFeatures: ['Three rows', 'Highway driving assist', 'Heated front seats'] },
      { name: 'Luxury Hybrid AWD', price: 61500, powertrain: 'Hybrid', drivetrain: 'AWD', keyFeatures: ['Hybrid powertrain', 'Heated second row', 'Panoramic displays'] },
      { name: 'Ultimate Calligraphy AWD', price: 69500, powertrain: 'Hybrid', drivetrain: 'AWD', keyFeatures: ['Luxury seating', 'Memory seats', 'Premium audio'] },
    ],
  },
  {
    id: 'telluride', make: 'Kia', model: 'Telluride', name: 'Kia Telluride', year: 2026, bodyStyle: 'Midsize SUV', msrp: 53500,
    drivetrain: 'AWD', powertrain: 'Gas', seats: 8, cargoLitres: 1304, fuelEfficiency: 'V6 AWD', towingKg: 2268,
    spaceScore: 97, winterScore: 86, valueScore: 80,
    reliabilityScore: 83, efficiencyScore: 71, safetyScore: 90, comfortScore: 93,
    highlights: ['Excellent three-row packaging', 'Premium-feeling cabin', 'Strong standard equipment'],
    tradeoffs: ['No current hybrid in Canada', 'Fuel costs are higher than hybrid rivals'],
    manufacturerUrl: 'https://www.kia.ca/en/vehicles/telluride/2026', imageUrl: commonsPhoto('23 Kia Telluride SX X-Pro.jpg'), photoCredit: commonsCredit('23 Kia Telluride SX X-Pro.jpg'),
    hasHeatedRearSeats: true, hasMemorySeats: true, hasSpareTire: true, hasCvt: false, physicalClimateControls: true,
    trimOptions: [
      { name: 'EX AWD', price: 53500, powertrain: 'Gas', drivetrain: 'AWD', keyFeatures: ['Eight seats', 'V6 power', 'Highway assist'] },
      { name: 'SX X-Line AWD', price: 59800, powertrain: 'Gas', drivetrain: 'AWD', keyFeatures: ['Rugged styling', 'Heated second row', '360 camera'] },
      { name: 'SX X-Pro AWD', price: 63500, powertrain: 'Gas', drivetrain: 'AWD', keyFeatures: ['All-terrain tires', 'Towing equipment', 'Premium interior'] },
    ],
  },
  {
    id: 'lexusrx', make: 'Lexus', model: 'RX', name: 'Lexus RX', year: 2026, bodyStyle: 'Midsize SUV', msrp: 64298,
    drivetrain: 'AWD', powertrain: 'Hybrid', seats: 5, cargoLitres: 838, fuelEfficiency: 'gas, hybrid, and plug-in hybrid', towingKg: 1585,
    spaceScore: 84, winterScore: 88, valueScore: 66,
    reliabilityScore: 94, efficiencyScore: 86, safetyScore: 92, comfortScore: 96,
    highlights: ['Quiet luxury cabin', 'Excellent reliability reputation', 'Multiple hybrid choices'],
    tradeoffs: ['Expensive compared with mainstream SUVs', 'Two rows only'],
    manufacturerUrl: 'https://www.lexus.ca/en/vehicles/rx/overview/', imageUrl: commonsPhoto('2023 Lexus RX 350h Premier AWD in Sonic Quartz, 06-24-2024.jpg'), photoCredit: commonsCredit('2023 Lexus RX 350h Premier AWD in Sonic Quartz, 06-24-2024.jpg'),
    hasHeatedRearSeats: true, hasMemorySeats: true, hasSpareTire: false, hasCvt: false, physicalClimateControls: true,
    trimOptions: [
      { name: 'RX 350 AWD', price: 64298, powertrain: 'Gas', drivetrain: 'AWD', keyFeatures: ['Turbo power', 'Lexus Safety System+', 'Quiet cabin'] },
      { name: 'RX 350h AWD', price: 67500, powertrain: 'Hybrid', drivetrain: 'AWD', keyFeatures: ['Hybrid efficiency', 'Memory seats', 'Heated rear seats'] },
      { name: 'RX 450h+ AWD', price: 82000, powertrain: 'Plug-in Hybrid', drivetrain: 'AWD', keyFeatures: ['Plug-in hybrid', 'Premium luxury features', 'Electric commuting'] },
    ],
  },
  {
    id: 'audiq5', make: 'Audi', model: 'Q5', name: 'Audi Q5', year: 2026, bodyStyle: 'Compact SUV', msrp: 52800,
    drivetrain: 'AWD', powertrain: 'Gas', seats: 5, cargoLitres: 771, fuelEfficiency: 'quattro turbo four-cylinder', towingKg: 2000,
    spaceScore: 76, winterScore: 92, valueScore: 62,
    reliabilityScore: 78, efficiencyScore: 78, safetyScore: 90, comfortScore: 93,
    highlights: ['Standard quattro-style AWD confidence', 'Premium cabin', 'Compact size for city parking'],
    tradeoffs: ['Less cargo room than mainstream compact SUVs', 'Luxury maintenance and option pricing'],
    manufacturerUrl: 'https://www.audi.ca/en/models/q5/q5/2026/overview/', imageUrl: commonsPhoto('2021 Audi Q5 45 TFSI Quattro front.jpg'), photoCredit: commonsCredit('2021 Audi Q5 45 TFSI Quattro front.jpg'),
    hasHeatedRearSeats: true, hasMemorySeats: true, hasSpareTire: false, hasCvt: false, physicalClimateControls: false,
    trimOptions: [
      { name: 'Komfort 45 TFSI quattro', price: 52800, powertrain: 'Gas', drivetrain: 'AWD', keyFeatures: ['quattro AWD', 'Virtual cockpit', 'Heated front seats'] },
      { name: 'Progressiv 45 TFSI quattro', price: 58600, powertrain: 'Gas', drivetrain: 'AWD', keyFeatures: ['Driver assistance', 'Panoramic roof', 'Upgraded lighting'] },
      { name: 'Technik 45 TFSI quattro', price: 65500, powertrain: 'Gas', drivetrain: 'AWD', keyFeatures: ['Premium audio', 'Memory seats', 'Top driver assists'] },
    ],
  },
];

// Retain the original IDs for all existing notes, favourites, quotes and drives.
// Only carry forward a planning baseline. Do not advertise prior-year trims.
const models2027 = models2026
  .filter(({ id }) => id !== 'escape')
  .map((base): VehicleReference => {
    const model: VehicleReference = {
      ...base,
      id: base.id + '-2027',
      year: 2027,
      manufacturerUrl: base.manufacturerUrl.includes('2026')
        ? new URL(base.manufacturerUrl).origin
        : base.manufacturerUrl,
      trimOptions: undefined,
      lastVerified: undefined,
      tradeoffs: ['2026 baseline. Confirm 2027 Canadian pricing and equipment.'],
    };
    if (base.id === 'telluride') {
      model.fuelEfficiency = '2.5 L turbo four-cylinder · hybrid also offered';
      model.highlights = ['Redesigned three-row SUV', 'Turbo and turbo-hybrid powertrains'];
      model.manufacturerUrl = 'https://www.kia.ca/en/vehicles/telluride/2027';
    }
    if (base.id === 'rogue') {
      model.powertrain = 'Hybrid';
      model.fuelEfficiency = 'e-POWER series hybrid';
      model.highlights = ['Electric motor drive', 'Gas engine generates electricity without a plug'];
      model.hasCvt = false;
    }
    return model;
  });

export const VEHICLES: VehicleReference[] = [...models2026, ...models2027, ...compactEVs].map(vehicle => ({
  ...vehicle,
  name: `${vehicle.year} ${vehicle.make} ${vehicle.model}`,
}));
