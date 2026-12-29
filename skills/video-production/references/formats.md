# Formats

Choose the format from the place where the viewer watches, not from the topic. Set it in `scenes.json` with `format`. The script then sets the size of the video and the default caption band.

## 1. Choose the format and the length

| Where the viewer watches | `format` | Size (px) | Length | Words per scene |
| --- | --- | --- | --- | --- |
| A phone feed: Reels, Stories, Shorts, TikTok, a WhatsApp status | `vertical` | 1080 × 1920 | 60 to 90 s | 15 to 20 |
| A meeting, a demo, a docs page, YouTube, an email link | `horizontal` | 1920 × 1080 | 1 to 3 min | 15 to 25 |
| A feed that shows on phones and desktops: LinkedIn, X | `square` | 1080 × 1080 | 30 to 60 s | 12 to 18 |

- A video longer than 3 minutes loses most viewers before the end. Split it into chapters of 1 to 3 minutes, one video per task or per question.
- A tutorial can be longer per scene, because the viewer follows the steps. Keep each step in its own scene.
- In a horizontal frame, use the width. Put the subject in two columns (the object and its number, before and after, the screen and its label), or make it span most of the content band. A layout copied from a vertical scene leaves most of a wide frame empty.
- If the user needs two formats, write one script and build two projects. Lay out the scenes again for each format. Do not stretch or crop one into the other.

## 2. Respect the safe area

Phone apps and video players cover parts of the frame. Keep all content that the viewer must read inside the safe area.

### Vertical, 1080 × 1920

| Band (px from the top) | What goes there |
| --- | --- |
| 0 to 168 | nothing, because the status bar and the search bar cover it |
| 200 to 1130 | the content of the scene |
| 1160 to 1330 | the captions |
| 1330 to 1920 | background only, because buttons, the account name and the post text cover it |

Keep a margin of at least 54 px on the left and the right.

### Horizontal, 1920 × 1080

| Band (px from the top) | What goes there |
| --- | --- |
| 0 to 60 | background only, because some players show a title bar there |
| 60 to 820 | the content of the scene |
| 860 to 1015 | the captions |
| 1015 to 1080 | background only, because the player controls cover it |

Keep a margin of at least 96 px on the left and the right. A product screen in a horizontal video can fill the content band. Zoom in on the part that the voice names.

### Square, 1080 × 1080

| Band (px from the top) | What goes there |
| --- | --- |
| 0 to 60 | background only |
| 60 to 800 | the content of the scene |
| 830 to 980 | the captions |
| 980 to 1080 | background only, because the feed shows the controls there |

Keep a margin of at least 60 px on the left and the right.

## 3. Text size

| Format | Smallest text the viewer must read | Main number or title |
| --- | --- | --- |
| `vertical` | 28 px | 120 to 160 px |
| `horizontal` | 32 px | 110 to 150 px |
| `square` | 28 px | 100 to 140 px |

If a text does not fit at the smallest size, remove words. Do not make the letters smaller.

## 4. Captions

The script puts the captions in the band from the tables above. To move them, set `captions.top` and `captions.size` in `scenes.json`. Keep the captions on for every format, because many viewers watch without sound. Remove them only from a scene that shows the same sentence as large text (`no_captions`).
