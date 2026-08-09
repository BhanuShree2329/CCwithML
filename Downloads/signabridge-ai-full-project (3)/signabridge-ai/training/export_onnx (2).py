import torch
import torch.nn as nn

class GestureModel(nn.Module):
    def __init__(self):
        super().__init__()
        self.lstm = nn.LSTM(150, 128, batch_first=True)
        self.fc = nn.Linear(128, 100)

    def forward(self, x):
        _, (h, _) = self.lstm(x)
        return self.fc(h[-1])

model = GestureModel()
model.load_state_dict(torch.load('gesture_classifier.pt', map_location='cpu'))
model.eval()

dummy = torch.randn(1, 30, 150)

torch.onnx.export(
    model,
    dummy,
    'gesture_classifier.onnx',
    input_names=['input'],
    output_names=['output'],
    dynamic_axes={
        'input': {0: 'batch'},
        'output': {0: 'batch'}
    },
    opset_version=17,
    dynamo=False
)

print('Exported gesture_classifier.onnx successfully')