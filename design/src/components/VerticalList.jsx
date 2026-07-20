import { themeData } from '../data/themeData'

const VerticalList = () => {
  return (
    <section className="brief-section" id="signals" aria-labelledby="brief-title">
      <div className="brief-layout">
        <div className="brief-intro">
          <span className="eyebrow">The weekly signal</span>
          <h2 className="section-heading" id="brief-title">What’s gathering energy.</h2>
          <p>A quick read on the ideas moving from the margins into the middle. The meter shows editorial momentum this week.</p>
        </div>
        <div className="brief-items">
          {themeData.brief.map((item) => (
            <a className="brief-item" key={item.num} href="#field-notes">
              <span className="brief-item__num">{item.num}</span>
              <div>
                <span className="brief-item__title">{item.title}</span>
                <div className="signal-meter" aria-label={`${item.signal}% signal`}><span className="signal-meter__fill" style={{ width: `${item.signal}%` }} /></div>
              </div>
              <span className="brief-item__category">{item.category}</span>
              <span className="brief-item__date">{item.date}</span>
            </a>
          ))}
        </div>
      </div>
    </section>
  )
}

export default VerticalList
