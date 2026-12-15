"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, PanelLeftClose, Search } from "../icons";

export const openSearch = () => window.dispatchEvent(new Event("obe:search"));

export function Header() {
  return (
    <header>
      <Link href="/" className="logo">
        <span>
          obe<i>.</i>
        </span>
      </Link>
      <button
        className="icon"
        aria-label="Menú"
        title="Menú"
        onClick={() => document.body.classList.toggle(innerWidth <= 760 ? "mobile" : "collapsed")}
      >
        <PanelLeftClose />
      </button>
      <button className="icon hist" aria-label="Atrás" title="Atrás" onClick={() => history.back()}>
        <ChevronLeft size={15} />
      </button>
      <button className="icon hist" aria-label="Adelante" title="Adelante" onClick={() => history.forward()}>
        <ChevronRight size={15} />
      </button>
      <button className="search" onClick={openSearch}>
        <Search size={14} />
        Buscar en todo<kbd>⌘ K</kbd>
      </button>
    </header>
  );
}
