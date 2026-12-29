import { plural } from './plural';

export const en = {
  admin: 'Admin',
  skipToContent: 'Skip to content',
  sections: 'Sections',
  nav: {
    overview: 'Overview',
    reports: 'Reports',
    sections: 'Forum sections',
    users: 'Users',
    news: 'News',
    newsSections: 'News sections',
    messages: 'Messages',
    newsletter: 'Newsletter',
    log: 'Action log'
  },
  roles: { moderator: 'Moderator', admin: 'Admin' },
  withSecondFactor: 'signed in with 2FA',
  signOut: 'Sign out',
  accountMenu: 'Account menu',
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
    lead: 'Newest first. You see the reason, the note, and only the forum text that was reported. Chats are not stored.',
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
      inappropriate: 'Offensive name or text',
      other: 'Something else'
    },
    reportCount: (count: number) =>
      plural('en', count, { one: '1 report', other: `${count} reports` }),
    accountSince: (date: string) => `account since ${date}`,
    deletedAccount: 'Deleted account',
    notesTitle: 'Notes from the reporters',
    noNote: 'No note.',
    noEvidence:
      'Reports about the person carry no messages: nobody stores chats. Decide by the profile and the notes.',
    contentTitle: 'What was reported, as it was then',
    showAgain: 'Show it again',
    shownAgain: 'It is shown again.',
    decisionTitle: 'Decision',
    decisions: {
      no_violation: 'No violation',
      hide_content: 'Hide what was written',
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
    loadFailed: 'The reports did not load. Reload the page in a minute.'
  },
  users: {
    lead: 'Find a person by username or name, then act on their account.',
    search: 'Username or name',
    searchButton: 'Search',
    results: 'Found people',
    noResults: (query: string) => `Nobody found for “${query}”.`,
    roleNames: { user: 'User', moderator: 'Moderator', admin: 'Admin' },
    status: {
      active: 'Active',
      suspendedUntil: (date: string) => `Suspended until ${date}`,
      banned: 'Banned'
    },
    emailAdminsOnly: 'only admins see the email',
    statusTitle: 'Status',
    counters: {
      reportsAbout: 'Reports about them',
      reportsBy: 'Their reports',
      friends: 'Friends'
    },
    actions: {
      lift: 'Lift restriction',
      hide_name: 'Hide name',
      ban: 'Ban permanently',
      delete: 'Delete account'
    },
    confirm: {
      lift: (name: string) => `Lift the restriction of ${name}?`,
      hide_name: (name: string) => `Hide the name of ${name}?`,
      ban: (name: string) => `Ban ${name} permanently?`,
      delete: (name: string) => `Delete the account of ${name}?`
    },
    effects: {
      lift: 'The person can use their account again at once.',
      hide_name: 'The name is removed. The person can choose a new one.',
      ban: 'The person can no longer use their account or delete it. Staff can lift the ban later.',
      delete:
        'The profile and everything connected to it are deleted at once. This cannot be undone. The log keeps the decision.'
    },
    cancel: 'Cancel',
    logTitle: 'Log',
    logLead: 'Entries cannot be changed or deleted from the panel.',
    accountCreated: 'Account created',
    system: 'System',
    deletedStaff: 'Deleted account',
    longerStays: (label: string) => `${label} (the longer suspension stays)`,
    logActions: {
      take_reports: (count: number) =>
        plural('en', count, { one: 'Took 1 report', other: `Took ${count} reports` }),
      close_reports: (decision: string) => `Closed reports: ${decision}`,
      suspend: (days: number) =>
        plural('en', days, { one: 'Suspended for 1 day', other: `Suspended for ${days} days` }),
      ban: 'Banned',
      lift: 'Lifted the restriction',
      hide_name: 'Hid the name',
      set_role: (role: string) => `Changed the role to ${role}`,
      delete_account: 'Deleted the account',
      show_content: 'Showed hidden forum content again',
      hide_news: (title: string) => `Hid the news: ${title}`,
      unhide_news: (title: string) => `Brought the news back: ${title}`,
      pin_news: (title: string) => `Pinned the news: ${title}`,
      unpin_news: (title: string) => `Unpinned the news: ${title}`,
      open_section: (title: string) => `Opened the section: ${title}`,
      rename_section: (title: string) => `Renamed the section: ${title}`,
      close_section: (title: string) => `Closed the section: ${title}`,
      reopen_section: (title: string) => `Opened the section again: ${title}`,
      decline_section: (title: string) => `Declined the section: ${title}`,
      open_news_section: (title: string) => `Opened the news section: ${title}`,
      rename_news_section: (title: string) => `Renamed the news section: ${title}`,
      close_news_section: (title: string) => `Closed the news section: ${title}`,
      reopen_news_section: (title: string) => `Opened the news section again: ${title}`,
      publish_post: (title: string) => `Published the news: ${title}`,
      edit_post: (title: string) => `Edited the news: ${title}`,
      remove_post: (title: string) => `Removed the news: ${title}`,
      add_feed: (title: string) => `Added the feed: ${title}`,
      remove_feed: (title: string) => `Removed the feed: ${title}`
    },
    roleTitle: 'Role',
    roleLead: 'Only admins change roles. A moderator cannot act on an admin.',
    roleSave: 'Change role',
    profileTitle: 'Profile',
    nameLabel: 'Name',
    noName: 'No name',
    visibilityLabel: 'Who sees the profile',
    visibility: { everyone: 'Everyone', friends: 'Friends', nobody: 'Nobody' },
    lastSignIn: 'Last sign-in',
    never: 'Never',
    emailLabel: 'Email',
    notFound: 'This account does not exist or was deleted.',
    loadFailed: 'The person did not load. Reload the page in a minute.',
    back: 'All users',
    openCard: 'Open the user card'
  },
  news: {
    lead: 'The events people see on the News page now. A decision reaches the site in about 15 minutes, or in up to 75 when it has few visitors.',
    currentTitle: 'On the page now',
    currentLead: 'Pinned events first, then major and recent ones. At most 3 can be pinned.',
    oldPinsTitle: 'Pinned, not in the list above',
    oldPinsLead: 'They still count toward the limit of 3.',
    hiddenTitle: 'Hidden',
    hiddenLead: 'Not on the site. Only staff see the reason.',
    noHidden: 'No hidden events.',
    noEvents: 'The News page has no events right now.',
    feedFailed: 'The news did not load from the site. Reload the page in a minute.',
    notConfigured: 'Set SKYHOOD_WEB_URL to the weather app address to see its news.',
    decisionsFailed: 'The decisions did not load. Reload the page in a minute.',
    types: {
      earthquake: 'Earthquake',
      storm: 'Storm',
      flood: 'Flood',
      wildfire: 'Wildfire',
      volcano: 'Volcano'
    },
    major: 'Major',
    pinned: 'Pinned',
    hiddenSoon: 'Hidden, leaves the site soon',
    source: 'Source',
    decidedBy: (who: string, when: string) => `${who} · ${when}`,
    actions: { pin: 'Pin', hide: 'Hide', unpin: 'Unpin', unhide: 'Bring back' },
    confirm: {
      pin: (title: string) => `Pin “${title}”?`,
      hide: (title: string) => `Hide “${title}”?`,
      unpin: (title: string) => `Unpin “${title}”?`,
      unhide: (title: string) => `Bring back “${title}”?`
    },
    effects: {
      pin: 'The event will soon be at the top of the News page.',
      hide: 'The event will soon leave the News page. You can bring it back.',
      unpin: 'The event will soon take its usual place.',
      unhide: 'The event will soon return to the News page, if its source still has it.'
    }
  },
  overview: {
    lead: 'Totals only, nothing about single people. Updated every time you open the page.',
    loadFailed: 'The overview did not load. Reload the page in a minute.',
    accounts: 'Accounts',
    accountsNew: (week: string, month: string) => `+${week} in 7 days · +${month} in 30`,
    active: 'Active',
    activeSub: (week: string) => `signed in within 30 days · ${week} within 7`,
    reports: 'Reports',
    reportsSub: (fresh: string, taken: string) => `${fresh} new · ${taken} in progress`,
    restricted: 'Restricted',
    restrictedSub: 'suspended or banned now',
    messages: 'Messages',
    messagesSub: 'new, waiting to be read',
    signupsTitle: 'Sign-ups by day',
    signupsLead: 'The last 30 days, UTC.',
    signupsDay: (day: string, count: string) => `${day}: ${count}`,
    open: 'Open'
  },
  forumSections: {
    lead: 'People suggest sections, and an admin decides. A section appears on the forum once it is open.',
    adminsOnly: 'Only admins decide about sections.',
    tabsLabel: 'Sections by status',
    tabs: { new: 'New', open: 'On the forum', declined: 'Declined' },
    newCount: (count: number) =>
      plural('en', count, { one: '1 new suggestion', other: `${count} new suggestions` }),
    empty: { new: 'No new suggestions.', declined: 'Nothing was declined.' },
    loadFailed: 'The sections did not load. Reload the page in a minute.',
    same: (count: number) =>
      plural('en', count, {
        one: '1 more person asks for the same',
        other: `${count} more people ask for the same`
      }),
    names: { en: 'Name in English', uk: 'Name in Ukrainian', ru: 'Name in Russian' },
    answer: 'Answer to the author, if you decline',
    answerHint: 'The author sees it among their conversations.',
    answered: 'Answer',
    open: 'Open the section',
    decline: 'Decline',
    threads: (count: number) =>
      plural('en', count, { one: '1 conversation', other: `${count} conversations` }),
    closed: 'Closed',
    add: 'New section',
    rename: 'Rename',
    renameTitle: (name: string) => `Rename “${name}”`,
    save: 'Save',
    actions: { close: 'Close', reopen: 'Open again' },
    confirm: {
      close: (name: string) => `Close “${name}”?`,
      reopen: (name: string) => `Open “${name}” again?`
    },
    effects: {
      close: 'Nobody can start a conversation there any more. The ones it has stay readable.',
      reopen: 'The section is on the forum again, and people can write there.'
    }
  },
  newsSections: {
    lead: 'What you add here is on the News page in up to 15 minutes, for everyone. An empty section is not shown.',
    postTitle: 'Title',
    postBody: 'Text',
    postUrl: 'Link, if there is one',
    write: 'Write news',
    publish: 'Publish',
    edit: 'Edit',
    editTitle: 'Edit the news',
    save: 'Save',
    remove: 'Remove',
    removePostEffect: 'The news disappears from the site and cannot be brought back.',
    removeFeedEffect: 'Its headlines disappear from the site.',
    emptySection: 'Nothing here yet.',
    addFeed: 'Add a site',
    feedLead: 'The News page shows only headlines with links to the site.',
    feedName: 'Name of the site',
    feedUrl: 'Address of its RSS or Atom feed',
    feedTerms: 'Page with its terms',
    feedTermsHint: 'Read them first: the site has to allow showing its headlines.',
    terms: 'Terms',
    broken: 'Does not answer',
    writeTitle: (name: string) => `News in “${name}”`,
    removeTitle: (name: string) => `Remove “${name}”?`,
    effects: {
      close: 'The section and its news disappear from the News page.',
      reopen: 'The section and its news are on the News page again.'
    }
  },
  inbox: {
    lead: 'Feedback and ideas from the forms on the site. Only admins see them. A message is deleted 90 days after it arrives unless you keep it.',
    adminsOnly: 'Only admins read messages: they contain email addresses.',
    tabsLabel: 'Messages by status',
    pagesLabel: 'Pages of messages',
    tabs: { new: 'New', read: 'Read', archived: 'Archive' },
    newCount: (count: number) =>
      plural('en', count, { one: '1 new message', other: `${count} new messages` }),
    empty: {
      new: 'No new messages.',
      read: 'No read messages.',
      archived: 'The archive is empty.'
    },
    loadFailed: 'The messages did not load. Reload the page in a minute.',
    kinds: { feedback: 'Feedback', idea: 'Idea' },
    ratings: { 'very-good': 'Very good', good: 'Good', bad: 'Bad', 'very-bad': 'Very bad' },
    kept: 'Kept',
    keptUntilDeleted: 'Kept until you delete it',
    deletedOn: (date: string) => `Deleted on ${date}`,
    noText: 'No message, only the rating.',
    reply: 'Reply',
    intents: {
      read: 'Mark read',
      unread: 'Mark unread',
      archive: 'Archive',
      restore: 'Back to read',
      keep: 'Keep',
      unkeep: "Don't keep",
      delete: 'Delete'
    },
    deleteTitle: (name: string) => `Delete the message from ${name}?`,
    deleteEffect:
      'It is deleted at once and cannot be brought back. The email notice stays in the mailbox.'
  },
  log: {
    lead: 'Every decision by moderators and admins, newest first. Entries cannot be changed or deleted from the panel. Times and days are in Kyiv time.',
    filters: 'Filters',
    staff: 'Staff member',
    person: 'Person',
    personHint: 'Username',
    action: 'Action',
    from: 'From',
    to: 'To',
    all: 'All',
    show: 'Show',
    reset: 'Reset',
    actionNames: {
      close_reports: 'Reports closed',
      take_reports: 'Reports taken',
      suspend: 'Suspension',
      ban: 'Ban',
      lift: 'Restriction lifted',
      hide_name: 'Name hidden',
      set_role: 'Role changed',
      delete_account: 'Account deleted',
      show_content: 'Forum content shown again',
      hide_news: 'News hidden',
      unhide_news: 'News brought back',
      pin_news: 'News pinned',
      unpin_news: 'News unpinned',
      open_section: 'Section opened',
      rename_section: 'Section renamed',
      close_section: 'Section closed',
      reopen_section: 'Section opened again',
      decline_section: 'Section declined',
      open_news_section: 'News section opened',
      rename_news_section: 'News section renamed',
      close_news_section: 'News section closed',
      reopen_news_section: 'News section opened again',
      publish_post: 'News published',
      edit_post: 'News edited',
      remove_post: 'News removed',
      add_feed: 'Feed added',
      remove_feed: 'Feed removed'
    },
    columns: {
      when: 'When',
      action: 'Action',
      staff: 'Staff member',
      person: 'Person',
      reason: 'Reason'
    },
    noReason: 'No reason',
    empty: 'No entries match these filters.',
    personUnknown: (username: string) => `Nobody has the username @${username}.`,
    older: 'Older',
    newest: 'Newest',
    allOfPerson: 'The whole log about this person',
    loadFailed: 'The log did not load. Reload the page in a minute.'
  },
  newsletter: {
    lead: 'News by email for people who turned it on on their account page. Written in three languages; everyone gets theirs.',
    adminsOnly: 'Only admins can write newsletters.',
    loadFailed: 'The newsletters did not load. Reload the page.',
    subscribers: (count: number) =>
      count === 1 ? '1 person gets the news now.' : `${count} people get the news now.`,
    startEffect: (count: number) =>
      `It goes to everyone who agreed (now: ${count}), up to 50 a day. This can’t be stopped or taken back.`,
    sentTitle: 'Sent',
    progress: (sent: number, recipients: number) => `sent ${sent} of ${recipients}`,
    form: {
      title: 'Draft',
      languages: { en: 'English', uk: 'Ukrainian', ru: 'Russian' },
      subject: 'Subject',
      body: 'Text',
      bodyHint: 'An empty line starts a new paragraph. Addresses with https:// become links.',
      intents: { save: 'Save draft', test: 'Save and send me a test', start: 'Send to everyone' },
      done: {
        save: 'The draft is saved.',
        test: 'Three emails, one per language, are on their way to you.'
      },
      startTitle: 'Send to everyone?'
    }
  },
  actionErrors: {
    not_staff: 'Your session no longer has staff access. Sign in again.',
    second_factor_required: 'Sign in again with your authenticator app.',
    not_yourself: 'You cannot act on yourself.',
    not_allowed: 'Only an admin can act on a moderator, and nobody on another admin.',
    person_not_found: 'This account no longer exists.',
    taken_by_someone_else:
      'Someone else is working on reports about this person: see “In progress”.',
    already_banned: 'The person is already banned. Lift the ban first to suspend them.',
    no_reported_content: 'No reported text to hide. Reload the page.',
    not_found: 'It is not hidden any more, or was deleted.',
    no_open_reports: 'These reports are already closed. Reload the page.',
    invalid_decision: 'Choose a decision.',
    invalid_days: 'Choose for how long.',
    reason_required: 'Write the reason for the log.',
    reason_too_long: 'The reason is too long: 500 characters at most.',
    nothing_to_lift: 'There is no restriction to lift. Reload the page.',
    invalid_role: 'Choose a role.',
    role_unchanged: 'The person already has this role.',
    last_admin: 'This is the last admin. Make someone else an admin first.',
    invalid_event: 'This event cannot be read. Reload the page.',
    too_many_pinned: 'At most 3 events can be pinned. Unpin one first.',
    no_decision: 'This decision is already gone. Reload the page.',
    message_not_found: 'This message is already gone. Reload the page.',
    invalid_status: 'That did not work. Reload the page.',
    invalid_newsletter: 'Fill in the subject and the text in every language.',
    test_first: 'First send yourself a test of exactly these texts and wait for all three emails.',
    no_subscribers: 'Nobody has turned the news on yet.',
    invalid_section_names: 'A name in every language, from 2 to 40 characters.',
    section_exists: 'There is already a section with one of these names.',
    section_not_found: 'This section has changed. Reload the page.',
    suggestion_not_found: 'This suggestion is already answered or taken back. Reload the page.',
    invalid_post: 'A title and a text in every language: up to 120 and 600 characters.',
    invalid_link: 'The link must start with https:// and lead to a page.',
    invalid_feed: 'The name of the site must have 2 to 40 characters.',
    post_not_found: 'This news is already removed. Reload the page.',
    feed_not_found: 'This feed is already removed. Reload the page.',
    feed_exists: 'This feed is already added.',
    too_many_feeds: 'No more than 10 feeds. Remove one first.',
    failed: 'That did not work. Try again in a minute.'
  }
};

export type Messages = typeof en;
