import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { usePlayAuth } from '../context/PlayAuthContext';
import PlayAuthModal from '../components/PlayAuthModal';
import SEO from '../components/SEO';

// Plain pages for Google Play: no main menu, banners, tournaments or purchase links.

const CONTACT_EMAIL = 'hello@chessmed.com';
const WHATSAPP_DISPLAY = '+91 94257 82019';
const WHATSAPP_LINK = 'https://wa.me/919425782019';
const LAST_UPDATED = '24 November 2026';

function PlainShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-3xl px-4 py-4 flex items-center gap-2">
          <span className="text-2xl" aria-hidden="true">♞</span>
          <span className="text-lg font-black tracking-tight text-slate-900">ChessMed Academy</span>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900 mb-2">{title}</h1>
        <p className="text-sm text-slate-500 mb-8">Last updated: {LAST_UPDATED}</p>
        <div className="space-y-6 leading-relaxed text-[15px]">{children}</div>
      </main>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-3xl px-4 py-6 text-sm text-slate-500 flex flex-wrap gap-x-5 gap-y-2">
          <Link to="/privacy-policy" className="hover:text-slate-900 underline-offset-2 hover:underline">Privacy Policy</Link>
          <Link to="/delete-account" className="hover:text-slate-900 underline-offset-2 hover:underline">Delete Account</Link>
          <Link to="/rewards-rules" className="hover:text-slate-900 underline-offset-2 hover:underline">Rewards Rules</Link>
          <a href={'mailto:' + CONTACT_EMAIL} className="hover:text-slate-900 underline-offset-2 hover:underline">{CONTACT_EMAIL}</a>
        </div>
      </footer>
    </div>
  );
}

function Section({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-xl font-bold text-slate-900 mb-2">{heading}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function List({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="list-disc pl-5 space-y-1.5">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

function ContactLine() {
  return (
    <p>
      Email <a className="text-emerald-700 font-semibold underline" href={'mailto:' + CONTACT_EMAIL}>{CONTACT_EMAIL}</a> or
      message us on WhatsApp at{' '}
      <a className="text-emerald-700 font-semibold underline" href={WHATSAPP_LINK} target="_blank" rel="noopener noreferrer">
        {WHATSAPP_DISPLAY}
      </a>
      .
    </p>
  );
}

export function PrivacyPolicy() {
  return (
    <PlainShell title="Privacy Policy">
      <SEO
        title="Privacy Policy | ChessMed Academy"
        description="How ChessMed Academy collects, uses and protects personal information, including children's data, on chessmed.com and the ChessMed app."
        canonical="/privacy-policy"
      />
      <p>
        This policy explains what information ChessMed Academy ("ChessMed", "we") collects through chessmed.com and the
        ChessMed app, how we use it, and the choices you have. Many of our users are children, so we ask parents and
        guardians to read this policy with them.
      </p>

      <Section heading="Information we collect">
        <List
          items={[
            <><strong>Account details:</strong> username, name, email address and, if you sign in with Google, your Google profile name, email and photo. Passwords are handled by Google Firebase Authentication; we never see them.</>,
            <><strong>Phone number:</strong> used to verify new accounts with a one-time SMS code. It is stored privately and is not shown to other users.</>,
            <><strong>Optional profile details:</strong> such as full name, age and country, if you provide them.</>,
            <><strong>Learning and game activity:</strong> puzzles and quizzes attempted, XP points, streaks, game results and leaderboard positions.</>,
            <><strong>Past reward deliveries:</strong> if you claimed a physical reward before 24 November 2026, the name, postal address and phone number you gave us. ChessMed no longer gives physical prizes; rewards are virtual titles and badges.</>,
            <><strong>Class and tournament enquiries:</strong> parent and student names, phone number, email, student age, chess level, country and any message you send us.</>,
            <><strong>Payments on our website:</strong> handled by Razorpay. We receive confirmation of the payment but never your card or bank details.</>,
            <><strong>Usage information:</strong> we use Google Analytics to understand how the website is used (for example pages visited, device type and approximate location). This uses cookies or similar technology.</>,
            <><strong>App notifications:</strong> if you allow notifications in the app, we store a device token so we can send you reminders.</>,
          ]}
        />
      </Section>

      <Section heading="How we use information">
        <List
          items={[
            'To create and run your account, games, streaks, XP and leaderboards.',
            'To verify accounts and prevent cheating, spam and abuse.',
            'To deliver physical rewards claimed before 24 November 2026.',
            'To reply to enquiries, arrange trial classes and run classes and tournaments you sign up for.',
            'To send service messages such as verification codes, confirmations and reminders, and newsletters only if you subscribe.',
            'To understand how ChessMed is used and improve it.',
          ]}
        />
        <p>We do not sell personal information, and we do not currently show third-party advertising.</p>
      </Section>

      <Section heading="What other users can see">
        <p>
          Your username, XP, streaks and rank can appear on leaderboards that other players can see. Please choose a
          username that does not include a child's full name.
        </p>
      </Section>

      <Section heading="Who we share information with">
        <p>We share information only with services that help us run ChessMed, and only as needed:</p>
        <List
          items={[
            'Google (Firebase, Google Cloud hosting, Google Analytics and SMS verification).',
            'Razorpay, for payments made on our website.',
            'Our email provider, to send emails.',
            'Courier companies, to deliver physical rewards claimed before 24 November 2026.',
            'Lichess, when you take part in a tournament held there.',
          ]}
        />
        <p>We may also disclose information if the law requires it.</p>
      </Section>

      <Section heading="Children">
        <p>
          ChessMed is made for children to use with their parents' or guardians' permission. If you are under 18, please
          ask a parent or guardian before creating an account or sharing personal details such as a phone number or
          address. Parents can contact us at any time to see, correct or delete their child's information.
        </p>
      </Section>

      <Section heading="How long we keep information">
        <p>
          We keep account information while the account is active. When an account is deleted, its profile and game
          activity are deleted. We may keep records of payments, orders and reward deliveries for as long as needed for
          accounting and legal reasons.
        </p>
      </Section>

      <Section heading="Your choices and rights">
        <List
          items={[
            'You can ask to see, correct or delete your information.',
            <>You can delete your account at any time from the app or on our <Link className="text-emerald-700 font-semibold underline" to="/delete-account">Delete Account</Link> page.</>,
            'You can turn off app notifications in your phone settings.',
            'You can unsubscribe from newsletters using the link in any newsletter email.',
          ]}
        />
      </Section>

      <Section heading="Security">
        <p>
          We store information with Google Cloud and Firebase and limit who can access it. No online service can be
          completely secure, but we work to protect your information.
        </p>
      </Section>

      <Section heading="Changes to this policy">
        <p>If we change this policy, we will update the date at the top of this page.</p>
      </Section>

      <Section heading="Contact us">
        <ContactLine />
      </Section>
    </PlainShell>
  );
}

export function DeleteAccount() {
  const { user } = usePlayAuth();
  const [showSignIn, setShowSignIn] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const signedInWithAccount = !!user && !user.isAnonymous;

  useEffect(() => {
    setError(null);
  }, [user?.uid]);

  const handleDelete = async () => {
    const current = auth.currentUser;
    if (!current) return;
    setBusy(true);
    setError(null);
    try {
      const idToken = await current.getIdToken(true);
      const res = await fetch('/api/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + idToken },
        body: '{}',
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not delete the account. Please contact ' + CONTACT_EMAIL + '.');
      try {
        await signOut(auth);
      } catch {
        /* the login is already gone */
      }
      setDone(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PlainShell title="Delete Your ChessMed Account">
      <SEO
        title="Delete Your Account | ChessMed Academy"
        description="How to delete your ChessMed account and the data linked to it, from the website or the ChessMed app."
        canonical="/delete-account"
      />

      <Section heading="What gets deleted">
        <List
          items={[
            'Your login and profile (username, name, email, age and country).',
            'Your verified phone number.',
            'Your XP, streaks, puzzle and quiz history, game activity and leaderboard entries.',
          ]}
        />
        <p>
          Records of payments, orders and reward deliveries may be kept for accounting and legal reasons. Deleting your
          account cannot be undone, and any unused XP is lost.
        </p>
      </Section>

      <Section heading="Delete in the ChessMed app">
        <p>Open the app, go to your Profile, and choose Delete account.</p>
      </Section>

      <Section heading="Delete on this page">
        {done ? (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 font-semibold text-emerald-800">
            Your account and its data have been deleted.
          </div>
        ) : !signedInWithAccount ? (
          <div className="space-y-3">
            <p>Sign in to the account you want to delete.</p>
            <button
              type="button"
              onClick={() => setShowSignIn(true)}
              className="rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-slate-700"
            >
              Sign in
            </button>
          </div>
        ) : (
          <div className="space-y-3 rounded-xl border border-red-200 bg-white p-4">
            <p>
              Signed in as <strong>{user?.email || user?.displayName || 'your account'}</strong>. Type{' '}
              <strong>DELETE</strong> below to confirm.
            </p>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
              className="w-full max-w-xs rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
            <button
              type="button"
              onClick={handleDelete}
              disabled={busy || confirmText.trim().toUpperCase() !== 'DELETE'}
              className="rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {busy ? 'Deleting…' : 'Permanently delete my account'}
            </button>
          </div>
        )}
      </Section>

      <Section heading="Can't sign in?">
        <p>
          Send a deletion request from the email address or phone number linked to the account, and we will delete it
          within 30 days.
        </p>
        <ContactLine />
      </Section>

      <PlayAuthModal isOpen={showSignIn} onClose={() => setShowSignIn(false)} />
    </PlainShell>
  );
}

export function RewardsRules() {
  return (
    <PlainShell title="XP Rewards Rules">
      <SEO
        title="XP Rewards Rules | ChessMed Academy"
        description="How ChessMed XP is earned and used to earn virtual titles like CM, FM, IM, GM and Super GM."
        canonical="/rewards-rules"
      />
      <p>
        ChessMed players earn XP by learning and playing. XP can be used to earn virtual titles that appear before the
        player's name on ChessMed, plus badges such as Daily Champion. All rewards are virtual. These rules explain how it works.
      </p>
      <p>
        <strong>No physical prizes:</strong> from 24 November 2026, ChessMed no longer gives physical prizes (such as medals,
        wristbands or chess sets) or coupons for XP, streaks or leaderboard places. Rewards are virtual titles and badges only.
        If you claimed a physical prize before this date, please contact us about it.
      </p>

      <Section heading="1. Free to take part">
        <p>XP cannot be bought. It is earned only by playing and learning on ChessMed, and titles are earned only with XP.</p>
      </Section>

      <Section heading="2. Earning XP">
        <p>
          You earn XP for activities such as solving daily puzzles, completing quizzes, playing games and keeping your
          daily streak. The amount of XP for each activity is shown in ChessMed and may change over time.
        </p>
      </Section>

      <Section heading="3. Titles">
        <List
          items={[
            'CM (Cookie Master): 5,000 XP',
            'FM (Fun Master): 15,000 XP',
            'IM (International Master): 25,000 XP',
            'GM (Grandmaster): 50,000 XP',
            'Super GM (Super Grandmaster): 100,000 XP',
          ]}
        />
        <p>
          Getting a title uses up its XP from your balance. Titles are yours to keep, and your highest title is shown
          before your name. These are ChessMed titles for fun and are not official chess federation titles.
        </p>
      </Section>

      <Section heading="4. Daily Champion badge">
        <List
          items={[
            'Each day (India time, resetting at midnight IST), the player who earns the most XP that day gets the Daily Champion badge on their profile.',
            'The badge is virtual. It does not use up XP and has no cash value.',
            'Winners are worked out by ChessMed and the badge may take a little while to appear after midnight.',
          ]}
        />
      </Section>

      <Section heading="5. Fair play">
        <List
          items={[
            'One account per person.',
            'XP gained by cheating, using chess engines or bots, or using several accounts may be removed, and titles or badges earned with it may be taken away.',
          ]}
        />
      </Section>

      <Section heading="6. General">
        <List
          items={[
            'XP and titles have no cash value. They cannot be exchanged for money, prizes or anything else, or transferred to another account.',
            'We may change the XP needed for titles, the titles on offer or these rules, and will update this page when we do.',
            'Google is not a sponsor of, and is not responsible for, the ChessMed rewards programme.',
          ]}
        />
      </Section>

      <Section heading="Questions">
        <ContactLine />
      </Section>
    </PlainShell>
  );
}
