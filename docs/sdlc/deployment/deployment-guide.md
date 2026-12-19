# Deployment Guide

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start how-it-deploys -->
Pushes to `main` run `.github/workflows/deploy.yml`, which builds the API image (if there is a backend) and deploys the SPA to AWS Amplify. Commits touching only `docs/sdlc/**` don't deploy. Deployments can also be started from the platform's Deployment tab.
<!-- sdlc:auto:end how-it-deploys -->

<!-- sdlc:auto:start environments -->
| Name | Service | Runtime | Scaling | Environment |
|---|---|---|---|---|
| Web SPA Host | Static site hosting (S3 + CloudFront) for the React bundle | Static assets (Vite build) | CDN edge, no app scaling | dev |
| API Service | FastAPI on AWS (ECS Fargate or single EC2) behind an ALB | Python 3.12 / Uvicorn | 1-2 small instances, manual | dev |
| Worker Service | RQ worker process on AWS (same container image, different entrypoint) | Python 3.12 | 1 instance | dev |
| PostgreSQL | Amazon RDS for PostgreSQL 16 | PostgreSQL 16 | single small instance | dev |
| Redis | Redis 7 (redis:7-alpine container, or ElastiCache for dev) | redis:7-alpine | single node | dev |
| S3 Bucket | Amazon S3 for originals, avatars and thumbnails | S3 | managed | dev |
| SendGrid | SendGrid transactional email API | SaaS | managed | dev |
<!-- sdlc:auto:end environments -->

<!-- sdlc:auto:start live -->
**Frontend URL:** https://p0da0b516f875.d3j61xaup4zgrx.amplifyapp.com

**Backend URL:** https://44-240-62-19.sslip.io/apps/0da0b516f875/

**Database:** PostgreSQL · app

**Version:** b771e1e8e04d

**Commit:** `b771e1e`

**Finished:** 2026-12-19
<!-- sdlc:auto:end live -->

<!-- sdlc:auto:start topology -->
```mermaid
graph LR
  n_Web_SPA_Host["Web SPA Host<br/>Static site hosting (S3 + CloudFront) for the React bundle"]
  n_API_Service["API Service<br/>FastAPI on AWS (ECS Fargate or single EC2) behind an ALB"]
  n_Worker_Service["Worker Service<br/>RQ worker process on AWS (same container image, different entrypoint)"]
  n_PostgreSQL["PostgreSQL<br/>Amazon RDS for PostgreSQL 16"]
  n_Redis["Redis<br/>Redis 7 (redis:7-alpine container, or ElastiCache for dev)"]
  n_S3_Bucket["S3 Bucket<br/>Amazon S3 for originals, avatars and thumbnails"]
  n_SendGrid["SendGrid<br/>SendGrid transactional email API"]
  n_Web_SPA_Host -->|"HTTPS"| n_API_Service
  n_API_Service -->|"TCP/TLS 5432"| n_PostgreSQL
  n_API_Service -->|"TCP 6379"| n_Redis
  n_API_Service -->|"HTTPS"| n_S3_Bucket
  n_API_Service -->|"HTTPS"| n_SendGrid
  n_Worker_Service -->|"TCP 6379"| n_Redis
  n_Worker_Service -->|"TCP/TLS 5432"| n_PostgreSQL
  n_Worker_Service -->|"HTTPS"| n_S3_Bucket
  n_Web_SPA_Host -->|"HTTPS"| n_S3_Bucket
```
<!-- sdlc:auto:end topology -->
