import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    accessToken?: string;
    isSuperAdmin?: boolean;
  }

  interface Session {
    accessToken: string;
    user: DefaultSession["user"] & {
      id: string;
      isSuperAdmin: boolean;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    accessToken?: string;
    email?: string;
    isSuperAdmin?: boolean;
  }
}
