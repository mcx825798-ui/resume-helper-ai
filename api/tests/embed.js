// A tiny stand-in for an embedding model: each word adds to one slot of a
// fixed-size vector, so texts sharing words end up close together. Good enough
// to test ranking logic without calling a real model.
const DIMENSIONS = 128;

const hashWord = (word) => {
  let h = 0;
  for (const char of word) {
    h = (h * 31 + char.charCodeAt(0)) % DIMENSIONS;
  }
  return h;
};

const fakeEmbed = (text) => {
  const vector = new Array(DIMENSIONS).fill(0);
  for (const word of text.toLowerCase().match(/[a-z]{3,}/g) || []) {
    vector[hashWord(word)] += 1;
  }
  return vector;
};

module.exports = { fakeEmbed, DIMENSIONS };
