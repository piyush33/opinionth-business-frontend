"use client";

// Following people in the active workspace. The follower is always you
// (the server reads it from your login).
import { readAuth } from "@/lib/ai/client";

export type Relationship = { username: string; followers: number; following: number; iFollow: boolean; followsMe: boolean; isMe: boolean };
export type Person = { username: string; name: string | null; image: string | null; tagline: string | null; iFollow: boolean; followsMe: boolean; isMe: boolean };

async function call<T>(method: string, path: string): Promise<T> {
  const { orgId } = readAuth();
  const res = await fetch(`/nest-api/orgs/${orgId}/profileusers/${path}`, { method });
  if (!res.ok) {
    const j = await res.json().catch(() => null);
    throw new Error((Array.isArray(j?.message) ? j.message[0] : j?.message) || "Something went wrong. Try again.");
  }
  return res.json();
}

const u = encodeURIComponent;
export const follow = (username: string) => call<Relationship>("POST", `${u(username)}/follow`);
export const unfollow = (username: string) => call<Relationship>("DELETE", `${u(username)}/follow`);
export const removeFollower = (me: string, follower: string) => call<Relationship>("DELETE", `${u(me)}/followers/${u(follower)}`);
export const listPeople = (username: string, which: "followers" | "following") => call<Person[]>("GET", `${u(username)}/${which}`);
