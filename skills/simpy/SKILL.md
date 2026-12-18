---
name: simpy
description: Build and analyze discrete-event simulations with SimPy when the user asks to model queues, servers, resources, arrivals, waiting times, throughput, capacity or utilization, or asks for warm-up, replications or confidence intervals from a simulation.
---

# Build and analyze a SimPy simulation

SimPy schedules events. It does not select the model, the warm-up, the run length or the number of replications. You must make these study decisions and report them.

## Check first

1. Get the question and the estimand. Example: "mean wait in queue per customer, in minutes, at steady state".
2. Classify the study:
   - **Terminating.** The system has a natural end, such as closing time. The initial state is part of the question. Do not delete a warm-up.
   - **Steady state.** The system runs without end, and the question is about long-run behavior. An empty start causes initialization bias. Delete a warm-up period.
3. Write one time unit for `env.now` and use it everywhere. SimPy time has no unit.
4. List the entities, resources, queue rules, input distributions and their sources. Write the assumptions before you write code.
5. Calculate the load before you simulate. For an M/M/c queue, `rho = arrival_rate / (c * service_rate)`. If `rho >= 1`, the queue has no steady state. Tell the user and do not report a long-run mean.

## Build the model

1. Write each active entity as a generator that yields events. Register it with `env.process(...)`.
2. Request a resource with `with resource.request() as req: yield req`. The context manager releases the resource or cancels a pending request.
3. Use one local `random.Random` per stochastic source, for example one for arrivals and one for service. Derive the seeds from the replication index. Do not call the global `random.seed()`.
4. Bound the run. Use `env.run(until=horizon)` and an entity cap. Do not call `env.run()` without `until` when a process loops forever. Do not poll with `yield env.timeout(0)`, because the clock does not move.
5. Record observations at state changes. Compute time-averaged quantities (queue length, utilization) as the area under the state path divided by elapsed time. Do not average event samples.

```python
import random
import simpy

def run_once(rep, horizon=5000.0, warm_up=1000.0, c=3, mean_iat=3.0, mean_svc=8.0):
    arrival_rng = random.Random(f"arrival-{rep}")
    service_rng = random.Random(f"service-{rep}")
    env = simpy.Environment()
    servers = simpy.Resource(env, capacity=c)
    waits = []

    def customer(arrived):
        with servers.request() as req:
            yield req
            if arrived >= warm_up:
                waits.append(env.now - arrived)
            yield env.timeout(service_rng.expovariate(1 / mean_svc))

    def source():
        while True:
            yield env.timeout(arrival_rng.expovariate(1 / mean_iat))
            env.process(customer(env.now))

    env.process(source())
    env.run(until=horizon)
    return sum(waits) / len(waits)
```

`env.run(until=t)` does not process ordinary events scheduled exactly at `t`. Entities still in the system at the horizon are censored. Count them and report the count.

## Analyze the output

1. Pick the warm-up from a pilot study. Run 5 to 10 pilot replications. Plot the mean across replications of the metric per time bucket, smoothed with a moving average (the Welch method). Select the time where the curve stops trending. Add a margin.
2. Make the post-warm-up run much longer than the warm-up.
3. Run independent replications. Each replication gives one estimate. Make the confidence interval from these estimates with the Student t distribution.
4. Do not make a confidence interval from all customers of one run. Customers in one run share the queue state and are correlated. That interval is much too narrow.
5. Increase replications until the half-width meets the precision the user needs. Report the replication count.
6. To compare two designs, use common random numbers (the same stream seeds per replication for both designs). Make the interval on the paired differences.

Read [Output analysis](references/output-analysis.md) for the Welch procedure, the interval code, the replication count formula and common random numbers.

## Verify the model

1. Run a deterministic case (constant arrivals and service) and check the result by hand.
2. Compare a simple configuration with the analytical result, for example M/M/1 or M/M/c (Erlang C).
3. Check conservation: arrivals equal departures plus entities in the system at the end.
4. Check that the same seed gives the same result, and that monitoring code does not change the result.
5. Check extreme cases: zero load, very high load, one server.

Passing these checks shows that the code matches the model. It does not show that the model matches the real system. Say this in the report.

## Report

Include the estimand and unit, the study type, the warm-up and how you selected it, the run length, the number of replications, the seed rule, the point estimate with the confidence interval and half-width, the censored entities and the main assumptions.

Use model language: "Under these arrival and service assumptions, the simulation gives ...". A simulation result is not a causal effect in the real system.

Read [SimPy semantics](references/simpy-semantics.md) for event ordering, resources, interrupts, preemption and monitoring details.
