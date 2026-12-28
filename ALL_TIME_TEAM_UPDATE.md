# All-Time Team manager profile update — dirtydfantasy.com

## Upload

This ZIP is a **changed-files-only update** based on the current main branch of https://github.com/dunnigann/dirtyds-site. It is not a new standalone website.

1. Extract the ZIP into your existing local repository, keeping its folder structure and replacing matching files.
2. Commit and push the changes to main. GitHub Desktop or git is recommended because this package contains many small player images. If using GitHub's browser uploader, upload in batches and preserve the exact nested paths.
3. Wait for the existing Cloudflare deployment to finish. No credentials, secrets, or bindings need changes.
4. Refresh dirtydfantasy.com, navigate to Managers, and open a manager's profile.

## Changes

- All-Time Team is the first manager-profile tab; existing tabs remain available.
- 13 managers (including historical managers) have 130 populated lineup slots in the repository snapshot.
- Points are calculated from weekly verified starts for each manager, not total NFL scoring, bench production, or points scored for another manager. Playoffs count. FLEX is RB/WR/TE. Dirty D alone has SUPERFLEX (QB/RB/WR/TE).
- Unique eligible assignment maximizes the sum; players cannot occupy two slots. A season selector also calculates a hypothetical lineup for a single season.
- Live verified league data replaces the saved snapshot when available. The saved archive through 2026 Week 15 is the fallback.
- The manager header uses a trio of prominent available action cutouts. The full roster shows points, starts and PPG. Cards link to the existing player profile.
- A shared library contains 44 cutout action photographs, portraits for all 127 distinct non-defense all-time selections across both leagues, and relevant NFL logos. Photos use transparent WebP files, with coverage for the saved all-time lineups. Future or season-specific selections can use the existing portrait and logo fallbacks.
- Original photo URLs are recorded in `dirtyds-github/public/assets/images/all-time/SOURCES.json`. The photos and marks are third-party assets; rights to republish them have not been independently cleared. Review applicable permissions before public deployment.

## Validation

The archived league engine reconciled every season; the all-time lineup test passed for every manager and checks starter totals, eligible slots, uniqueness, and image availability. Local Chromium checks opened every manager profile, verified that all-time images loaded, and tested the roster tab and player-card link on a sample profile in each league. Desktop and mobile samples were visually reviewed. The live production deployment was not changed or tested.
