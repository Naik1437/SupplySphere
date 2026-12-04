# Zero-cost hosting: decision and runbook

Nothing in this document has been run on a host. It records what was checked, what was not, and the exact steps that need the account owner. No deployment is claimed.

## What the stack needs

Measured on the local stack at idle: eight containers using about 440 MiB of memory in total (API 133, worker 95, web 51, PostgreSQL 50, planning 38, analytics 39, gateway 24, Redis 6). Images total about 2 GB. The release script builds the images on the host, so the host also needs headroom for a Next.js build (budget 1.5 GB). The stack needs a public IP with ports 80 and 443, a DNS name, Docker with the Compose plugin, and a persistent disk. Staging and production both publish ports 80 and 443, so **they need separate hosts**, as `compose.staging.yaml` already says.

## Choice: Oracle Cloud Always Free, Ampere A1 virtual machines

Checked against Oracle's own documentation ([Always Free resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm), [Free Tier](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier.htm)):

- Always Free tenancies get 1,500 OCPU-hours and 9,000 GB-hours a month on `VM.Standard.A1.Flex`, "equivalent to 2 OCPUs and 12 GB of memory", usable as several VMs; 200 GB of combined boot and block storage; 10 TB a month of outbound data.
- After the 30-day trial the account stays active and Always Free resources keep running. More than 2 OCPUs or 12 GB of A1 in total is disabled and then deleted after 30 days unless the account is upgraded to paid.
- "Most users need a mobile phone number and a credit card to create an account. Your credit card will not be charged unless you upgrade your account." **This is a payment-method requirement, so it is the account owner's decision.** The page does not say how the card is verified.
- Pick the home region carefully: Always Free compute and block volumes exist only in the home region. "Out of host capacity" errors are a temporary lack of free A1 shapes in that region.
- **Idle reclamation risk:** "Idle Always Free compute instances may be reclaimed by Oracle." Oracle treats a VM as idle when, over 7 days, CPU at the 95th percentile, network use and (on A1) memory use are all under 20%. This stack idles at roughly 440 MiB, so a VM with 12 GB would qualify. Size each VM tightly instead: **1 OCPU and 3 GB per environment** puts steady memory use near 27% (about 0.8 GB with the operating system). That is a hypothesis to confirm in the OCI metrics after a week, not a guarantee. If a VM is reclaimed, the release script and the off-box backup rebuild it.
- Both environments together (2 VMs of 1 OCPU and 3 GB) fit inside the free totals.

The A1 shape is ARM64; see "Architecture check" below.

### Architecture check

The API, planning (shared by analytics) and web images were built for `linux/arm64` under emulation on an x86-64 machine, and each ran: Node and the Prisma client with the arm64 query engine, the pinned Python packages, and the Next.js server answering HTTP 200. The manifests of the five base images list `linux/arm64`. Evidence: [`evidence/arm64-build.txt`](../evidence/arm64-build.txt). This was emulated, with no database attached and without running the whole stack as ARM64, so native behaviour on the host is still unproven.

### Alternatives checked and rejected

From third-party comparison pages (2026), not confirmed on each provider's pricing page, so treat them as leads rather than facts: Render's free tier offers one web service that sleeps when idle and a free Postgres that expires after 30 days, with no free background worker; Railway offers a one-time trial credit rather than a standing free plan; Fly.io offers no free tier to new accounts; Koyeb's free instance is 512 MB, 0.1 vCPU and needs a card. None can hold eight services with a persistent database and a worker. Google Cloud's `e2-micro` has 1 GB of RAM and was not researched further: it is below the build headroom above and also needs a card.

### DNS and HTTPS

A real name is required for publicly trusted HTTPS. Caddy obtains and renews Let's Encrypt certificates by itself when the site address is a public name that points at the host and port 80 is reachable (`ops/Caddyfile.production`). A free dynamic DNS name such as one from DuckDNS is the zero-cost option; secondary sources describe it as free, but its terms were not checked on its own site, so confirm them when registering. Use a different name for staging and production. Do not use the bare IP address: the bootstrap script rejects it.

## Steps that need the account owner

1. **Create the Oracle account** (phone number and card verification; choose the home region; stay on the free allowance, do not upgrade). Create two `VM.Standard.A1.Flex` instances, Ubuntu 24.04 (or 22.04), 1 OCPU and 3 GB each, one called staging and one production. In each VM's virtual cloud network, add ingress rules for TCP 22, 80 and 443.
2. **Create the free DNS names**, point each at its VM's public IP.
3. **Make a deploy key pair** on your own machine: `ssh-keygen -t ed25519 -f supplysphere-deploy -N ""`. Keep the private key out of the repository.
4. **Bootstrap each host** as root over SSH. Copy the repository's `ops/` directory there (`git archive` of a release works), then:
   `bash ops/bootstrap-host.sh staging staging-name.example "$(cat supplysphere-deploy.pub)"`
   and the same with `production` on the other host. The script installs Docker, creates the restricted `deploy` user, generates the secret file on the host without showing it, and opens the firewall.
5. **Pin the host key** from your own machine: `ssh-keyscan -t ed25519 <host name>`; compare its fingerprint with the one the bootstrap printed.
6. **Create the GitHub Environments** `staging` and `production` in the repository settings. Require an independent reviewer on `production` (needs the second GitHub account). In each Environment add the secrets `DEPLOY_KEY` (the private key), `DEPLOY_KNOWN_HOSTS` (the keyscan line) and `DEPLOY_TARGET` (`deploy@<host name>`), and the variable `DEPLOY_HEALTH_URL` (`https://<host name>`).
7. **Set the repository variable** `UPTIME_URLS` to both origins, space separated, to turn on the free uptime check.
8. **Release:** run the "Promote an approved release" workflow with tag `v1.0.0`. It verifies that the tag's commit passed `verify.yml`, deploys to staging, and then to production after the approval.
9. **Off-box backup:** on each host install `rclone`, configure a remote you are entitled to use for free (Oracle Object Storage has a free allowance; confirm it), write `/opt/supplysphere/<env>.backup` with `BACKUP_PASSPHRASE` and `RCLONE_REMOTE` at mode 600, and schedule `/opt/supplysphere/bin/backup-offbox <env>` daily with cron. Keep the passphrase somewhere other than the host. Never put a database dump in the repository.
10. **Restore drill on the host** using `ops/backup-restore.sh` as the model (it ran locally with 87 lots and zero ledger mismatches), then record the output in `evidence/`.

Hosted rows (A14.001-010, A14.015, A14.016, A11.005) can only be marked verified when steps 1 to 8 have produced a live HTTPS URL that passes `/api/v1/ready`, and steps 9 and 10 have produced a restore from the off-box copy. The matrices change only after that evidence exists.

## What is prepared in the repository

| File | Purpose |
|---|---|
| `ops/bootstrap-host.sh` | One-time host preparation; validates arguments before changing anything |
| `ops/deploy-ssh.sh` | Forced SSH command: the deploy key can run only the release command with a full commit hash and a known environment |
| `ops/deploy-host.sh`, `ops/deploy-ci.sh`, `.github/workflows/release.yml` | Existing release path: backup, migrate, start, health check |
| `ops/backup-offbox.sh` | Encrypted dump uploaded to a remote the owner configures |
| `.github/workflows/uptime.yml` | Free uptime probe from GitHub runners; passes without monitoring anything until `UPTIME_URLS` is set |

All of the new scripts parse, pass shellcheck and are covered by unit tests that run on Linux (`test/unit/ops.test.ts`). None has run on a real host.
