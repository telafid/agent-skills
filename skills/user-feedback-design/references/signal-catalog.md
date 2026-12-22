# Signal catalog

Read this file when you list the actions of an app and need the meaning, the strength and the paired signal of each one. Strength words: High, Medium, Low, Ambiguous. Treat the strengths as starting points. Confirm them with the app's own data.

## Explicit signals

| Signal | Usual meaning | Strength | Pair with | Known bias |
|---|---|---|---|---|
| Thumbs up or down | Quality rating | Medium, sparse | Task outcome | Unhappy users answer more often |
| Star rating | Quality on a scale | Medium | Written comment | Scale direction may be reversed |
| Written comment | Reason for the rating | High when present | Logged output | Few users write comments |
| Preference vote between two outputs | Relative quality | High for preference tasks | Position and length checks | Position, length and recency |
| Option choice in a clarifying question | Intent | High | Next turn | Users may pick the first option |

## Conversation text signals

| Signal | Usual meaning | Strength | Pair with | Known bias |
|---|---|---|---|---|
| Correction phrase, such as "No" or "I meant" | Model missed the intent | High | Rephrase in the next turn | A user may change the goal |
| Rephrase of the same request | Model misread the request | Medium | Early stop | Normal follow-up questions |
| Early stop, leave or voice stop | Poor conversation | High | Rephrase | User timing or a phone call |
| Offered choice left unanswered | Choice did not fit | Low | Next turn | User may read later |
| Request for proof, such as "Are you sure?" | Missing evidence or distrust | Medium | Answer with sources | Answer may be correct |
| Frustration or ridicule | Trouble in the conversation | Medium | Sentiment at the end | Detection is noisy, so check a sample |
| Angry start, calm end | Problem likely solved | Medium | Task outcome | Anger may fade without a fix |
| Model refusal phrase | User may be unhappy | Medium | Refusal rate | The refusal may be correct |
| Instruction to fix an output, such as "check another source" | Output was wrong | High | Logged task context | Instruction may add scope |

## Action signals

| Signal | Usual meaning | Strength | Pair with | Known bias |
|---|---|---|---|---|
| Direct edit of an output | Original output was wrong | High | Edit accepted or sent | Style-only edits |
| Copy, share or bookmark | Output has value | Medium | Task outcome | Share can flag a mistake too |
| Delete a conversation | Conversation was bad | High | Reason, when given | Privacy cleanup |
| Rename a conversation | Auto title was poor | Low | Conversation length | The chat may be good, only the title is poor |
| Regenerate | Output failed, or user wants options | Ambiguous | Better or worse question | Curiosity, and billing model |
| Accept an inline draft | Draft was useful | High | Edit after accepting | Accepting out of habit |
| Dismiss or type over an inline draft | Draft was not useful | Medium | Next keystrokes | Typing without reading |
| Send or edit a draft in an integrated tool | Draft reached the outcome | High | Time to send | Sent drafts with light edits |
| Upscale, variation or regenerate in an image app | Upscale is strongest, variation is weaker, regenerate is ambiguous | Ranked | Ranked menu order | Menu order and curiosity |

## Conversation shape

| Signal | Usual meaning | Strength | Pair with | Known bias |
|---|---|---|---|---|
| Long conversation | Good in a companion app, slow in a support bot | Medium | Resolution time | Depends on app type |
| Long conversation with low diversity | User is stuck in a loop | Medium | Diversity by distinct tokens or topics | Diversity measure depends on the topic mix |

Set the expected length for each app type before you flag any long conversation.
