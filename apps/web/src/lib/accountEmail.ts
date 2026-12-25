// Writes the emails about the account. Used by api/account.ts. Nothing the person typed goes in, so
// nothing has to be escaped.
import { localizedPath } from '../config/languagePaths.js';
import type { Language } from '../i18n/languages.js';
import { EMAIL_MESSAGES } from '../i18n/messages/emails.js';
import type { EmailContent } from './sendEmail.js';

interface EmailLink {
  url: string;
  link: string;
  text: string;
}

interface Letter {
  subject: string;
  title: string;
  paragraphs: string[];
  links: EmailLink[];
  why: string;
}

// Mail apps know neither our stylesheet nor its variables: the light theme's values, inline.
const STYLE = {
  body: 'margin:0;padding:24px 16px;background:#ffffff;color:#0b1b4d;font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif',
  box: 'max-width:560px;margin:0 auto',
  title: 'margin:0 0 16px;font-size:24px;line-height:1.3;font-weight:600',
  text: 'margin:0 0 16px',
  link: 'color:#1f5bff',
  footer: 'margin:32px 0 0;font-size:14px;color:#454e68'
};

function toEmail(letter: Letter, origin: string, language: Language): EmailContent {
  const { subject, title, paragraphs, links, why } = letter;
  const { privacy } = EMAIL_MESSAGES[language];
  const privacyUrl = origin + localizedPath('/privacy', language);
  const htmlLinks = links.map(
    ({ url, link, text }) =>
      `<p style="${STYLE.text}"><a href="${url}" style="${STYLE.link}">${link}</a><br>${text}</p>`
  );
  return {
    subject,
    text: [
      title,
      ...paragraphs,
      ...links.map(({ url, link, text }) => `${link}: ${text}\n${url}`),
      why,
      `${privacy}: ${privacyUrl}`
    ].join('\n\n'),
    html: [
      `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><title>${subject}</title></head>`,
      `<body style="${STYLE.body}"><div style="${STYLE.box}">`,
      `<h1 style="${STYLE.title}">${title}</h1>`,
      ...paragraphs.map(text => `<p style="${STYLE.text}">${text}</p>`),
      ...htmlLinks,
      `<p style="${STYLE.footer}">${why}<br><a href="${privacyUrl}" style="${STYLE.link}">${privacy}</a></p>`,
      '</div></body></html>'
    ].join('\n')
  };
}

/** `hasAlerts`: whether this site can send weather warnings at all. */
export function composeWelcome(
  origin: string,
  language: Language,
  hasAlerts: boolean
): EmailContent {
  const { subject, title, intro, profile, friends, alerts, why } = EMAIL_MESSAGES[language].welcome;
  const links = [
    { url: `${origin}/account`, ...profile },
    { url: `${origin}/account/friends`, ...friends }
  ];
  if (hasAlerts) links.push({ url: `${origin}/account`, ...alerts });
  return toEmail({ subject, title, paragraphs: [intro], links, why }, origin, language);
}

export function composeDeleted(origin: string, language: Language): EmailContent {
  const { subject, title, text, comeBack, why } = EMAIL_MESSAGES[language].deleted;
  return toEmail(
    { subject, title, paragraphs: [text, comeBack], links: [], why },
    origin,
    language
  );
}
