"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, Heart, LogIn, LogOut, User } from "lucide-react";
import { useMember } from "@/components/member/member-provider";

type MemberNavMenuProps = {
  mobile?: boolean;
};

export function MemberNavMenu({ mobile = false }: MemberNavMenuProps) {
  const { user, profile, loading, savedSchoolIds, openAuthModal, signOut } =
    useMember();
  const [menuOpen, setMenuOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const displayName =
    profile?.displayName ||
    (user?.email ? user.email.split("@")[0] : "會員");
  const initial = displayName.slice(0, 1).toUpperCase();

  if (mobile) {
    if (loading) return null;

    if (!user) {
      return (
        <div className="mobile-member-block">
          <button
            type="button"
            className="mobile-member-login-btn"
            onClick={() => openAuthModal()}
          >
            <LogIn size={15} strokeWidth={2.1} aria-hidden="true" />
            <span>會員登入</span>
          </button>
        </div>
      );
    }

    return (
      <div className="mobile-member-block">
        <div className="mobile-member-identity">
          {profile?.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={profile.avatarUrl}
              alt={displayName}
              className="member-avatar-img"
              referrerPolicy="no-referrer"
            />
          ) : (
            <span className="member-avatar-fallback" aria-hidden="true">
              {initial}
            </span>
          )}
          <span className="mobile-member-name">{displayName}</span>
        </div>
        <Link className="mobile-nav-link" href="/member">
          <User size={15} strokeWidth={2} aria-hidden="true" />
          <span>會員中心</span>
        </Link>
        <Link className="mobile-nav-link" href="/member#saved-schools">
          <Heart size={15} strokeWidth={2} aria-hidden="true" />
          <span>我的收藏 ({savedSchoolIds.size})</span>
        </Link>
        <button
          type="button"
          className="mobile-nav-link mobile-nav-link--logout"
          onClick={() => void signOut()}
        >
          <LogOut size={15} strokeWidth={2} aria-hidden="true" />
          <span>登出</span>
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <span className="header-member-skeleton" aria-hidden="true" />
    );
  }

  if (!user) {
    return (
      <button
        type="button"
        className="header-member-login-btn"
        onClick={() => openAuthModal()}
      >
        <LogIn size={14} strokeWidth={2.1} aria-hidden="true" />
        <span>會員登入</span>
      </button>
    );
  }

  return (
    <div className="header-member-menu" ref={containerRef}>
      <button
        type="button"
        className="header-member-trigger"
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        onClick={() => setMenuOpen((prev) => !prev)}
      >
        {profile?.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={profile.avatarUrl}
            alt={displayName}
            className="member-avatar-img"
            referrerPolicy="no-referrer"
          />
        ) : (
          <span className="member-avatar-fallback" aria-hidden="true">
            {initial}
          </span>
        )}
        <span className="header-member-name">{displayName}</span>
        <ChevronDown size={14} strokeWidth={2} aria-hidden="true" />
      </button>

      {menuOpen ? (
        <div className="header-member-dropdown" role="menu">
          <Link
            href="/member"
            role="menuitem"
            className="header-member-item"
            onClick={() => setMenuOpen(false)}
          >
            <User size={15} strokeWidth={2} aria-hidden="true" />
            <span>會員中心</span>
          </Link>
          <Link
            href="/member#saved-schools"
            role="menuitem"
            className="header-member-item"
            onClick={() => setMenuOpen(false)}
          >
            <Heart size={15} strokeWidth={2} aria-hidden="true" />
            <span>我的收藏</span>
            {savedSchoolIds.size > 0 ? (
              <span className="header-member-badge">{savedSchoolIds.size}</span>
            ) : null}
          </Link>
          <hr className="header-member-sep" />
          <button
            type="button"
            role="menuitem"
            className="header-member-item header-member-item--danger"
            onClick={() => {
              setMenuOpen(false);
              void signOut();
            }}
          >
            <LogOut size={15} strokeWidth={2} aria-hidden="true" />
            <span>登出帳號</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
