import {
  BRAKE_GUIDE_IMAGE_PATH,
  DIAGNOSTICS_IMAGE_PATH,
  HERO_IMAGE_PATH,
  MAINTENANCE_IMAGE_PATH,
} from './catalogConstants.ts';
import type { Article } from '../types/repair.ts';

const LIB_CREATED_BASE = '2026-12-01T12:00:00.000Z';

function makeTip(
  num: number,
  data: Omit<Article, 'id' | 'authorId' | 'authorName' | 'published' | 'publicationStatus' | 'createdAt' | 'updatedAt' | 'publishedAt'>,
): Article {
  const padded = String(num).padStart(2, '0');
  const day = String(Math.min(28, num)).padStart(2, '0');
  const ts = `2026-12-${day}T12:00:00.000Z`;
  return {
    ...data,
    id: `tip_lib_${padded}`,
    authorId: 'admin_diyer_kevin',
    authorName: 'Admin',
    published: true,
    publicationStatus: 'published',
    publishedAt: ts,
    createdAt: LIB_CREATED_BASE,
    updatedAt: ts,
  };
}

export const AUTOMOTIVE_TIPS_PART_1: Article[] = [
  makeTip(1, {
    slug: '10-things-every-car-owner-should-check-once-a-month',
    title: '10 Things Every Car Owner Should Check Once a Month',
    category: 'General Car Tips',
    summary:
      'A quick 15-minute monthly walk-around catches low tires, weak fluids, and worn wipers long before they leave you stranded.',
    imageUrl: HERO_IMAGE_PATH,
    imageAlt: 'Clean workshop bay prepared for a routine monthly car inspection',
    imageCaption: 'Fifteen quiet minutes once a month saves hours on the side of the road.',
    readingMinutes: 6,
    featured: true,
    tags: ['monthly checklist', 'car basics', 'preventive care'],
    primaryKeyword: 'monthly car checklist',
    secondaryKeywords: ['car maintenance tips', 'everyday car care', 'preventive checks'],
    seoTitle: '10 Things Every Car Owner Should Check Monthly',
    metaDescription:
      'Use this simple 15-minute monthly car checklist to catch tire wear, low fluids, lighting issues, and battery trouble before expensive breakdowns happen.',
    seoScore: 95,
    faqsJson: JSON.stringify([
      {
        question: 'Do I need tools for a monthly car check?',
        answer:
          'Only a basic tire pressure gauge and a paper towel for the dipstick. Everything else can be checked by eye and a quick walk around the car.',
      },
      {
        question: 'Should fluids be checked when the engine is hot or cold?',
        answer:
          'Check coolant and engine oil on a level surface after the engine has cooled for at least 10 minutes so you get an accurate reading and avoid burns.',
      },
      {
        question: 'What if I barely drive my car?',
        answer:
          'Low mileage still ages rubber, batteries, and fluids. Keeping a monthly glance catches flat-spotted tires, sluggish batteries, and rodent chew marks early.',
      },
    ]),
    body: `Most expensive car repairs do not start out dramatic. They begin as a slow tire leak, a cracked wiper blade, or a slightly low coolant bottle that goes unnoticed for six months. Setting aside fifteen minutes on the first weekend of every month keeps almost any car feeling solid and predictable.

## Quick Monthly Walk-Around Checklist

Grab a tire gauge and a clean rag, park on flat ground, and run down this list in order.

1. **Tire pressure (including the spare):** Underinflated tires wear faster on the edges, run hotter, and quietly burn extra fuel. Check them cold before driving.
2. **Tire tread and sidewalls:** Look for nails, bulges, cracking, or uneven wear that hints at an alignment issue.
3. **Engine oil level and color:** Pull the dipstick, wipe it clean, reinsert, and read it. Oil should sit between the MIN and MAX marks.
4. **Coolant reservoir level:** Check the translucent tank from the outside while the engine is cold—never open a hot radiator cap.
5. **Windshield washer fluid:** Top it off with temperature-appropriate fluid so salt, dust, and bugs never blind you mid-commute.
6. **Brake and exterior lights:** Walk around with the hazards on and ask someone—or use a garage wall reflection—to verify brake lights and turn signals.
7. **Wiper blades:** Run a finger gently along the rubber edge. Tears, stiffness, or chattering mean it is time for fresh blades.
8. **Under-car leak check:** Glance at the spot where you normally park for fresh oily puddles, sweet-smelling green/pink coolant, or rusty drips.
9. **Dashboard warning lights:** Watch the cluster when you turn the key on. Every bulb should light briefly and then go dark after starting.
10. **Battery terminals:** Pop the hood and check for fuzzy white or bluish corrosion around the clamps.

| Check Item | Quick Time | What Signals Trouble |
| --- | --- | --- |
| Tire pressure & tread | 4 min | More than 3–4 PSI low or exposed wear bars |
| Engine oil & coolant | 3 min | Below MIN line or milky residue |
| Lights & wipers | 3 min | Dim bulb, rapid blinker, or streaking |
| Battery & parking spot | 2 min | Fuzzy terminal crust or fresh colored puddle |

## Turn Small Finds Into Simple Fixes

If something looks off, snap a quick photo before wiping anything away. Review our [fluid check basics](/tips/fluid-check-basics-oil-coolant-brake-fluid) and [tire care guide](/tips/tire-care-made-simple-pressure-rotation-tread) whenever a reading looks borderline, log reminders in the [Maintenance Planner](/maintenance), or upload a clear photo to the [AI Photo Assistant](/photo-assistant) if you spot an unfamiliar component under the hood.

## Final Thoughts

You do not need a lift or a giant toolbox to be a sharp car owner. Fifteen calm minutes once a month turns most surprise breakdowns into small, cheap Saturday errands.`,
  }),

  makeTip(2, {
    slug: 'simple-habits-that-help-any-car-last-past-200000-miles',
    title: 'Simple Habits That Help Any Car Last Past 200,000 Miles',
    category: 'General Car Tips',
    summary:
      'Longevity has less to do with luck and more to do with gentle warm-ups, timely fluids, and fixing small annoyances promptly.',
    imageUrl: MAINTENANCE_IMAGE_PATH,
    imageAlt: 'Mechanic inspecting a clean modern engine bay during routine upkeep',
    imageCaption: 'Smooth driving and steady fluid changes add years to almost any vehicle.',
    readingMinutes: 5,
    featured: false,
    tags: ['high mileage', 'longevity', 'car ownership'],
    primaryKeyword: 'make your car last longer',
    secondaryKeywords: ['high mileage tips', 'car longevity habits', 'everyday driving care'],
    seoTitle: 'Simple Habits to Help Any Car Reach 200,000 Miles',
    metaDescription:
      'Practical daily habits—from calm cold starts to steady fluid changes—that help everyday cars stay reliable well past 200,000 miles.',
    seoScore: 92,
    faqsJson: JSON.stringify([
      {
        question: 'Should I let my car idle for 10 minutes to warm up?',
        answer:
          'No. Modern fuel-injected engines warm up best with 30 seconds of idling followed by gentle driving until the temperature needle reaches normal.',
      },
      {
        question: 'Is short-trip driving really hard on a car?',
        answer:
          'Yes. Frequent trips under 10 minutes prevent oil and exhaust moisture from fully evaporating, so consider the severe-service oil schedule.',
      },
    ]),
    body: `Walk through any repair shop parking lot and talk to drivers whose cars have quietly passed 200,000 miles. Almost none of them do magic tricks. They just respect a handful of boring, repeatable habits.

## Drive Gently When the Engine Is Cold

Metal expands as it heats up, and cold oil takes a moment to coat everything smoothly. Start the car, buckle your seatbelt, give it about 30 seconds, and then drive softly for the first five to ten minutes without slamming the throttle.

## Respect All Fluids—Not Just Engine Oil

Drivers rarely forget oil changes, yet brake fluid, coolant, and transmission fluid quietly age right alongside them. Fresh fluid costs far less than a seized brake caliper or tired radiator.

- Keep oil changes on a steady mileage **and** time interval.
- Flush brake fluid every two to three years to prevent internal moisture corrosion.
- Refresh coolant before its additives break down and turn acidic.

## Fix Small Problems Before They Stack

One worn suspension bushing puts extra load on tires, shocks, and tie rods. One weak ignition coil makes the engine work harder and risks damaging the catalytic converter. Handling minor noises early prevents the dreaded repair snowball—start with the [monthly car checklist](/tips/10-things-every-car-owner-should-check-once-a-month) and our guide to [common car noises](/tips/why-cars-squeak-rattle-hum-urgent-vs-normal). Track upcoming checks in the [Maintenance Planner](/maintenance) and inspect warning codes early with the [OBD2 Code Lookup](/obd-codes).

## Keep It Clean Underneath

Road salt, mud, and trapped leaves hold moisture against brake lines and rocker panels. A quick underbody rinse after winter storms protects the metal parts you never see.

## Final Thoughts

High mileage is usually earned one unhurried morning at a time. Treat the car steadily, listen when it sounds different, and it will pay you back with years of quiet miles.`,
  }),

  makeTip(3, {
    slug: 'fluid-check-basics-oil-coolant-brake-fluid',
    title: 'Fluid Check Basics: Oil, Coolant, Brake Fluid, and More',
    category: 'Maintenance Tips',
    summary:
      'Learn where the key fluid reservoirs sit under the hood, what healthy fluids look like, and when to top up versus visit a shop.',
    imageUrl: MAINTENANCE_IMAGE_PATH,
    imageAlt: 'Under-hood fluid reservoirs and dipstick neatly arranged for inspection',
    imageCaption: 'Knowing five caps under the hood gives you an instant health check.',
    readingMinutes: 7,
    featured: true,
    tags: ['fluids', 'engine oil', 'coolant', 'brake fluid'],
    primaryKeyword: 'how to check car fluids',
    secondaryKeywords: ['car fluid colors', 'engine oil check', 'coolant reservoir'],
    seoTitle: 'Fluid Check Basics: Oil, Coolant, Brake & Washer Fluid',
    metaDescription:
      'A plain-English guide to checking engine oil, coolant, brake fluid, power steering, and washer fluid safely on everyday vehicles.',
    seoScore: 96,
    faqsJson: JSON.stringify([
      {
        question: 'Can I mix different coolant colors together?',
        answer:
          'Avoid mixing coolant types. Use the exact chemistry specified in your owner’s manual, or top off with distilled water in a temporary emergency.',
      },
      {
        question: 'What does it mean if my brake fluid looks low?',
        answer:
          'Brake fluid normally drops slightly as brake pads wear thin. A sudden drop points to a leak and should be inspected immediately before driving far.',
      },
      {
        question: 'What does milky engine oil mean?',
        answer:
          'A creamy, milkshake-like appearance can mean coolant is mixing with oil—or heavy condensation from very short trips. Have a mechanic inspect it right away.',
      },
    ]),
    body: `Opening the hood for the first time can feel like staring at a plate of plastic spaghetti. The good news is that everyday fluid checks boil down to just four or five clearly labeled caps—and checking them safely takes less than five minutes.

## Five Essential Fluids Under the Hood

| Fluid | Healthy Look | Key Safety Rule |
| --- | --- | --- |
| Engine oil | Amber to dark brown on dipstick | Check level on flat ground after resting 10 min |
| Coolant | Clear translucent pink, green, orange, or blue | **Never** open the cap while the engine is hot |
| Brake fluid | Clear pale yellow inside tank | Dropping rapidly means a leak or worn pads |
| Washer fluid | Bright blue/orange/green | Do not substitute plain water in freezing weather |
| Power steering (if equipped) | Clean red or amber (electric steering has none) | Wipe cap dirt away before opening |

## Step-by-Step Safe Check

1. Park on level pavement with the parking brake firmly set.
2. Turn the engine off and let it cool down for at least 10 minutes.
3. Read the coolant and brake fluid levels right through the plastic reservoirs—no need to unscrew caps unless topping off.
4. Pull the oil dipstick, wipe it clean on a paper towel, seat it all the way back in, and pull it out once more to read the film line.

### When Top-Offs Are Not Enough

If you keep adding oil or coolant every couple of weeks, topping off only masks the symptom. Check our [Diagnostic Center](/diagnostics) to trace common leaks, read how to protect your cooling system in our [summer heat care guide](/tips/summer-heat-car-care-cooling-ac-battery), and log every top-off inside your [Maintenance Planner](/maintenance) so you can spot patterns clearly.

## Final Thoughts

Fluid checks give you the clearest early-warning system on any car. Once you recognize what normal looks like under your own hood, changes jump out immediately.`,
  }),

  makeTip(4, {
    slug: 'understanding-maintenance-schedules-without-overpaying',
    title: 'Understanding Maintenance Schedules Without Overpaying',
    category: 'Maintenance Tips',
    summary:
      'Separate essential factory maintenance from optional upsells by reading your owner’s schedule like a calm, informed driver.',
    imageUrl: DIAGNOSTICS_IMAGE_PATH,
    imageAlt: 'Driver reviewing automotive maintenance checklist and tools in a garage',
    imageCaption: 'Your factory schedule is the calmest source of truth in the shop.',
    readingMinutes: 6,
    featured: false,
    tags: ['maintenance schedule', 'service intervals', 'ownership'],
    primaryKeyword: 'car maintenance schedule',
    secondaryKeywords: ['service intervals', 'avoid shop upsells', 'factory maintenance'],
    seoTitle: 'How to Read Car Maintenance Schedules Without Overpaying',
    metaDescription:
      'Learn the difference between normal and severe service intervals and how to prioritize essential maintenance over unnecessary add-ons.',
    seoScore: 91,
    faqsJson: JSON.stringify([
      {
        question: 'How do I know if I fall under the severe maintenance schedule?',
        answer:
          'Most daily commuters do: short trips under 10 miles, heavy stop-and-go traffic, dusty roads, towing, or extreme hot/cold climates all count as severe use.',
      },
      {
        question: 'Are chemical fuel-system flushes required at every service?',
        answer:
          'Usually no. Unless your owner’s manual explicitly lists a flush or you have confirmed symptoms, quality fuel and regular maintenance keep systems clean.',
      },
    ]),
    body: `Almost everyone has walked out of a service counter wondering whether they genuinely needed three different flushes—or just an oil change and a cabin filter. Your car’s factory maintenance schedule cuts straight through the guesswork.

## Normal vs. Severe Duty

Most manuals publish two columns. People often assume "severe" means racing up mountains, yet everyday city life usually qualifies:

- Short commutes where the engine barely warms up.
- Heavy stop-and-go traffic or long idling.
- Hot summers, freezing winters, salty or dusty roads.

When in doubt, leaning slightly closer to the severe schedule for engine oil and air filters is smart, low-cost insurance.

## Mileage vs. Time

Both matter. Rubber belts, brake fluid, and coolant age with the calendar even when the odometer barely moves. If you drive only 4,000 miles a year, still change oil at least once every 12 months.

## Three Questions to Ask Before Approving Extra Work

- **Is this listed in the factory manual for my current mileage?**
- **Is there a visible measurement or symptom (like pad thickness in millimeters or a failed test)?**
- **Can I prioritize safety items today and schedule wear items next month?**

Good shops welcome clear, calm questions—and tracking past work in the [Maintenance Planner](/maintenance) keeps you from paying twice for the same filter or fluid. Pair this schedule with our [tips for lowering repair bills](/tips/smart-ways-to-lower-car-repair-bills) and [easy under-an-hour DIY jobs](/tips/easy-diy-car-jobs-under-an-hour) to cut annual upkeep even further.

## Final Thoughts

You never have to guess at the service counter. Follow the factory schedule, prioritize safety and fluids first, and save your money for items backed by clear evidence.`,
  }),

  makeTip(5, {
    slug: 'easy-diy-car-jobs-under-an-hour',
    title: 'Easy DIY Car Jobs You Can Do in Your Driveway in Under an Hour',
    category: 'DIY Automotive Tips',
    summary:
      'Build real confidence with beginner-friendly weekend jobs that require minimal tools and save solid cash right away.',
    imageUrl: BRAKE_GUIDE_IMAGE_PATH,
    imageAlt: 'Tidy set of basic automotive tools ready for quick DIY driveway maintenance',
    imageCaption: 'Starting with small, reversible jobs builds real mechanical confidence.',
    readingMinutes: 6,
    featured: false,
    tags: ['DIY', 'beginner', 'air filter', 'wipers'],
    primaryKeyword: 'easy DIY car maintenance',
    secondaryKeywords: ['beginner car repairs', 'driveway car jobs', 'save money DIY'],
    seoTitle: 'Easy DIY Car Jobs You Can Finish in Under an Hour',
    metaDescription:
      'Start wrenching safely with simple under-an-hour DIY car jobs including cabin filters, wipers, engine air filters, bulbs, and battery terminal cleaning.',
    seoScore: 93,
    faqsJson: JSON.stringify([
      {
        question: 'Which DIY job is the absolute easiest for a beginner?',
        answer:
          'Wiper blades and engine air filters take 5–10 minutes with almost no tools and give instant, rewarding results.',
      },
      {
        question: 'Can doing my own simple maintenance void a warranty?',
        answer:
          'In most regions, basic maintenance does not void coverage as long as you use proper parts and keep dated receipts and mileage notes.',
      },
    ]),
    body: `You do not need to drop a transmission to save real money on car care. Five straightforward jobs handle a huge share of routine shop invoices—and every one of them builds the comfort level you need for bigger projects later.

## 5 Great First-Time DIY Projects

1. **Wiper blades (10 minutes):** Lift the arm carefully (lay a folded towel on the glass first so a snapped arm never cracks the windshield) and click the new blade in place.
2. **Engine air filter (10–15 minutes):** Unclip the plastic airbox, swap the dusty element, check the airflow direction, and latch it tightly.
3. **Cabin air filter (15–20 minutes):** Usually tucked behind the glovebox. Swapping it refreshes airflow and reduces stale A/C smells.
4. **Headlight or interior bulbs (15–30 minutes):** Wear clean nitrile gloves so skin oils never shorten halogen bulb life.
5. **Cleaning battery terminals (20 minutes):** Brush away chalky corrosion carefully with protective eyewear and a baking-soda solution, then rinse and dry before tightening snugly.

## Keep Receipts and Take One Quick Photo

Take a picture of the old setup before unclipping anything so reassembly takes zero guesswork. Before raising the car or buying sockets, review our [safe jacking and lifting rules](/tips/safe-jacking-and-lifting-rules-for-diy-drivers) and [essential starter tool kit](/tips/essential-starter-tool-kit-for-car-owners). You can also browse recommendations in the [Parts & Tools Center](/parts-tools) or step-by-step walk-throughs in the [Repair Guides Library](/guides).

## Final Thoughts

Start with quick wins where you can see the improvement right away. After two or three easy driveway jobs, popping the hood stops feeling intimidating and starts feeling genuinely satisfying.`,
  }),

  makeTip(6, {
    slug: 'how-to-organize-a-clean-safe-home-garage-setup',
    title: 'How to Organize a Clean, Safe Home Garage Setup',
    category: 'DIY Automotive Tips',
    summary:
      'A well-lit, clutter-free workspace turns messy weekend maintenance into safer, faster, stress-free repairs.',
    imageUrl: HERO_IMAGE_PATH,
    imageAlt: 'Organized home garage bay with bright overhead lighting and clear floor space',
    imageCaption: 'Good lighting and a clean floor matter more than a wall full of expensive tools.',
    readingMinutes: 5,
    featured: false,
    tags: ['garage setup', 'safety', 'organization'],
    primaryKeyword: 'home garage organization tips',
    secondaryKeywords: ['DIY workspace', 'safe garage setup', 'mechanic lighting'],
    seoTitle: 'How to Set Up a Clean, Safe Home Garage Workspace',
    metaDescription:
      'Simple layout, lighting, spill control, and safety upgrades that make working on your car at home faster, cleaner, and safer.',
    seoScore: 90,
    faqsJson: JSON.stringify([
      {
        question: 'What is the single best low-cost upgrade for a home garage?',
        answer:
          'Bright LED shop lights plus a magnetic parts tray. Seeing bolts clearly and never losing them on the floor saves endless frustration.',
      },
      {
        question: 'How should I store used motor oil safely?',
        answer:
          'Seal it inside a clean, clearly labeled drain pan or jug and drop it off at a local auto parts store or municipal recycling center.',
      },
    ]),
    body: `Half the time people hate working on their own car, it is not the repair—it is crawling around in dim light searching for one dropped 10mm socket. A simple, tidy garage setup changes everything.

## Build Around Three Practical Zones

- **Active tool zone:** Keep your most-used sockets, screwdrivers, torque wrench, and pliers within arm’s reach.
- **Fluids & rags zone:** Store oil, cleaners, brake fluid, and shop towels on a sturdy shelf away from floor moisture and heaters.
- **Safety corner:** Keep nitrile gloves, safety glasses, wheel chocks, kitty litter (for quick oil spills), and a rated ABC fire extinguisher easy to grab.

## Upgrade Visibility First

Bright overhead LED strips combined with a rechargeable magnetic work light let you spot tiny leaks, worn hoses, and hidden clips immediately.

## The Magnetic Tray Rule

Never balance removed bolts on the windshield cowl or radiator support. Drop every fastener into a magnetic dish in the order it comes off. Follow our [safe jacking and lifting rules](/tips/safe-jacking-and-lifting-rules-for-diy-drivers) every time you work underneath, pick reliable gear from the [essential starter tool kit guide](/tips/essential-starter-tool-kit-for-car-owners), and browse everyday essentials in the [Parts & Tools Center](/parts-tools).

## Final Thoughts

You do not need a magazine-cover workshop. Clean concrete, bright light, labeled shelves, and a place for every bolt make every driveway repair calmer and safer.`,
  }),

  makeTip(7, {
    slug: 'simple-tricks-to-make-your-car-battery-last-longer',
    title: 'Simple Tricks to Make Your Car Battery Last Years Longer',
    category: 'Car Care',
    summary:
      'Heat, short trips, and loose clamps kill batteries quietly. These straightforward habits squeeze extra reliable years out of yours.',
    imageUrl: DIAGNOSTICS_IMAGE_PATH,
    imageAlt: 'Automotive battery terminals being checked inside a diagnostic garage bay',
    imageCaption: 'A clean, firmly mounted battery handles extreme weather much better.',
    readingMinutes: 6,
    featured: true,
    tags: ['car battery', 'cold starts', 'car care'],
    primaryKeyword: 'make car battery last longer',
    secondaryKeywords: ['car battery tips', 'prevent dead battery', 'battery maintenance'],
    seoTitle: 'Simple Tricks to Make Your Car Battery Last Longer',
    metaDescription:
      'Avoid surprise dead batteries with easy care habits: limit draining short trips, clean terminals, park out of extreme heat, and use a maintainer when parked.',
    seoScore: 95,
    faqsJson: JSON.stringify([
      {
        question: 'How long does an average car battery last?',
        answer:
          'Most 12V batteries last 3 to 5 years. Extreme summer heat often shortens lifespan even if the battery finally fails on the first cold morning.',
      },
      {
        question: 'Do short 5-minute drives really drain a battery?',
        answer:
          'Yes. Starting takes a large burst of power, and a very brief trip may not give the alternator enough time to recharge what was just used.',
      },
      {
        question: 'Should I disconnect my battery if I travel for a month?',
        answer:
          'A smart trickle maintainer is usually better than disconnecting, because it keeps modern modules happy without wiping radio or readiness settings.',
      },
    ]),
    body: `Nobody ever gets a polite calendar invite from a dying car battery. It always waits until a freezing Monday morning or a pouring-rain grocery run. Most batteries only manage three to five years, yet a few low-effort habits help yours land firmly on the high end of that range.

## Why Batteries Actually Fail Early

Cold mornings get the blame, but **summer heat** does much of the quiet damage inside the case by accelerating chemical wear. Cold simply exposes a battery that is already tired.

## 5 Habits That Stretch Battery Life

1. **Take a longer drive once a week:** If your routine is all five-minute errands, one steady 20–30 minute drive gives the alternator room to top the battery fully back up.
2. **Switch off lights and accessories before turning the key:** Leaving heated seats, blowers, and headlights loading the system during cold starts strains an aging battery.
3. **Keep terminals clean and snug:** Fuzzy corrosion adds electrical resistance and blocks charging current.
4. **Use a smart maintainer on parked cars:** Vehicles that sit for weeks lose charge steadily to clock and security modules.
5. **Avoid leaving the car in ACC mode:** Playing the stereo or charging laptops with the engine off drains starting reserves faster than most people realize.

## Watch for Early Warning Signs

Slow cranking, flickering cabin lights on startup, or a battery case older than four years are clear hints to get a quick free load test at a parts store—or check related charging symptoms inside the [Diagnostic Center](/diagnostics). For seasonal prep, see our [winter car prep checklist](/tips/winter-car-prep-checklist-cold-starts-tires-emergency-gear) and [summer heat car care guide](/tips/summer-heat-car-care-cooling-ac-battery).

## Final Thoughts

Keep the battery clean, let it fully recharge regularly, and test it proactively once it hits year three. You will almost never need jumper cables on a rushed morning.`,
  }),

  makeTip(8, {
    slug: 'tire-care-made-simple-pressure-rotation-tread',
    title: 'Tire Care Made Simple: Pressure, Rotation, and Tread Checks',
    category: 'Car Care',
    summary:
      'Tires are the only part of your car touching the road. A quick glance at pressure, rotation, and tread wear saves cash and boosts grip.',
    imageUrl: BRAKE_GUIDE_IMAGE_PATH,
    imageAlt: 'Technician inspecting tire tread depth and wheel hardware on a passenger vehicle',
    imageCaption: 'Door-jamb sticker numbers—not the sidewall maximum—are your target PSI.',
    readingMinutes: 5,
    featured: false,
    tags: ['tires', 'tire pressure', 'tread wear', 'safety'],
    primaryKeyword: 'tire care tips',
    secondaryKeywords: ['tire pressure check', 'tire rotation schedule', 'read tread wear'],
    seoTitle: 'Tire Care Made Simple: Pressure, Rotation & Tread Checks',
    metaDescription:
      'Protect grip, comfort, and tire lifespan with easy checks for cold tire pressure, uneven wear patterns, and timely rotations.',
    seoScore: 92,
    faqsJson: JSON.stringify([
      {
        question: 'Should I fill tires to the PSI printed on the tire sidewall?',
        answer:
          'No. The sidewall lists the tire’s maximum safe pressure. Always use the recommended PSI printed on the sticker inside your driver’s door jamb.',
      },
      {
        question: 'How often should tires be rotated?',
        answer:
          'Most everyday cars benefit from rotating tires every 5,000 to 7,500 miles so front and rear pairs wear evenly.',
      },
    ]),
    body: `Four palm-sized patches of rubber handle all your braking, steering, and accelerating. Keeping them healthy takes almost no money and directly protects both your wallet and your stopping distance.

## Use the Door-Jamb Sticker, Not the Sidewall

Open the driver’s door and look for the yellow-and-white tire loading placard. Check pressure when tires are cold—every 10°F drop in outdoor temperature trims roughly 1 PSI.

## Read What Tread Wear Is Telling You

| Wear Pattern | Most Likely Cause | Simple Next Step |
| --- | --- | --- |
| Both outer edges worn | Underinflation | Set correct cold PSI monthly |
| Center strip worn down | Overinflation | Release excess PSI to door-jamb spec |
| One inner or outer edge worn | Alignment out of spec | Book a wheel alignment check |
| Feathered or cupped blocks | Worn shocks or skipped rotations | Rotate and inspect suspension |

## Simple Rotation Rhythm

Pairing tire rotations with every oil change (or every 5,000–7,500 miles) is effortless to remember and keeps tread depth balanced across all four corners. Track dates inside your [Maintenance Planner](/maintenance), check how soft tires affect MPG in our [fuel-saving maintenance guide](/tips/car-maintenance-fixes-that-stop-wasting-fuel), and keep wet-weather grip sharp with our [rain and fog driving tips](/tips/how-to-drive-smoothly-in-rain-fog-and-slick-roads).

## Final Thoughts

Good tire habits deliver quieter rides, sharper wet-weather braking, and thousands of bonus miles out of every set you buy.`,
  }),

  makeTip(9, {
    slug: 'everyday-driving-habits-that-improve-gas-mileage',
    title: 'Everyday Driving Habits That Quietly Improve Your Gas Mileage',
    category: 'Fuel Economy',
    summary:
      'You do not need hypermiling tricks—smooth throttle, steady speed, and looking farther ahead immediately stretch every tank.',
    imageUrl: HERO_IMAGE_PATH,
    imageAlt: 'Open road readiness and smooth driving preparation in a clean shop setting',
    imageCaption: 'Every time you brake hard, you throw away momentum your fuel already paid for.',
    readingMinutes: 5,
    featured: false,
    tags: ['fuel economy', 'mpg', 'driving habits'],
    primaryKeyword: 'improve gas mileage tips',
    secondaryKeywords: ['better mpg driving', 'save fuel everyday', 'fuel efficiency habits'],
    seoTitle: 'Everyday Driving Habits That Improve Gas Mileage',
    metaDescription:
      'Real-world, comfortable driving adjustments that boost MPG without slowing traffic—smooth acceleration, looking ahead, and trimming unnecessary idling.',
    seoScore: 93,
    faqsJson: JSON.stringify([
      {
        question: 'Does cruise control always save gas?',
        answer:
          'On flat highways, yes—it holds steady throttle smoothly. On steep rolling hills, gently feathering speed yourself can actually burn slightly less fuel.',
      },
      {
        question: 'Uses more gas: windows down or air conditioning on?',
        answer:
          'At city speeds, open windows usually cost less energy. At highway speeds, aerodynamic drag from open windows typically beats the load of the A/C.',
      },
    ]),
    body: `Saving fuel rarely comes from gimmicky plug-in gadgets or additives. The biggest, free gains live right behind the steering wheel in how smoothly you build and carry speed.

## Look Three Cars Ahead

Jackrabbit starts and last-second braking erase efficiency fast. Watching traffic flow farther down the road lets you ease off the gas earlier and glide cleanly through turning lights instead of slamming the brakes.

## Practical MPG Wins That Feel Effortless

- **Ease onto the throttle:** Build speed calmly rather than mashing the pedal to reach the same red light.
- **Trim excess trunk weight:** Carrying unused gym gear, bags of sand, or heavy boxes all summer drags MPG down silently.
- **Pull unused roof racks:** Empty cargo boxes and crossbars add noticeable wind resistance at highway speeds.
- **Skip long idling:** If you are parked waiting safely for more than a minute or two, shutting off the engine saves fuel.
- **Combine short errands:** A warmed-up engine runs significantly more efficiently than three separate cold starts.

## Keep Highway Speed Sensible

Aerodynamic drag rises steeply above 60–65 mph. Dropping from 78 mph to 70 mph rarely adds much trip time, yet you will see the fuel gauge stay noticeably happier. If mileage still feels off, rule out mechanical drag with our [fuel-wasting maintenance fixes guide](/tips/car-maintenance-fixes-that-stop-wasting-fuel), double-check cold PSI using our [tire care basics](/tips/tire-care-made-simple-pressure-rotation-tread), and track fuel-economy service items in the [Maintenance Planner](/maintenance).

## Final Thoughts

Smooth driving does not just save cash at the pump—it stretches brake pad life, calms traffic stress, and makes every commute noticeably smoother.`,
  }),

  makeTip(10, {
    slug: 'car-maintenance-fixes-that-stop-wasting-fuel',
    title: 'Car Maintenance Fixes That Stop Wasting Fuel',
    category: 'Fuel Economy',
    summary:
      'When your MPG suddenly dips, the culprit is often something mechanical like low tires, dragging brakes, or a tired oxygen sensor.',
    imageUrl: DIAGNOSTICS_IMAGE_PATH,
    imageAlt: 'Diagnostic bay setup for tracking down poor fuel economy causes',
    imageCaption: 'A sudden drop in MPG is often your car whispering that a wear item needs attention.',
    readingMinutes: 5,
    featured: false,
    tags: ['fuel economy', 'mpg drop', 'maintenance'],
    primaryKeyword: 'why is my car burning more gas',
    secondaryKeywords: ['poor mpg fixes', 'maintenance for fuel economy', 'low tire mpg'],
    seoTitle: 'Car Maintenance Fixes That Stop Wasting Fuel',
    metaDescription:
      'Spot the most common mechanical reasons for poor gas mileage—from underinflated tires and dragging brakes to worn spark plugs and thermostat issues.',
    seoScore: 91,
    faqsJson: JSON.stringify([
      {
        question: 'Does a dirty engine air filter hurt gas mileage on modern cars?',
        answer:
          'On modern fuel-injected cars, a mildly dusty filter mostly trims peak power rather than MPG, though a severely clogged filter still deserves replacement.',
      },
      {
        question: 'Can a bad thermostat hurt fuel economy?',
        answer:
          'Yes. A thermostat stuck open keeps the engine running too cool, prompting the computer to inject extra fuel continuously.',
      },
    ]),
    body: `If your driving routine has not changed yet you are visiting the pump more often, mechanical drag or inaccurate sensor data is usually behind it.

## Five Usual Suspects Behind Lower MPG

1. **Underinflated tires:** Soft tires increase rolling resistance immediately—check cold PSI first since it is free.
2. **Stuck brake caliper or slide pins:** If one wheel feels unusually hot after a normal drive, a dragging pad may be fighting the engine nonstop.
3. **Cold-running engine (stuck thermostat):** If the temp gauge sits low in cool weather or the heater feels weak, the engine may stay stuck in warm-up enrichment.
4. **Aging spark plugs or oxygen sensors:** Misfires and lazy fuel-trim readings quietly waste unburned gas.
5. **Winter fuel blends:** Keep in mind that seasonal gas formulations naturally shave 1–3 MPG even on perfectly healthy cars.

## Scan Before Guessing

If a check engine light accompanies lower mileage, pull stored trouble codes in the [OBD2 Code Lookup](/obd-codes) before replacing parts blindly. You can also pair these checks with our [check engine light first steps](/tips/why-check-engine-light-turns-on-what-to-do-first) and [everyday MPG driving habits](/tips/everyday-driving-habits-that-improve-gas-mileage).

## Final Thoughts

Before blaming fuel prices alone, check tire pressure, watch engine temperature, and notice how smoothly the car coasts. Basic mechanical health pays itself back right at the pump.`,
  }),

  makeTip(11, {
    slug: 'things-you-should-never-do-while-driving',
    title: 'Things You Should Never Do While Driving (Even If Everyone Else Does)',
    category: 'Driving Tips',
    summary:
      'Everyday habits like resting your hand on the shifter or riding the brakes slowly chew through expensive parts.',
    imageUrl: HERO_IMAGE_PATH,
    imageAlt: 'Driver cockpit care and smooth mechanical operation awareness',
    imageCaption: 'Small mechanical habits add up over thousands of miles of daily driving.',
    readingMinutes: 5,
    featured: false,
    tags: ['driving habits', 'wear and tear', 'transmission'],
    primaryKeyword: 'things you should never do to your car',
    secondaryKeywords: ['bad driving habits', 'protect transmission', 'save brakes'],
    seoTitle: 'Things You Should Never Do to Your Car While Driving',
    metaDescription:
      'Avoid expensive wear and tear by breaking common driving habits like shifting before stopping, riding the brakes, and ignoring low fuel levels.',
    seoScore: 94,
    faqsJson: JSON.stringify([
      {
        question: 'Does running on fumes actually hurt the fuel pump?',
        answer:
          'Frequently driving near empty leaves the in-tank electric fuel pump hotter and more likely to pull debris, shortening its service life.',
      },
      {
        question: 'Why should I use the parking brake on automatics?',
        answer:
          'On any slope, setting the parking brake before shifting to Park keeps the vehicle’s weight off the tiny parking pawl inside the transmission.',
      },
    ]),
    body: `Cars are tougher than people give them credit for, yet a handful of sneaky habits grind down parts years ahead of schedule—usually without drivers even realizing it.

## 7 Habits Worth Breaking Today

- **Shifting from Reverse to Drive while still rolling:** Always pause at a complete stop so the transmission is not forced to absorb the reversal shock.
- **Skipping the parking brake on hills:** That loud metallic *clunk* when pulling out of Park means the transmission’s small parking pin was holding the whole car.
- **Riding the brakes down long hills:** Tap or shift down a gear instead so rotors and pads do not overheat and warp.
- **Running the tank down to empty every week:** Gasoline helps cool the in-tank fuel pump. Treating a quarter tank as "empty" is a great rule.
- **Resting your hand on a manual gear shifter:** Steady pressure gently loads internal shift forks over time.
- **Blasting over potholes and speed bumps:** Slowing down protects wheel rims, tires, alignments, and shock seals.
- **Ignoring the first warning chirp or light:** Catching a problem early is almost always cheaper than waiting until it becomes loud.

If you hear something unusual or spot an icon on the dash, check our [common car noises guide](/tips/why-cars-squeak-rattle-hum-urgent-vs-normal) and [dashboard warning lights guide](/tips/dashboard-warning-lights-explained-plain-english), or compare symptoms inside the [Diagnostic Center](/diagnostics).

## Final Thoughts

Good mechanical empathy feels effortless once you notice it. Brake gently, come to full stops before shifting, keep a little buffer in the gas tank, and your car’s toughest parts will stay happy for years.`,
  }),

  makeTip(12, {
    slug: 'how-to-drive-smoothly-in-rain-fog-and-slick-roads',
    title: 'How to Drive Smoothly in Rain, Fog, and Slick Roads',
    category: 'Driving Tips',
    summary:
      'Calm inputs, doubled following distance, and the right headlight choice make wet and foggy drives far less stressful.',
    imageUrl: BRAKE_GUIDE_IMAGE_PATH,
    imageAlt: 'Well-maintained tires and brake hardware ready for wet road traction',
    imageCaption: 'Smooth steering and generous spacing keep traction predictable in bad weather.',
    readingMinutes: 5,
    featured: false,
    tags: ['wet weather', 'fog driving', 'defensive driving'],
    primaryKeyword: 'driving in rain and fog tips',
    secondaryKeywords: ['prevent hydroplaning', 'slick road driving', 'headlights in fog'],
    seoTitle: 'How to Drive Smoothly in Rain, Fog & Slick Roads',
    metaDescription:
      'Practical defensive driving advice for rain, hydroplaning, fog, and slick pavement—including spacing, headlight settings, and calm braking.',
    seoScore: 90,
    faqsJson: JSON.stringify([
      {
        question: 'Should I use high beams in thick fog?',
        answer:
          'No. High beams reflect right back off water droplets and create a bright white wall. Stick with low beams or dedicated fog lights.',
      },
      {
        question: 'What should I do if my car starts to hydroplane?',
        answer:
          'Stay calm, keep the steering wheel aimed straight down your lane, and ease smoothly off the accelerator until grip returns—avoid slamming the brakes.',
      },
    ]),
    body: `Wet pavement changes how every car responds—even modern ones packed with stability electronics. The secret to staying relaxed is giving yourself more time and making gentler inputs.

## Five Rain & Fog Fundamentals

1. **Double your following distance:** Stopping on wet asphalt takes substantially longer, especially during the first 20 minutes of rain when road oils float to the surface.
2. **Switch off cruise control:** You want instant, natural throttle feedback if tires brush standing water.
3. **Use low beams, never high beams in fog:** Low beams light the lane markers directly ahead instead of blinding you with glare.
4. **Slow down before standing puddles:** Avoiding puddles is best; if unavoidable, drive smoothly straight through them.
5. **Check wipers and defroster early:** Good tires and crisp wiper blades do more for rainy safety than anything else on the car.

Before bad weather hits, check tread depth with our [tire care guide](/tips/tire-care-made-simple-pressure-rotation-tread), review the [winter car prep checklist](/tips/winter-car-prep-checklist-cold-starts-tires-emergency-gear), keep essentials stocked using our [car emergency kit guide](/tips/what-to-keep-in-your-car-emergency-kit), and inspect braking or traction symptoms early in the [Diagnostic Center](/diagnostics).

## Final Thoughts

Every electronic safety aid works best when the tires still have room to grip. Slow down slightly, widen your gap, and keep your hands smooth and steady.`,
  }),
];
