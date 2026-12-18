---
name: networkx
description: Build and analyze graphs with NetworkX when the user asks for network analysis, shortest paths, centrality such as degree, betweenness or PageRank, connected components, community detection, graph generators, graph file formats or drawing a network in Python, and select an approach that fits the size of the graph.
---

# Analyze a graph with NetworkX at the right scale

NetworkX is pure Python. It is good for graphs up to about 100,000 nodes and a few million edges, and for algorithms that other libraries do not have. Check the size first, then select the algorithm.

## 1. Define the graph

Write down these items before you build the graph:

- What a node is and what an edge is.
- Directed or undirected. Follows, payments and citations are directed. Friendships and co-authorships are undirected.
- Repeated interactions: sum them into one edge weight (`Graph` or `DiGraph`), or keep each one (`MultiGraph`). `G.add_edge(u, v, weight=w)` on an existing edge replaces the weight. It does not add to it.
- The meaning of the weight. A weight is either a distance (cost, latency, km) or a strength (message count, trade volume). Path and betweenness algorithms read `weight` as a distance. For a strength, create a distance attribute such as `1 / strength` and pass that name.

```python
import networkx as nx

G = nx.from_pandas_edgelist(df, "src", "dst", edge_attr="messages", create_using=nx.Graph)
for u, v, d in G.edges(data=True):
    d["distance"] = 1.0 / d["messages"]
```

`from_pandas_edgelist` keeps only the last row for a duplicate pair. Aggregate duplicates first with `groupby(["src", "dst"]).sum()`. For an undirected graph, also merge (a, b) with (b, a).

## 2. Check the size and the structure

```python
print(G.number_of_nodes(), G.number_of_edges(), nx.density(G))
print(nx.number_connected_components(G))      # undirected only
giant = G.subgraph(max(nx.connected_components(G), key=len)).copy()
```

For a `DiGraph`, use `nx.is_strongly_connected` or `nx.weakly_connected_components`. Report the component sizes. Path lengths and closeness are only defined inside a component.

## 3. Select algorithms that fit the size

| Task | Small graph (under about 10,000 nodes) | Large graph |
|---|---|---|
| Betweenness | `nx.betweenness_centrality(G, weight=...)` | `nx.betweenness_centrality(G, k=500, seed=1)` (sampling) |
| Closeness | `nx.closeness_centrality(G)` | Compute for a sample of nodes, or skip |
| All pairs shortest paths | `dict(nx.all_pairs_shortest_path_length(G))` | Do not. Memory is quadratic. Use BFS from a sample of sources |
| Importance | `nx.pagerank(G, weight=...)` | `nx.pagerank` scales well |
| Communities | `nx.community.louvain_communities(G, seed=1)` | Louvain is fast. Avoid `girvan_newman` (very slow) |
| Diameter | `nx.diameter(G)` | `nx.approximation.diameter(G)` |
| Clustering | `nx.average_clustering(G)` | `nx.approximation.average_clustering(G, trials=10000, seed=1)` |

Exact betweenness costs about O(n m). On 50,000 nodes and 250,000 edges that is about 10^10 steps, which takes hours in Python. Estimate the run time on a small sample before you start an exact run.

For graphs above a few million edges, use a backend (`nx-cugraph`, `graphblas-algorithms` through `backend=`) or a compiled library (igraph, graph-tool). Check that the backend supports the function and the weights.

See [Algorithms](references/algorithms.md) for more functions and their costs.

## 4. Interpret with care

- Centrality depends on how you built the graph and on the weight. Report the weight that you used.
- PageRank and in-degree measure different things. PageRank on a `DiGraph` uses edge direction.
- Community detection optimizes an objective. It does not test a hypothesis. Run Louvain with several seeds and report how stable the groups are. Report the modularity with `nx.community.modularity(G, communities)`.
- To show that a value is unusual, compare it with random graphs that keep the degree sequence (`nx.configuration_model` or `nx.double_edge_swap`).
- A degree distribution that looks like a power law on a plot is not evidence of one.

## 5. Draw only small graphs

Drawing helps for graphs under about 1,000 nodes. For larger graphs, plot the degree distribution, the community sizes or a subgraph. Set `seed` in `nx.spring_layout` so that the picture can be repeated.

## 6. Save and load

Prefer edge lists or GraphML with attributes. GraphML reads node IDs as strings. Use `node_type=int` if you need integers. `nx.write_gpickle` and `nx.read_gpickle` no longer exist. Use `pickle` directly. JSON node-link data uses the key `"edges"` in recent versions. Older files may use `"links"`.

## Verify before you answer

- The direction and the weight meaning (distance or strength) match the data.
- Duplicate edges were aggregated on purpose.
- The algorithms fit the size, or sampling with a seed was used and stated.
- Results are given for the right component, with component sizes.
