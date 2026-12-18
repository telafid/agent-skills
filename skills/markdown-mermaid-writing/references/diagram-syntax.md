# Diagram syntax

Short, working examples for the types that technical docs use most. Official reference: [mermaid.js.org](https://mermaid.js.org/intro/). Check the version of the destination before you use a `-beta` type.

## Flowchart

```mermaid
flowchart LR
    accTitle: Training pipeline
    accDescr: Raw data is validated, split by user, then used to train and evaluate a model.
    raw["Raw events"] --> validate{"Schema valid?"}
    validate -- no --> quarantine["Quarantine"]
    validate -- yes --> split["Split by user id"]
    split --> train["Train"]
    split --> holdout[("Held-out set")]
    train --> evaluate["Evaluate"]
    holdout --> evaluate
    evaluate -.->|proposed| registry["Model registry"]
```

- Directions: `TD`, `LR`, `BT`, `RL`.
- Shapes: `["box"]`, `("rounded")`, `{"decision"}`, `[("database")]`, `(("circle"))`.
- Edges: `-->`, `-- text -->`, `-->|text|`, `-.->` (dashed), `==>` (thick).
- Group with `subgraph name["Label"]` and `end`.

## Sequence

```mermaid
sequenceDiagram
    accTitle: Agent tool loop
    accDescr: The client sends a prompt. The agent calls the model, runs a tool, and returns the final answer.
    actor User
    participant Agent
    participant LLM
    participant Tool as Search tool
    User->>Agent: prompt
    loop until no tool call
        Agent->>LLM: messages + tool schemas
        LLM-->>Agent: tool_call(query)
        Agent->>Tool: query
        Tool-->>Agent: results
    end
    Agent->>LLM: messages + results
    LLM-->>Agent: final answer
    Agent-->>User: answer
```

- `->>` solid call, `-->>` dashed reply, `-x` lost message.
- Blocks: `loop`, `alt` and `else`, `opt`, `par` and `and`, `critical`, `break`.
- `Note over A,B: text` for notes. `autonumber` numbers the messages.

## ER diagram

```mermaid
erDiagram
    accTitle: Evaluation store
    accDescr: A model has many runs. A run scores many examples from one dataset.
    MODEL ||--o{ RUN : has
    DATASET ||--o{ EXAMPLE : contains
    RUN ||--o{ SCORE : produces
    EXAMPLE ||--o{ SCORE : "is scored in"
    RUN {
        string run_id PK
        string model_id FK
        int seed
        datetime started_at
    }
```

Cardinality: `||` exactly one, `|o` zero or one, `}o` zero or more, `}|` one or more. Check that the cardinalities match the real constraints in the schema.

## State

```mermaid
stateDiagram-v2
    accTitle: Training job lifecycle
    accDescr: A job is queued, runs, and ends as succeeded, failed or cancelled. A failed job can be retried.
    [*] --> Queued
    Queued --> Running: worker free
    Running --> Succeeded: exit 0
    Running --> Failed: error
    Failed --> Queued: retry
    Queued --> Cancelled: user cancel
    Running --> Cancelled: user cancel
    Succeeded --> [*]
    Cancelled --> [*]
```

## Class

```mermaid
classDiagram
    accTitle: Retriever interfaces
    accDescr: Two retrievers implement the Retriever interface. The pipeline depends on the interface.
    class Retriever {
        <<interface>>
        +search(query: str, k: int) list~Doc~
    }
    class BM25Retriever
    class DenseRetriever {
        +encoder: Encoder
    }
    Retriever <|.. BM25Retriever
    Retriever <|.. DenseRetriever
    RagPipeline --> Retriever
```

## C4 context

```mermaid
C4Context
    title RAG service context
    Person(user, "Analyst")
    System(rag, "RAG service", "Answers questions over internal docs")
    System_Ext(llm, "LLM provider")
    SystemDb(index, "Vector index")
    Rel(user, rag, "Asks questions", "HTTPS")
    Rel(rag, index, "Retrieves passages")
    Rel(rag, llm, "Generates answers", "HTTPS")
```

C4 ignores `accTitle` in tested renders. Put the description in the text above.

## Architecture (beta)

```mermaid
architecture-beta
    accTitle: Inference deployment
    accDescr: A load balancer sends requests to the model server, which reads a cache and a model store.
    group vpc(cloud)[VPC]
    service lb(internet)[Load balancer] in vpc
    service server(server)[Model server] in vpc
    service cache(disk)[KV cache] in vpc
    service store(database)[Model store] in vpc
    lb:R --> L:server
    server:B --> T:cache
    server:R --> L:store
```

Icons: `cloud`, `server`, `database`, `internet`, `disk`. Edge sides: `L`, `R`, `T`, `B`.

## Gantt

```mermaid
gantt
    accTitle: Evaluation plan
    accDescr: Data work, then baseline and candidate runs, then the report.
    dateFormat YYYY-MM-DD
    section Data
    Build eval set      :data, 2026-01-05, 5d
    section Runs
    Baseline 5 seeds    :base, after data, 3d
    Candidate 5 seeds   :cand, after data, 4d
    section Report
    Write report        :after base cand, 2d
```

`crit` is a manual tag. Mermaid does not compute the critical path.

## Timeline

```mermaid
timeline
    title Model releases
    2024 : v1 baseline
    2025 : v2 with retrieval
         : v2.1 safety fix
    2026 : v3 distilled
```

Timeline drops `accTitle` and `accDescr` in tested renders. Describe it in the text.

## XY chart (beta)

```mermaid
xychart-beta
    accTitle: Accuracy by model size
    accDescr: Illustrative accuracy for four model sizes. Exact values are in the table below.
    title "Accuracy by size (example values)"
    x-axis ["1B", "3B", "8B", "70B"]
    y-axis "Accuracy (%)" 0 --> 100
    bar [41, 55, 63, 78]
    line [41, 55, 63, 78]
```

Use only a few points, and give the exact values in a table. For error bars or many points, use a plotting library.

## Mindmap and quadrant

```mermaid
mindmap
  root((Evaluation))
    Offline
      Benchmarks
      Held-out set
    Online
      A/B test
      Feedback
```

```mermaid
quadrantChart
    accTitle: Method trade-offs
    accDescr: Methods placed by cost and quality, with example positions.
    title Cost against quality (example)
    x-axis Low cost --> High cost
    y-axis Low quality --> High quality
    quadrant-1 Expensive and good
    quadrant-2 Best value
    quadrant-3 Avoid
    quadrant-4 Costly and weak
    Prompting: [0.2, 0.5]
    Fine-tuning: [0.6, 0.75]
    RAG: [0.4, 0.7]
```

Mindmap does not accept `accTitle`. Describe it in the text.
