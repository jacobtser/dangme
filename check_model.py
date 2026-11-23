# check_model.py
import torch
import sys
import io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
from pathlib import Path

# Add the current directory to path
sys.path.insert(0, str(Path.cwd()))

# Define Vocabulary class for checkpoint deserialization
class Vocabulary:
    def __init__(self, word2idx=None, idx2word=None, vocab_size=None):
        self.word2idx = word2idx or {}
        self.idx2word = idx2word or {}
    @property
    def vocab_size(self):
        return len(self.word2idx)

# Now load the checkpoint
try:
    model_paths = [
        'models_professional/best_translator.pt',
        'checkpoints/best.pt',
    ]
    model_path = None
    for p in model_paths:
        if Path(p).exists():
            model_path = p
            break
    if model_path is None:
        raise FileNotFoundError(f"No checkpoint found at {model_paths}")
    
    checkpoint = torch.load(model_path, map_location='cpu', weights_only=False)
    print(f"✅ Checkpoint loaded from {model_path}!")
    print(f"Epoch: {checkpoint.get('epoch', 'unknown')}")
    print(f"Val Loss: {checkpoint.get('val_loss', 'unknown')}")
    
    # Check model architecture
    if 'model_state_dict' in checkpoint:
        keys = list(checkpoint['model_state_dict'].keys())
        print(f"\nModel state dict keys (first 5): {keys[:5]}")
        
        # Check layer sizes to determine architecture
        for key in keys:
            if 'linear1.weight' in key:
                print(f"  {key}: {checkpoint['model_state_dict'][key].shape}")
            if 'linear2.weight' in key:
                print(f"  {key}: {checkpoint['model_state_dict'][key].shape}")
            if 'encoder.layers.0' in key and 'self_attn' in key:
                print(f"  {key}: {checkpoint['model_state_dict'][key].shape}")
    
except Exception as e:
    print(f"❌ Error loading checkpoint: {str(e)}")
    import traceback
    traceback.print_exc()