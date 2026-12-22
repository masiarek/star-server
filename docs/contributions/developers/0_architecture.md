---
layout: default
title: How BetterVoting works
nav_order: 0
parent: 💻 Developers
grand_parent: Contribution Guide
---

# How BetterVoting works

**What happens after a voter clicks Submit?** BetterVoting saves the ballot. Later, when someone opens Results, the server reads the current ballots and counts each race. The Sandbox takes a shorter path. It sends practice scores straight to the same counting code.

This guide follows those paths through [BetterVoting on GitHub](https://github.com/Equal-Vote/bettervoting/). To see the counting logic first, [try the six-ballot example](#why-angel-finishes-second).

## Where the code lives

Start in the browser, then follow a request across the solid arrows. The dotted lines show imports. The tabulators are the functions that count votes.

```mermaid
flowchart TD
    accTitle: BetterVoting packages and services
    accDescr: React sends requests to Express. Both import shared types. The server connects to storage and the counting functions.
    F["React pages"] -->|HTTP| B["Express API"]
    F -.-> S["Shared types<br/>and validation"]
    B -.-> S
    B --> D[("PostgreSQL")]
    B --> T["Tabulators"]
```

The three TypeScript packages under `packages/` are [npm workspaces](https://github.com/Equal-Vote/bettervoting/blob/main/package.json).

| Package | Responsibility | Where to start |
| --- | --- | --- |
| `frontend` | React displays the ballot, management screens and results. | [App.tsx](https://github.com/Equal-Vote/bettervoting/blob/main/packages/frontend/src/App.tsx) selects the page. [Election.tsx](https://github.com/Equal-Vote/bettervoting/blob/main/packages/frontend/src/components/Election/Election.tsx) handles routes inside one election. [useAPI.ts](https://github.com/Equal-Vote/bettervoting/blob/main/packages/frontend/src/hooks/useAPI.ts) pairs each request with its URL and response type. |
| `backend` | Express handles requests, applies election rules and calls the database or the counting code. | [index.ts](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/index.ts) starts the server. [app.ts](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/app.ts) mounts the [routers](https://github.com/Equal-Vote/bettervoting/tree/main/packages/backend/src/Routes) under `/API` and exposes the API explorer at `/API/Docs`. |
| `shared` | Both sides import the same TypeScript types and validation helpers. | Compare the [ballot input](https://github.com/Equal-Vote/bettervoting/blob/main/packages/shared/src/domain_model/Ballot.ts) with the [result types](https://github.com/Equal-Vote/bettervoting/blob/main/packages/shared/src/domain_model/ITabulators.ts). A type describes the expected shape. Code such as `ballotValidation` checks actual submissions. |

An [election](https://github.com/Equal-Vote/bettervoting/blob/main/packages/shared/src/domain_model/Election.ts) contains one or more [races](https://github.com/Equal-Vote/bettervoting/blob/main/packages/shared/src/domain_model/Race.ts). A race is one question, with its own candidates, voting method and number of seats. A ballot can cover several races. Each [vote](https://github.com/Equal-Vote/bettervoting/blob/main/packages/shared/src/domain_model/Vote.ts) identifies its race by `race_id` and carries [scores](https://github.com/Equal-Vote/bettervoting/blob/main/packages/shared/src/domain_model/Score.ts) identified by `candidate_id`. Follow those IDs when the display order changes.

## Follow an election

### Set up the election

The [creation wizard](https://github.com/Equal-Vote/bettervoting/blob/main/packages/frontend/src/components/ElectionForm/Wizard/Wizard.tsx) calls `usePostElection`. Follow `POST /API/Elections` through the [election router](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/Routes/elections.routes.ts) to [createElectionController](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/Controllers/Election/createElectionController.ts).

For a typical managed election, the [states](../../help/election_states.md) progress from **draft** to **finalized**, then **open** and **closed**. [Finalizing](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/Controllers/Election/finalizeElectionController.ts) clears draft test ballots. When a request loads the election, [updateElectionStateIfNeeded](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/Controllers/Election/elections.controllers.ts) checks the scheduled start and end times. A manager can also [archive an election](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/Controllers/Election/archiveElectionController.ts). [Making results public](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/Controllers/Election/setPublicResultsController.ts) is a separate decision from closing voting.

### Submit a ballot

The API saves the ballot before it queues work for the receipt handler. The arrows show the successful path for an open election.

```mermaid
sequenceDiagram
    accTitle: A browser submits a ballot
    accDescr: The API checks a ballot, commits it to PostgreSQL, queues an event and responds to the browser.
    participant V as VotePage
    participant A as Express
    participant D as PostgreSQL
    V->>A: Submit ballot
    A->>A: Check voter and ballot
    A->>D: Save ballot and roll
    D-->>A: Commit
    A->>D: Queue castVoteEvent
    A-->>V: Confirm submission
```

1. [VotePage](https://github.com/Equal-Vote/bettervoting/blob/main/packages/frontend/src/components/Election/Voting/VotePage.tsx) calls `usePostBallot`. The [ballot router](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/Routes/ballot.routes.ts) maps `POST /API/Election/:id/vote` to [castVoteController](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/Controllers/Ballot/castVoteController.ts). The router's `param('id')` handlers load the election and establish roles before the controller runs.
2. For an open election with ordinary browser voting, `makeBallotEvent` checks [voter eligibility](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/Controllers/Roll/voterRollUtils.ts) and validates the ballot. [Keycloak](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/Services/Account/AccountService.ts) handles account sign-in. The election's [voter authentication mode](6_voter_authentication_modes.md) determines what a voter must supply. The [Voter Roll](https://github.com/Equal-Vote/bettervoting/blob/main/GLOSSARY.md) is the election's voter list.
3. [CastVoteStore.submitBallotEvent](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/Models/CastVoteStore.ts) writes the ballot and any associated roll change in one PostgreSQL transaction. They succeed or fail together. For a ballot edit, the new version becomes current (`head = true`). The previous version stays out of the count.
4. After that write, the controller queues `castVoteEvent`. Its [registered handler](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/Routes/registerEvents.ts) can send an email receipt. When diagnosing a missing receipt, check the saved ballot and email delivery separately.

[ServiceLocator](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/ServiceLocator.ts) supplies the stores, the Kysely database client and the pg-boss job queue. Database queries live in [Models](https://github.com/Equal-Vote/bettervoting/tree/main/packages/backend/src/Models). Schema changes live in [Migrations](https://github.com/Equal-Vote/bettervoting/tree/main/packages/backend/src/Migrations).

### Open Results

[ViewElectionResults](https://github.com/Equal-Vote/bettervoting/blob/main/packages/frontend/src/components/Election/Results/ViewElectionResults.tsx) calls `useGetResults`. Follow `GET /API/ElectionResult/:id` into [getElectionResults](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/Controllers/Election/getElectionResultsController.ts).

Saved elections and practice elections reach the same counting functions with different inputs.

```mermaid
flowchart TD
    accTitle: Two ways to reach a tabulator
    accDescr: Results read ballots from storage. The Sandbox receives practice scores. Both call the voting method and return results to React.
    R["Open Results"] -->|Check access| D[("Current ballots")]
    S["Sandbox"] --> C["Read practice<br/>scores"]
    D --> P["Group votes<br/>by race"]
    P --> T["Run the voting method"]
    C --> T
    T --> U["Show results in React"]
```

1. **Check access.** The controller considers `public_results`, election state and the viewer's permissions.
2. **Prepare each race.** [streamVotesByElectionID](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/Models/Ballots.ts) reads current ballots. [projectBallots](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/Tabulators/BallotProjection.ts) matches votes to races, handles write-ins and stores marks compactly. The controller expands one race at a time into a cast vote record (`cvr`), the list of marks to count.
3. **Count.** The [VotingMethods registry](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/Tabulators/VotingMethodSelecter.ts) selects it using `race.voting_method`. Single-winner STAR and Bloc STAR both use [Star](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/Tabulators/Star.ts). Bloc STAR repeats the count for each seat, removing each winner from contention. Proportional STAR (`STAR_PR`) uses [AllocatedScore](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/Tabulators/AllocatedScore.ts).
4. **Display.** The server returns `{ election, results }`. Match `results[i]` to `election.races[i]`. In the [React results view](https://github.com/Equal-Vote/bettervoting/blob/main/packages/frontend/src/components/Election/Results/Results.tsx), look for `elected` for the winners, `roundResults` for each seat's runoff and `summaryData` for counts and candidate statistics.

Some charts need individual scores. For example, the [Equal Support widget](https://github.com/Equal-Vote/bettervoting/blob/main/packages/frontend/src/components/Election/Results/STAR/STAREqualPreferencesWidget.tsx) gets each finalist pair from `roundResults` and the score rows from a [separate anonymized ballot request](https://github.com/Equal-Vote/bettervoting/blob/main/packages/frontend/src/components/AnonymizedBallotsContextProvider.tsx). If the winner is correct but a chart looks wrong, check both inputs and which ballots each includes.

### Try the Sandbox

[Sandbox.tsx](https://github.com/Equal-Vote/bettervoting/blob/main/packages/frontend/src/components/Sandbox.tsx) parses practice ballots in candidate order. Although the hook is named `useGetSandboxResults`, it sends `POST /API/Sandbox`. [getSandboxResults](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/Controllers/Election/sandboxController.ts) maps the columns to candidates and calls the same registry without saving an election. It returns one result object. A saved election returns an array.

In STAR, a final draw can produce a different outcome on the two paths. The Sandbox uses candidate input order, while a saved election prepares a [repeatable shuffled order](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/Tabulators/shuffleCandidatesForRandomTiebreak.ts).

## Why Angel finishes second

In [STAR Voting](../../help/counting_and_results.md) (Score Then Automatic Runoff), voters give candidates zero to five stars. Adding the scores determines the two finalists. Each ballot then counts for the finalist it scored higher. A ballot giving both finalists the same score counts as **equal support** and gives neither a runoff vote.

Try [the regression test for issue 1776](https://github.com/Equal-Vote/bettervoting/blob/176a970b5a046022421edf63b4719520bc780839/packages/backend/src/Tabulators/Star.test.ts#L24-L42) in the [Sandbox](https://bettervoting.com/sandbox). Choose STAR, one winner and candidates `Robot,Blacksmith,Angel`. Paste these six lines into **Votes**.

```text
0,1,0
1,5,0
5,0,3
1,3,4
5,2,2
2,2,4
```

```mermaid
flowchart TD
    accTitle: Robot wins and Angel finishes second
    accDescr: Robot leads with 14 stars. Angel and Blacksmith tie at 13. Angel wins the head-to-head tiebreak 3 to 2. Robot wins the runoff 3 to 2.
    A["Robot<br/>14 stars"] -->|First finalist| R["Automatic runoff<br/>Robot 3 · Angel 2"]
    B["Angel and Blacksmith<br/>13 stars each"] --> C["Tiebreak<br/>Angel 3 · Blacksmith 2"]
    C -->|Angel advances| R
    R --> W(["Robot wins"])
```

| Comparison | Ballots preferring the first | Ballots preferring the second | Equal support |
| --- | --- | --- | --- |
| Angel vs Blacksmith | 3, 4, 6 | 1, 2 | Ballot 5 gives both two stars. |
| Robot vs Angel | 2, 3, 5 | 4, 6 | Ballot 1 gives both zero stars. |

**Equal support depends on the pair.** Ballot 5 helped Robot win the runoff even though it gave Blacksmith and Angel equal scores. Robot's share among voters with a preference is 3 out of 5, or 60%. With zero preferences that percentage would be undefined.

In [STARDetailedResults](https://github.com/Equal-Vote/bettervoting/blob/main/packages/frontend/src/components/Election/Results/STAR/STARDetailedResults.tsx), look at `roundResults[0].runner_up[0].name`. It should be `Angel`. Sorting by total stars and then five-star ratings would incorrectly place Blacksmith second. The [tiebreak rules](../../help/ties.md) explain why the head-to-head comparison comes first for this two-way tie.

After [local setup](1_local_setup.md), run the test from the repository root. Jest should run one matching test and skip the others in the file.

```bash
npm test -w @equal-vote/star-vote-backend -- --runInBand --runTestsByPath src/Tabulators/Star.test.ts -t 1776
```

[Star.test.ts](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/Tabulators/Star.test.ts) also calls `singleWinnerStar` directly with invented totals. These tests isolate a decision. Some inputs are impossible to recreate in the Sandbox. For example, three five-star ratings already contribute 15 stars, even if a test sets the total to 10.

## Your first debugging session

Try this locally after [setup](1_local_setup.md). Use a practice election with invented names and scores. Start the backend in your debugger to follow the server code.

1. Open your browser's **Network** panel, load `/sandbox` and change one score. Inspect `POST /API/Sandbox`. Match the request's `candidates` to the columns in `cvr`.
2. Put a breakpoint in `getSandboxResults`. Follow `VotingMethods[voting_method]` into `Star`, then `singleWinnerStar`. Compare the two finalists with the response's `results.roundResults[0]`.
3. Open Results for a local saved election. Inspect `GET /API/ElectionResult/:id`. Find the same field at `results[0].roundResults[0]` for the first race. The extra index is the race, and the second index is the seat.
4. If the response looks right, follow it through [RaceContextProvider](https://github.com/Equal-Vote/bettervoting/blob/main/packages/frontend/src/components/RaceContextProvider.tsx) to the widget. If it looks wrong, inspect the input marks and add a small test where the result first differs.

## Where to test a change

| Question | First place to check |
| --- | --- |
| Did a vote reach the right race? | [Projection tests](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/Tabulators/BallotProjection.test.ts) and [multi-race API tests](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/test/multiRaceResults.test.ts) |
| Why did a ballot count or get set aside? | [Star.ts](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/Tabulators/Star.ts) chooses the checks. [Util.ts](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/Tabulators/Util.ts) filters the votes and builds totals. |
| Did the UI and server work together? | [Playwright scenarios](https://github.com/Equal-Vote/bettervoting/tree/main/testing/tests) and the [testing guide](5_testing.md). Backend Jest tests [mock the service locator](https://github.com/Equal-Vote/bettervoting/blob/main/packages/backend/src/test/setupTests.ts). |
| What could change soon? | Check [open pull requests](https://github.com/Equal-Vote/bettervoting/pulls) and each proposal's base branch. Read the changed tests alongside the implementation. See [how to open a pull request](2_how_to_open_a_pull_request.md) when you're ready to contribute. |

### Working with an AI assistant

Give the assistant a concrete symptom, the revision and a small synthetic example. Keep credentials and real voter data out of prompts. For example, start with this read-only task.

> On this checkout, trace why Angel is the runner-up in test 1776. Start with the six score rows. Show the two head-to-head counts and identify the equal-support ballot in each. Follow the result into the React view. Cite the files and functions you used, distinguish observations from assumptions and list the tests you actually ran. Leave files unchanged.
