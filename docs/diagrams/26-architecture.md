# Application architecture

Nuxt/Vue modular monolith on Cloudflare Workers; proposed component boundaries. No separate report export engine.

```mermaid
flowchart TD
 PUB[Public visitor] --> DNS[Cloudflare DNS CDN and HTTPS]
 INT[Internal user] --> DNS
 DNS --> W[Nuxt and Nitro on Cloudflare Workers]
 W --> UI[Public and protected dashboard layouts]
 W --> API[REST endpoints with validation and authorization]
 API --> S[Domain services and shared business calculations]
 S --> REP[Drizzle repositories]
 REP --> D1[(Cloudflare D1)]
 S --> FILE[Authorized file service]
 FILE --> R2[(Public and private R2 buckets)]
 S --> PDF[Six transactional PDF templates]
 S --> MAIL[Brevo transactional emails]
 W --> TURN[Turnstile validation]
 CRON[Scheduled tasks] --> S
 BACK[Separate privileged backup tooling] --> D1
 BACK --> R2
 BACK --> B[(Encrypted backup bucket)]
```
