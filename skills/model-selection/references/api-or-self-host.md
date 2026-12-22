# API or self-hosting

Read this file in step 4 of the workflow, when you choose the access path.

## Build or buy scope

- Most teams do not train a foundation model. The real choice is a commercial model API or an open model that you host.
- Settle this choice early. It sets the candidate pool. Revisit it when new test results arrive.
- A commercial model deployed in your private network counts as self-hosted for this decision.
- One model can come from several providers: the developer, a cloud provider or a third-party host. For an open model, compare the hosts on price, features and terms. Rerun all tests on each switch, even when the model name stays the same.

## The seven axes

Score each axis for your use case. Mark it as a blocker when your requirement cannot be met on that path.

| Axis | Favors API when | Favors self-host when | Question to ask |
|---|---|---|---|
| Data privacy | The data policy allows outside processing | The policy forbids sending data out, or the data must stay in one country | Which law or policy applies to this data? |
| Data lineage | A contract covers training data risk | You need documented or open training data | Who carries the IP risk if the training data is challenged? |
| Performance | You need the top capability | A lower capability passes your threshold | Does an open model pass the hard threshold? |
| Functionality | The provider offers the functions you need | You can build the functions yourself | Which required function is missing? |
| Cost | Volume is low or uneven | Volume is high and steady | Which path is cheaper at the expected volume? |
| Control | Provider terms are acceptable | You need custom behavior, fewer refusals or a frozen version | Do you need to tune, freeze or change the behavior? |
| On-device use | Not needed | Required | Must the app work offline or keep data on the device? |

## Cost comparison

Compare full cost at the expected volume. Do not compare price per token alone.

```
api_cost_month  = requests_month * (input_tokens * price_in + output_tokens * price_out)
self_cost_month = gpu_count * gpu_hour_price * hours_month / utilization + engineering_cost_month
```

Rules for the comparison:

- API cost per token stays about flat as volume grows. Self-hosted cost per token falls as volume grows, because the cluster cost is fixed.
- Add the engineering time to optimize, scale, maintain and guard a self-hosted model.
- Add the reliability work for an API path. An API has a service-level agreement, but the agreement may not cover your needs. If it does not, build your own retries, guardrails and fallback.
- Recalculate the comparison when the volume changes by a large step.
- Use current prices from the provider pages. Prices change, so do not reuse a number from this file or from memory.

## Provider risks

- A commercial provider can change a model without notice. Prompts can break with no warning. If your regulation does not accept such changes, use a frozen open model or a provider with version pinning.
- A frozen open model stays the same, but you then maintain its serving yourself.
- A provider can stop serving your country, use case or industry, or it can close. Keep a fallback path.
- Read the provider data terms. Some providers train on submitted data. Recheck the terms over time.

## Access checklist

Check each item for the candidate API or host. Mark any item that you need and cannot get.

- **Logprobs**: many APIs hide them or give only some. You need them for confidence scores, classification and some evaluation methods.
- **Finetuning**: a commercial model can be finetuned only with the types that its provider offers. An open model can be finetuned by you or by a service.
- **Standard interface**: many providers copy a widely used API. A standard interface makes switching easier.
- **Community**: a large user community has often solved the same problem. Check the forums and the issue trackers.
- **Limits**: check the rate limits, the context limit and the maximum output length.

## Customization and refusals

- Some proprietary models over-censor. A model that refuses to generate real faces cannot serve a music video project.
- If you need custom behavior or fewer refusals, favor models that you can tune and host.
- Test refusals on your own inputs. Do not rely on a vendor claim about refusal rates.
