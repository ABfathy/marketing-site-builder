import { describe, expect, it } from 'vitest'
import { mergeEditorRelationReferences } from '../../cms/src/utils/dashboard-relations'

describe('dashboard editor relation references', () => {
  it('restores relation keys removed by content API sanitization', () => {
    const sanitized = [{
      __component: 'blocks.article-feed',
      heading: 'Latest',
      sectionId: 'latest123',
    }]
    const raw = [{
      ...sanitized[0],
      articles: [{ documentId: 'article-1', title: 'First article', internal: 'not exposed' }],
      featuredArticle: { documentId: 'article-1', title: 'First article', internal: 'not exposed' },
      category: null,
    }]

    expect(mergeEditorRelationReferences(sanitized, raw)).toEqual([{
      ...sanitized[0],
      articles: [{ documentId: 'article-1', title: 'First article' }],
      featuredArticle: { documentId: 'article-1', title: 'First article' },
      category: null,
    }])
  })

  it('restores nested relation references without exposing relation bodies', () => {
    const sanitized = [{
      __component: 'blocks.hero',
      sectionId: 'hero1234',
      slides: [{ title: 'Lead story' }],
    }]
    const raw = [{
      ...sanitized[0],
      slides: [{
        title: 'Lead story',
        article: { documentId: 'article-2', slug: 'lead-story', body: 'not exposed' },
      }],
    }]

    expect(mergeEditorRelationReferences(sanitized, raw)[0].slides[0].article).toEqual({
      documentId: 'article-2',
      slug: 'lead-story',
    })
  })
})
