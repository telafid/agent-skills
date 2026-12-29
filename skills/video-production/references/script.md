# Script

The script is what the voice says, and the voice is the clock of the video. A bad sentence costs more here than in a document, because the viewer cannot go back and read it again.

## 1. Start with the decision, not the product

Before the first sentence, answer these questions:

- Who will watch, and what will that person decide?
- What must that person know to decide, and nothing more?
- What does that person fear about the proposal, and which fact answers the fear?

The script is the shortest set of sentences that takes this person to the decision.

## 2. Give the problem the correct size

The first number decides if the viewer takes the problem seriously.

- **Use the number that the team already feels.** A volume ("86 contracts per month") or a difference between groups ("62% against 90%") has more weight than a small rate on a large base.
- **Check what the number measures.** A metric that counts only the cases with a recorded reason is a minimum, not the real size. Say this in the proposal document.
- **Keep measurement apart from association.** "People who live far away quit more" does not prove that distance causes the quitting. In the video, do not claim a cause. In the document, write that it is an association.
- **Each number has a source and a period.** If the source does not give the number, the number does not go in the video.
- **Be honest about the expected effect.** If the expected gain is small, the argument is the low cost, not a huge problem.

## 3. Narrate only what is true in the system

Each sentence about the product must be true in the code or in the approved scope. The most frequent mistake is to narrate a capability that looks obvious but that the system does not have. Before you narrate it, read the code or ask the owner of the system if it exists. Do not guess from the name of the tool or of the feature. If the capability is planned but not built, say "planned" in the narration or leave it out. The same rule applies to the images. A mock-up of the product shows only what the code does today, unless it has a "planned" label.

## 4. Write for the ear

- One idea per sentence, with a subject, a verb and an object. A sentence cut into bullet points does not sound natural.
- 15 to 20 words per scene, or the count for the format in [Formats](formats.md).
- Numbers as digits ("14", "62%", "4"), because the voice reads them correctly and the caption shows the number. Write units in full ("14 kilometers", "4 points"). A voice reads "km" or "min" badly, and the transcript then mishears them.
- Avoid hyphenated words ("no-shows", "day-one") in the narration. This includes a number used as an adjective: the transcript writes "6 week test" as "six-week". Write "a test of 6 weeks". The transcript often splits them, and then the word times of that scene do not match. Write "people who do not start" or "on the first day".
- Terms from another language often get a strange pronunciation. Prefer a word in the language of the narration ("the maps app" instead of the product name).
- Read the script aloud before you record the voice. If you trip on a sentence, the synthetic voice will trip too.

## 5. Check the pronunciation with the transcript

After you record the voice, transcribe it and read all of the text. The transcript acts as a listener. A word that it got wrong was probably spoken badly. Write only that sentence again and record the voice again. The script records again only the scenes that changed.

## 6. Do not repeat the speech on the screen

The captions already show the speech. The text in the scene is for what the speech does not carry alone: a number, the label of an object, a state. When the scene itself is one large sentence equal to the speech, as in the closing scene, remove the captions from that scene (`"no_captions": ["<scene id>"]`).
