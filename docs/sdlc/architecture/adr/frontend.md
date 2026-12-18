<!-- sdlc:auto:start adr -->
# ADR-0001: Use React 19 for Frontend

Status: Accepted  
Date: 2026-12-18

## Context and Problem Statement

Which Frontend technology does the project use? Decided in architecture v1.

## Considered Options

- React 19
- Vue
- Svelte

## Decision Outcome

Chosen option: React 19, because Approved stack. Built as a Vite SPA on its own origin; drives the infinite feed, instant like/comment updates, upload-progress UI, notifications panel and admin screens, and stores the opaque session token for bearer auth.

## Consequences

A SPA needs explicit client-side auth/session handling and API URL config (VITE_API_BASE_URL) since there is no shared origin or cookie; worth it for the lively interactive UI.
<!-- sdlc:auto:end adr -->