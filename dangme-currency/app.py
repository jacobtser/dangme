"""
DANGME CURRENCY CONVERTER — Web Application
=============================================
Run: python app.py
Then open http://localhost:5000
"""

import json
from flask import Flask, request, jsonify, render_template
from converter import convert, show_all, get_table_data, get_units_list, CATEGORIES, CAT_COLORS

app = Flask(__name__)

@app.route("/")
def index():
    units = get_units_list()
    return render_template("index.html", units=units, categories=CATEGORIES, cat_colors=CAT_COLORS)

@app.route("/api/convert", methods=["POST"])
def api_convert():
    data = request.get_json()
    amount = data.get("amount")
    from_u = data.get("from")
    to_u = data.get("to")

    try:
        amount = float(amount)
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid amount"}), 400

    try:
        result = convert(amount, from_u, to_u)
        return jsonify({"success": True, "result": result, "from": from_u, "to": to_u, "amount": amount})
    except ValueError as e:
        return jsonify({"error": str(e)}), 400

@app.route("/api/show", methods=["POST"])
def api_show():
    data = request.get_json()
    amount = data.get("amount")
    unit = data.get("unit")

    try:
        amount = float(amount)
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid amount"}), 400

    try:
        result = show_all(amount, unit)
        return jsonify({"success": True, **result})
    except ValueError as e:
        return jsonify({"error": str(e)}), 400

@app.route("/api/table")
def api_table():
    return jsonify(get_table_data())

@app.route("/api/units")
def api_units():
    return jsonify(get_units_list())

if __name__ == "__main__":
    print("=" * 60)
    print("  DANGME CURRENCY CONVERTER")
    print("  Open http://localhost:5000 in your browser")
    print("=" * 60)
    app.run(debug=True)
