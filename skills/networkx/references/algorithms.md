# Algorithms

Common NetworkX functions with their approximate cost. n is the number of nodes and m is the number of edges.

## Paths

| Function | Cost | Note |
|---|---|---|
| `nx.shortest_path(G, s, t, weight=w)` | O(m + n log n) with weights | Dijkstra. Weights must be non-negative |
| `nx.single_source_shortest_path_length(G, s)` | O(n + m) | BFS, unweighted |
| `nx.all_pairs_dijkstra_path_length(G)` | O(n (m + n log n)), memory O(n^2) | Only for small graphs |
| `nx.bellman_ford_path(G, s, t)` | O(n m) | Allows negative weights |
| `nx.astar_path(G, s, t, heuristic=h)` | Depends on the heuristic | Good for spatial graphs |

## Centrality

| Function | Cost | Note |
|---|---|---|
| `nx.degree_centrality(G)` | O(n + m) | Normalized degree |
| `nx.pagerank(G, alpha=0.85, weight=w)` | O(m) per iteration | Weight is a strength here |
| `nx.eigenvector_centrality_numpy(G)` | Sparse eigen solver | Fails to converge on some directed graphs. Use PageRank |
| `nx.betweenness_centrality(G, k=None, weight=w)` | O(n m), or O(k m) with sampling | Weight is a distance here |
| `nx.edge_betweenness_centrality(G, k=None)` | O(n m) | Finds bridge edges |
| `nx.closeness_centrality(G, distance=w)` | O(n m) | Uses the `distance` argument, not `weight` |
| `nx.harmonic_centrality(G)` | O(n m) | Works on disconnected graphs |

## Structure

| Function | Note |
|---|---|
| `nx.connected_components(G)` | Undirected graphs |
| `nx.strongly_connected_components(G)` | Directed graphs |
| `nx.bridges(G)` | Edges whose removal disconnects the graph |
| `nx.articulation_points(G)` | Nodes whose removal disconnects the graph |
| `nx.k_core(G, k)` | Densest core of the graph |
| `nx.triangles(G)`, `nx.clustering(G)` | Local clustering |
| `nx.degree_assortativity_coefficient(G)` | Do high-degree nodes connect to each other |

## Communities

| Function | Note |
|---|---|
| `nx.community.louvain_communities(G, weight=w, resolution=1.0, seed=s)` | Fast. Change `resolution` for larger or smaller groups |
| `nx.community.greedy_modularity_communities(G)` | Slower than Louvain, deterministic |
| `nx.community.label_propagation_communities(G)` | Very fast, less stable |
| `nx.community.modularity(G, communities)` | Quality of a partition |

## Null models

| Function | Note |
|---|---|
| `nx.configuration_model(degree_sequence, seed=s)` | Returns a MultiGraph with the same degrees. Converting to `Graph` removes parallel edges and changes the degrees |
| `nx.double_edge_swap(G, nswap, max_tries, seed=s)` | Keeps the degrees in a simple graph |
| `nx.erdos_renyi_graph(n, p, seed=s)` | Same density, random edges |

## Bipartite graphs

Use `networkx.algorithms.bipartite`. Project with `bipartite.weighted_projected_graph(B, nodes)` to get, for example, a user to user graph from a user to product graph. Projections create dense graphs. Check the edge count after the projection.
