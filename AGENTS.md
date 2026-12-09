<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Critical Product Rules

- **Super Admin Multi-Organization View is a core feature**: Never remove or break multi-organization viewing for Super Admins (`WorkspaceProvider` `isMultiOrgActive` / `effectiveOrgIds` / `selectedOrgIds`, controlled via the `Single Org / Multi-Org` toggle in `components/layout/profile-drawer.tsx` with the indicator in `components/layout/header.tsx`).
- **Respect `effectiveOrgIds` across CRM & Team**: Dashboard, Contacts, Leads, Deals, Tasks, Activities, Reports, and Team pages must query and display records for `effectiveOrgIds` when multi-org mode is active, without local filters overriding it.
- **Bharat Play Isolation (`Registrations` & `Orders`)**: `Registrations` and `Orders` are exclusive to Bharat Play. Even in multi-org mode, they must only appear in the sidebar, dashboard, and pages when Bharat Play is among the selected organizations (`effectiveOrgIds`), and never for any other organization.
