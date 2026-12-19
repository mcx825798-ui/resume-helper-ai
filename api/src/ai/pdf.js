const { PDFParse } = require('pdf-parse');
const BadRequestException = require('../exceptions/badRequest.exception');

// A resume with fewer characters than this is almost certainly a scan.
const MIN_TEXT_LENGTH = 50;

// Tidy what the PDF library gives back: drop its page markers, trailing
// spaces and runs of blank lines.
const tidy = (text) =>
  text
    .replace(/^-- \d+ of \d+ --$/gm, '')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const extractPdfText = async (buffer) => {
  let parser;
  try {
    parser = new PDFParse({ data: new Uint8Array(buffer) });
    const { text } = await parser.getText();
    const cleaned = tidy(text);
    if (cleaned.length < MIN_TEXT_LENGTH) {
      throw new BadRequestException(
        'No readable text found in this PDF. If it is a scanned image, export a text-based PDF and upload that instead.',
      );
    }
    return cleaned;
  } catch (error) {
    if (error instanceof BadRequestException) {
      throw error;
    }
    throw new BadRequestException('This PDF could not be read');
  } finally {
    if (parser) {
      await parser.destroy().catch(() => {});
    }
  }
};

module.exports = { extractPdfText };
