<!-- sdlc:auto:start adr -->
# ADR-0004: Use AWS for Cloud

Status: Accepted  
Date: 2026-12-18

## Context and Problem Statement

Which Cloud technology does the project use? Decided in architecture v1.

## Considered Options

- AWS
- Google Cloud
- Azure

## Decision Outcome

Chosen option: AWS, because Approved stack. S3 stores originals, avatars and public thumbnails; RDS hosts PostgreSQL; ECS/EC2 runs the API and worker — one account, one bill.

## Consequences

Single-cloud coupling, acceptable for a fast MVP that needs fast public image delivery.
<!-- sdlc:auto:end adr -->