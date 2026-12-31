# Changelog

Notable changes to this project. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- Case study: **Rate Limiter** — requirements, capacity estimation, the five algorithms, Redis Lua atomicity, fail open vs fail closed, hot keys and monitoring on one revision page.
- Topic: **Case studies**, starting with **URL Shortener** — requirements, capacity estimation, API, short-code generation, caching, scaling and failure handling on one revision page. New "Case studies" card in Browse.

- **Ask AI** mode: ask your own system design question. Answers are marked **From Concept Map**, **Concept Map + AI** or **AI-generated**, link to the concepts they used, and come in Quick, Normal or Deep. Chats are saved in the browser. A Cloudflare Worker (`worker/`) holds the AI keys and tries free Groq models first, then Google Gemini.
- `npm run check-ai`: tests the Ask AI logic without keys or network; it also runs in CI and before each deploy.
- Topic: **Performance vs scalability**, with 5 concepts: Performance, Proportional Scaling, Algorithms That Don't Scale, Mixed (Heterogeneous) Servers and Design for Scale from the Start. Also a "Don't confuse" pair: Performance vs Scalability.

### Changed

- Scalability now lists Performance under "Know these first".
- Learning path: among concepts that are ready, bigger-picture concepts now come before details.

### Fixed

- The site was blank on GitHub Pages. The build now uses relative paths, and a workflow publishes the built site on every push to `main`.

## [0.1.0] - 2026-10-16

### Added

- First topic: **Scalability**, with 33 concepts. Each one has a plain-language explanation, a real-world example, good and watch-out points, a "Remember" line and "Learn more" links.
- Three modes:
  - **Learn**: a step-by-step path ordered by prerequisites, with progress tracking.
  - **Browse**: concepts grouped by concern, with back and previous / next navigation.
  - **Explore**: an animated local map of each concept's prerequisites, what it leads to, related concepts and "Don't confuse with" pairs.
- Search across all modes, light and dark themes, and phone layouts.
- `npm run check-data` to validate concept data, and a CI check on pull requests.
- Contributor docs: README, CONTRIBUTING (concept format and writing style guide), Code of Conduct, Security policy, issue and pull request templates.
- Licences: MIT for code, CC BY-SA 4.0 for learning content.
