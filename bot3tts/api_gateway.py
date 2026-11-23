from flask import Flask, request, jsonify
import requests
import json
import time
import os
from datetime import datetime
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)

# API keys loaded from environment variables only
GROQ_API_KEY = os.getenv('GROQ_API_KEY')
DEEPSEEK_API_KEY = os.getenv('DEEPSEEK_API_KEY')

# Track which API to use (round-robin)
api_counter = 0

def call_groq(prompt):
    """Call Groq API"""
    url = "https://api.groq.com/openai/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {GROQ_API_KEY}",
        "Content-Type": "application/json"
    }
    payload = {
        "model": "llama-3.3-70b-versatile",
        "messages": [{"role": "user", "content": prompt}],
        "temperature": 0.7,
        "max_tokens": 500
    }
    
    try:
        response = requests.post(url, json=payload, headers=headers, timeout=30)
        if response.status_code == 200:
            return {"success": True, "response": response.json()["choices"][0]["message"]["content"], "provider": "Groq"}
        else:
            return {"success": False, "error": f"Groq API error: {response.status_code}"}
    except Exception as e:
        return {"success": False, "error": f"Groq error: {str(e)}"}

def call_deepseek(prompt):
    """Call DeepSeek API"""
    url = "https://api.deepseek.com/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {DEEPSEEK_API_KEY}",
        "Content-Type": "application/json"
    }
    payload = {
        "model": "deepseek-chat",
        "messages": [{"role": "user", "content": prompt}],
        "temperature": 0.7,
        "max_tokens": 500
    }
    
    try:
        response = requests.post(url, json=payload, headers=headers, timeout=30)
        if response.status_code == 200:
            return {"success": True, "response": response.json()["choices"][0]["message"]["content"], "provider": "DeepSeek"}
        else:
            return {"success": False, "error": f"DeepSeek API error: {response.status_code}"}
    except Exception as e:
        return {"success": False, "error": f"DeepSeek error: {str(e)}"}

@app.route('/api/chat', methods=['POST'])
@app.route('/ask', methods=['POST'])
def ask_question():
    """Main endpoint for chatbot to ask questions"""
    global api_counter
    
    data = request.get_json()
    
    # Validate request (handle both 'message' and 'question' fields)
    if not data:
        return jsonify({"success": False, "error": "Missing request body"}), 400
    
    question = data.get('message') or data.get('question')
    if not question:
        return jsonify({"success": False, "error": "Missing 'question' or 'message' field"}), 400
    user_id = data.get('user_id', 'anonymous')
    
    print(f"\n[{datetime.now().strftime('%H:%M:%S')}] User: {user_id}")
    print(f"Question: {question}")
    
    # Round-robin between APIs
    if api_counter % 2 == 0:
        primary = "groq"
        result = call_groq(question)
    else:
        primary = "deepseek"
        result = call_deepseek(question)
    
    api_counter += 1
    
    # If one fails, try the other (the opposite provider)
    if not result['success']:
        print(f"{primary} failed, trying fallback...")
        if primary == "groq":
            result = call_deepseek(question)  # fallback to DeepSeek
        else:
            result = call_groq(question)  # fallback to Groq
        
        if not result['success']:
            print(f"Both APIs failed. Last error: {result['error']}")
            return jsonify({"success": False, "error": result['error']}), 200
    
    print(f"Response ({result['provider']}): {result['response'][:100]}...")
    
    return jsonify({
        "success": True,
        "answer": result['response'],
        "provider": result['provider'],
        "timestamp": datetime.now().isoformat()
    })

@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        "status": "healthy",
        "time": datetime.now().isoformat(),
        "apis_configured": {
            "groq": bool(GROQ_API_KEY),
            "deepseek": bool(DEEPSEEK_API_KEY)
        }
    })

@app.route('/', methods=['GET'])
def index():
    """Simple info page"""
    return """
    <h1>AI Gateway Server</h1>
    <p>Status: Running</p>
    <p>Endpoints:</p>
    <ul>
        <li>POST /ask - Ask a question (requires JSON: {"question": "your question"})</li>
        <li>GET /health - Check server health</li>
    </ul>
    <p>Configured APIs: Groq, DeepSeek</p>
    """

if __name__ == '__main__':
    print("=" * 50)
    print("AI GATEWAY SERVER STARTING")
    print("=" * 50)
    print(f"Groq API Key: {'OK' if GROQ_API_KEY else 'MISSING'}")
    print(f"DeepSeek API Key: {'OK' if DEEPSEEK_API_KEY else 'MISSING'}")
    print("-" * 50)
    print("Server running at: http://localhost:5000")
    print("=" * 50)
    
    import sys
    sys.stdout.reconfigure(encoding='utf-8') if hasattr(sys.stdout, 'reconfigure') else None
    app.run(host='0.0.0.0', port=5000, debug=False)