import type {
  HelpQuestion,
  Problem,
  RepairGuide,
  UserPublicProfile,
  Vehicle,
  WalletSaving,
} from '../types/repair';

export const HERO_IMAGE_PATH = '/src/assets/images/hero_garage_bay_1797358223020.webp';
export const LEGACY_SEED_AUTHOR_ID = 'seed_master_arthur';
export const ADMIN_DIYER_BIO =
  'DIYer with over 10 years experience working on multiple different types of cars, especially Audis.';
export const ADMIN_DIYER_CERT = '10+ Years DIY Experience (Audi & Multi-Make)';

export const MAIN_VEHICLE_ID = 'veh_2011_audi_a4';

export const ADMIN_AUTHOR_PROFILE: UserPublicProfile = {
  uid: 'admin_diyer_kevin',
  username: 'Kevin',
  photoUrl: '',
  bio: ADMIN_DIYER_BIO,
  accountType: 'DIYer',
  certification: ADMIN_DIYER_CERT,
  reputationScore: 0,
  guidesCount: 2,
  isVerifiedMechanic: false,
  isSuspended: false,
  joinedAt: '2025-03-14T10:00:00.000Z',
  updatedAt: '2026-12-16T10:00:00.000Z',
};

export const REMOVED_STARTER_VEHICLE_IDS = [
  'veh_2018_honda_civic',
  'veh_2017_toyota_camry',
  'veh_2019_ford_f150',
  'veh_2016_subaru_outback',
  'veh_2015_bmw_328i',
] as const;

export const REMOVED_STARTER_PROBLEM_IDS = [
  'prob_civic_clock_spring',
  'prob_civic_ac_condenser',
  'prob_civic_oil_dilution',
  'prob_civic_rear_caliper',
  'prob_civic_cvt_shudder',
  'prob_camry_thermostat',
  'prob_camry_torque_converter',
  'prob_camry_strut_mount',
  'prob_camry_blower_motor',
  'prob_f150_belt_tensioner',
  'prob_f150_cam_phasers',
  'prob_f150_10r80_shift',
  'prob_f150_tailgate_latch',
  'prob_f150_iwe_vacuum',
  'prob_outback_rear_bearing',
  'prob_outback_valve_body',
  'prob_outback_parasitic_drain',
  'prob_outback_brake_switch',
  'prob_bmw_timing_chain',
  'prob_bmw_oil_filter_gasket',
  'prob_bmw_coolant_return',
  'prob_bmw_thrust_arm',
] as const;

export const REMOVED_STARTER_GUIDE_IDS = [
  'guide_civic_clock_spring_1',
  'guide_civic_brake_pins_1',
  'guide_camry_thermostat_1',
  'guide_f150_tensioner_1',
] as const;

export const REMOVED_STARTER_HELP_QUESTION_IDS = [
  'hq_f150_iwe_grind',
] as const;

export const STARTER_VEHICLES: Vehicle[] = [
  {
    id: MAIN_VEHICLE_ID,
    year: 2011,
    make: 'Audi',
    model: 'A4',
    engine: '2.0L Turbocharged (TFSI CAEB)',
    trim: 'Quattro / Premium Plus',
    bodyStyle: 'Sedan',
    problemCount: 7,
    guideCount: 2,
    createdBy: ADMIN_AUTHOR_PROFILE.uid,
    createdAt: '2025-04-08T09:00:00.000Z',
    updatedAt: '2026-12-01T12:00:00.000Z',
  },
];

export const STARTER_PROBLEMS: Problem[] = [
  // 2011 Audi A4 2.0L Turbocharged
  {
    id: 'prob_audi_a4_diverter',
    vehicleId: MAIN_VEHICLE_ID,
    category: 'Engine',
    title: 'Turbocharger Diverter Valve Tear & Underboost Code (P0299)',
    symptoms: 'Sluggish acceleration under highway passing load, turbo flutter sound on lift-off, and Check Engine Light with P0299.',
    dtcCodes: ['P0299'],
    severity: 'High',
    fixCount: 1,
    createdBy: ADMIN_AUTHOR_PROFILE.uid,
    createdByName: ADMIN_AUTHOR_PROFILE.username,
    createdAt: '2025-04-22T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'prob_audi_a4_pcv',
    vehicleId: MAIN_VEHICLE_ID,
    category: 'Engine',
    title: 'Failed PCV Oil Separator & High-Pitch Crankcase Whistle (P0171 / P2187)',
    symptoms: 'Loud whistling squeal from engine bay at idle that stops when pulling the oil cap or dipstick, rough idle, lean fuel trims.',
    dtcCodes: ['P0171', 'P2187', 'P0507'],
    severity: 'High',
    fixCount: 0,
    createdBy: ADMIN_AUTHOR_PROFILE.uid,
    createdByName: ADMIN_AUTHOR_PROFILE.username,
    createdAt: '2025-04-23T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'prob_audi_a4_timing_tensioner',
    vehicleId: MAIN_VEHICLE_ID,
    category: 'Engine',
    title: 'Early B8 Timing Chain Tensioner Rattle & Stretch Risk (P0016)',
    symptoms: 'Brief metallic rattle for 1–2 seconds on cold startup; cam/crank phase adaptation exceeding -4 degrees in VCDS.',
    dtcCodes: ['P0016'],
    severity: 'Safety Critical',
    fixCount: 0,
    createdBy: ADMIN_AUTHOR_PROFILE.uid,
    createdByName: ADMIN_AUTHOR_PROFILE.username,
    createdAt: '2025-04-24T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'prob_audi_a4_wheel_bearing',
    vehicleId: MAIN_VEHICLE_ID,
    category: 'Suspension',
    title: 'Front Wheel Hub Bearing Growl & Highway Vibration',
    symptoms: 'Low humming drone between 40–65 mph that grows louder when loading the outside wheel on sweeping turns.',
    dtcCodes: [],
    severity: 'High',
    fixCount: 0,
    createdBy: ADMIN_AUTHOR_PROFILE.uid,
    createdByName: ADMIN_AUTHOR_PROFILE.username,
    createdAt: '2025-04-25T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'prob_audi_a4_epb_brakes',
    vehicleId: MAIN_VEHICLE_ID,
    category: 'Brakes',
    title: 'Electronic Parking Brake Rear Caliper Retraction & Pad Wear',
    symptoms: 'Rear inner brake pads wearing thin or brake pad warning indicator on DIS screen; EPB motor must be retracted before compression.',
    dtcCodes: [],
    severity: 'Safety Critical',
    fixCount: 0,
    createdBy: ADMIN_AUTHOR_PROFILE.uid,
    createdByName: ADMIN_AUTHOR_PROFILE.username,
    createdAt: '2025-04-26T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'prob_audi_a4_p0556',
    vehicleId: MAIN_VEHICLE_ID,
    category: 'Brakes',
    title: 'Brake Booster Pressure Sensor Circuit Fault & Hard Pedal (P0556)',
    symptoms: 'Stiff brake pedal on cold start, vacuum leak hiss near firewall grommet, and Check Engine Light storing P0556.',
    symptomTags: ['Warning Light', 'Weird Noise'],
    dtcCodes: ['P0556'],
    severity: 'High',
    fixCount: 0,
    createdBy: ADMIN_AUTHOR_PROFILE.uid,
    createdByName: ADMIN_AUTHOR_PROFILE.username,
    createdAt: '2025-04-27T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'prob_audi_a4_coil_misfire',
    vehicleId: MAIN_VEHICLE_ID,
    category: 'Engine',
    title: '2.0T Ignition Coil Pack Failure & Rough Acceleration Misfire (P0300 / P0301)',
    symptoms: 'Flashing Check Engine Light under boost, engine shudder at idle, fuel smell from exhaust, and P0300/P0301-P0304 misfire codes.',
    symptomTags: ['Rough Idle / Stalling', 'Warning Light', 'Vibration / Pull'],
    dtcCodes: ['P0300', 'P0301', 'P0302'],
    severity: 'High',
    fixCount: 1,
    createdBy: ADMIN_AUTHOR_PROFILE.uid,
    createdByName: ADMIN_AUTHOR_PROFILE.username,
    createdAt: '2025-04-28T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
];

export const STARTER_GUIDES: RepairGuide[] = [
  {
    id: 'guide_audi_a4_diverter_1',
    vehicleId: MAIN_VEHICLE_ID,
    problemId: 'prob_audi_a4_diverter',
    vehicleLabel: '2011 Audi A4 · 2.0L Turbocharged (TFSI CAEB)',
    problemTitle: 'Turbocharger Diverter Valve Tear & Underboost Code (P0299)',
    category: 'Engine',
    authorId: ADMIN_AUTHOR_PROFILE.uid,
    authorName: ADMIN_AUTHOR_PROFILE.username,
    authorPhotoUrl: ADMIN_AUTHOR_PROFILE.photoUrl,
    authorReputation: 0,
    authorVerified: false,
    title: 'Replaced torn diverter valve diaphragm with OEM Revision D piston unit',
    summary:
      'Restores full 2.0T boost pressure and clears P0299 without pulling the turbocharger. Covers passenger-side wheel well access, 5mm hex bolts, and O-ring lubrication.',
    difficulty: 'Intermediate',
    estimatedTime: '1-2 hours',
    tools: [
      '5mm Hex Bit Socket (Long Reach) + 1/4" Ratchet',
      'T25 & T30 Torx Drivers (Belly Pan & Wheel Liner)',
      '17mm Lug Bolt Socket + Torque Wrench',
      'Small Pick Tool & Brake Cleaner',
    ],
    parts: [
      'OEM Pierburg / VW-Audi Revision D Diverter Valve #06H-145-710-D',
      'Optional Turbo Inlet Silicone O-Ring Inspection',
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Raise passenger front corner & remove belly pan',
        instruction:
          'Support the front pinch weld safely on a jack stand, remove the passenger front wheel for clear compressor-housing access, and drop the lower splash shield using a T25 Torx driver.',
        torqueSpec: 'Wheel lug bolts: 89 ft-lbs (120 Nm)',
      },
      {
        stepNumber: 2,
        title: 'Unplug electrical connector & unbolt old valve',
        instruction:
          'Locate the black 2-pin diverter valve mounted directly on the lower side of the turbo compressor housing. Release the harness clip and remove the three 5mm Allen bolts—use a ball-end hex carefully on the top bolt so it does not strip.',
      },
      {
        stepNumber: 3,
        title: 'Inspect old rubber diaphragm & install Revision D piston valve',
        instruction:
          'Check the old diaphragm for hairline splits. Wipe the aluminum turbo mating bore spotless, lightly lubricate the green O-ring on #06H-145-710-D with clean engine oil, and seat it squarely.',
      },
      {
        stepNumber: 4,
        title: 'Torque bolts, reconnect plug & clear P0299',
        instruction:
          'Snug all three 5mm hex bolts evenly to 7 ft-lbs, snap the connector in until it clicks, reinstall the splash shield, clear P0299 with a scan tool, and verify steady boost on a road test.',
        torqueSpec: 'Diverter valve 5mm hex bolts: 7 ft-lbs (9 Nm)',
      },
    ],
    photos: [],
    ratingSum: 0,
    ratingCount: 0,
    averageRating: 0,
    helpfulCount: 0,
    commentCount: 0,
    isVerifiedGuide: true,
    createdAt: '2026-10-18T13:15:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'guide_audi_a4_coils_1',
    vehicleId: MAIN_VEHICLE_ID,
    problemId: 'prob_audi_a4_coil_misfire',
    vehicleLabel: '2011 Audi A4 · 2.0L Turbocharged (TFSI CAEB)',
    problemTitle: '2.0T Ignition Coil Pack Failure & Rough Acceleration Misfire (P0300 / P0301)',
    category: 'Engine',
    authorId: ADMIN_AUTHOR_PROFILE.uid,
    authorName: ADMIN_AUTHOR_PROFILE.username,
    authorPhotoUrl: ADMIN_AUTHOR_PROFILE.photoUrl,
    authorReputation: 0,
    authorVerified: false,
    title: 'Replaced failing red-top ignition coils & gapped NGK plugs to clear P0300',
    summary:
      'Fixes under-boost misfires on CAEB 2.0T engines in 30 minutes. Covers T20 harness rail removal without snapping brittle Audi connector tabs and proper spark plug gap.',
    difficulty: 'Beginner',
    estimatedTime: '30-60 mins',
    tools: [
      '16mm Magnetic Spark Plug Socket + 6" Extension',
      'T20 Torx Driver (Coil Harness Loom)',
      'Feeler Gauge / Spark Plug Gap Tool',
      'Torque Wrench & Dielectric Grease',
    ],
    parts: [
      '4x OEM / Eldor Ignition Coils #06E-905-115-G',
      '4x NGK Laser Platinum Spark Plugs #PFR7S8EG (Gap 0.032")',
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Pull engine cover & release wiring loom',
        instruction:
          'Pull the plastic TFSI beauty cover straight upward from the four rubber grommets. Unscrew the two T20 Torx screws holding the ignition wiring conduit and gently unclip all four coil plugs.',
      },
      {
        stepNumber: 2,
        title: 'Extract ignition coils straight upward',
        instruction:
          'Pull each coil pack straight up without twisting excessively. Check the spark plug wells for pooled engine oil from a weeping upper timing or cam cradle gasket.',
      },
      {
        stepNumber: 3,
        title: 'Replace & torque NGK spark plugs',
        instruction:
          'Verify plug gap at 0.032 in (0.8 mm), thread new plugs by hand, and torque to 22 ft-lbs. Apply a rice-grain dab of dielectric grease inside the new Eldor coil boots.',
        torqueSpec: 'Spark plugs: 22 ft-lbs (30 Nm)',
      },
      {
        stepNumber: 4,
        title: 'Seat coils, clear P0300 & road test',
        instruction:
          'Press all four coils down until they seat flush, snap connectors until an audible click is heard, clear P0300/P0301 codes, and verify smooth full-throttle pull.',
      },
    ],
    photos: [],
    ratingSum: 0,
    ratingCount: 0,
    averageRating: 0,
    helpfulCount: 0,
    commentCount: 0,
    isVerifiedGuide: true,
    createdAt: '2026-10-25T11:00:00.000Z',
    updatedAt: '2026-12-01T10:30:00.000Z',
  },
];

export const STARTER_WALLET_SAVINGS: WalletSaving[] = [];

export const STARTER_HELP_QUESTIONS: HelpQuestion[] = [
  {
    id: 'hq_audi_a4_p0556',
    vehicleId: MAIN_VEHICLE_ID,
    vehicleLabel: '2011 Audi A4 · 2.0L Turbocharged (TFSI CAEB)',
    category: 'Brakes',
    dtcCode: 'P0556',
    symptomTag: 'Warning Light',
    title: 'P0556 brake booster pressure sensor + stiff pedal first thing in morning — sensor or check valve?',
    details:
      'My 2011 A4 Quattro throws P0556 after sitting overnight and the brake pedal feels rock hard for the first two pumps until RPM rises. Has anyone tested whether the G294 sensor on the vacuum hose fails more often than the mechanical vacuum pump check valve?',
    authorId: 'seed_owner_marcus',
    authorName: 'Marcus_B8',
    authorVerified: false,
    status: 'open',
    answerCount: 0,
    acceptedAnswerId: '',
    acceptedSolverId: '',
    acceptedSolverName: '',
    createdAt: '2026-12-10T14:20:00.000Z',
    updatedAt: '2026-12-10T14:20:00.000Z',
  },
  {
    id: 'hq_audi_a4_cold_rattle',
    vehicleId: MAIN_VEHICLE_ID,
    vehicleLabel: '2011 Audi A4 · 2.0L Turbocharged (TFSI CAEB)',
    category: 'Engine',
    dtcCode: 'P0016',
    symptomTag: 'Weird Noise',
    title: '2-second metallic chain rattle on cold start at 112k miles — safe to drive to shop?',
    details:
      'Started hearing a short metallic rattle right on cold startup that goes away within 2 seconds. VCDS shows cam phase adaptation at -4.6 degrees. Should I stop driving immediately until the updated timing tensioner is installed?',
    authorId: 'seed_owner_elena',
    authorName: 'Elena_DIY',
    authorVerified: false,
    status: 'open',
    answerCount: 0,
    acceptedAnswerId: '',
    acceptedSolverId: '',
    acceptedSolverName: '',
    createdAt: '2026-12-12T09:10:00.000Z',
    updatedAt: '2026-12-12T09:10:00.000Z',
  },
];
