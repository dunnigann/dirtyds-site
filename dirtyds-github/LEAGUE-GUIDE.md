# League history and season setup

## Where to look

- History → Superlatives: select a year, period and scoring basis. Open a card to see all leaders. Expand a row for individual weeks and contributions. “How records work” is the scoring glossary. “Data checks” lists season coverage and discrepancies.
- History → Time Machine: choose a season and completed week. Select a manager for their lineup and bench. Matchups shows both sides. Transactions shows that football week. Power Rankings shows saved analyst and Jack editions where available. Weekly Recap links to this view.
- History → Trade Trees: filter by year, manager or player. Open a deal, expand the starts and season history, and follow earlier or later deals. Transactions also links here.

## Rules

- A game is a final pairing, never a bye. An idle roster, when available, is for viewing only. Playoff filters include recorded postseason matchups, including consolation. Standings stop at the regular-season boundary.
- Time Machine uses results through the selected week. Its odds are reconstructed estimates, not historical copies of the live forecast. With a complete remaining schedule, it runs 1,000 simulations using team averages shrunk toward the league average by four games and the league's observed score variance. It sorts by winning record then PF. No future scores, current roster strength, or hypothetical outcomes are presented as historical facts. Team labels are from the archived week when available, otherwise the season team name. Rankings are editions for that week, not a claim that an edition existed on game night.
- Spectator Sport is the positive gain from the highest-scoring legal lineup over actual starters. Fill as many eligible slots as possible, then maximize points, including negative scores. No IR, taxi or unknown players. COTY averages weekly efficiency. God's Favorite measures opponents' available gains.
- Our Guys and Moneyball partition starter points by whether that manager drafted the player. Draft credit is separate from the credited manager of each start. Transaction dates are grouped by football week ending Monday in Chicago time, which may differ from the provider's transaction leg. Trade returns are limited to the season. After a drop or move, later starts do not go to the former stint. Later packages count the whole bundle once, not an estimated value of any single outgoing player.
- Money and transaction awards are full-season records. Dirty D used two QBs in 2018, Superflex from 2019, FAAB from 2020, and 13 regular games through 2020. Dirty D's archive groups trades between the same managers on the same day; individual timestamps were not available. 2026 Weeks 1–3 use the commissioner's bench confirmation. Its player auction lists count only original-manager starter points on paid non-keeper picks and exclude kickers and defenses. Its matchup extremes in Detailed Statistics are regular-season only. ZYNFL includes postseason there.
- The new screens fall back to validated saved games if a live update is incomplete. A one-hundredth provider rounding difference is reported; larger PF/PA or record mismatches prevent replacement. Nick's 2026 Dirty D regular-season PA sums to 1,597.00 from game scores; the Sleeper aggregate is 1,596.99. Neither source was altered. The packaged results include finalized matchups through Week 15 of 2026. Later successful transactions may already be included.
- The sites still use the original provider-specific live pages, published commentary, helmets, rivalry data, awards artwork and season archives. No simulator or new service is needed.

## Maintenance

Run from the folder containing this guide, using Node 24. These commands require no credentials.

    node scripts/league.cjs check
    node scripts/league.cjs sync /path/to/other/league-folder

The first checks all normalized snapshots, score reconciliation, lineup legality, roster ownership, draft splits, playoff cutoffs, historical forecasts and leaderboards. It also deliberately tries bad scores, duplicate games and truncated data. The second compares the five shared files. Ship the same versions of engine.js, records.js, bridge.js, history-lab.js and history-lab.css in both repositories. Keep rulebook.js, artwork, navigation adapters and data separate. Each website is independently deployable.

### Preparing 2027

1. Preserve the verified final 2026 season before changing the current year. Keep history snapshots, provider archives, published rankings, keeper lists and final placements. The Week 15 snapshot in this release is not a season-end archive.
2. Generate a new config outside public:

       node scripts/league.cjs next > next-season.json

   Set the actual provider league key, first Monday of Week 1 (YYYY-MM-DD) and provider-ID-to-manager mapping. Confirm slots, playoff field and start, FAAB, draft type and weekly record rules. Do not copy login tokens or private user metadata into public files.
3. Prepare the normalized year JSON from the new provider's data, using LeagueEngine.yahoo(season) or LeagueEngine.sleeper(data, keepers) with the candidate rule loaded. Use the current public/data/league JSON as a schema example. A preseason import can use year, teams (manager to team name), and empty draft, games, moves and schedule arrays. Final scores are integer hundredths. Do not invent a schedule or management history.
4. Stage it outside public; this refuses an existing target and does not change the live season:

       node scripts/league.cjs stage next-season.json normalized.json staging-2027

5. Review the staged rulebook and snapshot, then integrate them into a test branch under public/assets/js and public/data/league. Update provider-specific seed feeds, year-bound routes, editorial files, archive loaders, branding and Worker season assets before activation. A new league needs its own provider setup, scoring rules, manager identities, navigation and artwork. This is a staged rollover, not an automatic site generator.
6. Run the checks, compile Dirty D with node scripts/build_assets.cjs, and run the existing site tests. Verify the final archived year remains available, a new preseason has no invented records, and live matchups, deadlines, logos and navigation agree with the league. Promote after review.

