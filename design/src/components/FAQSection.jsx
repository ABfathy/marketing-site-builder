import { useState } from 'react'
import { themeData } from '../data/themeData'

const FAQSection = () => {
  const [openId, setOpenId] = useState(null)

  return (
    <section className="faq-section" id="faq" aria-labelledby="faq-title">
      <div className="faq-layout">
        <div className="faq-intro">
          <span className="eyebrow">Good questions welcome</span>
          <h2 className="section-heading" id="faq-title">Before you dive in.</h2>
          <p>A few useful details about the publication, the archive, and what comes with a Signal subscription.</p>
        </div>
        <div>
          {themeData.faqs.map((faq) => {
            const isOpen = openId === faq.id
            return (
              <div className={`faq-item ${isOpen ? 'is-open' : ''}`} key={faq.id}>
                <button className="faq-question" type="button" onClick={() => setOpenId(isOpen ? null : faq.id)} aria-expanded={isOpen}>
                  <span>{faq.q}</span><span aria-hidden="true">+</span>
                </button>
                <div className="faq-answer" style={{ maxHeight: isOpen ? 180 : 0 }}><p>{faq.a}</p></div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export default FAQSection
