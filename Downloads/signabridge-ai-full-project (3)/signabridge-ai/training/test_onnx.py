import numpy as np
import onnxruntime as ort

session = ort.InferenceSession("gesture_classifier.onnx")

# Load one sample from your dataset
x = np.load("data/x_output.npy")

# Take first sample and reshape from (30,75,2) -> (30,150)
sample = x[0].reshape(30, 150).astype(np.float32)

# Add batch dimension: (30,150) -> (1,30,150)
sample = np.expand_dims(sample, axis=0)

output = session.run(None, {"input": sample})[0]

print("Input shape:", sample.shape)
print("Output shape:", output.shape)
print("Predicted class:", output.argmax(axis=1)[0])