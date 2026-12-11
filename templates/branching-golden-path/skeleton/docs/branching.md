# Branching strategy

{% if values.strategy == 'gitflow' -%}
This repository uses **GitFlow**.

| Branch       | Created from | Merges into          | Purpose                          |
|--------------|--------------|----------------------|----------------------------------|
| `main`       | –            | –                    | Production. Every commit is a release. |
| `develop`    | `main`       | –                    | Integration branch for the next release. |
| `feature/*`  | `develop`    | `develop`            | New work.                        |
| `bugfix/*`   | `develop`    | `develop`            | Non-urgent fixes.                |
| `release/*`  | `develop`    | `main` and `develop` | Stabilise a release (e.g. `release/1.4.0`). |
| `hotfix/*`   | `main`       | `main` and `develop` | Urgent production fix.           |

```
main     ──●───────────────●────────●──
            \             / \      /
release      \     ●────●   \    /
              \   /          \  /
develop  ──────●─●────●───────●●──
                  \  /
feature            ●●
```

**Merging:** merge commits are allowed so release and hotfix history is preserved.
Tag `main` after each release merge (`v1.4.0`).
{%- else -%}
This repository uses **trunk-based development (GitHub Flow)**.

- `main` is always releasable and is the only long-lived branch.
- Create a short-lived branch from `main`, open a PR early, merge within 1–2 days.
- Use feature flags for work that isn't ready to ship.
- Release by tagging `main` (`v1.4.0`).

```
main  ──●────●────●────●────●──
         \  /      \  /
          ●●        ●●   (feat/*, fix/* …  hours to days)
```

**Merging:** squash merge only; history on `main` stays linear.
{%- endif %}

## Branch names

{% if values.strategy == 'gitflow' -%}
`feature/<short-desc>`, `bugfix/<short-desc>`, `release/<semver>`, `hotfix/<short-desc>`
{%- else -%}
`<type>/<short-desc>` where type is one of
`feat`, `fix`, `chore`, `docs`, `refactor`, `test`, `perf`, `ci`, `build`.
{%- endif %}

Use lowercase, digits, `.`, `-` or `_`. Optionally prefix the ticket: `feat/ABC-123-login-page`.
Bot branches (`dependabot/*`, `renovate/*`) are always allowed.

## Pull requests

- Title follows [Conventional Commits](https://www.conventionalcommits.org): `feat(api): add pagination`.
- At least **${{ values.requiredApprovals }}** approval(s); CODEOWNERS review may be required.
- All conversations resolved and the `branch-policy` check green.
- Branch must be up to date with its target before merging. Branches are deleted after merge.

These rules are enforced by GitHub branch protection and `.github/workflows/branch-policy.yml`.
