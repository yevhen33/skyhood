import { STATIC_PAGES } from '../../config/pageHead.js';
import { page } from './page.js';

/** Texts of the chat and the secondary pages (News, About, Privacy, 404…). They load with those. */
export const enPages = {
  chat: {
    someone: 'A friend',
    request: {
      title: (name: string) => `${name} wants to chat`,
      text: 'Only the two of you see this chat, and nothing is saved.',
      address: 'You usually connect directly, so your friend can learn your IP address.',
      accept: 'Accept',
      decline: 'Decline'
    },
    outgoing: {
      waiting: (name: string) => `Waiting for ${name} to answer…`,
      cancel: 'Cancel',
      declined: (name: string) => `${name} declined.`,
      timeout: (name: string) => `${name} did not answer.`,
      unavailable: (name: string) => `${name} is not available right now.`,
      tooMany: 'Too many requests. Try again in a minute.'
    },
    connected: {
      title: (name: string) => `Chat with ${name}`,
      connecting: 'Connecting…',
      reconnecting: 'Connection lost. Trying to reconnect…',
      failed: 'Could not connect. Try again later.',
      unverified:
        'The chat was stopped: we could not check that no one is in the middle. Update Skyhood on both devices and try again.',
      closed: 'The connection ended.',
      close: 'Close'
    },
    safety: {
      label: 'Safety code',
      hint: 'Name the pictures to each other by phone or in person, not in this chat. If they are the same, in the same order, no one is in the middle.',
      // In the order of SAFETY_EMOJI (lib/safetyCode.ts).
      pictures:
        'dog cat mouse rabbit fox bear panda lion pig frog monkey chicken penguin owl horse bee butterfly snail turtle snake octopus crab fish elephant camel cactus tree sunflower mushroom moon star fire snowman rainbow apple banana lemon grapes watermelon cherries strawberry carrot corn pizza cheese cake car bicycle train rocket sailboat anchor castle key bell lamp camera clock book gift balloon ball guitar crown'.split(
          ' '
        )
    },
    relay: {
      label: 'Hide my IP address',
      missing:
        'Hiding your IP address needs a relay, and there is none right now. Turn this off to connect directly.',
      hint: 'Connect only through a relay, so the other person never sees your address. Applies to your next chat.'
    },
    window: {
      log: (name: string) => `Chat with ${name}`,
      empty: 'Say hello. Messages are not saved anywhere.',
      typing: (name: string) => `${name} is typing…`,
      placeholder: 'Write a message',
      send: 'Send',
      end: 'End',
      photo: 'Photo',
      you: 'You',
      seen: 'Seen',
      minimize: 'Minimize'
    },
    bubble: {
      open: (name: string) => `Open the chat with ${name}`
    },
    photo: {
      attach: 'Send a photo',
      errors: {
        type: 'That file is not an image.',
        too_big: 'That photo is too large to send.',
        failed: 'Could not prepare that photo.'
      }
    }
  },
  about: {
    meta: page(STATIC_PAGES['/about']),
    title: 'About the app',
    lead: 'Skyhood shows the weather where you are right now and lets you check any city in the world. It started as a learning project and now runs on free, open weather data.',
    features: {
      result: {
        title: 'Accurate forecasts',
        text: 'Current conditions and up to 14 days ahead from Open-Meteo, built on national weather services.'
      },
      security: {
        title: 'Private by design',
        text: 'No accounts, no cookies and no ad tracking. Only your approximate location (rounded to about 1 km) is sent to the weather and city-name services, and this site has no database.',
        textWithMonitoring:
          'No accounts, no cookies and no ad tracking. Only your approximate location (rounded to about 1 km) is sent to the weather and city-name services. Anonymous error reports help us fix bugs.',
        textWithAccounts:
          'Weather and news work without an account, and there are no cookies and no ad tracking. Only your approximate location (rounded to about 1 km) is sent to the weather and city-name services. An optional account keeps only what it needs, and you can delete it.'
      },
      tool: {
        title: 'Made for every screen',
        text: 'Phone, tablet and computer, light and dark themes, full keyboard and screen reader support.'
      }
    },
    account: {
      title: 'Your account',
      text: 'Free and optional. Add friends, get weather warnings and see the same cities on all your devices.',
      link: 'Open the account'
    },
    chat: {
      title: 'Chat with friends',
      text: 'Write to a friend who is online right now. Only the two of you can read the messages, and nothing is stored.'
    },
    faq: {
      title: 'Questions and answers',
      items: [
        {
          id: 'data',
          question: 'Where does the weather come from?',
          answer:
            'From Open-Meteo, which brings together the forecasts of national weather services. The current weather is updated every 15 minutes.',
          withAccounts: ''
        },
        {
          id: 'accuracy',
          question: 'How accurate is the forecast?',
          answer:
            'The next two or three days are usually reliable. Further than a week ahead, take it as a trend, not a promise. In dangerous weather, follow the official warnings of your country.',
          withAccounts: ''
        },
        {
          id: 'price',
          question: 'Is it free, and do I need an account?',
          answer: 'Skyhood is free, and the weather and news work without an account.',
          withAccounts:
            'It is only for extras: friends and chat, weather alerts and the same cities on all your devices.'
        },
        {
          id: 'location',
          question: 'What happens to my location?',
          answer:
            'The browser shares it only if you allow it. We round it to about 1 km, use it for the forecast and never store it on our side.',
          withAccounts: ''
        }
      ]
    },
    contactTitle: 'Contact us',
    contactLead:
      'Found a bug, missing a feature or just want to say hi? Your message goes straight to the author.',
    projectLinksTitle: 'Open source on GitHub',
    sourceCode: 'Source code',
    reportIssue: 'Report an issue'
  },

  rainMapScreen: {
    label: (city: string) => `Precipitation around ${city}`,
    now: 'Now',
    open: (time: string) => `Open the precipitation map. Shown: ${time}`,
    close: 'Close',
    hour: 'Hour',
    play: 'Play',
    pause: 'Pause',
    notRadar: 'Forecast, not a radar',
    light: 'Light',
    heavy: 'Heavy',
    failed: 'The precipitation for this hour did not load.'
  },

  usualDay: {
    today: "Today's high",
    usually: 'Usually',
    range: (low: string, high: string) => `from ${low} to ${high}`,
    about: (first: number, last: number) =>
      `The highest temperature of the day, compared with the same two weeks in ${first}–${last}. Half of those days were within the usual range.`,
    pictureLabel: 'Picture to share',
    caption: (today: string, mean: string) => `Up to ${today} today, usually about ${mean}`,
    share: 'Share the picture',
    save: 'Save the picture',
    failed: 'Could not make the picture. Please try again later.'
  },

  otherCities: {
    nearby: 'Weather in nearby cities',
    popular: 'Weather in popular cities',
    all: 'All cities',
    ukraine: 'Ukraine',
    world: 'World'
  },

  news: {
    meta: page(STATIC_PAGES['/news']),
    title: 'World news',
    lead: 'Strong earthquakes, hurricanes, floods, wildfires and volcanic eruptions around the world, droughts and the state of El Niño.',
    eventsLabel: 'Events',
    where: 'Where',
    worldwide: 'Worldwide',
    radius: 'Distance',
    away: (distance: string) => `${distance} away`,
    nothingNear: (distance: string, place: string) =>
      `Nothing within ${distance} of this place: ${place}.`,
    showWorldwide: 'Show worldwide',
    locationTitle: 'Your location is needed',
    locationText:
      'It stays in your browser. You can also pick a city: the list has your favorites and the ones you viewed.',
    nearbyTitle: 'Near here',
    nearbyLink: 'All nearby events',
    filterLabel: 'Kind of news',
    latestTitle: 'Latest news',
    otherSites: 'From other sites',
    readMore: 'Read more',
    discuss: 'Discuss on the forum',
    filters: {
      all: 'All',
      earthquake: 'Earthquakes',
      storm: 'Storms',
      flood: 'Floods',
      wildfire: 'Wildfires',
      volcano: 'Volcanoes'
    },
    titles: {
      earthquake: (magnitude: string) => `Earthquake, magnitude ${magnitude}`,
      storm: (name: string) => `Tropical cyclone ${name}`,
      flood: 'Flood',
      wildfire: (area: string) => `Wildfire, ${area}`,
      volcano: (name: string) => `Eruption: ${name}`
    },
    since: (date: string) => `since ${date}`,
    andMore: (list: string, count: number) => `${list} and ${count} more`,
    hectares: 'ha',
    acres: 'ac',
    major: 'Major',
    maxWind: (speed: string) => `wind up to ${speed}`,
    oceans: {
      northAtlantic: 'North Atlantic',
      southAtlantic: 'South Atlantic',
      eastPacific: 'Eastern Pacific',
      westPacific: 'Western Pacific',
      southPacific: 'South Pacific',
      northIndian: 'North Indian Ocean',
      southIndian: 'South Indian Ocean'
    },
    none: {
      all: 'No major events right now.',
      earthquake: 'No strong earthquakes in the last week.',
      storm: 'No hurricanes or typhoons right now.',
      flood: 'No major floods right now.',
      wildfire: 'No large wildfires right now.',
      volcano: 'No new eruptions in the last two weeks.'
    },
    updated: (ago: string) => `Updated ${ago}`,
    loading: 'Loading news…',
    failedTitle: "Couldn't load the news",
    failedText: 'The sources are not answering right now. Please try again in a few minutes.',
    offline: 'The news will load once you are back online.',
    missingTitle: 'Some events are missing',
    missing: {
      earthquakes: 'The earthquake service is not answering right now.',
      stormsAndVolcanoes: 'The storm and volcano service is not answering right now.',
      enso: 'The El Niño service is not answering right now.',
      // Often only a part of it failed, so it doesn't say that the service is down.
      gdacs: 'Some floods, wildfires and droughts may be missing right now.'
    },
    drought: {
      title: 'Severe drought',
      text: 'A long lack of rain that harms crops. Each one lasts for months.'
    },
    regions: {
      northernAfrica: 'North Africa',
      westernAfrica: 'West Africa',
      middleAfrica: 'Central Africa',
      easternAfrica: 'East Africa',
      southernAfrica: 'Southern Africa',
      northernAmerica: 'North America',
      centralAmerica: 'Central America',
      caribbean: 'Caribbean',
      southAmerica: 'South America',
      centralAsia: 'Central Asia',
      easternAsia: 'East Asia',
      southEasternAsia: 'Southeast Asia',
      southernAsia: 'South Asia',
      westernAsia: 'Western Asia',
      easternEurope: 'Eastern Europe',
      northernEurope: 'Northern Europe',
      southernEurope: 'Southern Europe',
      westernEurope: 'Western Europe',
      australiaAndNewZealand: 'Australia and New Zealand',
      melanesia: 'Melanesia',
      micronesia: 'Micronesia',
      polynesia: 'Polynesia'
    },
    enso: {
      title: 'El Niño and La Niña',
      active: { elNino: 'El Niño is here', laNina: 'La Niña is here' },
      watch: { elNino: 'El Niño may develop', laNina: 'La Niña may develop' },
      neutral: 'Neither of them now',
      effects: {
        elNino:
          'Warmer water than usual in the tropical Pacific. It often brings drought to Indonesia and Australia, heavy rain to Peru and Ecuador, and a warmer year for the whole planet.',
        laNina:
          'Colder water than usual in the tropical Pacific. It often brings heavy rain to Indonesia and Australia, drought to the south of the US, and more hurricanes in the Atlantic.',
        neutral:
          'The water in the tropical Pacific is about as warm as usual, so it does not push the weather either way.'
      },
      report: (date: string) => `NOAA report, ${date}`
    },
    gdacs: {
      lead: 'Floods, wildfires and droughts:',
      license: 'license',
      changes: 'We choose the events, translate the country names and shorten the descriptions.'
    },
    notWarning:
      'This is not an official warning service. In danger, follow your local authorities.',
    sources:
      'Earthquakes: U.S. Geological Survey. Storms and volcanoes: NASA EONET, with volcano data from the Smithsonian Global Volcanism Program. El Niño: NOAA Climate Prediction Center. Places of earthquakes and volcanoes are in English, as the sources give them.'
  },

  notFound: {
    meta: {
      title: 'Page not found',
      description: 'This page does not exist. Search for a city or go back home.'
    },
    title: 'Page not found',
    lead: 'There is nothing at this address. Error 404.'
  },

  forms: {
    fullName: 'Full name',
    emailNoteBefore: 'This goes straight to the author. See the ',
    emailNoteLink: 'privacy page',
    emailNoteAfter: ' for details.',
    send: 'Send',
    sending: 'Sending…',
    sendFailed: {
      title: "Couldn't send your message",
      text: 'Your text is still here. Check your connection and try again in a few minutes.'
    },
    tooMany: {
      title: 'Too many messages for now',
      text: 'Your text is still here. Please try again later.'
    },
    validation: {
      nameTooShort: 'Please enter at least 2 characters',
      emailRequired: 'Email is required',
      emailInvalid: 'Enter a valid email address',
      ratingRequired: 'Please choose a rating',
      messageTooShort: 'Message should be at least 10 characters',
      termsRequired: 'You need to accept the privacy policy',
      ideaTooShort: 'Please enter at least 5 characters',
      tooLong: 'This text is too long'
    },
    feedback: {
      title: 'Leave feedback',
      email: 'Email',
      rating: 'How would you rate the app?',
      ratings: { 'very-good': 'Very good', good: 'Good', bad: 'Bad', 'very-bad': 'Very bad' },
      message: 'Your message',
      messagePlaceholder: 'Write a few words',
      messageHint: 'Optional, at least 10 characters.',
      termsBefore: 'I agree with the ',
      termsLink: 'privacy policy',
      sent: 'Thank you! Your feedback has been sent.'
    },
    idea: {
      title: 'Share your ideas',
      idea: 'Your idea',
      ideaPlaceholder: 'What is missing in the app?',
      sent: 'Thanks! Your idea has been sent.'
    }
  },

  account: {
    meta: { title: 'Your account', description: 'Sign in to Skyhood and manage your profile.' },
    title: 'Your account',
    lead: 'An account is optional: weather and news work without it.',
    loading: 'Loading your account…',
    failed: "That didn't work. Check your connection and try again in a few minutes.",
    signInText: 'Google tells us your name and email. Other people never see your email.',
    privacyLink: 'What we store',
    termsBefore: 'By signing in, you confirm that you are at least 16 and accept the ',
    termsLink: 'terms of use',
    termsAfter: '.',
    signIn: 'Continue with Google',
    signInFailed: 'You are not signed in. Please try again.',
    profileTitle: 'Profile',
    settings: {
      meta: {
        title: 'Account settings',
        description: 'Your avatar, notifications and privacy in Skyhood.'
      },
      title: 'Settings',
      lead: 'Avatar, notifications, privacy and the account itself.'
    },
    sections: 'Account sections',
    avatarTitle: 'Avatar',
    avatarPreview: 'Preview',
    avatarCharacter: 'Character',
    avatarBackground: 'Background',
    avatarInitials: 'Back to initials',
    avatarSave: 'Save avatar',
    avatarCharacters: {
      smile: 'Smiling',
      wink: 'Winking',
      calm: 'Calm',
      sleep: 'Sleepy',
      surprise: 'Surprised',
      cool: 'Cool',
      happy: 'Happy',
      shy: 'Shy'
    },
    avatarColors: {
      blue: 'Blue',
      amber: 'Amber',
      green: 'Green',
      navy: 'Navy',
      red: 'Red',
      violet: 'Violet',
      sky: 'Sky blue',
      orange: 'Orange'
    },
    friendsTitle: 'Friends',
    forumTitle: 'Forum',
    displayName: 'Name',
    username: 'Username',
    usernameHint: 'Friends find you by it. 3 to 20 characters: Latin letters, digits and _',
    visibility: 'Who can see your profile',
    visibilities: { everyone: 'Everyone signed in', friends: 'Friends' },
    alerts: {
      title: 'Weather warnings',
      text: 'They come to your phone or computer even when Skyhood is closed.',
      kindsTitle: 'What about',
      kindsWindow: 'What to warn about',
      kinds: { storm: 'Storm', wind: 'Strong wind', heat: 'Heat', frost: 'Frost', rain: 'Rain' },
      kindHints: {
        storm: 'when it is likely in the next 12 hours',
        wind: (speed: string) => `gusts from ${speed}, if that is unusual for the city`,
        heat: (temperature: string) => `from ${temperature}, if that is unusual for the city`,
        frost: 'the first one, or an unusually hard one',
        rain: 'any noticeable rain'
      },
      noKinds: 'Nothing chosen: no warnings will come',
      placesTitle: 'Cities',
      placesHint: (count: number) => `Up to ${count} cities.`,
      swipeHint: 'Swipe a city to the left to delete it.',
      remove: 'Delete',
      removeCity: (city: string) => `Delete ${city}`,
      noPlaces: 'Choose at least one city',
      search: 'Find another city',
      searching: 'Searching…',
      notFound: 'No such city found',
      searchFailed: 'The search is not answering. Try again later.',
      quietTitle: 'Do not disturb',
      quietFrom: 'From',
      quietTo: 'Until',
      quietHint:
        'Nothing comes during these hours. If the danger is still ahead, the warning comes after them. The same time twice turns them off.',
      noQuiet: 'Off',
      notHere: 'This browser does not get them.',
      connect: 'Turn on here',
      install: 'On iPhone and iPad the warnings come only to the app on the Home Screen:',
      installThen: 'Then open Skyhood from there and turn the warnings on.',
      blocked:
        'Notifications for this site are blocked. Allow them in the settings of your browser, then come back.',
      unsupported: 'This browser does not support push notifications.',
      failed: "That didn't work. Please try again in a few minutes.",
      note: 'They are calculated from the forecast and can be late or missing. Not an official warning service.',
      test: 'Send a test notification',
      testSending: 'Sending…',
      testTooSoon: 'One was sent just now. You can send another in 20 seconds.',
      testSent:
        'Sent. If nothing appears within a minute, check whether notifications from Skyhood are allowed in the settings of your device.',
      benefit: 'With an account, Skyhood can warn you about storms, strong wind, heat and frost.'
    },
    presence: {
      title: 'Online status',
      show: 'Show friends that I’m online',
      onlyChosen: 'Only to chosen friends',
      hint: 'People who aren’t your friends never see it. If you hide your status from someone, you don’t see theirs either. When you were last online is not kept anywhere.',
      chosenLabel: 'Friends who see it',
      noFriends: 'You have no friends yet. Add them on the Friends page.'
    },
    save: 'Save',
    saving: 'Saving…',
    saved: 'Saved',
    errors: {
      nameRequired: 'Enter a name',
      nameTooLong: 'The name can have up to 50 characters',
      nameReserved: 'This name looks like the Skyhood team. Choose another one',
      usernameInvalid: 'Use 3 to 20 Latin letters, digits or _',
      usernameTaken: 'This username is taken',
      usernameReserved: 'This username looks like the Skyhood team. Choose another one'
    },
    suspendedTitle: (date: string) => `Your account is suspended until ${date}`,
    bannedTitle: 'Your account is blocked',
    inactiveText:
      "You can't change your profile or delete the account while it is restricted, but you can sign out.",
    deleteRestricted: "A suspended or blocked account can't be deleted.",
    deleteReported:
      'Our moderators are looking at a report about this account. You can delete it as soon as they have decided.',
    sync: {
      title: 'Cities and units',
      agree: 'Sync on this device',
      hint: 'The same favorite cities and units on every device where this is on. Turning it off stops the sync everywhere, and your cities stay.',
      copy: 'The account has a copy from another device.',
      deleteCopy: 'Delete the copy',
      extra: (count: number, max: number) =>
        `The account keeps up to ${max} cities. Only on this device: ${count}.`
    },
    newsletter: {
      title: 'News by email',
      agree: 'Send me Skyhood news',
      hint: 'Now and then, about new features. You can turn it off here at any time.'
    },
    signInTitle: 'Sign-in',
    emailNote: 'Only you see this address.',
    signOut: 'Sign out',
    signingOut: 'Signing out…',
    signOutTitle: 'Sign out?',
    signOutText:
      'Your profile, friends and settings stay. Weather warnings stop coming to this device until you turn them on here again.',
    delete: 'Delete account',
    deleteZone: 'Deleting the account',
    deleteWhat: 'Your profile, friends and account settings are deleted at once.',
    deleteTitle: 'Delete your account?',
    deleteText:
      'Your profile, friends and account settings will be deleted at once. They can’t be brought back, even if you sign in again with the same address.',
    deleteConfirm: 'Delete forever',
    deleting: 'Deleting…',
    cancel: 'Cancel'
  },

  forum: {
    meta: {
      title: 'Weather and travel forum',
      description:
        'Questions and advice about the weather, trips and life in different cities, from people who live there.'
    },
    title: 'Forum',
    lead: 'Ask for advice or tell others about the weather where you are.',
    loading: 'Loading the forum…',
    scopesTitle: 'Whose conversations',
    scopes: { all: 'Recent', discussed: 'Discussed', friends: 'From friends', mine: 'Mine' },
    topicsTitle: 'Sections',
    allTopics: 'All sections',
    weekTitle: 'Discussed this week',
    toForum: 'All conversations',
    write: 'Write',
    empty: {
      title: 'It is quiet here',
      all: 'Start the first conversation',
      discussed: 'No replies in the last 30 days',
      friends: 'Your friends have not started a conversation yet',
      mine: 'You have not started a conversation yet'
    },
    showMore: 'Show more',
    edited: 'edited',
    hidden: 'Hidden by a moderator. Only you can see this.',
    badges: { friends: 'For friends', invited: 'By invitation' },
    like: 'Like',
    hearts: (count: number) => `Like, ${count} ${count === 1 ? 'like' : 'likes'}`,
    repliesCount: (count: number) => `${count} ${count === 1 ? 'reply' : 'replies'}`,
    lostTitle: 'Your replies in threads closed to you',
    noReplies: 'No replies yet.',
    moreReplies: (count: number) => `${count} more ${count === 1 ? 'reply' : 'replies'}`,
    yourReply: 'Your reply',
    replyLabel: 'Text',
    reply: 'Reply',
    replyTo: (name: string) => `Reply to ${name}`,
    replyBy: (name: string) => `Reply by ${name}`,
    replySent: 'Your reply is published.',
    editReply: 'Edit the reply',
    send: 'Send',
    save: 'Save',
    publish: 'Publish',
    more: (name: string) => `More, by ${name}`,
    edit: 'Edit',
    delete: 'Delete',
    deleteTitle: { thread: 'Delete the conversation?', reply: 'Delete the reply?' },
    deleteText: {
      thread: 'All replies in it are deleted too. This cannot be undone.',
      reply: 'This cannot be undone.'
    },
    goneTitle: 'This conversation is not available',
    goneText: 'It was deleted, or it is only for some people.',
    newThread: 'New conversation',
    editThread: 'Edit the conversation',
    backToThread: 'Back to the conversation',
    fields: { title: 'Title', body: 'Text', topic: 'Section', audience: 'Who can see it' },
    audiences: { everyone: 'Everyone', friends: 'Friends', invited: 'By invitation' },
    noFriends: 'You have no friends to invite yet.',
    guest: {
      reply: 'Have something to say?',
      signIn: 'Sign in'
    },
    // An author without a name; their username is only for people with an account.
    nameless: 'Skyhood user',
    publicThread: 'Everyone on the internet will see the conversation and the replies.',
    publicReply: 'Everyone on the internet will see the reply.',
    suggest: {
      open: 'Suggest a section',
      name: 'Name',
      description: 'What is it about?',
      hint: 'An admin will look at it. The answer appears in “Mine”.',
      send: 'Send',
      sent: 'Thank you! The suggestion is sent.',
      nameLength: 'From 2 to 40 characters',
      descriptionEmpty: 'Write a few words',
      mine: 'Your sections',
      status: { waiting: 'In review', opened: 'Open', declined: 'Declined' },
      remove: { waiting: 'Take back', decided: 'Remove' },
      removeLabel: (action: string, name: string) => `${action}: ${name}`
    },
    city: {
      title: 'City with its weather',
      add: 'Add a city',
      label: 'City name',
      none: 'Nothing found',
      remove: 'Remove the city'
    },
    errors: {
      titleShort: 'Write a title, at least 3 characters',
      bodyEmpty: 'Write something',
      tooLong: 'This is too long',
      topicRequired: 'Choose a section',
      invitedEmpty: 'Choose at least one friend',
      invitedMany: 'You can invite up to 50 friends'
    },
    username: {
      title: 'Choose a username first',
      text: 'It shows others who wrote.',
      link: 'Open the profile'
    }
  },
  friends: {
    requestsCount: (count: number) =>
      count === 1 ? '1 friend request' : `${count} friend requests`,
    more: (name: string) => `More for ${name}`,
    online: 'online',
    meta: { title: 'Friends', description: 'Find people on Skyhood and manage your friends.' },
    title: 'Friends',
    lead: 'Find people by their username and choose who sees your profile.',
    loading: 'Loading your friends…',
    searchTitle: 'Find people',
    searchHint: 'The beginning is enough, from 3 characters',
    searchTooShort: 'Enter at least 3 characters',
    search: 'Search',
    searching: 'Searching…',
    found: (count: number) =>
      count === 0
        ? 'Nobody found. The username may be different, or the profile is hidden.'
        : `Found: ${count}`,
    notes: { friend: 'Your friend', request_sent: 'Request sent' },
    lists: {
      request_received: 'Friend requests',
      friend: 'Your friends',
      request_sent: 'Requests you sent',
      hidden_from: 'Your profile is hidden from',
      blocked: 'Blocked'
    },
    lastChat: 'Last chat',
    noFriends: 'No friends here yet. Find someone by their username.',
    actions: {
      ask: 'Add friend',
      accept: 'Accept',
      decline: 'Decline',
      cancel: 'Cancel request',
      unfriend: 'Remove friend',
      hide: 'Hide my profile',
      unhide: 'Show my profile',
      block: 'Block',
      unblock: 'Unblock',
      report: 'Report',
      write: 'Message'
    },
    inviteBefore: 'Or invite a friend with the link from ',
    inviteLink: 'your profile',
    find: 'Find a friend',
    findCount: (count: number) => (count === 0 ? 'No friend with this name' : `Found: ${count}`),
    inviteTitle: 'Your invite link',
    inviteLabel: 'Send it to a friend: it opens your profile in their search',
    inviteNeedsUsername: 'Choose a username to get a link.',
    copy: 'Copy link',
    copied: 'Copied',
    copyFailed: 'Could not copy. Select the link and copy it yourself.',
    report: {
      title: (name: string) => `Report ${name}`,
      text: 'Our moderators will review it. The person is not told who reported them.',
      reason: 'What happened?',
      reasons: {
        spam: 'Spam or ads',
        harassment: 'Harassment or threats',
        impersonation: 'Pretends to be someone else',
        inappropriate: 'Offensive name',
        other: 'Something else'
      },
      inappropriateContent: 'Offensive content',
      reasonRequired: 'Choose what happened',
      details: 'Details',
      detailsHint: 'Optional, up to 500 characters. Do not include personal data.',
      tooLong: 'Up to 500 characters',
      block: 'Also block this person',
      send: 'Send report',
      sent: 'Thank you. The report has been sent.',
      close: 'Close'
    },
    done: 'Done',
    questions: {
      unfriend: {
        title: (name: string) => `Remove ${name} from friends?`,
        text: 'They will not be told. To become friends again, one of you has to send a request.'
      },
      block: {
        title: (name: string) => `Block ${name}?`,
        text: 'You will not find each other, and they cannot send you requests. If you are friends, that ends. They will not be told.'
      }
    },
    errors: {
      gone: 'This is not available any more. It may have been deleted.',
      sectionClosed: 'This section is closed. Choose another one.',
      suggestionWaiting: 'Your last suggestion is still being reviewed.',
      notFriends: 'Only friends can be invited. Check the list and try again.',
      hidden: 'A moderator has hidden this conversation, so it cannot go on.',
      notFound: 'This person is not available. The profile may be hidden or deleted.',
      usernameRequired: 'Choose a username in your profile first, so that people see who asks.',
      notActive: 'Your account is suspended or blocked, so this is not available.',
      tooMany: 'Too many attempts. Please try again later.'
    }
  },

  terms: {
    meta: page(STATIC_PAGES['/terms']),
    title: 'Terms of use',
    lead: 'Skyhood is a free weather app made by an independent developer. These are the rules for using it.',
    updated: 'Last updated on 30 December 2026.',
    serviceTitle: 'What Skyhood is',
    service: [
      'Skyhood shows weather forecasts, air quality and news about natural events around the world. It is free, has no ads, and its code is open on GitHub.',
      'You may use it for any personal purpose. Please do not query it automatically or in bulk: it runs on free plans that everyone shares.'
    ],
    warningsTitle: 'Forecasts and news are not warnings',
    warnings: [
      'Weather forecasts and the usual temperatures come from Open-Meteo, the precipitation map from the ECMWF model, magnetic storm forecasts from NOAA, and news from USGS, NASA, NOAA and GDACS. They are calculated by models and can be wrong, late or missing.',
      'Skyhood is not an official warning service. In danger, follow your local authorities and emergency services.',
      'Weather warnings are calculated from the forecast. They can be wrong, come late or not at all.',
      'The app is provided as it is, without any guarantee. As far as the law allows, we are not liable for decisions made on the basis of its forecasts or news.'
    ],
    accountsTitle: 'Accounts',
    accounts: [
      'An account is optional: the weather and news work without one.',
      'You need to be at least 16 years old to create an account. If you are younger, please do not sign in. If we learn that an account belongs to someone under 16, we delete it.',
      'One account per person. You sign in with Google, and you are responsible for what is done from your account.'
    ],
    rulesTitle: 'How to treat other people',
    rulesIntro: 'Accounts let you find people and add friends. Please do not:',
    rules: [
      'harass, threaten or insult anyone;',
      'send spam or ads;',
      'pretend to be someone else;',
      'choose an offensive, hateful or sexual username or name;',
      'collect other people’s data or search for people automatically;',
      'try to get into other people’s accounts or around our limits and blocks.'
    ],
    moderationTitle: 'Moderation',
    moderation: [
      'You can block anyone and report them. Moderators read reports and may hide a name, suspend an account for a while or close it for good. In serious cases we act without a warning.',
      'If you think a decision was wrong, write to us through the feedback form on the About page.'
    ],
    forum:
      'On the forum you answer for what you write. Do not publish private data, other people’s work without permission, or anything illegal. Moderators can hide a conversation or a reply; they see only what was reported, not the rest of a private conversation.',
    leavingTitle: 'Leaving',
    leaving: [
      'You can delete your account in your account settings, except while it is suspended or blocked, or while our moderators are looking at a report about it, so that their decision cannot be avoided by signing up again. Its data is deleted at once, as the privacy page describes.',
      'We may change or stop the app. If we have to close accounts, we will say so in the app in advance where we can.'
    ],
    changesTitle: 'Changes to these terms',
    changes: 'When we change these terms, we update the date at the top.',
    changesAccounts: 'If a change matters for accounts, the app tells you before it applies.',
    contactTitle: 'Questions',
    contactBefore: 'Write to us through the ',
    contactLink: 'feedback form',
    contactAfter: '.'
  },

  unsubscribe: {
    meta: {
      title: 'Unsubscribe from news',
      description:
        'You will get no more news from Skyhood by email. Emails about your account itself, such as its deletion, still come.'
    },
    title: 'Unsubscribe from news',
    lead: 'You will get no more news from Skyhood by email. Emails about your account itself, such as its deletion, still come.',
    noToken:
      'This link has no unsubscribe key: open it from the email again, or turn the news off in the account settings.',
    confirm: 'Unsubscribe',
    done: 'Done: no more news will come.',
    failed: "That didn't work. Check your connection and try again in a few minutes.",
    accountLink: 'Account page'
  },

  privacy: {
    meta: page(STATIC_PAGES['/privacy']),
    title: 'Privacy',
    lead: 'Skyhood has no accounts, no cookies, no ad tracking and no database of its own. Here is exactly what leaves your browser and what stays in it.',
    locationTitle: 'Your location',
    locationText: (precision: number) =>
      `The Home page first shows a big city of your device's time zone, or your first favorite city; working that out sends nothing anywhere. It asks your browser for your location only when you press the button, or if you have already allowed it. The coordinates are rounded to ${precision} decimal places (about 1 km) before they are used, so your exact position never leaves your device.`,
    servicesTitle: 'Services we call',
    servicesIntro: 'Your browser talks to these services directly. They also see your IP address.',
    services: {
      openMeteo:
        'the coordinates of the place you are viewing (to get the forecast, air quality and the usual temperature) and of your saved cities (to show their temperatures), and the text you type into city search',
      openFreeMap:
        'which part of the precipitation map is on your screen, only when you scroll to the map or open it. The precipitation itself comes from our own server',
      bigDataCloud:
        'your approximate coordinates, only if you allow location access, to show the name of your city',
      sentry:
        'error reports (what failed, the page path, browser and OS) and page-speed metrics for a sample of visits. No form data, location, search text, cookies or IP address is included'
    },
    weatherBackup:
      'If your browser can’t reach Open-Meteo, it asks our own server for the forecast and air quality of the city you open, and the server then learns which city it is. Your own location is never sent there.',
    newsText:
      'The News page asks only this site, which collects the events from public US agencies and GDACS, a service of the United Nations and the European Commission. Nothing about you reaches them until you open a link. Events near you are picked in your browser, so your location is not sent with the request.',
    hostingLogs: 'The hosting provider that serves this site may keep standard access logs.',
    visits: {
      title: 'Visit counts',
      purpose:
        'We only look at how many people visit Skyhood, from which countries and cities, and which types of pages they open, to decide what to improve and for which regions. We don’t follow what a particular person does.',
      dataBefore: 'The counting is done by ',
      dataAfter:
        ', part of our hosting. For each page view it records the time, the type of page (for example “a city page”, never which city), the site you came from, your approximate place by IP address (country, region, city), and your browser, operating system and type of device.',
      notCollected:
        'There are no cookies, and nothing is saved in your browser. To avoid counting one visitor twice, Vercel makes a code from the browser’s request and discards it after 24 hours. Your name, email, coordinates, saved cities and search text are not sent.'
    },
    accounts: {
      lead: 'Weather and news work without an account. Skyhood has no cookies and no ad tracking. Here is exactly what leaves your browser and what stays in it.',
      title: 'Your account',
      data: 'An account is optional. If you create one, we store your email, the name and the link to the picture that Google sends, your username, the cloud avatar you pick, if any, and who may see your profile. Other people never see your email, and we do not show the Google picture.',
      friends:
        'If you use friends, we also store your friends, requests, the people you blocked or hid your profile from, and how many searches and requests you made lately, to stop abuse. What you type to find people is deleted once the search has run, or within minutes if it didn’t. Only the two people involved see a friendship or a request; only you see whom you blocked or hid from.',
      presence:
        'While you have Skyhood open, it tells the friends allowed to see your status that you are online, through our database provider’s live connection (Supabase Realtime). Only the fact that you are there is sent, and it is forgotten as soon as you leave or the tab has been in the background for a minute. We don’t keep when you were last online, so nobody can see it. We store only your setting: all friends, chosen friends or nobody, and whom you chose.',
      alerts:
        'If you turn on weather warnings, we store what to warn about, up to five cities, your quiet hours, time zone, language and units, the address that your browser gets for push messages, and when a warning about each city was last sent. The text goes encrypted through the push service of your browser (Google, Apple, Mozilla or Microsoft), which sees when it was sent, but can not read it. Turning the warnings off deletes all of this.',
      sync: 'If you turn on the sync of cities, we store your favorite cities (up to 12) with their order, and your units, to show them on your other devices. Recently viewed cities and your location are not stored. Turning the sync off deletes the copy.',
      reports:
        'If you report someone, we store the reason and the details you write, for our moderators. The reported person is not told who reported them. If you delete your account, your reports stay without your name. Moderation decisions (what was decided, when and why) are kept in a log that no one can edit; if an account is deleted, they stay without it. Moderators and admins see when you last signed in and how many reports and friends you have; only admins see your email address.',
      forum:
        'On the forum we store what you write, who can see it, the city you attach, whom you invite, your hearts and when all of this happened. Conversations “for everyone” and the replies in them are public: anyone on the internet can read them without an account, and search engines and AI services can index and copy them. People without an account see your name and avatar next to your words, but not your username or profile. People with an account also see your username, whatever your profile settings say, except people you have blocked or hidden your profile from; without signing in they can still read what is public. Conversations for friends and by invitation are seen only by those people. If you suggest a section, admins see your suggestion and username; the suggestion stays until you delete it or your account. If somebody reports your words, moderators get a copy of them, and it stays with the report even if you change or delete the original. You can delete what you wrote at any time, except while your account is suspended or blocked. Deleting your account deletes all of it, with the replies in your conversations. The weather page shows the most discussed public conversations: for that your browser asks our database provider (Supabase), which sees your IP address.',
      signIn:
        'Google learns that you sign in to Skyhood. Each sign-in is recorded with its time, IP address and browser, to protect your account.',
      emailsBefore:
        'We email you when you create an account, when you delete it, and when our staff suspend, block or delete it. The emails are sent by ',
      emailsAfter:
        ', which processes your address on our behalf and keeps a record of sent emails for a limited time, also after the account is deleted. We remember the language you first signed in with, to write in it.',
      newsletter:
        'We send news about Skyhood only if you turn it on in the account settings. Then we store that you agreed, when, in which language, and which news we sent you. Turning it off there, or with the link in any of these emails, deletes all of this, and no more news is sent. Only the random key of your unsubscribe link stays until the account is deleted, so that the links in old emails keep working. If our staff delete your account, we keep your address for up to a day, to tell you.',
      storageBefore: 'The data is kept in a database at ',
      storageAfter: ', which processes it on our behalf.',
      session: (key: string) =>
        `To keep you signed in, your browser stores a sign-in key (${key}). It is sent only to Supabase and to this site, and is removed when you sign out.`,
      deletionBefore: 'You can delete the account in the ',
      deletionLink: 'account settings',
      deletionAfter:
        '. Everything listed here is deleted at once; technical logs expire a little later. A suspended or blocked account can be deleted only after the restriction ends, and an account with an open report only after our moderators have decided on it.'
    },
    chat: {
      title: 'Chat with friends',
      messages:
        'Messages and photos go encrypted from your browser to your friend’s, and only the two of you can read them. They don’t pass through our server and we never store them: they are gone when either of you ends the chat or closes the tab. The location and other hidden details are removed from a photo before it is sent. Your friend can still copy or photograph what they see.',
      connection:
        'To connect the two of you directly, your friend’s browser learns your IP address, and yours learns theirs. The request to chat and the connection details, with the IP addresses, go through our database provider (Supabase) and are deleted within about ten minutes. To find out your address from outside, your browser asks a public server of Google, which sees your IP address but not who you chat with. At the start of every chat it also contacts a relay of Metered, a company in Canada, which sees your IP address and the time. The encrypted messages go through it only where a direct connection fails, or if you hide your IP address, and it can’t read them.'
    },
    ownerTitle: 'Who is responsible',
    ownerBefore: 'Skyhood is run by ',
    ownerContact:
      ', who is responsible for the data described here. For questions, or to see, correct or delete your data, write to ',
    messagesTitle: 'Messages you send',
    messagesContent:
      'The feedback form sends your name, email, rating and message. The idea form sends your name and idea. They are used only to read your message and reply to you.',
    messagesLimit:
      'To stop spam, our server keeps your IP address in memory for up to a day while it counts messages. It is not saved.',
    messagesDeliveryBefore:
      'The message passes through our hosting provider and is delivered to the author by email with ',
    messagesDeliveryAfter:
      ", which processes it on our behalf. This site keeps no copy; the email stays in the author's mailbox.",
    messagesStoredDeliveryBefore:
      'The message passes through our hosting provider into our database. The author gets only a notice by email with ',
    messagesStoredDeliveryAfter:
      ", without your message or details. If storing fails, the message is emailed to the author in full instead and stays in the author's mailbox.",
    messagesStored:
      "A copy is kept in our database so that admins can read it in the admin panel; moderators don't see it. It is deleted automatically 90 days after it arrives, unless we save it to come back to, such as an idea we plan to build. A saved message is kept until we delete it.",
    messagesDeletionBefore: 'To have your message deleted, ask through the ',
    messagesDeletionLink: 'contact form',
    messagesDeletionAfter: ' and use the same email or name.',
    storageTitle: 'What is stored in your browser',
    storageIntroBefore: "These items are saved in your browser's ",
    storageIntroAfter: '. They stay there, except for what the sections above describe:',
    stored: {
      theme: 'your light / dark / system theme choice',
      language: 'your interface language',
      units: 'your temperature, wind, precipitation and pressure units',
      install:
        'the day of your first visit, until we have suggested installing the app; after that, only that we did',
      locationAllowed: 'whether you have allowed access to your location before',
      places: 'your favorite and recently viewed cities',
      push: 'the address for weather warnings and the account they belong to, while they are on in this browser',
      alertCities: 'the cities you deleted from the list for weather warnings',
      chatPrefs: 'whether chats should hide your IP address, if you changed that setting',
      sync: 'whether this device syncs cities and units, the account it belongs to, and what was synced last',
      queryCache:
        'the last forecasts, air-quality data and news you viewed and, if you allowed it, your approximate location with the name of the place (up to 24 hours), so they open instantly and offline'
    },
    offlineCopies:
      'For use without internet, your browser also keeps the app itself and, for up to 24 hours, copies of the last forecasts, city names and news. The text you type into city search is not kept.',
    clearStorage: "You can remove all of it by clearing this site's data in your browser settings."
  }
};

export type PageMessages = typeof enPages;
