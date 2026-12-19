"use client";

import type React from "react";
import { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import Image from "next/image";
import {
  MessageCircle,
  ArrowLeft,
  X,
  Heart,
  Share,
  Bookmark,
  MoreHorizontal,
  ExternalLink,
  Pencil,
} from "lucide-react";
import MasonryGrid from "@/components/masonry-grid";
import { CommentSection } from "@/components/comment-section";
import { PopupMenu } from "@/components/popup-menu";
import Card from "@/components/card";
import PersonaChip from "@/components/profile/PersonaChip";
import { shareCard } from "@/lib/share";
import InboxPopup from "@/components/popups/inbox-popup";
import SettingsPopup from "@/components/popups/settings-popup";
import NotificationsPopup from "@/components/popups/notifications-popup";
import axios from "axios";
import ZoomPanImage from "@/components/ZoomPanImage";
import AppNav from "@/components/app/AppNav";
import { PixelLabel, Window, btn, tag } from "@/components/app/ui";
import BlockView from "@/components/blocks/BlockView";
import ImageViewer from "@/components/blocks/ImageViewer";
import { isMediaLink, type MediaBlock } from "@/lib/blocks";
import { ExportMenu, ShareControl } from "@/components/artifacts/ArtifactActions";
import { isHybrid, type Block } from "@/lib/blocks";
import { API_ORIGIN, mediaUrl } from "@/lib/api";
import { loadStats, optimistic, setInteraction, type CardStats, type Kind } from "@/lib/interactions";

// Types
interface CardData {
  id: number;
  title: string;
  description: string;
  text?: string;
  image?: string;
  username: string;
  picture?: string;
  layer: Record<string, any>;
  createdAt?: string;
  weblink?: string;
  reposted: boolean;
  phase?: string;
  blocks?: Block[] | null;
  shareToken?: string | null;
  editedAt?: string | null;
  category?: string;
  roleTypes?: string[];
}

interface Comment {
  id: string;
  username: string;
  image?: string;
  comment: string;
  replies: Reply[];
  createdAt?: string;
}

interface Reply {
  id: string;
  username: string;
  image?: string;
  reply: string;
  createdAt?: string;
}

interface UserProfile {
  id: string;
  username: string;
  image?: string;
  followers?: number;
}


// Constants
const API_BASE_URL = API_ORIGIN;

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

// Custom hooks
const useAuth = () => {
  const getAuthHeaders = useCallback(() => {
    const token = localStorage.getItem("token");
    return {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    };
  }, []);

  const getUser = useCallback((): UserProfile | null => {
    const userData = localStorage.getItem("profileUser");
    return userData ? JSON.parse(userData) : null;
  }, []);

  return { getAuthHeaders, getUser };
};

// API service
const createApiService = (
  getAuthHeaders: () => Record<string, string>,
  getUser: () => UserProfile | null,
  onUnauthorized: () => void
) => ({
  fetchHomeFeed: async (): Promise<CardData[]> => {
    const orgId = getActiveOrgId();
    const user = getUser();

    const response = await fetch(
      `${API_BASE_URL}/orgs/${orgId}/homefeed/user/${user?.username}`,
      {
        headers: getAuthHeaders(),
      }
    );
    if (response.status === 401) {
      onUnauthorized();
      throw new Error("Unauthorized");
    }
    if (!response.ok) throw new Error("Failed to fetch home feed");
    return response.json();
  },

  fetchComments: async (cardId: number): Promise<Comment[]> => {
    const response = await fetch(`${API_BASE_URL}/comments/${cardId}`, {
      headers: getAuthHeaders(),
    });
    if (!response.ok) throw new Error("Failed to fetch comments");
    return response.json();
  },

  /** One card by id, if you can see it (locked/private cards are 404). */
  fetchCard: async (cardId: number): Promise<CardData> => {
    const orgId = getActiveOrgId();
    const user = getUser();
    const response = await fetch(
      `${API_BASE_URL}/orgs/${orgId}/homefeed/item/${cardId}/user/${encodeURIComponent(user?.username ?? "")}`,
      { headers: getAuthHeaders() }
    );
    if (!response.ok) throw new Error(response.status === 404 || response.status === 403 ? "This card isn't available. It may have been deleted, or it's in a space you're not part of." : "Couldn't load this card.");
    return response.json();
  },

  // The author comes from your login; only the text is sent.
  postComment: async (
    cardId: number,
    _username: string,
    _image: string,
    comment: string
  ) => {
    const response = await fetch(`${API_BASE_URL}/comments/${cardId}`, {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify({ comment }),
    });
    if (!response.ok) throw new Error("Failed to post comment");
    return response.json();
  },

  postReply: async (
    commentId: string,
    _username: string,
    _image: string,
    reply: string
  ) => {
    const response = await fetch(
      `${API_BASE_URL}/comments/${commentId}/replies`,
      {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ reply }),
      }
    );
    if (!response.ok) throw new Error("Failed to post reply");
    return response.json();
  },

  deleteComment: async (commentId: string) => {
    const response = await fetch(`${API_BASE_URL}/comments/${commentId}`, { method: "DELETE", headers: getAuthHeaders() });
    if (!response.ok) throw new Error("Couldn't delete the comment");
  },

  deleteReply: async (replyId: string) => {
    const response = await fetch(`${API_BASE_URL}/comments/replies/${replyId}`, { method: "DELETE", headers: getAuthHeaders() });
    if (!response.ok) throw new Error("Couldn't delete the reply");
  },

  // The server deletes the card with its profile copy, likes and comments.
  deleteCardByContent: async (card: CardData, username: string) => {
    const orgId = getActiveOrgId();
    const response = await fetch(
      `${API_BASE_URL}/orgs/${orgId}/homefeed/item/${card.id}/user/${encodeURIComponent(username)}`,
      { method: "DELETE", headers: getAuthHeaders() }
    );
    if (!response.ok) throw new Error("Couldn't delete the card");
  },
});

export default function CardExpansionPage() {
  // Auth and API
  const { getAuthHeaders, getUser } = useAuth();

  // Router
  const router = useRouter();
  const params = useParams<{ id: string }>();

  // Core state
  const [card, setCard] = useState<CardData | null>(null);
  // A simple card's picture, full screen with zoom (on a phone).
  const [imageOpen, setImageOpen] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [feedCards, setFeedCards] = useState<CardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Comment state
  const [newComment, setNewComment] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");

  // UI state
  const [showPopupMenu, setShowPopupMenu] = useState(false);
  const [popupPosition, setPopupPosition] = useState({ x: 0, y: 0 });
  const [searchTerm, setSearchTerm] = useState("");
  const [showComments, setShowComments] = useState(false);

  // Popup states
  const [isNotificationsPopupOpen, setIsNotificationsPopupOpen] =
    useState(false);
  const [isInboxPopupOpen, setIsInboxPopupOpen] = useState(false);
  const [isSettingsPopupOpen, setIsSettingsPopupOpen] = useState(false);

  // Interaction states
  // Real counts and your like/save state for this card.
  const [cardStats, setCardStats] = useState<CardStats | undefined>(undefined);
  const [unreadCount, setUnreadCount] = useState(0);

  // Central handler
  const handleUnauthorized = useCallback(() => {
    try {
      toast.error("Session expired. Please sign in again.");
    } catch {}
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("profileUser");
    setTimeout(() => router.replace("/login"), 1000);
  }, [router]);

  const apiService = useMemo(
    () => createApiService(getAuthHeaders, getUser, handleUnauthorized),
    [getAuthHeaders]
  );

  // Initialize user and cleanup
  useEffect(() => {
    const user = getUser();
    if (user) {
      setUserProfile(user);
    }

    // Cleanup
    return () => {
      localStorage.removeItem("selectedCard");
    };
  }, [getUser]);

  async function refreshUnread() {
    const orgId = getActiveOrgId();
    if (!orgId || !userProfile) return;
    try {
      const res = await fetch(
        `/nest-api/orgs/${orgId}/notifications/user/${userProfile.username}/unread-count`
      );
      const { count } = await res.json();
      setUnreadCount(count || 0);
    } catch (e) {
      console.error("unread-count failed", e);
    }
  }

  // poll occasionally (optional) and on mount/user change
  useEffect(() => {
    if (!userProfile) return;
    refreshUnread();
    const id = setInterval(refreshUnread, 30000);
    return () => clearInterval(id);
  }, [userProfile]);

  // Load initial data
  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        setError(null);

        // The card in the link (shared links work); the copy saved when you
        // clicked it shows at once if it's the same card.
        const routeId = Number(params?.id);
        let stored: CardData | null = null;
        try {
          stored = JSON.parse(localStorage.getItem("expandedCard") || "null");
        } catch {
          /* unreadable */
        }
        const cardId = Number.isInteger(routeId) && routeId > 0 ? routeId : stored?.id;
        if (!cardId) throw new Error("No card selected");
        if (stored?.id === cardId) setCard(stored);

        const fresh = await apiService.fetchCard(cardId);
        // Merge only into the same card (a link to another card replaces it).
        setCard((prev) => (prev?.id === fresh.id ? ({ ...prev, ...fresh } as CardData) : fresh));

        const [commentsData, feedData, st] = await Promise.all([
          apiService.fetchComments(cardId),
          apiService.fetchHomeFeed(),
          loadStats([cardId]),
        ]);
        setCardStats(st[cardId]);
        feedData.sort((a, b) => b.id - a.id);

        setComments(commentsData);
        setFeedCards(feedData);
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "An error occurred";
        setError(errorMessage);
        console.error("Error loading data:", err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
    // Following a link to another card (/card/112 from /card/150) loads it.
    window.scrollTo(0, 0);
  }, [apiService, params?.id]);

  // Helper functions
  const isLiked = useCallback((id: number) => id === card?.id && !!cardStats?.liked, [card?.id, cardStats]);
  const isSaved = useCallback((id: number) => id === card?.id && !!cardStats?.saved, [card?.id, cardStats]);

  // Event handlers
  const handleAddComment = useCallback(async () => {
    if (!newComment.trim() || !card || !userProfile) return;

    try {
      await apiService.postComment(
        card.id,
        userProfile.username,
        userProfile.image || "",
        newComment
      );
      setNewComment("");

      // Refresh comments
      const updatedComments = await apiService.fetchComments(card.id);
      setComments(updatedComments);
    } catch (err) {
      console.error("Error posting comment:", err);
    }
  }, [newComment, card, userProfile, apiService]);

  const handleAddReply = useCallback(
    async (commentId: string) => {
      if (!replyText.trim() || !userProfile) return;

      try {
        await apiService.postReply(
          commentId,
          userProfile.username,
          userProfile.image || "",
          replyText
        );
        setReplyText("");
        setReplyingTo(null);

        // Refresh comments
        if (card) {
          const updatedComments = await apiService.fetchComments(card.id);
          setComments(updatedComments);
        }
      } catch (err) {
        console.error("Error posting reply:", err);
      }
    },
    [replyText, userProfile, card, apiService]
  );

  const handleMoreClick = useCallback(
    (event: React.MouseEvent) => {
      event.stopPropagation();
      setPopupPosition({ x: event.clientX, y: event.clientY });
      setShowPopupMenu(!showPopupMenu);
    },
    [showPopupMenu]
  );

  const handleDeleteCard = useCallback(async () => {
    if (!card || !userProfile) return;

    try {
      await apiService.deleteCardByContent(card, userProfile.username);
      setShowPopupMenu(false);
      router.push("/home");
    } catch (err) {
      console.error("Error deleting card:", err);
    }
  }, [card, userProfile, apiService, router]);

  // Back goes to the card's space (with the card selected), wherever the
  // card was opened from, e.g. a notification. Cards outside a space go
  // back in history, or home when there is none.
  const goBack = useCallback(() => {
    if (card?.layer?.id) router.replace(`/event/${card.id}`);
    else if (window.history.length > 1) router.back();
    else router.push("/home");
  }, [card, router]);

  const handleCardClick = useCallback(
    (cardData: CardData) => {
      localStorage.setItem("expandedCard", JSON.stringify(cardData));
      router.push(`/event/${cardData.id}`);
    },
    [router]
  );

  const handleUserClick = useCallback(() => {
    if (!card || !userProfile) return;

    localStorage.setItem("profileUsername", card.username);
    if (card.username === userProfile.username) {
      router.push("/profile");
    } else {
      router.push("/profile/user");
    }
  }, [card, userProfile, router]);

  const handleUserTagClick = useCallback(
    (username: string) => {
      if (!userProfile) return;

      if (username === userProfile.username) {
        router.push("/profile");
      } else {
        localStorage.setItem("profileUsername", username);
        router.push("/profile/user");
      }
    },
    [userProfile, router]
  );

  // One idempotent call each; the answer carries the real counts.
  const toggle = useCallback(
    async (kind: Kind, item: CardData) => {
      if (!userProfile) return;
      const on = !(kind === "like" ? cardStats?.liked : cardStats?.saved);
      const before = cardStats;
      setCardStats((s0) => optimistic(s0, kind, on, item.id));
      try {
        const fresh = await setInteraction(kind, item.id, on);
        if (fresh) setCardStats(fresh);
      } catch (e) {
        setCardStats(before);
        toast.error(e instanceof Error ? e.message : "Couldn't update. Try again.");
      }
    },
    [userProfile, cardStats]
  );
  const handleLike = useCallback((e: React.MouseEvent, item: CardData) => {
    e.stopPropagation();
    toggle("like", item);
  }, [toggle]);
  const handleSave = useCallback((e: React.MouseEvent, item: CardData) => {
    e.stopPropagation();
    toggle("save", item);
  }, [toggle]);

  const handleShare = useCallback(() => {
    if (card) void shareCard(card);
  }, [card]);

  const navProps = {
    active: null,
    search: {
      value: searchTerm,
      onChange: setSearchTerm,
      placeholder: "Search posts...",
    },
    unreadCount,
    onNotifications: () => setIsNotificationsPopupOpen(true),
    onInbox: () => setIsInboxPopupOpen(true),
    onSettings: () => setIsSettingsPopupOpen(true),
  } as const;

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--mk-paper)] text-[var(--mk-ink)]">
        <AppNav {...navProps} />
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 pt-16">
          <div
            className="h-10 w-10 animate-spin border-2 border-[var(--mk-ink)] border-t-transparent motion-reduce:animate-none"
            aria-hidden
          />
          <span className={tag} role="status">
            Loading card…
          </span>
        </div>
      </div>
    );
  }

  // Error state
  if (error || !card || !userProfile) {
    return (
      <div className="min-h-screen bg-[var(--mk-paper)] text-[var(--mk-ink)]">
        <AppNav {...navProps} />
        <div className="flex min-h-screen items-center justify-center px-4 pt-16">
          <Window title="card://error" className="w-full max-w-sm">
            <div className="p-6 text-center">
              <h2 className="mb-2 text-xl font-bold tracking-[-0.03em]">
                {error ? "Error" : "No Card Selected"}
              </h2>
              <p className="mb-5 text-[14px] tracking-tight text-[var(--mk-ink-2)]">
                {error || "Please select a card to view"}
              </p>
              <div className="flex justify-center gap-2">
                <button
                  onClick={() => router.back()}
                  className={`${btn.plain} px-4 py-2 text-[14px]`}
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </button>
                <button
                  onClick={() =>
                    error ? window.location.reload() : router.push("/home")
                  }
                  className={`${btn.primary} px-4 py-2 text-[14px]`}
                >
                  {error ? "Retry" : "Go Home"}
                </button>
              </div>
            </div>
          </Window>
        </div>
      </div>
    );
  }

  const iconBtn =
    "grid h-9 w-9 shrink-0 place-items-center rounded-[4px] border border-[var(--mk-ink)] bg-white text-[var(--mk-ink)] transition-colors hover:bg-[var(--mk-indigo-soft)]";

  const hybrid = isHybrid(card);
  // A simple card's attached link plays here when it's video or audio
  // (YouTube, Vimeo, Loom, Spotify, a media file…).
  const linkKind = !hybrid ? isMediaLink(card.weblink) : null;
  const linkMedia: MediaBlock | null = linkKind && card.weblink ? { id: "link-media", type: linkKind, url: card.weblink } : null;
  const isArtifact = card.phase === "artifact";
  const artifactDoc = { title: card.title, description: card.description, username: card.username, createdAt: card.createdAt, blocks: card.blocks ?? [] };
  const isAuthor = !!userProfile && card.username === userProfile.username;
  const editCard = () => {
    try {
      localStorage.setItem("editCard", JSON.stringify(card));
    } catch {
      /* storage blocked */
    }
    router.push(`/create?edit=${card.id}`);
  };
  const artifactBar =
    hybrid || isArtifact || isAuthor ? (
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {isAuthor && (
          <button type="button" onClick={editCard} className={`${btn.plain} px-3 py-1.5 text-[13px]`}>
            <Pencil className="h-3.5 w-3.5" /> Edit
          </button>
        )}
        {hybrid && <ExportMenu doc={artifactDoc} size="sm" align="left" />}
        {isArtifact && (
          <ShareControl
            cardId={card.id}
            shareToken={card.shareToken}
            canShare={card.username === userProfile?.username}
            size="sm"
            onChange={(t) => {
              const next = { ...card, shareToken: t };
              setCard(next);
              try {
                localStorage.setItem("expandedCard", JSON.stringify(next));
              } catch {
                /* storage full or blocked */
              }
            }}
          />
        )}
      </div>
    ) : null;

  const authorRow = (size: number) => (
    <button
      type="button"
      className="flex items-center gap-3 text-left transition-colors hover:text-[var(--mk-indigo-deep)]"
      onClick={handleUserClick}
    >
      <span
        className="grid shrink-0 place-items-center overflow-hidden rounded-[4px] border border-[var(--mk-ink)] bg-[var(--mk-indigo-soft)]"
        style={{ width: size, height: size }}
      >
        {card.picture ? (
          <Image
            src={card.picture || "/placeholder.svg"}
            alt={card.username}
            width={size}
            height={size}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="text-[14px] font-bold text-[var(--mk-indigo-deep)]">
            {card.username.charAt(0).toUpperCase()}
          </span>
        )}
      </span>
      <span>
        <span className="flex flex-wrap items-center gap-x-1.5 text-[14px] font-bold tracking-[-0.01em]">
          {card.username}
          {/* Their thinking shape and persona, as on cards in a space. */}
          <span className="text-[12.5px] font-normal text-[var(--mk-ink-2)]">
            <PersonaChip username={card.username} />
          </span>
        </span>
        <span className={tag}>
          View profile
          {card.editedAt && (
            <span title={new Date(card.editedAt).toLocaleString()}>
              {" "}· Edited {new Date(card.editedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
            </span>
          )}
        </span>
      </span>
    </button>
  );

  const comments_ = (
    <CommentSection
      comments={comments}
      newComment={newComment}
      setNewComment={setNewComment}
      replyingTo={replyingTo}
      setReplyingTo={setReplyingTo}
      replyText={replyText}
      setReplyText={setReplyText}
      onAddComment={handleAddComment}
      onAddReply={handleAddReply}
      currentUser={userProfile}
      cardAuthor={card.username}
      onDeleteComment={async (id) => {
        try {
          await apiService.deleteComment(id);
          setComments((cs) => cs.filter((c) => String(c.id) !== String(id)));
        } catch (e) {
          toast.error(e instanceof Error ? e.message : "Couldn't delete");
        }
      }}
      onDeleteReply={async (id) => {
        try {
          await apiService.deleteReply(id);
          setComments((cs) => cs.map((c) => ({ ...c, replies: c.replies.filter((r) => String(r.id) !== String(id)) })));
        } catch (e) {
          toast.error(e instanceof Error ? e.message : "Couldn't delete");
        }
      }}
    />
  );

  const feedGrid = (
    <MasonryGrid>
      {feedCards.map((item) => (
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
          onCardTagClick={() => {}}
          cardData={item}
          showPersona
        />
      ))}
    </MasonryGrid>
  );

  const actionBtn =
    "flex items-center gap-1.5 rounded-[4px] px-2 py-1.5 text-[var(--mk-ink)] transition-colors hover:bg-[var(--mk-indigo-soft)]";

  return (
    <div className="min-h-screen bg-[var(--mk-paper)] text-[var(--mk-ink)]">
      <AppNav {...navProps} />

      {/* Main Content */}
      <main className="pt-[7.5rem] md:pt-20">
        {/* Desktop Layout */}
        <div className="mx-auto hidden max-w-[calc(80rem+2rem)] px-4 py-8 md:block">
          <div className="mb-4 flex items-center gap-3">
            <button
              onClick={goBack}
              className={iconBtn}
              aria-label={card.layer?.id ? "Back to space" : "Go back"}
            >
              <ArrowLeft className="h-[18px] w-[18px]" />
            </button>
            <span className={tag}>{card.layer?.id ? "Back to space" : "Back to feed"}</span>
          </div>

          <Window title={`card://${card.id}`} className="mb-12">
            {/* One layout for every card: content takes the width, title and
                discussion a fixed side column, so simple and hybrid match. */}
            <div className="flex h-[calc(100vh-13rem)] min-h-[600px]">
              {hybrid ? (
                <div className="mk-grid flex min-w-0 flex-1 flex-col border-r border-[var(--mk-ink)] bg-[var(--mk-paper)]">
                  <div className="flex-1 overflow-y-auto px-8 py-7">
                    <PixelLabel>{isArtifact ? "ARTIFACT" : "CONTENT"}</PixelLabel>
                    <div className="mt-4 rounded-[5px] border border-[var(--mk-rule)] bg-white px-7 py-6 text-[16.5px] leading-relaxed tracking-[-0.01em]">
                      <BlockView blocks={card.blocks!} />
                    </div>
                  </div>
                </div>
              ) : card.image ? (
                /* Image Layout */
                <div className="relative min-w-0 flex-1 border-r border-[var(--mk-ink)] bg-[var(--mk-paper)]">
                  <div className="absolute inset-0">
                    <ZoomPanImage
                      src={mediaUrl(card.image!)}
                      alt={card.title}
                      // optional tweaks:
                      minScale={0.5}
                      maxScale={10}
                    />
                  </div>
                </div>
              ) : (
                /* Text-only Layout */
                <div className="mk-grid flex min-w-0 flex-1 flex-col border-r border-[var(--mk-ink)] bg-[var(--mk-paper)]">
                  <div className="flex-1 overflow-y-auto px-8 py-7">
                    {linkMedia && (
                      <div className="mb-6">
                        <PixelLabel>{linkKind === "video" ? "VIDEO" : "AUDIO"}</PixelLabel>
                        <div className="mt-4 rounded-[5px] border border-[var(--mk-rule)] bg-white px-5 py-4">
                          <BlockView blocks={[linkMedia]} />
                        </div>
                      </div>
                    )}
                    {card.text && (
                      <>
                        <PixelLabel>CONTENT</PixelLabel>
                        <div className="mt-4 rounded-[5px] border border-[var(--mk-rule)] bg-white px-7 py-6">
                          <div className="text-[16.5px] leading-relaxed tracking-[-0.01em] text-[var(--mk-ink)]">
                            <BlockView blocks={[{ id: "text", type: "text", md: card.text }]} />
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}

              <div className="flex w-[320px] shrink-0 flex-col lg:w-[380px]">
                <div className="flex-shrink-0 border-b border-[var(--mk-ink)] p-6">
                  <div className="mb-4 flex items-start justify-between">
                    <div className="flex-1">
                      <h1
                        className={`mk-display mb-2 ${
                          card.image ? "text-[1.5rem]" : "text-[1.85rem]"
                        }`}
                      >
                        {card.title}
                      </h1>
                      <p
                        className={`tracking-[-0.01em] text-[var(--mk-ink-2)] ${
                          card.image ? "mb-3 text-[14px]" : "text-[15px] leading-relaxed"
                        }`}
                      >
                        {card.description}
                      </p>
                      {!hybrid && card.image && card.text && (
                        <div className="text-[14px] tracking-[-0.01em]">
                            <BlockView blocks={[{ id: "text", type: "text", md: card.text }]} />
                          </div>
                      )}
                      {card.image && linkMedia && (
                        <div className="mt-3 text-[14px]">
                          <BlockView blocks={[linkMedia]} />
                        </div>
                      )}
                    </div>
                    <button
                      onClick={handleMoreClick}
                      className={`${iconBtn} ml-4`}
                      aria-label="More options"
                    >
                      <MoreHorizontal className="h-[18px] w-[18px]" />
                    </button>
                  </div>
                  {authorRow(40)}
                  {artifactBar}
                </div>
                <div className="flex-1 overflow-y-auto p-6">{comments_}</div>
              </div>
            </div>
          </Window>

          {/* Related Cards Section */}
          <div className="mb-8">
            <div className="mb-6 flex items-center justify-between border-b border-[var(--mk-ink)] pb-3">
              <h2 className="text-2xl font-bold tracking-[-0.03em]">
                Related Posts
              </h2>
              <PixelLabel color="var(--mk-cyan-deep)">FEED</PixelLabel>
            </div>
            {feedGrid}
          </div>
        </div>

        {/* Mobile Layout */}
        <div className="px-4 pb-8 md:hidden">
          <div className="mb-3 flex items-center justify-between">
            <button
              onClick={goBack}
              className={iconBtn}
              aria-label={card.layer?.id ? "Back to space" : "Go back"}
            >
              <ArrowLeft className="h-[18px] w-[18px]" />
            </button>
            <button
              onClick={handleMoreClick}
              className={iconBtn}
              aria-label="More options"
            >
              <MoreHorizontal className="h-[18px] w-[18px]" />
            </button>
          </div>

          <Window title={`card://${card.id}`}>
            {!hybrid && card.image && (
              /* Image-based mobile layout */
              <button
                type="button"
                onClick={() => setImageOpen(true)}
                className="relative block h-[60vh] w-full cursor-zoom-in border-b border-[var(--mk-ink)] bg-[var(--mk-paper)]"
                aria-label="Open the image full screen"
              >
                <Image
                  src={card.image || "/placeholder.svg"}
                  alt={card.title}
                  fill
                  className="object-contain"
                  priority
                  onError={(e) => {
                    e.currentTarget.src =
                      "/placeholder.svg?height=800&width=600";
                  }}
                />
              </button>
            )}
            {imageOpen && card.image && (
              <ImageViewer images={[{ url: mediaUrl(card.image), caption: card.title }]} index={0} onIndex={() => undefined} onClose={() => setImageOpen(false)} />
            )}

            <div className="space-y-4 p-4">
              {authorRow(card.image ? 40 : 48)}

              <div className="space-y-2">
                <h1 className="mk-display text-[1.6rem]">{card.title}</h1>
                <p className="text-[15px] leading-relaxed tracking-[-0.01em] text-[var(--mk-ink-2)]">
                  {card.description}
                </p>
              </div>

              {artifactBar}
              {linkMedia && <BlockView blocks={[linkMedia]} />}
              {hybrid ? (
                <div className="rounded-[5px] border border-[var(--mk-rule)] bg-white p-4 text-[15px] leading-relaxed">
                  <BlockView blocks={card.blocks!} />
                </div>
              ) : card.text &&
                (card.image ? (
                  <div className="text-[14px] leading-relaxed tracking-[-0.01em]">
                            <BlockView blocks={[{ id: "text", type: "text", md: card.text }]} />
                          </div>
                ) : (
                  <div className="rounded-[5px] border border-[var(--mk-rule)] bg-[var(--mk-paper)] p-4">
                    <div className="text-[15px] leading-relaxed tracking-[-0.01em]">
                            <BlockView blocks={[{ id: "text", type: "text", md: card.text }]} />
                          </div>
                  </div>
                ))}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-between border-t border-[var(--mk-ink)] px-2 py-2">
              <div className="flex items-center gap-1">
                <button
                  onClick={(e) => handleLike(e, card)}
                  className={actionBtn}
                  aria-label={isLiked(card.id) ? "Unlike" : "Like"}
                  aria-pressed={isLiked(card.id)}
                >
                  <Heart
                    className={`h-6 w-6 ${
                      isLiked(card.id)
                        ? "fill-[var(--mk-indigo)] text-[var(--mk-indigo)]"
                        : ""
                    }`}
                  />
                  <span className="text-[14px] font-semibold tabular-nums">{cardStats?.likes ?? 0}</span>
                </button>

                <button
                  onClick={() => setShowComments(true)}
                  className={actionBtn}
                  aria-label="Comments"
                >
                  <MessageCircle className="h-6 w-6" />
                  <span className="text-[14px] font-semibold">
                    {comments.length}
                  </span>
                </button>

                <button
                  onClick={handleShare}
                  className={actionBtn}
                  aria-label="Share"
                >
                  <Share className="h-6 w-6" />
                </button>
              </div>

              <div className="flex items-center gap-1">
                {card.weblink && (
                  <a
                    href={card.weblink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={actionBtn}
                    aria-label="Open link"
                  >
                    <ExternalLink className="h-5 w-5" />
                  </a>
                )}

                <button
                  onClick={(e) => handleSave(e, card)}
                  className={actionBtn}
                  aria-label={isSaved(card.id) ? "Unsave" : "Save"}
                  aria-pressed={isSaved(card.id)}
                >
                  <Bookmark
                    className={`h-5 w-5 ${
                      isSaved(card.id) ? "fill-[var(--mk-ink)]" : ""
                    }`}
                  />
                </button>
              </div>
            </div>
          </Window>

          {/* More to Explore Section */}
          <div className="mt-8">
            <div className="mb-4 flex items-center justify-between border-b border-[var(--mk-ink)] pb-3">
              <h3 className="text-lg font-bold tracking-[-0.03em]">
                More to explore
              </h3>
              <PixelLabel color="var(--mk-cyan-deep)">FEED</PixelLabel>
            </div>
            {feedGrid}
          </div>
        </div>
      </main>

      {/* Mobile Comments Modal */}
      {showComments && (
        <div className="fixed inset-0 z-50 bg-[var(--mk-paper)] md:hidden">
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-[var(--mk-ink)] bg-white px-4 py-3">
              <button
                onClick={() => setShowComments(false)}
                className={iconBtn}
                aria-label="Close comments"
              >
                <X className="h-[18px] w-[18px]" />
              </button>
              <h2 className={tag}>{`card://${card.id}/comments`}</h2>
              <div className="w-9" />
            </div>

            <div className="flex-1 overflow-y-auto bg-white p-4">
              {comments_}
            </div>
          </div>
        </div>
      )}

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

      {/* Popup Menu */}
      {showPopupMenu && (
        <PopupMenu
          position={popupPosition}
          onClose={() => setShowPopupMenu(false)}
          onDelete={handleDeleteCard}
          canDelete={card.username === userProfile.username}
          onShare={handleShare}
        />
      )}
    </div>
  );
}
