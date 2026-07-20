import { themeData } from '../data/themeData'

const MagazineListing = () => {
  const { featured, stack } = themeData.inDepth

  return (
    <section className="depth-section" id="field-notes" aria-labelledby="depth-title">
      <div className="section-topline">
        <div>
          <span className="eyebrow">Take your time</span>
          <h2 className="section-heading" id="depth-title">Field notes</h2>
        </div>
        <a className="section-arrow" href="#subscribe">Explore the archive ↗</a>
      </div>
      <div className="depth-grid">
        <a className="depth-feature" href="#subscribe">
          <img className="depth-feature__image" src={featured.image} alt="" loading="lazy" />
          <div className="depth-feature__content">
            <span className="depth-feature__tag">{featured.tag}</span>
            <h3>{featured.title}</h3>
            <p>{featured.excerpt}</p>
            <span className="depth-feature__meta">{featured.author} · {featured.readTime}</span>
          </div>
        </a>
        <div className="depth-stack">
          {stack.map((item) => (
            <a className="depth-item" href="#subscribe" key={item.id}>
              <div className="depth-item__image"><img src={item.image} alt="" loading="lazy" /></div>
              <div className="depth-item__copy">
                <span className="depth-item__tag">{item.tag}</span>
                <h4>{item.title}</h4>
                <span className="depth-item__date">{item.date} / Signal archive</span>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  )
}

export default MagazineListing
