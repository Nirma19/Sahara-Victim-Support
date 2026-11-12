import React from 'react';
import { Link } from 'react-router-dom';
import { EyeOff, LockKeyhole, Users, AlertTriangle } from 'lucide-react';

// Plain-language description of how this prototype handles data.
// Keep it in step with the code: retention periods, what is sent to the AI,
// what is stored on the device. It is not a legal privacy policy.

const SECTIONS = [
  {
    key: 'device',
    title: 'Stay safe on your device',
    Icon: EyeOff,
    lead: 'Start here if anyone else uses or checks your phone or computer.',
    items: [
      "Open Sahara in a private (incognito) window. Browsers usually turn extensions off there, and the visit is not saved in your history.",
      "The red Quick Exit button leaves Sahara at once, clears what Sahara stored on your device and overwrites your clipboard. Browsers do not let a website erase your history completely, so a private window is safer.",
      "Write your private code on paper. Do not copy it. A copied code can stay in your clipboard history, and some browser extensions can read it.",
      "Browser extensions you have installed, such as writing assistants, translators, screen recorders and clipboard managers, can read what you type. No website can block them. We ask Grammarly to ignore the boxes where you type, but other tools may not obey.",
      "Calls you make from your phone appear in its call history.",
      "If you think someone is monitoring your phone or computer, use a device they cannot reach, and call 181 or 112.",
    ],
  },
  {
    key: 'keeps',
    title: 'What Sahara keeps',
    Icon: LockKeyhole,
    blocks: [
      {
        heading: 'AI assistant and complaint drafts',
        text: "What you type, and any photo or voice note you send, goes to an AI service (Google Gemini) to produce an answer. Sahara does not save it in its database. While this prototype runs on Google's free plan, Google's terms may allow it to use what you send to improve its products. Paid plans do not. Server logs are meant to record technical events, not the text of your messages.",
      },
      {
        heading: 'Private conversations with helpers',
        text: "Your messages are saved in encrypted form. Your private code is saved only as a scrambled hash, so we cannot read it or recover it. A conversation is removed when you delete it, and about 30 days after its last activity. A request nobody answers expires after 48 hours.",
      },
      {
        heading: 'If a message is flagged or you report a helper',
        text: "A copy of the flagged message, or of the last few messages in your report, is kept for review by administrators. After they mark it reviewed, it is deleted once it is 180 days old. Copies about a helper who was removed are kept longer, because they may be needed as evidence. This can happen even if you delete the conversation.",
      },
      {
        heading: 'Ratings',
        text: "A rating and comment are saved without your name. Only administrators can read comments.",
      },
      {
        heading: 'On your device',
        text: "Sahara keeps two small items in your browser: a random anonymous id and your light or dark choice. Quick Exit removes both. Your private code and your chats are never stored on your device.",
      },
      {
        heading: 'Your IP address',
        text: "Like every website, our server can see the internet address of your device when you connect. Sahara does not save it with your messages or your code. Hosting companies may keep their own logs.",
      },
    ],
  },
  {
    key: 'sees',
    title: 'Who can see what',
    Icon: Users,
    blocks: [
      {
        heading: 'You',
        text: "Everything in your own conversation, with your private code.",
      },
      {
        heading: 'The helper you write to',
        text: "The messages in your conversation. Helpers do not see your name, location or device unless you tell them. Share only what you are comfortable sharing.",
      },
      {
        heading: 'Administrators',
        text: "They cannot open conversations. They see helper details, ratings, and the flagged or reported copies described above.",
      },
      {
        heading: 'The AI service',
        text: "What you type to the AI assistant, and any photo or voice note you send to it. Longer messages from helpers are also checked against our knowledge base by the AI service. Your own messages in a private conversation are not sent to the AI.",
      },
      {
        heading: 'The police',
        text: "Sahara does not contact the police for you and does not share your messages on its own. If a court or the law requires it, we may have to hand over what we hold. If you tell a helper about abuse of a child, the helper may be legally required to report it.",
      },
    ],
  },
  {
    key: 'cannot',
    title: 'What we cannot protect',
    Icon: AlertTriangle,
    items: [
      "Anything you type can be read by software on your device that you or someone else installed.",
      "Messages are encrypted when stored, but they are not end-to-end encrypted. Our server can read them while it handles them.",
      "We cannot check every helper perfectly. We verify credentials by hand and flag risky messages. If anyone asks you for money, photos, a phone number or to meet in person, stop and use Report.",
      "Sahara is not an emergency service. If you are in danger, call 112.",
    ],
  },
];

const headingStyle = { fontWeight: 800, fontSize: '1.05rem', color: 'var(--text-primary)' };
const bodyStyle = { fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.6 };

function Section({ section }) {
  const { title, Icon, lead, items, blocks } = section;
  return (
    <div className="glass-card" style={{ padding: '1.25rem 1.4rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
        <Icon size={20} color="var(--accent-primary)" />
        <h2 style={headingStyle}>{title}</h2>
      </div>
      {lead && <p style={{ ...bodyStyle, fontWeight: 600 }}>{lead}</p>}
      {items && (
        <ul style={{ paddingLeft: '1.2rem', margin: 0, display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
          {items.map((text, i) => (
            <li key={i} style={bodyStyle}>{text}</li>
          ))}
        </ul>
      )}
      {blocks && blocks.map((b) => (
        <div key={b.heading}>
          <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)' }}>{b.heading}</div>
          <p style={{ ...bodyStyle, margin: '0.15rem 0 0' }}>{b.text}</p>
        </div>
      ))}
    </div>
  );
}

export default function PrivacyScreen() {
  return (
    <div style={{ maxWidth: 820, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="glass-card" style={{ padding: '1.4rem' }}>
        <h1 style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-primary)' }}>Privacy and safety</h1>
        <p style={{ ...bodyStyle, marginTop: '0.4rem' }}>
          Sahara is built so you can get help without giving your name. This page explains, in plain words, what we keep,
          for how long, who can see it, and what we cannot protect.
        </p>
      </div>

      {SECTIONS.map((s) => (
        <Section key={s.key} section={s} />
      ))}

      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.5, padding: '0 0.25rem' }}>
        This page describes how this prototype works. It is not a legal privacy policy, and it may change as the project changes.
      </p>

      <Link to="/" style={{ color: 'var(--accent-primary)', fontSize: '0.9rem', padding: '0 0.25rem' }}>
        Back to Sahara
      </Link>
    </div>
  );
}
