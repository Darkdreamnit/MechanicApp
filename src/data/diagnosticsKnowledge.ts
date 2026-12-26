import type { EstimatedTime, GuideDifficulty, ProblemCategory, ProblemSeverity } from '../types/repair';

export interface DiagnosticTopic {
  id: string;
  title: string;
  shortLabel: string;
  category: ProblemCategory;
  severity: ProblemSeverity;
  difficulty: GuideDifficulty;
  estimatedTime: EstimatedTime;
  warningLight?: string;
  component: string;
  keywords: string[];
  description: string;
  symptomsToLookFor: string[];
  possibleCauses: string[];
  diagnosticSteps: string[];
  possibleRepairs: string[];
  toolsRequired: string[];
  safetyWarning: string;
  whenToSeePro: string;
  sampleCodes: string[];
}

export const WARNING_LIGHTS = [
  { id: 'check-engine', label: 'Check Engine (MIL)', severity: 'Medium' as ProblemSeverity, topicId: 'check-engine-light' },
  { id: 'flashing-cel', label: 'Flashing Check Engine', severity: 'Safety Critical' as ProblemSeverity, topicId: 'engine-misfire' },
  { id: 'coolant-temp', label: 'Coolant Temp / Overheat', severity: 'Safety Critical' as ProblemSeverity, topicId: 'engine-overheating' },
  { id: 'battery-charge', label: 'Battery / Charging', severity: 'High' as ProblemSeverity, topicId: 'battery-problems' },
  { id: 'oil-pressure', label: 'Low Oil Pressure', severity: 'Safety Critical' as ProblemSeverity, topicId: 'oil-leaks' },
  { id: 'brake-abs', label: 'Brake / ABS Warning', severity: 'Safety Critical' as ProblemSeverity, topicId: 'brake-noises' },
] as const;

export const MECHANICAL_COMPONENTS = [
  'All',
  'Engine',
  'Cooling System',
  'Brakes',
  'Battery & Starting',
  'Transmission',
  'Fuel & Ignition',
  'Lubrication',
] as const;

export const DIAGNOSTIC_TOPICS: DiagnosticTopic[] = [
  {
    id: 'engine-overheating',
    title: 'Engine Overheating',
    shortLabel: 'Overheating',
    category: 'Cooling Systems',
    severity: 'Safety Critical',
    difficulty: 'Intermediate',
    estimatedTime: '1-2 hours',
    warningLight: 'Coolant Temp / Overheat',
    component: 'Cooling System',
    keywords: ['overheat', 'hot', 'steam', 'coolant', 'radiator', 'thermostat', 'temp gauge'],
    description:
      'Engine temperature rises above normal operating range. Driving while overheating can cause severe cylinder head or gasket damage.',
    symptomsToLookFor: [
      'Temperature gauge creeping into the red zone or warning chime sounding',
      'Steam or sweet-smelling coolant odor coming from under the hood',
      'Heater blowing cool air while the engine is hot',
      'Visible green, orange, pink, or clear fluid pooling under the front bumper',
    ],
    possibleCauses: [
      'Low coolant level caused by a hose, water pump, or radiator leak',
      'Thermostat stuck closed preventing coolant flow to the radiator',
      'Electric cooling fan, relay, or fan temperature switch not engaging',
      'Air pocket trapped in cooling system after recent service',
      'Failed water pump impeller or clogged radiator core',
    ],
    diagnosticSteps: [
      'Pull over safely and shut off the engine immediately—never open a hot radiator cap.',
      'Once completely cool, visually check the coolant expansion tank level.',
      'Inspect upper and lower radiator hoses, clamps, and water pump area for dried residue.',
      'Verify electric cooling fans switch on with A/C engaged and as engine warms up.',
      'Use an OBD-II scanner to read live coolant temperature sensor data vs. dash gauge.',
    ],
    possibleRepairs: [
      'Pressure-test cooling system and replace leaking hose or radiator',
      'Replace thermostat and bleed air from cooling passages',
      'Replace cooling fan assembly, relay, or coolant temperature sensor',
      'Replace water pump if weeping from weep hole or failing',
    ],
    toolsRequired: ['OBD-II scanner', 'Flashlight', 'Cooling system pressure tester', 'Drain pan', 'Metric socket set'],
    safetyWarning:
      'Do not open the coolant cap while the engine is hot. Pressurized boiling coolant can cause severe burns.',
    whenToSeePro:
      'Seek professional pressure/combustion-gas testing if the engine overheated into the red, milky oil appears on the dipstick, or white exhaust smoke persists.',
    sampleCodes: ['P0217', 'P0128', 'P0118'],
  },
  {
    id: 'battery-problems',
    title: 'Battery & Charging Problems',
    shortLabel: 'Battery Problems',
    category: 'Electrical',
    severity: 'High',
    difficulty: 'Beginner',
    estimatedTime: '30-60 mins',
    warningLight: 'Battery / Charging',
    component: 'Battery & Starting',
    keywords: ['battery', 'dead', 'alternator', 'dim lights', 'clicking', 'slow crank', 'jump start'],
    description:
      'Weak cranking, repeated dead batteries, or a glowing battery warning icon point to a battery, cable connection, or charging system issue.',
    symptomsToLookFor: [
      'Slow engine cranking or rapid clicking sound when turning the key',
      'Dim interior lights or flickering dashboard displays at idle',
      'Corrosion (white/green crust) built up on battery posts',
      'Battery warning light illuminated while driving',
    ],
    possibleCauses: [
      'Aging 12V battery losing cold-cranking capacity (often after 3–5 years)',
      'Loose or heavily corroded battery terminals creating high resistance',
      'Alternator or voltage regulator failing to recharge while driving',
      'Slipping serpentine belt reducing alternator output',
      'Parasitic electrical draw draining the battery overnight',
    ],
    diagnosticSteps: [
      'Inspect battery terminals for looseness, cracks, or heavy corrosion buildup.',
      'Measure resting battery voltage with engine off (healthy 12V battery reads ~12.4–12.7V).',
      'Start the engine and check voltage across terminals (~13.7–14.6V indicates normal charging).',
      'Inspect serpentine belt tension and condition.',
      'Have a free load test performed to verify battery health under cranking load.',
    ],
    possibleRepairs: [
      'Clean and properly torque corroded battery terminals',
      'Replace failing 12V battery (register/code on vehicles that require it)',
      'Replace worn serpentine belt or tensioner',
      'Replace failing alternator after confirming wiring and grounds',
    ],
    toolsRequired: ['Digital multimeter', 'Wire terminal brush', '10mm wrench / socket', 'Safety glasses', 'Insulated gloves'],
    safetyWarning:
      'Batteries release flammable hydrogen gas and contain acid. Always wear eye protection and disconnect the negative (-) cable first.',
    whenToSeePro:
      'Seek a professional electrical diagnosis if the car kills new batteries quickly (parasitic draw tracing) or involves hybrid/EV high-voltage systems.',
    sampleCodes: ['P0562', 'P0563'],
  },
  {
    id: 'brake-noises',
    title: 'Brake Noises & Grinding',
    shortLabel: 'Brake Noises',
    category: 'Brakes',
    severity: 'Safety Critical',
    difficulty: 'Intermediate',
    estimatedTime: '1-2 hours',
    warningLight: 'Brake / ABS Warning',
    component: 'Brakes',
    keywords: ['brake', 'grinding', 'squeal', 'squeak', 'pedal', 'pulsation', 'shaking', 'stopping'],
    description:
      'Squealing, grinding, or pulsing when stopping indicates possible pad wear, rotor damage, or caliper hardware problems that affect stopping distance.',
    symptomsToLookFor: [
      'High-pitched squeal during light braking (wear indicator contact)',
      'Harsh metallic grinding noise or rough vibration in the brake pedal',
      'Steering wheel shaking while braking from highway speeds',
      'Vehicle pulling to one side when stopping',
    ],
    possibleCauses: [
      'Brake pads worn down to the audible wear indicator or steel backing plate',
      'Rusted, glazed, or warped brake rotors',
      'Seized caliper slide pins causing uneven pad wear',
      'Small rock or debris trapped between the rotor and dust shield',
      'Worn anti-rattle clips or dry pad contact points',
    ],
    diagnosticSteps: [
      'Check brake fluid reservoir level before raising the vehicle.',
      'Safely raise the car, support it on rated jack stands, and remove the wheels.',
      'Measure inner and outer brake pad lining thickness on every corner.',
      'Inspect rotor faces for deep scoring, lip ridges, or heavy rust.',
      'Verify caliper slide pins move smoothly by hand without binding.',
    ],
    possibleRepairs: [
      'Replace brake pads and service/lubricate slide pins and abutment clips',
      'Replace or resurface scored/warped brake rotors in axle pairs',
      'Replace sticking brake caliper and bleed hydraulic system',
    ],
    toolsRequired: ['Floor jack & rated jack stands', 'Wheel chocks', 'Lug wrench & torque wrench', 'Caliper compression tool', 'Metric sockets'],
    safetyWarning:
      'Never work under a car supported only by a floor jack. Always use rated jack stands and wheel chocks. Grinding brakes are unsafe to drive long distances.',
    whenToSeePro:
      'Have a certified brake technician inspect immediately if the pedal sinks to the floor, feels spongy, pulls hard, or shows a brake fluid leak.',
    sampleCodes: ['C0035', 'C0040'],
  },
  {
    id: 'engine-misfire',
    title: 'Engine Misfire & Rough Idle',
    shortLabel: 'Engine Misfires',
    category: 'Engine',
    severity: 'High',
    difficulty: 'Intermediate',
    estimatedTime: '30-60 mins',
    warningLight: 'Flashing Check Engine',
    component: 'Fuel & Ignition',
    keywords: ['misfire', 'shake', 'idle', 'stumble', 'hesitate', 'coil', 'spark plug', 'p0300', 'flashing'],
    description:
      'A misfire occurs when one or more cylinders fail to burn air and fuel properly, causing shaking, power loss, and possible catalytic converter damage.',
    symptomsToLookFor: [
      'Engine shaking or vibrating noticeably at idle or under acceleration',
      'Hesitation, stumbling, or sluggish throttle response',
      'Solid or flashing check engine light (flashing = active severe misfire)',
      'Unburned fuel smell from exhaust',
    ],
    possibleCauses: [
      'Worn, fouled, or incorrectly gapped spark plugs',
      'Failing ignition coil pack or damaged spark plug boot',
      'Vacuum leak letting unmetered air into the intake manifold',
      'Clogged or failing fuel injector',
      'Low cylinder compression or carbon buildup (common on direct-injection engines)',
    ],
    diagnosticSteps: [
      'Scan OBD-II codes to identify random (P0300) vs. cylinder-specific (P0301–P0308) misfires.',
      'Visually inspect ignition coil connectors and wiring harnesses.',
      'For a single-cylinder misfire, swap that ignition coil with a healthy cylinder and re-scan to see if the code follows.',
      'Remove and inspect spark plugs for wear, oil fouling, or cracked ceramic.',
      'Check intake boots and PCV hoses for cracks or hissing vacuum leaks.',
    ],
    possibleRepairs: [
      'Replace worn spark plugs and faulty ignition coil pack(s)',
      'Replace cracked PCV valve or leaking vacuum hoses',
      'Clean or replace clogged fuel injectors',
    ],
    toolsRequired: ['OBD-II scanner', 'Spark plug socket (with rubber insert)', 'Extensions & ratchet', 'Torque wrench', 'Dielectric grease'],
    safetyWarning:
      'If the Check Engine Light is flashing, reduce load immediately and stop driving as soon as safe—unburned fuel can rapidly overheat the catalytic converter.',
    whenToSeePro:
      'Seek professional compression/leak-down testing if new plugs and coils do not clear a single-cylinder misfire.',
    sampleCodes: ['P0300', 'P0301', 'P0302', 'P0303', 'P0304'],
  },
  {
    id: 'oil-leaks',
    title: 'Engine Oil Leaks',
    shortLabel: 'Oil Leaks',
    category: 'Engine',
    severity: 'High',
    difficulty: 'Intermediate',
    estimatedTime: '1-2 hours',
    warningLight: 'Low Oil Pressure',
    component: 'Lubrication',
    keywords: ['oil leak', 'drip', 'burning smell', 'valve cover', 'drain plug', 'oil spot', 'smoke'],
    description:
      'Fresh amber or dark brown oil spots under the car or burning oil odor from the engine bay should be traced before oil levels drop dangerously low.',
    symptomsToLookFor: [
      'Dark brown or amber puddles beneath the center/front of the vehicle',
      'Blue-gray smoke or acrid burning smell near the hot exhaust manifold',
      'Dropping dipstick oil level between oil changes',
      'Oil pooling inside spark plug wells',
    ],
    possibleCauses: [
      'Hardened valve cover gasket or spark plug tube seals',
      'Loose drain plug or pinched oil filter gasket after recent oil change',
      'Leaking oil filter housing gasket or oil pan gasket',
      'Worn crankshaft/camshaft front or rear main seal',
      'Failed PCV system increasing crankcase pressure',
    ],
    diagnosticSteps: [
      'Check engine oil level on a level surface right away and top off if low.',
      'Start from the highest oily point in the engine bay—oil always runs downward.',
      'Inspect valve cover perimeter, oil filler cap, and oil filter housing with a flashlight.',
      'Clean suspect areas with degreaser, drive briefly, and re-check to pinpoint the fresh seep.',
      'Check underbody drain plug and oil pan seam for slow weeping.',
    ],
    possibleRepairs: [
      'Replace leaking valve cover gasket and torque bolts in sequence',
      'Replace oil filter housing gasket or re-seal drain plug crush washer',
      'Service clogged PCV valve to relieve excess crankcase pressure',
    ],
    toolsRequired: ['Flashlight & inspection mirror', 'Brake/engine degreaser', 'Shop towels', 'Socket set & torque wrench', 'Drain pan'],
    safetyWarning:
      'Never drive if the red Low Oil Pressure light comes on. Shut the engine off immediately to prevent catastrophic bearing damage.',
    whenToSeePro:
      'Rear main seals, timing cover reseals, and head-gasket oil leaks often require lifting/removing the transmission or engine—get a shop estimate first.',
    sampleCodes: ['P0520', 'P0524'],
  },
  {
    id: 'starting-problems',
    title: "Car Won't Start / Hard Starting",
    shortLabel: 'Starting Problems',
    category: 'Electrical',
    severity: 'High',
    difficulty: 'Beginner',
    estimatedTime: '30-60 mins',
    component: 'Battery & Starting',
    keywords: ["won't start", 'no start', 'crank', 'clicking', 'starter', 'fuel pump', 'key fob'],
    description:
      'Separating "cranks but won’t start" from "won’t crank at all" immediately narrows down whether to inspect battery/starter circuits or fuel/spark.',
    symptomsToLookFor: [
      'Complete silence or single loud click when pressing Start / turning key',
      'Rapid clicking accompanied by flickering dashboard lights',
      'Engine spins normally (cranks) but never catches and runs',
      'Intermittent starting depending on Park vs. Neutral shifter position',
    ],
    possibleCauses: [
      'Discharged battery or loose/corroded cable connections',
      'Failing starter motor, starter solenoid, or starter relay',
      'Faulty brake pedal switch or neutral safety switch',
      'Weak fuel pump, clogged fuel filter, or blown fuel pump relay',
      'Failed crankshaft position sensor preventing spark/fuel pulse',
    ],
    diagnosticSteps: [
      'Note whether lights illuminate brightly and confirm the shifter is firmly in Park (or clutch pressed).',
      'Listen carefully: rapid clicks point to low voltage; single clunk can indicate a stuck starter.',
      'Check battery voltage with a multimeter and wiggle-test cable clamps.',
      'If engine cranks smoothly, scan for OBD-II codes (especially crank sensor codes) and verify fuel pump prime sound.',
      'Try shifting to Neutral or using your spare key fob to rule out safety/immobilizer issues.',
    ],
    possibleRepairs: [
      'Recharge/replace battery and clean cable connections',
      'Replace faulty starter relay, brake switch, or neutral safety switch',
      'Replace failing starter motor or fuel pump assembly',
    ],
    toolsRequired: ['Digital multimeter', 'OBD-II scanner', 'Test light', 'Jumper cables / jump pack', 'Metric wrench set'],
    safetyWarning:
      'Keep hands, hair, and loose clothing clear of engine belts and fans when testing starting circuits. Ensure parking brake is firmly set.',
    whenToSeePro:
      'Contact a qualified technician if immobilizer/anti-theft lockout codes persist or fuel pressure testing requires specialty manifold adapters.',
    sampleCodes: ['P0335', 'P0615', 'P0230'],
  },
  {
    id: 'check-engine-light',
    title: 'Check Engine Light (CEL)',
    shortLabel: 'Check Engine Light',
    category: 'Engine',
    severity: 'Medium',
    difficulty: 'Beginner',
    estimatedTime: '15-30 mins',
    warningLight: 'Check Engine (MIL)',
    component: 'Engine',
    keywords: ['check engine', 'mil', 'cel', 'code', 'scanner', 'gas cap', 'oxygen sensor', 'p0420'],
    description:
      'A steady Check Engine Light means the engine computer stored a diagnostic trouble code (DTC). Always read the code before buying replacement parts.',
    symptomsToLookFor: [
      'Steady amber engine icon on the instrument cluster',
      'Noticeable drop in fuel economy or slight rough running',
      'Light appearing immediately after refueling',
      'Failed emissions inspection readiness check',
    ],
    possibleCauses: [
      'Loose, worn, or damaged fuel cap triggering an EVAP leak code',
      'Aging oxygen (O2) sensor or air-fuel ratio sensor',
      'Mass airflow (MAF) sensor contamination or intake air leak',
      'Exhaust catalytic converter efficiency falling below threshold',
      'Ignition, thermostat, or emissions purge solenoid fault',
    ],
    diagnosticSteps: [
      'Check if the light is steady (schedule scan soon) or flashing (stop driving safely).',
      'Tighten the gas cap until it clicks and inspect its rubber seal for cracks.',
      'Plug an OBD-II scanner into the port under the driver’s dash and record ALL stored and pending codes.',
      'Capture freeze-frame data (engine speed, coolant temp, fuel trims) to see conditions when the fault triggered.',
      'Look up your exact code in the WrenchItGuide OBD-II Decoder before ordering parts.',
    ],
    possibleRepairs: [
      'Replace worn gas cap or EVAP purge valve',
      'Clean MAF sensor with dedicated MAF cleaner spray',
      'Repair vacuum leak or replace verified faulty sensor',
    ],
    toolsRequired: ['OBD-II code scanner', 'Flashlight', 'MAF-safe cleaner (if inspecting intake)'],
    safetyWarning:
      'Clearing codes without fixing the underlying fault only hides the warning temporarily and resets emissions readiness monitors.',
    whenToSeePro:
      'Consult a diagnostic specialist for persistent catalytic converter (P0420), internal engine timing, or complex wiring/network faults.',
    sampleCodes: ['P0420', 'P0456', 'P0171', 'P0128'],
  },
  {
    id: 'transmission-problems',
    title: 'Transmission Slipping & Hard Shifts',
    shortLabel: 'Transmission Issues',
    category: 'Transmission',
    severity: 'High',
    difficulty: 'Advanced',
    estimatedTime: '1-2 hours',
    component: 'Transmission',
    keywords: ['transmission', 'slipping', 'hard shift', 'jerk', 'shudder', 'delayed', 'fluid', 'dsg', 'cvt'],
    description:
      'Delayed engagement, revving without accelerating, or harsh shifts can stem from low fluid level, worn fluid, solenoid faults, or internal mechanical wear.',
    symptomsToLookFor: [
      'Engine RPM flares up briefly between gears without proportional acceleration',
      'Harsh clunk or jerk when shifting from Park to Drive/Reverse',
      'Shuddering feeling at low highway cruising speeds',
      'Dark brown or burnt-smelling transmission fluid',
    ],
    possibleCauses: [
      'Low transmission fluid level caused by cooler line or pan gasket leak',
      'Degraded or overdue transmission fluid (especially in DSG/CVT units)',
      'Failing shift solenoid or valve body speed sensor',
      'Worn torque converter clutch or internal clutch packs',
      'Broken engine or transmission mounts amplifying shift clunks',
    ],
    diagnosticSteps: [
      'Scan both Engine and Transmission (TCM) modules if your scanner supports manufacturer codes.',
      'Check transmission fluid level and color using the exact OEM temperature/procedure.',
      'Inspect transmission pan seam and cooler lines underneath for red/amber fluid seepage.',
      'Visually inspect rubber engine and transmission mounts for tearing or fluid leaks.',
    ],
    possibleRepairs: [
      'Repair pan gasket or cooler line leak and top off with exact OEM-spec fluid',
      'Perform transmission fluid and filter service at recommended intervals',
      'Replace torn transmission mount or faulty external shift solenoid',
    ],
    toolsRequired: ['OBD-II / TCM scanner', 'Jack stands & wheel chocks', 'Drain pan', 'Infrared temp thermometer', 'Fluid transfer pump'],
    safetyWarning:
      'Never use generic universal fluid where a specific OEM CVT, DSG, or ATF formulation is required. Incorrect fluid can damage the gearbox.',
    whenToSeePro:
      'Internal clutch pack wear, torque converter failure, and valve body rebuilds should be evaluated by a reputable transmission specialist.',
    sampleCodes: ['P0700', 'P0730', 'P0741'],
  },
];
