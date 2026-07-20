import { themeData } from '../data/themeData'

const PeopleCards = () => {
  return (
    <section className="people-section" id="people" aria-labelledby="people-title">
      <div className="content-frame">
        <div className="section-topline">
          <div>
            <span className="eyebrow">The people behind the signal</span>
            <h2 className="section-heading" id="people-title">Follow a point of view.</h2>
          </div>
          <p className="section-topline__note">Meet the editors, researchers, and visual thinkers shaping the conversation.</p>
        </div>
        <div className="people-grid">
          {themeData.people.map((person) => (
            <a className="person-card" href="#stories" key={person.id}>
              <div className="person-card__top">
                <div className="person-card__portrait"><img src={person.image} alt={person.name} loading="lazy" /></div>
                <div><div className="person-card__name">{person.name}</div><div className="person-card__role">{person.role}</div></div>
              </div>
              <p>{person.bio}</p>
              <div className="person-card__stats"><span>{person.focus}</span><div className="person-card__meter"><span style={{ width: `${person.coverage}%` }} /></div><strong>{person.coverage}%</strong></div>
            </a>
          ))}
        </div>
      </div>
    </section>
  )
}

export default PeopleCards
