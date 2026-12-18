# Trainer and callbacks

## DataModule skeleton

```python
import lightning as L
import torch
from torch.utils.data import DataLoader, TensorDataset

class TabularDataModule(L.LightningDataModule):
    def __init__(self, X, y, groups, batch_size=64, seed=0):
        super().__init__()
        self.X, self.y, self.groups = X, y, groups
        self.batch_size, self.seed = batch_size, seed

    def setup(self, stage=None):
        if hasattr(self, "train_ds"):
            return
        g = torch.Generator().manual_seed(self.seed)
        uniq = torch.unique(self.groups)
        perm = uniq[torch.randperm(len(uniq), generator=g)]
        n = len(perm)
        tr, va = perm[: int(0.7 * n)], perm[int(0.7 * n): int(0.85 * n)]
        idx_tr = torch.isin(self.groups, tr)
        idx_va = torch.isin(self.groups, va)
        idx_te = ~(idx_tr | idx_va)
        mean, std = self.X[idx_tr].mean(0), self.X[idx_tr].std(0) + 1e-8
        norm = lambda m: TensorDataset((self.X[m] - mean) / std, self.y[m])
        self.train_ds, self.val_ds, self.test_ds = norm(idx_tr), norm(idx_va), norm(idx_te)

    def train_dataloader(self):
        return DataLoader(self.train_ds, batch_size=self.batch_size, shuffle=True)

    def val_dataloader(self):
        return DataLoader(self.val_ds, batch_size=self.batch_size)

    def test_dataloader(self):
        return DataLoader(self.test_ds, batch_size=self.batch_size)
```

The split is by group and the normalization uses training rows only.

## Trainer flags

| Flag | Use |
|---|---|
| `max_epochs`, `max_steps`, `max_time` | Stop conditions |
| `accelerator="auto"`, `devices="auto"` | Pick the hardware |
| `precision` | `"32-true"`, `"16-mixed"`, `"bf16-mixed"`, `"bf16-true"` |
| `deterministic=True` | Deterministic algorithms where PyTorch has them |
| `accumulate_grad_batches` | Larger effective batch |
| `gradient_clip_val` | Clip the gradient norm |
| `val_check_interval`, `check_val_every_n_epoch` | Validation frequency |
| `limit_train_batches`, `limit_val_batches` | Short runs for checks |
| `fast_dev_run`, `overfit_batches` | Debug runs |
| `log_every_n_steps` | Logging frequency |
| `num_sanity_val_steps` | Validation batches before training (default 2) |

## Callbacks

| Callback | Note |
|---|---|
| `ModelCheckpoint(monitor=..., mode=..., save_top_k=..., save_last=True)` | Keep the best and the last checkpoint |
| `EarlyStopping(monitor=..., mode=..., patience=...)` | Patience counts validation checks, not epochs |
| `LearningRateMonitor(logging_interval="step")` | Logs the scheduler value |
| `RichProgressBar`, `TQDMProgressBar` | Progress output |
| `StochasticWeightAveraging(swa_lrs=...)` | Weight averaging near the end |

## Schedulers

Return a dict from `configure_optimizers` for a step-based schedule:

```python
def configure_optimizers(self):
    opt = torch.optim.AdamW(self.parameters(), lr=self.hparams.lr)
    sched = torch.optim.lr_scheduler.OneCycleLR(
        opt, max_lr=self.hparams.lr, total_steps=self.trainer.estimated_stepping_batches)
    return {"optimizer": opt, "lr_scheduler": {"scheduler": sched, "interval": "step"}}
```

For `ReduceLROnPlateau`, add `"monitor": "val_loss"` to the scheduler dict.

## Loggers

`CSVLogger("logs")` and `TensorBoardLogger("logs")` work offline. `WandbLogger` and `MLFlowLogger` need their packages and may need credentials. Pass `logger=` to the Trainer.

## Strategies

| Strategy | Use |
|---|---|
| `"auto"` | One device |
| `"ddp"` | Several GPUs, model fits on one GPU |
| `"fsdp"` | Model does not fit on one GPU |
| `"deepspeed_stage_2"` | DeepSpeed with sharded optimizer states |

In notebooks, use `strategy="ddp_notebook"`. Plain DDP needs a script.

## Checkpoints

- `Model.load_from_checkpoint(path)` rebuilds the module from the saved hyperparameters.
- `trainer.fit(model, datamodule=dm, ckpt_path=path)` resumes optimizer, scheduler and loop state.
- Load checkpoints only from trusted sources. They are pickle files.
