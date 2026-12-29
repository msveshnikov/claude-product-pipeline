import nodemailer from 'nodemailer';
import { APP } from './config.js';

// Any SMTP provider: Resend, Brevo, Postmark, Amazon SES, Mailgun...
const { SMTP_HOST, SMTP_PORT = '465', SMTP_USER, SMTP_PASSWORD, MAIL_FROM } = process.env;
export const isMailConfigured = Boolean(SMTP_HOST && SMTP_PASSWORD && MAIL_FROM);

const transport =
    isMailConfigured &&
    nodemailer.createTransport({
        host: SMTP_HOST,
        port: Number(SMTP_PORT),
        secure: Number(SMTP_PORT) === 465,
        auth: { user: SMTP_USER, pass: SMTP_PASSWORD }
    });

const escape = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const TEXTS = {
    verify: {
        en: ['Confirm your email', 'Your account is ready. Please confirm that this address is yours.', 'Confirm the email'],
        es: ['Confirma tu correo', 'Tu cuenta está lista. Confirma que esta dirección es tuya.', 'Confirmar el correo'],
        ru: ['Подтвердите почту', 'Аккаунт готов. Подтвердите, что это ваш адрес.', 'Подтвердить почту']
    },
    reset: {
        en: ['A new password', 'Choose a new password. The link works for one hour.', 'Choose a password'],
        es: ['Una contraseña nueva', 'Elige una contraseña nueva. El enlace funciona durante una hora.', 'Elegir contraseña'],
        ru: ['Новый пароль', 'Задайте новый пароль. Ссылка работает один час.', 'Задать пароль']
    }
};
const IGNORE = {
    en: 'If this was not you, ignore this email.',
    es: 'Si no has sido tú, ignora este correo.',
    ru: 'Если это были не вы, просто не обращайте внимания на письмо.'
};

export const sendMail = async (to, kind, language, url) => {
    if (!transport) return console.log(`Mail is off, "${kind}" was not sent`);
    const [subject, text, button] = TEXTS[kind][language] || TEXTS[kind].en;
    const ignore = IGNORE[language] || IGNORE.en;
    await transport.sendMail({
        to,
        from: MAIL_FROM,
        subject: `${APP.name}: ${subject}`,
        text: `${text}\n\n${url}\n\n${ignore}`,
        html: `<div style="font:16px/1.5 system-ui,sans-serif;max-width:480px;margin:auto;padding:24px">
<h1 style="font-size:24px">${escape(subject)}</h1><p>${escape(text)}</p>
<p><a href="${escape(url)}" style="display:inline-block;padding:12px 24px;border-radius:12px;background:#111;color:#fff;text-decoration:none">${escape(button)}</a></p>
<p style="color:#777;font-size:13px">${escape(ignore)}</p></div>`
    });
};
