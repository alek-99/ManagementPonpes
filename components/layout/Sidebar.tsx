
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

  const isActive = (href: string) => {
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const linkClass = (href: string) =>
    `nav-link ponpes-link d-flex align-items-center ${
      isActive(href) ? "active" : ""
    }`;

  return (
    <aside
      className="app-sidebar ponpes-sidebar shadow-sm"
      data-bs-theme="light"
    >
      {/* BRAND */}
      <div className="sidebar-brand ponpes-brand">
        <Link
          href={nav.dashboard}
          className="brand-link text-decoration-none d-flex align-items-center"
        >
          <Image
            src="/logo.png"
            alt="Logo Pondok Pesantren"
            width={42}
            height={42}
            priority
            style={{ objectFit: "contain" }}
          />

          <span className="brand-text fw-bold ms-2 ponpes-brand-text">
            PONPES
          </span>
        </Link>
      </div>

      {/* SIDEBAR CONTENT */}
      <div className="sidebar-wrapper">

        {/* USER PROFILE */}
        <div className="ponpes-user-panel d-flex align-items-center">
          <div className="ponpes-user-avatar d-flex justify-content-center align-items-center">
            <i className="bi bi-person-fill fs-5" />
          </div>

          <div className="ms-2" style={{ minWidth: 0 }}>
            <span className="d-block fw-semibold ponpes-user-name text-truncate">
              {user.nama_lengkap}
            </span>

            <small className="text-uppercase ponpes-user-role">
              {user.peran}
            </small>
          </div>
        </div>

        {/* NAVIGATION */}
        <nav className="px-1 mt-2">
          <ul className="nav nav-pills sidebar-menu flex-column">

            {/* DASHBOARD */}
            <li className="nav-item">
              <Link
                href={nav.dashboard}
                className={linkClass(nav.dashboard)}
                aria-current={
                  pathname === nav.dashboard ? "page" : undefined
                }
              >
                <i className="nav-icon bi bi-speedometer2" />
                <p className="mb-0">{nav.dashboardTitle}</p>
              </Link>
            </li>

            {/* GROUP MENU */}
            {nav.groups.map((group) => (
              <React.Fragment key={group.title}>

                <li className="nav-header ponpes-nav-header">
                  {group.title}
                </li>

                {group.items.map((item) => {
                  const active = isActive(item.href);

                  return (
                    <li className="nav-item" key={item.href}>
                      <Link
                        href={item.href}
                        className={linkClass(item.href)}
                        aria-current={active ? "page" : undefined}
                      >
                        <i className={`nav-icon bi ${item.icon}`} />

                        <p className="mb-0">{item.label}</p>
                      </Link>
                    </li>
                  );
                })}

              </React.Fragment>
            ))}

          </ul>
        </nav>
      </div>
    </aside>
  );
}
