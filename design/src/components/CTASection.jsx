import { useState } from 'react'

const CTASection = () => {
  const [submitted, setSubmitted] = useState(false)

  const handleSubmit = (event) => {
    event.preventDefault()
    setSubmitted(true)
  }

  return (
    <section className="cta-section" id="subscribe" aria-labelledby="subscribe-title">
      <div className="cta-inner">
        <span className="eyebrow">One good email / every Thursday</span>
        <h2 id="subscribe-title">Keep the signal close.</h2>
        <p>A compact briefing of the week’s best ideas, plus one question worth carrying into the weekend. No noise, no inbox theater.</p>
        <form className="signup-form" onSubmit={handleSubmit}>
          <input aria-label="Email address" type="email" placeholder="your@email.com" required />
          <button type="submit">Join Signal ↗</button>
        </form>
        {submitted && <p className="signup-success" role="status">You’re on the list. See you Thursday.</p>}
      </div>
    </section>
  )
}

export default CTASection
