import { themeData } from '../data/themeData'

const CardGrid = () => {
  return (
    <section className="story-section" id="stories" aria-labelledby="stories-title">
      <div className="section-topline">
        <div>
          <span className="eyebrow">Fresh from the desk</span>
          <h2 className="section-heading" id="stories-title">Latest stories</h2>
        </div>
        <p className="section-topline__note">Three ways into the week’s most interesting conversations.</p>
      </div>
      <div className="story-grid">
        {themeData.stories.map((story) => (
          <article className="story-card" key={story.id}>
            <a href="#field-notes" aria-label={`Read ${story.title}`}>
              <div className="story-card__image-wrap">
                <img className="story-card__image" src={story.image} alt="" loading="lazy" />
                <span className={`story-card__type story-card__type--${story.color}`}>{story.tag}</span>
              </div>
              <div className="story-card__body">
                <h3 className="story-card__title">{story.title}</h3>
                <p className="story-card__excerpt">{story.excerpt}</p>
                <div className="story-card__meta">
                  <span>{story.author} · {story.date}</span>
                  <span className="story-card__read">{story.readTime}</span>
                </div>
              </div>
            </a>
          </article>
        ))}
      </div>
    </section>
  )
}

export default CardGrid
