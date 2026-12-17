---
id: JS-A02-002
title: Infrastructure as Code files published in browsable /infrastructure directory
source: juice-shop
target: "Juice Shop v20.2.0 / GET /infrastructure and /infrastructure/terraform/*.tf"
owasp: A02
cwe: CWE-538
severity: medium
cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:N"
cvss_score: 5.3
tester: Samed
tools: Browser
date: 2026-12-03
status: confirmed
evidence:
  - evidence/juice-shop/JS-A02-002-1.png
  - evidence/juice-shop/JS-A02-002-2.png
---

## Summary
The deployment files of the application (Terraform, Dockerfile and docker-compose.yml) were shipped together with
the web application and are served by it. The folder `/infrastructure` has directory listing enabled, so anyone
can browse and download the files without logging in. They describe the production cloud setup in detail.

## Attack concept
Infrastructure as Code (IaC) files describe how servers, networks and containers are built. They belong in the
deployment repository, not in the folder the web server publishes. When a build copies them into the web root, an
attacker gets a map of the infrastructure: cloud provider and region, service names, internal ports, image
versions and firewall rules. Sometimes such files also contain hard-coded credentials.

## Steps to reproduce
1. Start Juice Shop locally (`docker compose up -d`) and open http://127.0.0.1:3000 in a browser.
2. Open http://127.0.0.1:3000/infrastructure. The server returns a directory listing with `Dockerfile`,
   `docker-compose.yml` and a `terraform` folder.
3. Open http://127.0.0.1:3000/infrastructure/terraform. It lists `main.tf`, `networking.tf`, `outputs.tf` and
   `variables.tf` (evidence 1).
4. Open one of the Terraform files. It is served as plain text without any login.
5. Back in the shop, the notification "You successfully solved a challenge: Misplaced IaC Files" appears
   (evidence 2).

Requests used:
```http
GET /infrastructure/terraform HTTP/1.1
Host: 127.0.0.1:3000

GET /infrastructure/terraform/main.tf HTTP/1.1
Host: 127.0.0.1:3000
```

## Evidence
![Directory listing of /infrastructure/terraform](../../evidence/juice-shop/JS-A02-002-1.png)

![Challenge solved notification](../../evidence/juice-shop/JS-A02-002-2.png)

## Impact
No passwords or keys were found in the files, but they disclose the target architecture, which makes later attacks
much easier to plan:

- **Cloud setup** (`main.tf`, `variables.tf`): AWS region `eu-west-1`, ECS Fargate cluster and service names, the
  ECR image repository URL including an AWS account id, and image tag `latest`.
- **Network** (`networking.tf`): VPC and subnet ranges (`10.0.0.0/16`), public subnets with public IPs, and security
  groups that allow ports 80 and 443 from `0.0.0.0/0`. The load balancer only has an HTTP listener defined.
- **Internal services** (`docker-compose.yml`): Redis on `redis:6379` and MongoDB on `mongo:27017`, both without any
  authentication configured. MongoDB uses the old image `mongo:4.4.29`.
- **Build** (`Dockerfile`): exact Node.js base image versions.

Only reading is possible and nothing is changed, so the score is `C:L/I:N/A:N` with no login needed (5.3).

## Detection
Try common deployment folder and file names (`/infrastructure`, `/deploy`, `/terraform`, `Dockerfile`,
`docker-compose.yml`, `*.tf`) during testing; content discovery tools such as ffuf or the OWASP ZAP forced browse
add-on automate this. In CI, check the build output for IaC files before release. In production, alert on
requests for these paths.

## Mitigation
Keep IaC files out of the web application's deliverable: exclude them in the build (for example `.dockerignore`
and the bundler configuration) and do not serve the folder. Turn off directory listing. Store real values such as
account ids in a secret store or CI variables instead of defaults in `variables.tf`. Separately, enable
authentication on Redis and MongoDB and update the MongoDB image.

**Root cause:** The build copies the deployment folder (`Dockerfile`, `docker-compose.yml`, `terraform/`) into the
served application, and the static file handler publishes `/infrastructure` with directory listing turned on.

**Fix:**
- Exclude IaC from the runtime image with `.dockerignore`; keep Terraform in a separate deployment repository.
- Remove the static mapping for `/infrastructure` and turn off directory listing on every public path.
- Move the AWS account id, ECR URL and similar values out of `variables.tf` defaults into CI variables or a secret
  store, and keep `*.tfvars` and state files out of version control.
- Separately, enable authentication on Redis and MongoDB, upgrade `mongo:4.4.29`, and add an HTTPS listener to the
  load balancer.

Example (illustrative, not a patch of Juice Shop's source):
```text
infrastructure/
**/*.tf
**/*.tfvars
**/*.tfstate*
docker-compose*.yml
```

**Defence in depth:**
- Fail the CI build when its output contains `*.tf`, `Dockerfile` or compose files; scan IaC with Checkov or tfsec.
- Alert on requests for `/infrastructure`, `/terraform` and `*.tf` paths.

**Verify the fix:**
1. Repeat steps 2–4: `/infrastructure`, `/infrastructure/terraform` and `/infrastructure/terraform/main.tf` all
   return 404.
2. List the files inside the built image and confirm that none of the IaC files are present.

## References
- OWASP Top 10:2025 – A02 Security Misconfiguration
- CWE-538: Insertion of Sensitive Information into Externally-Accessible File or Directory
- CWE-548: Exposure of Information Through Directory Listing
- OWASP WSTG – WSTG-CONF-04 Review Old Backup and Unreferenced Files for Sensitive Information
- OWASP Infrastructure as Code Security Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Infrastructure_as_Code_Security_Cheat_Sheet.html
- OWASP Secrets Management Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html
- OWASP ASVS 5.0 – V13 Configuration
