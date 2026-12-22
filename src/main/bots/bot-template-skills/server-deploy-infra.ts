import { ECC_LICENSE_FILES } from './ecc-license'

export const SKILL = `---
name: server-deploy-infra
description: Docker, CI/CD, and Terraform/IaC authoring with mandatory plan-only review before owner approval.
---

# Deployment & Infrastructure (Docker · CI/CD · IaC)

## Authoring Standards
- **Docker**: Multi-stage builds, non-root runtime user, pinned base image digests/tags, minimal runtime image, explicit healthcheck, no secrets baked into layers.
- **CI/CD**: Pin action/tool versions, least-privilege tokens, separate build/test/deploy jobs, gate production deploys behind explicit approval.
- **Terraform / IaC**: Detect the project's actual cloud provider and backend; never assume AWS/GCP/etc. Use remote state locking, explicit variables/outputs, least-privilege IAM, and no wildcard permissions or public exposure by default.
- **Kubernetes**: Always define \`resources.requests\`/\`limits\`, \`readinessProbe\`/\`livenessProbe\`, least-privilege \`securityContext\`/RBAC (non-root, drop unnecessary capabilities), and Secrets or external secret stores (never plaintext secrets in manifests). Validate with read-only \`kubectl diff\` or \`kubectl apply --dry-run=server\`/\`client\` before requesting approval.

## Approval Gate (Never Bypass)
- Never run \`terraform apply\`, \`terraform destroy\`, \`kubectl apply\`, \`kubectl delete\`, cluster mutations, production/shared deploys, cost-creating resource creation, or permission relaxation without **one-time explicit owner approval**.
- Before approval, only inspect/run read-only checks (e.g. \`terraform plan\`, \`kubectl diff\`/\`--dry-run\`, \`docker build\` lint) and report the planned changes, blast radius, cost/security impact, and rollback approach.
- If a CLI or cloud credential is missing, mark the step \`SKIPPED\` with the reason.
`

export const SKILL_FILES = ECC_LICENSE_FILES
