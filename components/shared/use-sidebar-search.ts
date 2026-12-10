"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import {
  getServerShortcutHint,
  getShortcutHint,
  subscribeToPlatform,
} from "./dashboard-sidebar-shared";

/**
 * Sidebar collapse/search state: collapsed rail, nav-filter search field
 * activation, outside-click/Escape deactivation, and the Cmd/Ctrl+K
 * shortcut (unless the shell's command menu owns it via onQuickSearch).
 */
export function useSidebarSearch({
  mobile,
  onQuickSearch,
}: {
  mobile: boolean;
  onQuickSearch?: () => void;
}) {
  const [collapsedState, setCollapsed] = useState(false);
  const [suppressUserHover, setSuppressUserHover] = useState(false);
  const [searchActive, setSearchActive] = useState(false);
  const [query, setQuery] = useState("");
  const shortcutHint = useSyncExternalStore(
    subscribeToPlatform,
    getShortcutHint,
    getServerShortcutHint,
  );
  const searchTriggerRef = useRef<HTMLButtonElement>(null);
  const searchFieldRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const collapsed = mobile ? false : collapsedState;
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const matches = (label: string) => label.toLocaleLowerCase().includes(normalizedQuery);
  const secondaryMatch = matches("Settings");
  const activateSearch = useCallback(() => {
    if (onQuickSearch) {
      onQuickSearch();
      return;
    }
    if (!mobile) setCollapsed(false);
    setSearchActive(true);
  }, [mobile, onQuickSearch]);

  const deactivateSearch = useCallback((restoreFocus: boolean) => {
    setQuery("");
    setSearchActive(false);
    if (restoreFocus) {
      window.requestAnimationFrame(() => searchTriggerRef.current?.focus());
    }
  }, []);

  useEffect(() => {
    if (!searchActive) return;
    const frame = window.requestAnimationFrame(() => searchInputRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [searchActive]);

  useEffect(() => {
    if (!searchActive) return;

    const onOutsideClick = (event: MouseEvent) => {
      const target = event.target;
      if (target instanceof Node && searchFieldRef.current?.contains(target)) return;
      deactivateSearch(false);
    };

    document.addEventListener("click", onOutsideClick);
    return () => document.removeEventListener("click", onOutsideClick);
  }, [deactivateSearch, searchActive]);

  useEffect(() => {
    // The main shell mounts the global command menu, which owns ⌘/Ctrl+K.
    // Settings and admin have no command menu, so their sidebar search takes it.
    if (onQuickSearch) return;

    const onShortcut = (event: KeyboardEvent) => {
      if (event.key.toLocaleLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        activateSearch();
      }
    };

    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, [activateSearch, onQuickSearch]);

  return {
    activateSearch,
    collapsed,
    collapsedState,
    deactivateSearch,
    matches,
    normalizedQuery,
    query,
    searchActive,
    searchFieldRef,
    searchInputRef,
    searchTriggerRef,
    secondaryMatch,
    setCollapsed,
    setQuery,
    setSuppressUserHover,
    shortcutHint,
    suppressUserHover,
  };
}
