import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { Points, type LegalSection } from "@/components/legal/LegalPage";
import { LEGAL, legalValue } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Privacy Policy · Collabrr",
  description: "What Collabrr collects, why, who it is shared with, and your choices.",
  alternates: { canonical: "https://collabrr.io/privacy-policy" },
};

const entity = legalValue(LEGAL.entity, "Company legal name");
const email = legalValue(LEGAL.contactEmail, "contact email");

const sections: LegalSection[] = [
  {
    id: "scope",
    title: "Who we are and what this covers",
    body: (
      <>
        <p>
          {entity} (&ldquo;Collabrr&rdquo;, &ldquo;we&rdquo;) runs Collabrr. This policy explains what personal information we collect when you use the Collabrr website, apps and services, how we use it, and the choices you have.
        </p>
        <p>
          Workspaces are often set up by an organization for its team. In that case the organization decides who can join and what happens to the workspace&rsquo;s content. We process that content to provide the Service to the organization.
        </p>
      </>
    ),
  },
  {
    id: "collect",
    title: "What we collect",
    body: (
      <Points>
        <li><strong>Account details.</strong> Your name, username, email address and profile photo. If you sign in with a password, we store a one-way hash of it, never the password itself. If you sign in with Google, we receive your basic Google profile: name, email and photo.</li>
        <li><strong>Workspace content.</strong> The cards, comments, spaces, files, images, links and direct messages you and your team create, plus your conversations with Collabrr&rsquo;s AI features.</li>
        <li><strong>Activity in the product.</strong> Likes, saves, reposts, mentions, follows, notifications, read status, and AI usage counts for your workspace.</li>
        <li><strong>Technical data.</strong> IP address, browser and device type, and server logs of requests and errors. We use these to keep the Service running and secure.</li>
        <li><strong>Messages to us.</strong> What you send when you contact us.</li>
      </Points>
    ),
  },
  {
    id: "use",
    title: "How we use it",
    body: (
      <>
        <Points>
          <li>To provide the Service: sign you in, show your workspaces, deliver notifications and messages, and run AI features when you use them.</li>
          <li>To keep it secure: prevent abuse, enforce workspace permissions and locked spaces, and investigate problems.</li>
          <li>To send service email, such as email verification, invitations and notifications you have asked for.</li>
          <li>To understand and improve how Collabrr works, using aggregated or de-identified information where possible.</li>
          <li>To meet legal obligations.</li>
        </Points>
        <p>
          Where the law asks for a legal basis, we rely on performing our contract with you or your organization, our legitimate interest in running a secure and useful service, your consent where we ask for it, and legal obligations.
        </p>
      </>
    ),
  },
  {
    id: "ai",
    title: "AI features",
    body: (
      <>
        <p>
          When you use an AI feature, such as a card&rsquo;s AI thread, a space summary or card suggestions, we send the content needed for that request to our AI provider, Google&rsquo;s Gemini API, to produce the response. That content can include the card, related cards in the space, and your prompt.
        </p>
        <Points>
          <li>The AI only sees content from spaces you have access to.</li>
          <li>We do not use your content to train our own models.</li>
          <li>We keep AI results, like summaries and suggestions, so the product can show them again without regenerating them.</li>
        </Points>
      </>
    ),
  },
  {
    id: "visibility",
    title: "Who can see your content",
    body: (
      <Points>
        <li>Cards and comments are visible to the members allowed by the space and card settings: the whole workspace, a team, or only the members of a locked space.</li>
        <li>Direct messages are visible to the people in the conversation.</li>
        <li>Your profile, cards and activity are shown to members of workspaces you belong to, within those same permissions.</li>
        <li>Workspace owners and admins manage membership and access for their workspace.</li>
      </Points>
    ),
  },
  {
    id: "sharing",
    title: "Service providers",
    body: (
      <>
        <p>We don&rsquo;t sell your personal information, and we don&rsquo;t share it for advertising. We share it only with providers that help us run Collabrr, under contracts that limit their use of it:</p>
        <Points>
          <li><strong>Amazon Web Services:</strong> hosting, database and file storage.</li>
          <li><strong>Google:</strong> sign-in with Google, and the Gemini API for AI features.</li>
          <li><strong>Resend:</strong> delivery of service email.</li>
        </Points>
        <p>
          We may also disclose information if the law requires it, to protect the rights and safety of our users or the public, or as part of a merger or acquisition. In that case, this policy continues to apply to the information transferred.
        </p>
      </>
    ),
  },
  {
    id: "retention",
    title: "How long we keep it",
    body: (
      <p>
        We keep your information for as long as your account or workspace is active, and as needed to provide the Service. When content is deleted, or an account is closed, we delete the related information within a reasonable period. We may keep limited records longer where the law requires it, to resolve disputes, or in backups that are overwritten on a schedule.
      </p>
    ),
  },
  {
    id: "security",
    title: "Security",
    body: (
      <p>
        We protect your information with measures that include encrypted connections (HTTPS), hashed passwords, access controls on workspaces and spaces, and restricted access to production systems. No service is perfectly secure. If we learn of a breach that affects your information, we will notify you as the law requires.
      </p>
    ),
  },
  {
    id: "transfers",
    title: "International transfers",
    body: (
      <p>
        Our providers may process information in countries other than yours. Where we transfer personal information across borders, we use safeguards required by applicable law.
      </p>
    ),
  },
  {
    id: "rights",
    title: "Your choices and rights",
    body: (
      <>
        <p>
          You can update your profile in the product. Depending on where you live, you may also have the right to access, correct, delete or export your personal information, and to object to or restrict certain processing.
        </p>
        <p>
          To make a request, email {email}. If your workspace is managed by an organization, we may refer requests about workspace content to that organization. You may also complain to your local data protection authority.
        </p>
      </>
    ),
  },
  {
    id: "storage",
    title: "Cookies and browser storage",
    body: (
      <p>
        Collabrr uses your browser&rsquo;s storage to keep you signed in and to remember preferences, such as your active workspace and the last space you visited. We do not use advertising cookies or third-party ad trackers.
      </p>
    ),
  },
  {
    id: "children",
    title: "Children",
    body: <p>Collabrr is a tool for professional teams and is not directed at children. We do not knowingly collect information from anyone under 18.</p>,
  },
  {
    id: "changes",
    title: "Changes to this policy",
    body: (
      <p>
        We will update this policy as Collabrr changes. If a change is material, we will tell you in the product or by email before it takes effect. The date at the top shows when the policy last changed.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    body: (
      <p>
        Questions or requests about privacy: {email}. See also our <Link href="/terms" className="underline underline-offset-2">Terms of Service</Link>.
      </p>
    ),
  },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      kind="privacy"
      title="Privacy Policy"
      intro={
        <p>
          Teams use Collabrr to think through real work, so what you put here is often sensitive. In short: we collect what we need to run the product, we don&rsquo;t sell it or use it for ads, and we don&rsquo;t train our own models on it.
        </p>
      }
      sections={sections}
    />
  );
}
