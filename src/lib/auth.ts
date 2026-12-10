import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { sendResetPasswordEmail } from "@/lib/email";

// Solo notebook: email+password login. No OTP step (unlike We Talk) —
// sign-up creates the account and signs in right away.
const baseURL =
  process.env.BETTER_AUTH_URL ??
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined);

export const auth = betterAuth({
  baseURL,
  // The reset link's redirectTo must come from a trusted origin, or
  // Better Auth rejects the request with "Invalid redirectURL".
  trustedOrigins: [
    "https://notes.kaunghtetzanthar.com",
    "http://localhost:3000",
  ],
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    // Built-in password reset: Better Auth generates the token and
    // the reset link; we only send the email. The link points at
    // /reset-password (see the forgot-password page).
    sendResetPassword: async ({ user, url }) => {
      await sendResetPasswordEmail(user.email, url);
    },
  },
});
