import Nav from '../components/Nav'
import Highlights from '../components/Highlights'
import CardGrid from '../components/CardGrid'
import VerticalList from '../components/VerticalList'
import MagazineListing from '../components/MagazineListing'
import ImageBanner from '../components/ImageBanner'
import EventsSection from '../components/EventsSection'
import PeopleCards from '../components/PeopleCards'
import FAQSection from '../components/FAQSection'
import CTASection from '../components/CTASection'
import Footer from '../components/Footer'

const SignalTheme = () => {
  return (
    <div className="signal-theme">
      <Nav />
      <main>
        <div className="content-frame">
          <Highlights />
          <CardGrid />
          <VerticalList />
          <MagazineListing />
        </div>
        <ImageBanner />
        <div className="content-frame">
          <EventsSection />
        </div>
        <PeopleCards />
        <div className="content-frame">
          <FAQSection />
        </div>
        <CTASection />
      </main>
      <Footer />
    </div>
  )
}

export default SignalTheme
