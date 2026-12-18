
// Sends verification and password-reset emails using Brevo templates.

const config = require('../config');

// Sends an email using an active Brevo transactional template.
async function sendBrevoTemplate(to, fullName, templateId, params) {
  if (!config.brevo.apiKey) {
    throw new Error('BREVO_API_KEY is not configured');
  }

  if (!Number.isInteger(templateId) || templateId <= 0) {
    throw new Error('Invalid Brevo template ID');
  }

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'api-key': config.brevo.apiKey,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      to: [{ email: to, name: fullName }],
      templateId,
      params,
    }),
  });

  const responseBody = await response.text();

  if (!response.ok) {
    console.error('Brevo API error:', response.status, responseBody);
    throw new Error(`Brevo email sending failed (${response.status})`);
  }

  console.log(`Brevo email sent successfully to ${to}`);
}

// Verification email using Brevo template.
function sendVerificationEmail(to, fullName, link) {
  return sendBrevoTemplate(
    to,
    fullName,
    config.brevo.verificationTemplateId,
    {
      fullName,
      verificationUrl: link,
    }
  );
}

// Password-reset email using Brevo template.
function sendPasswordResetEmail(to, fullName, link) {
  return sendBrevoTemplate(
    to,
    fullName,
    config.brevo.resetTemplateId,
    {
      fullName,
      resetUrl: link,
    }
  );
}

// Sprint 2: tells the owner their listing expired and can be renewed or archived.
function sendListingExpiredEmail(to, fullName, listingTitle, listingUrl) {
  return sendBrevoTemplate(
    to,
    fullName,
    config.brevo.expiryTemplateId,
    {
      fullName,
      listingTitle,
      listingUrl,
    }
  );
}

// Sprint 4: the one email used for every claim and recovery event (US-6.1).
function sendNotificationEmail(to, fullName, headline, message, link) {
  return sendBrevoTemplate(
    to,
    fullName,
    config.brevo.notificationTemplateId,
    {
      fullName,
      headline,
      message,
      link,
    }
  );
}

module.exports = {
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendListingExpiredEmail,
  sendNotificationEmail,
};