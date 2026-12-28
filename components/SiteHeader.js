"use client";

import { useState } from "react";
import { withBase } from "../lib/base-path.js";

const LINKS = [
  ["/", "Home"],
  ["/how-it-works", "How it works"],
  ["/pricing", "Pricing"],
  ["/faq", "FAQ"],
  ["/support", "Support"],
];

export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="site-header">
      <div className="wrap">
        <a className="brand" href={withBase("/")}>
          <img src={withBase("/icon.svg")} alt="" width="28" height="28" />
          SafeCircl
        </a>
        <button className="nav-toggle" type="button" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen(!open)}>
          Menu
        </button>
        <nav id="site-nav" className={`site-nav${open ? " open" : ""}`} aria-label="Primary">
          {LINKS.map(([href, label]) => (
            <a key={href} href={withBase(href)}>{label}</a>
          ))}
          <div className="nav-cta">
            <a className="btn btn-ghost" href={withBase("/app")}>Log in</a>
            <a className="btn btn-primary" href={withBase("/app?start=signup")}>Get started</a>
          </div>
        </nav>
      </div>
    </header>
  );
}
