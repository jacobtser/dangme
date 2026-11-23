"""Basic tests for the Dangme Kanelo application."""


def test_home_page(client):
    """Test that the home page loads."""
    response = client.get('/')
    assert response.status_code == 200


def test_health_check(client):
    """Test the health check endpoint."""
    response = client.get('/health')
    assert response.status_code in (200, 503)
    data = response.get_json()
    assert 'status' in data
    assert 'services' in data
    assert 'database' in data['services']


def test_login_page(client):
    """Test that the login page loads."""
    response = client.get('/login')
    assert response.status_code == 200


def test_register_page(client):
    """Test that the registration page loads."""
    response = client.get('/register')
    assert response.status_code == 200
