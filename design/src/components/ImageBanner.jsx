const ImageBanner = () => {
  return (
    <section className="image-banner" aria-labelledby="banner-title">
      <img className="image-banner__image" src="https://images.unsplash.com/photo-1497366811353-6870744d04b2?w=1800&h=700&fit=crop&auto=format" alt="" loading="lazy" />
      <div className="image-banner__pattern" aria-hidden="true" />
      <div className="image-banner__content">
        <span className="eyebrow">Signal special / 2026</span>
        <h2 id="banner-title">A better future is already under construction.</h2>
        <p>Meet the people making small, visible changes that add up to a different way of living together.</p>
        <a className="pill-link" href="#field-notes">Open the special report <span aria-hidden="true">↗</span></a>
      </div>
      <div className="banner-badge" aria-hidden="true">Read<br />slowly<br />↘</div>
    </section>
  )
}

export default ImageBanner
