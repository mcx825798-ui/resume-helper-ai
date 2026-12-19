const { execFileSync } = require('child_process');
const path = require('path');
const { buildPdf } = require('../../../tests/pdf');

// pdf-parse loads its worker with a dynamic import(), which Jest's sandbox
// does not allow. It works in plain Node (which is how the server runs), so
// these tests run the real extractor in a child Node process.
const extract = (buffer) => {
  const script = `
    const { extractPdfText } = require(${JSON.stringify(path.resolve(__dirname, '../pdf'))});
    extractPdfText(Buffer.from(process.env.PDF_BASE64, 'base64'))
      .then((text) => console.log(JSON.stringify({ text })))
      .catch((e) => console.log(JSON.stringify({ error: { status: e.status, message: e.message } })));
  `;
  const out = execFileSync('node', ['-e', script], {
    env: { ...process.env, PDF_BASE64: buffer.toString('base64') },
    encoding: 'utf8',
  });
  return JSON.parse(out.trim().split('\n').pop());
};

describe('extractPdfText', () => {
  it('reads the text of a PDF and drops the page markers', () => {
    const { text } = extract(
      buildPdf([
        'Jane Doe - Senior Engineer',
        'Led a team of 5 engineers at Acme (2020-2024)',
        'Cut latency by 40 percent across the platform',
      ]),
    );

    expect(text).toContain('Jane Doe - Senior Engineer');
    expect(text).toContain('Cut latency by 40 percent');
    expect(text).not.toMatch(/-- \d+ of \d+ --/);
  });

  it('asks for a text-based PDF when there is almost no text', () => {
    const { error } = extract(buildPdf(['Hi']));
    expect(error.status).toBe(400);
    expect(error.message).toMatch(/No readable text/);
  });

  it('rejects a file that is not a PDF', () => {
    const { error } = extract(Buffer.from('definitely not a pdf'));
    expect(error).toEqual({ status: 400, message: 'This PDF could not be read' });
  });
});
