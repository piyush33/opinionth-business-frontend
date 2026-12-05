import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { Points, type LegalSection } from "@/components/legal/LegalPage";
import { LEGAL, legalValue } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Terms of Service · Collabrr",
  description: "The terms that govern your use of Collabrr.",
  alternates: { canonical: "https://collabrr.io/terms" },
};

const entity = legalValue(LEGAL.entity, "Company legal name");
const email = legalValue(LEGAL.contactEmail, "contact email");
const law = legalValue(LEGAL.governingLaw, "governing law");
const venue = legalValue(LEGAL.venue, "courts");

const sections: LegalSection[] = [
  {
    id: "agreement",
    title: "The agreement",
    body: (
      <>
        <p>
          These Terms of Service (the &ldquo;Terms&rdquo;) are an agreement between you and {entity} (&ldquo;Collabrr&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;). They govern your use of the Collabrr website, apps and services (the &ldquo;Service&rdquo;).
        </p>
        <p>
          By creating an account or using the Service you accept these Terms. If you use Collabrr on behalf of an organization, you confirm that you have authority to accept them for that organization, and &ldquo;you&rdquo; includes it.
        </p>
      </>
    ),
  },
  {
    id: "eligibility",
    title: "Who can use Collabrr",
    body: (
      <p>
        Collabrr is a professional tool for teams. You must be at least 18 years old, or the age of majority where you live, and able to enter a binding contract. You may not use the Service if the law prohibits you from doing so.
      </p>
    ),
  },
  {
    id: "accounts",
    title: "Accounts and workspaces",
    body: (
      <>
        <p>Work in Collabrr happens in workspaces. Each workspace has owners and admins who manage it.</p>
        <Points>
          <li>You are responsible for keeping your sign-in details secure and for activity under your account. Tell us promptly if you believe your account has been compromised.</li>
          <li>Give accurate information when you sign up, and keep it up to date.</li>
          <li>Workspace owners and admins decide who joins, what role each member has, and which spaces are open or locked. They can remove members and change access at any time.</li>
          <li>If your workspace was set up by an organization, that organization may control the workspace and its content, including after you leave.</li>
        </Points>
      </>
    ),
  },
  {
    id: "content",
    title: "Your content",
    body: (
      <>
        <p>
          &ldquo;Content&rdquo; means anything you or your team put into Collabrr: cards, comments, spaces, messages, files, images and links.
        </p>
        <Points>
          <li><strong>You own your Content.</strong> These Terms don&rsquo;t transfer ownership of it to us.</li>
          <li>
            You give us a limited licence to host, store, copy, process, display and transmit your Content, only as needed to run, secure and improve the Service for you, including its AI features. This licence ends when the Content is deleted from the Service, except for copies kept in backups for a limited period or where the law requires us to keep it.
          </li>
          <li>Content is visible to the people your workspace&rsquo;s settings allow, such as members of a space, the participants in a conversation, or the whole workspace.</li>
          <li>You are responsible for your Content and confirm that you have the rights needed to share it in Collabrr.</li>
        </Points>
      </>
    ),
  },
  {
    id: "ai",
    title: "AI features",
    body: (
      <>
        <p>Collabrr includes AI features that read the cards and spaces you work in. They draft, summarise, suggest cards and raise counterpoints.</p>
        <Points>
          <li>AI output can be incomplete or wrong. Review it before you rely on it or share it as your own. A person stays responsible for what is posted.</li>
          <li>To produce a response, we send the relevant Content to our AI provider. The <Link href="/privacy-policy#ai" className="underline underline-offset-2">Privacy Policy</Link> explains how.</li>
          <li>We do not use your Content to train our own AI models.</li>
          <li>Workspaces may have AI usage limits, which we may change as the Service develops.</li>
        </Points>
      </>
    ),
  },
  {
    id: "acceptable-use",
    title: "Acceptable use",
    body: (
      <>
        <p>You agree not to:</p>
        <Points>
          <li>break the law, or infringe anyone&rsquo;s intellectual property, privacy or other rights;</li>
          <li>harass, threaten, or abuse others, or post hateful, sexually explicit or violent material;</li>
          <li>upload malware, or try to probe, disrupt or gain unauthorised access to the Service, other accounts or our systems;</li>
          <li>scrape the Service, or use bots to access it, except through features we provide;</li>
          <li>send spam, or impersonate any person or organization;</li>
          <li>get around usage limits, workspace permissions or locked spaces;</li>
          <li>resell the Service, or use it to build a competing product.</li>
        </Points>
      </>
    ),
  },
  {
    id: "third-parties",
    title: "Third-party services",
    body: (
      <p>
        Some features rely on services from other companies, such as signing in with Google. Your use of those services is also subject to their terms. We are not responsible for third-party services we do not control.
      </p>
    ),
  },
  {
    id: "fees",
    title: "Fees",
    body: (
      <p>
        Collabrr is currently offered without charge, including to design partners. If we introduce paid plans, we will tell you before any charge applies. Any paid terms will be shown to you before you agree to them.
      </p>
    ),
  },
  {
    id: "changes-to-service",
    title: "Changes and early features",
    body: (
      <p>
        We are actively building Collabrr. Features may change, and some are marked as early or coming soon. Early features are provided as they are and may change or be withdrawn. We will try to give reasonable notice of changes that significantly reduce what the Service does.
      </p>
    ),
  },
  {
    id: "termination",
    title: "Suspension and termination",
    body: (
      <>
        <p>
          You can stop using Collabrr at any time. To close your account, email us at {email}.
        </p>
        <p>
          We may suspend or end your access if you seriously or repeatedly break these Terms, if the law requires it, or to protect the Service or other users. Where reasonable, we will tell you first and give you a chance to fix the problem. Sections that by their nature should survive termination will survive, including ownership, disclaimers, limits of liability and governing law.
        </p>
      </>
    ),
  },
  {
    id: "disclaimers",
    title: "Disclaimers",
    body: (
      <p>
        We work to keep Collabrr reliable and secure. However, the Service is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;. To the extent the law allows, we disclaim all warranties, express or implied, including merchantability, fitness for a particular purpose and non-infringement. We do not promise that the Service will be uninterrupted or error-free, or that AI output will be accurate.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Limitation of liability",
    body: (
      <p>
        To the extent the law allows, we are not liable for indirect, incidental, special, consequential or punitive damages, or for lost profits, revenue, data or goodwill. Our total liability for any claim relating to the Service is limited to the greater of the amount you paid us in the 12 months before the claim and USD 100. Nothing in these Terms limits liability that cannot be limited by law.
      </p>
    ),
  },
  {
    id: "indemnity",
    title: "Indemnity",
    body: (
      <p>
        You will defend and indemnify {entity} against claims brought by third parties that arise from your Content or from your breach of these Terms, and against the reasonable costs of those claims.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to these Terms",
    body: (
      <p>
        We may update these Terms as the Service changes. If a change is material, we will notify you in the product or by email before it takes effect. If you keep using Collabrr after the change takes effect, you accept the updated Terms.
      </p>
    ),
  },
  {
    id: "law",
    title: "Governing law",
    body: (
      <p>
        These Terms are governed by the laws of {law}, without regard to conflict-of-law rules. Disputes will be resolved in {venue}, unless the law where you live gives you the right to bring proceedings elsewhere.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    body: <p>Questions about these Terms: {email}.</p>,
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      kind="terms"
      title="Terms of Service"
      intro={
        <p>
          Collabrr is where teams think through problems together, with cards, spaces and AI. These Terms set out what you can expect from us and what we expect from you. We have tried to keep them plain.
        </p>
      }
      sections={sections}
    />
  );
}
