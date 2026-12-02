"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { StoreHeader } from "@/components/layout/store-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { fetchMe, getToken, updatePassword, updateProfile, type AuthUser } from "@/lib/auth";

/** Account profile + password (the header's "Profile" and "Settings" links both land here). */
export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [name, setName] = useState("");
  const [profileMsg, setProfileMsg] = useState("");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [passwordMsg, setPasswordMsg] = useState("");

  useEffect(() => {
    if (!getToken()) {
      router.replace("/sign-in?redirect=/profile");
      return;
    }
    fetchMe().then((u) => {
      if (!u) return router.replace("/sign-in?redirect=/profile");
      setUser(u);
      setName(u.name ?? "");
    });
  }, [router]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileMsg("");
    try {
      const u = await updateProfile({ name: name.trim() });
      setUser(u);
      setProfileMsg("Saved");
    } catch (err) {
      setProfileMsg(err instanceof Error ? err.message : "Failed to save");
    }
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordMsg("");
    try {
      await updatePassword({ currentPassword: current, newPassword: next });
      setCurrent("");
      setNext("");
      setPasswordMsg("Password updated");
    } catch (err) {
      setPasswordMsg(err instanceof Error ? err.message : "Failed to update password");
    }
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <StoreHeader />
      <main className="mx-auto max-w-lg space-y-6 px-4 py-8">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
            <CardDescription>{user?.email ?? "Loading…"}</CardDescription>
          </CardHeader>
          <form onSubmit={saveProfile}>
            <CardContent className="space-y-2">
              <label htmlFor="name" className="text-sm font-medium">
                Name
              </label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} disabled={!user} />
              {profileMsg && <p className="text-sm text-muted-foreground">{profileMsg}</p>}
            </CardContent>
            <CardFooter className="pt-4">
              <Button type="submit" disabled={!user}>
                Save
              </Button>
            </CardFooter>
          </form>
        </Card>

        {user?.provider !== "google" && (
          <Card>
            <CardHeader>
              <CardTitle>Change password</CardTitle>
            </CardHeader>
            <form onSubmit={savePassword}>
              <CardContent className="space-y-3">
                <Input
                  type="password"
                  placeholder="Current password"
                  value={current}
                  onChange={(e) => setCurrent(e.target.value)}
                  autoComplete="current-password"
                />
                <Input
                  type="password"
                  placeholder="New password"
                  value={next}
                  onChange={(e) => setNext(e.target.value)}
                  autoComplete="new-password"
                />
                {passwordMsg && <p className="text-sm text-muted-foreground">{passwordMsg}</p>}
              </CardContent>
              <CardFooter className="pt-4">
                <Button type="submit" disabled={!current || !next}>
                  Update password
                </Button>
              </CardFooter>
            </form>
          </Card>
        )}
      </main>
    </div>
  );
}
