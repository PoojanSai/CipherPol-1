import type { VerificationScenario } from '../types/verification';
import { ASSETS } from './samples';

export const SCENARIO_CATEGORIES: Array<'All' | VerificationScenario['category']> = [
  'All',
  'Old Image as Recent',
  'False Caption',
  'AI-Generated Image',
  'Manipulated Photograph',
  'Incorrect Location',
  'Misleading News Claim',
  'Out of Context',
];

/**
 * Educational & simulated verification scenarios covering all 7 misinformation categories.
 * Every item uses bundled local assets or clearly labeled sample claims so users can
 * run the live verification pipeline without confusing teaching examples with real evidence.
 */
export const VERIFICATION_SCENARIOS: VerificationScenario[] = [
  {
    id: 'scen-old-image-recent',
    title: 'Archival Paris Illumination Reposted as Tonight’s Grid Failure',
    category: 'Old Image as Recent',
    modality: 'image',
    imageUrl: ASSETS.heroScanner,
    exampleCaption:
      'BREAKING TONIGHT: A sudden substation power surge turned Pont Alexandre III bright emerald green across Paris — residents warned to unplug appliances immediately.',
    explanation:
      'Educational example illustrating how genuine photographs of earlier light installations or public events are recirculated with urgent "breaking tonight" timestamps to spark panic.',
    learningTakeaway: 'Check EXIF dates, seasonal foliage/lighting, and run historical search before believing breaking timestamps.',
    expectedFocus: 'Temporal mismatch, historical reuse, and utility-company confirmation.',
  },
  {
    id: 'scen-false-caption',
    title: 'Authentic Portrait Paired with Fabricated Press Quote',
    category: 'False Caption',
    modality: 'image',
    imageUrl: ASSETS.reportPortrait,
    exampleCaption:
      'Captured backstage at the Geneva Technology Summit: this speaker announced all consumer smartphones will lose encrypted messaging by next quarter.',
    explanation:
      'Educational example showing a genuine photograph paired with an invented caption attributing an extreme policy announcement that never occurred.',
    learningTakeaway: 'Verify the speaker’s official transcripts and independent news wires rather than trusting captions overlaid on photos.',
    expectedFocus: 'Entity identification, quote verification, and external primary sources.',
  },
  {
    id: 'scen-ai-generated',
    title: 'Synthetic Viral Event Image Shared Without Disclosure',
    category: 'AI-Generated Image',
    modality: 'image',
    imageUrl: ASSETS.guideViral,
    exampleCaption:
      'Unedited smartphone photo taken this morning showing a rare double-horizon atmospheric portal forming over the downtown financial district.',
    explanation:
      'Simulated educational case modeling how AI-generated images mimic candid smartphone photography while lacking optical sensor noise, EXIF camera tags, or corroborating eyewitness reports.',
    learningTakeaway: 'Look for missing C2PA/EXIF metadata, texture inconsistencies, and confirm whether multiple independent outlets captured the event.',
    expectedFocus: 'Synthetic-image indicators, metadata absence, and event corroboration.',
  },
  {
    id: 'scen-manipulated-photo',
    title: 'Digitally Altered Provenance Screenshot Circulated Online',
    category: 'Manipulated Photograph',
    modality: 'image',
    imageUrl: ASSETS.guideC2pa,
    exampleCaption:
      'Leaked forensic badge proving the original camera manufacturer revoked every photo taken during last week’s municipal election.',
    explanation:
      'Educational scenario demonstrating how cropped, spliced, or color-edited images of verification dashboards or documents can manufacture false authority.',
    learningTakeaway: 'Inspect edge compression, font kerning, lighting consistency, and verify official notices directly on the publisher’s domain.',
    expectedFocus: 'Localized splicing, OCR text extraction, and primary-source verification.',
  },
  {
    id: 'scen-incorrect-location',
    title: 'Real Newsroom / Event Photo Claimed in the Wrong Country',
    category: 'Incorrect Location',
    modality: 'image',
    imageUrl: ASSETS.guideFactCheck,
    exampleCaption:
      'Exclusive photo from inside the newly constructed emergency crisis center in Reykjavik operating at full capacity this afternoon.',
    explanation:
      'Educational example illustrating how photos are frequently assigned to the wrong city or country, relying on audiences not noticing subtle signage, architecture, or language clues.',
    learningTakeaway: 'Cross-check visible signage, power outlets, street furniture, and GPS metadata against the claimed location.',
    expectedFocus: 'Geolocation clues, signboard OCR, and claimed-vs-observed location comparison.',
  },
  {
    id: 'scen-misleading-news-claim',
    title: 'Exaggerated Science & Tech Headline About Global Internet Outage',
    category: 'Misleading News Claim',
    modality: 'text',
    exampleCaption:
      'CONFIRMED: NASA issued a mandatory 72-hour internet blackout warning for all North American households due to next week’s solar flare, cutting banking and GPS permanently.',
    explanation:
      'Educational claim combining a real scientific topic (solar weather) with fabricated warnings about mandatory blackouts and permanent infrastructure failure.',
    learningTakeaway: 'Verify sensational "CONFIRMED" wording against official NOAA Space Weather Prediction Center or NASA advisories.',
    expectedFocus: 'Claim decomposition, official agency advisories, and numerical exaggeration.',
  },
  {
    id: 'scen-out-of-context',
    title: 'Legitimate Reference Article Cited to Support an Unrelated Claim',
    category: 'Out of Context',
    modality: 'url',
    exampleUrl: 'https://www.reuters.com/fact-check/',
    exampleCaption:
      'This Reuters article supposedly confirms the viral rumor that international air travel passports expire globally this December.',
    explanation:
      'Educational scenario showing link-jacking and out-of-context framing, where a reputable URL is attached to a social post that contradicts or completely misrepresents what the page actually says.',
    learningTakeaway: 'Always open and read the cited source directly; reputable domains do not guarantee a post describes them accurately.',
    expectedFocus: 'URL context extraction, claim-vs-article alignment, and contradiction detection.',
  },
];
