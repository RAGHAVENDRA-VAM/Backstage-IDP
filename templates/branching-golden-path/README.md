# Branching Strategy Golden Path for Backstage

A Backstage Software Template that creates a GitHub repo with your branching
strategy enforced from day one.

## What a new repo gets

| Piece | Where |
|---|---|
| Choice of **trunk-based** (default) or **GitFlow** | template form |
| `main` protected: N approvals, CODEOWNERS, stale-review dismissal, conversation resolution, up-to-date branch, admins included | `publish:github` step |
| Merge settings per strategy (squash + linear history for trunk; merge commits for GitFlow), auto-delete merged branches | `publish:github` step |
| Branch-name, PR-target and Conventional-Commit PR-title check (required status `branch-policy`) | `.github/workflows/branch-policy.yml` |
| `develop` branch auto-created for GitFlow | `.github/workflows/bootstrap-gitflow.yml` |
| CODEOWNERS mapped from the Backstage owner group, PR template | `.github/` |
| TechDocs page explaining the flow | `docs/branching.md` |
| Catalog label `golden-path/branching: <strategy>` for filtering and reporting | `catalog-info.yaml` |

## Install

1. **GitHub scaffolder module** (new backend system), in `packages/backend/src/index.ts`:

   ```ts
   backend.add(import('@backstage/plugin-scaffolder-backend-module-github'));
   ```

2. **GitHub integration** in `app-config.yaml`. Use a GitHub App (or token) with
   *Administration: write*, *Contents: write*, *Workflows: write* and
   *Variables: write*; branch protection needs admin rights.

   ```yaml
   integrations:
     github:
       - host: github.com
         apps:
           - $include: github-app-credentials.yaml
   ```

3. **Register the template.** Push this folder to a repo (e.g. `platform-templates`) and add:

   ```yaml
   catalog:
     rules:
       - allow: [Component, System, API, Group, User, Template, Location]
     locations:
       - type: url
         target: https://github.com/<org>/platform-templates/blob/main/branching-golden-path/template.yaml
         rules:
           - allow: [Template]
   ```

4. Open **Create…** in Backstage and pick *Repository with Branching Strategy (Golden Path)*.

## Notes and limits

- **Protecting `develop` (GitFlow).** The scaffolder can only protect branches that
  already exist, and `develop` is created a moment later by a workflow. Protect
  `develop`, `release/*` and `hotfix/*` with an **organisation ruleset**
  targeting repos with the `branching-gitflow` topic. That also stops teams
  turning protection off later.
- **Org-wide rulesets** are the better long-term enforcement for `main` too;
  the template settings then act as a per-repo baseline.
- `copyWithoutTemplating` keeps GitHub Actions `${{ }}` syntax intact; the
  workflows read the strategy from the `BRANCHING_STRATEGY` repo variable.
- The Conventional Commits list in `branch-policy.yml` and `docs/branching.md`
  should match your org's standard. Edit both together.
