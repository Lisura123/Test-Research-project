"""
Dummy federated-learning update dataset (Member 4 -> Member 3)
--------------------------------------------------------------
Each ESP32 site trains the SAME small TinyML MLP locally on its own sensor rows
(from pv_fault_dataset.csv) and sends only the model update (delta W) + metadata.
The server (Member 3) aggregates with FedAvg (weighted by num_samples) and
publishes a new global model version, which the devices download via OTA.

Model: 8 inputs -> 16 hidden (ReLU) -> 5 classes (softmax) = 229 parameters.

Outputs
  fl_client_updates.csv      one row per client per round (what you send)
  fl_weight_updates.jsonl    the actual delta W per update (float + INT8 version)
  fl_global_models.csv       one row per round (what Member 3 sends back)
  fl_global_model_final.json final global weights + input scaler + labels
"""
import json
import numpy as np
import pandas as pd

RNG = np.random.default_rng(7)
FEATURES = ["voltage_v", "current_ma", "power_mw", "panel_temp1_c", "panel_temp2_c",
            "ambient_temp_c", "irradiance_lux", "dust_vo_v"]
LABELS = ["NORMAL", "PARTIAL_SHADING", "DUST", "OPEN_CIRCUIT", "SHORT_CIRCUIT"]
HIDDEN = 16
ROUNDS = 20
LOCAL_EPOCHS = 3
LR = 0.05
BATCH = 32
DROPOUT_PROB = 0.12          # chance a device misses a round (offline / low battery)

# Six ESP32 sites with non-IID data (each site sees some faults more than others)
CLIENTS = {
    "ESP32-SITE-A": {"NORMAL": .45, "PARTIAL_SHADING": .25, "DUST": .15, "OPEN_CIRCUIT": .10, "SHORT_CIRCUIT": .05},
    "ESP32-SITE-B": {"NORMAL": .40, "PARTIAL_SHADING": .05, "DUST": .40, "OPEN_CIRCUIT": .10, "SHORT_CIRCUIT": .05},
    "ESP32-SITE-C": {"NORMAL": .35, "PARTIAL_SHADING": .15, "DUST": .10, "OPEN_CIRCUIT": .25, "SHORT_CIRCUIT": .15},
    "ESP32-SITE-D": {"NORMAL": .50, "PARTIAL_SHADING": .30, "DUST": .05, "OPEN_CIRCUIT": .05, "SHORT_CIRCUIT": .10},
    "ESP32-SITE-E": {"NORMAL": .30, "PARTIAL_SHADING": .10, "DUST": .20, "OPEN_CIRCUIT": .10, "SHORT_CIRCUIT": .30},
    "ESP32-SITE-F": {"NORMAL": .40, "PARTIAL_SHADING": .20, "DUST": .20, "OPEN_CIRCUIT": .15, "SHORT_CIRCUIT": .05},
}


# ---------- tiny numpy MLP ----------
def init_params():
    return {
        "W1": RNG.normal(0, np.sqrt(2 / len(FEATURES)), (len(FEATURES), HIDDEN)),
        "b1": np.zeros(HIDDEN),
        "W2": RNG.normal(0, np.sqrt(2 / HIDDEN), (HIDDEN, len(LABELS))),
        "b2": np.zeros(len(LABELS)),
    }


def forward(p, X):
    h = np.maximum(0, X @ p["W1"] + p["b1"])
    z = h @ p["W2"] + p["b2"]
    z -= z.max(1, keepdims=True)
    e = np.exp(z)
    return h, e / e.sum(1, keepdims=True)


def evaluate(p, X, y):
    _, prob = forward(p, X)
    loss = -np.log(prob[np.arange(len(y)), y] + 1e-9).mean()
    return float(loss), float((prob.argmax(1) == y).mean())


def local_train(p, X, y):
    p = {k: v.copy() for k, v in p.items()}
    for _ in range(LOCAL_EPOCHS):
        idx = RNG.permutation(len(y))
        for s in range(0, len(y), BATCH):
            b = idx[s:s + BATCH]
            h, prob = forward(p, X[b])
            g = prob.copy()
            g[np.arange(len(b)), y[b]] -= 1
            g /= len(b)
            dh = (g @ p["W2"].T) * (h > 0)
            p["W2"] -= LR * h.T @ g
            p["b2"] -= LR * g.sum(0)
            p["W1"] -= LR * X[b].T @ dh
            p["b1"] -= LR * dh.sum(0)
    return p


def quantize_int8(arr):
    scale = float(np.abs(arr).max() / 127) if np.abs(arr).max() > 0 else 1.0
    return np.clip(np.round(arr / scale), -127, 127).astype(int), scale


# ---------- data ----------
def sample_client(df, mix, n):
    parts = []
    for lab, frac in mix.items():
        pool = df[df.label == lab]
        k = max(5, int(n * frac))
        parts.append(pool.sample(k, random_state=int(RNG.integers(1e9))))
    return pd.concat(parts)


def main():
    df = pd.read_csv("pv_fault_dataset.csv")
    # Held-out runs = server-side validation set (never used for local training)
    runs = df.run_id.unique()
    val_runs = set(RNG.choice(runs, size=len(runs) // 5, replace=False))
    val = df[df.run_id.isin(val_runs)]
    train = df[~df.run_id.isin(val_runs)]

    # Shared, pre-agreed scaler (sent to devices with model v1.0)
    mu, sd = train[FEATURES].mean().values, train[FEATURES].std().values
    to_x = lambda d: ((d[FEATURES].values - mu) / sd).astype(np.float32)
    to_y = lambda d: d.label.map(LABELS.index).values
    Xv, yv = to_x(val), to_y(val)

    client_data = {}
    for cid, mix in CLIENTS.items():
        n = int(RNG.integers(250, 520))
        d = sample_client(train, mix, n)
        client_data[cid] = (to_x(d), to_y(d), d.label.value_counts().to_dict())

    g = init_params()
    t = pd.Timestamp("2026-09-10 00:00:00")
    upd_rows, glob_rows, deltas = [], [], []
    history = {"v1.0": {k: v.round(6).tolist() for k, v in g.items()}}
    vl, va = evaluate(g, Xv, yv)
    glob_rows.append(dict(round_id=0, global_model_version="v1.0", aggregation="init",
                          clients_selected=0, clients_received=0, total_samples=0,
                          global_val_loss=round(vl, 4), global_val_accuracy=round(va, 4),
                          mean_update_l2_norm=None, published_at=t, model_size_int8_bytes=229))

    for r in range(1, ROUNDS + 1):
        base = f"v1.{r - 1}"
        t += pd.Timedelta(hours=6)
        received, weights = [], []
        for cid, (X, y, counts) in client_data.items():
            upd_id = f"R{r:02d}-{cid[-1]}"
            if RNG.random() < DROPOUT_PROB:
                upd_rows.append(dict(update_id=upd_id, round_id=r, client_id=cid,
                                     base_model_version=base, status="DROPPED",
                                     num_samples=len(y)))
                continue
            loss_b, acc_b = evaluate(g, X, y)
            local = local_train(g, X, y)
            loss_a, acc_a = evaluate(local, X, y)
            delta = {k: local[k] - g[k] for k in g}
            flat = np.concatenate([v.ravel() for v in delta.values()])
            q, scale = quantize_int8(flat)
            sent = t + pd.Timedelta(minutes=int(RNG.integers(5, 240)))
            upd_rows.append(dict(
                update_id=upd_id, round_id=r, client_id=cid, base_model_version=base,
                status="RECEIVED", num_samples=len(y), local_epochs=LOCAL_EPOCHS,
                batch_size=BATCH, learning_rate=LR,
                local_loss_before=round(loss_b, 4), local_loss_after=round(loss_a, 4),
                local_accuracy_before=round(acc_b, 4), local_accuracy_after=round(acc_a, 4),
                delta_l2_norm=round(float(np.linalg.norm(flat)), 5),
                delta_int8_scale=round(scale, 8), payload_bytes=len(q) + 4 + 64,
                train_time_ms=int(len(y) * LOCAL_EPOCHS * RNG.uniform(0.9, 1.6)),
                class_counts=json.dumps(counts), sent_at=sent))
            deltas.append(dict(update_id=upd_id, round_id=r, client_id=cid,
                               base_model_version=base,
                               delta={k: np.round(v, 6).tolist() for k, v in delta.items()},
                               delta_int8=q.tolist(), int8_scale=scale))
            received.append(delta)
            weights.append(len(y))

        if received:  # FedAvg
            w = np.array(weights) / sum(weights)
            for k in g:
                g[k] = g[k] + sum(wi * d[k] for wi, d in zip(w, received))
        history[f"v1.{r}"] = {k: v.round(6).tolist() for k, v in g.items()}
        vl, va = evaluate(g, Xv, yv)
        norms = [r_["delta_l2_norm"] for r_ in upd_rows if r_["round_id"] == r and r_["status"] == "RECEIVED"]
        glob_rows.append(dict(round_id=r, global_model_version=f"v1.{r}", aggregation="FedAvg",
                              clients_selected=len(CLIENTS), clients_received=len(received),
                              total_samples=sum(weights), global_val_loss=round(vl, 4),
                              global_val_accuracy=round(va, 4),
                              mean_update_l2_norm=round(float(np.mean(norms)), 5) if norms else None,
                              published_at=t + pd.Timedelta(hours=5), model_size_int8_bytes=229))

    ud = pd.DataFrame(upd_rows)
    for col in ["local_epochs", "batch_size", "payload_bytes", "train_time_ms"]:
        ud[col] = ud[col].astype("Int64")
    ud.to_csv("fl_client_updates.csv", index=False)
    pd.DataFrame(glob_rows).to_csv("fl_global_models.csv", index=False)
    with open("fl_weight_updates.jsonl", "w") as f:
        for d in deltas:
            f.write(json.dumps(d) + "\n")
    with open("fl_global_model_final.json", "w") as f:
        json.dump(dict(version=f"v1.{ROUNDS}", architecture=f"{len(FEATURES)}-{HIDDEN}-{len(LABELS)} MLP",
                       features=FEATURES, labels=LABELS,
                       scaler_mean=mu.round(6).tolist(), scaler_std=sd.round(6).tolist(),
                       weights={k: np.round(v, 6).tolist() for k, v in g.items()}), f, indent=1)
    with open("fl_global_model_history.json", "w") as f:
        json.dump(dict(features=FEATURES, labels=LABELS, scaler_mean=mu.round(6).tolist(),
                       scaler_std=sd.round(6).tolist(), versions=history), f)
    print(pd.DataFrame(glob_rows)[["round_id", "clients_received", "global_val_accuracy"]].to_string(index=False))


if __name__ == "__main__":
    main()
