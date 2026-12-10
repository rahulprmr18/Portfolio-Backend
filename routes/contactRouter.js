const express = require('express');
const validator = require('validator');
const rateLimit = require('../middleware/rateLimit');
const { isMailerConfigured, sendOwnerNotification, sendConfirmation } = require('../lib/mailer');

const router = express.Router();

const LIMITS = { name: 80, email: 254, message: 5000 };
const MESSAGE_MIN = 10;
const GENERIC_ERROR = 'There was an error sending your message. Please try again later.';

// 5 messages per visitor per 15 minutes is plenty for a human, and it stops
// the form from being used to fire off emails in bulk.
const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many messages. Please try again later.',
});

/** Returns { data } with cleaned values, or { error } with a user-facing message. */
function validateContact(body) {
  const { name, email, message } = body || {};

  // Reject anything that isn't plain text (objects/arrays would otherwise slip through).
  if (![name, email, message].every((v) => typeof v === 'string' && v.trim())) {
    return { error: 'All fields are required.' };
  }

  const clean = {
    name: name.replace(/\s+/g, ' ').trim(), // also strips newlines, so nothing odd reaches the subject line
    email: email.trim(),
    message: message.trim(),
  };

  if (!/^[a-zA-Z ]+$/.test(clean.name)) return { error: 'Name can only contain letters and spaces.' };
  if (clean.name.length > LIMITS.name) return { error: `Name is too long (max ${LIMITS.name} characters).` };
  if (clean.email.length > LIMITS.email || !validator.isEmail(clean.email)) return { error: 'Invalid email format.' };
  if (clean.message.length < MESSAGE_MIN) return { error: 'Message must be at least 10 characters long.' };
  if (clean.message.length > LIMITS.message) {
    return { error: `Message is too long (max ${LIMITS.message} characters).` };
  }

  return { data: clean };
}

// POST route for handling contact form submissions
router.post('/', contactLimiter, async (req, res) => {
  const { error, data } = validateContact(req.body);
  if (error) return res.status(400).json({ message: error });

  if (!isMailerConfigured()) {
    console.error('Contact form: EMAIL_USER / EMAIL_PASS are not set. Add them to .env (see .env.example).');
    return res.status(500).json({ message: GENERIC_ERROR });
  }

  try {
    await sendOwnerNotification(data);
  } catch (err) {
    console.error('Error sending email:', err);
    return res.status(500).json({ message: GENERIC_ERROR });
  }

  // The visitor's receipt is a courtesy: if it fails, the message still reached me.
  let confirmationSent = true;
  try {
    await sendConfirmation(data);
  } catch (err) {
    confirmationSent = false;
    console.error('Error sending confirmation email:', err);
  }

  return res.status(200).json({ message: 'Your message has been sent successfully!', confirmationSent });
});

module.exports = router;
module.exports.validateContact = validateContact;
