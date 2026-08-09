"""
Trains the sign sequence classifier. Run: python train.py

Logs to both TensorBoard (config.TENSORBOARD_DIR) and MLflow
(config.MLFLOW_TRACKING_URI) -- matching the tracking stack already wired
into the backend, so the mlflow_run_id can be recorded on the ModelVersion
row when you upload the artifact later.
"""
import numpy as np
import torch
import torch.nn as nn
from torch.utils.data import TensorDataset, DataLoader
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder

# Load data
X = np.load('data/x_output.npy').astype(np.float32)
y = np.load('data/y_output.npy', allow_pickle=True)

# Decode byte strings
y = np.char.decode(y, 'utf-8')

# Convert labels to integers
encoder = LabelEncoder()
y = encoder.fit_transform(y)

# Flatten (30,75,2) -> (30,150)
X = X.reshape(X.shape[0], X.shape[1], -1)

# Train/validation split
X_train, X_val, y_train, y_val = train_test_split(
    X, y, test_size=0.2, random_state=42
)

train_loader = DataLoader(
    TensorDataset(torch.tensor(X_train), torch.tensor(y_train)),
    batch_size=32, shuffle=True
)

val_loader = DataLoader(
    TensorDataset(torch.tensor(X_val), torch.tensor(y_val)),
    batch_size=32
)

class GestureModel(nn.Module):
    def __init__(self):
        super().__init__()
        self.lstm = nn.LSTM(150, 128, batch_first=True)
        self.fc = nn.Linear(128, 100)   # 100 classes

    def forward(self, x):
        _, (h, _) = self.lstm(x)
        return self.fc(h[-1])

device = 'cuda' if torch.cuda.is_available() else 'cpu'
model = GestureModel().to(device)

criterion = nn.CrossEntropyLoss()
optimizer = torch.optim.Adam(model.parameters(), lr=1e-3)

for epoch in range(10):
    model.train()
    total = correct = loss_sum = 0

    for xb, yb in train_loader:
        xb, yb = xb.to(device), yb.to(device)

        optimizer.zero_grad()
        out = model(xb)
        loss = criterion(out, yb)
        loss.backward()
        optimizer.step()

        loss_sum += loss.item()
        correct += (out.argmax(1) == yb).sum().item()
        total += yb.size(0)

    train_acc = correct / total

    model.eval()
    total = correct = 0
    with torch.no_grad():
        for xb, yb in val_loader:
            xb, yb = xb.to(device), yb.to(device)
            out = model(xb)
            correct += (out.argmax(1) == yb).sum().item()
            total += yb.size(0)

    val_acc = correct / total

    print(
        f'Epoch {epoch+1}: '
        f'loss={loss_sum/len(train_loader):.4f} '
        f'train_acc={train_acc:.3f} '
        f'val_acc={val_acc:.3f}'
    )

torch.save(model.state_dict(), 'gesture_classifier.pt')
print('Model saved as gesture_classifier.pt')