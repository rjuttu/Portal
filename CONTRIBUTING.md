# Contributing to Portal

Start with the [architecture](docs/architecture.md), [testing guide](docs/testing.md) and [privacy model](docs/privacy.md). The [roadmap](ROADMAP.md) distinguishes product ideas from released features.

## Before submitting

1. Explain the user-visible problem and the smallest reproducible example.
2. Use synthetic inputs. Never submit a real invitation, private Board, account credential, hosting descriptor or network capture.
3. Keep browser controls usable with touch and keyboard. Check narrow and wide layouts in both appearances.
4. Run `npm ci`, `npm test` and `npm run test:browser`. Document skipped checks, relevant browser versions and any schema changes.
5. Review `git diff --check` and the staged file list. Build output and local test artifacts stay outside commits.

Use a private report for security concerns. See [SECURITY.md](SECURITY.md). Please discuss substantial changes with the maintainer first. No general license to redistribute the project is granted by public visibility.
