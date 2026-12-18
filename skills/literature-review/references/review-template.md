# Review template

Use this structure. Remove sections that do not apply to the review type.

```markdown
# <Title>

## Abstract
<Question, sources, dates searched, number of studies, main findings, limits.>

## 1. Introduction
<Why the question matters. Scope. What earlier reviews cover and miss.>

## 2. Methods
- Review type: systematic | scoping | narrative
- Question and criteria: <inclusion and exclusion, set before screening>
- Sources: <databases, registries, web discovery, each with the date searched>
- Search strings: <exact strings, or a link to an appendix>
- Screening: <stages, number of screeners, how disagreements were resolved>
- Extraction: <fields extracted>
- Appraisal: <tool or checklist and version>
- Synthesis: <thematic, tabular or quantitative, and why>

## 3. Results
### 3.1 Search and selection
<PRISMA counts. Records per source, duplicates, screened, reports sought,
not retrieved, assessed, excluded with reasons, studies included.>

### 3.2 Characteristics of included studies
<Table: study, year, task, data, method, metric, main result, code.>

### 3.3 Findings by theme
<One subsection per theme. Compare results only on the same benchmark,
split and metric. State agreement, disagreement and likely causes.>

## 4. Discussion
<What the evidence supports, how strongly, and for which setting.
Gaps. Limits of this review: coverage, language, single screener,
preprints, search date.>

## 5. Conclusion

## References
<Generated from BibTeX or CSL JSON. Each entry checked.>

## Appendix
<Full search strings, excluded full texts with reasons, extraction table.>
```

## PRISMA flow as Mermaid

```mermaid
flowchart TD
    id[Records identified: arXiv n=, OpenAlex n=, Semantic Scholar n=] --> dup[Duplicates removed n=]
    dup --> scr[Records screened n=]
    scr --> exc1[Records excluded n=]
    scr --> sought[Reports sought n=]
    sought --> nr[Reports not retrieved n=]
    sought --> assess[Reports assessed n=]
    assess --> exc2[Reports excluded with reasons n=]
    assess --> inc[Studies included n=, reports n=]
```

Fill every `n=` with the real count. The numbers must add up.
