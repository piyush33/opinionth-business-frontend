"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { lookupFeedCard, spaceLabel } from "@/lib/feed";
import { toast } from "sonner";
import Link from "next/link";
import {
  Edit,
  Grid3X3,
  Heart,
  Bookmark,
  Camera,
  SparklesIcon as Bubbles,
} from "lucide-react";
import Image from "next/image";
import Card from "@/components/card";
import MasonryGrid from "@/components/masonry-grid";
import InboxPopup from "@/components/popups/inbox-popup";
import SettingsPopup from "@/components/popups/settings-popup";
import NotificationsPopup from "@/components/popups/notifications-popup";
import PeopleModal from "@/components/people/PeopleModal";
import AppNav from "@/components/app/AppNav";
import { PixelLabel, Window, btn, tag } from "@/components/app/ui";
import ProfileActions, { ProfileAbout } from "@/components/profile/ProfileActions";
import ContributionPanel from "@/components/profile/ContributionPanel";
import { latestFirst } from "@/lib/latestFirst";

interface CardItem {
  blocks?: import("@/lib/blocks").Block[] | null;
  actedAt?: string | null;
  editedAt?: string | null;
  space?: { layerId: number; topic: string | null; tagline: string | null } | null;
  id: number;
  title: string;
  description: string;
  text?: string;
  image?: string;
  username: string;
  picture?: string;
  parent: number;
  weblink?: string;
  privacy?: boolean;
  reposted?: boolean;
}


/** Cards per page on profile tabs. */
const TAB_PAGE = 30;

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState("opinion");
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  // Profile data states
  const [createdPosts, setCreatedPosts] = useState<CardItem[]>([]);
  const [likedPosts, setLikedPosts] = useState<CardItem[]>([]);
  const [savedPosts, setSavedPosts] = useState<CardItem[]>([]);
  const [repostedPosts, setRepostedPosts] = useState<CardItem[]>([]);
  // Tabs load 30 at a time; `more` says which lists have another page.
  const [more, setMore] = useState({ created: false, liked: false, saved: false, reposted: false });
  const [loadingMore, setLoadingMore] = useState(false);
  // Your follow counts and activity (from the profile endpoint).
  const [mine, setMine] = useState<{ followers?: number; following?: number; posts?: number; likesReceived?: number; commentsReceived?: number }>({});

  // Modal states
  const [showFollowersModal, setShowFollowersModal] = useState(false);
  const [showFollowingModal, setShowFollowingModal] = useState(false);
  const [isInboxPopupOpen, setIsInboxPopupOpen] = useState(false);
  const [isSettingsPopupOpen, setIsSettingsPopupOpen] = useState(false);
  const [isNotificationsPopupOpen, setIsNotificationsPopupOpen] =
    useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  // Combined opinion posts (created + reposted)
  // Your cards and your reposts, by when each happened (a repost of an old
  // card goes on top when you repost it).
  const opinionPosts = [...createdPosts, ...repostedPosts].sort(latestFirst);

  const handleUnauthorized = () => {
    toast.error("Session expired. Please sign in again.");
    localStorage.removeItem("token");
    localStorage.removeItem("profileUser");
    setTimeout(() => router.replace("/login"), 1000);
  };

  const tabs = [
    {
      id: "opinion",
      name: "Opinion",
      icon: Bubbles,
      count: `${opinionPosts.length}${more.created || more.reposted ? "+" : ""}`,
    },
    { id: "liked", name: "Liked", icon: Heart, count: `${likedPosts.length}${more.liked ? "+" : ""}` },
    { id: "saved", name: "Saved", icon: Bookmark, count: `${savedPosts.length}${more.saved ? "+" : ""}` },
  ];

  useEffect(() => {
    // Get user from localStorage
    const userData = localStorage.getItem("profileUser");
    if (userData) {
      setUser(JSON.parse(userData));
    }
  }, []);

  type ActiveOrg = { id: number; name: string; slug: string } | null;

  const getActiveOrgId = (): number | null => {
    const raw = localStorage.getItem("activeOrg");
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as ActiveOrg | number;
      // handle both shapes: whole object or just an id
      if (typeof parsed === "number") return parsed || null;
      return parsed?.id ?? null;
    } catch {
      // fallback: maybe an id as plain string
      const n = Number(raw);
      return Number.isFinite(n) ? n : null;
    }
  };

  async function refreshUnread() {
    const orgId = getActiveOrgId();
    if (!orgId || !user) return;
    try {
      const res = await fetch(
        `/nest-api/orgs/${orgId}/notifications/user/${user.username}/unread-count`
      );
      const { count } = await res.json();
      setUnreadCount(count || 0);
    } catch (e) {
      console.error("unread-count failed", e);
    }
  }

  // poll occasionally (optional) and on mount/user change
  useEffect(() => {
    if (!user) return;
    refreshUnread();
    const id = setInterval(refreshUnread, 30000);
    return () => clearInterval(id);
  }, [user]);

  useEffect(() => {
    const fetchProfileData = async () => {
      if (!user) return;

      setIsLoading(true);
      try {
        const token = localStorage.getItem("token");
        const orgId = getActiveOrgId();
        const headers = { Authorization: `Bearer ${token}` };

        const requests = [
          fetch(
            `/nest-api/orgs/${orgId}/profilefeed/${user.username}/created?limit=${TAB_PAGE}`,
            { headers }
          ),
          fetch(`/nest-api/orgs/${orgId}/profilefeed/${user.username}/liked?limit=${TAB_PAGE}`, {
            headers,
          }),
          fetch(`/nest-api/orgs/${orgId}/profilefeed/${user.username}/saved?limit=${TAB_PAGE}`, {
            headers,
          }),
          fetch(
            `/nest-api/orgs/${orgId}/profilefeed/${user.username}/reposted?limit=${TAB_PAGE}`,
            { headers }
          ),
          // Your counts and real activity numbers.
          fetch(`/nest-api/orgs/${orgId}/profileusers/${encodeURIComponent(user.username)}`, { headers }),
        ];

        const responses = await Promise.all(requests);

        // 🔐 If any call says unauthorized, show toast and redirect
        if (responses.some((r) => r.status === 401)) {
          handleUnauthorized();
          return;
        }

        // Generic error handling for any non-OK
        const bad = responses.find((r) => !r.ok);
        if (bad) {
          throw new Error(`HTTP error! status: ${bad.status}`);
        }

        const [created, liked, saved, reposted, me] =
          await Promise.all(responses.map((r) => r.json()));

        setCreatedPosts(created);
        setLikedPosts(liked);
        setSavedPosts(saved);
        setRepostedPosts(
          reposted.map((item: any) => ({ ...item, reposted: true }))
        );
        setMine(me);
        setMore({
          created: created.length === TAB_PAGE,
          liked: liked.length === TAB_PAGE,
          saved: saved.length === TAB_PAGE,
          reposted: reposted.length === TAB_PAGE,
        });

      } catch (error) {
        console.error("Error fetching profile data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchProfileData();
  }, [user]);

  // The next page of the open tab (Opinion = your cards and your reposts).
  const loadMoreTab = async () => {
    if (!user || loadingMore) return;
    const lists = {
      created: [createdPosts, setCreatedPosts],
      liked: [likedPosts, setLikedPosts],
      saved: [savedPosts, setSavedPosts],
      reposted: [repostedPosts, setRepostedPosts],
    } as const;
    const kinds = (activeTab === "opinion" ? ["created", "reposted"] : [activeTab]).filter(
      (k): k is keyof typeof lists => k in lists && more[k as keyof typeof more],
    );
    if (!kinds.length) return;
    setLoadingMore(true);
    try {
      const orgId = getActiveOrgId();
      const headers = { Authorization: `Bearer ${localStorage.getItem("token")}` };
      for (const k of kinds) {
        const [have, set] = lists[k];
        const r = await fetch(`/nest-api/orgs/${orgId}/profilefeed/${user.username}/${k}?limit=${TAB_PAGE}&offset=${have.length}`, { headers });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const page: CardItem[] = await r.json();
        const seen = new Set(have.map((c) => c.id));
        set((prev: CardItem[]) => [...prev, ...page.filter((c) => !seen.has(c.id)).map((c) => (k === "reposted" ? { ...c, reposted: true } : c))]);
        setMore((m) => ({ ...m, [k]: page.length === TAB_PAGE }));
      }
    } catch {
      toast.error("Couldn't load more. Try again.");
    } finally {
      setLoadingMore(false);
    }
  };
  const tabHasMore = activeTab === "opinion" ? more.created || more.reposted : !!more[activeTab as keyof typeof more];

  const getCurrentTabData = () => {
    const allData = {
      opinion: opinionPosts,
      liked: likedPosts,
      saved: savedPosts,
    };

    // Liked and Saved arrive newest first (by when you liked or saved);
    // Opinion is merged in that order above. Keep it.
    const data = allData[activeTab as keyof typeof allData] || [];

    return data.filter((item) => {
      return (
        !searchTerm ||
        item.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.text?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    });
  };

  // Open the feed card behind this profile post, in its own space. The
  // server finds it by the profile item, else by title/description/author
  // (reposts), across all cards rather than just the newest few.
  const handleCardClick = async (item: CardItem) => {
    try {
      const hit = await lookupFeedCard(item);
      if (hit.layerId)
        localStorage.setItem("lastVisitedCardLayerid", String(hit.layerId));
      router.push(`/event/${hit.id}`);
    } catch (error) {
      console.error("Could not find matching homefeed item", error);
      toast.error("Couldn't open this card. It may have been removed.");
    }
  };

  const refreshCounts = async () => {
    const orgId = getActiveOrgId();
    if (!user || !orgId) return;
    const r = await fetch(`/nest-api/orgs/${orgId}/profileusers/${encodeURIComponent(user.username)}`);
    if (r.ok) setMine(await r.json());
  };

  const openPerson = (username: string) => {
    setShowFollowersModal(false);
    setShowFollowingModal(false);
    if (username === user?.username) return;
    localStorage.setItem("profileUsername", username);
    router.push(`/profile/user?u=${encodeURIComponent(username)}`);
  };

  const handleEditProfile = () => {
    router.push("/profile/edit");
  };

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--mk-paper)]">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-[3px] border-2 border-[var(--mk-rule)] border-t-[var(--mk-indigo)]"></div>
          <p className="tracking-tight text-[var(--mk-ink-2)]">Loading...</p>
        </div>
      </div>
    );
  }

  const currentTabData = getCurrentTabData();

  const handleUserTagClick = (username: string) => {
    if (username === user?.username) {
      router.push("/profile");
    } else {
      localStorage.setItem("profileUsername", username);
      router.push("/profile/user");
    }
  };

  // @id link: open that card in its own space, selected.
  const handleCardTagClick = (cardId: number) => {
    router.push(`/event/${cardId}`);
  };

  const iconBtn =
    "grid h-9 w-9 place-items-center rounded-[4px] border border-[var(--mk-ink)] bg-white text-[var(--mk-ink)] hover:bg-[var(--mk-indigo-soft)]";
  const statCell = "border-b border-r border-[var(--mk-ink)] px-4 py-3 text-left";

  return (
    <div className="min-h-screen bg-[var(--mk-paper)] text-[var(--mk-ink)]">
      <AppNav
        active="profile"
        search={{ value: searchTerm, onChange: setSearchTerm, placeholder: "Search your posts..." }}
        unreadCount={unreadCount}
        onNotifications={() => setIsNotificationsPopupOpen(true)}
        onInbox={() => setIsInboxPopupOpen(true)}
        onSettings={() => setIsSettingsPopupOpen(true)}
      />

      {/* Main Content */}
      <main className="pt-34 md:pt-20 px-4 pb-8">
        <div className="max-w-6xl mx-auto">
          {/* Profile Header */}
          <Window title={`profile://${user.username}`} className="mb-8">
            <div className="flex flex-col gap-6 p-4 sm:p-6 lg:flex-row lg:items-start lg:gap-8">
              {/* Profile Picture */}
              <div className="relative group self-center lg:self-start">
                <div className="h-24 w-24 overflow-hidden rounded-[4px] border border-[var(--mk-ink)] sm:h-32 sm:w-32">
                  {user.image ? (
                    <Image
                      src={
                        user.image || "/placeholder.svg?height=128&width=128"
                      }
                      alt={user.name}
                      width={128}
                      height={128}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[var(--mk-indigo)]">
                      <span className="mk-display text-[2rem] text-white">
                        {user.name.charAt(0).toUpperCase()}
                      </span>
                    </div>
                  )}
                </div>
                <button
                  aria-label="Change photo"
                  className={`absolute bottom-1.5 right-1.5 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 ${iconBtn} h-8 w-8`}
                >
                  <Camera className="w-4 h-4" />
                </button>
              </div>

              {/* Profile Info */}
              <div className="w-full flex-1 text-center lg:text-left">
                <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <PixelLabel className="mb-3 justify-center lg:justify-start">Profile</PixelLabel>
                    <h1 className="mk-display text-[2rem] text-[var(--mk-ink)] sm:text-[2.6rem]">
                      {user.name}
                    </h1>
                    <p className="mt-2 text-[15px] font-semibold tracking-tight text-[var(--mk-indigo)]">
                      @{user.username}
                    </p>
                    {user.tagline && (
                      <p className="mt-2 max-w-xl text-[15px] tracking-[-0.01em] text-[var(--mk-ink-2)]">{user.tagline}</p>
                    )}
                    <ProfileAbout bio={user.bio} location={user.location} website={user.website} />
                  </div>

                  <div className="flex items-center justify-center gap-2 lg:justify-end">
                    <button
                      onClick={handleEditProfile}
                      className={`${btn.plain} px-3.5 py-1.5 text-[14px]`}
                    >
                      <Edit className="w-4 h-4" />
                      <span>Edit</span>
                    </button>
                    <ProfileActions username={user.username} name={user.name} own onEdit={handleEditProfile} />
                  </div>
                </div>

                {/* Stats: ruled grid */}
                <div className="grid grid-cols-2 border-l border-t border-[var(--mk-ink)] bg-white sm:grid-cols-5">
                  <div className={statCell}>
                    <span className="block mk-display text-[1.8rem] tabular-nums text-[var(--mk-ink)]">
                      {mine.posts ?? createdPosts.length}
                    </span>
                    <span className={`${tag} mt-1 block`}>Posts</span>
                  </div>
                  <button
                    onClick={() => setShowFollowersModal(true)}
                    className={`${statCell} transition-colors hover:bg-[var(--mk-indigo-soft)]`}
                  >
                    <span className="block mk-display text-[1.8rem] tabular-nums text-[var(--mk-indigo)]">
                      {mine.followers ?? 0}
                    </span>
                    <span className={`${tag} mt-1 block`}>Followers</span>
                  </button>
                  <button
                    onClick={() => setShowFollowingModal(true)}
                    className={`${statCell} transition-colors hover:bg-[var(--mk-indigo-soft)]`}
                  >
                    <span className="block mk-display text-[1.8rem] tabular-nums text-[var(--mk-indigo)]">
                      {mine.following ?? 0}
                    </span>
                    <span className={`${tag} mt-1 block`}>Following</span>
                  </button>
                  <div className={statCell}>
                    <span className="block mk-display text-[1.8rem] tabular-nums text-[var(--mk-ink)]">
                      {mine.likesReceived ?? 0}
                    </span>
                    <span className={`${tag} mt-1 block`}>Likes received</span>
                  </div>
                  <div className={`${statCell} col-span-2 sm:col-span-1`}>
                    <span className="block mk-display text-[1.8rem] tabular-nums text-[var(--mk-cyan-deep)]">
                      {mine.commentsReceived ?? 0}
                    </span>
                    <span className={`${tag} mt-1 block`}>Comments received</span>
                  </div>
                </div>
              </div>
            </div>
          </Window>

          <ContributionPanel orgId={getActiveOrgId()} username={user.username} name={user.name} own />

          {/* Tabs */}
          <div className="mb-8 flex justify-center">
            <div
              role="tablist"
              className="mk-hard-sm flex max-w-full gap-1 overflow-x-auto rounded-[6px] border border-[var(--mk-ink)] bg-white p-1 scrollbar-hide"
            >
              {tabs.map((tab) => {
                const IconComponent = tab.icon;
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex flex-shrink-0 items-center gap-2 rounded-[4px] px-3 py-2 text-[14px] font-semibold tracking-tight transition-colors sm:px-5 ${
                      selected
                        ? "bg-[var(--mk-ink)] text-white"
                        : "text-[var(--mk-ink-2)] hover:bg-[var(--mk-indigo-soft)]"
                    }`}
                  >
                    <IconComponent className="w-4 h-4 flex-shrink-0" />
                    <span className="whitespace-nowrap">{tab.name}</span>
                    <span
                      className={`text-[12px] tabular-nums ${
                        selected ? "text-white/70" : "text-[var(--mk-ink-2)]"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Content */}
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {[...Array(8)].map((_, index) => (
                <div key={index}>
                  <div className="overflow-hidden rounded-[5px] border border-[var(--mk-rule)] bg-white">
                    <div className="h-48 bg-[var(--mk-paper)]"></div>
                    <div className="p-4">
                      <div className="mb-2 h-4 w-3/4 rounded-[3px] bg-[var(--mk-rule)]"></div>
                      <div className="h-3 w-1/2 rounded-[3px] bg-[var(--mk-rule)]"></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : currentTabData.length > 0 ? (
            <MasonryGrid>
              {currentTabData.map((item) => (
                <Card
                  key={item.id}
                  user={item.username}
                  title={item.title}
                  description={item.description}
                  text={item.text}
                  blocks={item.blocks}
                  image={item.image}
                  picture={item.picture}
                  reposted={item.reposted}
                  onClick={() => handleCardClick(item)}
                  onUserTagClick={handleUserTagClick}
                  onCardTagClick={handleCardTagClick}
                  space={spaceLabel(item.space?.topic, item.title, () => handleCardClick(item))}
                  edited={!!item.editedAt}
                />
              ))}
            </MasonryGrid>
          ) : null}
          {!isLoading && tabHasMore && (
            <div className="flex justify-center py-6">
              <button type="button" onClick={loadMoreTab} disabled={loadingMore} className={`${btn.plain} px-4 py-2 text-[14px]`}>
                {loadingMore ? "Loading…" : "Show more"}
              </button>
            </div>
          )}
          {isLoading || currentTabData.length > 0 ? null : (
            <div className="mk-hard-sm mx-auto max-w-md rounded-[6px] border border-[var(--mk-ink)] bg-white px-6 py-12 text-center">
              <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-[4px] border border-[var(--mk-ink)] bg-[var(--mk-indigo-soft)]">
                <Grid3X3 className="h-8 w-8 text-[var(--mk-indigo)]" />
              </div>
              <div className="mb-2 text-[18px] font-bold tracking-[-0.03em] text-[var(--mk-ink)]">
                No {activeTab} posts yet
              </div>
              <div className="mb-4 text-[14px] tracking-tight text-[var(--mk-ink-2)]">
                {activeTab === "created"
                  ? "Start creating amazing content!"
                  : `You haven't ${activeTab} any posts yet.`}
              </div>
              {activeTab === "created" && (
                <Link
                  href="/create"
                  onClick={() => localStorage.removeItem("selectedCard")}
                  className={`${btn.primary} px-4 py-2 text-[14px]`}
                >
                  <span>Create Your First Post</span>
                </Link>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Popups */}
      <InboxPopup
        isOpen={isInboxPopupOpen}
        onClose={() => setIsInboxPopupOpen(false)}
      />
      <SettingsPopup
        isOpen={isSettingsPopupOpen}
        onClose={() => setIsSettingsPopupOpen(false)}
      />
      <NotificationsPopup
        isOpen={isNotificationsPopupOpen}
        onClose={() => setIsNotificationsPopupOpen(false)}
        onAllRead={() => setUnreadCount(0)}
      />
      {/* Followers / Following (yours: remove followers, unfollow) */}
      <PeopleModal
        open={showFollowersModal}
        onClose={() => setShowFollowersModal(false)}
        username={user.username}
        which="followers"
        own
        onOpenProfile={openPerson}
        onChange={refreshCounts}
      />
      <PeopleModal
        open={showFollowingModal}
        onClose={() => setShowFollowingModal(false)}
        username={user.username}
        which="following"
        own
        onOpenProfile={openPerson}
        onChange={refreshCounts}
      />
    </div>
  );
}
