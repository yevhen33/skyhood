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
  soon: 'This section is being built.'
};

export type Messages = typeof en;
