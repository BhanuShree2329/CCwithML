"""
Sequence classifier over a fixed window of landmark frames.

Input:  (batch, WINDOW_SIZE, FRAME_FEATURE_DIM)
Output: (batch, num_classes) logits

Two interchangeable backbones (config.MODEL_TYPE):
  - "transformer": a small Transformer encoder with learned positional
    embeddings, mean-pooled over time. Generally the stronger option once
    you have a few thousand clips (WLASL300+).
  - "bilstm": a bidirectional LSTM, mean-pooled over time. Trains faster
    and is more forgiving on small subsets (WLASL100).
"""

import math

import torch
import torch.nn as nn

import config


class PositionalEncoding(nn.Module):
    def __init__(self, dim: int, max_len: int = 512):
        super().__init__()
        pe = torch.zeros(max_len, dim)
        position = torch.arange(0, max_len, dtype=torch.float32).unsqueeze(1)
        div_term = torch.exp(torch.arange(0, dim, 2).float() * (-math.log(10000.0) / dim))
        pe[:, 0::2] = torch.sin(position * div_term)
        pe[:, 1::2] = torch.cos(position * div_term)
        self.register_buffer("pe", pe.unsqueeze(0))

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return x + self.pe[:, : x.size(1)]


class TransformerSignClassifier(nn.Module):
    def __init__(self, input_dim: int, num_classes: int):
        super().__init__()
        self.input_proj = nn.Linear(input_dim, config.HIDDEN_DIM)
        self.pos_encoding = PositionalEncoding(config.HIDDEN_DIM, max_len=config.WINDOW_SIZE)
        encoder_layer = nn.TransformerEncoderLayer(
            d_model=config.HIDDEN_DIM,
            nhead=config.NUM_HEADS,
            dim_feedforward=config.HIDDEN_DIM * 4,
            dropout=config.DROPOUT,
            batch_first=True,
        )
        self.encoder = nn.TransformerEncoder(encoder_layer, num_layers=config.NUM_LAYERS)
        self.norm = nn.LayerNorm(config.HIDDEN_DIM)
        self.classifier = nn.Linear(config.HIDDEN_DIM, num_classes)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        x = self.input_proj(x)
        x = self.pos_encoding(x)
        x = self.encoder(x)
        x = self.norm(x.mean(dim=1))  # mean pool over time
        return self.classifier(x)


class BiLSTMSignClassifier(nn.Module):
    def __init__(self, input_dim: int, num_classes: int):
        super().__init__()
        self.lstm = nn.LSTM(
            input_size=input_dim,
            hidden_size=config.HIDDEN_DIM,
            num_layers=config.NUM_LAYERS,
            dropout=config.DROPOUT if config.NUM_LAYERS > 1 else 0.0,
            batch_first=True,
            bidirectional=True,
        )
        self.norm = nn.LayerNorm(config.HIDDEN_DIM * 2)
        self.classifier = nn.Linear(config.HIDDEN_DIM * 2, num_classes)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        out, _ = self.lstm(x)
        pooled = self.norm(out.mean(dim=1))
        return self.classifier(pooled)


def build_model(num_classes: int) -> nn.Module:
    if config.MODEL_TYPE == "transformer":
        return TransformerSignClassifier(config.FRAME_FEATURE_DIM, num_classes)
    elif config.MODEL_TYPE == "bilstm":
        return BiLSTMSignClassifier(config.FRAME_FEATURE_DIM, num_classes)
    raise ValueError(f"Unknown MODEL_TYPE: {config.MODEL_TYPE}")
