"use client";

import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";

export function SignOutButton() {
  return (
    <Button
      variant="ghost"
      className="text-sm"
      onClick={() => {
        void (async () => {
          await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
          await signOut({ callbackUrl: "/login" });
        })();
      }}
    >
      Sign out
    </Button>
  );
}
