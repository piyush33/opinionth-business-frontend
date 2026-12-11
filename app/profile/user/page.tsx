"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { lookupFeedCard, spaceLabel } from "@/lib/feed";
import { toast } from "sonner";
import {
  MessageCircle,
  MessageSquare,
  Heart,
  Bookmark,
  UserPlus,
  UserMinus,
  ArrowLeft,
  X,
  SparklesIcon as Bubbles,
} from "lucide-react";
import Image from "next/image";
import Card from "@/components/card";
import MasonryGrid from "@/components/masonry-grid";
import InboxPopup from "@/components/popups/inbox-popup";
import SettingsPopup from "@/components/popups/settings-popup";
import NotificationsPopup from "@/components/popups/notifications-popup";
import PeopleModal from "@/components/people/PeopleModal";
import { follow, unfollow } from "@/lib/follow";
import axios from "axios";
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


// add this helper inside your component file
const getActiveOrgId = (): number | null => {
  if (typeof window === "undefined") return null; // guard SSR
  const raw = window.localStorage.getItem("activeOrg");
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { id: number } | number;
    return typeof parsed === "number" ? parsed || null : parsed?.id ?? null;
  } catch {
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  }
};

/** Cards per page on profile tabs. */
const TAB_PAGE = 30;

export default function ProfileUserPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null); // Current logged-in user
  const [profileUser, setProfileUser] = useState<any>(null); // User being viewed
  const [activeTab, setActiveTab] = useState("opinion");
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [showChatInterface, setShowChatInterface] = useState(false);

  // Profile data states
  const [createdPosts, setCreatedPosts] = useState<CardItem[]>([]);
  const [likedPosts, setLikedPosts] = useState<CardItem[]>([]);
  const [savedPosts, setSavedPosts] = useState<CardItem[]>([]);
  const [repostedPosts, setRepostedPosts] = useState<CardItem[]>([]);
  // Their cards and reposts load 30 at a time.
  const [more, setMore] = useState({ created: false, reposted: false, liked: false });
  const [loadingMore, setLoadingMore] = useState(false);

  // Modal states
  const [showFollowersModal, setShowFollowersModal] = useState(false);
  const [showFollowingModal, setShowFollowingModal] = useState(false);
  const [isInboxPopupOpen, setIsInboxPopupOpen] = useState(false);
  const [isSettingsPopupOpen, setIsSettingsPopupOpen] = useState(false);
  const [isNotificationsPopupOpen, setIsNotificationsPopupOpen] =
    useState(false);
  const [orgId, setOrgId] = useState<number | null>(() => getActiveOrgId());
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    setOrgId(getActiveOrgId());
  }, []);

  type ActiveOrg = { id: number; name: string; slug: string } | null;

  const handleUnauthorized = () => {
    toast.error("Session expired. Please sign in again.");
    localStorage.removeItem("token");
    localStorage.removeItem("profileUser");
    setTimeout(() => router.replace("/login"), 1000);
  };

  // Combined opinion posts (created + reposted)
  // Your cards and your reposts, by when each happened (a repost of an old
  // card goes on top when you repost it).
  const opinionPosts = [...createdPosts, ...repostedPosts].sort(latestFirst);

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

  const tabs = [
    {
      id: "opinion",
      name: "Opinion",
      icon: Bubbles,
      count: `${opinionPosts.length}${more.created || more.reposted ? "+" : ""}`,
    },
    {
      id: "liked",
      name: "Liked",
      icon: Heart,
      count: `${likedPosts.length}${more.liked ? "+" : ""}`,
    },
    // What someone saved is private to them.
  ];

  useEffect(() => {
    // Get current user from localStorage
    const userData = localStorage.getItem("profileUser");
    if (userData) {
      setUser(JSON.parse(userData));
    }

    // A shared link names the person (?u=username); else the one picked in the app.
    const fromLink = new URLSearchParams(window.location.search).get("u");
    if (fromLink) {
      let me: string | undefined;
      try {
        me = JSON.parse(userData || "null")?.username;
      } catch {
        /* unreadable */
      }
      if (fromLink === me) {
        router.replace("/profile");
        return;
      }
      localStorage.setItem("profileUsername", fromLink);
    }
    const profileUsername = localStorage.getItem("profileUsername");
    if (profileUsername) {
      fetchProfileUser(profileUsername);
    } else {
      router.push("/profile");
    }
  }, [router, orgId]);

  const fetchProfileUser = async (username: string) => {
    try {
      const token = localStorage.getItem("token");
      const response = await axios.get(
        `/nest-api/orgs/${orgId}/profileusers/${username}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setProfileUser(response.data);
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      console.error("Error fetching profile user:", error);
      router.push("/profile");
    }
  };

  useEffect(() => {
    const fetchProfileData = async () => {
      if (!profileUser || !user) return;

      setIsLoading(true);
      try {
        const token = localStorage.getItem("token");

        // Their cards, reposts and likes (the server only returns cards you can see)
        const [createdRes, repostedRes, likedRes] =
          await Promise.all([
            fetch(
              `/nest-api/orgs/${orgId}/profilefeed/${profileUser.username}/created?limit=${TAB_PAGE}`,
              {
                headers: { Authorization: `Bearer ${token}` },
              }
            ),
            fetch(
              `/nest-api/orgs/${orgId}/profilefeed/${profileUser.username}/reposted?limit=${TAB_PAGE}`,
              {
                headers: { Authorization: `Bearer ${token}` },
              }
            ),
            fetch(`/nest-api/orgs/${orgId}/profilefeed/${profileUser.username}/liked?limit=${TAB_PAGE}`, {
              headers: { Authorization: `Bearer ${token}` },
            }),
          ]);

        const [created, reposted] = await Promise.all([
          createdRes.json(),
          repostedRes.json(),
        ]);
        // An older server answers [] for someone else's likes; treat errors the same.
        const liked: CardItem[] = likedRes.ok ? await likedRes.json().catch(() => []) : [];

        // Filter only public posts for other users
        const publicCreated = created.filter((item: any) => !item.privacy);
        const publicReposted = reposted
          .filter((item: any) => !item.privacy)
          .map((item: any) => ({ ...item, reposted: true }));

        setCreatedPosts(publicCreated);
        setRepostedPosts(publicReposted);
        setLikedPosts(liked.filter((item: any) => !item.privacy));
        setMore({ created: created.length === TAB_PAGE, reposted: reposted.length === TAB_PAGE, liked: liked.length === TAB_PAGE });

        // What someone saved stays private to them.
        setSavedPosts([]);



      } catch (error) {
        console.error("Error fetching profile data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchProfileData();
  }, [profileUser, user]);

  const loadMoreTab = async () => {
    if (!profileUser || loadingMore) return;
    setLoadingMore(true);
    try {
      const headers = { Authorization: `Bearer ${localStorage.getItem("token")}` };
      // The open tab's lists: Opinion is cards and reposts, Liked is likes.
      const kinds = (activeTab === "liked" ? (["liked"] as const) : (["created", "reposted"] as const)).filter((k) => more[k]);
      for (const k of kinds) {
        const have = k === "created" ? createdPosts : k === "reposted" ? repostedPosts : likedPosts;
        const r = await fetch(`/nest-api/orgs/${orgId}/profilefeed/${profileUser.username}/${k}?limit=${TAB_PAGE}&offset=${have.length}`, { headers });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const page: CardItem[] = await r.json();
        const seen = new Set(have.map((c) => c.id));
        const add = page.filter((c) => !seen.has(c.id)).map((c) => (k === "reposted" ? { ...c, reposted: true } : c));
        (k === "created" ? setCreatedPosts : k === "reposted" ? setRepostedPosts : setLikedPosts)((prev) => [...prev, ...add]);
        setMore((m) => ({ ...m, [k]: page.length === TAB_PAGE }));
      }
    } catch {
      toast.error("Couldn't load more. Try again.");
    } finally {
      setLoadingMore(false);
    }
  };

  const getCurrentTabData = () => {
    const allData = {
      opinion: opinionPosts,
      liked: likedPosts,
      saved: savedPosts,
    };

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

  // Follow / unfollow (the server records it from your login) and refresh
  // the counts from the answer.
  const [followBusy, setFollowBusy] = useState(false);
  const handleFollowToggle = async () => {
    if (!profileUser || followBusy) return;
    setFollowBusy(true);
    try {
      const rel = profileUser.iFollow ? await unfollow(profileUser.username) : await follow(profileUser.username);
      setProfileUser((p: any) => ({ ...p, ...rel }));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't update. Try again.");
    } finally {
      setFollowBusy(false);
    }
  };

  const refreshProfile = () => profileUser && fetchProfileUser(profileUser.username);

  // Open someone from a followers/following list (yourself: your profile).
  const openPerson = (username: string) => {
    setShowFollowersModal(false);
    setShowFollowingModal(false);
    if (username === user?.username) return router.push("/profile");
    localStorage.setItem("profileUsername", username);
    router.replace(`/profile/user?u=${encodeURIComponent(username)}`);
    fetchProfileUser(username);
  };

  const handleMessageClick = () => {
    setShowChatInterface(true);
  };

  if (!user || !profileUser) {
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
        active={null}
        search={{ value: searchTerm, onChange: setSearchTerm, placeholder: "Search posts..." }}
        unreadCount={unreadCount}
        onNotifications={() => setIsNotificationsPopupOpen(true)}
        onInbox={() => setIsInboxPopupOpen(true)}
        onSettings={() => setIsSettingsPopupOpen(true)}
      />

      {/* Main Content */}
      <main className="pt-34 md:pt-20 px-4 pb-8">
        <div className="max-w-6xl mx-auto">
          <button
            onClick={() => router.back()}
            className={`${btn.plain} mb-4 px-3 py-1.5 text-[14px]`}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          {/* Profile Header */}
          <Window title={`profile://${profileUser.username}`} className="mb-8">
            <div className="flex flex-col gap-6 p-4 sm:p-6 lg:flex-row lg:items-start lg:gap-8">
              {/* Profile Picture */}
              <div className="relative self-center lg:self-start">
                <div className="h-24 w-24 overflow-hidden rounded-[4px] border border-[var(--mk-ink)] sm:h-32 sm:w-32">
                  {profileUser.image ? (
                    <Image
                      src={
                        profileUser.image ||
                        "/placeholder.svg?height=128&width=128"
                      }
                      alt={profileUser.name}
                      width={128}
                      height={128}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[var(--mk-indigo)]">
                      <span className="mk-display text-[2rem] text-white">
                        {profileUser.name.charAt(0).toUpperCase()}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Profile Info */}
              <div className="w-full flex-1 text-center lg:text-left">
                <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <PixelLabel className="mb-3 justify-center lg:justify-start">Profile</PixelLabel>
                    <h1 className="mk-display text-[2rem] text-[var(--mk-ink)] sm:text-[2.6rem]">
                      {profileUser.name}
                    </h1>
                    <p className="mt-2 text-[15px] font-semibold tracking-tight text-[var(--mk-indigo)]">
                      @{profileUser.username}
                    </p>
                    {profileUser.tagline && (
                      <p className="mt-2 max-w-xl text-[15px] tracking-[-0.01em] text-[var(--mk-ink-2)]">
                        {profileUser.tagline}
                      </p>
                    )}
                    <ProfileAbout bio={profileUser.bio} location={profileUser.location} website={profileUser.website} />
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2 lg:justify-end">
                    {profileUser.followsMe && (
                      <span className={`${tag} rounded-[3px] border border-[var(--mk-rule)] bg-[var(--mk-paper)] px-2 py-1`}>Follows you</span>
                    )}
                    <button
                      onClick={handleFollowToggle}
                      disabled={followBusy}
                      className={`${profileUser.iFollow ? btn.plain : btn.primary} group/f px-4 py-1.5 text-[14px]`}
                    >
                      {profileUser.iFollow ? (
                        <>
                          <UserMinus className="w-4 h-4" />
                          <span className="group-hover/f:hidden">Following</span>
                          <span className="hidden group-hover/f:inline">Unfollow</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-4 h-4" />
                          <span>{profileUser.followsMe ? "Follow back" : "Follow"}</span>
                        </>
                      )}
                    </button>

                    <button
                      onClick={handleMessageClick}
                      className={`${btn.plain} px-4 py-1.5 text-[14px]`}
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Message</span>
                    </button>

                    <ProfileActions username={profileUser.username} name={profileUser.name} own={false} onMessage={handleMessageClick} />
                  </div>
                </div>

                {/* Stats: ruled grid */}
                <div className="grid grid-cols-2 border-l border-t border-[var(--mk-ink)] bg-white sm:grid-cols-5">
                  <div className={statCell}>
                    <span className="block mk-display text-[1.8rem] tabular-nums text-[var(--mk-ink)]">
                      {profileUser.posts ?? 0}
                    </span>
                    <span className={`${tag} mt-1 block`}>Posts</span>
                  </div>
                  <button
                    onClick={() => setShowFollowersModal(true)}
                    className={`${statCell} transition-colors hover:bg-[var(--mk-indigo-soft)]`}
                  >
                    <span className="block mk-display text-[1.8rem] tabular-nums text-[var(--mk-indigo)]">
                      {profileUser.followers ?? 0}
                    </span>
                    <span className={`${tag} mt-1 block`}>Followers</span>
                  </button>
                  <button
                    onClick={() => setShowFollowingModal(true)}
                    className={`${statCell} transition-colors hover:bg-[var(--mk-indigo-soft)]`}
                  >
                    <span className="block mk-display text-[1.8rem] tabular-nums text-[var(--mk-indigo)]">
                      {profileUser.following ?? 0}
                    </span>
                    <span className={`${tag} mt-1 block`}>Following</span>
                  </button>
                  <div className={statCell}>
                    <span className="block mk-display text-[1.8rem] tabular-nums text-[var(--mk-ink)]">
                      {profileUser.likesReceived ?? 0}
                    </span>
                    <span className={`${tag} mt-1 block`}>Likes received</span>
                  </div>
                  <div className={`${statCell} col-span-2 sm:col-span-1`}>
                    <span className="block mk-display text-[1.8rem] tabular-nums text-[var(--mk-cyan-deep)]">
                      {profileUser.commentsReceived ?? 0}
                    </span>
                    <span className={`${tag} mt-1 block`}>Comments received</span>
                  </div>
                </div>
              </div>
            </div>
          </Window>

          <ContributionPanel orgId={orgId} username={profileUser.username} name={profileUser.name} own={false} />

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
                  key={`${item.id}-${item.reposted ? "repost" : "created"}`}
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
          {!isLoading && ((activeTab === "opinion" && (more.created || more.reposted)) || (activeTab === "liked" && more.liked)) && (
            <div className="flex justify-center py-6">
              <button type="button" onClick={loadMoreTab} disabled={loadingMore} className={`${btn.plain} px-4 py-2 text-[14px]`}>
                {loadingMore ? "Loading…" : "Show more"}
              </button>
            </div>
          )}
          {isLoading || currentTabData.length > 0 ? null : (
            <div className="mk-hard-sm mx-auto max-w-md rounded-[6px] border border-[var(--mk-ink)] bg-white px-6 py-12 text-center">
              <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-[4px] border border-[var(--mk-ink)] bg-[var(--mk-indigo-soft)]">
                <MessageSquare className="h-8 w-8 text-[var(--mk-indigo)]" />
              </div>
              <div className="mb-2 text-[18px] font-bold tracking-[-0.03em] text-[var(--mk-ink)]">
                No {activeTab} yet
              </div>
              <div className="text-[14px] tracking-tight text-[var(--mk-ink-2)]">
                {activeTab === "opinion"
                  ? `${profileUser.name} hasn't shared any opinions yet.`
                  : activeTab === "liked"
                    ? `${profileUser.name} hasn't liked any cards you can see yet.`
                    : `No ${activeTab} posts available.`}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Followers / Following */}
      <PeopleModal
        open={showFollowersModal}
        onClose={() => setShowFollowersModal(false)}
        username={profileUser.username}
        which="followers"
        own={false}
        onOpenProfile={openPerson}
        onChange={refreshProfile}
      />
      <PeopleModal
        open={showFollowingModal}
        onClose={() => setShowFollowingModal(false)}
        username={profileUser.username}
        which="following"
        own={false}
        onOpenProfile={openPerson}
        onChange={refreshProfile}
      />

      {/* Popups */}
      <InboxPopup
        isOpen={isInboxPopupOpen || showChatInterface}
        onClose={() => {
          setIsInboxPopupOpen(false);
          setShowChatInterface(false);
        }}
        startWith={showChatInterface && profileUser ? { username: profileUser.username, name: profileUser.name ?? null, image: profileUser.image ?? null } : null}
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
    </div>
  );
}
