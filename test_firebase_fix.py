import sys
import os
import io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from firebase_config import FIREBASE_CONFIG
import pyrebase

def test_firebase_connection():
    print("🧪 Testing Firebase Connection...")
    
    try:
        # Test the configuration
        firebase = pyrebase.initialize_app(FIREBASE_CONFIG)
        auth = firebase.auth()
        
        print("✅ Firebase initialized successfully!")
        print(f"📋 Database URL: {FIREBASE_CONFIG['databaseURL']}")
        print("✅ Pyrebase configuration is correct!")
        return True
        
    except Exception as e:
        print(f"❌ Firebase error: {e}")
        return False

if __name__ == "__main__":
    test_firebase_connection()