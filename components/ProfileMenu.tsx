"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { ChevronDown, LogOut, UserRound } from "lucide-react";
import styles from "./ProfileMenu.module.css";

type ProfileUser = Pick<User, "email" | "user_metadata">;

/** Accepts avatar URLs from Google’s image domain over HTTPS and rejects invalid metadata. */
function safeAvatarUrl(value: unknown) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    const host = url.hostname;
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    if (host !== "googleusercontent.com" && !host.endsWith(".googleusercontent.com")) return null;
    return url.href;
  } catch {
    return null;
  }
}

/** Normalizes optional profile fields without rendering non-string metadata. */
function profileText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

/** Resolves a display name and avatar from account metadata, with email and initials as fallbacks. */
export function profileIdentity(user: ProfileUser) {
  const metadata = user.user_metadata;
  const email = profileText(user.email);
  const name = profileText(metadata?.full_name) || profileText(metadata?.name) || email.split("@")[0] || "Your account";
  const avatarUrl = safeAvatarUrl(metadata?.avatar_url) ?? safeAvatarUrl(metadata?.picture);
  const initials = name.split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join("").toUpperCase();
  return { name, email, avatarUrl, initials };
}

/** Displays an avatar or initials and remembers image failures for the current URL. */
export function ProfileAvatar({ identity, className }: { identity: ReturnType<typeof profileIdentity>; className?: string }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const avatarUrl = identity.avatarUrl;

  return <span aria-hidden="true" className={className ? `${styles.avatar} ${className}` : styles.avatar}>
    {avatarUrl && avatarUrl !== failedUrl
      ? <img alt="" src={avatarUrl} width={32} height={32} referrerPolicy="no-referrer" onError={() => setFailedUrl(avatarUrl)}/>
      : identity.initials}
  </span>;
}

type Props = {
  user: ProfileUser;
  onAccount: () => void;
  onSignOut: () => void;
  signingOut?: boolean;
  darkHeader?: boolean;
};

/** Finds menu buttons that can receive keyboard focus, skipping in-progress actions. */
function menuItems(menu: HTMLDivElement | null) {
  return menu ? Array.from(menu.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")) : [];
}

/** Shows the signed-in identity and delegates account and sign-out actions to the host. */
export default function ProfileMenu({ user, onAccount, onSignOut, signingOut = false, darkHeader = false }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const openAtEnd = useRef(false);
  const menuId = useId();
  const identity = profileIdentity(user);

  // Move focus into the opened menu and register outside-pointer dismissal only while it is visible.
  useEffect(() => {
    if (!open) return;
    const items = menuItems(menu.current);
    (openAtEnd.current ? items.at(-1) : items[0])?.focus();

    // Dismiss the menu when the pointer event comes from elsewhere on the page.
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss, true);
    return () => document.removeEventListener("pointerdown", dismiss, true);
  }, [open]);

  /** Closes the menu and returns focus to the trigger when the caller requests it. */
  function close(returnFocus: boolean) {
    if (returnFocus) trigger.current?.focus();
    setOpen(false);
  }

  /** Returns focus before handing off to an action that may open a dialog or change the session. */
  function choose(action: () => void) {
    close(true);
    action();
  }

  /** Handles arrow keys, first and last shortcuts, and dismissal for keyboard users inside the menu. */
  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    if (event.key === "Tab") {
      close(true);
      return;
    }
    const items = menuItems(menu.current);
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    const last = items.length - 1;
    const positions: Partial<Record<string, number>> = {
      Home: 0,
      End: last,
      ArrowDown: current >= last ? 0 : current + 1,
      ArrowUp: current <= 0 ? last : current - 1,
    };
    const position = positions[event.key];
    if (position === undefined) return;
    event.preventDefault();
    items[position]?.focus();
  }

  return (
    <div className={darkHeader ? `${styles.root} ${styles.darkHeader}` : styles.root} ref={root}
      onBlur={event => { if (open && !event.currentTarget.contains(event.relatedTarget)) close(false); }}>
      <button
        ref={trigger}
        type="button"
        className={styles.trigger}
        aria-label={`Profile menu for ${identity.name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => {
          // Open at the first available action after a pointer or regular activation.
          openAtEnd.current = false;
          setOpen(value => !value);
        }}
        onKeyDown={event => {
          // Arrow keys open the menu directly at its first or last available action.
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          event.preventDefault();
          openAtEnd.current = event.key === "ArrowUp";
          if (open) {
            const items = menuItems(menu.current);
            (openAtEnd.current ? items.at(-1) : items[0])?.focus();
          } else {
            setOpen(true);
          }
        }}
      >
        <ProfileAvatar identity={identity}/>
        <span className={styles.triggerName}>{identity.name}</span>
        <ChevronDown size={15} aria-hidden="true"/>
      </button>
      {open && <div className={styles.dropdown}>
        <div className={styles.identity}>
          <strong>{identity.name}</strong>
          {identity.email && <span>{identity.email}</span>}
        </div>
        <div ref={menu} id={menuId} role="menu" aria-label="Profile options" className={styles.menu} onKeyDown={moveFocus}>
          <button type="button" role="menuitem" tabIndex={-1} className={styles.menuItem} onClick={() => choose(onAccount)}>
            <UserRound size={17} aria-hidden="true"/> Account
          </button>
          <button type="button" role="menuitem" tabIndex={-1} className={styles.menuItem} disabled={signingOut}
            onClick={() => choose(onSignOut)}>
            <LogOut size={17} aria-hidden="true"/> {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </div>}
    </div>
  );
}
