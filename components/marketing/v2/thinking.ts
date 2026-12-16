// The ideas behind Collabrr, each published in full under /thinking. The
// essay text and figures come from the founder's Medium, converted once into
// the JSON files in ./essays (figures live in /public/thinking/<slug>/).

import overlap from "./essays/thinking-in-overlap.json";
import ideasUp from "./essays/ideas-up-commitment-down.json";
import asyncMeeting from "./essays/the-async-meeting.json";
import pointOfAction from "./essays/thinking-at-the-point-of-action.json";
import humans from "./essays/humans-at-both-ends.json";

export type EssayBlock =
  | { t: "h2" | "h3" | "p" | "quote"; html: string }
  | { t: "ul" | "ol"; items: string[] }
  | { t: "pre"; text: string }
  | { t: "hr" }
  | { t: "img"; src: string; w: number; h: number; alt: string; caption?: string };

export type Essay = {
  slug: string;
  /** The title as published. */
  title: string;
  subtitle: string | null;
  date: string;
  minutes: number;
  /** The original on Medium. */
  url: string;
  blocks: EssayBlock[];
};

export type Thinking = {
  slug: string;
  /** Short name for the nav, cards and index. */
  title: string;
  /** One line for the nav and the landing cards. */
  line: string;
  essay: Essay;
};

export const MEDIUM = "https://medium.com/@blue___gene";

const e = (j: unknown) => j as Essay;

export const THINKING: Thinking[] = [
  { slug: "thinking-in-overlap", title: "Thinking in overlap", line: "Views that shape each other, not just sit side by side.", essay: e(overlap) },
  { slug: "ideas-up-commitment-down", title: "Ideas up, commitment down", line: "Owned at the top, aimed by everyone.", essay: e(ideasUp) },
  { slug: "the-async-meeting", title: "The meeting below the surface", line: "The async meeting: views stay soft long enough to overlap.", essay: e(asyncMeeting) },
  { slug: "thinking-at-the-point-of-action", title: "Thinking at the point of action", line: "AI on the card you're reading, not in a separate chat.", essay: e(pointOfAction) },
  { slug: "humans-at-both-ends", title: "Humans at both ends", line: "People frame the question and make the call. AI works in between.", essay: e(humans) },
];

export const thinkingBySlug = (slug: string) => THINKING.find((t) => t.slug === slug);

/** "2026-12-15" → "Dec 15, 2026" */
export const essayDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
