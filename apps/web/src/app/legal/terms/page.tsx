import type { Metadata } from "next";
import { LEGAL } from "../legal-meta";

export const metadata: Metadata = { title: "Terms of Service" };

// DRAFT — church-SaaS terms for the Philippine market. Have counsel review
// before onboarding paying churches; finalize entity details after DTI/BIR.
export default function TermsPage() {
  return (
    <>
      <h1>Terms of Service</h1>
      <p>Effective date: {LEGAL.effectiveDate}</p>

      <p>
        These Terms govern your use of {LEGAL.entity} (&ldquo;the
        Service&rdquo;). By creating an account or using the Service, you agree
        to them. If you are accepting on behalf of a church or organisation, you
        confirm you are authorised to bind it.
      </p>

      <h2>1. The Service</h2>
      <p>
        {LEGAL.entity} provides software for churches to manage people, groups,
        discipleship, events, check-in, volunteers, giving records,
        communication, and related ministry functions. We may add, change, or
        remove features over time.
      </p>

      <h2>2. Accounts and eligibility</h2>
      <ul>
        <li>You must provide accurate information and keep it up to date.</li>
        <li>
          You are responsible for activity under your account and for keeping
          your login secure.
        </li>
        <li>
          Roles (owner, admin, staff, group leader, volunteer, member)
          determine what each user can access. The church controls who is
          invited and what role they hold.
        </li>
      </ul>

      <h2>3. Church responsibilities and data privacy</h2>
      <p>
        The church is the Personal Information Controller of the member and
        giving data it enters, and {LEGAL.entity} is its Personal Information
        Processor. The church agrees to:
      </p>
      <ul>
        <li>
          obtain any consent required by the Data Privacy Act of 2012 before
          entering a person&rsquo;s data, and honour withdrawals of consent;
        </li>
        <li>use the Service only for lawful ministry purposes;</li>
        <li>
          keep member notes and giving records confidential and grant access
          only to those who need it.
        </li>
      </ul>
      <p>
        Our handling of data is described in our{" "}
        <a href="/legal/privacy">Privacy Policy</a>.
      </p>

      <h2>4. Acceptable use</h2>
      <p>You agree not to:</p>
      <ul>
        <li>break the law or infringe anyone&rsquo;s rights;</li>
        <li>
          send spam or messages recipients have not agreed to receive, or misuse
          SMS/email features;
        </li>
        <li>
          attempt to access another church&rsquo;s data, probe our security, or
          disrupt the Service;
        </li>
        <li>upload malware or unlawful, harmful, or misleading content.</li>
      </ul>

      <h2>5. Giving and donations</h2>
      <p>
        {LEGAL.entity} is a record-keeping and facilitation tool. Tithes and
        offerings belong to the church, not to {LEGAL.entity}, and we never take
        a share of them beyond the pass-through fees charged by a payment
        provider. Where giving uses manual verification, the church is
        responsible for confirming that funds were actually received before
        marking a gift as verified. When online payment gateways are enabled,
        the provider&rsquo;s terms also apply to those transactions.
      </p>

      <h2>6. Fees and plans</h2>
      <ul>
        <li>
          The People module and the Free plan are provided at no charge. Paid
          plans and SMS credits are billed at the prices shown in the app.
        </li>
        <li>
          Until online billing is enabled, subscriptions are invoiced manually
          (for example via GCash or bank transfer). Fees are stated in Philippine
          pesos and are generally non-refundable except where required by law.
        </li>
        <li>
          We may change prices with reasonable prior notice; changes do not
          affect a period you have already paid for.
        </li>
      </ul>

      <h2>7. Intellectual property</h2>
      <p>
        We own the Service and its software. You own the data your church enters
        and grant us only the limited licence needed to host and operate the
        Service for you. You may export your data at any time.
      </p>

      <h2>8. Availability and disclaimers</h2>
      <p>
        We work to keep the Service reliable but provide it &ldquo;as is&rdquo;
        without warranties of any kind. We do not guarantee uninterrupted or
        error-free operation. Offline check-in is designed to function without
        connectivity and sync afterwards, but you remain responsible for
        verifying important records.
      </p>

      <h2>9. Limitation of liability</h2>
      <p>
        To the extent permitted by law, {LEGAL.entity} is not liable for
        indirect or consequential losses, and our total liability for any claim
        is limited to the fees you paid us in the twelve months before the
        claim. Nothing here limits liability that cannot be excluded by law.
      </p>

      <h2>10. Termination</h2>
      <p>
        You may stop using the Service and close your account at any time. We
        may suspend or terminate access for breach of these Terms or misuse of
        the Service. On termination we will make your data available for export
        for a reasonable period, then delete or anonymise it as described in the
        Privacy Policy.
      </p>

      <h2>11. Governing law</h2>
      <p>
        These Terms are governed by the laws of the Republic of the Philippines,
        and disputes are subject to the exclusive jurisdiction of the
        appropriate Philippine courts.
      </p>

      <h2>12. Changes and contact</h2>
      <p>
        We may update these Terms; material changes will be posted here with a
        new effective date. Continued use after changes means you accept them.
        Questions? Contact us at{" "}
        <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>.
      </p>
    </>
  );
}
