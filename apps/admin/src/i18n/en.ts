import { plural } from './plural';

export const en = {
  admin: 'Admin',
  skipToContent: 'Skip to content',
  sections: 'Sections',
  nav: {
    overview: 'Overview',
    reports: 'Reports',
    users: 'Users',
    news: 'News',
    messages: 'Messages',
    log: 'Action log'
  },
  roles: { moderator: 'Moderator', admin: 'Admin' },
  withSecondFactor: 'signed in with 2FA',
  signOut: 'Sign out',
  theme: { legend: 'Theme', light: 'Light', dark: 'Dark', system: 'System' },
  signIn: {
    title: 'Staff sign-in',
    lead: 'Only moderators and admins can open the panel. After Google you will need a code from an authenticator app.',
    google: 'Continue with Google',
    failed: 'Signing in failed. Try again.'
  },
  mfa: {
    setupTitle: 'Set up two-factor sign-in',
    setupLead:
      'Staff sign in with a second factor. Install an authenticator app, such as Google Authenticator, 1Password or Aegis, and add Skyhood to it.',
    start: 'Show the QR code',
    qr: 'QR code for the authenticator app',
    secret: 'Or enter this key by hand',
    verifyTitle: 'Enter your code',
    verifyLead: 'Open your authenticator app and enter the 6-digit code for Skyhood.',
    code: 'Code',
    codeHint: '6 digits',
    confirm: 'Confirm',
    wrongCode:
      'This code did not work. Check that the time on your phone is right and try the next code.',
    failed: 'Something went wrong. Try again.'
  },
  noAccess: {
    title: 'No access',
    lead: 'This account is not an active moderator or admin. Sign out and use a staff account, or ask an admin for a role.'
  },
  reports: {
    newBadge: (count: number) => `, ${count} new`,
    lead: 'Newest first. Moderators see the reason and the note, but no conversation: nobody keeps one.',
    tabsLabel: 'Report status',
    tabs: { new: 'New', in_progress: 'In progress', closed: 'Closed' },
    columns: { person: 'Reported person', reason: 'Reason', count: 'Reports', when: 'When' },
    empty: {
      new: 'No new reports.',
      in_progress: 'Nobody is working on reports right now.',
      closed: 'No closed reports yet.'
    },
    choose: 'Choose a person to see their reports and decide.',
    reasons: {
      spam: 'Spam or ads',
      harassment: 'Insults',
      impersonation: 'Pretends to be someone else',
      inappropriate: 'Offensive name',
      other: 'Something else'
    },
    reportCount: (count: number) =>
      plural('en', count, { one: '1 report', other: `${count} reports` }),
    accountSince: (date: string) => `account since ${date}`,
    deletedAccount: 'Deleted account',
    notesTitle: 'Notes from the reporters',
    noNote: 'No note.',
    noEvidence:
      'Reports carry no messages or screenshots: nobody stores conversations. Decide by the profile and the notes.',
    decisionTitle: 'Decision',
    decisions: {
      no_violation: 'No violation',
      hide_name: 'Hide name',
      suspend: 'Suspend',
      ban: 'Ban'
    },
    daysTitle: 'For how long',
    days: (count: number) => plural('en', count, { one: '1 day', other: `${count} days` }),
    reasonLabel: 'Reason for the log',
    reasonHint: 'The person does not see it. Other staff do.',
    apply: 'Apply',
    take: 'Take',
    takenBy: (name: string) => `${name} is working on these reports.`,
    takenByYou: 'You are working on these reports.',
    notYourRank:
      'Only an admin can decide on reports about a moderator or an admin, and nobody on reports about themselves.',
    closedBy: (decision: string, name: string, date: string) => `${decision} · ${name} · ${date}`,
    loadFailed: 'The reports did not load. Reload the page in a minute.',
    errors: {
      not_staff: 'Your session no longer has staff access. Sign in again.',
      second_factor_required: 'Sign in again with your authenticator app.',
      not_yourself: 'You cannot decide on reports about yourself.',
      not_allowed: 'Only an admin can decide on reports about a moderator or an admin.',
      person_not_found: 'This account no longer exists.',
      taken_by_someone_else: 'Someone else has taken these reports. Reload the page.',
      no_open_reports: 'These reports are already closed. Reload the page.',
      invalid_decision: 'Choose a decision.',
      invalid_days: 'Choose for how long.',
      reason_required: 'Write the reason for the log.',
      reason_too_long: 'The reason is too long: 500 characters at most.',
      failed: 'That did not work. Try again in a minute.'
    }
  },
  soon: 'This section is being built.'
};

export type Messages = typeof en;
