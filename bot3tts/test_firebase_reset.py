import sys
import os
import io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

# Add the project root to Python path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from firebase_config import FIREBASE_CONFIG

def test_firebase_config():
    print("🧪 Testing Firebase Configuration...")
    
    # Check all required keys
    required_keys = ['apiKey', 'authDomain', 'databaseURL', 'projectId', 'storageBucket', 'messagingSenderId', 'appId']
    
    missing_keys = []
    for key in required_keys:
        if key not in FIREBASE_CONFIG or not FIREBASE_CONFIG[key]:
            missing_keys.append(key)
        else:
            print(f"✅ {key}: {FIREBASE_CONFIG[key][:20]}..." if len(str(FIREBASE_CONFIG[key])) > 20 else f"✅ {key}: {FIREBASE_CONFIG[key]}")
    
    if missing_keys:
        print(f"❌ Missing keys: {missing_keys}")
        return False
    else:
        print("✅ All Firebase configuration keys are present and valid!")
        return True

if __name__ == "__main__":
    test_firebase_config()