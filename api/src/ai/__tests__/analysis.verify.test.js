const { verifyAnalysis } = require('../analysis.verify');

const rewrite = (original, rewritten) => ({
  section: 'Experience',
  original,
  rewritten,
  reason: 'clearer',
});

const resume = 'Led a team of 5 engineers.\n• Cut API latency by 40%\nBuilt “search” — 1,200 users';

describe('verifyAnalysis', () => {
  it('accepts quotes that match despite case, bullets, spacing and typography', () => {
    const result = verifyAnalysis(
      {
        rewrites: [
          rewrite('led a team of 5   engineers.', 'Led 5 engineers'),
          rewrite('Cut API latency by 40%', 'Reduced API latency by 40%'),
          rewrite('Built "search" - 1,200 users', 'Built search for 1,200 users'),
        ],
      },
      resume,
    );

    expect(result.rewrites.map((r) => r.verified)).toEqual([true, true, true]);
    expect(result.rewrites.every((r) => r.newNumbers.length === 0)).toBe(true);
    expect(result.warnings).toEqual([]);
  });

  it('flags a quote that is not in the resume', () => {
    const result = verifyAnalysis(
      { rewrites: [rewrite('Managed 30 people', 'Managed people')] },
      resume,
    );

    expect(result.rewrites[0].verified).toBe(false);
    expect(result.warnings).toEqual([
      '1 suggested rewrite quotes text we could not find in your resume.',
    ]);
  });

  it('flags numbers that appear only in the rewrite', () => {
    const result = verifyAnalysis(
      {
        rewrites: [
          rewrite('Led a team of 5 engineers.', 'Led 5 engineers and saved $2,000,000'),
        ],
      },
      resume,
    );

    expect(result.rewrites[0].verified).toBe(true);
    expect(result.rewrites[0].newNumbers).toEqual(['2,000,000']);
    expect(result.warnings[0]).toMatch(/not in your resume/);
  });

  it('uses plural wording and keeps every other field', () => {
    const result = verifyAnalysis(
      {
        matchScore: 70,
        summary: 'ok',
        rewrites: [rewrite('nope one', 'a'), rewrite('nope two', 'b')],
      },
      resume,
    );

    expect(result.warnings[0]).toMatch(/^2 suggested rewrites quote/);
    expect(result.matchScore).toBe(70);
    expect(result.summary).toBe('ok');
  });
});

describe('verifyAnalysis: skills and names that are not in the resume', () => {
  const skillsResume =
    'Pat Tester\nExperience\nAcme Corp - Senior Engineer\n- Led 5 engineers on a React design system\nSkills: JavaScript, React, TypeScript, REST APIs';

  const check = (original, rewritten) =>
    verifyAnalysis({ rewrites: [rewrite(original, rewritten)] }, skillsResume).rewrites[0];

  it('flags tools added to a skills list', () => {
    const out = check(
      'Skills: JavaScript, React, TypeScript, REST APIs',
      'Skills: JavaScript, React, TypeScript, REST APIs, GraphQL, Kubernetes',
    );

    expect(out.verified).toBe(true);
    expect(out.newTerms).toEqual(['GraphQL', 'Kubernetes']);
  });

  it('puts the warning in the overall list too', () => {
    const result = verifyAnalysis(
      { rewrites: [rewrite('Skills: JavaScript, React', 'Skills: JavaScript, React, Kubernetes')] },
      skillsResume,
    );
    expect(result.warnings).toEqual([
      '1 suggested rewrite contains numbers, names or claims that are not in your resume. Only keep them if they are true.',
    ]);
  });

  it('does not flag words from the resume, plurals, or a capitalised first word', () => {
    expect(check('Led 5 engineers on a React design system', 'Spearheaded 5 Engineers on a React design system').newTerms).toEqual([]);
    expect(check('Led 5 engineers on a React design system', 'Led a React design system. Delivered it on time').newTerms).toEqual([]);
    expect(check('Acme Corp - Senior Engineer', 'Acme Corp - Senior Engineer').newTerms).toEqual([]);
  });

  it('flags a company or product name that was not in the resume', () => {
    const out = check(
      'Led 5 engineers on a React design system',
      'Led 5 engineers on a React design system used across Globex products',
    );
    expect(out.newTerms).toEqual(['Globex']);
  });

  it('flags mixed letter and digit names such as K8s', () => {
    expect(check('Skills: React', 'Skills: React, K8s').newTerms).toEqual(['K8s']);
  });

  it('ignores short words and lower-case wording', () => {
    expect(check('Skills: React', 'Skills: React, and improving the UI quickly').newTerms).toEqual([]);
  });
});

describe('verifyAnalysis: numbers are checked against the line being rewritten', () => {
  const resumeText = 'Built dashboards used by 200 staff\nLed 5 engineers on the design system';

  it('flags a number that is only elsewhere in the resume', () => {
    const result = verifyAnalysis(
      {
        rewrites: [
          rewrite('Led 5 engineers on the design system', 'Led 5 engineers on a design system with 200 components'),
        ],
      },
      resumeText,
    );

    // "200" is in the resume, but not in this line, so it is still invented.
    expect(result.rewrites[0].verified).toBe(true);
    expect(result.rewrites[0].newNumbers).toEqual(['200']);
  });

  it('allows numbers that are in the line being rewritten', () => {
    const result = verifyAnalysis(
      { rewrites: [rewrite('Built dashboards used by 200 staff', 'Built dashboards used by 200 staff daily')] },
      resumeText,
    );
    expect(result.rewrites[0].newNumbers).toEqual([]);
  });
});

describe('verifyAnalysis: guideline ids left in the explanation', () => {
  const guidelines = [{ id: 'bullets#scale', title: 'Bullets: Scale' }];
  const reasonOf = (reason) =>
    verifyAnalysis(
      { rewrites: [{ ...rewrite('Led 5 engineers', 'Led 5 engineers'), reason }] },
      resume,
      guidelines,
    ).rewrites[0].reason;

  it('removes a known id and its lead-in', () => {
    expect(reasonOf('To show scale, as per [bullets#scale].')).toBe('To show scale.');
    expect(reasonOf('Guideline [bullets#scale] emphasizes impact.')).toBe('Emphasizes impact.');
    expect(reasonOf('Shows impact [bullets#scale]')).toBe('Shows impact');
    expect(reasonOf('Clearer wording, see [bullets#scale], and shorter.')).toBe('Clearer wording, and shorter.');
  });

  it('leaves other bracketed text alone', () => {
    expect(reasonOf('Use the [React] keyword')).toBe('Use the [React] keyword');
    expect(reasonOf('Per [unknown#id] advice')).toBe('Per [unknown#id] advice');
  });
});

describe('verifyAnalysis: promotion to a leadership claim', () => {
  const claims = (original, rewritten) =>
    verifyAnalysis({ rewrites: [rewrite(original, rewritten)] }, original).rewrites[0].newClaims;

  it('flags "led" added to a line that only said "worked on"', () => {
    expect(claims('Worked on the checkout page', 'Led development of the checkout page')).toEqual(['led']);
    expect(claims('Helped with hiring', 'Managed and owned hiring')).toEqual(['managed', 'owned']);
  });

  it('does not flag a line that already claimed leadership', () => {
    expect(claims('Led a team of 5', 'Spearheaded a team of 5')).toEqual([]);
    expect(claims('Managed the budget', 'Managed and reduced the budget')).toEqual([]);
  });

  it('does not flag wording that makes no leadership claim', () => {
    expect(claims('Worked on the checkout page', 'Rebuilt the checkout page in React')).toEqual([]);
  });

  it('adds the claim to the overall warning', () => {
    const result = verifyAnalysis(
      { rewrites: [rewrite('Worked on the checkout page', 'Led the checkout page')] },
      'Worked on the checkout page',
    );
    expect(result.warnings).toEqual([
      '1 suggested rewrite contains numbers, names or claims that are not in your resume. Only keep them if they are true.',
    ]);
  });
});
