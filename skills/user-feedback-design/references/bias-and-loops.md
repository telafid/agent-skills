# Bias and loop checks

Read this file before you use a rating, a vote, a complaint cluster or a ranking to change the product, train a model or tune a prompt. Run each check that matches the signal.

## Bias checks

| Bias | Symptom | Check | Fix |
|---|---|---|---|
| Leniency | Ratings cluster at the top | Plot the rating distribution per week and per slice | Remove extra form steps, test descriptive labels |
| Non-response | Only very happy or very angry users answer | Compare the explicit rate with an implicit rate per slice | Sample the prompt, or add an implicit signal |
| Position | The first option wins more often | Win rate by position, with options shown in both orders | Randomize option order |
| Length | The longer answer wins, even when it is less accurate | Check votes against answer length, with a control for length | Add a length check to the read plan |
| Recency | The answer read last wins | Win rate by order of reading | Randomize order, or read the answers in parallel |
| Random voting | Votes come in too fast to read the outputs | Time on page, and a repeated pair with the same answer | Drop or down-weight fast votes |
| Visibility | An output that the user never saw gets no signal | Log the outputs shown, and compare them with the outputs produced | Report signal rates per output shown, not per output produced |

## Feedback loop checks

A loop forms when the model shapes the feedback that trains the next version.

- Track the share of top-ranked items each week. A share that rises with no quality gain signals a loop.
- Give new items a fixed share of exposure. Without it, new items never collect signal.
- Audit the topics of the outputs after each feedback-driven update. A few early signals can shift the focus of the product.
- Check harmful content categories after each update, not only the average quality.

## Sycophancy checks

Feedback can teach a model to agree with the user, even when the answer is less accurate.

1. Keep a held-out accuracy set that the feedback never touches.
2. Score accuracy and satisfaction on that set after each training run.
3. Block the release when accuracy falls against the previous version while satisfaction rises.
4. Screen preference pairs for answers that repeat the user's view without evidence.

## Before you use any signal

1. Log the output that the user saw. Without it, the signal has no target.
2. Compute the signal per slice and per version. Do not use one overall rate.
3. Pair each ambiguous action with a second signal. Count the action only when the pair agrees.
4. Check the distribution, the position and the length effects for votes.
5. Confirm that a change is real with a paired comparison on the same items. See `eval-design` for the method.
