// The ideas behind Collabrr, one short page each under /thinking. Each page
// is a summary in plain words; the full essay (where there is one) is linked.

export type Thinking = {
  slug: string;
  title: string;
  /** One line for the nav and the index. */
  line: string;
  /** A short lede under the title. */
  dek: string;
  sections: { h: string; p: string[] }[];
  essay?: string;
};

export const MEDIUM = "https://medium.com/@blue___gene";

export const THINKING: Thinking[] = [
  {
    slug: "thinking-in-overlap",
    title: "Thinking in overlap",
    line: "Views that shape each other, not just sit side by side.",
    dek: "Most tools put ideas next to each other. The useful thinking happens where they overlap.",
    sections: [
      {
        h: "Side by side is not together",
        p: [
          "A brainstorm collects views: sticky notes in a grid, comments in a thread, slides in a deck. Each one stays as its author made it. People react to the surface of each other's ideas and move on.",
          "Real collective thinking is different. One person's frame changes how another sees the problem, and the idea that comes out is one nobody brought in alone.",
        ],
      },
      {
        h: "Soft views overlap deeply",
        p: [
          "Views can only overlap while they are still forming. Once someone has defended a position in a room, it goes solid. Collabrr keeps thinking soft for longer: each contribution is a small card, linked to the ones it answers, open for anyone to build on.",
          "Over days, the cards from product, design, engineering and the business start to share a core. That core is where the direction comes from.",
        ],
      },
      {
        h: "AI in the overlap",
        p: [
          "AI is useful exactly where views meet. In Collabrr it reads the whole space, summarises where the thinking stands, points to the angle nobody has taken, and shows which cards shaped the outcome. It maps the overlap. People still decide.",
        ],
      },
    ],
  },
  {
    slug: "ideas-up-commitment-down",
    title: "Ideas up, commitment down",
    line: "Owned at the top, aimed by everyone.",
    dek: "Good organisations let ideas rise from anywhere and commitment flow down from the people accountable for it.",
    sections: [
      {
        h: "Two flows, often confused",
        p: [
          "Ideas should come from wherever the knowledge is: the engineer who has seen the failure, the designer who watched the user hesitate. Commitment should come from the person who owns the outcome.",
          "Most teams merge the two. The senior person's view sets the direction, and everyone else fills gaps in that view.",
        ],
      },
      {
        h: "Same owner, better aim",
        p: [
          "Collabrr doesn't flatten the hierarchy. The decision is still owned at the top. What changes is the aim: the call is made with every angle on the table, weighed by merit rather than rank.",
          "A direction aimed by everyone is more precise and less likely to be reversed a month later.",
        ],
      },
      {
        h: "Contribution you can see",
        p: [
          "Because every idea is a card, you can see where the thinking came from. The final decision shows which contributions shaped it, so credit follows the idea, not the title.",
        ],
      },
    ],
  },
  {
    slug: "humans-at-both-ends",
    title: "Humans at both ends",
    line: "People frame the question and make the call. AI works in between.",
    dek: "AI is strongest in the middle of thinking. The start and the end belong to people.",
    sections: [
      {
        h: "The start is human",
        p: [
          "Choosing which question matters, and how to frame it, takes judgment about context, stakes and people. A team opens a space with its own question, in its own words.",
        ],
      },
      {
        h: "The middle is shared",
        p: [
          "In between, AI earns its place: it suggests the next card, answers questions about the space or the web, and maps where people agree and where they split. It does the reading so people can do the thinking.",
        ],
      },
      {
        h: "The end is human",
        p: [
          "The decision is made by people, by vote, with dissent named. AI drafts the convergence card but never decides. A person turns a reply into a card; a person posts it.",
        ],
      },
    ],
    essay: "https://medium.com/@blue___gene/humans-at-both-ends-ebdac1d50dae",
  },
  {
    slug: "thinking-at-the-point-of-action",
    title: "Thinking at the point of action",
    line: "AI at the exact card, at the exact moment.",
    dek: "AI helps a team think when it acts at the exact grain of the thought: this card, this claim, this open question.",
    sections: [
      {
        h: "The grain matters",
        p: [
          "A chat box beside your work knows little about what you're looking at. In Collabrr, AI lives on the card you're reading, in the summary you're skimming and beside the point being argued.",
        ],
      },
      {
        h: "Start small, widen on request",
        p: [
          "Every answer starts from the card in front of you and widens only when you ask: the space, every space your team can see, then the web.",
        ],
      },
      {
        h: "Chat is scratch, a card is a commitment",
        p: [
          "The more judgment a change contains, the smaller its unit should be. You can talk to the AI freely, but only a person turns that talk into a card the team will see.",
        ],
      },
    ],
    essay: "https://medium.com/@blue___gene/thinking-at-the-point-of-action-with-ai-1d3c5d6c4d39",
  },
  {
    slug: "the-async-meeting",
    title: "The async meeting",
    line: "Complex thinking is slow. Give it time.",
    dek: "A meeting checks in on thinking once, and usually too early. The rare new insight arrives later, on its own clock.",
    sections: [
      {
        h: "Thinking runs on its own clock",
        p: [
          "Complex thinking is slow and asynchronous. We attack an idea from every angle, compare it against others, and refine it in our own heads first. The new frame that changes everything tends to arrive on a walk two days later, not in minute twenty of a call.",
        ],
      },
      {
        h: "Why rooms go solid",
        p: [
          "In a meeting, people arrive with formed views and engage at the surface. Change is limited to small adjustments and filling gaps in the dominant narrative. What drives convergence is hierarchy, not the merit of ideas.",
        ],
      },
      {
        h: "A meeting that lasts the week",
        p: [
          "Collabrr is a meeting that stays open while the thinking happens. Each person adds an angle when they have it, as a linked card. The conversation itself becomes the documentation, and the decision keeps its why.",
        ],
      },
    ],
  },
];

export const thinkingBySlug = (slug: string) => THINKING.find((t) => t.slug === slug);
