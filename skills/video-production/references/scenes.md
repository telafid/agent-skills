# Scenes: the image for each sentence

The shape of the information selects the image, not the topic. Two sentences about one topic can need different images. Two sentences about different topics can need the same shape.

## 1. Find the shape of the sentence

Read the sentence and ask what it does:

| The sentence... | Shape | Image that usually works |
| --- | --- | --- |
| introduces a person | character | the person, large, with the object that connects them to the story |
| gives a number that matters | number | the number, large, with the base of comparison next to it |
| compares groups | comparison | bars or columns that enter one at a time, each on its word |
| shows before and after | contrast | before and after side by side, with the change highlighted |
| describes a path or a process | sequence | a path that draws itself, or steps that light up in order |
| corrects a wrong idea | correction | the wrong idea marked, and the right one on top of it |
| shows the product | screen | the real product screen, with the detail that matters highlighted |
| tells the viewer to do a step | action | the real control, with a cursor or a ring that moves to it on the word that names it |
| explains a split into groups | split | a population that divides into the groups |
| closes the video | summary | one large sentence that repeats the decision |

Choose the shape before the drawing. If two scenes in a row have the same shape, change the image of one of them.

## 2. Make the image legible from far away

- **One subject per scene,** on a large part of the screen. If the subject is small, zoom in, crop it or give it context.
- **One highlight per scene.** Use one accent color only, on the number, the bar or the badge that matters.
- **Little text, and large.** Use the smallest sizes in [Formats](formats.md). If a text does not fit, remove words. Do not make the letters smaller.
- **The label on the object.** Write the name on the object that it names. Do not use a separate legend.
- **Use the identity of the product in the video:** the colors, the font and the components of the real screen. Then the video looks like part of the product, not like a generic ad.

## 3. Respect the safe area

Each format has a band for the content, a band for the captions and bands that the player or the app covers. The bands and the smallest text size for each format are in [Formats](formats.md).

## 4. Animate with a purpose

The full method (visual events, motion phrases, handoffs and the review of motion) is in [Motion direction](motion.md). Set the hidden first state of an element in CSS, not with `tl.set` at time 0, which `lint` reports as `gsap_timeline_set_initial_hide`. In short:


- **Each element enters on the word that names it.** Use the times from the `words` step of the script.
- **One main movement at a time.** Secondary movements start a little later and move less.
- **Nothing moves while the viewer reads it.** The text arrives, stops and stays.
- **Fast entries and faster exits.** About half a second to enter and a quarter of a second to exit.
- **Highlight with scale, not with a blink.** A badge that grows and settles gets attention and does not tire the viewer.
- **Show the information early and hold it.** Each paused frame must work as a complete poster.

## 5. Avoid the marks of a generic video

- A dark background with small elements that float in the middle.
- Glow, neon and gradients as decoration.
- All elements that enter from the bottom at the same time with the same movement.
- Three cards in a row with loose numbers.
- Text outside the captions that repeats the narration word for word.
- An icon in a circle as decoration.
