// The model is told to quote the resume and add no new facts, but we do not
// take its word for it. These checks run on every result and flag what slips.

// Compare text loosely: case, spacing, bullets and typographic quotes and
// dashes should not make a genuine quote look invented.
const normalize = (text) =>
  String(text)
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2010-\u2015]/g, '-')
    .replace(/[\u2022\u25cf\u25aa\u25e6\u2023*\u00b7]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// Numbers like 40, 40%, 1,200 or 3.5.
const numbersIn = (text) =>
  (String(text).match(/\d[\d,.]*/g) || []).map((n) => n.replace(/[,.]+$/, ''));

// Words that look like names or technologies: capitalised in the middle of a
// sentence, camelCase (GraphQL), or letters mixed with digits (K8s). The first
// word of a sentence or bullet is skipped, since any word is capitalised there.
const wordRe = /[A-Za-z0-9+#.]+/g;
const stem = (word) => word.toLowerCase().replace(/\.+$/, '').replace(/s$/, '');

const namesIn = (text) => {
  const names = [];
  let lastEnd = 0;
  let first = true;
  let previous = '';
  for (const match of String(text).matchAll(wordRe)) {
    const prefix = text.slice(lastEnd, match.index);
    // A full stop stays attached to the word before it, so check that too.
    const startsSentence =
      first || /[.!?:;\n\u2022\-\u2013\u2014]/.test(prefix) || /[.!?]$/.test(previous);
    previous = match[0];
    lastEnd = match.index + match[0].length;
    first = false;

    const word = match[0].replace(/\.+$/, '');
    const looksLikeName =
      /^[A-Z]/.test(word) || /[a-z][A-Z]/.test(word) || (/\d/.test(word) && /[A-Za-z]/.test(word));
    if (!startsSentence && looksLikeName && word.length >= 3) {
      names.push(word);
    }
  }
  return names;
};

// Smaller models paste the guideline id into the explanation, such as
// "to show scale, as per [bullet-points#use-numbers]". The page shows the
// guideline separately, so remove the id and the "as per" lead-in.
const stripCitations = (text, knownIds) => {
  const cleaned = String(text)
    .replace(
      /\s*,?\s*(?:as per|per|see|based on|guideline)?\s*\[([^\]]+)\]/gi,
      (match, id) => (knownIds.has(id.trim()) ? '' : match),
    )
    .replace(/\s+([.,;])/g, '$1')
    .trim();
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
};

// Verbs that claim leadership or ownership. A rewrite that turns "worked on the
// checkout page" into "led the checkout page" has promoted the candidate.
const CLAIM_VERBS = [
  'led', 'lead', 'leading', 'managed', 'managing', 'owned', 'directed',
  'headed', 'founded', 'oversaw', 'supervised', 'spearheaded', 'championed',
];

const claimVerbsIn = (text) =>
  (String(text).toLowerCase().match(/[a-z]+/g) || []).filter((word) => CLAIM_VERBS.includes(word));

const verifyAnalysis = (analysis, resumeText, guidelines = []) => {
  const resumeWords = new Set((String(resumeText).match(wordRe) || []).map(stem));
  const known = new Set(guidelines.map((g) => g.id));
  const resume = normalize(resumeText);
  const resumeNumbers = new Set(numbersIn(resumeText));

  const rewrites = analysis.rewrites.map((rewrite) => {
    const quoted = resume.includes(normalize(rewrite.original));
    // A rewrite may only reuse the numbers of the line it rewrites. Checking
    // against the whole resume would let "200 staff" elsewhere excuse an
    // invented "200 components". If the quote is not in the resume at all, fall
    // back to the whole resume (the rewrite is flagged anyway).
    const allowedNumbers = quoted ? new Set(numbersIn(rewrite.original)) : resumeNumbers;
    const newNumbers = [
      ...new Set(numbersIn(rewrite.rewritten).filter((n) => !allowedNumbers.has(n))),
    ];
    // The model may only cite guidelines it was actually given.
    const guidelineId = known.has(rewrite.guidelineId) ? rewrite.guidelineId : '';
    // Skills, tools or names that the rewrite introduces. This is how a model
    // slips "GraphQL, Kubernetes" into a skills list the candidate never wrote.
    const newTerms = [
      ...new Set(namesIn(rewrite.rewritten).filter((word) => !resumeWords.has(stem(word)))),
    ];
    // A leadership or ownership verb that the original line did not have.
    const newClaims =
      claimVerbsIn(rewrite.original).length === 0
        ? [...new Set(claimVerbsIn(rewrite.rewritten))]
        : [];
    return {
      ...rewrite,
      reason: stripCitations(rewrite.reason, known),
      newClaims,
      guidelineId,
      verified: quoted,
      newNumbers,
      newTerms,
    };
  });

  const warnings = [];
  const notQuoted = rewrites.filter((r) => !r.verified).length;
  const withNewFacts = rewrites.filter(
    (r) => r.newNumbers.length > 0 || r.newTerms.length > 0 || r.newClaims.length > 0,
  ).length;
  if (notQuoted === 1) {
    warnings.push(
      '1 suggested rewrite quotes text we could not find in your resume.',
    );
  } else if (notQuoted > 1) {
    warnings.push(
      `${notQuoted} suggested rewrites quote text we could not find in your resume.`,
    );
  }
  if (withNewFacts === 1) {
    warnings.push(
      '1 suggested rewrite contains numbers, names or claims that are not in your resume. Only keep them if they are true.',
    );
  } else if (withNewFacts > 1) {
    warnings.push(
      `${withNewFacts} suggested rewrites contain numbers, names or claims that are not in your resume. Only keep them if they are true.`,
    );
  }

  return {
    ...analysis,
    rewrites,
    warnings,
    // Everything the model was shown, so the page can say what advice was used.
    guidelines: guidelines.map((g) => ({ id: g.id, title: g.title })),
  };
};

module.exports = { verifyAnalysis, normalize };
