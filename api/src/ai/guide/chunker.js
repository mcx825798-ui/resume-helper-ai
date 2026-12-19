const fs = require('fs');
const path = require('path');

const KNOWLEDGE_DIR = path.join(__dirname, '..', 'knowledge');

// "Use numbers only when they are true" -> "use-numbers-only-when-they-are-true"
const slugify = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

// A file starts with a "---" block holding `title: ...`, then the body.
const parseFile = (raw, fileName) => {
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(raw.replace(/\r\n/g, '\n'));
  if (!match) {
    throw new Error(`${fileName}: missing front matter with a title`);
  }
  const title = /^title:\s*(.+)$/m.exec(match[1]);
  if (!title) {
    throw new Error(`${fileName}: front matter has no title`);
  }
  return { title: title[1].trim(), body: match[2] };
};

// Split one guide file into chunks, one per "## " heading. Each chunk is a
// single piece of advice, which is the right size to retrieve on its own.
const chunkFile = (raw, fileName) => {
  const { title, body } = parseFile(raw, fileName);
  const source = fileName.replace(/\.md$/, '');

  return body
    .split(/^## /m)
    .slice(1) // text before the first heading is not advice
    .map((section, index) => {
      const [heading, ...rest] = section.split('\n');
      const content = rest.join('\n').trim();
      return {
        // Stable across edits to the wording, so it can be cited and kept.
        id: `${source}#${slugify(heading)}`,
        source,
        order: index,
        title: `${title}: ${heading.trim()}`,
        content,
      };
    });
};

// Read every guide file. Throws if two chunks share an id.
const loadGuide = (dir = KNOWLEDGE_DIR) => {
  const chunks = fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.md'))
    .sort()
    .flatMap((name) => chunkFile(fs.readFileSync(path.join(dir, name), 'utf8'), name));

  const seen = new Set();
  for (const chunk of chunks) {
    if (seen.has(chunk.id)) {
      throw new Error(`Duplicate guide chunk id: ${chunk.id}`);
    }
    seen.add(chunk.id);
  }
  return chunks;
};

module.exports = { loadGuide, chunkFile, slugify, KNOWLEDGE_DIR };
