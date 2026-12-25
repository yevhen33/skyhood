// Writes the emails about the account. Used by api/account.ts. Nothing the person typed goes in, so
// nothing has to be escaped.
import { localizedPath } from '../config/languagePaths.js';
import { APP_NAME } from '../config/pageHead.js';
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
  /** The main thing to do, as a button. */
  action?: EmailLink;
  links: EmailLink[];
  why: string;
}

// The look of the site in the light theme: its page background, and the sky behind the logo. Mail apps
// know neither our stylesheet nor its variables, so the values are inline. Tables, because Outlook
// ignores the padding and width of other elements.
const FONT = 'font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif';
const STYLE = {
  body: 'margin:0;padding:0;background:#fdfcfb',
  outside: 'padding:24px 12px;background:#fdfcfb',
  column: 'max-width:560px',
  // Navy where the picture isn't shown: the white logo stays readable.
  header:
    'padding:34px 24px;border-radius:24px;background-color:#0e1a42;background-position:center;background-size:cover',
  logo: `display:block;border:0;${FONT};font-size:24px;font-weight:600;color:#ffffff`,
  content: `padding:32px 24px;${FONT};font-size:16px;line-height:1.5;color:#0b1b4d`,
  title: 'margin:0 0 16px;font-size:24px;line-height:1.3;font-weight:600;color:#0b1b4d',
  text: 'margin:0 0 16px',
  buttonCell: 'border-radius:24px;background:#0b1b4d',
  button: `display:inline-block;padding:12px 24px;${FONT};font-size:16px;font-weight:600;color:#ffffff;text-decoration:none`,
  buttonText: 'margin:8px 0 24px',
  link: 'color:#1f5bff',
  footer: `padding:20px 24px 0;border-top:1px solid #e0e1e6;${FONT};font-size:14px;line-height:1.5;color:#454e68`
};
const TABLE = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';

function buttonHtml({ url, link, text }: EmailLink): string {
  return [
    `<table ${TABLE}><tr><td style="${STYLE.buttonCell}"><a href="${url}" style="${STYLE.button}">${link}</a></td></tr></table>`,
    `<p style="${STYLE.buttonText}">${text}</p>`
  ].join('\n');
}

function toEmail(letter: Letter, origin: string, language: Language): EmailContent {
  const { subject, title, paragraphs, action, links, why } = letter;
  const { privacy } = EMAIL_MESSAGES[language];
  const sky = `${origin}/email/sky.jpg`;
  const privacyUrl = origin + localizedPath('/privacy', language);
  return {
    subject,
    text: [
      title,
      ...paragraphs,
      ...[...(action ? [action] : []), ...links].map(
        ({ url, link, text }) => `${link}: ${text}\n${url}`
      ),
      why,
      `${privacy}: ${privacyUrl}`
    ].join('\n\n'),
    html: [
      `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>${subject}</title></head>`,
      `<body style="${STYLE.body}"><table ${TABLE} width="100%"><tr><td align="center" style="${STYLE.outside}">`,
      `<table ${TABLE} width="100%" style="${STYLE.column}">`,
      `<tr><td bgcolor="#0e1a42" background="${sky}" style="${STYLE.header};background-image:url(${sky})"><img src="${origin}/email/logo.png" width="137" height="44" alt="${APP_NAME}" style="${STYLE.logo}"></td></tr>`,
      `<tr><td style="${STYLE.content}">`,
      `<h1 style="${STYLE.title}">${title}</h1>`,
      ...paragraphs.map(text => `<p style="${STYLE.text}">${text}</p>`),
      ...(action ? [buttonHtml(action)] : []),
      ...links.map(
        ({ url, link, text }) =>
          `<p style="${STYLE.text}"><a href="${url}" style="${STYLE.link}">${link}</a><br>${text}</p>`
      ),
      '</td></tr>',
      `<tr><td style="${STYLE.footer}">${why}<br><a href="${privacyUrl}" style="${STYLE.link}">${privacy}</a></td></tr>`,
      '</table></td></tr></table></body></html>'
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
  const action = { url: `${origin}/account`, ...profile };
  const links = [{ url: `${origin}/account/friends`, ...friends }];
  if (hasAlerts) links.push({ url: `${origin}/account`, ...alerts });
  return toEmail({ subject, title, paragraphs: [intro], action, links, why }, origin, language);
}

export function composeDeleted(origin: string, language: Language): EmailContent {
  const { subject, title, text, comeBack, why } = EMAIL_MESSAGES[language].deleted;
  return toEmail(
    { subject, title, paragraphs: [text, comeBack], links: [], why },
    origin,
    language
  );
}
