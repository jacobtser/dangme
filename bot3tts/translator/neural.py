import torch
import torch.nn as nn
import os
import sys
from collections import Counter

class SimpleTokenizer:
    def __init__(self):
        self.word2idx = {'<PAD>': 0, '<SOS>': 1, '<EOS>': 2, '<UNK>': 3}
        self.idx2word = {0: '<PAD>', 1: '<SOS>', 2: '<EOS>', 3: '<UNK>'}
        self.vocab_size = 4
        
    def build_vocab(self, sentences, max_vocab=5000):
        words = []
        for sent in sentences:
            words.extend(sent.lower().split())
        word_counts = Counter(words)
        for word, _ in word_counts.most_common(max_vocab):
            if word not in self.word2idx:
                idx = len(self.word2idx)
                self.word2idx[word] = idx
                self.idx2word[idx] = word
        self.vocab_size = len(self.word2idx)
        
    def encode(self, sentence, max_len=20):
        words = sentence.lower().split()[:max_len-2]
        indices = [self.word2idx.get(w, self.word2idx['<UNK>']) for w in words]
        result = [self.word2idx['<SOS>']] + indices + [self.word2idx['<EOS>']]
        if len(result) < max_len:
            result += [0] * (max_len - len(result))
        else:
            result = result[:max_len]
        return result
    
    def decode(self, indices):
        words = [self.idx2word.get(i, '<UNK>') for i in indices if i not in [0, 1, 2]]
        return ' '.join(words)

# Add to __main__ to satisfy PyTorch's serialization expectations
sys.modules['__main__'].SimpleTokenizer = SimpleTokenizer

class SimpleTransformer(nn.Module):
    def __init__(self, src_vocab, tgt_vocab, d_model=128, n_heads=4, n_layers=3):
        super().__init__()
        self.embedding = nn.Embedding(src_vocab, d_model)
        self.pos_encoding = nn.Parameter(torch.randn(1, 50, d_model)) # Revert to match saved state
        
        encoder_layer = nn.TransformerEncoderLayer(d_model=d_model, nhead=n_heads, batch_first=True, dropout=0.1)
        self.encoder = nn.TransformerEncoder(encoder_layer, num_layers=n_layers)
        
        decoder_layer = nn.TransformerDecoderLayer(d_model=d_model, nhead=n_heads, batch_first=True, dropout=0.1)
        self.decoder = nn.TransformerDecoder(decoder_layer, num_layers=n_layers)
        
        self.output = nn.Linear(d_model, tgt_vocab)
        self.tgt_embedding = nn.Embedding(tgt_vocab, d_model)
        
        # Proper initialization
        self._init_weights()
        
    def _init_weights(self):
        for p in self.parameters():
            if p.dim() > 1:
                nn.init.xavier_uniform_(p)

    def generate_square_subsequent_mask(self, sz):
        mask = (torch.triu(torch.ones(sz, sz)) == 1).transpose(0, 1)
        mask = mask.float().masked_fill(mask == 0, float('-inf')).masked_fill(mask == 1, float(0.0))
        return mask

    def forward(self, src, tgt):
        # Create masks
        tgt_mask = self.generate_square_subsequent_mask(tgt.size(1)).to(tgt.device)
        
        # Source padding mask (to ignore <PAD> tokens)
        src_padding_mask = (src == 0)
        
        src_emb = self.embedding(src) + self.pos_encoding[:, :src.size(1), :]
        memory = self.encoder(src_emb, src_key_padding_mask=src_padding_mask)
        
        tgt_emb = self.tgt_embedding(tgt) + self.pos_encoding[:, :tgt.size(1), :]
        output = self.decoder(tgt_emb, memory, tgt_mask=tgt_mask, memory_key_padding_mask=src_padding_mask)
        return self.output(output)

# Add to __main__ to satisfy PyTorch's serialization expectations
sys.modules['__main__'].SimpleTransformer = SimpleTransformer

class NeuralTranslator:
    def __init__(self, model_path='best_translator.pt'):
        self.device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
        self.model = None
        self.src_tokenizer = None
        self.tgt_tokenizer = None
        
        if os.path.exists(model_path):
            self.load_model(model_path)
        else:
            print(f"⚠️ NeuralTranslator: No trained model found at {model_path}")
    
    def load_model(self, model_path):
        try:
            checkpoint = torch.load(model_path, map_location=self.device, weights_only=False)
            self.src_tokenizer = checkpoint['src_tokenizer']
            self.tgt_tokenizer = checkpoint['tgt_tokenizer']
            
            # Detect pos_encoding size from checkpoint if possible
            d_model = 128
            pos_size = checkpoint['model_state']['pos_encoding'].shape[1]
            
            self.model = SimpleTransformer(
                src_vocab=self.src_tokenizer.vocab_size,
                tgt_vocab=self.tgt_tokenizer.vocab_size,
                d_model=d_model,
                n_heads=4,
                n_layers=3
            )
            # Adjust pos_encoding size to match checkpoint
            if self.model.pos_encoding.shape[1] != pos_size:
                 self.model.pos_encoding = nn.Parameter(torch.randn(1, pos_size, d_model))
                 
            self.model.load_state_dict(checkpoint['model_state'])
            self.model = self.model.to(self.device)
            self.model.eval()
            print(f"✅ Neural translator loaded from {model_path}")
        except Exception as e:
            print(f"❌ Error loading neural model: {e}")
    
    def translate(self, text, max_len=20):
        if self.model is None:
            return None
        
        text = text.lower().strip()
        if not text:
            return ""
            
        indices = self.src_tokenizer.encode(text, max_len=max_len)
        src_tensor = torch.tensor([indices]).to(self.device)
        
        with torch.no_grad():
            src_emb = self.model.embedding(src_tensor) + self.model.pos_encoding[:, :src_tensor.size(1), :]
            memory = self.model.encoder(src_emb)
            
            sos_idx = self.tgt_tokenizer.word2idx['<SOS>']
            eos_idx = self.tgt_tokenizer.word2idx['<EOS>']
            
            tgt_indices = [sos_idx]
            for i in range(max_len):
                tgt_tensor = torch.tensor([tgt_indices]).to(self.device)
                tgt_emb = self.model.tgt_embedding(tgt_tensor) + self.model.pos_encoding[:, :tgt_tensor.size(1), :]
                
                tgt_mask = self.model.generate_square_subsequent_mask(tgt_tensor.size(1)).to(self.device)
                output = self.model.decoder(tgt_emb, memory, tgt_mask=tgt_mask)
                
                next_token_logits = self.model.output(output[0, -1, :])
                next_word = next_token_logits.argmax().item()
                
                print(f"Step {i}: Predicted {next_word} ({self.tgt_tokenizer.idx2word.get(next_word)})")
                
                if next_word == eos_idx:
                    break
                
                tgt_indices.append(next_word)
        
        # Filter out special tokens manually for safety
        result_indices = [idx for idx in tgt_indices if idx not in [sos_idx, eos_idx, 0]]
        translation = self.tgt_tokenizer.decode(result_indices)
        return translation.capitalize() if translation else None
