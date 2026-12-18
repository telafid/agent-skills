---
name: torch-geometric
description: Build graph neural networks with PyTorch Geometric (PyG) when the user asks for node classification, link prediction or graph classification, GCN, GAT, GraphSAGE or GIN layers, a custom MessagePassing layer, NeighborLoader sampling for large graphs, HeteroData, or a graph dataset from their own edges.
---

# Build graph neural networks with PyG

Graph tasks leak more easily than tabular tasks. Message passing reads the edges, so a test edge or a test label that stays in the training graph inflates the score. Define the task and the split first. Then build the model.

## 1. Define the task and the split

| Task | Split | Leak to avoid |
|---|---|---|
| Node classification, one graph | Node masks (`train_mask`, `val_mask`, `test_mask`) | This is transductive: test nodes are in the graph without labels. For new nodes at inference, train on the subgraph of training nodes only |
| Link prediction | `T.RandomLinkSplit` | Test edges must not be in the `edge_index` used for message passing during training |
| Graph classification | Split the list of graphs | Related graphs (same molecule scaffold, patient or site) must stay in one split |

Report the split unit, the class balance, several seeds and a simple baseline. A baseline is an MLP on node features without edges, or a heuristic such as common neighbors for link prediction.

## 2. Build the Data object correctly

```python
import torch
from torch_geometric.data import Data
import torch_geometric.transforms as T

edge_index = torch.tensor(edge_list, dtype=torch.long).t().contiguous()  # shape [2, E]
data = Data(x=x.float(), edge_index=edge_index, y=y)
data = T.ToUndirected()(data)
data.validate(raise_on_error=True)
```

- `edge_index` has shape `[2, num_edges]` and dtype `long`. An edge list of pairs has shape `[num_edges, 2]`. Transpose it.
- For an undirected graph, store both directions, or apply `T.ToUndirected()`.
- Node IDs must run from 0 to `num_nodes - 1`. Map raw IDs to this range first.
- Check `data.has_isolated_nodes()` and `data.has_self_loops()`.

## 3. Choose the layer

| Need | Layer |
|---|---|
| Baseline, homophilous graph | `GCNConv` |
| Large graph, inductive, sampling | `SAGEConv` |
| Learned neighbor weights | `GATConv` or `GATv2Conv` (concatenated heads multiply the output size) |
| Graph classification, expressive | `GINConv` with an MLP, then `global_add_pool` |
| Edge features | `GINEConv`, `GATConv(edge_dim=...)`, `TransformerConv` |

Start with two layers. More layers often oversmooth node features. For graph tasks, pool with `global_mean_pool(x, batch)` or `global_add_pool`. Use `-1` as the input size for lazy initialization, then run one forward pass under `torch.no_grad()` before you create the optimizer.

## 4. Train node classification

```python
from torch_geometric.nn import GCNConv
import torch.nn.functional as F

class GCN(torch.nn.Module):
    def __init__(self, d_in, d_hid, d_out):
        super().__init__()
        self.c1, self.c2 = GCNConv(d_in, d_hid), GCNConv(d_hid, d_out)
    def forward(self, x, edge_index):
        x = F.dropout(F.relu(self.c1(x, edge_index)), p=0.5, training=self.training)
        return self.c2(x, edge_index)

for epoch in range(200):
    model.train(); opt.zero_grad()
    out = model(data.x, data.edge_index)
    F.cross_entropy(out[data.train_mask], data.y[data.train_mask]).backward(); opt.step()
```

Compute the loss on `train_mask` only. Choose the checkpoint on `val_mask`. Evaluate `test_mask` one time at the end.

## 5. Train link prediction

Use `T.RandomLinkSplit(num_val=0.1, num_test=0.1, is_undirected=True, add_negative_train_samples=False)`. It returns three Data objects. Each has an `edge_index` for message passing and `edge_label_index` with `edge_label` for supervision. Encode with the `edge_index` of the split, score pairs from `edge_label_index`, and sample new negatives every epoch with `negative_sampling`. Report AUC and average precision, or Hits@K for ranking. See [link prediction and scaling](references/link-prediction-and-scaling.md) for the full loop.

## 6. Scale to large graphs

When full-batch training runs out of memory, use `NeighborLoader(data, num_neighbors=[15, 10], batch_size=1024, input_nodes=data.train_mask)`. Keep `len(num_neighbors)` equal to the number of layers. Only the first `batch.batch_size` rows of the output are seed nodes. Slice predictions and labels with `[:batch.batch_size]`. See [link prediction and scaling](references/link-prediction-and-scaling.md) for other loaders and for heterogeneous graphs.

## 7. Verify

1. Check one batch: shapes, dtypes, and that labels are in range.
2. Overfit a small subset. The loss must go near zero.
3. Compare with the baseline from step 1. If the GNN does not beat an MLP, the edges add little.
4. Run at least three seeds and report the mean and the standard deviation.
