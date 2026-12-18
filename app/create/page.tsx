"use client";

import { IMAGE_ACCEPT, imageProblem } from "@/lib/imageUpload";
import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  LinkIcon,
  Type,
  ImageIcon,
  Lock,
  Plus,
  ChevronRight,
  ArrowLeft,
  X,
  Tag,
  Check,
  Building2,
  Target,
  MapPin,
  FileText,
  Code,
  Megaphone,
  Palette,
  Settings,
  Calendar,
  Database,
  History,
  Layers,
  type LucideIcon,
} from "lucide-react";
import axios from "axios";
import Card from "@/components/card";
import AppNav from "@/components/app/AppNav";
import { PixelLabel, Window, btn, field, tag } from "@/components/app/ui";
import InboxPopup from "@/components/popups/inbox-popup";
import SettingsPopup from "@/components/popups/settings-popup";
import NotificationsPopup from "@/components/popups/notifications-popup";
import { useCategories, toUiCategory, CategoriesApi, categoryError, type OrgCategory } from "@/lib/categories";
import CategoryForm from "@/components/categories/CategoryForm";
import LayerLockModal from "@/components/modals/LayerLockModal";
import TagPeople from "@/components/spaces/TagPeople";
import { SpaceApi } from "@/utils/api";
import BlockEditor, { dragHasFiles, imageFilesOf } from "@/components/blocks/BlockEditor";
import MentionInput from "@/components/MentionInput";
import RichTextEditor from "@/components/RichTextEditor";
import ComposeAI, { type ComposeDoc, type ComposeFields, type ComposeResult } from "@/components/blocks/ComposeAI";
import { cleanBlocks, firstImage, newBlock, plainText, type Block } from "@/lib/blocks";
import {
  ROADMAP_BUCKET_OPTIONS,
  backendToBucket,
  mapBucketToBackendPrimary,
  type RoadmapBucketId,
} from "@/utils/roadmapPhaseMap";
import { API_ORIGIN, UPLOAD_ORIGIN } from "@/lib/api";
import { toast } from "sonner";
import { ago, deleteDraft, getDraft, hasContent as draftHasContent, listDrafts, newDraftId, saveDraft, type Draft, type DraftData, type DraftPlace, type DraftSummary } from "@/lib/createDraft";
import DraftsPanel from "@/components/create/DraftsPanel";
import SpacePicker from "@/components/create/SpacePicker";
import { fetchPostableSpaces, type PostableSpace } from "@/lib/feed";

type Category = {
  id: string;
  name: string;
  icon: LucideIcon;
  color: string; // text color class
  bgColor: string; // bg color class
  description: string;
  isCustom?: boolean;
};

type RoadmapBucket = "Backlog" | "Planned" | "In Progress" | "Completed" | "Artifacts";

type Phase = {
  id: string; // backend id (unchanged)
  name: string; // backend display name
  description: string;
  roadmapBucket?: RoadmapBucket; // UI-only bucket for roadmap views
};

type RoleType = {
  id: string;
  name: string;
  description: string;
};


const PHASES: Phase[] = [
  {
    id: "backlog",
    name: "Backlog/ Pending",
    description: "Items pending from earlier workflow",
    roadmapBucket: "Backlog",
  },

  {
    id: "seed-initial-discuss",
    name: "Seed / Initial Discuss",
    description: "Initial exploration and discussion",
    roadmapBucket: "Planned",
  },
  {
    id: "discovery-brainstorm",
    name: "Discovery / Brainstorm",
    description: "Exploring possibilities and ideas",
    roadmapBucket: "Planned",
  },
  {
    id: "hypothesis-options",
    name: "Hypothesis / Options",
    description: "Forming hypotheses and considering options",
    roadmapBucket: "Planned",
  },

  {
    id: "decision",
    name: "Decision",
    description: "Choosing between the options, with the reasoning",
    roadmapBucket: "In Progress",
  },
  {
    id: "specs-solutioning",
    name: "Specs / Solutioning",
    description: "Working out how to build what was decided",
    roadmapBucket: "In Progress",
  },
  {
    id: "artifact",
    name: "Artifact",
    description: "Documents made from the space: text, images, charts and interactive blocks, to export or share",
    roadmapBucket: "Artifacts",
  },
  {
    id: "task-execution",
    name: "Task / Execution",
    description: "Executing tasks and implementation",
    roadmapBucket: "In Progress",
  },

  {
    id: "retro-learning",
    name: "Retro / Learning",
    description: "Reflecting and learning from outcomes",
    roadmapBucket: "Completed",
  },
];

const ROLE_TYPES: RoleType[] = [
  { id: "feature", name: "Feature", description: "Proposing feature request" },
  { id: "bug", name: "Bug", description: "Notifying/Solving a bug" },
  {
    id: "question",
    name: "Question",
    description: "Asking questions",
  },
  {
    id: "claim",
    name: "Claim",
    description: "Making claims",
  },
  {
    id: "counter-claim",
    name: "Counter-claim",
    description: "Presenting counter-arguments",
  },
  {
    id: "evidence",
    name: "Evidence",
    description: "Providing evidence",
  },
  {
    id: "risk",
    name: "Risk",
    description: "Identifying risks",
  },
  {
    id: "mitigation",
    name: "Mitigation",
    description: "Proposing mitigations",
  },
  {
    id: "assumption",
    name: "Assumption",
    description: "Stating assumptions",
  },
  {
    id: "decision-rationale",
    name: "Decision Rationale",
    description: "Explaining decision reasoning",
  },
  {
    id: "customer-voice",
    name: "Customer Voice",
    description: "Sharing customer feedback",
  },
  {
    id: "design-artifact",
    name: "Design Artifact",
    description: "Presenting design work",
  },
  {
    id: "experiment",
    name: "Experiment",
    description: "Proposing or sharing experiments",
  },
  {
    id: "blocker",
    name: "Blocker",
    description: "Identifying blockers",
  },
  {
    id: "dependency",
    name: "Dependency",
    description: "Noting dependencies",
  },
  {
    id: "status-update",
    name: "Status Update",
    description: "Providing status updates",
  },
];

export default function CreatePage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [selectedCard, setSelectedCard] = useState<any>(null);
  // Opening card of a space suggested on Explore; after Create we go to it.
  const [startsSuggestedSpace, setStartsSuggestedSpace] = useState(false);

  // Form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [webLink, setWebLink] = useState("");
  const [modalText, setModalText] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  // Hybrid body: text, images, charts and interactive blocks in one plane.
  const [hybrid, setHybrid] = useState(false);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [linkData, setLinkData] = useState<any>({});
  const [isLockSelected, setIsLockSelected] = useState(false);
  const [isPrivacySelected, setIsPrivacySelected] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState<Category | null>(
    null
  );
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isCreatingCustomCategory, setIsCreatingCustomCategory] =
    useState(false);
  const [categorySearch, setCategorySearch] = useState("");
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [categoryErr, setCategoryErr] = useState<string | null>(null);

  const [selectedPhase, setSelectedPhase] = useState<Phase | null>(null);
  const [isPhaseModalOpen, setIsPhaseModalOpen] = useState(false);

  const [selectedRoleTypes, setSelectedRoleTypes] = useState<RoleType[]>([]);
  const [isRoleTypeModalOpen, setIsRoleTypeModalOpen] = useState(false);

  // Modal and popup states
  const [isTextModalOpen, setIsTextModalOpen] = useState(false);
  const [isInboxPopupOpen, setIsInboxPopupOpen] = useState(false);
  const [isSettingsPopupOpen, setIsSettingsPopupOpen] = useState(false);
  const [isNotificationsPopupOpen, setIsNotificationsPopupOpen] =
    useState(false);

  // Loading states
  const [isCreating, setIsCreating] = useState(false);
  // Editing an existing card (opened from its details page): what it said
  // before, so saving sends only the content and the space stays as it is.
  const [editing, setEditing] = useState<any>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  // The workspace's categories (shared list; archived ones hidden here).
  const cats = useCategories();
  const catsRef = useRef(cats);
  catsRef.current = cats;
  /** A category id as the picker shows it, from the workspace list. */
  const uiCat = (id: string, name?: string): Category => {
    const info = catsRef.current.info(id);
    const known = catsRef.current.all.some((c) => c.id === info.id);
    return { ...toUiCategory(known || !name ? info : { ...info, name }), isCustom: !!info.createdBy };
  };
  const isRoadmapCat = (id?: string | null) => !!id && catsRef.current.info(id).phaseModel === "roadmap";
  const [lockModalOpen, setLockModalOpen] = useState(false);
  const [allowedMemberIds, setAllowedMemberIds] = useState<number[]>([]);
  // People to add to a new space once it's made (they're notified).
  const [taggedUsernames, setTaggedUsernames] = useState<string[]>([]);
  const [orgId, setOrgId] = useState<number | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showPhaseError, setShowPhaseError] = useState(false);
  // Drafts (see lib/createDraft): this card's draft id once it has one, what
  // the page opened with (only real edits get saved), and the save status.
  const draftIdRef = useRef<string | null>(null);
  const draftBaseline = useRef<string | null>(null);
  const handedOff = useRef(false);
  const [draftReady, setDraftReady] = useState(false);
  const [draftSave, setDraftSave] = useState<{ state: "saving" | "server" | "device"; at: number } | null>(null);
  const [draftsOpen, setDraftsOpen] = useState(false);
  const [draftCount, setDraftCount] = useState(0);
  const [resume, setResume] = useState<DraftSummary | null>(null);

  useEffect(() => {
    setOrgId(getActiveOrgId());
  }, []);

  // Artifacts are hybrid documents: switch the body over when that phase is picked.
  const isArtifactPhase = selectedPhase?.id === "artifact" || selectedPhase?.id === "artifacts";
  useEffect(() => {
    if (!isArtifactPhase || hybrid) return;
    setHybrid(true);
    setBlocks((b) => (b.length ? b : modalText.trim() ? [{ ...newBlock("text"), md: modalText } as Block] : [newBlock("text")]));
     
  }, [isArtifactPhase]);

  const bodyBlocks = hybrid ? cleanBlocks(blocks) : [];

  // ---- Where the card goes ----
  // Spaces you can add to (loaded once), and switching between them.
  const [spaces, setSpaces] = useState<PostableSpace[] | null>(null);
  const [spacePickerOpen, setSpacePickerOpen] = useState(false);
  useEffect(() => {
    const ac = new AbortController();
    fetchPostableSpaces(ac.signal)
      .then(setSpaces)
      .catch(() => !ac.signal.aborted && setSpaces([]));
    return () => ac.abort();
  }, []);
  /** Put the card in a space (or, with null, make it start a new space). */
  const moveToSpace = (sp: PostableSpace | null) => {
    if (sp) {
      setSelectedCard((prev: any) => ({
        ...(prev ?? {}),
        title: sp.label,
        category: sp.category,
        privacy: false,
        layer: { id: sp.layerId, key: sp.key, isLocked: sp.locked, topic: sp.label },
      }));
      setIsLockSelected(sp.locked);
      setIsPrivacySelected(false);
      if (sp.category) setSelectedCategory(uiCat(sp.category));
    } else {
      setSelectedCard(null);
      setIsLockSelected(false);
      setIsPrivacySelected(false);
    }
  };

  // ---- Write with AI ----
  // The card before the AI's last change, for Undo.
  const beforeAi = useRef<null | {
    title: string;
    description: string;
    hybrid: boolean;
    blocks: Block[];
    phase: Phase | null;
    roles: RoleType[];
    card: any;
    lock: boolean;
    privacy: boolean;
    category: Category | null;
  }>(null);
  const composeDoc = (): ComposeDoc => {
    const seed: Block[] = [];
    if (!hybrid) {
      if (modalText.trim()) seed.push({ ...newBlock("text"), md: modalText } as Block);
      if (imageUrl) seed.push({ ...newBlock("image"), url: imageUrl } as Block);
    }
    return {
      title,
      description,
      phase: !selectedPhase
        ? ""
        : isRoadmap
          ? mapBucketToBackendPrimary(selectedPhase.id as RoadmapBucketId) ?? ""
          : selectedPhase.id,
      roleTypes: selectedRoleTypes.map((r) => r.id),
      blocks: hybrid ? cleanBlocks(blocks) : seed,
    };
  };
  const phaseFor = (backendId: string): Phase | null => {
    if (isRoadmap) {
      const bucketId = backendToBucket(backendId);
      const opt = ROADMAP_BUCKET_OPTIONS.find((b) => b.id === bucketId);
      return opt ? { id: opt.id, name: opt.name, description: "" } : null;
    }
    return PHASES.find((p) => p.id === backendId) ?? null;
  };
  const describeFields = (f: ComposeFields) =>
    [
      f.title && "title",
      f.description && "description",
      f.phase && `phase ${phaseFor(f.phase)?.name ?? f.phase}`,
      f.roleTypes?.length &&
        `roles ${f.roleTypes.map((id) => ROLE_TYPES.find((r) => r.id === id)?.name ?? id).join(", ")}`,
    ].filter(Boolean) as string[];
  const applyCompose = (r: ComposeResult) => {
    const f = r.fields ?? {};
    const phase = f.phase ? phaseFor(f.phase) : null;
    const roles = f.roleTypes?.length ? ROLE_TYPES.filter((rt) => f.roleTypes!.includes(rt.id)) : null;
    // A move only to a space we know (or to a new space); never while editing.
    const target = r.moveTo && !editing ? (r.moveTo.layerId == null ? null : spaces?.find((sp) => sp.layerId === r.moveTo!.layerId)) : undefined;
    const move = target !== undefined && (target?.layerId ?? null) !== (selectedCard?.layer?.id ?? null);
    if (!r.blocks && !f.title && !f.description && !phase && !roles && !move) return false;
    beforeAi.current = {
      title,
      description,
      hybrid,
      blocks,
      phase: selectedPhase,
      roles: selectedRoleTypes,
      card: selectedCard,
      lock: isLockSelected,
      privacy: isPrivacySelected,
      category: selectedCategory,
    };
    if (move) moveToSpace(target ?? null);
    if (r.blocks) {
      setBlocks(r.blocks);
      setHybrid(true);
    }
    if (f.title) setTitle(f.title);
    if (f.description) setDescription(f.description);
    if (phase) {
      setSelectedPhase(phase);
      setShowPhaseError(false);
    }
    if (roles) setSelectedRoleTypes(roles);
    return true;
  };
  const undoCompose = () => {
    const b = beforeAi.current;
    if (!b) return;
    beforeAi.current = null;
    setTitle(b.title);
    setDescription(b.description);
    setHybrid(b.hybrid);
    setBlocks(b.blocks);
    setSelectedPhase(b.phase);
    setSelectedRoleTypes(b.roles);
    setSelectedCard(b.card);
    setIsLockSelected(b.lock);
    setIsPrivacySelected(b.privacy);
    setSelectedCategory(b.category);
  };
  const bodyText = hybrid ? plainText(bodyBlocks) : modalText;
  const bodyImage = (hybrid ? firstImage(bodyBlocks) : imageUrl) || imageUrl || linkData.image;

  type ActiveOrg = { id: number; name: string; slug: string } | null;

  // is the currently chosen category "roadmap"?
  const isRoadmap = !!selectedCategory && cats.info(selectedCategory.id).phaseModel === "roadmap";

  // UI list in the Phase modal: buckets for roadmap, full phases otherwise
  const UI_PHASES_FOR_MODAL: Array<{
    id: string;
    name: string;
    description?: string;
  }> = isRoadmap ? ROADMAP_BUCKET_OPTIONS : PHASES;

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

  // Explore's selected category (any workspace category, not just defaults).
  useEffect(() => {
    const selectedData = localStorage.getItem("selectedCategory");
    if (selectedData && selectedData !== "all" && selectedData !== "uncategorized") setSelectedCategory(uiCat(selectedData));
  }, []);

  // When the list arrives (or changes), show the chosen category's current name and look.
  useEffect(() => {
    setSelectedCategory((prev) => (prev ? uiCat(prev.id, prev.name) : prev));
  }, [cats.all]);

  useEffect(() => {
    window.scrollTo(0, 0);

    // Get user from localStorage
    const userData = localStorage.getItem("profileUser");
    if (userData) {
      setUser(JSON.parse(userData));
    }

    // Opening a draft: it carries its own place and contents (loaded below),
    // so skip the hand-offs meant for a fresh card.
    if (new URLSearchParams(window.location.search).get("draft")) return;

    // Editing a card from its details page: fill in what it says now, and
    // skip drafts and space hand-offs meant for a new card.
    const editId = Number(new URLSearchParams(window.location.search).get("edit"));
    if (editId) {
      try {
        const card = JSON.parse(localStorage.getItem("editCard") || "null");
        if (card?.id === editId) {
          setEditing(card);
          setTitle(card.title ?? "");
          setDescription(card.description ?? "");
          setWebLink(card.weblink ?? "");
          if (Array.isArray(card.blocks) && card.blocks.length) {
            setBlocks(card.blocks as Block[]);
            setHybrid(true);
          } else {
            setModalText(card.text ?? "");
            setImageUrl(card.image ?? "");
          }
          const catId = card.category ? String(card.category) : "";
          if (catId) setSelectedCategory(uiCat(catId));
          if (card.phase) {
            if (isRoadmapCat(catId)) {
              const bucketId = backendToBucket(String(card.phase));
              if (bucketId)
                setSelectedPhase({
                  id: bucketId,
                  name: ROADMAP_BUCKET_OPTIONS.find((b) => b.id === bucketId)?.name || "Backlog",
                  description: "",
                });
            } else {
              const match = PHASES.find((p) => p.id === card.phase);
              if (match) setSelectedPhase(match);
            }
          }
          if (Array.isArray(card.roleTypes))
            setSelectedRoleTypes(ROLE_TYPES.filter((rt) => card.roleTypes.includes(rt.id)));
          return;
        }
      } catch {
        /* unreadable: fall through to a new card */
      }
    }

    // Prefill from an AI card suggestion (event page "Draft this card").
    try {
      const draftRaw = localStorage.getItem("aiDraftCard");
      localStorage.removeItem("aiDraftCard");
      const draft = draftRaw ? JSON.parse(draftRaw) : null;
      if (draft && Date.now() - Number(draft.at) < 10 * 60 * 1000) {
        handedOff.current = true;
        if (draft.title) setTitle(String(draft.title));
        if (draft.description) setDescription(String(draft.description));
        if (draft.text) setModalText(String(draft.text));
        if (Array.isArray(draft.blocks) && draft.blocks.length) {
          setBlocks(draft.blocks as Block[]);
          setHybrid(true);
        }

        // Explore "Start this space": the opening card of a new space, with
        // its category, phase and role types chosen by the suggestion.
        if (draft.newSpace) {
          setStartsSuggestedSpace(true);
          const catId = draft.category ? String(draft.category) : "";
          const isRoadmapDraft = isRoadmapCat(catId);
          if (catId) setSelectedCategory(uiCat(catId, draft.categoryName ? String(draft.categoryName) : undefined));
          if (draft.phase) {
            if (isRoadmapDraft) {
              const bucketId = backendToBucket(String(draft.phase));
              if (bucketId) {
                setSelectedPhase({
                  id: bucketId,
                  name:
                    ROADMAP_BUCKET_OPTIONS.find((b) => b.id === bucketId)
                      ?.name || "Backlog",
                  description: "",
                });
              }
            } else {
              const match = PHASES.find((p) => p.id === draft.phase);
              if (match) setSelectedPhase(match);
            }
          }
          if (Array.isArray(draft.roleTypes)) {
            setSelectedRoleTypes(
              ROLE_TYPES.filter((rt) => draft.roleTypes.includes(rt.id))
            );
          }
        }
      }
    } catch {
      /* ignore malformed draft */
    }

    // Get selected card if coming from event page
    const selectedCardData = localStorage.getItem("selectedCard");
    if (selectedCardData) {
      const card = JSON.parse(selectedCardData);
      setSelectedCard(card);
      setIsLockSelected(card.layer.isLocked || false);
      setIsPrivacySelected(card.privacy || false);
      if (card.category) setSelectedCategory(uiCat(String(card.category)));
      // Pre-fill phase and roleTypes if coming from an existing card
      if (card.phase) {
        if (isRoadmapCat(card.category)) {
          const bucketId = backendToBucket(card.phase);
          if (bucketId) {
            setSelectedPhase({
              id: bucketId, // store the BUCKET id in UI
              name:
                ROADMAP_BUCKET_OPTIONS.find((b) => b.id === bucketId)?.name ||
                "Backlog",
              description: "",
            });
          }
        } else {
          const match = PHASES.find((p) => p.id === card.phase);
          if (match) setSelectedPhase(match);
        }
      }

      if (card.roleTypes && Array.isArray(card.roleTypes)) {
        setSelectedRoleTypes(
          ROLE_TYPES.filter((rt) => card.roleTypes.includes(rt.id))
        );
      }
    }
  }, []);

  // What counts as a change: the contents and where the card goes.
  const snapOf = (d: DraftData) => JSON.stringify([d, selectedCard?.layer?.id ?? null]);
  const draftData = (): DraftData => ({
    title,
    description,
    webLink,
    modalText,
    imageUrl,
    hybrid,
    blocks,
    category: selectedCategory ? { id: selectedCategory.id, name: selectedCategory.name } : null,
    phase: selectedPhase ? { id: selectedPhase.id, name: selectedPhase.name, description: selectedPhase.description ?? "" } : null,
    roleTypeIds: selectedRoleTypes.map((rt) => rt.id),
  });
  const draftPlace = (): DraftPlace =>
    editing
      ? { kind: "edit", cardId: editing.id, label: editing.title ?? null, card: editing }
      : selectedCard?.layer?.id
        ? { kind: "space", layerId: selectedCard.layer.id, label: selectedCard.layer.topic || selectedCard.title || null, card: selectedCard }
        : { kind: "new" };

  const applyDraft = (d: Draft) => {
    const x = d.data;
    const p = d.place as DraftPlace & { card?: any };
    if (p.kind === "edit" && p.card) setEditing(p.card);
    if (p.kind === "space" && p.card) {
      setSelectedCard(p.card);
      setIsLockSelected(!!p.card.layer?.isLocked);
      setIsPrivacySelected(!!p.card.privacy);
      if (p.card.category) setSelectedCategory(uiCat(String(p.card.category)));
    } else if (x.category) setSelectedCategory(uiCat(x.category.id, x.category.name));
    setTitle(x.title ?? "");
    setDescription(x.description ?? "");
    setWebLink(x.webLink ?? "");
    setModalText(x.modalText ?? "");
    setImageUrl(x.imageUrl ?? "");
    setHybrid(!!x.hybrid);
    setBlocks(x.blocks ?? []);
    setSelectedPhase(x.phase ?? null);
    setSelectedRoleTypes(ROLE_TYPES.filter((rt) => (x.roleTypeIds ?? []).includes(rt.id)));
  };

  // Open the draft in the address (?draft=id), or offer the latest one for
  // this place when the page starts empty.
  useEffect(() => {
    const openId = new URLSearchParams(window.location.search).get("draft");
    let live = true;
    if (openId) {
      getDraft(openId).then((d) => {
        if (!live) return;
        if (d) {
          draftIdRef.current = d.id;
          applyDraft(d);
        } else toast.error("That draft wasn't found. Starting a new card.");
        setDraftReady(true);
      });
    } else setDraftReady(true);
    listDrafts().then((all) => {
      if (!live) return;
      setDraftCount(all.length);
      if (openId || handedOff.current) return;
      let sel: any = null;
      try {
        sel = JSON.parse(localStorage.getItem("selectedCard") || "null");
      } catch {
        /* none */
      }
      const editId = Number(new URLSearchParams(window.location.search).get("edit"));
      const same = all.find((d) =>
        editId ? d.place.kind === "edit" && d.place.cardId === editId : sel?.layer?.id ? d.place.kind === "space" && d.place.layerId === sel.layer.id : d.place.kind === "new",
      );
      if (same && Date.now() - new Date(same.updatedAt).getTime() < 3 * 24 * 60 * 60 * 1000) setResume(same);
    });
    return () => {
      live = false;
    };
     
  }, []);

  /** Save now into this card's draft (giving it one, and putting it in the address). */
  const saveNow = async (data = draftData()) => {
    if (!draftHasContent(data)) return null;
    let id = draftIdRef.current;
    if (!id) {
      id = newDraftId();
      draftIdRef.current = id;
      const url = new URL(window.location.href);
      url.searchParams.set("draft", id);
      window.history.replaceState(window.history.state, "", url.toString());
      setDraftCount((n) => n + 1);
    }
    setDraftSave({ state: "saving", at: Date.now() });
    const where = await saveDraft(id, draftPlace(), data);
    setDraftSave({ state: where, at: Date.now() });
    draftBaseline.current = snapOf(data);
    return where;
  };

  // Autosave a moment after each change. What the page opened with (a card
  // being edited, a space's phase, an opened draft) isn't a change.
  useEffect(() => {
    if (!draftReady) return;
    const d = draftData();
    const snap = snapOf(d);
    if (draftBaseline.current === null) {
      draftBaseline.current = snap;
      return;
    }
    if (snap === draftBaseline.current) return;
    setResume(null);
    const t = setTimeout(() => void saveNow(d), 800);
    return () => clearTimeout(t);
     
  }, [draftReady, title, description, webLink, modalText, imageUrl, hybrid, blocks, selectedCategory, selectedPhase, selectedRoleTypes, selectedCard]);

  const saveAsDraft = async () => {
    const where = await saveNow();
    if (!where) toast.error("Write something first.");
    else if (where === "server") toast.success("Saved to drafts");
    else toast.success("Saved to drafts on this device. It syncs when the connection is back.");
  };

  /** Leave for another draft or a fresh card, keeping this one saved. */
  const goTo = async (href: string) => {
    if (snapOf(draftData()) !== draftBaseline.current) await saveNow();
    window.location.assign(href);
  };

  const fetchMetadata = async () => {
    try {
      const response = await axios.get(
        `https://dxh5nvxzgreic.cloudfront.net/metadata`,
        {
          params: { url: webLink },
        }
      );
      const metadata = response.data;
      setLinkData(metadata);
    } catch (error) {
      console.error("Error fetching metadata:", error);
      alert("Error fetching metadata: " + error);
    }
  };

  useEffect(() => {
    if (webLink) {
      fetchMetadata();
    }
  }, [webLink]);

  const handleImageUpload = async (file: File) => {
    if (!file) return;
    const problem = imageProblem(file);
    if (problem) {
      toast.error(problem);
      return;
    }

    setIsUploadingImage(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await axios.post(
        `${UPLOAD_ORIGIN}/uploads/feed-item`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );
      setImageUrl(response.data.imageUrl);
    } catch (error) {
      console.error("Error uploading file:", error);
      const msg = axios.isAxiosError(error) ? (error.response?.data as { message?: string })?.message : null;
      toast.error(msg || "Couldn't upload that image. Try again.");
    } finally {
      setIsUploadingImage(false);
    }
  };

  const createHomefeedData = async (
    parentId: number | null,
    phaseIdForBackend: string | null
  ) => {
    const token = localStorage.getItem("token");
    const orgId = getActiveOrgId();

    return axios.post(
      `${API_ORIGIN}/orgs/${orgId}/homefeed/user/${user.username}`,
      {
        title: title || linkData.title,
        description: description || linkData.description,
        image: bodyImage,
        text: bodyText,
        blocks: hybrid ? bodyBlocks : null,
        // An existing space's key, or a new space (the server picks its key).
        ...(parentId ? { layerKey: parentId } : { newSpace: true }),
        username: user.username,
        picture: user.image,
        weblink: webLink,
        visibility: isLockSelected ? "layer" : "org",
        lock: !!isLockSelected,
        allowedMemberIds,
        privacy: selectedCard?.privacy || isPrivacySelected,
        category: selectedCategory?.id || null,
        categoryName: selectedCategory?.name || null,
        phase: phaseIdForBackend || null, // <-- use mapped id
        roleTypes: selectedRoleTypes.map((rt) => rt.id),
      },
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );
  };

  // Save an edit: only what the card says changes; its space, category,
  // visibility and author stay. Back to the details page afterwards.
  const saveEdit = async (phaseIdForBackend: string | null | undefined) => {
    if (!title.trim()) {
      alert("A card needs a title.");
      return;
    }
    setIsCreating(true);
    try {
      const body = {
        title: title.trim(),
        description,
        weblink: webLink || null,
        phase: phaseIdForBackend || null,
        roleTypes: selectedRoleTypes.map((rt) => rt.id),
        ...(hybrid
          ? { blocks: bodyBlocks }
          : { blocks: null, text: modalText, image: imageUrl || null }),
      };
      const res = await axios.patch(`/nest-api/orgs/${getActiveOrgId()}/homefeed/item/${editing.id}`, body, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      const next = {
        ...editing,
        ...body,
        text: hybrid ? bodyText : modalText,
        image: hybrid ? bodyImage || null : imageUrl || null,
        editedAt: res.data?.editedAt ?? editing.editedAt ?? null,
      };
      void deleteDraft(draftIdRef.current);
      try {
        localStorage.setItem("expandedCard", JSON.stringify(next));
        localStorage.removeItem("editCard");
      } catch {
        /* storage blocked: the details page reloads the card anyway */
      }
      router.replace(`/card/${editing.id}`);
    } catch (e) {
      const msg = axios.isAxiosError(e) ? (e.response?.data as { message?: string })?.message : null;
      alert(msg || "Couldn't save your changes. Try again.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleCreate = async () => {
    if (!selectedPhase) {
      setShowPhaseError(true);
      alert("Please select a phase before creating.");
      return;
    }

    // Map UI selection → backend id
    const phaseIdForBackend = isRoadmap
      ? mapBucketToBackendPrimary(selectedPhase.id as RoadmapBucketId)
      : selectedPhase.id;

    if (editing) return saveEdit(phaseIdForBackend);

    setIsCreating(true);
    try {
      const parentId: number | null = selectedCard?.layer?.key ?? null;

      // One request: the server also makes the card's profile copy.
      const homeRes = await createHomefeedData(parentId, phaseIdForBackend);
      const homefeedId = homeRes.data?.id;
      if (homefeedId) void deleteDraft(draftIdRef.current);

      localStorage.removeItem("selectedCard");
      // Always land in the new card's space (selected and scrolled to), new
      // or existing, whatever the category: never back where you came from.
      if (homefeedId) {
        const layerId = homeRes.data?.layer?.id;
        if (layerId) localStorage.setItem("lastVisitedCardLayerid", String(layerId));
        // A new space: add the people you tagged (each is notified).
        const orgId = getActiveOrgId();
        if (!parentId && layerId && orgId && taggedUsernames.length) {
          const done = await Promise.allSettled(taggedUsernames.map((u) => SpaceApi.add(orgId, layerId, u)));
          const failed = done.filter((d) => d.status === "rejected").length;
          if (failed) toast.error(`Couldn't tag ${failed} of ${taggedUsernames.length}. Add them from the space's members.`);
          else toast.success(`Tagged ${taggedUsernames.length} ${taggedUsernames.length === 1 ? "person" : "people"} into the space`);
        }
        router.replace(`/event/${homefeedId}`);
      } else {
        router.back();
      }
    } catch (error) {
      console.error("Error creating card:", error);
      const msg = axios.isAxiosError(error) ? (error.response?.data as { message?: string | string[] })?.message : null;
      toast.error((Array.isArray(msg) ? msg[0] : msg) || "Couldn't create the card. Try again.");
    } finally {
      setIsCreating(false);
    }
  };

  const isEmptyObject = (obj: any) => {
    return Object.keys(obj).length === 0;
  };

  const handleUserTagClick = (username: string) => {
    if (username === user?.username) {
      router.push("/profile");
    } else {
      localStorage.setItem("profileUsername", username);
      router.push("/profile/user");
    }
  };

  const handleCardTagClick = (cardId: number) => {
    const cardElement = document.getElementById(`card-${cardId}`);
  };

  const handleCategorySelect = (category: OrgCategory) => {
    // Switching between thinking phases and roadmap buckets clears the phase.
    if (cats.info(selectedCategory?.id).phaseModel !== category.phaseModel) setSelectedPhase(null);
    setSelectedCategory(uiCat(category.id));
    setIsCategoryModalOpen(false);
    setIsCreatingCustomCategory(false);
    setCategorySearch("");
  };

  // A new workspace category: everyone sees it straight away.
  const handleCreateCategory = async (d: { name: string; description: string; icon: string; color: string; phaseModel: "phases" | "roadmap" }) => {
    const orgId = getActiveOrgId();
    if (!orgId) return;
    setCategoryBusy(true);
    setCategoryErr(null);
    try {
      const canStage = cats.role === "owner" || cats.role === "admin";
      const r = await CategoriesApi.create(orgId, { ...d, ...(canStage ? {} : { phaseModel: undefined }) });
      await cats.refresh();
      handleCategorySelect(r.data);
      toast.success(`Added "${r.data.name}" for everyone in this workspace`);
    } catch (e) {
      setCategoryErr(categoryError(e, "Couldn't add the category. Try again."));
    } finally {
      setCategoryBusy(false);
    }
  };

  const handleRoleTypeToggle = (roleType: RoleType) => {
    setSelectedRoleTypes((prev) => {
      const exists = prev.find((rt) => rt.id === roleType.id);
      if (exists) {
        return prev.filter((rt) => rt.id !== roleType.id);
      } else {
        return [...prev, roleType];
      }
    });
  };

  const hasContent =
    title || description || bodyText || bodyImage || !isEmptyObject(linkData);

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--mk-paper)]">
        <PixelLabel>LOADING</PixelLabel>
      </div>
    );
  }

  const isRoleSelected = (id: string) =>
    !!selectedRoleTypes.find((rt) => rt.id === id);

  const spaceName: string =
    ((editing ? editing.layer?.topic : selectedCard?.title) as string | undefined)?.trim() || "";

  return (
    <>
      <AppNav
        active="create"
        // While editing, Create starts a fresh card (a full load clears the edit).
        onCreate={
          editing
            ? () => {
                localStorage.removeItem("selectedCard");
                window.location.assign("/create");
                return false;
              }
            : undefined
        }
        unreadCount={unreadCount}
        onNotifications={() => setIsNotificationsPopupOpen(true)}
        onInbox={() => setIsInboxPopupOpen(true)}
        onSettings={() => setIsSettingsPopupOpen(true)}
      />

      <SpacePicker
        open={spacePickerOpen}
        onClose={() => setSpacePickerOpen(false)}
        spaces={spaces}
        currentLayerId={selectedCard?.layer?.id ?? null}
        onPick={(sp) => {
          moveToSpace(sp);
          setSpacePickerOpen(false);
          toast.success(sp ? `This card will go in ${sp.label}` : "This card will start a new space");
        }}
      />

      <DraftsPanel
        open={draftsOpen}
        onClose={() => setDraftsOpen(false)}
        currentId={draftIdRef.current}
        onOpen={(id) => goTo(`/create?draft=${id}`)}
        onNew={() => {
          localStorage.removeItem("selectedCard");
          void goTo("/create");
        }}
        onCount={setDraftCount}
      />

      <main className="min-h-screen bg-[var(--mk-paper)] pt-16 text-[var(--mk-ink)]">
        {/* Header */}
        <div className="mk-grid border-b border-[var(--mk-rule)]">
          <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-4 px-4 py-8">
            <div>
              <PixelLabel>{editing ? `CARD NO. ${editing.id}` : "NEW CARD"}</PixelLabel>
              <h1 className="mk-display mt-2 text-[34px] md:text-[44px]">
                {editing ? "Edit card" : "Create a card"}
              </h1>
              <p className="mt-1 text-[15px] tracking-tight text-[var(--mk-ink-2)]">
                {editing
                  ? "It will show as edited wherever it appears. Its space and category stay the same."
                  : spaceName
                  ? `Adding to ${spaceName}`
                  : "Start a new space with its opening card."}
                {!editing && (
                  <button
                    type="button"
                    onClick={() => setSpacePickerOpen(true)}
                    className="ml-2 inline-flex items-center gap-1 align-baseline text-[14px] font-semibold text-[var(--mk-indigo)] hover:underline"
                  >
                    <Layers className="h-3.5 w-3.5 self-center" />
                    {spaceName ? "Change space" : "Pick a space"}
                  </button>
                )}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setDraftsOpen(true)} className={`${btn.plain} px-3 py-2 text-[14px]`}>
                <FileText className="h-4 w-4" />
                Drafts{draftCount ? ` (${draftCount})` : ""}
              </button>
              <button
                onClick={() => router.back()}
                className={`${btn.plain} px-3 py-2 text-[14px]`}
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
            </div>
          </div>
        </div>

        {resume && (
          <div className="mx-auto max-w-6xl px-4 pt-6">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[5px] border border-[var(--mk-ink)] bg-[var(--mk-indigo-soft)] px-3 py-2 text-[13.5px] tracking-tight">
              <History className="h-4 w-4 shrink-0 text-[var(--mk-indigo)]" />
              <span className="min-w-0 flex-1 truncate">
                You have a draft here from {ago(resume.updatedAt)}: <span className="font-semibold">{resume.title || "Untitled"}</span>
              </span>
              <button type="button" onClick={() => goTo(`/create?draft=${resume.id}`)} className="font-semibold text-[var(--mk-indigo)] hover:underline">
                Continue it
              </button>
              <button type="button" onClick={() => setResume(null)} className="font-semibold text-[var(--mk-ink-2)] hover:underline">
                Start fresh
              </button>
            </div>
          </div>
        )}

        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 lg:grid-cols-[minmax(0,1fr)_380px]">
          {/* Editor */}
          {/* Its own height: the taller AI + preview column mustn't stretch it. */}
          <Window
            className="self-start"
            title={editing ? `card://${editing.id} · edit` : spaceName ? `card://new · ${spaceName}` : "card://new"}
          >
            <div
              className="space-y-6 p-4 md:p-6"
              // Simple body: a pasted or dropped image becomes the card's
              // image (the hybrid doc handles its own).
              onPaste={(e) => {
                if (hybrid) return;
                const [file] = imageFilesOf(e.clipboardData, true);
                if (!file) return;
                e.preventDefault();
                handleImageUpload(file);
              }}
              onDragOver={(e) => {
                if (hybrid || !dragHasFiles(e)) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "copy";
              }}
              onDrop={(e) => {
                if (hybrid || !dragHasFiles(e)) return;
                e.preventDefault();
                const [file] = imageFilesOf(e.dataTransfer);
                if (file) handleImageUpload(file);
              }}
            >
              {/* Title + description */}
              <div className="space-y-3">
                <label className="block">
                  <span className={tag}>Title</span>
                  <MentionInput
                    placeholder="Add your event a title..."
                    value={title}
                    onValueChange={setTitle}
                    wrapperClassName="relative mt-1.5"
                    className={`${field} text-[20px] font-bold tracking-[-0.03em] md:text-[22px]`}
                  />
                </label>
                <label className="block">
                  <span className={tag}>Description</span>
                  <MentionInput
                    multiline
                    placeholder="And add an awesome description! (@ to mention someone)"
                    value={description}
                    onValueChange={setDescription}
                    rows={3}
                    wrapperClassName="relative mt-1.5"
                    className={`${field} resize-none`}
                  />
                </label>
              </div>

              {/* Category */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className={tag}>Category</span>
                  {(selectedCard || editing) && <span className={tag}>{editing ? "Fixed" : "Auto-selected"}</span>}
                </div>
                <button
                  onClick={() => !selectedCard && !editing && setIsCategoryModalOpen(true)}
                  disabled={!!selectedCard || !!editing}
                  className="flex w-full items-center gap-3 rounded-[4px] border border-[var(--mk-ink)] bg-white px-3 py-2.5 text-left text-[15px] tracking-tight transition-colors hover:bg-[var(--mk-indigo-soft)] disabled:cursor-not-allowed disabled:bg-[var(--mk-paper)] disabled:hover:bg-[var(--mk-paper)]"
                >
                  {selectedCategory ? (
                    <>
                      {(() => {
                        const Icon = selectedCategory.icon;
                        return (
                          <Icon className="h-4 w-4 text-[var(--mk-indigo)]" />
                        );
                      })()}
                      <span className="flex-1 font-semibold">
                        {selectedCategory.name}
                      </span>
                    </>
                  ) : (
                    <>
                      <Tag className="h-4 w-4 text-[var(--mk-ink-2)]" />
                      <span className="flex-1 text-[#8a8ea0]">
                        Select a category
                      </span>
                    </>
                  )}
                  {!selectedCard && (
                    <ChevronRight className="h-4 w-4 text-[var(--mk-ink-2)]" />
                  )}
                </button>
              </div>

              {/* Phase + Role types */}
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className={tag}>Phase</span>
                    <span
                      className={`${tag} ${
                        !selectedPhase && showPhaseError
                          ? "!text-[var(--mk-amber)]"
                          : ""
                      }`}
                    >
                      Required
                    </span>
                  </div>
                  <button
                    onClick={() => setIsPhaseModalOpen(true)}
                    className={`flex w-full items-center gap-3 rounded-[4px] border bg-white px-3 py-2.5 text-left text-[15px] tracking-tight transition-colors hover:bg-[var(--mk-indigo-soft)] ${
                      !selectedPhase && showPhaseError
                        ? "border-[var(--mk-amber)] shadow-[3px_3px_0_var(--mk-amber)]"
                        : "border-[var(--mk-ink)]"
                    }`}
                  >
                    <Calendar className="h-4 w-4 text-[var(--mk-indigo)]" />
                    <span
                      className={`flex-1 ${
                        selectedPhase ? "font-semibold" : "text-[#8a8ea0]"
                      }`}
                    >
                      {selectedPhase ? selectedPhase.name : "Select Phase"}
                    </span>
                    <ChevronRight className="h-4 w-4 text-[var(--mk-ink-2)]" />
                  </button>
                  {!selectedPhase && showPhaseError && (
                    <p className="mt-1.5 text-[13px] font-semibold tracking-tight text-[var(--mk-amber)]">
                      Pick a phase before creating.
                    </p>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className={tag}>Role types</span>
                    <span className={tag}>Optional</span>
                  </div>
                  <button
                    onClick={() => setIsRoleTypeModalOpen(true)}
                    className="flex w-full items-center gap-3 rounded-[4px] border border-[var(--mk-ink)] bg-white px-3 py-2.5 text-left text-[15px] tracking-tight transition-colors hover:bg-[var(--mk-indigo-soft)]"
                  >
                    <Tag className="h-4 w-4 text-[var(--mk-indigo)]" />
                    <span
                      className={`flex-1 ${
                        selectedRoleTypes.length > 0
                          ? "font-semibold"
                          : "text-[#8a8ea0]"
                      }`}
                    >
                      {selectedRoleTypes.length > 0
                        ? `${selectedRoleTypes.length} Role Type${
                            selectedRoleTypes.length > 1 ? "s" : ""
                          } Selected`
                        : "Select Role Types"}
                    </span>
                    <ChevronRight className="h-4 w-4 text-[var(--mk-ink-2)]" />
                  </button>
                </div>
              </div>

              {selectedRoleTypes.length > 0 && (
                <div className="-mt-3 flex flex-wrap gap-1.5">
                  {selectedRoleTypes.map((rt) => (
                    <span
                      key={rt.id}
                      className="rounded-[3px] border border-[var(--mk-ink)] bg-[var(--mk-green-soft)] px-2 py-0.5 text-[12px] font-semibold tracking-tight text-[var(--mk-green)]"
                    >
                      {rt.name}
                    </span>
                  ))}
                </div>
              )}

              {/* Body: simple (text + one image) or hybrid (blocks in one plane) */}
              <div className="border-t border-[var(--mk-rule)] pt-5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className={tag}>Body</span>
                  <div className="inline-flex overflow-hidden rounded-[4px] border border-[var(--mk-ink)]" role="radiogroup" aria-label="Card body">
                    {([
                      [false, "Simple"],
                      [true, "Hybrid doc"],
                    ] as const).map(([on, label]) => (
                      <button
                        key={label}
                        type="button"
                        role="radio"
                        aria-checked={hybrid === on}
                        onClick={() => {
                          if (on && !hybrid) {
                            // Carry over what's already written.
                            const seed: Block[] = [];
                            if (modalText.trim()) seed.push({ ...newBlock("text"), md: modalText } as Block);
                            if (imageUrl) seed.push({ ...newBlock("image"), url: imageUrl } as Block);
                            setBlocks((b) => (b.length ? b : seed.length ? seed : [newBlock("text")]));
                          }
                          setHybrid(on);
                        }}
                        className={`px-3 py-1 text-[13px] font-semibold tracking-tight ${hybrid === on ? "bg-[var(--mk-ink)] text-white" : "bg-white text-[var(--mk-ink)] hover:bg-[var(--mk-indigo-soft)]"}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                {hybrid ? (
                  <BlockEditor value={blocks} onChange={setBlocks} />
                ) : (
                  <p className="text-[13px] tracking-tight text-[var(--mk-ink-2)]">
                    Add text and an image below (or paste or drop an image anywhere on the card), or switch to a hybrid doc for text, images, charts and interactive blocks in one plane.
                    {isArtifactPhase ? " Artifacts work best as hybrid docs." : ""}
                  </p>
                )}
              </div>

              {/* Attachments */}
              <div className="border-t border-[var(--mk-rule)] pt-5">
                <span className={tag}>Attachments</span>
                <label className="relative mt-1.5 block">
                  <span className="sr-only">Web address</span>
                  <LinkIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--mk-ink-2)]" />
                  <input
                    type="text"
                    placeholder="Paste any web address"
                    value={webLink}
                    onChange={(e) => setWebLink(e.target.value)}
                    className={`${field} pl-9`}
                  />
                </label>

                {!isEmptyObject(linkData) &&
                  (linkData.title || linkData.description) && (
                    <div className="mt-2 flex items-start gap-3 rounded-[4px] border border-[var(--mk-rule)] bg-[var(--mk-paper)] px-3 py-2">
                      {linkData.image && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={linkData.image}
                          alt=""
                          className="h-10 w-10 shrink-0 rounded-[3px] border border-[var(--mk-ink)] object-cover"
                        />
                      )}
                      <div className="min-w-0">
                        {linkData.title && (
                          <p className="truncate text-[14px] font-semibold tracking-tight">
                            {linkData.title}
                          </p>
                        )}
                        {linkData.description && (
                          <p className="line-clamp-2 text-[13px] tracking-tight text-[var(--mk-ink-2)]">
                            {linkData.description}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                <div className="mt-3 flex flex-wrap gap-2">
                  {!hybrid && (<>
                  <button
                    onClick={() => setIsTextModalOpen(true)}
                    className={`${
                      modalText ? btn.quiet : btn.plain
                    } px-3 py-2 text-[14px]`}
                  >
                    <Type className="h-4 w-4" />
                    {modalText ? "Edit text" : "Text"}
                  </button>
                  <label
                    className={`${
                      imageUrl ? btn.quiet : btn.plain
                    } cursor-pointer px-3 py-2 text-[14px]`}
                  >
                    <ImageIcon className="h-4 w-4" />
                    {isUploadingImage
                      ? "Uploading image..."
                      : imageUrl
                      ? "Replace image"
                      : "Image"}
                    <input
                      type="file"
                      accept={IMAGE_ACCEPT}
                      onChange={(e) =>
                        e.target.files?.[0] &&
                        handleImageUpload(e.target.files[0])
                      }
                      className="hidden"
                    />
                  </label>
                  </>)}
                  <button
                    onClick={() => {
                      // if the card is in an existing locked layer, you could prefill initialSelected here
                      setLockModalOpen(true);
                    }}
                    aria-pressed={isLockSelected}
                    className={`${btn.base} ${editing ? "hidden" : ""} px-3 py-2 text-[14px] ${
                      isLockSelected
                        ? "bg-[var(--mk-ink)] text-white"
                        : "bg-white text-[var(--mk-ink)]"
                    }`}
                  >
                    <Lock className="h-4 w-4" />
                    {isLockSelected ? "Locked" : "Lock"}
                  </button>
                </div>
              </div>
            </div>

            {/* Starting a space: tag people into it */}
            {!editing && !selectedCard?.layer?.key && user?.username && (
              <div className="px-4 pb-5 md:px-6">
                <TagPeople orgId={getActiveOrgId()} me={user.username} selected={taggedUsernames} onChange={setTaggedUsernames} />
              </div>
            )}

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--mk-ink)] bg-[var(--mk-paper)] px-4 py-3 md:px-6">
              <span className={tag}>
                {isPrivacySelected || selectedCard?.privacy
                  ? "Private"
                  : isLockSelected
                  ? "Visible to layer"
                  : "Visible to org"}
              </span>
              <span className="ml-auto text-[12px] text-[var(--mk-ink-2)]" aria-live="polite">
                {draftSave?.state === "saving"
                  ? "Saving draft…"
                  : draftSave?.state === "server"
                    ? `Draft saved ${ago(draftSave.at)}`
                    : draftSave?.state === "device"
                      ? "Draft saved on this device"
                      : ""}
              </span>
              <button type="button" onClick={saveAsDraft} disabled={isCreating} className={`${btn.plain} px-4 py-2.5 text-[15px]`}>
                <FileText className="h-4 w-4" />
                Save as draft
              </button>
              <button
                onClick={handleCreate}
                // Wait for an image to finish uploading, or it'd be left out.
                disabled={isCreating || isUploadingImage}
                className={`${btn.primary} px-5 py-2.5 text-[15px]`}
              >
                {editing ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {editing ? (isCreating ? "Saving..." : "Save changes") : isCreating ? "Creating..." : "Create"}
              </button>
            </div>
          </Window>

          {/* Preview */}
          <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
            <ComposeAI
              getDoc={composeDoc}
              layerId={selectedCard?.layer?.id ?? null}
              spaces={editing ? undefined : spaces?.map((sp) => ({ layerId: sp.layerId, label: sp.label }))}
              category={selectedCategory?.id}
              topic={spaceName || undefined}
              describeFields={describeFields}
              onResult={applyCompose}
              onUndo={undoCompose}
            />
            <div>
            <PixelLabel color="var(--mk-cyan-deep)">PREVIEW</PixelLabel>
            <div className="mt-3">
              {hasContent ? (
                <div className="max-w-sm">
                  <Card
                    user={user.username}
                    title={title || linkData.title || ""}
                    description={description || linkData.description || ""}
                    text={bodyText}
                    blocks={hybrid ? bodyBlocks : null}
                    image={bodyImage}
                    picture={user.image}
                    onClick={() => {}}
                    onCardTagClick={handleCardTagClick}
                    onUserTagClick={handleUserTagClick}
                  />
                </div>
              ) : (
                <div className="grid min-h-[200px] max-w-sm place-items-center rounded-[6px] border border-dashed border-[var(--mk-ink-2)] bg-white/60 p-6 text-center text-[14px] tracking-tight text-[var(--mk-ink-2)]">
                  Your card appears here as you add a title, text, image or link.
                </div>
              )}
            </div>
            </div>
          </aside>
        </div>
      </main>

      {/* Text Modal */}
      {isTextModalOpen && (
        <ModalShell
          title="card://new · text"
          onClose={() => setIsTextModalOpen(false)}
          className="h-[85vh] max-w-3xl"
          footer={
            <>
              <span className={tag}>{modalText.length} characters</span>
              <div className="flex gap-2">
                <button
                  onClick={() => setIsTextModalOpen(false)}
                  className={`${btn.plain} px-4 py-2 text-[14px]`}
                >
                  Cancel
                </button>
                <button
                  onClick={() => setIsTextModalOpen(false)}
                  className={`${btn.primary} px-5 py-2 text-[14px]`}
                >
                  Save
                </button>
              </div>
            </>
          }
        >
          <div className="flex h-full flex-col p-4 md:p-6">
            <PixelLabel>ADD TEXT</PixelLabel>
            <RichTextEditor
              value={modalText}
              onChange={setModalText}
              autoFocus
              minHeight="14rem"
              label="Card text"
              placeholder="Share your thoughts, ideas, or story. Use the toolbar for headings and lists; @ mentions someone."
              className="mt-3 flex-1"
            />
          </div>
        </ModalShell>
      )}

      {/* Category Modal */}
      {isCategoryModalOpen && (
        <ModalShell
          title="select://category"
          onClose={() => setIsCategoryModalOpen(false)}
        >
          <div className="space-y-4 p-4 md:p-6">
            {isCreatingCustomCategory ? (
              <div>
                <p className={`${tag} mb-3`}>New category for this workspace</p>
                <CategoryForm
                  canSetPhaseModel={cats.role === "owner" || cats.role === "admin"}
                  submitLabel="Add category"
                  busy={categoryBusy}
                  error={categoryErr}
                  initial={{ name: categorySearch }}
                  onSubmit={handleCreateCategory}
                  onCancel={() => {
                    setIsCreatingCustomCategory(false);
                    setCategoryErr(null);
                  }}
                />
              </div>
            ) : (
              <>
                <input
                  id="category-search"
                  value={categorySearch}
                  onChange={(e) => setCategorySearch(e.target.value)}
                  placeholder="Search categories"
                  aria-label="Search categories"
                  className={field}
                  autoFocus
                />
                {(() => {
                  const q = categorySearch.trim().toLowerCase();
                  const shown = cats.categories.filter(
                    (c) => !q || c.name.toLowerCase().includes(q) || (c.description ?? "").toLowerCase().includes(q),
                  );
                  return shown.length ? (
                    <div className="max-h-[50vh] overflow-y-auto rounded-[4px] border border-[var(--mk-ink)]">
                      {shown.map((c) => {
                        const ui = toUiCategory(c);
                        const Icon = ui.icon;
                        const selected = selectedCategory?.id === c.id;
                        return (
                          <button
                            key={c.id}
                            onClick={() => handleCategorySelect(c)}
                            className={`flex w-full items-center gap-3 border-b border-[var(--mk-rule)] px-3 py-2.5 text-left last:border-b-0 transition-colors ${
                              selected ? "bg-[var(--mk-indigo-soft)]" : "bg-white hover:bg-[var(--mk-paper)]"
                            }`}
                          >
                            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-[4px] ${ui.bgColor}`}>
                              <Icon className={`h-4 w-4 ${ui.color}`} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[14.5px] font-semibold tracking-tight">{c.name}</span>
                              {c.description && <span className="block truncate text-[12.5px] text-[var(--mk-ink-2)]">{c.description}</span>}
                            </span>
                            {c.phaseModel === "roadmap" && <span className={`${tag} shrink-0`}>Roadmap</span>}
                            {typeof c.spaces === "number" && c.spaces > 0 && (
                              <span className="shrink-0 text-[12px] tabular-nums text-[var(--mk-ink-2)]">
                                {c.spaces} space{c.spaces === 1 ? "" : "s"}
                              </span>
                            )}
                            {selected && <Check className="h-4 w-4 shrink-0 text-[var(--mk-indigo)]" />}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="rounded-[4px] border border-dashed border-[var(--mk-rule)] px-3 py-4 text-center text-[13.5px] text-[var(--mk-ink-2)]">
                      No category matches &ldquo;{categorySearch.trim()}&rdquo;.
                    </p>
                  );
                })()}
                {cats.role !== "guest" && !cats.fallback && (
                  <button
                    onClick={() => setIsCreatingCustomCategory(true)}
                    className="flex w-full items-center justify-center gap-2 rounded-[4px] border border-dashed border-[var(--mk-ink)] bg-white px-3 py-3 text-[14px] font-semibold tracking-tight transition-colors hover:bg-[var(--mk-indigo-soft)]"
                  >
                    <Plus className="h-4 w-4" />
                    {categorySearch.trim() ? `Add "${categorySearch.trim()}" as a new category` : "New category"}
                  </button>
                )}
              </>
            )}
          </div>
        </ModalShell>
      )}

      {/* Phase Modal */}
      {isPhaseModalOpen && (
        <ModalShell
          title={isRoadmap ? "select://roadmap-bucket" : "select://phase"}
          onClose={() => setIsPhaseModalOpen(false)}
        >
          <div className="p-4 md:p-6">
            <p className="mb-4 text-[14px] tracking-tight text-[var(--mk-ink-2)]">
              Use this to cut the Explore feed into "where things are" in the
              work cycle. Single selection required.
            </p>

            <div className="overflow-hidden rounded-[4px] border border-[var(--mk-ink)]">
              {UI_PHASES_FOR_MODAL.map((opt, index) => {
                const selected = selectedPhase?.id === opt.id;
                return (
                  <button
                    key={opt.id}
                    onClick={() => {
                      if (isRoadmap) {
                        // opt is a bucket option
                        setSelectedPhase({
                          id: opt.id, // "backlog" | "planned" | "in-progress" | "completed"
                          name: opt.name, // "Backlog" | "Planned" | ...
                          description: "",
                        });
                      } else {
                        // opt is a full backend phase
                        setSelectedPhase(opt as Phase);
                      }
                      setShowPhaseError(false);
                      setIsPhaseModalOpen(false);
                    }}
                    aria-pressed={selected}
                    className={optionRow(selected)}
                  >
                    <span
                      className={`w-6 shrink-0 text-[13px] font-semibold tabular-nums ${
                        selected ? "text-white/75" : "text-[var(--mk-ink-2)]"
                      }`}
                    >
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{opt.name}</span>
                        {!isRoadmap && (
                          <span
                            className={`rounded-[3px] border px-1.5 py-px text-[10.5px] font-semibold uppercase tracking-[0.09em] ${
                              selected
                                ? "border-white/50 text-white/80"
                                : "border-[var(--mk-rule)] text-[var(--mk-ink-2)]"
                            }`}
                          >
                            {PHASES.find((p) => p.id === opt.id)?.name || ""}
                          </span>
                        )}
                      </span>
                      {!isRoadmap && opt.description && (
                        <span
                          className={`block text-[13px] ${
                            selected
                              ? "text-white/75"
                              : "text-[var(--mk-ink-2)]"
                          }`}
                        >
                          {opt.description}
                        </span>
                      )}
                    </span>
                    {selected && <Check className="h-4 w-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </ModalShell>
      )}

      {/* Role Type Modal */}
      {isRoleTypeModalOpen && (
        <ModalShell
          title="select://role-types"
          onClose={() => setIsRoleTypeModalOpen(false)}
          footer={
            <>
              <span className={tag}>{selectedRoleTypes.length} selected</span>
              <button
                onClick={() => setIsRoleTypeModalOpen(false)}
                className={`${btn.primary} px-5 py-2 text-[14px]`}
              >
                Done
              </button>
            </>
          }
        >
          <div className="p-4 md:p-6">
            <p className="mb-4 text-[14px] tracking-tight text-[var(--mk-ink-2)]">
              Use this to express what a card contributes. Multiple selections
              allowed (optional).
            </p>
            <div className="grid overflow-hidden rounded-[4px] border border-[var(--mk-ink)] md:grid-cols-2">
              {ROLE_TYPES.map((roleType) => {
                const selected = isRoleSelected(roleType.id);
                return (
                  <button
                    key={roleType.id}
                    onClick={() => handleRoleTypeToggle(roleType)}
                    aria-pressed={selected}
                    className={`${optionRow(selected)} md:odd:border-r md:odd:border-r-[var(--mk-rule)]`}
                  >
                    <span
                      aria-hidden
                      className={`grid h-4 w-4 shrink-0 place-items-center rounded-[2px] border ${
                        selected
                          ? "border-white bg-white text-[var(--mk-ink)]"
                          : "border-[var(--mk-ink)] bg-white"
                      }`}
                    >
                      {selected && <Check className="h-3 w-3" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-semibold">
                        {roleType.name}
                      </span>
                      <span
                        className={`block text-[12.5px] ${
                          selected ? "text-white/75" : "text-[var(--mk-ink-2)]"
                        }`}
                      >
                        {roleType.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </ModalShell>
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

      {lockModalOpen && orgId && (
        <LayerLockModal
          orgId={orgId}
          currentUserId={user.id}
          initialSelected={allowedMemberIds}
          onClose={() => setLockModalOpen(false)}
          onSave={(ids) => {
            setAllowedMemberIds(ids);
            setIsLockSelected(true); // mark locked
            setLockModalOpen(false);
          }}
        />
      )}
    </>
  );
}

/** Option row used by the category, phase and role pickers. */
function optionRow(selected: boolean) {
  return `flex w-full items-center gap-3 border-b border-[var(--mk-rule)] px-4 py-3 text-left text-[15px] tracking-tight transition-colors last:border-b-0 ${
    selected
      ? "bg-[var(--mk-ink)] text-white"
      : "bg-white text-[var(--mk-ink)] hover:bg-[var(--mk-indigo-soft)]"
  }`;
}

/** Modal frame: ink overlay, window panel with title bar and close button. */
function ModalShell({
  title,
  onClose,
  children,
  footer,
  className = "max-h-[85vh] max-w-2xl",
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8">
      <div
        className="absolute inset-0 bg-[var(--mk-ink)]/40"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`mk-hard relative flex w-full flex-col overflow-hidden rounded-[6px] bg-white ${className}`}
      >
        <div className="flex items-center gap-2 border-b border-[var(--mk-ink)] py-1.5 pl-3 pr-1.5">
          <span className="flex gap-1" aria-hidden>
            <span className="h-2 w-2 bg-[var(--mk-ink)]" />
            <span className="h-2 w-2 bg-[#868896]" />
            <span className="h-2 w-2 bg-[#c2c4cc]" />
          </span>
          <span className="flex-1 truncate text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[var(--mk-ink)]">
            {title}
          </span>
          <button
            onClick={onClose}
            aria-label="Close"
            className="grid h-8 w-8 place-items-center rounded-[4px] border border-[var(--mk-ink)] bg-white text-[var(--mk-ink)] hover:bg-[var(--mk-indigo-soft)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        {footer && (
          <div className="flex items-center justify-between gap-3 border-t border-[var(--mk-ink)] bg-[var(--mk-paper)] px-4 py-3 md:px-6">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
