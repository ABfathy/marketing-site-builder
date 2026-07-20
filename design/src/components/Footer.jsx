const Footer = () => {
  return (
    <footer className="signal-footer">
      <div className="content-frame">
        <div className="footer-grid">
          <div>
            <div className="footer-brand">Signal<span style={{ color: 'var(--signal-coral)' }}>.</span></div>
            <p className="footer-description">An independent publication for people making sense of what comes next.</p>
          </div>
          <div className="footer-col"><strong>Explore</strong><a href="#stories">Stories</a><a href="#signals">The weekly signal</a><a href="#field-notes">Field notes</a></div>
          <div className="footer-col"><strong>Connect</strong><a href="#subscribe">Newsletter</a><a href="#events">Gatherings</a><a href="#people">Our people</a></div>
          <div className="footer-col"><strong>Elsewhere</strong><a href="#subscribe">Instagram ↗</a><a href="#subscribe">LinkedIn ↗</a><a href="#subscribe">Are.na ↗</a></div>
        </div>
        <div className="footer-bottom"><span>© 2026 Signal Journal</span><span>Made for the useful optimists.</span></div>
      </div>
    </footer>
  )
}

export default Footer
