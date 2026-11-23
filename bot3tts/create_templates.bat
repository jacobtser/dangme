@echo off
cd templates

echo ^<!DOCTYPE html^> > crossword.html
echo ^<html^> >> crossword.html
echo ^<head^> >> crossword.html
echo     ^<title^>Crossword Game^</title^> >> crossword.html
echo     ^<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0-alpha1/dist/css/bootstrap.min.css" rel="stylesheet"^> >> crossword.html
echo ^</head^> >> crossword.html
echo ^<body^> >> crossword.html
echo     ^<div class="container mt-5"^> >> crossword.html
echo         ^<h1^>🧩 Crossword Game^</h1^> >> crossword.html
echo         ^<p^>Coming soon! This game is under development.^</p^> >> crossword.html
echo         ^<a href="{{ url_for('app_route') }}" class="btn btn-primary"^>Back to App^</a^> >> crossword.html
echo     ^</div^> >> crossword.html
echo ^</body^> >> crossword.html
echo ^</html^> >> crossword.html

echo ^<!DOCTYPE html^> > vocabulary.html
echo ^<html^> >> vocabulary.html
echo ^<head^> >> vocabulary.html
echo     ^<title^>Vocabulary Game^</title^> >> vocabulary.html
echo     ^<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0-alpha1/dist/css/bootstrap.min.css" rel="stylesheet"^> >> vocabulary.html
echo ^</head^> >> vocabulary.html
echo ^<body^> >> vocabulary.html
echo     ^<div class="container mt-5"^> >> vocabulary.html
echo         ^<h1^>📚 Vocabulary Game^</h1^> >> vocabulary.html
echo         ^<p^>Coming soon! This game is under development.^</p^> >> vocabulary.html
echo         ^<a href="{{ url_for('app_route') }}" class="btn btn-primary"^>Back to App^</a^> >> vocabulary.html
echo     ^</div^> >> vocabulary.html
echo ^</body^> >> vocabulary.html
echo ^</html^> >> vocabulary.html

echo ^<!DOCTYPE html^> > numbering.html
echo ^<html^> >> numbering.html
echo ^<head^> >> numbering.html
echo     ^<title^>Numbering Game^</title^> >> numbering.html
echo     ^<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0-alpha1/dist/css/bootstrap.min.css" rel="stylesheet"^> >> numbering.html
echo ^</head^> >> numbering.html
echo ^<body^> >> numbering.html
echo     ^<div class="container mt-5"^> >> numbering.html
echo         ^<h1^>🔢 Numbering Game^</h1^> >> numbering.html
echo         ^<p^>Coming soon! This game is under development.^</p^> >> numbering.html
echo         ^<a href="{{ url_for('app_route') }}" class="btn btn-primary"^>Back to App^</a^> >> numbering.html
echo     ^</div^> >> numbering.html
echo ^</body^> >> numbering.html
echo ^</html^> >> numbering.html

echo ^<!DOCTYPE html^> > math.html
echo ^<html^> >> math.html
echo ^<head^> >> math.html
echo     ^<title^>Math Game^</title^> >> math.html
echo     ^<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0-alpha1/dist/css/bootstrap.min.css" rel="stylesheet"^> >> math.html
echo ^</head^> >> math.html
echo ^<body^> >> math.html
echo     ^<div class="container mt-5"^> >> math.html
echo         ^<h1^>➕ Math Game^</h1^> >> math.html
echo         ^<p^>Coming soon! This game is under development.^</p^> >> math.html
echo         ^<a href="{{ url_for('app_route') }}" class="btn btn-primary"^>Back to App^</a^> >> math.html
echo     ^</div^> >> math.html
echo ^</body^> >> math.html
echo ^</html^> >> math.html

echo ^<!DOCTYPE html^> > boggle.html
echo ^<html^> >> boggle.html
echo ^<head^> >> boggle.html
echo     ^<title^>Boggle Game^</title^> >> boggle.html
echo     ^<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0-alpha1/dist/css/bootstrap.min.css" rel="stylesheet"^> >> boggle.html
echo ^</head^> >> boggle.html
echo ^<body^> >> boggle.html
echo     ^<div class="container mt-5"^> >> boggle.html
echo         ^<h1^>🔍 Boggle Game^</h1^> >> boggle.html
echo         ^<p^>Coming soon! This game is under development.^</p^> >> boggle.html
echo         ^<a href="{{ url_for('app_route') }}" class="btn btn-primary"^>Back to App^</a^> >> boggle.html
echo     ^</div^> >> boggle.html
echo ^</body^> >> boggle.html
echo ^</html^> >> boggle.html

echo ^<!DOCTYPE html^> > currency.html
echo ^<html^> >> currency.html
echo ^<head^> >> currency.html
echo     ^<title^>Currency Game^</title^> >> currency.html
echo     ^<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0-alpha1/dist/css/bootstrap.min.css" rel="stylesheet"^> >> currency.html
echo ^</head^> >> currency.html
echo ^<body^> >> currency.html
echo     ^<div class="container mt-5"^> >> currency.html
echo         ^<h1^>💰 Currency Game^</h1^> >> currency.html
echo         ^<p^>Coming soon! This game is under development.^</p^> >> currency.html
echo         ^<a href="{{ url_for('app_route') }}" class="btn btn-primary"^>Back to App^</a^> >> currency.html
echo     ^</div^> >> currency.html
echo ^</body^> >> currency.html
echo ^</html^> >> currency.html

echo ^<!DOCTYPE html^> > time_seasons.html
echo ^<html^> >> time_seasons.html
echo ^<head^> >> time_seasons.html
echo     ^<title^>Time & Seasons^</title^> >> time_seasons.html
echo     ^<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0-alpha1/dist/css/bootstrap.min.css" rel="stylesheet"^> >> time_seasons.html
echo ^</head^> >> time_seasons.html
echo ^<body^> >> time_seasons.html
echo     ^<div class="container mt-5"^> >> time_seasons.html
echo         ^<h1^>⏰ Time & Seasons^</h1^> >> time_seasons.html
echo         ^<p^>Coming soon! This game is under development.^</p^> >> time_seasons.html
echo         ^<a href="{{ url_for('app_route') }}" class="btn btn-primary"^>Back to App^</a^> >> time_seasons.html
echo     ^</div^> >> time_seasons.html
echo ^</body^> >> time_seasons.html
echo ^</html^> >> time_seasons.html

echo ✅ All template files created!