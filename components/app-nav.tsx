"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signIn, signOut, useSession } from "next-auth/react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useShoppingList } from "@/components/shopping-list-context";
import { useCollaborationUI } from "@/components/collaboration-ui-context";

const destinations = [
  { label: "Recipes", href: "/", path: "M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15" },
  { label: "Shopping", href: "/shopping-list", path: "M2 3h3l3 13h11l3-9H6M10 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0M19 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0" },
  { label: "Pantry", href: "/pantry", path: "M6 3h12v3H6zM7 6v2l-2 3v8q0 2 2 2h10q2 0 2-2v-8l-2-3V6M5 12h14M5 17h14" },
];

export function AppNav() {
  const { data: session, status } = useSession();
  const isAuthenticated = status === "authenticated";
  const isSessionLoading = status === "loading";
  const accountLabel = session?.user?.name || session?.user?.email || "Account";
  const isAdmin = Boolean(session?.user?.isAdmin);
  const currentUserId = session?.user?.id ?? null;
  const {
    lists,
    selectedListId,
    selectList,
    renameList,
    totalItems,
    hasLoadedStoredSelection,
  } = useShoppingList();
  const {
    collaborationRoster,
    isCollaborationsLoading,
    openInviteDialog,
    openRosterDialog,
  } = useCollaborationUI();
  const [isListMenuOpen, setIsListMenuOpen] = useState(false);
  const menu = useRef<HTMLDialogElement>(null);
  const [isEditingListName, setIsEditingListName] = useState(false);
  const [listNameDraft, setListNameDraft] = useState("");
  const [isSavingListName, setIsSavingListName] = useState(false);
  const [listNameError, setListNameError] = useState<string | null>(null);
  const pathname = usePathname();
  const [isOnline, setIsOnline] = useState<boolean | null>(null);

  const activeShoppingList = useMemo(() => {
    if (!lists.length) {
      return null;
    }
    if (selectedListId) {
      const selected = lists.find((list) => list.ownerId === selectedListId);
      if (selected) {
        return selected;
      }
    }
    return lists[0] ?? null;
  }, [lists, selectedListId]);

  const activeListOwnerId = activeShoppingList?.ownerId ?? null;
  const activeListOwnerLabel = activeShoppingList?.ownerLabel ?? "";

  useEffect(() => {
    if (activeListOwnerId) {
      setListNameDraft(activeListOwnerLabel);
    } else {
      setListNameDraft("");
    }
  }, [activeListOwnerId, activeListOwnerLabel]);

  const shoppingListDestinationLabel =
    hasLoadedStoredSelection && activeShoppingList
      ? activeShoppingList.ownerLabel
      : isAuthenticated
      ? "your list"
      : "this device";

  const canShareShoppingList = Boolean(
    hasLoadedStoredSelection &&
      isAuthenticated &&
      activeShoppingList?.isSelf &&
      currentUserId
  );

  const canRenameActiveList = Boolean(
    hasLoadedStoredSelection && activeShoppingList?.isSelf
  );

  const shoppingListCollaborators = useMemo(() => {
    if (
      !hasLoadedStoredSelection ||
      !collaborationRoster?.shoppingList ||
      collaborationRoster.shoppingList.ownerId !== currentUserId
    ) {
      return [];
    }
    return collaborationRoster.shoppingList.collaborators;
  }, [collaborationRoster, currentUserId, hasLoadedStoredSelection]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const syncOnlineStatus = () => {
      setIsOnline(window.navigator.onLine);
    };
    syncOnlineStatus();
    window.addEventListener("online", syncOnlineStatus);
    window.addEventListener("offline", syncOnlineStatus);
    return () => {
      window.removeEventListener("online", syncOnlineStatus);
      window.removeEventListener("offline", syncOnlineStatus);
    };
  }, []);

  useEffect(() => {
    if (!canRenameActiveList) {
      setIsEditingListName(false);
      setListNameError(null);
    }
  }, [canRenameActiveList]);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    const resize = () => {
      const keyboard = window.innerHeight - viewport.height;
      root.style.setProperty("--keyboard", keyboard > 100 && viewport.scale === 1 ? keyboard + "px" : "0px");
    };
    viewport.addEventListener("resize", resize);
    resize();
    return () => {
      viewport.removeEventListener("resize", resize);
      root.style.removeProperty("--keyboard");
    };
  }, []);

  useEffect(() => {
    if (!isListMenuOpen) {
      setIsEditingListName(false);
      setListNameError(null);
    }
  }, [isListMenuOpen]);

  const handleInviteClick = () => {
    if (!currentUserId || !activeShoppingList) {
      return;
    }
    menu.current?.close();
    openInviteDialog({
      resourceType: "SHOPPING_LIST",
      resourceId: currentUserId,
      resourceLabel: `${activeShoppingList.ownerLabel}'s list`,
      description:
        "Collaborators can add, remove, and reorder items on this list.",
    });
  };

  const handleViewCollaborators = () => {
    if (!currentUserId || !activeShoppingList) {
      return;
    }
    menu.current?.close();
    openRosterDialog({
      title: `${activeShoppingList.ownerLabel}'s list`,
      collaborators: shoppingListCollaborators,
      resourceType: "SHOPPING_LIST",
      resourceId: currentUserId,
      allowRemoval: true,
    });
  };

  const handleListRenameSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeShoppingList) {
      return;
    }
    const draft = listNameDraft.trim();
    if (!draft) {
      setListNameError("Enter a list name.");
      return;
    }
    setIsSavingListName(true);
    setListNameError(null);
    try {
      await renameList(activeShoppingList.ownerId, draft);
      setIsEditingListName(false);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to rename this list.";
      setListNameError(message);
    } finally {
      setIsSavingListName(false);
    }
  };

  const renderListMenuContent = () => (
    <>
      {activeShoppingList ? (
        <>
          <p className="text-base font-semibold text-slate-900">
            {shoppingListDestinationLabel}
          </p>
          <p className="text-xs text-slate-500">
            {activeShoppingList.isSelf
              ? "Owned by you"
              : `Shared from ${
                  activeShoppingList.ownerDisplayName || "a collaborator"
                }`}
          </p>
          {canRenameActiveList && (
            <div className="mt-3">
              {isEditingListName ? (
                <form className="space-y-2" onSubmit={handleListRenameSubmit}>
                  <label className="flex flex-col gap-1 text-sm font-semibold text-slate-400">
                    List name
                    <input
                      value={listNameDraft}
                      onChange={(event) => setListNameDraft(event.target.value)}
                      className="rounded-xl border border-slate-200 bg-white/90 px-3 py-2 text-base text-slate-700 outline-none transition focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
                      disabled={isSavingListName}
                    />
                  </label>
                  {listNameError && (
                    <p className="text-sm font-semibold text-rose-500">
                      {listNameError}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingListName(false);
                        setListNameError(null);
                        setListNameDraft(activeShoppingList.ownerLabel);
                      }}
                      className="rounded-lg border border-slate-200 px-3 py-1 text-sm font-semibold text-slate-500"
                      disabled={isSavingListName}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="rounded-lg bg-slate-900 px-4 py-1 text-sm font-semibold text-white disabled:opacity-60"
                      disabled={isSavingListName}
                    >
                      {isSavingListName ? "Saving…" : "Save"}
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setListNameError(null);
                    setIsEditingListName(true);
                  }}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 transition hover:border-slate-300"
                >
                  Rename list
                </button>
              )}
            </div>
          )}
        </>
      ) : (
        <p className="text-slate-500">Select a list to manage it here.</p>
      )}
      {lists.length > 1 && (
        <div className="mt-4 flex flex-col gap-2">
          {lists.map((list) => {
            const isSelected =
              list.ownerId === (activeShoppingList?.ownerId ?? selectedListId);
            return (
              <button
                key={list.ownerId}
                type="button"
                onClick={() => {
                  selectList(list.ownerId);
                  menu.current?.close();
                }}
                aria-pressed={isSelected}
                className={`rounded-lg border px-3 py-2 text-left text-sm font-semibold transition ${
                  isSelected
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
              >
                {list.ownerLabel}
              </button>
            );
          })}
        </div>
      )}
      {canShareShoppingList && activeShoppingList && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleViewCollaborators}
            disabled={isCollaborationsLoading}
            className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${
              isCollaborationsLoading
                ? "border-slate-200 text-slate-400"
                : "border-slate-200 text-slate-600 hover:border-slate-300"
            }`}
          >
            {isCollaborationsLoading ? "Loading…" : "View collaborators"}
          </button>
          <button
            type="button"
            onClick={handleInviteClick}
            className="rounded-lg bg-rose-500 px-3 py-2 text-sm font-semibold text-white"
          >
            Invite
          </button>
        </div>
      )}
    </>
  );

  const canShowListControls =
    hasLoadedStoredSelection && isAuthenticated && lists.length > 0;

  return (
    <header className="cookbook-header">
      {canShowListControls ? (
        <button
          className="active-list"
          aria-haspopup="dialog"
          onClick={() => {
            setIsListMenuOpen(true);
            menu.current?.showModal();
          }}
        >
          <span className="min-w-0 text-left">
            <span className="block text-xs text-slate-500">Active list</span>
            <span className="block truncate">{shoppingListDestinationLabel}</span>
          </span>
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6" /></svg>
        </button>
      ) : (
        <span className="cookbook-title">Recipe Organizer</span>
      )}
      {isOnline === false && <span role="status" className="text-sm text-rose-600">Offline</span>}
      <nav aria-label="Main" className="cookbook-nav">
        {destinations.map(({ label, href, path }) => (
          <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}>
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d={path} /></svg>
            <span>
              {label}
              {href === "/shopping-list" && hasLoadedStoredSelection && totalItems > 0
                ? ` (${totalItems})`
                : ""}
            </span>
          </Link>
        ))}
      </nav>
      <button aria-haspopup="dialog" onClick={() => menu.current?.showModal()}>
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 6h18M3 12h18M3 18h18" /></svg>
        Menu
      </button>
      <dialog
        ref={menu}
        className="cookbook-menu"
        aria-labelledby="menu-heading"
        onClose={() => setIsListMenuOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) menu.current?.close();
        }}
      >
        <div className="p-5">
          <div className="mb-3 flex items-center justify-between border-b border-slate-200">
            <h2 id="menu-heading" className="text-lg">{isListMenuOpen ? "Active list" : "Account"}</h2>
            <button onClick={() => menu.current?.close()}>Close</button>
          </div>
          {isListMenuOpen ? renderListMenuContent() : (
            <div className="grid gap-2">
              <p className="font-semibold">{isAuthenticated ? accountLabel : "Guest mode"}</p>
              {isAuthenticated && session?.user?.email !== accountLabel && (
                <p className="text-slate-500">{session?.user?.email}</p>
              )}
              {isAdmin && <Link href="/whitelist" onClick={() => menu.current?.close()}>Admin whitelist</Link>}
              <button
                className="rounded-lg bg-rose-500 px-4 text-white"
                disabled={isSessionLoading}
                onClick={() => {
                  menu.current?.close();
                  if (isAuthenticated) void signOut();
                  else void signIn("google");
                }}
              >
                {isAuthenticated ? "Sign out" : "Sign in with Google"}
              </button>
            </div>
          )}
        </div>
      </dialog>
    </header>
  );
}
