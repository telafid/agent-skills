---
name: pytorch-lightning
description: Structure and train PyTorch models with Lightning when the user asks to write a LightningModule or LightningDataModule, configure a Trainer, add ModelCheckpoint or EarlyStopping callbacks, log metrics, use mixed precision or DDP, or make a training run reproducible.
---

# Train models with PyTorch Lightning

Lightning removes the training loop, but it does not choose the split, the monitored metric or the checkpoint for you. Write a small module, prove the plumbing on CPU, and then scale.

## 1. Check the setup

1. Use `import lightning as L` with the `lightning` package. The older `pytorch_lightning` package has its own classes. Do not mix the two namespaces in one project.
2. Print `lightning.__version__` and `torch.__version__`. Record them with the results.
3. Find the unit of independence in the data. Split by that unit before any normalization or augmentation.

## 2. Write the LightningModule

```python
import lightning as L
import torch
import torch.nn.functional as F
from torchmetrics.classification import MulticlassF1Score

class Classifier(L.LightningModule):
    def __init__(self, in_dim: int, n_classes: int, lr: float = 1e-3):
        super().__init__()
        self.save_hyperparameters()
        self.net = torch.nn.Sequential(torch.nn.Linear(in_dim, 128), torch.nn.ReLU(),
                                       torch.nn.Linear(128, n_classes))
        self.val_f1 = MulticlassF1Score(num_classes=n_classes, average="macro")

    def forward(self, x):
        return self.net(x)

    def training_step(self, batch, batch_idx):
        x, y = batch
        loss = F.cross_entropy(self(x), y)
        self.log("train_loss", loss, on_step=True, on_epoch=True)
        return loss

    def validation_step(self, batch, batch_idx):
        x, y = batch
        logits = self(x)
        self.log("val_loss", F.cross_entropy(logits, y), prog_bar=True, sync_dist=True)
        self.val_f1(logits, y)
        self.log("val_f1", self.val_f1, prog_bar=True)

    def configure_optimizers(self):
        return torch.optim.AdamW(self.parameters(), lr=self.hparams.lr)
```

Rules for the module:

- Call `self.save_hyperparameters()` so that `load_from_checkpoint` can rebuild the model.
- Do not call `.cuda()` or `.to(device)`. Create new tensors on `self.device`. Register constant tensors with `register_buffer`.
- Log every metric that a callback monitors, with the exact same name.
- Use `torchmetrics` objects for epoch metrics. They accumulate across batches and devices. A mean of batch means is wrong when the last batch is smaller.
- Return the loss from `training_step`. Do not call `backward()` or `optimizer.step()` in automatic optimization.

## 3. Put data in a LightningDataModule

Download in `prepare_data`, which runs on one process. Split and build datasets in `setup(stage)`, which runs on every process. Fit normalization statistics on the training split only. Use a seeded `torch.Generator` for `random_split`. See [Trainer and callbacks](references/trainer-and-callbacks.md) for a DataModule skeleton.

## 4. Configure the Trainer

```python
from lightning.pytorch.callbacks import EarlyStopping, ModelCheckpoint

L.seed_everything(42, workers=True)
ckpt = ModelCheckpoint(monitor="val_f1", mode="max", save_top_k=1)
trainer = L.Trainer(
    max_epochs=50, accelerator="auto", devices="auto",
    precision="bf16-mixed" if torch.cuda.is_available() and torch.cuda.is_bf16_supported() else "32-true",
    deterministic=True,
    callbacks=[ckpt, EarlyStopping(monitor="val_f1", mode="max", patience=5)],
)
trainer.fit(model, datamodule=dm)
trainer.test(model, datamodule=dm, ckpt_path="best")
```

- Call `L.seed_everything(seed, workers=True)` before you build the model and the data.
- Set `mode` to match the metric: `"min"` for a loss, `"max"` for a score.
- Test with `ckpt_path="best"`. Without it, `test` uses the last weights, not the best ones.
- Let `precision=` handle mixed precision. Do not cast the model by hand.
- Set gradient clipping with `gradient_clip_val`, not inside `training_step`.

## 5. Verify before a long run

1. Run `L.Trainer(fast_dev_run=True)`. It runs one batch of each loop and finds wiring bugs. It disables checkpoints and loggers.
2. Run `overfit_batches=1` or a small subset. The training loss must go near zero. If not, the model or the loss has a bug.
3. Check that the loss is finite and that the parameters change after one step.
4. Run the full fit two times with the same seed on the same hardware. Compare the metrics. Then run three or more seeds and report the mean and the spread.
5. Print `ckpt.best_model_path` and `ckpt.best_model_score` in the report.

## 6. Scale out

Move to more devices only after the single device run works. Use `strategy="ddp"` for multi-GPU on one node. Use FSDP when the model does not fit on one GPU. With DDP, set `sync_dist=True` on logged values, and remember that the effective batch size is the per-device batch times the device count. See [Trainer and callbacks](references/trainer-and-callbacks.md) for flags, loggers and strategies.
