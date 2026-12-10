const nodemailer = require('nodemailer');
const validator = require('validator');

let transporter;

const isMailerConfigured = () => Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS);

// Created once and reused, instead of a new SMTP setup per request.
function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
    });
  }
  return transporter;
}

// Everything a visitor typed is escaped before it goes into HTML.
const escapeHtml = (value) => validator.escape(String(value));
const escapeMultiline = (value) => escapeHtml(value).replace(/\r?\n/g, '<br>');

/** The message for me. Reply-To is the visitor, so "Reply" answers them directly. */
function buildOwnerNotification({ name, email, message }) {
  return {
    from: `"Portfolio contact form" <${process.env.EMAIL_USER}>`,
    to: process.env.EMAIL_USER,
    replyTo: { name, address: email },
    subject: `Portfolio message from ${name}`,
    text: `From: ${name} <${email}>\n\n${message}\n\n(Reply to this email to answer them directly.)`,
    html: `
      <p>New message from <strong>${escapeHtml(name)}</strong> (${escapeHtml(email)}):</p>
      <p>${escapeMultiline(message)}</p>
      <p style="color:#777">Reply to this email to answer them directly.</p>
    `,
  };
}

/**
 * The visitor's receipt. It deliberately contains NO visitor-written content
 * except their (letters-only) name. Echoing the message back would let anyone
 * use this form to send their own text to any address from my Gmail account.
 */
function buildConfirmation({ name, email }) {
  return {
    from: `"Rahul Parmar" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: 'Thanks for getting in touch',
    text: `Hi ${name},\n\nThanks for reaching out through my portfolio. Your message reached me and I'll get back to you soon.\n\nBest regards,\nRahul Parmar`,
    html: `
      <p>Hi ${escapeHtml(name)},</p>
      <p>Thanks for reaching out through my portfolio. Your message reached me and I’ll get back to you soon.</p>
      <p>Best regards,<br>Rahul Parmar</p>
    `,
  };
}

const sendOwnerNotification = (data) => getTransporter().sendMail(buildOwnerNotification(data));
const sendConfirmation = (data) => getTransporter().sendMail(buildConfirmation(data));

module.exports = {
  isMailerConfigured,
  sendOwnerNotification,
  sendConfirmation,
  // Exported for tests.
  buildOwnerNotification,
  buildConfirmation,
};
