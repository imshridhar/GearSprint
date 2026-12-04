import type { ReactNode } from "react";
import { eventsFaqs } from "./site-data";

export function SectionHeading({
  kicker,
  title,
  description,
  centered = false,
}: {
  kicker: string;
  title: ReactNode;
  description?: string;
  centered?: boolean;
}) {
  return (
    <div className={`section-heading${centered ? " centered" : ""}`}>
      <p className="section-heading-kicker">{kicker}</p>
      <h2 className="section-heading-title">{title}</h2>
      {description ? <p className="section-heading-copy">{description}</p> : null}
    </div>
  );
}

export function FaqSection({
  items = eventsFaqs,
}: {
  items?: readonly { question: string; answer: string }[];
}) {
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqSchema).replace(/</g, "\\u003c"),
        }}
      />
      <div className="faq-list">
        {items.map((item, index) => (
          <details
            className="faq-item reveal"
            key={item.question}
            data-cursor-hit
            name="events-events-faq"
          >
            <summary className="faq-question">
              <span className="faq-num" aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
 </span>
              <span className="faq-qtext">{item.question}</span>
              <span className="faq-icon" aria-hidden="true">
                <span className="faq-icon-bar" />
                <span className="faq-icon-bar faq-icon-bar-vertical" />
 </span>
            </summary>
            <div className="faq-answer-wrap">
              <p className="faq-answer">{item.answer}</p>
            </div>
          </details>
        ))}
      </div>
    </>
  );
}
