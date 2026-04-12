import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { getBackendUrl } from "@/lib/server-backend";

const meResponseSchema = z.object({
  user: z.object({
    id: z.string().uuid(),
    email: z.string().email(),
    isSuperAdmin: z.boolean(),
  }),
  creatableOrganizations: z
    .array(
      z.object({
        id: z.string().uuid(),
        name: z.string(),
        slug: z.string(),
      }),
    )
    .optional(),
});

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    Credentials({
      id: "credentials",
      name: "Credentials",
      credentials: {
        accessToken: { label: "Access token", type: "text" },
        email: { label: "Email", type: "text" },
      },
      async authorize(credentials) {
        const accessToken =
          typeof credentials?.accessToken === "string" ? credentials.accessToken : "";
        const email = typeof credentials?.email === "string" ? credentials.email : "";
        if (!accessToken || !email) {
          return null;
        }
        const r = await fetch(`${getBackendUrl()}/api/v1/auth/me`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (!r.ok) {
          return null;
        }
        const json: unknown = await r.json();
        const parsed = meResponseSchema.safeParse(json);
        if (!parsed.success) {
          return null;
        }
        return {
          id: parsed.data.user.id,
          email: parsed.data.user.email,
          accessToken,
          isSuperAdmin: parsed.data.user.isSuperAdmin,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.accessToken = user.accessToken;
        token.email = user.email;
        token.isSuperAdmin = user.isSuperAdmin;
      }
      if (trigger === "update" && session && typeof session === "object") {
        const s = session as { accessToken?: string };
        if (typeof s.accessToken === "string") {
          token.accessToken = s.accessToken;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = typeof token.sub === "string" ? token.sub : "";
        session.user.email = typeof token.email === "string" ? token.email : "";
        session.user.isSuperAdmin = Boolean(token.isSuperAdmin);
      }
      session.accessToken = typeof token.accessToken === "string" ? token.accessToken : "";
      return session;
    },
  },
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7 },
  pages: {
    signIn: "/login",
  },
  trustHost: true,
});
