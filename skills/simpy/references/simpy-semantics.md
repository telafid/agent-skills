# SimPy semantics

This file describes SimPy 4 behavior that affects correctness.

## Environment and event order

- `simpy.Environment()` is single-threaded. The event queue is ordered by time, then priority, then insertion order. Events at the same time and priority run in the order you scheduled them.
- `env.now` is the clock. `env.peek()` gives the next event time. `env.step()` processes one event.
- `env.run(until=number)` stops before ordinary events at that exact time.
- `env.run(until=event)` stops when that event is processed and returns its value.
- `env.run()` without `until` runs until the queue is empty. With a source process that loops forever, it never stops.

## Events and processes

- `env.timeout(delay, value=None)` creates an event that fires after `delay`.
- `env.event()` creates an event that you trigger with `succeed(value)` or `fail(exception)`. You can trigger an event only once.
- `env.process(generator)` creates a `Process`. A process is also an event. It succeeds with the return value of the generator. Use `yield other_process` to wait for it.
- `a | b` (`AnyOf`) and `a & b` (`AllOf`) give a dictionary-like value that maps each fired event to its value. Test membership with the original event objects.
- `AnyOf` does not cancel the other events. If a process stops waiting on a resource request, cancel the request with `req.cancel()` or use the `with` block.

## Interrupts

- `proc.interrupt(cause)` throws `simpy.Interrupt` into the process at its current `yield`.
- Catch the interrupt around the work that can stop. Read `interrupt.cause`. Compute the remaining work. Then resume or stop.
- An interrupt does not cancel the event the process waited for. It only removes the process from that event.

```python
def machine(env, work):
    remaining = work
    while remaining > 0:
        start = env.now
        try:
            yield env.timeout(remaining)
            remaining = 0
        except simpy.Interrupt:
            remaining -= env.now - start
            yield env.timeout(5)  # repair time
```

## Resources

| Type | Behavior |
|---|---|
| `Resource(env, capacity)` | Slots served first come, first served |
| `PriorityResource` | Lower `priority` number goes first in the queue |
| `PreemptiveResource` | Priority queue. `request(priority=p, preempt=True)` can remove a lower-priority user |
| `Container(env, capacity, init)` | Amount of a continuous or bulk quantity. `put(amount)` and `get(amount)` wait when needed |
| `Store(env, capacity)` | Python objects, first in, first out |
| `FilterStore` | `get(filter)` returns the first item that satisfies the filter |
| `PriorityStore` | Returns items in priority order. Items must be comparable |

- `resource.count` is the number of users. `len(resource.queue)` is the number of waiting requests.
- A preempted process gets an `Interrupt` whose `cause` is a `Preempted` object with `by`, `usage_since` and `resource`.
- Test any mix of preemptive and non-preemptive requests. The queue priority decides first.

## Monitoring

- Record state after the transition. A request, its grant and its release can all happen at the same time stamp, with different states.
- For a time average, keep the last change time and the last value. At each change, add `value * (now - last_time)` to an area. At the end, close the last interval at the horizon and divide by the window length.
- Clip the area to the window from warm-up to horizon.
- Do not depend on private attributes such as `env._queue`. If you must, pin the SimPy version and test after upgrades.
- Cap trace size. Tracing every event costs time and memory.

```python
class TimeAverage:
    def __init__(self, env, start):
        self.env, self.start = env, start
        self.last_t, self.value, self.area = env.now, 0, 0.0

    def update(self, new_value):
        t = self.env.now
        lo = max(self.last_t, self.start)
        if t > lo:
            self.area += self.value * (t - lo)
        self.last_t, self.value = t, new_value

    def mean(self, horizon):
        self.update(self.value)  # close the last interval at env.now
        return self.area / (horizon - self.start)
```

Call `update(len(res.queue))` after each change to the queue. Call `mean(horizon)` after `env.run(until=horizon)`.

## Real time

`simpy.rt.RealtimeEnvironment(factor=1.0, strict=True)` maps one time unit to `factor` seconds of wall time. With `strict=True`, it raises `RuntimeError` when the computation falls behind. Develop and test the logic with a normal `Environment` first.
