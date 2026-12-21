"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import React from "react";
import type { SessionUser } from "@/lib/auth";
import { navigation } from "@/lib/navigation";

interface SidebarProps {
  user: SessionUser;
}

export default function Sidebar({ user }: SidebarProps) {
  const pathname = usePathname();
  const nav = navigation[user.peran];

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  return (
    <aside
      className="app-sidebar bg-body-secondary"
      data-bs-theme="dark"
    >
      {/* BRAND */}
      <div className="sidebar-brand">
        <Link href={nav.dashboard} className="brand-link">
          <Image
            src="/logo.png"
            alt="Logo Pondok Pesantren"
            width={33}
            height={33}
            priority
            className="rounded brand-image rounded-full opacity-75 shadow"
            style={{ objectFit: "contain" }}
          />
          <span className="brand-text fw-light">PP ARBAIN</span>
        </Link>
      </div>

      {/* MENU */}
      <div className="sidebar-wrapper">
        <nav className="mt-2">
          <ul
            className="nav sidebar-menu flex-column"
            data-lte-toggle="treeview"
            role="menu"
            data-accordion="false"
          >
            {/* DASHBOARD */}
            <li className="nav-item">
              <Link
                href={nav.dashboard}
                className={`nav-link ${
                  pathname === nav.dashboard ? "active" : ""
                }`}
              >
                <i className="nav-icon bi bi-speedometer" />
                <p>{nav.dashboardTitle}</p>
              </Link>
            </li>

            {/* MENU BERDASARKAN ROLE */}
            {nav.groups.map((group) => (
              <React.Fragment key={group.title}>
                <li className="nav-header">{group.title}</li>

                {group.items.map((item) => (
                  <li className="nav-item" key={item.href}>
                    <Link
                      href={item.href}
                      className={`nav-link ${
                        isActive(item.href) ? "active" : ""
                      }`}
                    >
                      <i className={`nav-icon bi ${item.icon}`} />
                      <p>{item.label}</p>
                    </Link>
                  </li>
                ))}
              </React.Fragment>
            ))}
          </ul>
        </nav>
      </div>
    </aside>
  );
}