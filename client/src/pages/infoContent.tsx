import { Link } from "react-router-dom";
import type { ReactNode } from "react";

export type Section = { id?: string; heading: string; body: ReactNode };
export type InfoContent = { title: string; intro: string; sections: Section[] };

/** Sample content for the help and legal links. Lumen Bank is fictional; nothing here is real policy. */
export const INFO_PAGES = {
  help: {
    title: "Help & support",
    intro: "Answers to common questions about signing in and using Lumen Bank. (Sample content.)",
    sections: [
      {
        heading: "Signing in",
        body: (
          <p>
            Choose the <strong>Customer</strong> tab if you bank with us, or the <strong>Banker</strong> tab
            if you work at a branch. Your username is your Customer ID, Employee ID or registered email. After
            [VALUE] wrong attempts, sign-in pauses for 15 minutes to protect your account.
          </p>
        ),
      },
      {
        heading: "Forgot your password?",
        body: (
          <p>
            Use{" "}
            <Link to="/forgot-password" className="text-acc-ink hover:underline">
              Reset your password
            </Link>{" "}
            on the sign-in page. We never ask for your password, PIN or OTP by phone, email or chat.
          </p>
        ),
      },
      {
        id: "staff-access",
        heading: "Bank staff access",
        body: (
          <p>
            Staff accounts are managed by IT. For access problems, call the IT service desk on [VALUE] or
            raise a ticket on the intranet, quoting your Employee ID.
          </p>
        ),
      },
      {
        heading: "Contact us",
        body: (
          <p>
            Customer care: [VALUE] (24×7). Email: support@lumenbank.example. Branch hours: 9:30 am to 4:30 pm,
            Monday to Saturday (except 2nd and 4th Saturdays).
          </p>
        ),
      },
    ],
  },
  security: {
    title: "Security",
    intro: "How Lumen Bank keeps your account safe, and how you can help. (Sample content.)",
    sections: [
      {
        heading: "How we protect you",
        body: (
          <ul className="list-disc space-y-1 pl-5">
            <li>Encrypted connections and sessions held in secure, HttpOnly cookies.</li>
            <li>Sign-in pauses automatically after repeated failed attempts.</li>
            <li>The AI Copilot only suggests. A person approves every action on an account.</li>
          </ul>
        ),
      },
      {
        heading: "Stay safe",
        body: (
          <ul className="list-disc space-y-1 pl-5">
            <li>Never share your password or OTP, even with someone claiming to be from the bank.</li>
            <li>Always sign in from this site. Don&apos;t follow sign-in links in emails or messages.</li>
            <li>Sign out on shared devices, and leave &ldquo;Keep me signed in&rdquo; unticked there.</li>
          </ul>
        ),
      },
      {
        heading: "Report fraud",
        body: <p>If you notice anything unusual, call [VALUE] immediately, any time of day.</p>,
      },
    ],
  },
  privacy: {
    title: "Privacy notice",
    intro: "What data this demo uses and why. (Sample content, not a real policy.)",
    sections: [
      {
        heading: "What we collect",
        body: (
          <p>
            Only what&apos;s needed to sign you in: your username and a securely hashed password. This demo
            holds no real customer data.
          </p>
        ),
      },
      {
        heading: "AI Copilot",
        body: (
          <p>
            Questions you ask the FD Copilot are answered from the bank&apos;s FD knowledge base. Personal
            details are masked before any request to an AI model.
          </p>
        ),
      },
      {
        heading: "Cookies",
        body: <p>One essential session cookie keeps you signed in. We don&apos;t use advertising cookies.</p>,
      },
    ],
  },
  terms: {
    title: "Terms of use",
    intro: "The rules for using this demo. (Sample content, not a real agreement.)",
    sections: [
      {
        heading: "Demo service",
        body: (
          <p>
            Lumen Bank is a fictional bank built for a hackathon. No real accounts, deposits or payments
            exist, and nothing here is financial advice.
          </p>
        ),
      },
      {
        heading: "AI suggestions",
        body: (
          <p>
            The FD Copilot&apos;s answers are suggestions based on sample documents. Check them before relying
            on them. Bank staff remain responsible for every decision.
          </p>
        ),
      },
      {
        heading: "Acceptable use",
        body: <p>Don&apos;t attempt to access accounts that aren&apos;t yours or disrupt the service.</p>,
      },
    ],
  },
} satisfies Record<string, InfoContent>;

export type InfoPageKey = keyof typeof INFO_PAGES;
