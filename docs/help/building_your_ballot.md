---
layout: default
title: Building Your Ballot
nav_order: 2
parent: Setting Up Your Election
grand_parent: Running an Election
---

# Building Your Ballot

Everything your voters choose between is set up on the **Build Ballot** page: the races, the candidates in each one, and how each race is counted. This page covers adding races and candidates, photos and links, and what you can still change later.

If you called yours a poll, you'll see *question* instead of *race* and *choice* instead of *candidate*. Everything else is the same. See [Election or Poll?](election_or_poll.md)

{: .important }
> **The ballot can only be changed while your election is a draft.** Once you finalize, the races and candidates are locked. Build Ballot still shows them, but read-only.

## Add a race

Open **Build Ballot** and click **Add Race**. Each race needs:

| Field | What to enter |
|:---|:---|
| Title | What is being decided, 3 to 256 characters. Every race in the election needs a different title. |
| Description (optional) | Up to 1,000 characters of background, shown above the candidates on the ballot. |
| Candidates | At least two, each with a different name. |
| Voting method | How many winners, and how the votes are counted. |

One election can hold several races, and each race has its own number of winners and its own voting method. Voters see one race per page and submit the whole ballot once.

### Formatting a description

Race and election descriptions understand a little formatting:

- `**bold text**` for bold
- `[link text](https://example.com)` for a link
- a blank line to start a new paragraph

A web address pasted on its own stays plain text, so use the link form if you want voters to be able to click it.

## Add the candidates

Type a name, then press **Enter** or **Tab** to move to the next line. There is always an empty line at the end for the next candidate.

- **Reorder** by dragging the handle to the left of a name. Voters only see your order if **Randomize Candidate Order** is turned off in Settings; it's on by default. See [Ballot Options](ballot_options.md).
- **Remove** a candidate with the **✕** on the right.

To let voters add names of their own, click **+ Add Write-in** under the list. You'll need to approve those names before they count: see [Write-in candidates](ballot_options.md#write-in-candidates).

### Photos and links

Point at a candidate's name, or click into it, and two icons appear beside it:

- **Camera**: add a photo. Drag an image into the box, or click **Select File**.
- **Chain link**: add a web page, such as the candidate's own site. The name on the ballot then becomes a link that opens in a new tab.

An icon changes color once that candidate has a photo or link. To take one off, open it again and click **Remove**.

{: .note }
> **Adding many photos at once:** drop several image files onto the candidate list together. BetterVoting adds one candidate per photo and uses the file name as the candidate's name, so rename the files before you drop them.

Photos appear on the ballot, not on the results page. The drag-and-drop ballot for Ranked Choice Voting shows names only, without photos or links.

## Choose the voting method

Click **Select the voting method** and answer the questions in order:

1. **Single-Winner**, **Basic Multi-Winner**, or **Proportional Multi-Winner**. [Electing More Than One Winner](electing_more_than_one.md) explains the difference between the last two.
2. **Number of winners**, if you picked one of the multi-winner types.
3. **The method itself.** Some methods are only listed after you open **More Options**.

| | Shown first | Under More Options |
|:---|:---|:---|
| Single-Winner and Basic Multi-Winner | STAR Voting, Ranked Robin, Approval Voting | Choose One Plurality, Ranked Choice Voting |
| Proportional Multi-Winner | Proportional STAR Voting | Single Transferable Vote |

To change your mind, click the summary line (for example, *STAR Voting with 1 winner*) and answer the questions again.

## Change, copy, or delete a race

Each race on the Build Ballot page has its own row of icons:

- **Duplicate** adds a copy named *"Copy Of …"* with the same candidates and settings. It's a quick way to build several similar races, or to ask the same question with two different voting methods.
- **Edit** reopens the race. After you finalize, this becomes an eye icon that only lets you look.
- **Delete** removes the race.
- **Manage Write-Ins** appears only on races that allow write-ins, and it keeps working after you finalize.

{: .warning }
> **Changing a race clears your test ballots.** Adding, editing, duplicating, or deleting any race deletes every test ballot cast so far, in all races. Finish the ballot first, then ask people to test it.

## Check it before you finalize

Open **Preview Ballot** to see the ballot as your voters will, and cast a test vote. Check the spelling of names, that the links open the right pages, and that the number of winners is correct. None of these can be fixed after you finalize.

If you find a mistake after finalizing, go to **Admin Home** and click **Duplicate**. That gives you a new draft with the same races, which you can correct, finalize, and share instead.

## Related

- [Ballot Options](ballot_options.md): random order, write-ins, vote editing, and other settings
- [Electing More Than One Winner](electing_more_than_one.md): choosing between basic and proportional
- [Election States](election_states.md): what a draft is, and what finalizing locks
