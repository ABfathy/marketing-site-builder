import Image from "next/image";
import type { PeopleFeedSection } from "@/lib/cms/types";
import { EmptyState, SectionHeading, initials } from "../shared";
import type { BlockRenderProps } from "../types";

export function PeopleFeedRenderer({ section, context }: { section: PeopleFeedSection; context: BlockRenderProps["context"] }) {
  const designContext = { design: context.designKey, theme: context.theme };
  const people = section.people.slice(0, section.limit ?? section.people.length);
  return (
    <section id={section.anchorId ?? undefined} className={`block-people-feed content-section people-section people-section-${context.designKey}`}>
      <div className="people-section-inner">
        <SectionHeading eyebrow={section.eyebrow} heading={section.heading} description={section.description} link={section.seeAllLink} context={designContext} />
        {!people.length ? <EmptyState label="No contributors are available yet." /> : null}
        <div className={`people-grid people-grid-${section.layout ?? "cards"}`}>
          {people.map((person) => (
            <article className="person-card" key={person.name}>
              <div className="person-avatar-wrap">
                {person.avatar?.url ? <Image src={person.avatar.url} alt={person.avatar.alternativeText ?? person.name} fill sizes="96px" className="person-avatar" unoptimized={process.env.NODE_ENV !== "production"} /> : <span className="person-avatar-fallback">{initials(person.name)}</span>}
              </div>
              <h3>{person.name}</h3>
              <span className="person-role">{person.role ?? person.focus}</span>
              {person.bio ? <p className="person-bio">{person.bio}</p> : null}
              {section.showCoverage && person.coverage != null ? <div className="coverage"><span>{person.focus ?? "Coverage"}</span><span className="coverage-meter"><span style={{ width: `${person.coverage}%` }} /></span><strong>{person.coverage}%</strong></div> : null}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function PeopleFeedBlock(props: BlockRenderProps) {
  if (props.section.__component !== "blocks.people-feed") return null;
  return <PeopleFeedRenderer section={props.section} context={props.context} />;
}
