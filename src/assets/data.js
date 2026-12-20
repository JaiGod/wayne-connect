/* Wayne Connect — verified local resource data.
   Every listing cites a numbered source (see SOURCES below and sources.html).
   Last verified: December 2026. Hours and programs can change; residents are
   always told to confirm with the provider. */

const TOWN = { name: "Wayne", state: "NJ", county: "Passaic County", lat: 40.9254, lon: -74.2765, zip: "07470" };

const CATEGORIES = [
  { id: "food",       label: "Food",               icon: "🥫" },
  { id: "health",     label: "Health",             icon: "🩺" },
  { id: "mental",     label: "Mental Health",      icon: "💬" },
  { id: "seniors",    label: "Seniors",            icon: "🧓" },
  { id: "recreation", label: "Recreation",         icon: "🏊" },
  { id: "education",  label: "Libraries & Learning", icon: "📚" },
  { id: "housing",    label: "Housing & Utilities", icon: "🏠" },
  { id: "government", label: "Township Services",  icon: "🏛️" },
  { id: "transport",  label: "Transportation",     icon: "🚌" },
  { id: "youth",      label: "Youth & Families",   icon: "👪" }
];

const RESOURCES = [
  { id: "town-hall", name: "Wayne Township Municipal Building (Town Hall)", cats: ["government"],
    desc: "Main hub for township departments, including the Clerk, Health Department, Police, Engineering and Construction Code.",
    address: "475 Valley Road, Wayne, NJ 07470", phone: "973-694-1800",
    hours: "Weekdays 8:30 a.m.–4:30 p.m.; open until 7:00 p.m. on Tuesdays; closed weekends and state holidays",
    url: "https://www.waynetownship.com/", tags: "township government clerk permits records police", src: [8, 9, 27] },

  { id: "health-dept", name: "Wayne Health Department", cats: ["health"],
    desc: "Seasonal flu clinics for residents 6 months and older, a Child Health Conference (well-child clinic) for uninsured children, and fitness programs such as yoga and \"Lookin' Good\" aerobics.",
    address: "475 Valley Road, Wayne, NJ 07470", phone: "973-694-1800 ext. 3241",
    hours: "Weekdays 8:30 a.m.–4:30 p.m. Clinic appointments: ext. 3106",
    url: "https://waynetownship.com/health-home-page/health-clinics/", tags: "flu shot vaccine clinic well child uninsured yoga exercise", src: [7, 8] },

  { id: "social-services", name: "Wayne Senior & Social Services", cats: ["seniors", "food", "housing"],
    desc: "The first call for residents who need help. Staff screen requests for the Wayne Interfaith Network food pantry and provide a Senior Citizen Resource Booklet of important phone numbers.",
    address: "Town Hall, 475 Valley Road, Wayne, NJ 07470", phone: "973-694-1800 ext. 3281",
    hours: "Weekdays during Town Hall hours",
    url: "https://waynetownship.com/health-home-page/social-services-faq/", tags: "social worker assistance help screening seniors booklet", src: [2, 12] },

  { id: "win-pantry", name: "Wayne Interfaith Network (WIN) Food Pantry", cats: ["food"],
    desc: "Township food pantry run by the Wayne Interfaith Network out of the Packanack Community Church. To receive food, call Senior & Social Services first; staff screen all requests. Donations by check go to WIN, PO Box 3341, Wayne, NJ 07474.",
    address: "Packanack Community Church, Wayne, NJ", phone: "973-694-1800 ext. 3281",
    hours: "By referral after screening", url: "https://patch.com/new-jersey/wayne/wayne-interfaith-network-needs-food-pantry-donations",
    tags: "food pantry groceries donate donation hunger", src: [19, 20] },

  { id: "calvary-pantry", name: "Calvary Temple Food Pantry", cats: ["food"],
    desc: "Walk-in food pantry offering groceries, fresh food, clothing, hygiene items and household supplies. Open to anyone in Passaic County; bring photo ID. No fees.",
    address: "1111 Preakness Avenue, Wayne, NJ 07470", phone: "973-694-6406",
    hours: "Sundays 7:30–8:25 a.m.; Tuesdays 6:30–8:30 p.m.", url: "https://search.nj211.org/search/a9dc2a18-6eec-507a-b37e-073dfadfc3a6",
    tags: "food pantry clothing hygiene walk-in groceries", src: [16] },

  { id: "jfcs-pantry", name: "Jewish Family & Children's Services of Northern NJ — Wayne Food Pantry", cats: ["food"],
    desc: "Food assistance for people in need in Passaic and Bergen counties. By appointment only, once per month.",
    address: "506 Hamburg Turnpike, Suite 102, Wayne, NJ 07470", phone: "",
    hours: "By appointment", url: "https://search.nj211.org/search/5f26204b-c8e7-5dd3-854e-54d5f6781b0a",
    tags: "food pantry appointment monthly", src: [17] },

  { id: "wafaa", name: "Women and Families Ascending Association (WAFAA)", cats: ["food", "youth"],
    desc: "Emergency food assistance through a food pantry and occasional soup kitchen services. Call to schedule an intake.",
    address: "1009 Valley Road, Wayne, NJ 07470 (mailing)", phone: "201-925-1299",
    hours: "Call to schedule", url: "https://search.nj211.org/search/48660ac0-5131-5f82-9d10-97a29cd73a14",
    tags: "food pantry emergency soup kitchen women families", src: [18, 34] },

  { id: "parks-rec", name: "Wayne Parks & Recreation Department", cats: ["recreation", "seniors", "transport", "youth"],
    desc: "Youth and adult sports leagues, classes, community events, bus trips, arts programs, historic homes, field permits and senior bus transportation on set routes.",
    address: "Wayne Community Center, 1 Pike Drive, Wayne, NJ 07470", phone: "973-694-1800 ext. 3260",
    hours: "Weekdays 8:30 a.m.–4:30 p.m.; open until 7:00 p.m. on Tuesdays",
    url: "https://waynetownship.com/parks-recreation/parks-and-recreation-faq/", tags: "sports leagues classes camp events bus trips field permit senior bus", src: [1, 6] },

  { id: "community-center", name: "Wayne Township Community Center", cats: ["recreation", "youth"],
    desc: "Activities for all ages, a six-lane indoor pool, the Rosen Performing Arts Center, a fitness center and a gymnasium. Reopened on October 3.",
    address: "1 Pike Drive, Wayne, NJ 07470", phone: "973-595-0100",
    hours: "See website for current hours", url: "https://waynetownship.com/?p=36678",
    tags: "pool swim gym fitness theater performing arts birthday", src: [5, 9] },

  { id: "library-main", name: "Wayne Public Library — Main Branch", cats: ["education", "youth"],
    desc: "Books, research help, study rooms you can book online, programs for all ages and free public Wi-Fi. Member of the PALS Plus library consortium.",
    address: "461 Valley Road, Wayne, NJ 07470", phone: "973-694-4272",
    hours: "Check the library website for today's hours", url: "https://waynepubliclibrary.libcal.com/",
    tags: "library books study room wifi research programs teens kids", src: [13, 15] },

  { id: "library-preakness", name: "Wayne Public Library — Preakness Branch", cats: ["education"],
    desc: "Neighborhood branch of the Wayne Public Library inside the Wayne Civic Center.",
    address: "1006 Hamburg Turnpike, Wayne, NJ 07470", phone: "973-694-7110",
    hours: "Check the library website", url: "http://www.waynepubliclibrary.org/",
    tags: "library branch books", src: [14] },

  { id: "wifi", name: "Free Public Wi-Fi Zones", cats: ["education", "government"],
    desc: "Wayne Township and the Wayne Public Library provide free wireless internet hotspots at locations throughout the township.",
    address: "Various locations in Wayne", phone: "",
    hours: "Varies by location", url: "https://waynetownship.com/wifi-internet-access/",
    tags: "internet wifi free hotspot computer", src: [11] },

  { id: "wacci", name: "Wayne Adult Community Center (WACCI)", cats: ["seniors"],
    desc: "Social center for New Jersey residents 55 and older: card games, bridge lessons, painting, a book club, a walking group, picnics and special events. Visitors may try an activity twice before joining.",
    address: "1502 Hamburg Turnpike (Schuyler-Colfax Campus), Wayne, NJ 07470", phone: "973-633-0734",
    hours: "Monday–Friday, 9:00 a.m.–5:00 p.m. (varies by activity)", url: "https://waynetownship.com/wayne-adult-community-center/",
    tags: "seniors 55+ bridge cards painting book club social", src: [3] },

  { id: "golden-age", name: "Golden Age Circle of Wayne", cats: ["seniors"],
    desc: "A social club for adults 50 and older that meets weekly from September through June.",
    address: "Wayne PAL, 1 PAL Drive, Wayne, NJ 07470", phone: "973-694-1800 ext. 3260",
    hours: "Thursdays at 1:00 p.m., September–June", url: "https://waynetownship.com/golden-age-circle-of-wayne/",
    tags: "seniors 50+ social club meeting", src: [4] },

  { id: "nj211", name: "NJ 211", cats: ["food", "housing", "health", "mental"],
    desc: "Free, confidential information and referral service, available 24/7, that connects New Jersey residents to housing, food, health care and more.",
    address: "Statewide (phone, text and web)", phone: "211",
    hours: "24 hours a day, 7 days a week", url: "https://nj211.org/",
    tags: "referral help housing food utilities 24/7 text", src: [20] },

  { id: "nj-familycare", name: "NJ FamilyCare (Medicaid)", cats: ["health", "youth"],
    desc: "New Jersey's public health coverage program for residents of any age without employer insurance. All income-eligible children can apply, regardless of immigration status.",
    address: "Statewide (online, phone or your County Board of Social Services)", phone: "1-800-701-0710",
    hours: "Mon & Thu 8 a.m.–8 p.m.; Tue, Wed, Fri 8 a.m.–5 p.m. (TTY 711)", url: "https://njfamilycare.dhs.state.nj.us/",
    tags: "health insurance medicaid coverage kids children doctor", src: [45] },

  { id: "njhelps", name: "NJHelps (SNAP, cash aid & health screening)", cats: ["food", "housing", "health"],
    desc: "The state's free online screener: in about 5–10 minutes it shows whether you may qualify for SNAP food help, Work First NJ cash assistance and NJ FamilyCare, then lets you apply.",
    address: "Statewide (online)", phone: "1-800-792-9773",
    hours: "Online any time", url: "https://www.njhelps.gov/",
    tags: "snap food stamps ebt cash assistance benefits apply screening", src: [46] },

  { id: "adrc", name: "Aging & Disability Resource Connection (ADRC)", cats: ["seniors", "transport"],
    desc: "One toll-free number that connects older adults, adults with disabilities and caregivers to the Area Agency on Aging in their county.",
    address: "Statewide (connects to your county office)", phone: "1-877-222-3737",
    hours: "Weekday business hours", url: "https://www.nj.gov/humanservices/doas/",
    tags: "seniors aging disability caregiver home care help", src: [47] },

  { id: "988", name: "988 Suicide & Crisis Lifeline", cats: ["mental"],
    desc: "Call or text 988, or chat online, for free and confidential support from trained crisis counselors, any time.",
    address: "Nationwide (phone, text and chat)", phone: "988",
    hours: "24/7", url: "https://988lifeline.org/",
    tags: "crisis suicide mental health substance use counselor text chat", src: [20, 33] },

  { id: "mha-passaic", name: "Mental Health Association in Passaic County", cats: ["mental", "youth"],
    desc: "Mental health services and support, including the Consumer Parent Support Network at 1 Pike Drive, which helps parents living with mental illness.",
    address: "1 Pike Drive, 1st Floor, Wayne, NJ 07470 (CPSN office)", phone: "973-478-4444",
    hours: "Call for information", url: "https://www.mhapassaic.org/",
    tags: "mental health counseling parents support peer", src: [23, 25] },

  { id: "crisis-center", name: "Passaic County Crisis Screening Center — St. Joseph's", cats: ["mental", "health"],
    desc: "The county's designated crisis screening center for anyone with an urgent mental health problem. A mobile response team can come to the person's home.",
    address: "703 Main Street, Paterson, NJ 07503", phone: "",
    hours: "Urgent care", url: "https://search.nj211.org/search/d7356303-41c6-5b95-97ad-4aac4600c2f1",
    tags: "crisis psychiatric emergency mobile team", src: [24] },

  { id: "county-mh", name: "Passaic County Division of Mental Health & Addiction Services", cats: ["mental"],
    desc: "Uses state and county funding to make treatment services available, especially for residents who cannot pay. Leads the Stigma-Free Communities Initiative.",
    address: "Passaic County Department of Human Services", phone: "973-881-2834",
    hours: "Weekday business hours", url: "https://passaiccountynj.org/departments/human-services/mental-health-and-addiction-services",
    tags: "addiction treatment county stigma free", src: [21] },

  { id: "reachnj", name: "ReachNJ Addiction Help Line", cats: ["mental", "health"],
    desc: "New Jersey's addiction resource line for individuals and families looking for treatment and support.",
    address: "Statewide (phone and web)", phone: "844-732-2465",
    hours: "24/7", url: "https://www.reachnj.gov/",
    tags: "addiction substance use treatment recovery drugs alcohol", src: [21, 22] },

  { id: "nami", name: "NAMI Essex & Passaic", cats: ["mental"],
    desc: "Local affiliate of the National Alliance on Mental Illness, serving Essex and Passaic counties with support and education.",
    address: "PO Box 243, Little Falls, NJ 07424", phone: "862-297-0835",
    hours: "Call for information", url: "https://www.nami.org/",
    tags: "mental illness family support groups education", src: [26] },

  { id: "family-health", name: "NJ Family Health Line", cats: ["health", "youth"],
    desc: "24-hour helpline for expecting and new mothers, with multi-language services.",
    address: "Statewide (phone)", phone: "800-328-3838",
    hours: "24 hours", url: "https://www.nj.gov/njparentlink/hotlines",
    tags: "pregnant mother baby newborn prenatal helpline", src: [28] },

  { id: "med-drop", name: "Project Medicine Drop", cats: ["health", "government"],
    desc: "Safely dispose of old or unused medication at two Wayne locations: the Wayne Police Department Records Lobby and the Passaic County Sheriff's Office.",
    address: "475 Valley Road (Police Records Lobby) or 435 Hamburg Turnpike (Sheriff's Office)", phone: "",
    hours: "During building hours", url: "https://waynetownship.com/health-home-page/social-services-faq/",
    tags: "medicine disposal drugs pills prescriptions", src: [2] },

  { id: "energy", name: "Passaic County Weatherization & Home Energy Assistance", cats: ["housing"],
    desc: "Help with heating bills and home weatherization for low-income families. Families who are not eligible can apply for NJ SHARES.",
    address: "Passaic County", phone: "973-569-4032",
    hours: "Call for information", url: "https://waynetownship.com/health-home-page/social-services-faq/",
    tags: "heating bill utilities energy weatherization nj shares", src: [2] },

  { id: "affordable-housing", name: "Wayne Affordable Housing Office", cats: ["housing"],
    desc: "Township information on affordable housing. Note: the township does not rent low-income housing itself; property owners manage rentals and waiting lists.",
    address: "475 Valley Road, Wayne, NJ 07470", phone: "973-694-1800 ext. 3375",
    hours: "Monday–Friday, 8:30 a.m.–4:30 p.m.", url: "https://waynetownship.com/planning-and-zoning/affordable-housing-overview/additional-housing-resources/",
    tags: "affordable housing rent apartment low income", src: [10, 2] },

  { id: "dpw", name: "Department of Public Works & Recycling Center", cats: ["government", "housing"],
    desc: "Roads, snow removal, water and sewer, and the township recycling center.",
    address: "201 Dey Road, Wayne, NJ 07470", phone: "973-694-1800",
    hours: "Weekdays 7:00 a.m.–3:30 p.m.", url: "https://waynetownship.com/department-of-public-works/",
    tags: "recycling trash garbage snow roads water sewer", src: [9, 27] },

  { id: "vital-records", name: "Office of Vital Statistics", cats: ["government"],
    desc: "Birth, death and marriage records for Wayne. Call to schedule an appointment.",
    address: "475 Valley Road, Wayne, NJ 07470", phone: "973-694-1800 ext. 3205",
    hours: "By appointment", url: "https://www.waynetownship.com/",
    tags: "birth certificate death marriage records", src: [27] },

  { id: "animal-control", name: "Wayne Animal Control", cats: ["government"],
    desc: "Township animal control services.",
    address: "475 Valley Road, Wayne, NJ 07470", phone: "973-694-1800 ext. 3313",
    hours: "Call for service", url: "https://waynetownship.com/finance/mayor-proposed-municipal-budget/",
    tags: "animal dog cat stray wildlife", src: [8] },

  { id: "nj-transit", name: "NJ Transit — Wayne Service", cats: ["transport"],
    desc: "Local bus stops throughout Wayne and a transportation hub on Route 23 North.",
    address: "Route 23 North transit hub, Wayne, NJ", phone: "800-275-5555",
    hours: "Operators 8:30 a.m.–5:00 p.m. daily; automated 24 hours", url: "https://www.njtransit.com/",
    tags: "bus train commute transit route 23", src: [2] },

  { id: "wpu-library", name: "William Paterson University — Cheng Library", cats: ["education"],
    desc: "University library on the William Paterson campus in Wayne.",
    address: "300 Pompton Road, Wayne, NJ 07470", phone: "973-720-2541",
    hours: "See university website", url: "https://www.wpunj.edu/library/",
    tags: "college university library research", src: [29] },

  { id: "prevention", name: "United for Prevention in Passaic County", cats: ["youth", "mental"],
    desc: "Prevention and education programs on alcohol and drug use for Passaic County residents, based at William Paterson University.",
    address: "University Hall 364, 300 Pompton Road, Wayne, NJ 07470", phone: "973-720-3146",
    hours: "Call for information", url: "https://passaiccountynj.org/departments/human-services/mental-health-and-addiction-services",
    tags: "prevention youth teens drugs alcohol education", src: [30] },

  { id: "united-way", name: "United Way of Passaic County", cats: ["housing", "youth", "food"],
    desc: "Nonprofit that funds and connects local programs for families across Passaic County.",
    address: "Passaic County", phone: "973-279-8900",
    hours: "Call for information", url: "https://www.newbridge.org/about/resources/",
    tags: "nonprofit volunteer donate families", src: [31] }
];

/* Recurring public schedules. Dates are computed live from today's date. */
const EVENTS = [
  { id: "golden-age-mtg", title: "Golden Age Circle meeting (50+)", cat: "seniors", rule: { type: "weekly", day: 4 }, months: [9,10,11,12,1,2,3,4,5,6],
    time: "13:00", dur: 120, place: "Wayne PAL, 1 PAL Drive", src: [4], res: "golden-age" },
  { id: "calvary-sun", title: "Calvary Temple Food Pantry (walk-in)", cat: "food", rule: { type: "weekly", day: 0 },
    time: "07:30", dur: 55, place: "1111 Preakness Avenue", src: [16], res: "calvary-pantry" },
  { id: "calvary-tue", title: "Calvary Temple Food Pantry (walk-in)", cat: "food", rule: { type: "weekly", day: 2 },
    time: "18:30", dur: 120, place: "1111 Preakness Avenue", src: [16], res: "calvary-pantry" },
  { id: "late-tue", title: "Town Hall late hours (open until 7 p.m.)", cat: "government", rule: { type: "weekly", day: 2 },
    time: "16:30", dur: 150, place: "475 Valley Road", src: [8, 27], res: "town-hall" },
  { id: "planning-board", title: "Planning Board public meeting", cat: "government", rule: { type: "nth", day: 1, n: [2, 4] },
    time: "19:30", dur: 120, place: "Council Chambers, 475 Valley Road", src: [32], res: "town-hall" },
  { id: "zoning-board", title: "Board of Adjustment public meeting", cat: "government", rule: { type: "nth", day: 1, n: [1, 3] },
    time: "19:30", dur: 120, place: "Council Chambers, 475 Valley Road", src: [32], res: "town-hall" },
  { id: "library-board", title: "Library Board meeting", cat: "education", rule: { type: "nth", day: 2, n: [2] },
    time: "19:00", dur: 90, place: "Main Library, 461 Valley Road (2nd floor)", src: [32], res: "library-main", timeNote: "Time not published; confirm with the library" },
  { id: "edc", title: "Economic Development Commission meeting", cat: "government", rule: { type: "nth", day: 3, n: [3] }, months: [1,2,3,4,5,6,9,10,11],
    time: "19:00", dur: 90, place: "Mayor's Conference Room, Town Hall", src: [32], res: "town-hall", timeNote: "Time not published; confirm with the Clerk" }
];

const SOURCES = {
  1: ["Township of Wayne — Parks and Recreation FAQ", "https://waynetownship.com/parks-recreation/parks-and-recreation-faq/"],
  2: ["Township of Wayne — Social Services FAQ", "https://waynetownship.com/health-home-page/social-services-faq/"],
  3: ["Township of Wayne — Wayne Adult Community Center", "https://waynetownship.com/wayne-adult-community-center/"],
  4: ["Township of Wayne — Golden Age Circle of Wayne", "https://waynetownship.com/golden-age-circle-of-wayne/"],
  5: ["Township of Wayne — Wayne Township Community Center", "https://waynetownship.com/?p=36678"],
  6: ["Township of Wayne — Parks & Recreation", "https://waynetownship.com/?p=12205"],
  7: ["Township of Wayne — Health Department Clinics", "https://waynetownship.com/health-home-page/health-clinics/"],
  8: ["Township of Wayne — Municipal Building General Numbers", "https://waynetownship.com/finance/mayor-proposed-municipal-budget/"],
  9: ["Township of Wayne — Department of Public Works", "https://waynetownship.com/department-of-public-works/"],
  10: ["Township of Wayne — Additional Housing Resources", "https://waynetownship.com/planning-and-zoning/affordable-housing-overview/additional-housing-resources/"],
  11: ["Township of Wayne — Wi-Fi Internet Access", "https://waynetownship.com/wifi-internet-access/"],
  12: ["Township of Wayne — Senior Citizens Advisory Committee", "https://waynetownship.com/boards-and-committees/senior-citizens-advisory-committee/"],
  13: ["LibraryLinkNJ — Wayne Public Library", "https://librarylinknj.org/library/3155"],
  14: ["LibraryLinkNJ — Preakness Branch Library", "https://librarylinknj.org/index.php/library/3156"],
  15: ["Wayne Public Library — Events, Spaces and Research Appointments", "https://waynepubliclibrary.libcal.com/"],
  16: ["NJ 211 — Food Pantry, Calvary Temple of Wayne", "https://search.nj211.org/search/a9dc2a18-6eec-507a-b37e-073dfadfc3a6"],
  17: ["NJ 211 — Food Pantry, JFCS of Northern New Jersey (Wayne)", "https://search.nj211.org/search/5f26204b-c8e7-5dd3-854e-54d5f6781b0a"],
  18: ["NJ 211 — Food Pantry, WAFAA", "https://search.nj211.org/search/48660ac0-5131-5f82-9d10-97a29cd73a14"],
  19: ["Patch — Wayne Interfaith Network Needs Food Pantry Donations", "https://patch.com/new-jersey/wayne/wayne-interfaith-network-needs-food-pantry-donations"],
  20: ["NJ Department of Children and Families — Community Support Contacts", "https://www.nj.gov/dcf/reporting/how/CommunitySupportContacts_1025.pdf"],
  21: ["Passaic County — Mental Health and Addiction Services", "https://passaiccountynj.org/departments/human-services/mental-health-and-addiction-services"],
  22: ["Passaic County — Social Services Information", "https://passaiccountynj.org/home/showpublisheddocument/3984/637678200839970000"],
  23: ["Wayne Public Schools — Mental Health and Wellness Resources", "https://sites.google.com/wayneschools.com/menu/mental-health-and-wellness-resources"],
  24: ["NJ 211 — County Crisis Screening Center, Saint Joseph's", "https://search.nj211.org/search/d7356303-41c6-5b95-97ad-4aac4600c2f1"],
  25: ["NJ 211 — Consumer Parent Support Network, MHA in Passaic County", "https://search.nj211.org/search/a88c49ab-2fce-57f9-9b0f-ab85c4ed47f7"],
  26: ["NAMI — NAMI Essex & Passaic contact information", "https://nami.org/?p=56823"],
  27: ["Township of Wayne (archived site) — Town Hall, DPW and Vital Statistics hours", "https://casite-484605.cloudaccess.net/vital-statistics.html"],
  28: ["NJ Parent Link — Hotlines", "https://www.nj.gov/njparentlink/hotlines"],
  29: ["William Paterson University — Library", "https://wpunj.edu/human-resources/jobs-careers-comp/professional-and-organizational-development/library.html"],
  30: ["Passaic County — Mental Health and Addiction Services Resources (PDF)", "https://passaiccountynj.org/home/showpublisheddocument/2178/637671335263770000"],
  31: ["Newbridge Services — Community Resources", "https://www.newbridge.org/about/resources/"],
  32: ["Township of Wayne (archived site) — Boards and Committees", "https://casite-484605.cloudaccess.net/boards.html"],
  33: ["NJ Department of Human Services — 988 Suicide & Crisis Lifeline", "https://nj.gov/humanservices/dmhas/crisis"],
  34: ["Lemontree Food Helpline — Wayne locations", "https://foodhelpline.org/directory/locations/old_wayne"],
  35: ["OpenStreetMap contributors (ODbL) via the Overpass API — live map data", "https://www.openstreetmap.org/copyright"],
  36: ["W3C — Web Content Accessibility Guidelines (WCAG) 2.2", "https://www.w3.org/TR/WCAG22/"],
  37: ["Google web.dev — Web Vitals", "https://web.dev/articles/vitals"],
  38: ["Braille Institute — Atkinson Hyperlegible typeface", "https://www.brailleinstitute.org/freefont/"],
  39: ["Pew Research Center — Mobile Fact Sheet", "https://www.pewresearch.org/internet/fact-sheet/mobile/"],
  40: ["Nielsen Norman Group — Usability 101", "https://www.nngroup.com/articles/usability-101-introduction-to-usability/"],
  41: ["Music: TAD, \"lofi Compilation\" (CC0 public domain), OpenGameArt.org", "https://opengameart.org/content/lofi-compilation"],
  42: ["Sound effects: SFX Kit by Wyzowl (CC0 public domain)", "https://github.com/wyzowl/sfx-kit"],
  43: ["Wayne Connect screen designs (Figma)", "https://www.figma.com/design/ItQI3EjVIf2cTt8N4Vv7PK"],
  44: ["Intro music: “Epic Trailer Teaser” by jeremusic70, plus a cinematic boom by Universfield and a riser by Dragon Studio (Pixabay Content License, free to use)", "https://pixabay.com/service/license-summary/"],
  45: ["NJ FamilyCare — Apply / Need help (NJ Department of Human Services)", "https://njfamilycare.dhs.state.nj.us/apply.aspx"],
  46: ["NJ SNAP — Who is eligible? and NJHelps.gov screening (NJ Department of Human Services)", "https://www.nj.gov/humanservices/njsnap/apply/eligibility/index.shtml"],
  47: ["NJ Division of Aging Services — County Offices on Aging / ADRC", "https://www.nj.gov/humanservices/doas/assistance/county-offices"]
};

/* Map coordinates for verified addresses (geocoded with OpenStreetMap Nominatim, Dec. 2026). */
const GEO = {"town-hall": [40.92908, -74.23145], "health-dept": [40.92908, -74.23145], "social-services": [40.92908, -74.23145], "calvary-pantry": [40.92885, -74.22598], "jfcs-pantry": [40.95503, -74.21139], "wafaa": [40.9463, -74.22753], "parks-rec": [40.95052, -74.22078], "community-center": [40.95052, -74.22078], "library-main": [40.92856, -74.23201], "library-preakness": [40.96026, -74.23411], "wacci": [40.96659, -74.25483], "golden-age": [40.91134, -74.25766], "mha-passaic": [40.95052, -74.22078], "crisis-center": [40.90361, -74.16573], "affordable-housing": [40.92908, -74.23145], "dpw": [40.91026, -74.25245], "vital-records": [40.92908, -74.23145], "animal-control": [40.92908, -74.23145], "wpu-library": [40.94402, -74.19952], "prevention": [40.94402, -74.19952], "med-drop": [40.92908, -74.23145]};
RESOURCES.forEach(r => { if (GEO[r.id]) [r.lat, r.lon] = GEO[r.id]; });

/* Lets the server-side AI function reuse this exact data (single source of truth). */
if (typeof module !== "undefined") module.exports = { TOWN, CATEGORIES, RESOURCES, EVENTS, SOURCES };
