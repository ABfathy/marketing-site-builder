import { useEffect, useState } from 'react'
import { themeData } from '../data/themeData'

const Highlights = () => {
  const [activeSlide, setActiveSlide] = useState(0)
  const slide = themeData.highlights[activeSlide]

  useEffect(() => {
    const interval = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % themeData.highlights.length)
    }, 6800)
    return () => window.clearInterval(interval)
  }, [])

  return (
    <section className="signal-hero" id="top" aria-labelledby="hero-title">
      <div className="signal-hero__copy">
        <span className="signal-hero__kicker">{themeData.eyebrow}</span>
        <h1 id="hero-title" className="display">Find the <em>signal</em> in the noise.</h1>
        <p className="signal-hero__description">Stories, people, and practical ideas for anyone building a more livable future. A weekly read for curious citizens and useful optimists.</p>
        <div className="signal-hero__actions">
          <a className="signal-hero__primary pill-link" href="#stories">Explore the latest <span aria-hidden="true">↘</span></a>
          <a className="signal-hero__secondary pill-link" href="#field-notes">See the field guide <span aria-hidden="true">↗</span></a>
        </div>
      </div>

      <div className="signal-hero__aside">
        <div className="hero-orbit">
          {themeData.highlights.map((item, index) => (
            <img
              key={item.id}
              className="hero-orbit__image"
              src={item.image}
              alt={item.title}
              style={{ opacity: index === activeSlide ? 1 : 0, transition: 'opacity .7s ease' }}
            />
          ))}
          <span className="hero-orbit__label">Now reading / {slide.tag}</span>
          <div className="hero-orbit__metric">
            <strong>{slide.metric}</strong>
            <span>{slide.metricLabel}</span>
          </div>
          <p className="hero-orbit__caption">{slide.title}</p>
        </div>
        <div className="hero-controls" aria-label="Featured story controls">
          <span className="hero-controls__count">0{activeSlide + 1} / 0{themeData.highlights.length}</span>
          <div className="hero-controls__dots">
            {themeData.highlights.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className={`hero-controls__dot ${index === activeSlide ? 'is-active' : ''}`}
                onClick={() => setActiveSlide(index)}
                aria-label={`Show featured story ${index + 1}`}
              />
            ))}
          </div>
          <div className="hero-controls__arrows">
            <button className="round-control" type="button" onClick={() => setActiveSlide((activeSlide - 1 + themeData.highlights.length) % themeData.highlights.length)} aria-label="Previous featured story">←</button>
            <button className="round-control" type="button" onClick={() => setActiveSlide((activeSlide + 1) % themeData.highlights.length)} aria-label="Next featured story">→</button>
          </div>
        </div>
      </div>
    </section>
  )
}

export default Highlights
