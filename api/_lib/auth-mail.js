/* What the sign-in emails say. One copy, read by the Convex functions that
   send them (convex/auth.ts, convex/account.ts) and by
   scripts/build-auth-templates.mjs, which renders the previews the staff
   console shows — so a preview cannot say something the real message does
   not. Every one carries a code: codes survive the corporate mail scanners
   that open every link before the person reads it. */
export const AUTH_MAIL = {
  verify: {
    subject: 'Confirm your email address',
    lines: ['Type this code into Involets to confirm this is your address.', 'It works for an hour.'],
  },
  reset: {
    subject: 'Reset your password',
    lines: [
      'Type this code into Involets to choose a new password.',
      'It works for an hour. If you didn\'t ask for it, you can ignore this email. Your password stays the same.',
    ],
  },
  emailChange: {
    subject: 'Confirm your new email address',
    lines: [
      'Type this code into Involets to move your sign-in to this address.',
      'It works for an hour. Your account stays as it is until you use it.',
    ],
  },
};
