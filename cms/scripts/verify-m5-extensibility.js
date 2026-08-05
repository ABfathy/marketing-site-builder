'use strict';

const assert = require('node:assert/strict');
const { section } = require('../dist/src/utils/page-delivery.js');
const { getPathMatches, setPathValue } = require('../dist/src/utils/metadata-path.js');

const nested = {
  groups: [{ items: [{ article: { documentId: 'article-1' } }] }],
};
const matches = getPathMatches(nested, 'groups.*.items.*.article');
assert.deepEqual(matches.map((match) => match.path), ['groups[0].items[0].article']);
assert.deepEqual(setPathValue(nested, matches[0].segments, 'article-1'), {
  groups: [{ items: [{ article: 'article-1' }] }],
});

const delivered = section({
  __component: 'blocks.faq-section',
  heading: 'Questions',
  futureSubtitleField: 'Preserve me',
  items: [{ question: 'Why?', answer: 'Because.', futureAnswerField: 'Keep me' }],
});
assert.equal(delivered.futureSubtitleField, 'Preserve me');
assert.equal(delivered.items[0].futureAnswerField, 'Keep me');

const hero = section({
  __component: 'blocks.hero',
  slides: [{
    tag: 'Story',
    title: 'A story',
    description: 'Description',
    image: null,
    article: { documentId: 'article-1', title: 'Resolved article' },
  }],
});
assert.equal(hero.slides[0].article.documentId, 'article-1');
assert.equal(hero.slides[0].article.title, 'Resolved article');

console.log('M5 CMS extensibility checks passed: nested metadata paths, relation transforms, and future delivery fields.');
