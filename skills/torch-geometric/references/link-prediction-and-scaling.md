# Link prediction and scaling

## Link prediction loop

```python
import torch
import torch.nn.functional as F
import torch_geometric.transforms as T
from sklearn.metrics import average_precision_score, roc_auc_score
from torch_geometric.nn import SAGEConv
from torch_geometric.utils import negative_sampling

split = T.RandomLinkSplit(num_val=0.1, num_test=0.1, is_undirected=True,
                          add_negative_train_samples=False)
train_data, val_data, test_data = split(data)

class Encoder(torch.nn.Module):
    def __init__(self, d_in, d_hid):
        super().__init__()
        self.c1, self.c2 = SAGEConv(d_in, d_hid), SAGEConv(d_hid, d_hid)
    def forward(self, x, edge_index):
        return self.c2(F.relu(self.c1(x, edge_index)), edge_index)

def score(z, pairs):
    return (z[pairs[0]] * z[pairs[1]]).sum(-1)

def train_step(model, opt):
    model.train(); opt.zero_grad()
    z = model(train_data.x, train_data.edge_index)
    pos = train_data.edge_label_index
    neg = negative_sampling(train_data.edge_index, num_nodes=train_data.num_nodes,
                            num_neg_samples=pos.size(1))
    logits = torch.cat([score(z, pos), score(z, neg)])
    labels = torch.cat([torch.ones(pos.size(1)), torch.zeros(neg.size(1))])
    loss = F.binary_cross_entropy_with_logits(logits, labels)
    loss.backward(); opt.step()
    return loss.item()

@torch.no_grad()
def evaluate(model, d):
    model.eval()
    z = model(d.x, d.edge_index)
    p = score(z, d.edge_label_index).sigmoid().cpu()
    y = d.edge_label.cpu()
    return roc_auc_score(y, p), average_precision_score(y, p)
```

Rules:

- Use `d.edge_index` of each split for message passing. In `val_data` and `test_data` it holds only training edges, so the target edges stay hidden.
- Val and test splits include negatives from `RandomLinkSplit`. Train negatives are sampled each epoch.
- Random negatives are easy. Report the negative sampling rule. For ranking tasks, report Hits@K or MRR against many negatives per positive.
- For time-stamped edges, split by time instead of at random.

## Loaders for large graphs

| Loader | Use |
|---|---|
| `NeighborLoader` | Node tasks, sample a fixed fan-out per layer |
| `LinkNeighborLoader` | Link tasks, sample around the endpoints of `edge_label_index` |
| `ClusterLoader` with `ClusterData` | Partition the graph, train on clusters |
| `GraphSAINTRandomWalkSampler` | Subgraph sampling with normalization |
| `DataLoader` from `torch_geometric.loader` | Many small graphs, batches them into one disjoint graph |

Use `num_workers` and `persistent_workers=True` when sampling is the bottleneck. Profile first.

## Heterogeneous graphs

```python
from torch_geometric.data import HeteroData
from torch_geometric.nn import SAGEConv, to_hetero

data = HeteroData()
data["user"].x = user_x
data["item"].x = item_x
data["user", "buys", "item"].edge_index = buys
data = T.ToUndirected()(data)  # adds reverse edge types

class GNN(torch.nn.Module):
    def __init__(self, d):
        super().__init__()
        self.c1, self.c2 = SAGEConv((-1, -1), d), SAGEConv((-1, -1), d)
    def forward(self, x, edge_index):
        return self.c2(F.relu(self.c1(x, edge_index)), edge_index)

model = to_hetero(GNN(64), data.metadata(), aggr="sum")
```

- Add reverse edges so that every node type receives messages.
- Do not add self loops between different node types. Use skip connections instead.
- Run one forward pass under `torch.no_grad()` to initialize lazy layers.

## Custom MessagePassing

Subclass `MessagePassing(aggr="add")`. Implement `message(self, x_j, ...)` and call `self.propagate(edge_index, x=x)` in `forward`. Suffix `_i` means the target node and `_j` means the source node.
