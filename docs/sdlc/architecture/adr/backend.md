<!-- sdlc:auto:start adr -->
# ADR-0002: Use FastAPI 0.115 for Backend

Status: Accepted  
Date: 2026-12-18

## Context and Problem Statement

Which Backend technology does the project use? Decided in architecture v1.

## Considered Options

- FastAPI 0.115
- Django REST Framework
- Flask

## Decision Outcome

Chosen option: FastAPI 0.115, because Approved stack. Typed request/response models give a clean app-to-server contract for accounts, follows, likes, comments, feed and moderation, and it pairs naturally with the Redis-backed image-processing step.

## Consequences

Async stack and background worker add a little operational surface, but keep uploads off the request path (NFR-008).
<!-- sdlc:auto:end adr -->