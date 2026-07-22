import type { CmsEvent, EventFeedSection } from "@/lib/cms/types";
import { EmptyState, SectionHeading, sharedStyles } from "../shared";
import type { BlockRenderProps } from "../types";
import styles from "./event-feed.module.css";

function eventDate(event: CmsEvent) {
  if (!event.startAt) return { day: "—", month: "" };
  const date = new Date(event.startAt);
  return { day: date.toLocaleDateString("en", { day: "2-digit" }), month: date.toLocaleDateString("en", { month: "short" }) };
}

function eventAction(event: CmsEvent, design: BlockRenderProps["context"]["designKey"]) {
  if (design !== "signal") {
    return event.registrationStatus === "sold-out" ? "Sold out" : event.registrationStatus === "closed" ? "Closed" : "Register →";
  }
  if (event.seatsRemaining != null) return `${event.seatsRemaining} seats left`;
  if (event.eventType === "Gathering") return "Join the table";
  return "Tickets open";
}

function registrationHref(value?: string | null) {
  if (!value) return null;
  const href = value.trim();
  if (href.startsWith("/") || href.startsWith("#") || /^https?:\/\//i.test(href)) return href;
  return null;
}

function EventAction({ event, design }: { event: CmsEvent; design: BlockRenderProps["context"]["designKey"] }) {
  const label = eventAction(event, design);
  const href = (event.registrationStatus ?? "open") === "open" ? registrationHref(event.registrationUrl) : null;
  if (!href) return <span>{label}</span>;
  return <a href={href}>{label}</a>;
}

export function EventFeedRenderer({ section, context }: { section: EventFeedSection; context: BlockRenderProps["context"] }) {
  const designContext = { design: context.designKey, theme: context.theme };
  const events = section.events.slice(0, section.limit ?? section.events.length);
  return (
    <section id={section.anchorId ?? undefined} className={`block-event-feed event-section event-section-${section.layout ?? "list"} event-section-${context.designKey} ${sharedStyles.contentSection} ${sharedStyles.pageWidth} ${styles.root} ${styles[context.designKey]}`}>
      <SectionHeading eyebrow={section.eyebrow} heading={section.heading} description={section.description} link={section.seeAllLink} context={designContext} />
      {!events.length ? <EmptyState label="No upcoming events are available yet." /> : null}
      <div className={`${styles.list} event-list event-list-${section.layout ?? "list"}`}>
        {events.map((event) => {
          const date = eventDate(event);
          return (
            <article className={`${styles.row} event-row`} key={event.documentId ?? event.slug ?? event.title}>
              <div className={`${styles.date} event-date`}><strong>{date.day}</strong><span>{date.month}</span></div>
              <div className={`${styles.divider} event-divider`} aria-hidden="true" />
              <div className={`${styles.details} event-details`}><p className={`${styles.type} event-type`}>{event.eventType ?? "Event"}</p><h3>{event.title}</h3><p>{event.location ?? event.description}</p></div>
              <div className={`${styles.time} event-time`}>{event.timeLabel ?? "Details soon"}</div>
              <span className={`${styles.register} event-register event-status-${event.registrationStatus ?? "open"}`}><EventAction event={event} design={context.designKey} /></span>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function EventFeedBlock(props: BlockRenderProps) {
  if (props.section.__component !== "blocks.event-feed") return null;
  return <EventFeedRenderer section={props.section} context={props.context} />;
}
