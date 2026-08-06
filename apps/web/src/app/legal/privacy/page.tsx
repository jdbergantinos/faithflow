import type { Metadata } from "next";
import { LEGAL } from "../legal-meta";

export const metadata: Metadata = { title: "Privacy Policy" };

// DRAFT — reviewed against the Philippine Data Privacy Act of 2012
// (RA 10173) and its IRR. Have counsel review before onboarding real
// churches, and finalize the entity/DPO details after DTI/BIR registration.
export default function PrivacyPolicyPage() {
  return (
    <>
      <h1>Privacy Policy</h1>
      <p>Effective date: {LEGAL.effectiveDate}</p>

      <p>
        {LEGAL.entity} (&ldquo;{LEGAL.entity},&rdquo; &ldquo;we,&rdquo;
        &ldquo;us&rdquo;) provides church management and discipleship software
        to churches in the Philippines. This policy explains how we handle
        personal data in line with the Data Privacy Act of 2012 (Republic Act
        No. 10173), its Implementing Rules and Regulations, and issuances of
        the {LEGAL.npc}.
      </p>

      <h2>1. Our two roles</h2>
      <p>
        Because we are a platform used by churches, our role depends on whose
        data is involved:
      </p>
      <ul>
        <li>
          <strong>For your church&rsquo;s member and giving records,</strong>{" "}
          the church is the Personal Information Controller and decides why and
          how the data is used. {LEGAL.entity} acts only as its Personal
          Information Processor, handling the data on the church&rsquo;s
          documented instructions.
        </li>
        <li>
          <strong>For the account details of church staff and admins</strong>{" "}
          who sign in to {LEGAL.entity}, and for platform usage and billing
          information, {LEGAL.entity} is the Personal Information Controller.
        </li>
      </ul>

      <h2>2. Personal data we process</h2>
      <ul>
        <li>
          <strong>Account data:</strong> name, email address, hashed password
          or magic-link tokens, and the church(es) and role you belong to.
        </li>
        <li>
          <strong>Member data</strong> entered by churches: names, contact
          details, birthdates, household links, attendance, group membership,
          discipleship milestones, notes, and event registrations.
        </li>
        <li>
          <strong>Giving data:</strong> amounts, funds, payment method, and any
          proof-of-payment image a giver uploads. We do not store full card
          numbers or bank credentials.
        </li>
        <li>
          <strong>Technical data:</strong> log and device information needed to
          operate and secure the service.
        </li>
      </ul>
      <p>
        Some of this may be sensitive personal information (for example,
        religious affiliation is implicit in church membership). We process it
        only for the purposes below and protect it accordingly.
      </p>

      <h2>3. Why we process it (purpose and legal basis)</h2>
      <ul>
        <li>To provide, secure, and support the service (contract).</li>
        <li>
          To carry out the church&rsquo;s ministry functions on its instruction
          — communication, follow-up, giving records, and reporting (the
          church&rsquo;s legal basis, typically consent or legitimate ministry
          interest).
        </li>
        <li>To process subscription and SMS-credit billing (contract).</li>
        <li>
          To meet legal obligations, including keeping giving records churches
          may need for their own compliance.
        </li>
      </ul>

      <h2>4. Consent</h2>
      <p>
        Churches are responsible for obtaining the consent of their members and
        givers as required by law before entering personal data into the
        platform, and for honouring any withdrawal of consent. Where a person
        submits their own data directly (for example, registering for a public
        event or giving online), that submission constitutes their consent for
        the church to process it for that purpose.
      </p>

      <h2>5. Sharing and sub-processors</h2>
      <p>
        We do not sell personal data. We share it only with service providers
        who help us run the platform, under agreements that require them to
        protect it:
      </p>
      <ul>
        <li>
          <strong>Supabase</strong> — database, authentication, and file
          storage (Singapore region).
        </li>
        <li>
          <strong>Vercel</strong> — application hosting.
        </li>
        <li>
          <strong>Resend</strong> — sending email you initiate.
        </li>
        <li>
          Payment and SMS providers (for example PayMongo and an accredited SMS
          gateway) once those features are enabled for your church.
        </li>
      </ul>

      <h2>6. Cross-border transfer</h2>
      <p>
        Some providers process data outside the Philippines (for example,
        Supabase in Singapore and Vercel in the United States). We take
        reasonable steps to ensure they provide a comparable level of
        protection, as required by the Data Privacy Act.
      </p>

      <h2>7. Security</h2>
      <p>
        We use row-level security so each church can access only its own data,
        encryption in transit, access controls, and audit logging of sensitive
        actions such as giving edits and data exports. No system is perfectly
        secure, but we work to protect your data and will notify affected users
        and the {LEGAL.npc} of a breach as required by law.
      </p>

      <h2>8. Retention</h2>
      <p>
        We keep personal data for as long as the church maintains its account
        and as needed for the purposes above or to meet legal and record-keeping
        obligations. When a church closes its account, we delete or anonymise
        its data within a reasonable period, except where retention is required
        by law.
      </p>

      <h2>9. Your rights</h2>
      <p>
        Under the Data Privacy Act, you have the right to be informed, to
        access your data, to correct inaccurate data, to object to or withdraw
        consent for processing, to erasure or blocking, to data portability, and
        to be indemnified for damages. Because churches control their own member
        data, please direct member-data requests to your church first; we will
        assist the church in responding. For account data we control, contact us
        below. You may also lodge a complaint with the {LEGAL.npc}.
      </p>

      <h2>10. Contact</h2>
      <p>
        For privacy questions or to exercise your rights, contact our Data
        Protection Officer at{" "}
        <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>.
      </p>

      <h2>11. Changes</h2>
      <p>
        We may update this policy. Material changes will be posted here with a
        new effective date.
      </p>
    </>
  );
}
