"use client";

import { useEffect, useRef, useState } from "react";
import { withBase } from "../lib/base-path.js";
import { getFocusable, trapFocusKeydown } from "../lib/menu.js";
import HamburgerIcon from "./HamburgerIcon.js";

const LINKS = [
  ["/", "Home"],
  ["/how-it-works", "How it works"],
  ["/pricing", "Pricing"],
  ["/faq", "FAQ"],
  ["/support", "Support"],
];

export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef(null);
  const navRef = useRef(null);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const nav = navRef.current;
    const previouslyFocused = document.activeElement;
    const items = getFocusable(nav);
    (items[0] || nav)?.focus?.();

    function onKey(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        return;
      }
      trapFocusKeydown(event, nav);
    }

    function onPointer(event) {
      if (!wrapRef.current?.contains(event.target)) setOpen(false);
    }

    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
      if (previouslyFocused && typeof previouslyFocused.focus === "function") {
        previouslyFocused.focus();
      } else {
        buttonRef.current?.focus();
      }
    };
  }, [open]);

  return (
    <header className="site-header">
      <div className="wrap" ref={wrapRef}>
        <a className="brand" href={withBase("/")}>
          <img src={withBase("/icon.svg")} alt="" width="28" height="28" />
          SafeCircl
        </a>
        <button
          ref={buttonRef}
          className="nav-toggle"
          type="button"
          aria-label="Menu"
          aria-expanded={open}
          aria-controls="site-nav"
          onClick={() => setOpen((value) => !value)}
        >
          <HamburgerIcon />
        </button>
        <nav id="site-nav" ref={navRef} className={`site-nav${open ? " open" : ""}`} aria-label="Primary">
          {LINKS.map(([href, label]) => (
            <a key={href} href={withBase(href)} onClick={() => setOpen(false)}>
              {label}
            </a>
          ))}
          <div className="nav-cta">
            <a className="btn btn-ghost" href={withBase("/app")} onClick={() => setOpen(false)}>
              Log in
            </a>
            <a className="btn btn-primary" href={withBase("/app?start=signup")} onClick={() => setOpen(false)}>
              Get started
            </a>
          </div>
        </nav>
      </div>
    </header>
  );
}
