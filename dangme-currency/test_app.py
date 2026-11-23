"""Tests for the Flask web app."""
import json
from app import app

client = app.test_client()

# Test /api/convert
r = client.post('/api/convert', json={'amount': 5, 'from': 'shilling', 'to': 'penny'})
data = json.loads(r.data)
assert data['success']
assert data['result'] == 60
print(f"convert 5 shilling -> penny: {data['result']}")

r = client.post('/api/convert', json={'amount': 1, 'from': 'pound', 'to': 'cowry'})
data = json.loads(r.data)
assert data['result'] == 38400
print(f"convert 1 pound -> cowry: {data['result']}")

r = client.post('/api/convert', json={'amount': 1, 'from': 'cedi', 'to': 'pound'})
data = json.loads(r.data)
assert data['result'] == 0.5
print(f"convert 1 cedi -> pound: {data['result']}")

# Test /api/show
r = client.post('/api/show', json={'amount': 1, 'unit': 'shilling'})
data = json.loads(r.data)
assert data['success']
assert data['total_cowries'] == 1920
assert len(data['rows']) == 17
print(f"show 1 shilling: {data['total_cowries']} cowries, {len(data['rows'])} rows")

# Test /api/units
r = client.get('/api/units')
data = json.loads(r.data)
assert len(data) == 17
print(f"units: {len(data)} units")

# Test /api/table
r = client.get('/api/table')
data = json.loads(r.data)
assert len(data['units']) == 17
assert len(data['string_mults']) == 10
print(f"table: {len(data['units'])} units, {len(data['string_mults'])} string multiples")

# Test index page
r = client.get('/')
assert r.status_code == 200
print("index page: 200 OK")

# Test error handling
r = client.post('/api/convert', json={'amount': 1, 'from': 'unknown', 'to': 'penny'})
assert r.status_code == 400
print(f"error handling: {r.status_code}")

print()
print("ALL WEB APP TESTS PASSED")
