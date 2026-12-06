// src/lib/api.ts
import axios from "axios";
import { API_ORIGIN } from "@/lib/api";

export const api = axios.create({
  baseURL: API_ORIGIN,
});

const BASE = API_ORIGIN;

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const t = localStorage.getItem("token");
    const org = localStorage.getItem("activeOrg");
    if (t) config.headers.Authorization = `Bearer ${t}`;
    if (org) {
      const { id } = JSON.parse(org);
      if (id) config.headers["X-Org-Id"] = id; // optional; handy for server
    }
  }
  return config;
});

export type OrgSummary = { id: number; slug: string; name: string };
export type Membership = { organization: OrgSummary; role: string };
export type JoinPolicy = "invite" | "domain";

export type CreateOrgPayload = {
  name: string;
  slug: string;
  joinPolicy?: JoinPolicy; // default 'invite'
  allowedDomains?: string[]; // only needed when joinPolicy = 'domain'
};

// These endpoints assume the org/invite APIs we designed earlier.
// Adjust paths if you named them differently.
export const OrgApi = {
  membershipsForUser: (username: string) =>
    api.get<Membership[]>(`/organizations/memberships/${username}`),
  resolveOrgBySlug: (slug: string) => api.get<OrgSummary>(`/orgs/slug/${slug}`),
  createOrg: (payload: CreateOrgPayload) =>
    api.post<OrgSummary>(`/orgs`, payload),
  discoverByEmail: (email: string) =>
    api.get<OrgSummary[]>(`/orgs/discover`, { params: { email } }),
  join: (orgId: number) => api.post(`/orgs/${orgId}/join`, {}),

  searchMembers: (orgId: number, q: string) =>
    api.get(`/orgs/${orgId}/members`, { params: { q } }),
};

// Who invites, revokes or accepts is the signed-in user (the server reads
// it from the login token).
export const InviteApi = {
  preview(token: string) {
    return axios.get(`${BASE}/invites/preview`, { params: { token } });
  },
  accept(token: string) {
    return axios.post(`${BASE}/invites/accept`, { token });
  },

  // Workspace: role is what they'll be on joining (admins invite members/guests).
  createOrg(orgId: number, email: string, role: "owner" | "admin" | "member" | "guest" = "member", hours = 168) {
    return axios.post(`${BASE}/orgs/${orgId}/invites`, { email, role, expiresInHours: hours });
  },
  listOrg(orgId: number) {
    return axios.get(`${BASE}/orgs/${orgId}/invites`);
  },

  // Space
  createLayer(layerId: number, email: string, hours = 168) {
    return axios.post(`${BASE}/layers/${layerId}/invites`, { email, expiresInHours: hours });
  },
  listLayer(layerId: number) {
    return axios.get(`${BASE}/layers/${layerId}/invites`);
  },

  revoke(inviteId: number) {
    return axios.post(`${BASE}/invites/${inviteId}/revoke`);
  },
  resend(inviteId: number, hours = 168) {
    return axios.post(`${BASE}/invites/${inviteId}/resend`, null, { params: { hours } });
  },
};

export type Role = "owner" | "admin" | "member" | "guest";
export type Member = { id: number; username: string; name: string | null; image: string | null; role: Role; joinedAt?: string; isMe?: boolean };
export type OrgSettings = { id: number; name: string; slug: string; joinPolicy: JoinPolicy | "open"; allowedDomains: string[] };

export const MembersApi = {
  list: (orgId: number, q = "") => api.get<Member[]>(`/orgs/${orgId}/members`, { params: q ? { q } : {} }),
  setRole: (orgId: number, username: string, role: Role) => api.patch(`/orgs/${orgId}/members/${encodeURIComponent(username)}`, { role }),
  remove: (orgId: number, username: string) => api.delete(`/orgs/${orgId}/members/${encodeURIComponent(username)}`),
  leave: (orgId: number) => api.post(`/orgs/${orgId}/leave`),
  settings: (orgId: number) => api.get<OrgSettings>(`/orgs/${orgId}/settings`),
  updateSettings: (orgId: number, body: Partial<Pick<OrgSettings, "name" | "joinPolicy" | "allowedDomains">>) =>
    api.patch<OrgSettings>(`/orgs/${orgId}/settings`, body),
};

export type SpaceAccess = { isLocked: boolean; isMember: boolean; canManage: boolean; canInvite: boolean };
export type SpaceMember = { username: string; name: string | null; image: string | null; isCreator: boolean; orgRole: Role; isMe: boolean; /** Named a decider for convergence calls. */ canDecide?: boolean };

export const SpaceApi = {
  access: (orgId: number, layerId: number) => api.get<SpaceAccess>(`/orgs/${orgId}/homefeed/layers/${layerId}/access`),
  members: (orgId: number, layerId: number) => api.get<SpaceMember[]>(`/orgs/${orgId}/homefeed/layers/${layerId}/members`),
  add: (orgId: number, layerId: number, username: string) => api.post<SpaceMember[]>(`/orgs/${orgId}/homefeed/layers/${layerId}/members`, { username }),
  remove: (orgId: number, layerId: number, username: string) =>
    api.delete(`/orgs/${orgId}/homefeed/layers/${layerId}/members/${encodeURIComponent(username)}`),
  setDecider: (orgId: number, layerId: number, username: string, canDecide: boolean) =>
    api.patch<SpaceMember[]>(`/orgs/${orgId}/homefeed/layers/${layerId}/members/${encodeURIComponent(username)}/decider`, { canDecide }),
  setLocked: (orgId: number, layerId: number, locked: boolean) => api.patch<SpaceAccess>(`/orgs/${orgId}/homefeed/layers/${layerId}/lock`, { locked }),
};

export const AccountApi = {
  me: () => api.get<{ email: string | null; emailVerified: boolean }>(`/auth/me`),
  sendVerification: () => api.post(`/auth/verify/send`),
  verify: (token: string) => api.post<{ verified: boolean; email: string }>(`/auth/verify`, { token }),
};

/** A readable message from an API error. */
export const apiError = (e: unknown, fallback = "Something went wrong. Try again.") => {
  const m = (e as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  return (Array.isArray(m) ? m[0] : m) || fallback;
};

const getProfileUserId = () => {
  try {
    const raw = localStorage.getItem("profileUser");
    return raw ? JSON.parse(raw).id : null;
  } catch {
    return null;
  }
};

// ---------- messages & notifications ----------
export type Person = { username: string; name: string | null; image: string | null };
export type DirectMessage = { id: number; content: string; createdAt: string; fromMe: boolean; pending?: boolean };
export type InboxItem = { with: Person; lastMessage: { content: string; fromMe: boolean; at: string }; unread: number };
export type NotificationItem = {
  id: number;
  type: "liked" | "reposted" | "commented" | "replied" | "mentioned" | "followed" | "space_added" | string;
  createdAt: string;
  read: boolean;
  snippet: string | null;
  actor: Person | null;
  card: { id: number; title: string | null; image: string | null } | null;
  space: { id: number; topic: string | null; cardId: number | null } | null;
};

export const MessagesApi = {
  inbox: (orgId: number) => api.get<InboxItem[]>(`/orgs/${orgId}/messages`),
  unread: (orgId: number) => api.get<{ count: number }>(`/orgs/${orgId}/messages/unread`),
  thread: (orgId: number, username: string, before?: number) =>
    api.get<{ with: Person; messages: DirectMessage[]; hasMore: boolean }>(`/orgs/${orgId}/messages/with/${encodeURIComponent(username)}`, {
      params: before ? { before } : {},
    }),
  send: (orgId: number, username: string, content: string) =>
    api.post<DirectMessage>(`/orgs/${orgId}/messages/with/${encodeURIComponent(username)}`, { content }),
};

export const NotificationsApi = {
  list: (orgId: number, username: string, before?: number) =>
    api.get<NotificationItem[]>(`/orgs/${orgId}/notifications/user/${encodeURIComponent(username)}`, { params: before ? { before } : {} }),
  unread: (orgId: number, username: string) =>
    api.get<{ count: number }>(`/orgs/${orgId}/notifications/user/${encodeURIComponent(username)}/unread-count`),
  markAllRead: (orgId: number, username: string) =>
    api.post(`/orgs/${orgId}/notifications/user/${encodeURIComponent(username)}/mark-all-read`),
};
