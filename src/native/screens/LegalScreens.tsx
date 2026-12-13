import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { haptics } from '../../lib/haptics';
import { GameHeader } from '../gameUi';
import DeleteAccountSheet from '../DeleteAccountSheet';

/**
 * App-only copies of the website's policy pages (chessmed.com/privacy-policy, /delete-account, /rewards-rules).
 * They stay inside the app on purpose: no links out to the website. Keep the wording in step with the website.
 */
const LAST_UPDATED = '24 November 2026';
const EMAIL = 'hello@chessmed.com';
const WHATSAPP = '+91 94257 82019';

function Page({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="pb-10">
      <GameHeader title={title} subtitle={'Last updated: ' + LAST_UPDATED} />
      <div className="px-5 space-y-6 text-[15px] leading-relaxed text-slate-300">{children}</div>
    </div>
  );
}

function Section({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-base font-bold text-white">{heading}</h2>
      {children}
    </section>
  );
}

function List({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="list-disc pl-5 space-y-1.5">
      {items.map((it, i) => <li key={i}>{it}</li>)}
    </ul>
  );
}

/** Contact details as plain text (not tappable). */
function Contact() {
  return (
    <p>
      Email <b className="text-white">{EMAIL}</b> or message us on WhatsApp at <b className="text-white">{WHATSAPP}</b>.
    </p>
  );
}

export function PrivacyPolicyScreen() {
  const B = ({ children }: { children: React.ReactNode }) => <b className="text-white">{children}</b>;
  return (
    <Page title="Privacy Policy">
      <p>
        This policy explains what information ChessMed Academy ("ChessMed", "we") collects through chessmed.com and the ChessMed
        app, how we use it, and the choices you have. Many of our users are children, so we ask parents and guardians to read
        this policy with them.
      </p>
      <Section heading="Information we collect">
        <List items={[
          <><B>Account details:</B> username, name, email address and, if you sign in with Google, your Google profile name, email and photo. Passwords are handled by Google Firebase Authentication; we never see them.</>,
          <><B>Phone number:</B> used to verify new accounts with a one-time SMS code. It is stored privately and is not shown to other users.</>,
          <><B>Optional profile details:</B> such as full name, age and country, if you provide them.</>,
          <><B>Learning and game activity:</B> puzzles and quizzes attempted, XP points, streaks, game results and leaderboard positions.</>,
          <><B>Past reward deliveries:</B> if you claimed a physical reward before 24 November 2026, the name, postal address and phone number you gave us. ChessMed no longer gives physical prizes; rewards are virtual titles and badges.</>,
          <><B>Class and tournament enquiries:</B> parent and student names, phone number, email, student age, chess level, country and any message you send us.</>,
          <><B>Payments on our website:</B> handled by Razorpay. We receive confirmation of the payment but never your card or bank details.</>,
          <><B>Usage information:</B> we use Google Analytics to understand how the website is used (for example pages visited, device type and approximate location). This uses cookies or similar technology.</>,
          <><B>App notifications:</B> if you allow notifications in the app, we store a device token so we can send you reminders.</>,
        ]} />
      </Section>
      <Section heading="How we use information">
        <List items={[
          'To create and run your account, games, streaks, XP and leaderboards.',
          'To verify accounts and prevent cheating, spam and abuse.',
          'To deliver rewards you claim.',
          'To reply to enquiries, arrange trial classes and run classes and tournaments you sign up for.',
          'To send service messages such as verification codes, confirmations and reminders, and newsletters only if you subscribe.',
          'To understand how ChessMed is used and improve it.',
        ]} />
        <p>We do not sell personal information, and we do not currently show third-party advertising.</p>
      </Section>
      <Section heading="What other users can see">
        <p>Your username, XP, streaks and rank can appear on leaderboards that other players can see. Please choose a username that does not include a child's full name.</p>
      </Section>
      <Section heading="Who we share information with">
        <p>We share information only with services that help us run ChessMed, and only as needed:</p>
        <List items={[
          'Google (Firebase, Google Cloud hosting, Google Analytics and SMS verification).',
          'Razorpay, for payments made on our website.',
          'Our email provider, to send emails.',
          'Courier companies, to deliver rewards.',
          'Lichess, when you take part in a tournament held there.',
        ]} />
        <p>We may also disclose information if the law requires it.</p>
      </Section>
      <Section heading="Children">
        <p>ChessMed is made for children to use with their parents' or guardians' permission. If you are under 18, please ask a parent or guardian before creating an account or sharing personal details such as a phone number or address. Parents can contact us at any time to see, correct or delete their child's information.</p>
      </Section>
      <Section heading="How long we keep information">
        <p>We keep account information while the account is active. When an account is deleted, its profile and game activity are deleted. We may keep records of website payments, orders and reward deliveries for as long as needed for accounting and legal reasons.</p>
      </Section>
      <Section heading="Your choices and rights">
        <List items={[
          'You can ask to see, correct or delete your information.',
          'You can delete your account at any time in the app (bottom of your Profile → Delete account), or on the Delete Account page of our website.',
          'You can turn off app notifications in your phone settings.',
          'You can unsubscribe from newsletters using the link in any newsletter email.',
        ]} />
      </Section>
      <Section heading="Security">
        <p>We store information with Google Cloud and Firebase and limit who can access it. No online service can be completely secure, but we work to protect your information.</p>
      </Section>
      <Section heading="Changes to this policy">
        <p>If we change this policy, we will update the date at the top of this page.</p>
      </Section>
      <Section heading="Contact us"><Contact /></Section>
    </Page>
  );
}

export function RewardsRulesScreen() {
  return (
    <Page title="XP Titles Rules">
      <p>ChessMed players earn XP points by learning and playing, and unlock titles that show before their name when their XP reaches set milestones, plus badges such as Daily Champion. All rewards are virtual. These rules explain how it works.</p>
      <p><b className="text-white">No physical prizes:</b> from 24 November 2026, ChessMed no longer gives physical prizes (such as medals, wristbands or chess sets) or coupons for XP, streaks or leaderboard places. Rewards are virtual titles and badges only. If you claimed a physical prize before this date, please contact us about it.</p>
      <Section heading="1. Free to take part">
        <p>No purchase or payment is needed to earn XP or titles. XP is only earned by playing and learning on ChessMed, and it can never be bought.</p>
      </Section>
      <Section heading="2. Earning XP">
        <p>You earn XP for activities such as solving daily puzzles, completing quizzes, playing games, keeping your daily streak and taking part in free events. The amount of XP for each activity is shown in ChessMed and may change over time.</p>
      </Section>
      <Section heading="3. The titles">
        <List items={[
          'Cookie Master (CM): unlocks at 5,000 XP.',
          'Fun Master (FM): unlocks at 15,000 XP.',
          'International Master (IM): unlocks at 25,000 XP.',
          'Grandmaster (GM): unlocks at 50,000 XP.',
          'Super Grandmaster (Super GM): unlocks at 100,000 XP.',
        ]} />
      </Section>
      <Section heading="4. Unlocking a title">
        <List items={[
          'When your XP reaches a title\'s XP, the title unlocks by itself. There is nothing to claim.',
          'Unlocking a title does not use up any XP. XP is never taken away in the app.',
          'Every game in the app is free to play. There are no entry fees.',
          'Titles are permanent. You can earn several; your highest title is shown before your name, for example on the leaderboard and your profile.',
          'Each title comes with a personal certificate with your name, which you can view, save or share from Profile > My certificates.',
          'Guest accounts can unlock titles too, but sign in with Google or email to keep your XP and titles safe.',
        ]} />
      </Section>
      <Section heading="5. Daily Champion badge">
        <List items={[
          'Each day (India time, resetting at midnight IST), the player who earns the most XP that day gets the Daily Champion badge on their profile.',
          'The badge is virtual. It does not use up XP and has no cash value.',
          'Winners are worked out by ChessMed and the badge may take a little while to appear after midnight.',
        ]} />
      </Section>
      <Section heading="6. Fair play">
        <List items={[
          'One account per person.',
          'XP gained by cheating, using chess engines or bots, or using several accounts may be removed, and titles or badges earned with it may be taken away.',
        ]} />
      </Section>
      <Section heading="7. General">
        <List items={[
          'Titles, badges and XP are for fun inside ChessMed. They have no cash value and cannot be exchanged for money, goods or anything outside the app, or moved to another account.',
          'ChessMed titles are not official chess titles (such as FIDE titles).',
          'We may change the titles, their XP or these rules, and will update this page when we do.',
          'Google is not a sponsor of, and is not responsible for, ChessMed XP, titles or badges.',
        ]} />
      </Section>
      <Section heading="Questions"><Contact /></Section>
    </Page>
  );
}

export function DeleteAccountInfoScreen() {
  const navigate = useNavigate();
  const { user, logout } = usePlayAuth();
  const [open, setOpen] = useState(false);
  const canDelete = !!user && !user.isAnonymous;
  return (
    <Page title="Delete Your Account">
      <Section heading="What gets deleted">
        <List items={[
          'Your login and profile (username, name, email, age and country).',
          'Your verified phone number.',
          'Your XP, streaks, puzzle and quiz history, game activity and leaderboard entries.',
        ]} />
        <p>Records of website payments, orders and reward deliveries may be kept for accounting and legal reasons. Deleting your account cannot be undone, and any unused XP is lost.</p>
      </Section>
      <Section heading="Delete in the ChessMed app">
        <p>Scroll to the bottom of your Profile and tap Delete account{canDelete ? ', or use the button below' : ''}.</p>
        {canDelete && (
          <button
            onClick={() => { haptics.light(); setOpen(true); }}
            className="native-press mt-2 w-full h-12 rounded-xl border border-rose-500/40 text-rose-400 font-semibold flex items-center justify-center gap-2"
          >
            <Trash2 className="w-4 h-4" /> Delete account
          </button>
        )}
      </Section>
      <Section heading="Can't sign in?">
        <p>Send a deletion request from the email address or phone number linked to the account, and we will delete it within 30 days.</p>
        <Contact />
      </Section>
      <DeleteAccountSheet
        open={open}
        onClose={() => setOpen(false)}
        onDeleted={async () => { await logout(); setOpen(false); navigate('/', { replace: true }); }}
      />
    </Page>
  );
}
