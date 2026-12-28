"use client";
import { useRef, useState } from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
import { weekend, questions } from "@/src/data/weekend";
import { Watermark } from "./effects";

export function Timeline() {
  const track = useRef<HTMLDivElement>(null),
    reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: track,
    offset: ["start 75%", "end 75%"],
  });
  const fill = useTransform(scrollYProgress, [0, 1], [0, 1]);
  return (
    <section
      id="weekend"
      tabIndex={-1}
      className="ruled"
      aria-labelledby="weekend-title"
    >
      <Watermark text="YOUTH DIPLOMACY" />
      <div className="wrap weekendWrap">
        <div className="weekendTitle">
          <div className="micro">[ THE WEEKEND // IST ]</div>
          <h2 id="weekend-title" data-reveal="">
            48 Hours <em>at TNTS</em>
          </h2>
          <figure>
            <img
              width="1240"
              height="698"
              loading="lazy"
              decoding="async"
              alt="A delegate addresses the room during a TNTS committee session"
              src="/images/gallery/committee-floor.webp"
            />
            <figcaption>TNTS MUN &nbsp; / &nbsp; CHAPTER I</figcaption>
          </figure>
        </div>
        <div className="spine" ref={track}>
          <motion.span
            aria-hidden="true"
            className="litTrack"
            style={{ scaleY: reduced ? 1 : fill }}
          />
          {weekend.map(({ day, title, moments }) => (
            <div className="day" key={day}>
              <h3>
                <span>Day {day}</span> {title}
              </h3>
              <ol>
                {moments.map(([time, heading, copy]) => (
                  <li key={time}>
                    <motion.span
                      className="pin"
                      aria-hidden="true"
                      initial={false}
                      whileInView="hot"
                      viewport={{ margin: "0px 0px -25% 0px" }}
                      variants={{
                        hot: {
                          scale: reduced ? 1 : 1.2,
                          backgroundColor: "var(--signal)",
                          borderColor: "var(--signal)",
                          boxShadow: "0 0 0 5px #ec133522,0 0 16px #ec13356b",
                        },
                      }}
                      transition={{
                        type: "spring",
                        duration: reduced ? 0 : 0.35,
                      }}
                    />
                    <div className="stamp">{time}</div>
                    <h4>{heading}</h4>
                    <p>{copy}</p>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FAQ() {
  const [open, select] = useState<number | null>(null);
  return (
    <section
      className="wrap questions"
      id="faq"
      aria-labelledby="faq-title"
      tabIndex={-1}
    >
      <div className="micro">[ FREQUENTLY ASKED // NO FLUFF ]</div>
      <h2 id="faq-title" data-reveal="">
        FAQs<em>.</em>
      </h2>
      {questions.map(([question, answer], i) => {
        const expanded = open === i;
        return (
          <div className="answerRow" key={question}>
            <h3>
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={"answer-" + i}
                onClick={() => select(expanded ? null : i)}
              >
                <span className="questionNo" aria-hidden="true">
                  0{i + 1}
                </span>
                <span>{question}</span>
                <span className="cross" aria-hidden="true">
                  +
                </span>
              </button>
            </h3>
            <div
              id={"answer-" + i}
              className="answer"
              aria-hidden={!expanded}
              inert={!expanded}
            >
              <div>
                <p>
                  {answer}
                  {i === questions.length - 1 && (
                    <>
                      {" "}
                      <a href="/secretariat-apply">Check Secretariat applications</a>.
                    </>
                  )}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
