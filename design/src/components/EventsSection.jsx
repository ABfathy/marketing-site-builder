import { themeData } from '../data/themeData'

const EventsSection = () => {
  return (
    <section className="events-section" id="events" aria-labelledby="events-title">
      <div className="section-topline">
        <div>
          <span className="eyebrow">Offline, on purpose</span>
          <h2 className="section-heading" id="events-title">Make a date.</h2>
        </div>
        <a className="section-arrow" href="#subscribe">View all gatherings ↗</a>
      </div>
      <div className="event-grid">
        {themeData.events.map((event) => (
          <a className="event-card" href="#subscribe" key={event.id}>
            <div className="event-card__date"><span className="event-card__day">{event.day}</span><span className="event-card__month">{event.month} / 2026</span></div>
            <span className="event-card__type">{event.type}</span>
            <h3>{event.title}</h3>
            <div className="event-card__footer"><span>{event.location} · {event.time}</span><span>{event.seats} →</span></div>
          </a>
        ))}
      </div>
    </section>
  )
}

export default EventsSection
