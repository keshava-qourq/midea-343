<!-- sdlc:auto:start adr -->
# ADR-0003: Use PostgreSQL 16 for Database

Status: Accepted  
Date: 2026-12-18

## Context and Problem Statement

Which Database technology does the project use? Decided in architecture v1.

## Considered Options

- PostgreSQL 16
- MySQL
- MongoDB

## Decision Outcome

Chosen option: PostgreSQL 16, because Approved stack. Models the relational graph (users, follows, likes, comments, reports) and keeps counts accurate; trigram/citext indexes cover username and name search in-database, so no separate search engine is added.

## Consequences

At larger scale feed fan-out would need caching, but the MVP target of hundreds to low thousands of users is comfortably served by indexed queries (NFR-001).
<!-- sdlc:auto:end adr -->