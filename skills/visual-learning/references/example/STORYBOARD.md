# Storyboard of phase 1: the bottleneck

Mystery: the compute calculation says about 60,000 tokens per second, and the GPU delivers about 150.

Written before the code, as `WRITING.md` says. Prediction titles are questions. Evidence titles state what the evidence proves.

The page language is `pt-BR`. Scene titles, box names, button labels and option labels stay verbatim in Portuguese, because the page shows them. An English gloss follows in parentheses. The numbers in the scene table keep the pt-BR format of the page: decimal comma, dot for thousands. Then you can compare them with `screenshots/phase-1/texts.txt`. The prose outside the table uses the English format.

## Colors and shapes (the same in all scenes)

| Thing | Mark |
| --- | --- |
| Memory, bytes, reading | blue |
| Compute, operations | orange |
| Token, load (batch) | green |
| Box "Modelo" (model) | violet header, solid border |
| Box "GPU" | gray header, solid border |
| Box "Carga" (load) | green header, dashed border |
| Time bar | length proportional to the time, on the same scale inside the scene |

## Rule that combines the two calculations

The page teaches the roofline model. The GPU reads and computes at the same time, so **the token takes the time of the slower of the two calculations**. Reading = bytes ÷ memory bandwidth. Compute = operations ÷ compute speed.

Consequences and deviations from the table of the brief:

- 99.7% is the fraction of the pass in which the compute units wait for the memory: 1 − 16.2 µs ÷ 4.79 ms = 99.66%. The brief calculates 4.79 ÷ (4.79 + 0.016) = 99.66%. Both round to 99.7%.
- Hypothetical GPU with 2× compute speed: by the slower-of-the-two model, the token stays at 4.79 ms, so the gain is 0%. The brief says 0.2%, which comes from the sum model (reading + compute). The page shows 0% and "o mesmo teto de 209" ("the same ceiling of 209"). A mix of the two models contradicts rule 5.3 of the brief (say how the quantities combine), now rule 3.3 of `references/GUIDELINES.md`.
- 209, 834 and 13,300 come only from the slower-of-the-two model. By the sum, they would be 208, 823 and 10,971.

## Scenes

| # | Title (page text) | Type | Question that it receives | What it shows | Interaction | Question that it leaves |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Quantos tokens por segundo esta GPU gera? (How many tokens per second does this GPU generate?) | prediction (hook) | (opening) | Box GPU with the compute speed (989 TFLOPS). Box Modelo with 16 billion operations per token. | Pick ~60.000, ~6.000, ~150 or ~15. Caption: "tokens/s". It locks the pace. | How much does the GPU really deliver? |
| 2 | A GPU entrega cerca de 400 vezes menos tokens do que a conta prevê (The GPU delivers about 400 times fewer tokens than the calculation predicts) | evidence | How much does the GPU really deliver? | Two token lanes on the same clock. In the calculation lane, the green tokens fill the lane. In the measured lane, one token comes out every 6,7 ms. | Drag the clock from 0 to 1 s. The animation also runs alone. | Where does the time of one token go? |
| 3 | Cada número pertence ao modelo, à GPU ou à carga (Each number belongs to the model, the GPU or the load) | sort | Where does the time of one token go? To find it, separate the numbers. | Three empty boxes. Five cards: 8,03 bilhões de pesos (8.03 billion weights), 2 bytes por peso (2 bytes per weight), 989 TFLOPS, 3,35 TB/s, 1 token por passagem (1 token per pass). | Click the card and pick the box. A correct card goes into the box. A wrong card comes back with the reason. | What does the GPU do with these numbers to generate one token? |
| 4 | Cada token pede uma passagem, e cada passagem lê os 16,06 GB de novo (Each token needs one pass, and each pass reads the 16.06 GB again) | evidence | What does the GPU do to generate one token? | The text grows one token at a time. In each pass, the 32 layers light up and the blue reading bar fills from 0 to 16,06 GB. The total read accumulates. | Buttons "Gerar o próximo token" (Generate the next token) and "Gerar 10" (Generate 10). | "Em cada passagem, a GPU lê 16 GB e faz 16 bilhões de contas. Qual demora mais?" (In each pass, the GPU reads 16 GB and does 16 billion operations. Which takes longer?) |
| 5 | Numa passagem, o que demora mais: ler os pesos ou fazer as contas? (In one pass, what takes longer: reading the weights or doing the operations?) | prediction | (from scene 4) | The four numbers of the pass in the boxes Modelo and GPU. | Pick "Ler os pesos" (Read the weights), "Fazer as contas" (Do the operations) or "As duas levam o mesmo tempo" (Both take the same time). It locks. | How long does each one take? |
| 6 | A GPU passa 99,7% da passagem esperando a memória (The GPU spends 99.7% of the pass waiting for the memory) (turn) | evidence | How long does each one take? | Two time bars on the same scale: reading 4,79 ms (blue) and operations 16,2 µs (orange). The orange bar shows only with the magnifier. Each bar shows its calculation. Below: ceiling of 209 tokens/s against 99 to 159 measured. | Drag the magnifier from 1× to 300×. | If the GPU computed 2× faster, would the token come out faster? |
| 7 | Suponha o dobro da velocidade de cálculo. Quantos tokens por segundo? (Suppose double the compute speed. How many tokens per second?) | prediction | (from scene 6) | Hypothetical GPU: 1.978 TFLOPS and the same memory bandwidth (3,35 TB/s). | Pick ~209, ~418 or ~120.000. Caption: "tokens/s". It locks. | So what changes the time of the token? |
| 8 | O token leva o tempo da mais lenta das duas contas (The token takes the time of the slower of the two calculations) | lab | What changes the time of the token? | Boxes Modelo (bytes per weight) and GPU (compute speed, memory bandwidth). Two time bars with the live calculation. The slower bar has the mark "decide" (decides). Readout: tokens/s = 1 ÷ time of the slower one. | Sliders and buttons BF16, INT8, INT4. Presets "2× cálculo" (2× compute) and "INT4". | The reading of 16,06 GB serves one token. What if it served 64 tokens? |
| 9 | Até a virada, o batch reusa a leitura quase de graça (Up to the turning point, the batch reuses the reading almost for free) | lab | What if the reading served 64 tokens? | Box Carga with the batch B. Time bars (reading fixed, operations grow with B). Curve of tokens/s by batch on a log scale, with the turning point marked at about 295. | Batch slider from 1 to 1.024. Preset "batch 64". | Why is the turning point at 295? |
| 10 | A intensidade aritmética é a mesma comparação, escrita em contas por byte (Arithmetic intensity is the same comparison, written in operations per byte) | derivation (resolution) | Why is the turning point at 295? | First, the legend of the symbols in the three boxes (P, b, B, F, BW). Then one step at a time, from "tempo das contas" (time of the operations) to I = B and turning point = F ÷ BW = 295. | Button "Mostrar o próximo passo" (Show the next step). | Can you find the turning point of another GPU alone? |
| 11 | Na A100, a partir de qual batch as contas passam a limitar? (On the A100, from which batch do the operations start to limit?) | prediction (check) | (from scene 10) | Box GPU with the A100: 312 TFLOPS and 2.039 GB/s. A case that the phase did not show. | Pick ~64, ~153, ~295 or ~1.024. Caption: "tokens por passagem" (tokens per pass). It locks. | And the first token, which reads the full prompt? |
| 12 | Por que o primeiro token custa diferente dos outros? (Why does the first token cost differently from the others?) | hook of phase 2 | And the first token? | The curve of scene 9 with two markers: one decode pass (1 token) and one prefill pass (2.000 prompt tokens). | Button "Colocar o prompt na curva" (Put the prompt on the curve) and a field for the guess, saved. | Mystery of phase 2. |

Scene 2 and scene 4 do not ask for a prediction, because they are evidence. Both have a control interaction (clock, button).

## Trace: acceptance criteria and feedback

| Quantity from the brief (section 8) | Value | Scene |
| --- | --- | --- |
| Bytes of the weights in BF16 | 16.06 GB | 3, 4, 5, 6, 8 |
| Time to read the weights on the H100 | 4.79 ms | 6, 8, 9 |
| Ceiling at batch 1 | 209 tokens/s | 6, 7 (answer), 8 |
| Operations per token | 16 billion | 1, 5 |
| Time of the operations on the H100 | 16.2 µs | 6, 8, 9 |
| Fraction that waits for the memory | 99.7% | 6 |
| Naive calculation | about 60,000 | 1, 2 |
| Turning point of the H100 | about 295 | 9, 10 |
| Turning point of the A100 | about 153 | 11 (answer) |
| GPU with 2× compute speed | 0% (deviation: the brief says 0.2%) | 7, 8 |
| INT4 | 834 tokens/s, about 4× | 8 |
| Batch 64: time of the operations | 1.04 ms | 9 |
| Batch 64: sum of tokens/s | about 13,300, about 64× | 9 |

The feedback numbers 5.1 to 5.7 below refer to section 5 of the original brief (`history/BRIEF-v2.md`). They match sections 3.1 to 3.7 of `references/GUIDELINES.md`. Brief 5.6 is the concept error for phase 2, now rule 3.6.

| Feedback | Where the phase answers |
| --- | --- |
| 5.1 Hints in the options | Scenes 1, 7 and 11: caption with only the unit. |
| 5.2 Vague bridge question | Scene 4 ends with the concrete question. Scene 5 gives the four numbers and the concrete options. |
| 5.3 Term without a definition, relation | "Velocidade de cálculo" (compute speed) and "banda da memória" (memory bandwidth) are defined in scene 3 with a number. Scene 8 has the relation in its title. Each bar shows the live calculation. |
| 5.4 Formula without a legend, model × hardware | Scene 3 separates the boxes. Scene 10 opens with the legend and reveals one formula at a time. Scene 10 links the formula to the bars of scenes 8 and 9. |
| 5.5 Text | Reviewer and `WRITING.md`. |
| 5.6 Repeated reading | Scene 4: the reading bar fills again in each pass and the total accumulates. Scene 9: the reading stays fixed while the operations grow. |
| 5.7 Error of fact | Screenshots of each scene and comparison of the numbers with the table above. |

## Outside the phase

- A numpy script lets the learner measure the turning point on the learner's own Mac. It waits for phase 2, which covers the full roofline.
