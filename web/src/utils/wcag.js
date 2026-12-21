const WCAG_LEVEL_TAG_RE = /^(?:wcag(?:\s*\d+(?:\.\d+)?)?[-_\s]?|level[-_\s]?)(aaa|aa|a)$/i;

const LEVEL_ORDER = ['A', 'AA', 'AAA'];

export const WCAG_22_AA_CRITERIA = [
  {
    id: '1.1.1',
    tag: 'wcag111',
    title: 'Non-text Content',
    level: 'A',
    principle: 'Perceivable',
    testingMode: 'Automated + Manual',
    guidance: 'All meaningful images, icons, and controls provide accurate text alternatives.',
  },
  {
    id: '1.2.2',
    tag: 'wcag122',
    title: 'Captions (Prerecorded)',
    level: 'A',
    principle: 'Perceivable',
    testingMode: 'Manual review',
    guidance: 'Synchronized captions are provided for all prerecorded audio content in media.',
  },
  {
    id: '1.3.1',
    tag: 'wcag131',
    title: 'Info and Relationships',
    level: 'A',
    principle: 'Perceivable',
    testingMode: 'Automated + Manual',
    guidance: 'Headings, landmarks, form labels, and data tables preserve structure in semantics.',
  },
  {
    id: '1.3.4',
    tag: 'wcag134',
    title: 'Orientation',
    level: 'AA',
    principle: 'Perceivable',
    testingMode: 'Manual review',
    guidance: 'Content adapts cleanly to both portrait and landscape viewports without locking.',
  },
  {
    id: '1.3.5',
    tag: 'wcag135',
    title: 'Identify Input Purpose',
    level: 'AA',
    principle: 'Perceivable',
    testingMode: 'Automated + Manual',
    guidance: 'Personal data fields declare standard HTML autocomplete tokens where supported.',
  },
  {
    id: '1.4.1',
    tag: 'wcag141',
    title: 'Use of Color',
    level: 'A',
    principle: 'Perceivable',
    testingMode: 'Manual review',
    guidance: 'Status, errors, and required fields never rely on color hue alone.',
  },
  {
    id: '1.4.3',
    tag: 'wcag143',
    title: 'Contrast (Minimum)',
    level: 'AA',
    principle: 'Perceivable',
    testingMode: 'Automated + Manual',
    guidance: 'Normal text maintains at least 4.5:1 contrast; large text maintains at least 3:1.',
  },
  {
    id: '1.4.4',
    tag: 'wcag144',
    title: 'Resize Text',
    level: 'AA',
    principle: 'Perceivable',
    testingMode: 'Manual review',
    guidance: 'Text scales to 200% zoom without overlapping, clipping, or loss of functionality.',
  },
  {
    id: '1.4.10',
    tag: 'wcag1410',
    title: 'Reflow',
    level: 'AA',
    principle: 'Perceivable',
    testingMode: 'Manual review',
    guidance: 'Pages reflow at 320 CSS px width without requiring two-dimensional scrolling.',
  },
  {
    id: '1.4.11',
    tag: 'wcag1411',
    title: 'Non-text Contrast',
    level: 'AA',
    principle: 'Perceivable',
    testingMode: 'Manual review',
    guidance: 'UI boundaries, focus rings, and meaningful graphics meet at least 3:1 contrast.',
  },
  {
    id: '2.1.1',
    tag: 'wcag211',
    title: 'Keyboard',
    level: 'A',
    principle: 'Operable',
    testingMode: 'Automated + Manual',
    guidance: 'Every interactive workflow is fully operable using keyboard navigation alone.',
  },
  {
    id: '2.1.2',
    tag: 'wcag212',
    title: 'No Keyboard Trap',
    level: 'A',
    principle: 'Operable',
    testingMode: 'Manual review',
    guidance: 'Keyboard focus moves freely in and out of modals, menus, and embedded widgets.',
  },
  {
    id: '2.4.1',
    tag: 'wcag241',
    title: 'Bypass Blocks',
    level: 'A',
    principle: 'Operable',
    testingMode: 'Automated + Manual',
    guidance: 'A skip link or structured landmark lets keyboard users jump to main content.',
  },
  {
    id: '2.4.3',
    tag: 'wcag243',
    title: 'Focus Order',
    level: 'A',
    principle: 'Operable',
    testingMode: 'Manual review',
    guidance: 'Tab sequence follows a logical reading order matching visual layout.',
  },
  {
    id: '2.4.4',
    tag: 'wcag244',
    title: 'Link Purpose (In Context)',
    level: 'A',
    principle: 'Operable',
    testingMode: 'Automated + Manual',
    guidance: 'Every link text or surrounding context clearly conveys its destination.',
  },
  {
    id: '2.4.6',
    tag: 'wcag246',
    title: 'Headings and Labels',
    level: 'AA',
    principle: 'Operable',
    testingMode: 'Automated + Manual',
    guidance: 'Headings and form labels accurately describe the topic or purpose of each control.',
  },
  {
    id: '2.4.7',
    tag: 'wcag247',
    title: 'Focus Visible',
    level: 'AA',
    principle: 'Operable',
    testingMode: 'Manual review',
    guidance: 'Keyboard focus indicators remain clearly visible across every interactive element.',
  },
  {
    id: '2.4.11',
    tag: 'wcag2411',
    title: 'Focus Not Obscured (Minimum)',
    level: 'AA',
    principle: 'Operable',
    testingMode: 'Manual review',
    guidance: 'Sticky headers, banners, or toasts never completely hide the focused control.',
  },
  {
    id: '2.5.7',
    tag: 'wcag257',
    title: 'Dragging Movements',
    level: 'AA',
    principle: 'Operable',
    testingMode: 'Manual review',
    guidance: 'Any drag-and-drop or slider action offers a single-pointer click alternative.',
  },
  {
    id: '2.5.8',
    tag: 'wcag258',
    title: 'Target Size (Minimum)',
    level: 'AA',
    principle: 'Operable',
    testingMode: 'Automated + Manual',
    guidance: 'Pointer targets measure at least 24x24 CSS px or maintain adequate spacing.',
  },
  {
    id: '3.1.1',
    tag: 'wcag311',
    title: 'Language of Page',
    level: 'A',
    principle: 'Understandable',
    testingMode: 'Automated',
    guidance: 'The document root exposes a valid primary human language attribute.',
  },
  {
    id: '3.2.2',
    tag: 'wcag322',
    title: 'On Input',
    level: 'A',
    principle: 'Understandable',
    testingMode: 'Manual review',
    guidance: 'Changing a control setting does not trigger unexpected navigation or submissions.',
  },
  {
    id: '3.2.6',
    tag: 'wcag326',
    title: 'Consistent Help',
    level: 'A',
    principle: 'Understandable',
    testingMode: 'Manual review',
    guidance:
      'Support links and help mechanisms appear in a consistent relative order across pages.',
  },
  {
    id: '3.3.1',
    tag: 'wcag331',
    title: 'Error Identification',
    level: 'A',
    principle: 'Understandable',
    testingMode: 'Automated + Manual',
    guidance: 'Validation errors are announced in text and tied to the failing form fields.',
  },
  {
    id: '3.3.2',
    tag: 'wcag332',
    title: 'Labels or Instructions',
    level: 'A',
    principle: 'Understandable',
    testingMode: 'Automated + Manual',
    guidance: 'Required inputs, format constraints, and labels are visibly provided before input.',
  },
  {
    id: '3.3.7',
    tag: 'wcag337',
    title: 'Redundant Entry',
    level: 'A',
    principle: 'Understandable',
    testingMode: 'Manual review',
    guidance: 'Multi-step flows avoid asking users to re-enter previously supplied information.',
  },
  {
    id: '3.3.8',
    tag: 'wcag338',
    title: 'Accessible Authentication (Minimum)',
    level: 'AA',
    principle: 'Understandable',
    testingMode: 'Manual review',
    guidance: 'Sign-in allows password managers and avoids cognitive puzzle barriers.',
  },
  {
    id: '4.1.2',
    tag: 'wcag412',
    title: 'Name, Role, Value',
    level: 'A',
    principle: 'Robust',
    testingMode: 'Automated + Manual',
    guidance: 'Custom controls expose accurate accessible names, roles, and live state updates.',
  },
  {
    id: '4.1.3',
    tag: 'wcag413',
    title: 'Status Messages',
    level: 'AA',
    principle: 'Robust',
    testingMode: 'Manual review',
    guidance: 'Toast banners and async feedback use ARIA live regions without stealing focus.',
  },
];

export function extractWcagLevels(wcagTags) {
  if (!Array.isArray(wcagTags) || wcagTags.length === 0) {
    return [];
  }
  const found = new Set();
  wcagTags.forEach((rawTag) => {
    const tag = String(rawTag ?? '').trim();
    if (!tag) return;
    const match = WCAG_LEVEL_TAG_RE.exec(tag);
    if (match) {
      found.add(match[1].toUpperCase());
    }
  });
  return LEVEL_ORDER.filter((lvl) => found.has(lvl));
}

export function matchesWcagLevel(wcagTags, targetLevel) {
  if (!targetLevel) return true;
  const normalized = String(targetLevel).trim().toUpperCase();
  return extractWcagLevels(wcagTags).includes(normalized);
}

export function matchesCriterionTag(wcagTags, criterionTag) {
  if (!Array.isArray(wcagTags) || !criterionTag) return false;
  const normalizedTarget = String(criterionTag).trim().toLowerCase();
  return wcagTags.some(
    (rawTag) =>
      String(rawTag ?? '')
        .trim()
        .toLowerCase() === normalizedTarget
  );
}

export function loadChecklistStatuses(orgId) {
  try {
    const raw = window.localStorage.getItem(`accesspilot.wcag22Checklist.${orgId || 'default'}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveChecklistStatuses(orgId, statuses) {
  try {
    window.localStorage.setItem(
      `accesspilot.wcag22Checklist.${orgId || 'default'}`,
      JSON.stringify(statuses)
    );
  } catch {
    // Ignore storage quota or disabled storage errors cleanly
  }
}
