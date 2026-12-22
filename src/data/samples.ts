import type { GuideArticle, VerificationReport } from '../types/verification';

export const ASSETS = {
  heroScanner: '/src/assets/images/hero_scanner_sample_1797953582641.jpg',
  reportPortrait: '/src/assets/images/report_sample_portrait_1797953581557.jpg',
  guideC2pa: '/src/assets/images/guide_c2pa_provenance_1797953583751.jpg',
  guideViral: '/src/assets/images/guide_viral_media_1797953583143.jpg',
  guideFactCheck: '/src/assets/images/guide_fact_checking_1797953584850.jpg',
} as const;

export const SEED_REPORTS: VerificationReport[] = [
  {
    id: 'sample-bridge-01',
    createdAt: '2026-12-22T20:54:00.000Z',
    modality: 'image',
    contentLabel: 'paris_bridge_evening.jpg',
    fileMeta: {
      fileName: 'paris_bridge_evening.jpg',
      fileSize: '2.4 MB',
      dimensions: '4032 × 3024',
      mimeType: 'image/jpeg',
    },
    mediaUrl: ASSETS.heroScanner,
    submittedText:
      'Breaking: Massive power-grid surge illuminates Pont Alexandre III in neon emerald light after substation failure tonight.',
    verdictHeadline: 'Strong AI Manipulation & Misleading Claim Signals',
    verdictSeverity: 'high_risk',
    summary:
      'Distinct lighting inconsistencies and generative texture patterns were detected around the bridge archway, paired with a viral caption alleging an unconfirmed grid failure. Cross-referencing official Paris transit and utility feeds shows no substation outage occurred.',
    keySignals: [
      'Synthetic cyan illumination anomaly isolated on bridge pylon',
      'Accompanying power-grid failure claim contradicted by official utility updates',
      'EXIF camera metadata and C2PA provenance manifest stripped',
    ],
    aiScore: 84,
    misinformationScore: 91,
    confidenceLevel: 'High',
    confidenceNote: 'Engine produced decisive signal alignment',
    claims: [
      {
        id: 'claim-1',
        claim: 'A substation power-grid failure caused emerald light surges across Pont Alexandre III tonight.',
        verdict: 'False',
        confidence: 94,
        explanation:
          'No electrical substation failures or emergency lighting anomalies were reported by French grid operators (Enedis / RTE) or Paris municipal authorities.',
        supportingSources: ['reuters.com', 'enedis.fr'],
      },
      {
        id: 'claim-2',
        claim: 'The photograph shows an authentic unedited blue-hour street scene near the Seine.',
        verdict: 'Misleading',
        confidence: 88,
        explanation:
          'While architectural silhouettes resemble Paris, localized reflection geometry and cyan emission around the column show strong generative synthesis artifacts.',
        supportingSources: ['apnews.com'],
      },
    ],
    regions: [
      {
        id: 'region-1',
        label: 'Region 1 · Bridge Archway Lighting',
        suspicionScore: 89,
        note: 'Cyan illumination on the stone pillar lacks physically consistent specular reflections on adjacent wet asphalt.',
        box: { x: 56, y: 18, width: 18, height: 34 },
      },
      {
        id: 'region-2',
        label: 'Region 2 · Foreground Pedestrian & Reflections',
        suspicionScore: 34,
        note: 'Minor edge smoothing and compression blending observed near umbrella silhouettes.',
        box: { x: 10, y: 50, width: 22, height: 28 },
      },
    ],
    likelyOrigin: {
      title: 'Diffusion / Generative Composite',
      detail: 'Spectral noise and reflection falloff align strongly with modern latent diffusion synthesis.',
    },
    metadataFindings: {
      title: 'Creation info missing',
      detail: 'EXIF camera headers and C2PA Content Credentials are absent — common after social re-uploads or synthetic export.',
    },
    artifactNotes: {
      title: 'Light inconsistency · 2 regions',
      detail: 'Directional light temperatures diverge sharply between streetlamps and bridge illumination.',
    },
    signalMatrix: [
      { label: 'AI-Generated / Synthetic Textures', probability: 84, category: 'risk' },
      { label: 'Factual Distortion / False Context', probability: 91, category: 'risk' },
      { label: 'Localized Inpainting / Color Shift', probability: 68, category: 'neutral' },
      { label: 'Organic Camera Sensor Pattern', probability: 16, category: 'authentic' },
    ],
    modelCandidates: [
      { name: 'Midjourney / Flux Diffusion Family', probability: 76 },
      { name: 'Hybrid Photo + Generative Fill', probability: 14 },
      { name: 'Stable Diffusion XL', probability: 6 },
      { name: 'Organic Unedited Capture', probability: 4 },
    ],
    stats: {
      signalsEvaluated: 28,
      sourcesCrossChecked: 6,
      processingMs: 3120,
      pipelineMode: 'Multimodal + Live Search',
    },
    multiSourceVerification: [
      {
        engine: 'Visual Forensics & Spectral Layer',
        status: 'High Risk',
        score: 84,
        summary: 'Detected asymmetric lighting temperature and missing optical lens distortion.',
      },
      {
        engine: 'Live Search Fact Grounding',
        status: 'Contradicted',
        score: 91,
        summary: 'Zero corroborating emergency notices from RTE France, Enedis, or wire services.',
      },
      {
        engine: 'Provenance & C2PA Check',
        status: 'Unverified',
        score: 78,
        summary: 'No cryptographic signing chain or camera make/model EXIF fields present.',
      },
    ],
    groundedSources: [
      {
        title: 'Reuters Fact Check — Verifying Viral Weather & Infrastructure Imagery',
        url: 'https://www.reuters.com/fact-check/',
        domain: 'reuters.com',
        snippet: 'Cross-checking municipal grid alerts and lighting physics helps identify synthetic breaking-news photos.',
      },
      {
        title: 'Coalition for Content Provenance and Authenticity (C2PA) Specification',
        url: 'https://c2pa.org/',
        domain: 'c2pa.org',
        snippet: 'Open technical standard for certifying source provenance and edit history of digital media.',
      },
      {
        title: 'AP News — Fact Check Archive',
        url: 'https://apnews.com/ap-fact-check',
        domain: 'apnews.com',
        snippet: 'Independent verification of viral claims and manipulated breaking-news media.',
      },
    ],
    isSample: true,
  },
  {
    id: 'sample-portrait-02',
    createdAt: '2026-12-22T20:12:00.000Z',
    modality: 'image',
    contentLabel: 'studio_researcher_announcement.jpg',
    fileMeta: {
      fileName: 'studio_researcher_announcement.jpg',
      fileSize: '1.8 MB',
      dimensions: '2400 × 3200',
      mimeType: 'image/jpeg',
    },
    mediaUrl: ASSETS.reportPortrait,
    submittedText:
      'Viral LinkedIn post claims this newly appointed chief scientist unveiled a 99%-efficient room-temperature battery prototype in Zurich.',
    verdictHeadline: 'Strong AI Generation & Unverified Identity Signals',
    verdictSeverity: 'high_risk',
    summary:
      'Distinct patterns indicating AI image synthesis were detected alongside illegible pseudo-text diagrams on the glass board. No independent academic or corporate press releases confirm the claimed Zurich battery breakthrough.',
    keySignals: [
      'AI generation signal detected across whiteboard glyph textures',
      'No matching academic publication or Zurich laboratory announcement found',
      'EXIF metadata absent from uploaded image',
    ],
    aiScore: 96,
    misinformationScore: 88,
    confidenceLevel: 'High',
    confidenceNote: 'Model produced decisive forensic result',
    claims: [
      {
        id: 'claim-1',
        claim: 'A newly appointed chief scientist unveiled a 99%-efficient room-temperature battery in Zurich.',
        verdict: 'False',
        confidence: 92,
        explanation:
          'No peer-reviewed engineering journals, ETH Zurich releases, or verified energy newsrooms report a 99%-efficient room-temperature battery announcement matching this post.',
        supportingSources: ['nature.com', 'reuters.com'],
      },
    ],
    regions: [
      {
        id: 'region-1',
        label: 'Face 1 · Facial Geometry & Skin Micro-Texture',
        suspicionScore: 18,
        note: 'No clear face-swap seam signals; lighting matches overall synthetic generation rather than splicing.',
        box: { x: 49, y: 33, width: 18, height: 15 },
      },
      {
        id: 'region-2',
        label: 'Region 2 · Whiteboard Diagram Glyphs',
        suspicionScore: 95,
        note: 'Handwritten flowchart characters dissolve into non-linguistic strokes typical of diffusion synthesis.',
        box: { x: 8, y: 12, width: 38, height: 42 },
      },
    ],
    likelyOrigin: {
      title: 'Photorealistic Diffusion Model',
      detail: 'High-frequency handwriting collapse and uniform depth blur point to full-frame AI synthesis.',
    },
    metadataFindings: {
      title: 'Metadata information not available',
      detail: 'EXIF camera data is typically present in organic newsroom photography.',
    },
    artifactNotes: {
      title: 'Synthetic text distortion detected',
      detail: 'Diagram labels on the foreground glass pane contain malformed glyphs despite sharp focus.',
    },
    signalMatrix: [
      { label: 'AI-Generated Content', probability: 96, category: 'risk' },
      { label: 'Unverified Breakthrough Claim', probability: 88, category: 'risk' },
      { label: 'Face-Swap Splicing', probability: 18, category: 'neutral' },
      { label: 'Organic Camera Capture', probability: 4, category: 'authentic' },
    ],
    modelCandidates: [
      { name: 'Flux / Imagen Photorealistic Diffusion', probability: 81 },
      { name: 'Midjourney v6.1', probability: 13 },
      { name: 'Stable Diffusion 3.5', probability: 4 },
      { name: 'Organic Capture', probability: 2 },
    ],
    stats: {
      signalsEvaluated: 24,
      sourcesCrossChecked: 5,
      processingMs: 2680,
      pipelineMode: 'Multimodal + Live Search',
    },
    multiSourceVerification: [
      {
        engine: 'Glyph & Micro-Artifact Forensics',
        status: 'High Risk',
        score: 96,
        summary: 'Confirmed non-semantic characters on sharp foreground whiteboard glass.',
      },
      {
        engine: 'Academic & News Grounding',
        status: 'Unverified',
        score: 88,
        summary: 'Zero corroboration in major scientific or wire service databases.',
      },
    ],
    groundedSources: [
      {
        title: 'Nature — Energy Storage & Battery Research',
        url: 'https://www.nature.com/subjects/batteries',
        domain: 'nature.com',
      },
      {
        title: 'Google Fact Check Explorer',
        url: 'https://toolbox.google.com/factcheck/explorer',
        domain: 'toolbox.google.com',
      },
    ],
    isSample: true,
  },
  {
    id: 'sample-claim-03',
    createdAt: '2026-12-21T16:30:00.000Z',
    modality: 'text',
    contentLabel: 'The James Webb Space Telescope orbits the Sun-Earth L2 point roughly 1.5 million km away.',
    submittedText:
      'The James Webb Space Telescope (JWST) operates in a halo orbit around the Sun-Earth L2 Lagrange point approximately 1.5 million kilometers from Earth, enabling infrared observations shielded from solar heat.',
    verdictHeadline: 'Verified & Factually Consistent Claim',
    verdictSeverity: 'verified',
    summary:
      'All factual elements in this statement align with official NASA and ESA mission specifications. No sensational distortion, fabricated metrics, or misleading framing signals were detected.',
    keySignals: [
      'Orbital location (Sun-Earth L2) corroborated by NASA & ESA documentation',
      'Distance (~1.5 million km / ~1 million miles) matches mission telemetry',
      'Neutral, accurate scientific framing with zero manipulation markers',
    ],
    aiScore: 8,
    misinformationScore: 4,
    confidenceLevel: 'High',
    confidenceNote: 'Multiple authoritative sources confirm claim',
    claims: [
      {
        id: 'claim-1',
        claim: 'JWST orbits the Sun-Earth L2 point approximately 1.5 million kilometers from Earth.',
        verdict: 'Verified',
        confidence: 99,
        explanation:
          'NASA confirms JWST maintains a halo orbit around the second Sun-Earth Lagrange point (L2), roughly 1.5 million km (about 1 million miles) beyond Earth.',
        supportingSources: ['science.nasa.gov', 'esa.int'],
      },
      {
        id: 'claim-2',
        claim: 'This orbit enables infrared observations shielded from solar heat.',
        verdict: 'Verified',
        confidence: 98,
        explanation:
          'Positioning at L2 lets JWST keep the Sun, Earth, and Moon behind its five-layer sunshield simultaneously to keep infrared instruments cryogenic.',
        supportingSources: ['science.nasa.gov'],
      },
    ],
    regions: [],
    likelyOrigin: {
      title: 'Standard Scientific Reference Prose',
      detail: 'Factual phrasing mirrors public aerospace educational materials.',
    },
    metadataFindings: {
      title: 'Text Claim Submission',
      detail: 'Directly verified against primary agency documentation.',
    },
    artifactNotes: {
      title: 'No rhetorical manipulation signals',
      detail: 'Absent of urgency bait, unattributed quotes, or statistical distortion.',
    },
    signalMatrix: [
      { label: 'Verified Source Alignment', probability: 96, category: 'authentic' },
      { label: 'Factual Distortion / Misinfo', probability: 4, category: 'risk' },
      { label: 'Sensational Framing', probability: 6, category: 'neutral' },
    ],
    modelCandidates: [
      { name: 'Verified Factual Consensus', probability: 96 },
      { name: 'Unverified / Ambiguous', probability: 4 },
    ],
    stats: {
      signalsEvaluated: 16,
      sourcesCrossChecked: 4,
      processingMs: 1490,
      pipelineMode: 'Text + Live Search Grounding',
    },
    multiSourceVerification: [
      {
        engine: 'Live Search Fact Grounding',
        status: 'Verified',
        score: 4,
        summary: 'Directly corroborated by NASA and ESA mission overview pages.',
      },
      {
        engine: 'Rhetorical & Framing Audit',
        status: 'Clean',
        score: 6,
        summary: 'Objective scientific terminology without misleading exaggeration.',
      },
    ],
    groundedSources: [
      {
        title: 'NASA Science — James Webb Space Telescope Orbit',
        url: 'https://science.nasa.gov/mission/webb/orbit/',
        domain: 'science.nasa.gov',
      },
      {
        title: 'ESA — Webb Fact Sheet & L2 Orbit',
        url: 'https://www.esa.int/Science_Exploration/Space_Science/Webb',
        domain: 'esa.int',
      },
    ],
    isSample: true,
  },
];

export const QUICK_SAMPLE_CLAIMS = [
  {
    label: 'Viral Solar Storm Rumor',
    text: 'NASA just confirmed a massive solar flare will shut down the global internet for 14 days starting next Friday unless phones are placed in airplane mode.',
  },
  {
    label: 'Climate Statistic Check',
    text: 'Global renewable electricity capacity surpassed 30% of total global electricity generation in 2023 according to independent energy think tanks.',
  },
  {
    label: 'Misattributed Historical Quote',
    text: 'Albert Einstein famously predicted in 1949 that "if the bee disappeared off the face of the Earth, man would only have four years left to live."',
  },
];

export const QUICK_SAMPLE_URLS = [
  {
    label: 'NASA Webb Orbit Page',
    url: 'https://science.nasa.gov/mission/webb/orbit/',
  },
  {
    label: 'WHO Fact Sheets',
    url: 'https://www.who.int/news-room/fact-sheets',
  },
];

export const GUIDE_ARTICLES: GuideArticle[] = [
  {
    id: 'c2pa-vs-ai-detection',
    category: 'Provenance & C2PA',
    readTime: '7 min read',
    date: 'Aug 25, 2026',
    title: 'C2PA vs AI Detection: Why Content Credentials Are Not Enough',
    excerpt:
      'Camera makers are signing photos with C2PA at the sensor. Yet social platforms strip manifests during re-encoding. Here is what survives and how layered verification closes the gap.',
    imageUrl: ASSETS.guideC2pa,
    sections: [
      {
        heading: 'The Promise and Fragility of Cryptographic Provenance',
        body: 'Content Credentials (C2PA) embed a tamper-evident signature at capture time detailing camera hardware, timestamp, and edit history. When intact, provenance is far stronger than probabilistic detection. However, screenshots, messaging forwards, and aggressive CDN recompression routinely discard metadata headers before a viewer ever sees the image.',
      },
      {
        heading: 'Why Multimodal Verification Combines Forensics with Fact Grounding',
        body: 'Even an authentic, unedited photograph with a valid C2PA signature can still spread misinformation when paired with a false location, altered date, or fabricated caption. Combining pixel-level artifact forensics with live web claim verification catches both synthetic media and out-of-context manipulation.',
      },
      {
        heading: 'Interpreting Calibrated Signals Responsibly',
        body: 'Responsible verification tools report probability signals and supporting evidence rather than declaring absolute certainty. Journalists and moderators should treat high manipulation scores as triggers for primary-source confirmation.',
      },
    ],
  },
  {
    id: 'spotting-out-of-context-media',
    category: 'Multimodal Guides',
    readTime: '6 min read',
    date: 'Aug 18, 2026',
    title: 'Spotting Out-of-Context Viral Media & Recycled News Clips',
    excerpt:
      'The most common form of online misinformation does not require deepfakes—just real footage from a past event paired with an urgent breaking-news headline.',
    imageUrl: ASSETS.guideViral,
    sections: [
      {
        heading: 'Cheapfakes Outnumber High-End Deepfakes',
        body: 'During breaking weather disasters, elections, and geopolitical incidents, recycled clips from years earlier account for the majority of viral visual falsehoods. Visual AI scores alone may show "Organic Capture", which is why verifying the accompanying claim is essential.',
      },
      {
        heading: 'Four Fast Contextual Checks',
        body: 'Inspect seasonal cues (foliage, clothing, daylight angle), readable signage or license plates, weather radar archives, and whether wire agencies corroborate the alleged event. CipherPol automatically extracts visual cues and cross-checks them via live web search.',
      },
    ],
  },
  {
    id: 'check-forwarded-screenshot',
    category: 'Verification Guides',
    readTime: '8 min read',
    date: 'Jun 18, 2026',
    title: 'How to Fact-Check a Forwarded Screenshot or Social Post',
    excerpt:
      'A suspicious screenshot shared in a group chat strips away links, dates, and edit logs. Learn the five-step multimodal checklist used by newsroom verification desks.',
    imageUrl: ASSETS.guideFactCheck,
    sections: [
      {
        heading: 'Why Screenshots Evade Simple Metadata Checks',
        body: 'Taking a screenshot creates a brand-new PNG file with your own device metadata, erasing the original post URL and image EXIF headers. Relying solely on file metadata will falsely label fabricated tweets or altered headlines as fresh originals.',
      },
      {
        heading: 'Extracting and Grounding Embedded Claims',
        body: 'Upload the screenshot directly into CipherPol. Our multimodal pipeline reads embedded headlines, quotes, handles, and charts via vision OCR, then grounds each factual assertion against live web sources to verify whether the statement ever occurred.',
      },
    ],
  },
];
