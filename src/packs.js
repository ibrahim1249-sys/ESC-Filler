/* ESC Filler v2: rule packs, control checklists and default wording.
   All wording is our own. Municipal values come from the published documents listed in each pack's sources. */
(function (root) {

  // ---------- Site-wide checklists ----------
  const CHECKLISTS = {
    core: {
      name: 'Standard ESC checklist',
      // flagOn: which answer needs a note ("No" for most; "Yes" for the problem questions)
      items: [
        { q: 'Is the current approved ESC plan (latest revision) available on site or online?', flagOn: 'No' },
        { q: 'Are controls installed where the ESC plan shows them?', flagOn: 'No' },
        { q: 'Have corrective actions from the last inspection been completed?', flagOn: 'No' },
        { q: 'Are all storm inlets on and next to the site protected?', flagOn: 'No' },
        { q: 'Are perimeter controls keeping sediment on site?', flagOn: 'No' },
        { q: 'Are roads and sidewalks next to the site free of tracked sediment?', flagOn: 'No' },
        { q: 'Are stockpiles located away from flow paths and inlets, with perimeter control and cover where required?', flagOn: 'No' },
        { q: 'Are disturbed or inactive areas stabilized within the required time?', flagOn: 'No' },
        { q: 'Was sediment-laden water leaving the site at the time of inspection?', flagOn: 'Yes' },
        { q: 'Are fuel, concrete washout, waste and other pollutants contained?', flagOn: 'No' }
      ]
    },
    calgary: {
      name: 'City of Calgary ESC inspection checklist',
      // Questions as they appear on the City of Calgary ESC Inspection Sheet (2021), typo corrected.
      items: [
        { q: 'Are the approved ESC documents and inspection sheets available on-site?', flagOn: 'No' },
        { q: 'Does the site match the approved drawing(s)?', flagOn: 'No' },
        { q: 'Are all inlet protection devices approved on the drawing?', flagOn: 'No' },
        { q: 'Are all stockpiles properly located and stabilized?', flagOn: 'No' },
        { q: 'Are construction exits properly installed and maintained?', flagOn: 'No' },
        { q: 'Does the site appear adequately protected with existing controls?', flagOn: 'No' },
        { q: 'If required, has mandatory cover been installed on inactive areas after 30 days of them being idle?', flagOn: 'No' },
        { q: 'If after Nov 15, has proper winter shut down occurred?', flagOn: 'No' },
        { q: 'Has discharge of sediment to the street, storm system, neighbouring property, environmental reserve or water body been prevented?', flagOn: 'No' },
        { q: 'Have all other environmental concerns been mitigated?', flagOn: 'No' }
      ]
    },
    sprucegrove: {
      name: 'City of Spruce Grove minimum inspection checklist',
      items: [
        { q: 'Are stripped areas, exposed soil and steep slopes protected or stabilized?', flagOn: 'No' },
        { q: 'Are waterways and drainage ways protected and stabilized?', flagOn: 'No' },
        { q: 'Are perimeter controls in place and working?', flagOn: 'No' },
        { q: 'Are off-site and downstream properties and waterways protected?', flagOn: 'No' },
        { q: 'Are construction entrances stabilized?', flagOn: 'No' },
        { q: 'Are sediment controls in place and working?', flagOn: 'No' },
        { q: 'Are transport (track-out) controls in place and working?', flagOn: 'No' },
        { q: 'Are erosion controls in place and working?', flagOn: 'No' }
      ]
    }
  };

  // ---------- Rule packs ----------
  const PACKS = {
    core: {
      region: 'General', id: 'core', name: 'Standard (national best practice)', short: 'Standard',
      status: 'Best-practice baseline',
      checklist: 'core',
      frequency: 'Weekly, and after significant rain, snowmelt or high wind',
      rain: { mm: 12, hours: 24, text: '12 mm or more in 24 hours (best-practice default)' },
      melt: 'After snowmelt or rain on thawing ground',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      retention: 'Keep inspection records at least 3 years after final stabilization (recommended).',
      requireProfessional: false,
      allControls: false,
      notes: [
        'Sediment entering fish habitat can be a Fisheries Act matter. For projects near water over 1 hectare, Fisheries and Oceans Canada expects inspection and monitoring to follow CAN/CSA W202-18.',
        'Report sediment releases to the provincial or territorial environment ministry as its rules require.'
      ],
      triggers: {},
      sources: [
        { t: 'Fisheries and Oceans Canada, Planning for land-based erosion and sediment control (interim standard, March 2026)', u: 'https://www.dfo-mpo.gc.ca/pnw-ppe/standards-normes/erosion-sediment-eng.html' },
        { t: 'CSA Group, CAN/CSA W202-18 Erosion and sediment control inspection and monitoring', u: 'https://www.csagroup.org/store/product/CAN-CSA-W202-18/' }
      ]
    },
    calgary: {
      region: 'Alberta: Calgary region', id: 'calgary', name: 'City of Calgary', short: 'Calgary',
      status: 'From published City documents',
      checklist: 'calgary',
      frequency: 'At least every 7 days, plus windy weather, significant precipitation and melt events',
      rain: { mm: 12, hours: 24, text: '12 mm or more in any 24 hours, or rain/snowmelt on wet or thawing soil' },
      melt: 'Rain or snowmelt on wet or thawing soil',
      dueHours: { urgent: 24, high: 72, routine: 72 },
      dueRule: 'Corrective actions as soon as possible and no later than 72 hours after the deficiency is identified (Standard Specifications 100.13).',
      retention: 'Keep records at least 2 years after final site stabilization (Standard Specifications 100.8).',
      winter: 'Winter is Nov 1 to Apr 30. Inspections may drop to every 28 days (plus rain and melt events) only with an approved Winter Inspection Frequency Reduction Request. A pre-winter inspection against the winterization plan is required.',
      completion: 'Inspections stop only with written City permission: site matches final drawings, temporary controls removed, 80% stabilized.',
      qualification: 'Qualified inspector: ESC-trained (typically CAN-CISEC, CESSWI or CPESC) or supervised by someone who is.',
      requireProfessional: false,
      allControls: true,
      requiredFields: ['fileNo', 'owner', 'escConsultant', 'drawings', 'projectStart', 'projectEnd', 'credentials'],
      notes: [
        'List every control on the approved drawing with its location, a photo and an observation, not only deficiencies.',
        'Remove sediment tracked onto City streets immediately.'
      ],
      triggers: {
        silt_fence: 'Clean out at 50% of fence height; remove ponded water within 24 h of a storm; clean to 100% before winter.',
        fibre_roll: 'Wattles: remove sediment at one-third of exposed height. Filtering logs: replace at half the product height.',
        inlet_curb: 'Remove sediment after each runoff event.',
        inlet_area: 'Remove sediment after each runoff event.',
        pond: 'Clean out at one-third of design depth (marker stake required); dewater water standing over 3 days; clean to 100% before winter.',
        entrance: 'Inspect daily during active work; remove tracked sediment from City streets immediately.',
        check_dam: 'Repair displacement or damage immediately.'
      },
      sources: [
        { t: 'City of Calgary, Stormwater inspection resources', u: 'https://calgary.ca/water/stormwater/stormwater-inspection.html' },
        { t: 'City of Calgary, ESC Standard Specifications 2022', u: 'https://www-prd.calgary.ca/content/dam/www/uep/water/documents/water-documents/esc-2022/2022-esc-standard-specifications.pdf' },
        { t: 'City of Calgary, ESC Inspection Sheet 2021', u: 'https://www.calgary.ca/content/dam/www/uep/water/documents/water-documents/watersheds-and-rivers/erosion-sediment-control/esc-inspection-sheet-2021.docm' }
      ]
    },
    chestermere: {
      region: 'Alberta: Calgary region', id: 'chestermere', name: 'City of Chestermere', short: 'Chestermere',
      status: 'From published City standards; practices follow Calgary',
      checklist: 'calgary',
      frequency: 'Weekly, by the P.Eng or CPESC named by the developer, from stripping and grading until the last FAC',
      rain: { mm: 12, hours: 24, text: 'Not set by Chestermere; Calgary value used (12 mm in 24 hours)' },
      melt: 'Follows Calgary guidelines',
      dueHours: { urgent: 24, high: 72, routine: 72 },
      dueRule: 'Areas affected by a failed ESC measure must be cleaned up within 24 hours. A City notice not acted on within 72 hours can lead to a stop-work order.',
      retention: 'Weekly inspection records are submitted with each CCC and FAC and must be available to the City on request.',
      qualification: 'Monitoring by a Professional Engineer or CPESC named by the developer.',
      requireProfessional: true,
      allControls: true,
      requiredFields: ['owner', 'professional', 'drawings', 'credentials'],
      notes: [
        'ESC measures must be in place, and confirmed in a report signed by a P.Eng or CPESC, before stripping, grading or construction.',
        'Dewatering must meet the City of Calgary ESC Guidelines; discharge onto land or infrastructure the developer does not control needs City approval.'
      ],
      triggers: {},
      inherits: 'calgary',
      sources: [
        { t: 'City of Chestermere, 2026 Engineering Design and Construction Standards, s.2.13', u: 'https://thecityofchestermere.ca/cityservices/wp-content/uploads/sites/9/2026/01/2026-Engineering-Design-and-Construction-Standards.pdf' }
      ]
    },
    strathmore: {
      region: 'Alberta: Calgary region', id: 'strathmore', name: 'Town of Strathmore', short: 'Strathmore',
      status: 'From published Town standards; practices follow Calgary',
      checklist: 'calgary',
      frequency: 'Monthly or bi-monthly, as set by the Town for the project; winter every 2 to 3 months',
      rain: { mm: 15, hours: 48, text: '15 mm or more over 48 hours' },
      melt: 'After melting that lasts more than two consecutive days',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      dueRule: 'Areas affected by a failed ESC measure must be cleaned up within 24 hours. A Town notice not acted on within 72 hours can lead to a stop-work order.',
      retention: 'Inspection reports must be available to the Town on request at any time during construction.',
      qualification: 'Monitoring by a Professional Engineer or CPESC named by the developer, until the last FAC.',
      requireProfessional: true,
      allControls: false,
      requiredFields: ['owner', 'professional', 'drawings', 'credentials'],
      notes: [
        'A Town permit is needed to discharge impounded water to sanitary, storm (including ponds) or off-site areas; a Town representative must witness turbidity testing first.'
      ],
      triggers: {},
      inherits: 'calgary',
      sources: [
        { t: 'Town of Strathmore, Engineering Design and Construction Standards (Feb 2025), s.2.16', u: 'https://www.strathmore.ca/media/olahixxi/engineering-design-and-construction-standards-manual_202502.pdf' }
      ]
    },
    rockyview: {
      region: 'Alberta: Calgary region', id: 'rockyview', name: 'Rocky View County', short: 'Rocky View',
      status: 'From published County Servicing Standards',
      checklist: 'core',
      frequency: 'Weekly (within a 6 to 8 day window), after 12 mm or more of rain, and after thaw or melt events',
      rain: { mm: 12, hours: 24, text: '12 mm or more of rain' },
      melt: 'After thaw or melt events',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      retention: 'Keep reports on site where possible. ESC logs or inspection reports go with the CCC package where applicable.',
      qualification: 'Inspections by the company responsible for the ESC report and plan.',
      requireProfessional: false,
      allControls: false,
      requiredFields: ['owner', 'drawings'],
      recordNotified: true,
      notes: [
        'Each report records control descriptions, photos, date, weather, temperature, maintenance needs, and who was notified and when.',
        'Catch basin barriers are inspected weekly.',
        'Stockpiles and graded areas are seeded within 45 days (s.802). Pumping runoff to storm sewers needs County permission.',
        'Builders and contractors receive separate written notices of infractions.'
      ],
      triggers: {},
      sources: [
        { t: 'Rocky View County Servicing Standards (April 2025), s.806', u: 'https://www.rockyview.ca/Portals/0/Files/BuildingPlanning/Standards/Servicing-Standards.pdf' }
      ]
    },
    foothills: {
      region: 'Alberta: Calgary region', id: 'foothills', name: 'Foothills County', short: 'Foothills',
      status: 'No published inspection rules found; confirm with the County',
      checklist: 'core',
      frequency: 'Not published. Standard default used: weekly and after significant rain or melt.',
      rain: { mm: 12, hours: 24, text: 'Not published; standard default (12 mm in 24 hours)' },
      melt: 'Standard default',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      retention: 'Not published. Keep records at least 3 years after final stabilization (recommended).',
      qualification: 'Not published. ESC drawings must be prepared by an APEGA professional engineer.',
      requireProfessional: false,
      allControls: false,
      requiredFields: ['owner', 'drawings'],
      notes: [
        'Check the development agreement for ESC inspection and reporting conditions.'
      ],
      triggers: {},
      sources: [
        { t: 'Foothills County Land Use Bylaw appendices (July 2024)', u: 'https://www.foothillscountyab.ca/sites/default/files/2024-07/Updated%20Appendix%20July%201_2024.pdf' }
      ]
    },
    ab: {
      region: 'Alberta: provincial', id: 'ab', name: 'Alberta (provincial baseline)', short: 'Alberta',
      status: 'Baseline: no provincial inspection frequency; municipal packs add detail',
      checklist: 'core',
      frequency: 'Not set provincially. Weekly and after significant rain or melt recommended.',
      rain: { mm: 12, hours: 24, text: '12 mm in 24 hours (Calgary-region practice; default)' },
      melt: 'After snowmelt or thaw',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      retention: 'Keep inspection records at least 3 years after final stabilization (recommended).',
      qualification: 'Not set provincially. A trained inspector is recommended (CSA W202 defines a qualified ESC inspector).',
      requireProfessional: false, allControls: false,
      requiredFields: ['owner', 'drawings'],
      notes: [
        'Report a sediment release to a watercourse or wetland to Alberta Environment and Protected Areas, 24-hour line 1-800-222-6514.',
        'Use the municipal pack where the site has one (Calgary, Edmonton and others).'
      ],
      triggers: {},
      sources: [
        { t: 'City of Calgary ESC Guidelines (lists the AEPA 24-hour release line)', u: 'https://www.calgary.ca/UEP/Water/Documents/Water-Documents/ESC-2017-Guidelines.pdf' },
        { t: 'Fisheries and Oceans Canada interim standard (2026)', u: 'https://www.dfo-mpo.gc.ca/pnw-ppe/standards-normes/erosion-sediment-eng.html' }
      ]
    },
    bc: {
      region: 'British Columbia', id: 'bc', name: 'British Columbia (provincial baseline)', short: 'BC',
      status: 'Baseline from BC joint professional practice guidelines and DFO turbidity guidance; most Lower Mainland cities have their own bylaw',
      water: { ntu: 25, ntuStorm: 100, ph: null, text: 'Common BC criteria (DFO guidance): 25 NTU normally, 100 NTU during and 24 h after a significant rainfall' },
      checklist: 'core',
      frequency: 'Typical: weekly in fall, winter and early spring; every two weeks in late spring and summer; plus before, during and after storms',
      rain: { mm: 25, hours: 24, text: 'Over 25 mm in 24 hours (common BC practice; example in the BC guidelines)' },
      melt: 'During high-risk wet weather',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      retention: 'Engineering and geoscience professionals keep project documentation at least 10 years (BC guidelines).',
      qualification: 'An ESC Monitor whose minimum qualifications are set in the ESC plan; many BC cities require a registered professional.',
      requireProfessional: false, allControls: false,
      requiredFields: ['owner', 'drawings'],
      notes: [
        'Common discharge criteria from DFO guidance used by BC cities: 25 NTU normally, up to 100 NTU during and 24 h after a significant rainfall.',
        'Each monitoring record: date and time, weather, measures and their effectiveness, maintenance needs, non-conformances, receiving environment, discharges and water samples, equipment calibration, photos, and site communications.',
        'Engineering and geoscience professionals keep project records at least 10 years.'
      ],
      triggers: {},
      sources: [
        { t: 'Joint Professional Practice Guidelines: Erosion and Sediment Control (EGBC, BCIA, CAB, Feb 2024)', u: 'https://www.bcia.com/sites/default/files/imce/Practice%20Areas%20%26%20Guidelines/PP%20GuidelinesErosion%20and%20Sediment%20Control-BCIA%2C%20CAB%2C%20EGBC%2C%20Feb%202024.pdf' },
        { t: 'City of Abbotsford ESC Bylaw guidelines (DFO turbidity criteria)', u: 'https://www.Abbotsford.ca/sites/default/files/2021-02/Guidelines%20For%20Erosion%20And%20Sediment%20Control%20Bylaw%202000m2%20or%20Larger.pdf' }
      ]
    },
    sk: {
      region: 'Saskatchewan', id: 'sk', name: 'Saskatchewan (provincial baseline)', short: 'Saskatchewan',
      status: 'Baseline: no provincial inspection frequency found',
      checklist: 'core',
      frequency: 'Not set provincially. Inspect after every heavy rainfall or snowmelt and regularly during the project; weekly recommended.',
      rain: { mm: 12, hours: 24, text: 'Heavy rainfall (no amount set; 12 mm default)' },
      melt: 'After every heavy rainfall or snowmelt event (silt fence)',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      retention: 'Keep inspection records at least 3 years after final stabilization (recommended).',
      qualification: 'Not set provincially. A trained inspector is recommended (CSA W202 defines a qualified ESC inspector).',
      requireProfessional: false, allControls: false,
      requiredFields: ['owner', 'drawings'],
      notes: [
        'Water Security Agency permits may add ESC conditions; inspect, repair and maintain measures until the project is stabilized.',
        'Highways guidance: remove sediment at one-third of silt fence or check dam height.'
      ],
      triggers: {},
      sources: [
        { t: 'Saskatchewan Ministry of Highways, Environmental Best Practices: ESC (2012)', u: 'https://publications.saskatchewan.ca/api/v1/products/110757/formats/124304/download' },
        { t: 'Water Security Agency, Preventing the discharge of deleterious substances', u: 'https://wsask.ca/recreation-environment/aquatic-habitat-protection/preventing-the-discharge-of-deleterious-substances/' }
      ]
    },
    mb: {
      region: 'Manitoba', id: 'mb', name: 'Manitoba (provincial baseline)', short: 'Manitoba',
      status: 'Baseline: no provincial or Winnipeg inspection frequency found; confirm with the municipality',
      checklist: 'core',
      frequency: 'Not set provincially. Weekly and after significant rain or melt recommended.',
      rain: { mm: 12, hours: 24, text: 'Not set (12 mm default)' },
      melt: 'After snowmelt',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      retention: 'Keep inspection records at least 3 years after final stabilization (recommended).',
      qualification: 'Not set provincially. A trained inspector is recommended (CSA W202 defines a qualified ESC inspector).',
      requireProfessional: false, allControls: false,
      requiredFields: ['owner', 'drawings'],
      notes: [
        'Check project approvals and development agreements for ESC conditions.'
      ],
      triggers: {},
      sources: [
        { t: 'Fisheries and Oceans Canada interim standard (2026)', u: 'https://www.dfo-mpo.gc.ca/pnw-ppe/standards-normes/erosion-sediment-eng.html' }
      ]
    },
    on: {
      region: 'Ontario', id: 'on', name: 'Ontario (provincial baseline)', short: 'Ontario',
      status: 'Baseline: conservation authorities and municipalities set the detail; many reference the TRCA 2019 guide or CSA W202',
      checklist: 'core',
      frequency: 'Typically weekly, plus after significant rain or snowmelt',
      rain: { mm: 25, hours: 24, text: '25 mm in 24 hours (Ontario stormwater works regulation definition of a significant storm)' },
      melt: 'After significant snowmelt',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      retention: 'Keep inspection records at least 3 years after final stabilization (recommended).',
      qualification: 'Not set provincially. A trained inspector is recommended (CSA W202 defines a qualified ESC inspector).',
      requireProfessional: false, allControls: false,
      requiredFields: ['owner', 'drawings'],
      notes: [
        'Use the conservation authority or municipal pack where one applies (Toronto area, London).',
        'Some municipalities require ESC plans to have regard to CSA W202 or the TRCA guide (e.g. Greater Sudbury).'
      ],
      triggers: {},
      sources: [
        { t: 'O. Reg. 137/25, Storm Water Management Works (definition of significant storm event)', u: 'https://www.ontario.ca/laws/regulation/250137' },
        { t: 'Greater Sudbury special provision 805 (references CSA W202 / TRCA)', u: 'https://www.greatersudbury.ca/do-business/infrastructure-and-city-construction/engineering-services/technical-documents/design-standards-for-linear-construction/design-standards-for-linear-construction-by-category/cgs-standard-special-provisions/temp-erosion-sp-pdf/' }
      ]
    },
    qc: {
      region: 'Quebec', id: 'qc', name: 'Quebec (provincial baseline)', short: 'Quebec',
      status: 'Draft baseline: guidance mostly in French and set by municipalities or project approvals; confirm locally',
      checklist: 'core',
      frequency: 'Not set provincially. Weekly and after significant rain recommended.',
      rain: { mm: 12, hours: 24, text: 'Not set (12 mm default)' },
      melt: 'After snowmelt (spring freshet)',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      retention: 'Keep inspection records at least 3 years after final stabilization (recommended).',
      qualification: 'Not set provincially. A trained inspector is recommended (CSA W202 defines a qualified ESC inspector).',
      requireProfessional: false, allControls: false,
      requiredFields: ['owner', 'drawings'],
      notes: [
        'Municipal guides exist (e.g. Ville de Sherbrooke, 2013). Reports produced in English; a French report option is a future feature.'
      ],
      triggers: {},
      sources: [
        { t: 'Ville de Sherbrooke, Guide de contrôle de l\'érosion et des sédiments (2013)', u: 'https://collections.banq.qc.ca/document/s/t/BhAdlvWVgfAf1cN6iTGGuQ' },
        { t: 'Fisheries and Oceans Canada interim standard (2026)', u: 'https://www.dfo-mpo.gc.ca/pnw-ppe/standards-normes/erosion-sediment-eng.html' }
      ]
    },
    ns: {
      region: 'Atlantic Canada', id: 'ns', name: 'Nova Scotia (provincial baseline)', short: 'Nova Scotia',
      status: 'From the NS Guide to Developing ESC Plans (Jan 2025); values come from each ESC plan or approval',
      checklist: 'core',
      frequency: 'Regular monitoring, especially before, during and after storms; the ESC plan sets the interval',
      rain: { mm: 12, hours: 24, text: 'Storm events (no amount set; 12 mm default)' },
      melt: 'Spring freshet is a contingency trigger',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      retention: 'Keep inspection records at least 3 years after final stabilization (recommended).',
      qualification: 'A person with ESC inspection knowledge and experience; engineering work by a professional engineer.',
      requireProfessional: false, allControls: false,
      requiredFields: ['owner', 'drawings'],
      notes: [
        'Releases of substances, including sediment, must be reported under the Environment Act: nearest NSECC regional office in the day, 1-800-565-1633 after hours.',
        'Stabilize bare soil left inactive 30 days or longer.',
        'Halifax stormwater standards reference the NS ESC Handbook for Construction Sites.'
      ],
      triggers: {},
      sources: [
        { t: 'Nova Scotia, Guide to Developing Erosion and Sediment Control Plans (2025)', u: 'https://www.novascotia.ca/nse/surface.water/docs/guide-developing-erosion-sediment-control-plans-en.pdf' },
        { t: 'HRM and Halifax Water Stormwater Management Standards', u: 'https://www.halifax.ca/sites/default/files/documents/city-hall/legislation-by-laws/2020-010-OP.pdf' }
      ]
    },
    nb: {
      region: 'Atlantic Canada', id: 'nb', name: 'New Brunswick (provincial baseline)', short: 'New Brunswick',
      status: 'Baseline: no provincial inspection frequency found; check watercourse and wetland alteration permits',
      checklist: 'core',
      frequency: 'Not set provincially. Weekly and after significant rain recommended.',
      rain: { mm: 12, hours: 24, text: 'Not set (12 mm default)' },
      melt: 'After snowmelt',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      retention: 'Keep inspection records at least 3 years after final stabilization (recommended).',
      qualification: 'Not set provincially. A trained inspector is recommended (CSA W202 defines a qualified ESC inspector).',
      requireProfessional: false, allControls: false,
      requiredFields: ['owner', 'drawings'],
      notes: [
        'Watercourse and Wetland Alteration permits and NB Transportation contracts may set ESC conditions.'
      ],
      triggers: {},
      sources: [
        { t: 'NB Department of Transportation Environmental Management Manual (2010)', u: 'https://www2.gnb.ca:443/content/dam/gnb/Departments/trans/pdf/en/RoadsHighways/EnvironmentalManagementManual.pdf' },
        { t: 'Fisheries and Oceans Canada interim standard (2026)', u: 'https://www.dfo-mpo.gc.ca/pnw-ppe/standards-normes/erosion-sediment-eng.html' }
      ]
    },
    pe: {
      region: 'Atlantic Canada', id: 'pe', name: 'Prince Edward Island (provincial baseline)', short: 'PEI',
      status: 'Baseline: no provincial inspection frequency found; confirm locally',
      checklist: 'core',
      frequency: 'Not set provincially. Weekly and after significant rain recommended.',
      rain: { mm: 12, hours: 24, text: 'Not set (12 mm default)' },
      melt: 'After snowmelt',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      retention: 'Keep inspection records at least 3 years after final stabilization (recommended).',
      qualification: 'Not set provincially. A trained inspector is recommended (CSA W202 defines a qualified ESC inspector).',
      requireProfessional: false, allControls: false,
      requiredFields: ['owner', 'drawings'],
      notes: [
        'Check watercourse, wetland and buffer zone permits for ESC conditions.'
      ],
      triggers: {},
      sources: [
        { t: 'Fisheries and Oceans Canada interim standard (2026)', u: 'https://www.dfo-mpo.gc.ca/pnw-ppe/standards-normes/erosion-sediment-eng.html' }
      ]
    },
    nl: {
      region: 'Atlantic Canada', id: 'nl', name: 'Newfoundland and Labrador (provincial baseline)', short: 'NL',
      status: 'Baseline from provincial environmental guidelines for construction; no fixed inspection frequency found',
      checklist: 'core',
      frequency: 'Not set provincially. Weekly and after significant rain recommended.',
      rain: { mm: 12, hours: 24, text: 'Not set (12 mm default)' },
      melt: 'After snowmelt',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      retention: 'Keep inspection records at least 3 years after final stabilization (recommended).',
      qualification: 'Not set provincially. A trained inspector is recommended (CSA W202 defines a qualified ESC inspector).',
      requireProfessional: false, allControls: false,
      requiredFields: ['owner', 'drawings'],
      notes: [
        'Water Resources Management Division guidelines cover inspection and maintenance of erosion controls for work near water.'
      ],
      triggers: {},
      sources: [
        { t: 'NL Environmental Guidelines for General Construction Practices (Chapter 10)', u: 'https://www.gov.nl.ca/eccm/files/waterres-regulations-appforms-chapter10.pdf' },
        { t: 'Fisheries and Oceans Canada interim standard (2026)', u: 'https://www.dfo-mpo.gc.ca/pnw-ppe/standards-normes/erosion-sediment-eng.html' }
      ]
    },
    yt: {
      region: 'Territories', id: 'yt', name: 'Yukon (territorial baseline)', short: 'Yukon',
      status: 'Baseline: no territorial inspection frequency found; CSA W205 covers northern community infrastructure',
      checklist: 'core',
      frequency: 'Not set. Weekly during the thaw season and after significant rain or melt recommended.',
      rain: { mm: 12, hours: 24, text: 'Not set (12 mm default)' },
      melt: 'During spring thaw and permafrost thaw',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      retention: 'Keep inspection records at least 3 years after final stabilization (recommended).',
      qualification: 'Not set provincially. A trained inspector is recommended (CSA W202 defines a qualified ESC inspector).',
      requireProfessional: false, allControls: false,
      requiredFields: ['owner', 'drawings'],
      notes: [
        'CSA W205:19 (Erosion and sedimentation management for northern community infrastructure) guides inspection and maintenance in the North.',
        'Water licences and land use permits may add ESC conditions.'
      ],
      triggers: {},
      sources: [
        { t: 'CSA W205:19 overview', u: 'https://changingclimate.ca/map/erosion-and-sedimentation-management-for-northern-community-infrastructure-csa-w20519/' },
        { t: 'Fisheries and Oceans Canada interim standard (2026)', u: 'https://www.dfo-mpo.gc.ca/pnw-ppe/standards-normes/erosion-sediment-eng.html' }
      ]
    },
    nt: {
      region: 'Territories', id: 'nt', name: 'Northwest Territories (territorial baseline)', short: 'NWT',
      status: 'Baseline: no territorial inspection frequency found; CSA W205 covers northern community infrastructure',
      checklist: 'core',
      frequency: 'Not set. Weekly during the thaw season and after significant rain or melt recommended.',
      rain: { mm: 12, hours: 24, text: 'Not set (12 mm default)' },
      melt: 'During spring thaw and permafrost thaw',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      retention: 'Keep inspection records at least 3 years after final stabilization (recommended).',
      qualification: 'Not set provincially. A trained inspector is recommended (CSA W202 defines a qualified ESC inspector).',
      requireProfessional: false, allControls: false,
      requiredFields: ['owner', 'drawings'],
      notes: [
        'CSA W205:19 (Erosion and sedimentation management for northern community infrastructure) guides inspection and maintenance in the North.',
        'Water licences and land use permits may add ESC conditions.'
      ],
      triggers: {},
      sources: [
        { t: 'CSA W205:19 overview', u: 'https://changingclimate.ca/map/erosion-and-sedimentation-management-for-northern-community-infrastructure-csa-w20519/' },
        { t: 'Fisheries and Oceans Canada interim standard (2026)', u: 'https://www.dfo-mpo.gc.ca/pnw-ppe/standards-normes/erosion-sediment-eng.html' }
      ]
    },
    nu: {
      region: 'Territories', id: 'nu', name: 'Nunavut (territorial baseline)', short: 'Nunavut',
      status: 'Baseline: no territorial inspection frequency found; CSA W205 covers northern community infrastructure',
      checklist: 'core',
      frequency: 'Not set. Weekly during the thaw season and after significant rain or melt recommended.',
      rain: { mm: 12, hours: 24, text: 'Not set (12 mm default)' },
      melt: 'During spring thaw and permafrost thaw',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      retention: 'Keep inspection records at least 3 years after final stabilization (recommended).',
      qualification: 'Not set provincially. A trained inspector is recommended (CSA W202 defines a qualified ESC inspector).',
      requireProfessional: false, allControls: false,
      requiredFields: ['owner', 'drawings'],
      notes: [
        'CSA W205:19 (Erosion and sedimentation management for northern community infrastructure) guides inspection and maintenance in the North.',
        'Water licences and land use permits may add ESC conditions.'
      ],
      triggers: {},
      sources: [
        { t: 'CSA W205:19 overview', u: 'https://changingclimate.ca/map/erosion-and-sedimentation-management-for-northern-community-infrastructure-csa-w20519/' },
        { t: 'Fisheries and Oceans Canada interim standard (2026)', u: 'https://www.dfo-mpo.gc.ca/pnw-ppe/standards-normes/erosion-sediment-eng.html' }
      ]
    },
    burnaby: {
      region: 'British Columbia', id: 'burnaby', name: 'City of Burnaby, BC', short: 'Burnaby',
      status: 'From ESC Permit requirements (Jan 2023)',
      water: { ntu: 50, ntuStorm: null, ph: [6.5, 8.5], text: 'Turbidity 50 NTU and pH 6.5 to 8.5 at every discharge point, at all times' },
      checklist: 'core',
      frequency: 'Weekly Oct 1 to Apr 30; every two weeks May 1 to Sep 30; plus within 24 hours of each significant rainfall',
      rain: { mm: 25, hours: 24, text: '25 mm or more in 24 hours: inspect within 24 hours' },
      melt: 'Not specified',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      dueRule: 'Correct deficiencies immediately; clean out all ESC works within 24 hours of a significant rainfall. Non-compliant sites: first page of the report within 24 hours, full report within 48 hours.',
      retention: 'Compliant sites send a monthly summary within 7 days after month end to SCSMonitoringReports@burnaby.ca.',
      qualification: 'ESC Monitor: a registered Qualified Professional (e.g. EGBC member or CPESC), independent or under the P.Eng ESC Designer.',
      requireProfessional: true, allControls: false,
      requiredFields: ['fileNo', 'professional', 'drawings'],
      notes: [
        'Discharge limits at every point, at all times: turbidity 50 NTU, pH 6.5 to 8.5.',
        'Remove sediment above 30% of a facility\'s capacity promptly. Sediment fences and inlet protection checked daily and before expected rain.',
        'Report any non-compliant water release to the City immediately.'
      ],
      triggers: {},
      sources: [
        { t: 'City of Burnaby, ESC Permit Applications (2023)', u: 'https://www.burnaby.ca/sites/default/files/acquiadam/2023-01/Erosion-and-Sediment-Control-Permit-Applications.pdf' }
      ]
    },
    northvan: {
      region: 'British Columbia', id: 'northvan', name: 'City of North Vancouver, BC', short: 'North Vancouver',
      status: 'From City ESC requirements for complex developments (2021)',
      water: { ntu: 25, ntuStorm: 100, ph: [6.5, 8], text: 'Turbidity under 25 NTU (under 100 NTU during and 24 h after a significant rain); pH 6.5 to 8' },
      checklist: 'core',
      frequency: 'Weekly October to April; every two weeks May to September; and during or within 24 hours of a significant rain',
      rain: { mm: 24, hours: 24, text: 'More than 24 mm in 24 hours' },
      melt: 'Not specified',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      dueRule: 'Mitigate issues to the City\'s satisfaction; outstanding recommendations must be closed before monitoring stops.',
      retention: 'Reports to esc@cnv.org within one week of each inspection, named with the Works Number, address, date and report number.',
      qualification: 'ESC Monitor: a Qualified Environmental Professional who signs a Letter of Undertaking.',
      requireProfessional: true, allControls: false,
      requiredFields: ['fileNo', 'professional', 'drawings'],
      notes: [
        'Turbidity under 25 NTU normally, under 100 NTU during and 24 hours after a significant rain; pH 6.5 to 8.',
        'Monitoring continues until at least 90% construction completion or City approval.'
      ],
      triggers: {},
      sources: [
        { t: 'City of North Vancouver, ESC Requirements: Large Sites', u: 'https://cnv.org/-/media/City-of-North-Vancouver/Documents/Water-Sewer-Drainage/Erosion-and-Sediment-Control-Requirements-Large-Sites.pdf' }
      ]
    },
    coquitlam: {
      region: 'British Columbia', id: 'coquitlam', name: 'City of Coquitlam, BC', short: 'Coquitlam',
      status: 'From the Stream and Drainage System Protection Bylaw summary',
      checklist: 'core',
      frequency: 'Wet season: weekly monitoring, reports every two weeks. Dry season: monitoring every two weeks, reports monthly.',
      rain: { mm: 25, hours: 24, text: 'Significant rainfall event (per bylaw; 25 mm default): report within 7 days' },
      melt: 'Not specified',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      dueRule: 'Reports within 7 days of a significant rainfall event.',
      retention: 'Monitoring reports emailed to the City ESC supervisor.',
      qualification: 'ESC supervisor responsible for implementation, inspection, monitoring and maintenance.',
      requireProfessional: false, allControls: false,
      requiredFields: ['owner', 'drawings'],
      notes: [
        'Check the bylaw for the exact significant rainfall definition and discharge limits.'
      ],
      triggers: {},
      sources: [
        { t: 'City of Coquitlam, Stream and Drainage System Protection Bylaw', u: 'https://coquitlam.ca/242/Stream-Drainage-System-Protection-Bylaw' }
      ]
    },
    abbotsford: {
      region: 'British Columbia', id: 'abbotsford', name: 'City of Abbotsford, BC', short: 'Abbotsford',
      status: 'From ESC Bylaw ESC Supervisor responsibilities (2010)',
      water: { ntu: 25, ntuStorm: 100, ph: null, text: 'Turbidity 25 NTU; up to 100 NTU for 24 h after a significant rainfall; record at every inspection' },
      checklist: 'core',
      frequency: 'Active sites at least weekly; May to September monthly; plus within 24 hours of a significant rainfall. Daily visual checks recommended.',
      rain: { mm: 25, hours: 24, text: '25 mm or more per day: inspect within 24 hours' },
      melt: 'Not specified',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      dueRule: 'Fix deficiencies as soon as practical and no later than 7 days after the inspection; immediately if there is significant risk to the drainage system.',
      retention: 'Inspection report to the site supervisor or permit holder within 24 hours of each visit; logbook available to the City on request.',
      qualification: 'ESC Supervisor: Qualified Professional registered with APEG, ABCFP, CAB, ASTTBC, BCIA, CPESC or BCSLA; designates may inspect but the Supervisor signs.',
      requireProfessional: true, allControls: false,
      requiredFields: ['fileNo', 'professional', 'drawings'],
      notes: [
        'Turbidity limit 25 NTU; up to 100 NTU allowed for 24 hours after a significant rainfall. Record turbidity at every inspection.'
      ],
      triggers: {},
      sources: [
        { t: 'City of Abbotsford, ESC Bylaw: Responsibilities of the ESC Supervisor', u: 'https://www.Abbotsford.ca/sites/default/files/2021-02/Responsibilities%20Of%20The%20ESC%20Supervisor.pdf' }
      ]
    },
    victoria: {
      region: 'British Columbia', id: 'victoria', name: 'City of Victoria, BC', short: 'Victoria',
      status: 'Draft: from Stormwater Codes of Practice, Schedule G',
      checklist: 'core',
      frequency: 'Follow the monitoring schedule in the approved ESC plan; non-low-density projects inspect at least once a day on days with precipitation',
      rain: { mm: 25, hours: 24, text: '12.5 mm per hour, or 25 mm expected in 24 hours' },
      melt: 'Not specified',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      dueRule: 'Restore facilities not operating as designed; spill response immediately and notify the Director immediately if a spill could reach storm or a watercourse.',
      retention: 'Keep inspection, maintenance and spill records 2 years, available on request.',
      qualification: 'ESC Monitor: a qualified professional experienced in ESC plans.',
      requireProfessional: false, allControls: false,
      requiredFields: ['owner', 'drawings'],
      notes: [
        'Records: date, maintenance done and disposal of removed material (including disposal company).'
      ],
      triggers: {},
      sources: [
        { t: 'City of Victoria Stormwater Codes of Practice, Schedule G', u: 'https://www.victoria.ca/media/file/stormwater-codes-practice-schedule-g' }
      ]
    },
    westvan: {
      region: 'British Columbia', id: 'westvan', name: 'District of West Vancouver, BC', short: 'West Vancouver',
      status: 'From District ESC page',
      checklist: 'core',
      frequency: 'Professional submits the District ESC Inspection Form monthly',
      rain: { mm: 25, hours: 24, text: 'Not specified on the page (25 mm default)' },
      melt: 'Not specified',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      dueRule: 'Not specified',
      retention: 'Monthly inspection form emailed to the District.',
      qualification: 'A professional retained for ESC.',
      requireProfessional: false, allControls: false,
      requiredFields: ['owner', 'drawings'],
      notes: [
        'Watercourse Protection Bylaw 4364 applies.'
      ],
      triggers: {},
      sources: [
        { t: 'District of West Vancouver, Erosion and sediment control', u: 'https://westvancouver.ca/home-building-property/permits-licences/land-development/erosion-and-sediment-control' }
      ]
    },
    london: {
      region: 'Ontario', id: 'london', name: 'City of London, ON', short: 'London',
      status: 'From Design Specifications and Requirements Manual Ch.10 (2025)',
      checklist: 'core',
      frequency: 'Logs at least weekly during active construction and monthly for inactive areas, plus after every significant rainfall',
      rain: { mm: 15, hours: 24, text: '15 mm or more in 24 hours, or 5 mm/hr with at least 10 mm' },
      melt: 'Not specified',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      dueRule: 'Report failures immediately (within 2 to 3 hours during active construction). Correct deficiencies within 48 hours after significant precipitation.',
      retention: 'Compiled monitoring reports due Apr 1, Jul 1 and Nov 1 each year until assumption or end of warranty, with all logs and date-stamped photos.',
      qualification: 'Inspector and/or contractor.',
      requireProfessional: false, allControls: false,
      requiredFields: ['owner', 'drawings'],
      notes: [
        'Reports include breaches, remedial actions, spills, MECP/UTRCA/City involvement, design changes, decommissioned areas and effluent logs.'
      ],
      triggers: {},
      sources: [
        { t: 'City of London DSRM Chapter 10 (2025)', u: 'https://london.ca/sites/default/files/2025-01/2025_dsrm_ch10_erosion_and_sediment_control.pdf' }
      ]
    },
    airdrie: {
      region: 'Alberta: Calgary region', id: 'airdrie', name: 'City of Airdrie', short: 'Airdrie',
      status: 'From published City standards; follows Calgary ESC Standard Specifications',
      checklist: 'calgary', inherits: 'calgary',
      frequency: 'Weekly; ESC reports for each phase emailed to esc@airdrie.ca every 7 days (as attachments, not links)',
      rain: { mm: 12, hours: 24, text: 'Follows Calgary: 12 mm or more in 24 hours, or rain/melt on wet or thawing soil' },
      melt: 'Follows Calgary',
      dueHours: { urgent: 24, high: 72, routine: 72 },
      dueRule: 'Follows Calgary: corrective actions no later than 72 hours after the deficiency is identified. All corrective items must be closed before a winter reduction is approved.',
      retention: 'Follows Calgary: keep records at least 2 years after final stabilization.',
      winter: 'Nov 15 to Apr 15: a reduction to bi-weekly or monthly can be requested per phase by emailing esc@airdrie.ca. Weekly inspections resume Apr 15. The City can revert to the standard frequency at any time.',
      qualification: 'Follows Calgary: ESC-trained qualified inspector.',
      requireProfessional: false, allControls: true,
      requiredFields: ['owner', 'drawings', 'credentials'],
      notes: ['Submit a separate ESC report for each phase, covering the measures in the Issued for Construction ESC Plan for the current stage.'],
      triggers: {},
      sources: [{ t: 'City of Airdrie General Design Standards and Construction Specifications (Mar 2021), s.2.5', u: 'https://sgc.colaslookup.com/Files/sgc/2021_Airdrie_General_Design_Standards.pdf' }]
    },
    cochrane: {
      region: 'Alberta: Calgary region', id: 'cochrane', name: 'Town of Cochrane', short: 'Cochrane',
      status: 'From published Town ESC guidelines',
      checklist: 'core',
      frequency: 'At least every 7 days, plus during or within 24 hours of significant snowmelt and heavy or prolonged rain',
      rain: { mm: 12, hours: 24, text: 'Heavy or prolonged rain (no amount set; 12 mm default used)' },
      melt: 'During or within 24 hours of significant snowmelt',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      dueRule: 'Correct deficiencies promptly. Silt fence and berm washouts, rock check dam edge erosion and damaged catch basin protection: repair immediately. Off-site release: report to the Town ESC contact immediately and send a detailed report within 24 hours.',
      retention: 'Keep the ESC report, drawings and inspection records on site and available on request, for at least 2 years after stabilization.',
      winter: 'Pre-winter inspection required, with a winterization plan for winter and spring thaw. Remove inlet controls where ponding and ice create a safety hazard.',
      qualification: 'ESC-trained person, or someone directly supervised by a qualified person.',
      requireProfessional: false, allControls: false,
      requiredFields: ['owner', 'drawings', 'credentials'],
      notes: [
        'Each issue records its location, control type, description, recommended action and level of importance, including whether immediate action is needed and whether it was reported before.',
        'Record estimated precipitation in the past week, the construction stage, contractors on site and major concerns.',
        'Cover or stabilize stockpiles in place more than 30 days. Changes to ESC practices need an addendum letter and updated drawings to the Town ESC inspector.'
      ],
      triggers: {
        silt_fence: 'Remove sediment at one-third of fabric height; repair washouts immediately.',
        check_dam: 'Remove sediment at half the dam height; correct edge erosion immediately.',
        pond: 'Sediment trap: remove sediment at one-third of trap depth.',
        inlet_curb: 'Replace traffic-damaged catch basin protection immediately.',
        swale: 'Sediment berm: clear sediment above 150 mm.'
      },
      sources: [{ t: 'Town of Cochrane ESC Drawings and Report Guidelines', u: 'https://www.cochrane.ca/media/100' }]
    },
    okotoks: {
      region: 'Alberta: Calgary region', id: 'okotoks', name: 'Town of Okotoks', short: 'Okotoks',
      status: 'Draft: Town defers to City of Calgary Standard Specifications where its own are silent; confirm with the Town',
      checklist: 'calgary', inherits: 'calgary',
      frequency: 'Not published separately; Calgary value used (at least every 7 days, plus rain, melt and wind events)',
      rain: { mm: 12, hours: 24, text: 'Calgary value used (12 mm in 24 hours)' },
      melt: 'Calgary value used',
      dueHours: { urgent: 24, high: 72, routine: 72 },
      dueRule: 'Calgary value used: corrective actions within 72 hours.',
      retention: 'Calgary value used: at least 2 years after final stabilization.',
      qualification: 'Calgary value used: ESC-trained qualified inspector.',
      requireProfessional: false, allControls: true,
      requiredFields: ['owner', 'drawings'],
      notes: ['Check the development or servicing agreement for Town-specific ESC conditions.'],
      triggers: {},
      sources: [{ t: 'Town of Okotoks Landscape Design and Construction Specifications (2024): defers to City of Calgary Standard Specifications', u: 'https://okotoks.ca/sites/default/files/2024-09/2024%20Parks%20Landscape%20Design%20and%20Construction%20Specifications.pdf' }]
    },
    abtransport: {
      region: 'Alberta: provincial', id: 'abtransport', name: 'Alberta Transportation (highway projects)', short: 'Alberta Transportation',
      status: 'From the Alberta Transportation ESC Manual (2011)',
      checklist: 'core',
      frequency: 'Daily by the contractor, and after heavy rainstorms or snowmelt events; continue during shutdowns and spring melt',
      rain: { mm: 12, hours: 24, text: 'Heavy rainstorms (no amount set; 12 mm default used)' },
      melt: 'After snowmelt events, including during shutdowns before construction restarts',
      dueHours: { urgent: 24, high: 24, routine: 72 },
      dueRule: 'Damage or deficiencies should be corrected immediately.',
      retention: 'Record every inspection, maintenance and repair on the Inspection and Maintenance Form (Appendix D) and keep it at the construction site.',
      qualification: 'The contractor is responsible for inspection, maintenance and repair until final acceptance.',
      requireProfessional: false, allControls: false,
      requiredFields: ['drawings'],
      notes: ['Measures stay in place and maintained until final acceptance.'],
      triggers: {},
      sources: [{ t: 'Alberta Transportation ESC Manual (June 2011), Section 10', u: 'https://open.alberta.ca/dataset/aaae5384-c0e0-4421-9fd8-6ab835c6f3af/resource/5f16fce4-3480-4d6f-8edb-d0099663dec8/download/trans-erosion-and-sediment-control-manual-section-10.pdf' }]
    },
    edmonton: {
      region: 'Alberta: Edmonton region', id: 'edmonton', name: 'City of Edmonton (EPCOR Drainage)', short: 'Edmonton',
      status: 'Draft: from the EPCOR / City ESC Field Manual; confirm current requirements with EPCOR',
      checklist: 'core',
      frequency: 'Regular inspections, typically weekly and at key construction activities, plus after heavy rain or snowmelt',
      rain: { mm: 12, hours: 24, text: 'Heavy rain (no amount set; 12 mm default used)' },
      melt: 'After snowmelt events',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      retention: 'An inspection report is prepared by the owner/developer or delegate after each inspection.',
      qualification: 'A qualified individual appointed by the developer/owner.',
      requireProfessional: false, allControls: false,
      requiredFields: ['owner', 'drawings'],
      notes: ['When measures are not working, the ESC plan must be changed to stay compliant.'],
      triggers: {},
      sources: [{ t: 'EPCOR Erosion and Sedimentation Control Field Manual', u: 'https://www.epcor.com/content/dam/epcor/documents/supporting-documents/erosion-and-sedimentation-control_field-manual.pdf' }]
    },
    sprucegrove: {
      region: 'Alberta: Edmonton region', id: 'sprucegrove', name: 'City of Spruce Grove', short: 'Spruce Grove',
      status: 'From published City ESC Guidelines (2022, updated Jan 2025)',
      checklist: 'sprucegrove',
      frequency: 'Every 7 days (bi-weekly once the Underground FAC is issued), plus critical inspections',
      rain: { mm: 20, hours: 24, text: 'Within 24 hours of a storm of 20 mm or more' },
      melt: 'Within 24 hours of thaw',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      dueRule: 'Submit the inspection report within 48 hours. Stop pumping immediately if erosion or sediment transport appears.',
      retention: 'Reports include date, last inspection date, inspector and company, subdivision and stage, weather and recent precipitation (mm), construction phase, checklist, observations and action items with date-stamped photos, and the site plan.',
      winter: 'Essential inspections are required in winter; regular inspections and reporting may stop unless deemed necessary. All required measures in place before freeze-up.',
      qualification: 'Inspector certified, or directly supervised by a certified CISEC. ESC plans stamped by a CPESC, P.Ag or P.Eng.',
      requireProfessional: false, allControls: false,
      requiredFields: ['owner', 'drawings', 'credentials'],
      notes: ['Catch basin socks come out in fall just before snowfall and go back in just after spring thaw.', 'Dormant stockpiles on site over 45 days need continuous dust monitoring.'],
      triggers: { pond: 'Empty site storage at one-third of its height (minimum 250 m³ per hectare of drainage area).', inlet_curb: 'Remove socks before snowfall; reinstall after thaw.' },
      sources: [{ t: 'City of Spruce Grove ESC Guidelines, Appendix B (2025 update)', u: 'https://www.sprucegrove.org/media/8321/apprendix-b-esc-guidelines-2025-update.pdf' }]
    },
    surrey: {
      region: 'British Columbia', id: 'surrey', name: 'City of Surrey, BC', short: 'Surrey',
      status: 'Draft: from ESC Bylaw 2024 No. 21181',
      water: { ntu: null, ntuStorm: null, ph: null, tss: 75, text: 'Total suspended solids no more than 75 mg/L above background' },
      checklist: 'core',
      frequency: 'Wet season (Oct 1 to Apr 30): every 7 days for non-single-family sites, 14 days single-family. Dry season: every 14 days non-single-family, 30 days single-family. Inactive sites every 30 days.',
      rain: { mm: 25, hours: 24, text: 'More than 25 mm in 24 hours: inspect within 24 hours, report within 48 hours' },
      melt: 'Not specified',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      dueRule: 'Contraventions must be fixed immediately, with an inspection report within 7 days. The ESC Professional notifies the owner and contractor immediately of corrective actions.',
      retention: 'Reports are submitted through the MySurrey ESC Professional Portal.',
      qualification: 'ESC Professional: engineer, biologist, geoscientist, agrologist, applied scientist or technologist registered in BC.',
      requireProfessional: true, allControls: false,
      requiredFields: ['fileNo', 'professional', 'drawings'],
      notes: ['Discharge to the storm system must not exceed 75 mg/L total suspended solids above background.', 'Signed and sealed ESC plan amendments go to the City within 5 business days.'],
      triggers: {},
      sources: [{ t: 'City of Surrey Erosion and Sediment Control Bylaw, 2024, No. 21181', u: 'https://surrey.ca/city-government/bylaws/21181' }]
    },
    ontario_gta: {
      region: 'Ontario', id: 'ontario_gta', name: 'Ontario: TRCA / Greater Golden Horseshoe', short: 'Ontario GGH',
      status: 'Draft: from GGH Conservation Authorities ESC Inspection Guide and typical municipal notes; check the specific municipality and conservation authority',
      checklist: 'core',
      frequency: 'At least weekly, before and after rainfall and significant snowmelt, and daily during extended rain or snowmelt',
      rain: { mm: 10, hours: 24, text: 'Rainfall over 10 mm (typical municipal note)' },
      melt: 'After rapid or significant snowmelt',
      dueHours: { urgent: 24, high: 72, routine: 168 },
      retention: 'Document inspections and corrective actions and keep log books of weekly and event-based inspections.',
      qualification: 'Environmental inspector familiar with the ESC plan; many municipalities reference CSA W202 or the TRCA 2019 guide.',
      requireProfessional: false, allControls: false,
      requiredFields: ['owner', 'drawings'],
      notes: ['Plan inspections around the weekly forecast and walk the site ahead of expected rain or melt.'],
      triggers: {},
      sources: [
        { t: 'GGH Conservation Authorities ESC Inspection Guide (2008)', u: 'https://sustainabletechnologies.ca/app/uploads/2013/01/Final_ESC_InspectionGuide_published_lowres_v2.pdf' },
        { t: 'City of Pickering ESC general notes', u: 'https://pickering.ca/media/hgthsnvt/erosion-sediment-control-general-notes.pdf' }
      ]
    }
  };

  // ---------- Control types and tap-list issues ----------
  // desc: clause used in the drafted description. act: suggested action (general, not prescriptive).
  const CONTROLS = [
    { id: 'silt_fence', name: 'Silt fence', group: 'Perimeter', issues: [
      ['sed', 'Sediment build-up', 'sediment has built up against the fence', 'Remove accumulated sediment and restore capacity.'],
      ['under', 'Flow underneath', 'runoff is passing under the fabric; it is not keyed into the ground', 'Repair the fence so runoff cannot pass beneath it.'],
      ['torn', 'Fabric torn or worn', 'fabric is torn, sagging or UV-worn', 'Repair or replace damaged fabric.'],
      ['posts', 'Posts wrong side, leaning or missing', 'posts are leaning, missing or on the upslope side', 'Re-set posts so the fence is supported on the downslope side.'],
      ['detached', 'Fabric off posts', 'fabric has come away from the posts', 'Re-attach fabric to the posts.'],
      ['flat', 'Flattened', 'the fence has been flattened by runoff, snow or equipment', 'Re-install the flattened section.'],
      ['gaps', 'Gaps or poor joints', 'there are gaps or poor joints between runs', 'Close gaps and overlap joints between runs.'],
      ['ends', 'Flow around the ends', 'runoff can flow around the ends', 'Turn the fence ends upslope so flow cannot bypass them.'],
      ['conc', 'Across concentrated flow', 'it is placed across a concentrated flow path', 'Assess the control for this flow path.']
    ]},
    { id: 'fibre_roll', name: 'Fibre roll / wattle / sock', group: 'Perimeter', issues: [
      ['sed', 'Sediment build-up', 'sediment has built up behind the roll', 'Remove accumulated sediment.'],
      ['stake', 'Not staked / stakes pulled', 'the roll is not staked or stakes have pulled out', 'Re-stake the roll.'],
      ['contact', 'Not in ground contact', 'the roll is not trenched in or not in full contact with the ground', 'Re-seat the roll in full contact with the ground.'],
      ['damaged', 'Split, crushed or decomposed', 'the roll is split, crushed or decomposing', 'Replace the damaged roll.'],
      ['gaps', 'Gaps / ends not overlapped', 'there are gaps between rolls or the ends are not overlapped', 'Close gaps and overlap roll ends.'],
      ['moved', 'Displaced by flow', 'the roll has been displaced by flow', 'Re-install the displaced roll.']
    ]},
    { id: 'check_dam', name: 'Check dam', group: 'Channel', issues: [
      ['sed', 'Sediment build-up upstream', 'sediment has built up on the upstream side', 'Remove accumulated sediment.'],
      ['moved', 'Displaced or washed out', 'material is displaced or washed out', 'Repair the check dam.'],
      ['edges', 'Flow around edges', 'flow is going around the edges; the centre is not lower than the ends', 'Repair so flow passes over the centre, not around the ends.'],
      ['scour', 'Scour downstream', 'there is scour on the downstream side', 'Assess and repair scour downstream.'],
      ['spacing', 'Spacing too wide', 'spacing appears too wide for the grade', 'Assess check dam spacing.']
    ]},
    { id: 'inlet_curb', name: 'Catch basin / curb inlet protection', group: 'Inlet', issues: [
      ['covered', 'Covered with sediment', 'the protection is covered with sediment and no longer filtering inflow', 'Clean or replace the inlet protection and remove sediment from the gutter.'],
      ['full', 'Insert full, torn or bypassed', 'the insert is full, torn or being bypassed', 'Empty, repair or replace the insert.'],
      ['missing', 'Displaced or missing', 'the protection is displaced or missing', 'Re-install inlet protection.'],
      ['entering', 'Sediment entering inlet', 'sediment is entering the storm inlet', 'Protect the inlet and remove sediment that has entered the system.'],
      ['ponding', 'Ponding into travel lane', 'water is ponding into the travel lane', 'Assess the protection so it does not flood the roadway.']
    ]},
    { id: 'inlet_area', name: 'Area / field inlet protection', group: 'Inlet', issues: [
      ['sed', 'Sediment around inlet', 'sediment has built up around the inlet', 'Remove accumulated sediment.'],
      ['collapsed', 'Barrier collapsed or gapped', 'the barrier has collapsed or has gaps', 'Repair the inlet barrier.'],
      ['bypass', 'Water bypassing into inlet', 'water is bypassing the barrier into the inlet', 'Repair the barrier so inflow is filtered.']
    ]},
    { id: 'entrance', name: 'Construction entrance / mud mat', group: 'Access', issues: [
      ['voids', 'Rock filled with mud', 'rock voids are filled with mud', 'Top-dress or replace the entrance rock.'],
      ['trackout', 'Track-out onto road', 'sediment has been tracked onto the adjacent road', 'Clean the roadway and restore the entrance so vehicles leave clean.'],
      ['bypass', 'Vehicles bypassing pad', 'vehicles are bypassing the entrance pad', 'Direct traffic over the entrance pad.'],
      ['size', 'Too short or narrow', 'the pad is too short or too narrow', 'Assess entrance size.'],
      ['wash', 'Wash station not working', 'the wash station is not working or drains off site', 'Repair the wash station and contain wash water.']
    ]},
    { id: 'street', name: 'Road / sidewalk cleanliness', group: 'Access', issues: [
      ['mud', 'Mud on pavement', 'mud or sediment is on the pavement', 'Clean the pavement.'],
      ['gutter', 'Sediment in gutter', 'sediment has collected along the gutter line', 'Remove sediment from the gutter.'],
      ['sweep', 'Sweeping not done', 'street sweeping has not been done', 'Sweep the affected streets.']
    ]},
    { id: 'pond', name: 'Sediment pond / trap', group: 'Containment', issues: [
      ['full', 'Near cleanout level', 'sediment is near or above the cleanout level', 'Assess the pond for cleanout.'],
      ['outlet', 'Outlet blocked or damaged', 'the outlet (riser, orifice, skimmer or rock) is blocked or damaged', 'Clear or repair the outlet.'],
      ['berm', 'Berm eroding or seeping', 'the berm is eroding, seeping or has been overtopped', 'Repair the berm.'],
      ['short', 'Short-circuiting', 'inflow is short-circuiting to the outlet', 'Assess the flow path through the pond.'],
      ['spill', 'Spillway eroded', 'the emergency spillway is eroded', 'Repair the spillway.'],
      ['stand', 'Water standing too long', 'water has been standing longer than the design drawdown', 'Dewater the pond in line with permit conditions.']
    ]},
    { id: 'dewater', name: 'Dewatering / filter bag', group: 'Containment', issues: [
      ['full', 'Bag full or torn', 'the filter bag is full or torn', 'Replace the filter bag.'],
      ['ground', 'Discharging onto bare ground', 'discharge is onto unstable or unprotected ground', 'Move discharge to a stable, protected area.'],
      ['turbid', 'Turbid water leaving site', 'turbid discharge is leaving the site', 'Stop the discharge and treat water before release.'],
      ['intake', 'Intake not screened', 'the pump intake is not screened or floating', 'Screen or float the pump intake.']
    ]},
    { id: 'stockpile', name: 'Stockpile', group: 'Stockpile', issues: [
      ['perimeter', 'No perimeter control', 'there is no perimeter control around the toe', 'Provide perimeter control around the stockpile.'],
      ['cover', 'Not covered or stabilized', 'the inactive pile is not covered or stabilized', 'Stabilize or cover the stockpile.'],
      ['rills', 'Rilling or slumping', 'the pile is rilling or slumping', 'Re-shape and stabilize the stockpile.'],
      ['location', 'In flow path / near inlet', 'the pile is in a flow path or close to an inlet or curb', 'Assess the stockpile location.']
    ]},
    { id: 'swale', name: 'Swale / ditch / diversion', group: 'Channel', issues: [
      ['sed', 'Sediment in invert', 'sediment has deposited in the invert', 'Remove sediment from the swale.'],
      ['erosion', 'Erosion or scour', 'the bottom or banks are eroding', 'Repair and stabilize the eroded section.'],
      ['lining', 'Lining failed', 'the lining has failed', 'Repair the channel lining.'],
      ['breach', 'Berm breached', 'the diversion berm is breached', 'Repair the berm.'],
      ['ponding', 'Ponding or bypassing', 'water is ponding or bypassing the channel', 'Assess drainage through the channel.']
    ]},
    { id: 'blanket', name: 'Erosion control blanket / TRM', group: 'Erosion', issues: [
      ['contact', 'Not in soil contact', 'the blanket is not in contact with the soil (tenting)', 'Re-seat the blanket in full contact with the soil.'],
      ['staples', 'Staples missing', 'staples or pins are missing', 'Add staples or pins.'],
      ['seams', 'Edges or seams open', 'edges or seams are not overlapped or not trenched at the top', 'Overlap seams and key in the top edge.'],
      ['rills', 'Rills underneath', 'rills are forming underneath', 'Repair the slope and re-install the blanket.'],
      ['torn', 'Torn or displaced', 'the blanket is torn or displaced', 'Repair or replace the blanket.']
    ]},
    { id: 'vegetation', name: 'Seed / mulch / sod', group: 'Erosion', issues: [
      ['bare', 'Bare or thin areas', 'there are bare or thin areas', 'Re-stabilize the bare areas.'],
      ['mulch', 'Mulch blown or washed off', 'mulch has blown or washed away', 'Re-apply mulch or tackifier.'],
      ['germ', 'Seed not germinating', 'seed is not germinating', 'Assess the seeded area.'],
      ['rills', 'Rills or gullies', 'rills or gullies are forming', 'Repair and re-stabilize the area.'],
      ['sod', 'Sod not knitted or dried out', 'sod has not knitted or has dried out', 'Water or replace the sod.']
    ]},
    { id: 'slope', name: 'Slope (general)', group: 'Erosion', issues: [
      ['rills', 'Rills or gullies', 'rills or gullies are forming on the slope', 'Assess and re-stabilize the slope.'],
      ['slump', 'Sloughing or slumping', 'the slope is sloughing or slumping', 'Assess slope stability.'],
      ['seep', 'Seepage at toe', 'there is seepage at the toe', 'Assess seepage at the toe.'],
      ['drain', 'Slope drain problem', 'the slope drain is blocked, disconnected or its outlet is eroding', 'Repair the slope drain.']
    ]},
    { id: 'riprap', name: 'Riprap / rock outlet', group: 'Erosion', issues: [
      ['moved', 'Rock displaced', 'rock is displaced', 'Replace displaced rock.'],
      ['scour', 'Scour at apron end', 'there is scour at the end of the apron', 'Repair scour at the apron end.'],
      ['fabric', 'Fabric exposed', 'filter fabric is exposed', 'Cover exposed fabric with rock.']
    ]},
    { id: 'dust', name: 'Dust control', group: 'Wind', issues: [
      ['dust', 'Dust leaving site', 'visible dust is leaving the site', 'Apply dust control to exposed areas.'],
      ['exposed', 'Exposed areas untreated', 'exposed areas are not watered, tackified or roughened', 'Treat exposed areas for dust.']
    ]},
    { id: 'washout', name: 'Concrete washout', group: 'Housekeeping', issues: [
      ['none', 'No designated washout', 'there is no designated washout', 'Provide a designated concrete washout.'],
      ['full', 'Full, leaking or overflowing', 'the washout is full, leaking or overflowing', 'Empty or repair the washout.'],
      ['ground', 'Washout on bare ground', 'concrete wash water is on the ground outside containment', 'Clean up and contain concrete wash water.']
    ]},
    { id: 'housekeeping', name: 'Fuel, chemicals and waste', group: 'Housekeeping', issues: [
      ['contain', 'No secondary containment', 'containers are unlabelled or not in secondary containment', 'Label containers and provide secondary containment.'],
      ['spill', 'Spill or stained ground', 'there is a spill or stained ground', 'Clean up the spill and report if required.'],
      ['kit', 'Spill kit missing', 'no spill kit is on site', 'Provide a spill kit.'],
      ['litter', 'Loose garbage or debris', 'garbage or debris is loose on site', 'Collect and contain garbage and debris.'],
      ['toilet', 'Portable toilet issue', 'a portable toilet is not anchored or is close to an inlet', 'Anchor or relocate the portable toilet.']
    ]},
    { id: 'winter', name: 'Winter / snowmelt readiness', group: 'Winter', issues: [
      ['buried', 'Controls buried or crushed', 'controls are buried, frozen or crushed by snow', 'Restore controls ahead of melt.'],
      ['snow', 'Snow stored on soil / near inlets', 'snow is stored on exposed soil or near inlets', 'Relocate snow storage away from exposed soil and inlets.'],
      ['plan', 'No melt plan', 'there is no plan for spring melt flow', 'Prepare for spring melt flow.']
    ]},
    { id: 'other', name: 'Other', group: 'Other', issues: [] }
  ];

  const CONDITIONS = [
    { id: 'ok', label: 'Working', req: 'Nothing Required', phrase: 'functioning as intended' },
    { id: 'maint', label: 'Needs maintenance', req: 'Maintenance Required', phrase: 'in need of maintenance' },
    { id: 'damaged', label: 'Damaged or failed', req: 'Installation Repair Required', phrase: 'damaged' },
    { id: 'incorrect', label: 'Installed incorrectly', req: 'Installation Repair Required', phrase: 'not installed correctly' },
    { id: 'missing', label: 'Missing / not installed', req: 'Installation Required', phrase: 'missing or not installed' }
  ];

  const OFFSITE = [
    { id: 'none', label: 'None', phrase: '' },
    { id: 'road', label: 'Onto road or sidewalk', phrase: 'Sediment has reached the road or sidewalk.' },
    { id: 'inlet', label: 'Into storm inlet', phrase: 'Sediment has entered the storm system.' },
    { id: 'ditch', label: 'Into ditch or swale', phrase: 'Sediment has reached an off-site ditch or swale.' },
    { id: 'water', label: 'Into watercourse or wetland', phrase: 'Sediment has reached a watercourse or wetland.' },
    { id: 'property', label: 'Onto neighbouring property', phrase: 'Sediment has reached a neighbouring property.' }
  ];

  const PRIORITIES = [
    { id: 'urgent', label: 'Urgent (sediment leaving site)' },
    { id: 'high', label: 'High' },
    { id: 'routine', label: 'Routine maintenance' },
    { id: 'info', label: 'Informational only' }
  ];

  const REASONS = ['Routine', 'After rain event', 'After snowmelt or thaw', 'After high wind', 'Pre-winter', 'Complaint or regulator request', 'Pre-construction / install check', 'Final / decommissioning'];
  const STAGES = ['Stripping / grading', 'Deep utilities', 'Surface improvements (roads, curbs)', 'Building construction', 'Landscaping', 'Post-construction / stabilized'];
  const SITE_STATUS = ['Active', 'Inactive', 'Winter shutdown'];
  const GROUND = ['Dry', 'Wet', 'Saturated', 'Frozen', 'Snow-covered'];
  const CLOSING = [
    'In compliance',
    'In compliance, minor maintenance items noted',
    'Not in compliance, corrective action required'
  ];

  function pack(id) { return PACKS[id] || PACKS.core; }
  function control(id) { return CONTROLS.find(c => c.id === id) || CONTROLS[CONTROLS.length - 1]; }
  function condition(id) { return CONDITIONS.find(c => c.id === id) || CONDITIONS[0]; }

  // Draft the description from the taps.
  function draftDescription(item) {
    const c = control(item.control);
    const name = item.control === 'other' ? (item.otherName || 'Control') : c.name;
    const cond = condition(item.condition);
    const loc = item.location ? ` at ${item.location}` : '';
    const issues = (item.issues || []).map(id => (c.issues.find(i => i[0] === id) || [])[2]).filter(Boolean);
    let s = `${name}${loc} is ${cond.phrase}`;
    if (issues.length) s += ': ' + issues.join('; ');
    s += '.';
    const off = OFFSITE.find(o => o.id === item.offsite);
    if (off && off.phrase) s += ' ' + off.phrase;
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function draftAction(item) {
    const c = control(item.control);
    if (item.condition === 'ok') return 'None.';
    const acts = (item.issues || []).map(id => (c.issues.find(i => i[0] === id) || [])[3]).filter(Boolean);
    if (item.condition === 'missing') acts.unshift('Install the control shown on the approved ESC drawing.');
    if (!acts.length) acts.push(item.condition === 'maint' ? 'Maintain the control.' : 'Repair or re-install the control.');
    if (item.offsite && item.offsite !== 'none' && !acts.some(a => /clean/i.test(a))) acts.push('Clean up sediment that has left the site.');
    return [...new Set(acts)].join(' ');
  }
  function defaultPriority(item) {
    if (item.condition === 'ok') return 'info';
    if (item.offsite && item.offsite !== 'none') return 'urgent';
    if (item.condition === 'maint') return 'routine';
    return 'high';
  }
  function dueDate(isoDate, packId, priority) {
    if (priority === 'info') return '';
    const h = pack(packId).dueHours[priority] || 72;
    const d = new Date(isoDate + 'T12:00:00');
    d.setHours(d.getHours() + h);
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  // Evaluate a water sample against a pack's limits. stormActive: within a significant-rainfall window.
  function waterCheck(sample, packId, stormActive) {
    const w = pack(packId).water; const out = [];
    if (!w) return out;
    const lim = stormActive && w.ntuStorm ? w.ntuStorm : w.ntu;
    if (lim != null && sample.ntu !== '' && sample.ntu != null && +sample.ntu > lim) out.push(`Turbidity ${sample.ntu} NTU over ${lim} NTU limit`);
    if (w.ph && sample.ph !== '' && sample.ph != null && (+sample.ph < w.ph[0] || +sample.ph > w.ph[1])) out.push(`pH ${sample.ph} outside ${w.ph[0]} to ${w.ph[1]}`);
    if (w.tss != null && sample.tss !== '' && sample.tss != null && +sample.tss > w.tss) out.push(`TSS ${sample.tss} mg/L over ${w.tss} mg/L limit`);
    return out;
  }

  const api = { waterCheck, PACKS, CHECKLISTS, CONTROLS, CONDITIONS, OFFSITE, PRIORITIES, REASONS, STAGES, SITE_STATUS, GROUND, CLOSING,
    pack, control, condition, draftDescription, draftAction, defaultPriority, dueDate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ESCPacks = api;
})(this);
